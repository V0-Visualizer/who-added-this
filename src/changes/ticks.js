import { likeRecorded } from "./like.js";
import { purgeTrack } from "./purge.js";
import { addRecorded, createEntry } from "./record.js";
import { LIKED_KEY } from "../constants.js";
import { t } from "../i18n/index.js";
import { playlistIndex } from "../playlist-index/index.js";
import { urisOf } from "../spotify/playlists.js";
import { getIdFromUri } from "../spotify/tracks.js";

// Which places have the tracks: uri (or LIKED_KEY) -> "all" or "some"
export function placesOf(track) {
    const uris = urisOf(track);
    const counts = new Map();
    for (const id of new Set(uris.map(getIdFromUri))) {
        for (const uri of playlistIndex.trackToPlaylists.get(id) || []) {
            counts.set(uri, (counts.get(uri) || 0) + 1);
        }
    }
    const liked = track.likedUris?.length || 0;
    if (liked > 0) counts.set(LIKED_KEY, liked);
    return new Map([...counts].map(([key, n]) => [key, n >= uris.length ? "all" : "some"]));
}

// Saves the tick boxes: { key: true (add) or false (remove) }, as one entry. If
// something cannot be added nothing is removed, so a track is never left nowhere.
// made: the targets of playlists that do not exist yet, by key.
// Returns { entry, added, removed, failures }.
export async function saveTicks(track, changes, onStep = () => {}, made = new Map()) {
    const entry = createEntry(track);
    const pick = (on) => Object.keys(changes).filter((key) => changes[key] === on);
    const failures = [];
    let added = 0;

    for (const key of pick(true)) {
        onStep(key, "working");
        const pl = made.get(key) || playlistIndex.playlists.get(key);
        try {
            if (key === LIKED_KEY) await likeRecorded(entry);
            else {
                entry.addedTo ||= [];
                await addRecorded(
                    entry,
                    pl,
                    (record) => entry.addedTo.push(record),
                    () => entry.addedTo.pop()
                );
            }
            added++;
            onStep(key, "done");
        } catch (err) {
            console.error(`[WhoAddedThis] Failed to add to ${pl?.name || key}:`, err);
            failures.push(pl?.name || t("likedSongs"));
            onStep(key, "failed");
        }
    }

    const off = pick(false);
    const addFailed = failures.length > 0;
    const ids = urisOf(track).map(getIdFromUri);
    const playlists = off
        .map((key) => playlistIndex.playlists.get(key))
        .filter(Boolean)
        .map((pl) => ({ ...pl, occurrences: playlistIndex.findOccurrences(pl.uri, ids) }));
    const result = await purgeTrack(
        track,
        addFailed
            ? { liked: false, playlists: [], entry }
            : { liked: off.includes(LIKED_KEY), playlists, entry },
        onStep
    );
    return {
        entry: result.entry,
        added,
        addFailed,
        removed: result.removed,
        failures: [...failures, ...result.failures],
    };
}
