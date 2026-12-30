import { addMoved, createEntry, removeRecorded } from "./record.js";
import { describeRuns, getFreshOccurrences } from "./runs.js";
import { findCommon } from "../cleanup/common.js";
import { LIKED_KEY } from "../constants.js";
import {
    addHistoryEntry,
    deleteHistoryEntry,
    loadHistory,
    updateHistoryEntry,
} from "../history.js";
import { t } from "../i18n/index.js";
import { markCurrentLiked } from "../in-spotify/current-liked.js";
import { playlistIndex } from "../playlist-index/index.js";
import { isIgnored, isProtected } from "../settings/prefs.js";
import { stats } from "../settings/stats.js";
import { badgeChanged } from "../signals.js";
import { chunks, LIKED_CHUNK, readLiked, removeFromLiked } from "../spotify/liked.js";
import { getPlaylistItems, removeFromPlaylist, urisOf } from "../spotify/playlists.js";
import { getIdFromUri } from "../spotify/tracks.js";

const isLeftAlone = (uri) => isProtected(uri) || isIgnored(uri);

// Returns { entry, removed, failures, target, moveFailed }. With a target the tracks
// are added there first. If that fails, they stay where they are.
export async function purgeTrack(
    track,
    { liked, playlists, target = null, entry = createEntry(track) },
    onStep = () => {}
) {
    const uris = urisOf(track);
    const failures = [];
    let removed = 0;

    if (target) {
        try {
            await addMoved(entry, target);
        } catch (err) {
            console.error(`[WhoAddedThis] Failed to add to ${target.name}:`, err);
            return { entry: null, removed, failures: [target.name], target, moveFailed: true };
        }
    }

    if (liked) {
        onStep(LIKED_KEY, "working");
        try {
            for (const part of chunks(track.likedUris || uris, LIKED_CHUNK)) {
                const old = { likedUris: entry.likedUris, first: !entry.removedFromLiked };
                const isNew = !loadHistory().some((item) => item.id === entry.id);
                // Also written down first. Liking a track twice changes nothing.
                entry.likedUris = [...(entry.likedUris || []), ...part];
                entry.removedFromLiked = true;
                const undoNote = () => {
                    entry.likedUris = old.likedUris;
                    entry.removedFromLiked = !old.first;
                    if (isNew) deleteHistoryEntry(entry.id);
                    else updateHistoryEntry(entry.id, entry);
                };
                const saved = isNew
                    ? addHistoryEntry(entry)
                    : updateHistoryEntry(entry.id, entry);
                try {
                    if (!saved) throw new Error("history could not be saved");
                    await removeFromLiked(part);
                } catch (err) {
                    // An error can also arrive after they went. If nobody can say, the
                    // note stays, so they can still be brought back.
                    const left = saved ? await readLiked(part).catch(() => null) : part;
                    if (left?.length === part.length) undoNote();
                    else if (left?.length > 0) {
                        const gone = part.filter((uri) => !left.includes(uri));
                        entry.likedUris = [...(old.likedUris || []), ...gone];
                        updateHistoryEntry(entry.id, entry);
                    }
                    if (left?.length !== 0) throw err;
                }
                if (old.first) removed++;
                markCurrentLiked(part, false);
            }
            badgeChanged();
            onStep(LIKED_KEY, "done");
        } catch (err) {
            console.error("[WhoAddedThis] Failed to remove from Liked Songs:", err);
            failures.push(t("likedSongs"));
            onStep(LIKED_KEY, "failed");
        }
    }

    for (const pl of playlists) {
        if (isIgnored(pl.uri)) continue; // since the page was opened
        onStep(pl.uri, "working");
        try {
            const { occurrences, runs } = await getFreshOccurrences(pl, track);
            if (occurrences.length > 0) {
                const record = {
                    uri: pl.uri,
                    id: pl.id,
                    name: pl.name,
                    count: occurrences.length,
                    runs,
                };
                await removeRecorded(entry, record, () =>
                    removeFromPlaylist(pl, occurrences, uris)
                );
                removed++;
            }
            playlistIndex.onLocalRemove(pl.uri, uris.map(getIdFromUri));
            onStep(pl.uri, "done");
        } catch (err) {
            console.error(`[WhoAddedThis] Failed to remove from ${pl.name}:`, err);
            // Some of them may be gone.
            playlistIndex.onLocalRestore(pl.uri);
            failures.push(pl.name);
            onStep(pl.uri, "failed");
        }
    }

    const any =
        entry.removedFromLiked ||
        entry.removedFromPlaylists.length > 0 ||
        entry.movedTo?.uris.length > 0 ||
        entry.addedToLiked?.length > 0 ||
        entry.addedTo?.some((record) => record.uris.length > 0);
    if (!any) deleteHistoryEntry(entry.id);
    if (stats.record(entry)) updateHistoryEntry(entry.id, entry);
    return { entry: any ? entry : null, removed, failures, target };
}

// Removes single entries. Unlike purgeTrack, this has no fallback: the Web API can
// only remove all copies of a track, and an old index could point at the wrong one.
// Such a playlist counts as failed and stays as it is. pick chooses the entries from
// the playlist as it is now, describe is what the history shows for them.
// cleanup says for the history which kind it was, with which filter. With a target the
// tracks are added there first. If that fails, they stay where they are.
export async function purgeGroups(groups, cleanup, pick, describe, onStep, target = null) {
    const entry = { ...createEntry({ name: "", artists: "" }), cleanup };
    const failures = [];
    const gone = [];

    if (target) {
        // What is in the target already stays there.
        groups = groups.filter(({ uri }) => uri !== target.uri && !isLeftAlone(uri));
        entry.track = describe(groups.flatMap(({ tracks }) => tracks));
        try {
            if (groups.length > 0) await addMoved(entry, target);
        } catch (err) {
            console.error(`[WhoAddedThis] Failed to add to ${target.name}:`, err);
            return { entry: null, removed: 0, failures: [target.name], target, moveFailed: true };
        }
    }

    for (const group of groups) {
        if (isLeftAlone(group.uri)) continue;
        const { track } = entry;
        try {
            const items = await getPlaylistItems(group.uri);
            const pl = playlistIndex.playlists.get(group.uri) || group;
            playlistIndex.storePlaylistContents({ ...pl, totalLength: items.length }, items);
            const extras = new Map();
            for (const { uri, uid } of pick(group, items)) {
                if (!uid) throw new Error("entry without uid");
                extras.set(uid, { uri, uid });
            }
            if (extras.size === 0) continue;

            const isExtra = (item) => extras.has(item?.uid);
            const record = {
                uri: group.uri,
                id: group.id,
                name: group.name,
                count: extras.size,
                runs: describeRuns(items, isExtra),
            };
            const leaving = [...gone, ...extras.values()];
            entry.track = describe(leaving);
            await removeRecorded(entry, record, async () => {
                for (const part of chunks([...extras.values()], 100)) {
                    await Spicetify.Platform.PlaylistAPI.remove(group.uri, part);
                }
            });
            gone.push(...extras.values());
            onStep(group.uri, true);

            const rest = items.filter((item) => !isExtra(item));
            playlistIndex.storePlaylistContents({ ...pl, totalLength: rest.length }, rest);
            playlistIndex.markDirty(group.uri);
            playlistIndex.scheduleSync();
        } catch (err) {
            console.error(`[WhoAddedThis] Failed to clean up ${group.name}:`, err);
            failures.push(group.name);
            onStep(group.uri, false);
            const cutOff = entry.removedFromPlaylists.at(-1)?.uri === group.uri;
            if (cutOff) {
                playlistIndex.markDirty(group.uri);
                playlistIndex.scheduleSync();
            } else {
                entry.track = track;
                updateHistoryEntry(entry.id, entry);
            }
        }
    }
    const any = entry.removedFromPlaylists.length > 0 || entry.movedTo?.uris.length > 0;
    if (!any && target) deleteHistoryEntry(entry.id);
    if (stats.record(entry)) updateHistoryEntry(entry.id, entry);
    const result = { entry: any ? entry : null, removed: gone.length, failures };
    return target ? { ...result, target } : result;
}

// Compare removes a track because another playlist has it too. Is that still so?
async function readKeeper(uri) {
    const items = await getPlaylistItems(uri);
    const pl = playlistIndex.playlists.get(uri);
    if (!pl) throw new Error("the other playlist is gone");
    playlistIndex.storePlaylistContents({ ...pl, totalLength: items.length }, items);
}

// Removes exactly the entries that were ticked. IDs of entries can change between two
// starts of Spotify: then the entry has to be at its old place, or be the only one.
// keeper: the playlist that has to have the tracks as well, unless they move.
export async function purgePicked(
    groups,
    cleanup,
    target = null,
    onStep = () => {},
    keeper = null
) {
    if (target) keeper = null;
    if (keeper) {
        try {
            await readKeeper(keeper);
        } catch (err) {
            console.error("[WhoAddedThis] Failed to read the other playlist:", err);
            for (const { uri } of groups) onStep(uri, false);
            return { entry: null, removed: 0, failures: groups.map(({ name }) => name) };
        }
    }
    return purgeGroups(
        groups,
        cleanup,
        (group, items) => {
            const both =
                keeper &&
                new Set(
                    findCommon(keeper, group.uri)
                        .flatMap(({ tracks }) => tracks)
                        .map(({ index }) => index)
                );
            return group.tracks.map((track) => {
                const same = items.filter((item) => item?.uri === track.uri);
                const item =
                    same.find(({ uid }) => uid && uid === track.uid) ||
                    same.find((other) => other === items[track.index]) ||
                    (same.length === 1 ? same[0] : null);
                if (!item) throw new Error("the playlist has changed");
                // The same song, but from another person: not the one that was ticked.
                const isOwn = playlistIndex.playlists.get(group.uri)?.own;
                if (!isOwn && (item.addedBy?.uri || null) !== (track.addedBy || null)) {
                    throw new Error("the entry belongs to someone else");
                }
                if (both && !both.has(items.indexOf(item))) {
                    throw new Error("the other playlist has changed");
                }
                return item;
            });
        },
        (gone) => {
            const uris = [...new Set(gone.map(({ uri }) => uri))];
            const names = uris.map((uri) => playlistIndex.trackMeta.get(getIdFromUri(uri)));
            return {
                name: t("tracksFound", { count: gone.length }),
                artists: names
                    .map((meta) => meta?.name)
                    .filter(Boolean)
                    .slice(0, 20)
                    .join(", "),
                uris,
            };
        },
        onStep,
        target
    );
}
