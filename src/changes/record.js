import { ADD_CHUNK } from "../constants.js";
import {
    addHistoryEntry,
    deleteHistoryEntry,
    loadHistory,
    updateHistoryEntry,
} from "../history.js";
import { playlistIndex } from "../playlist-index/index.js";
import { chunks } from "../spotify/liked.js";
import { addToPlaylist, getPlaylistItems, urisOf } from "../spotify/playlists.js";
import { getIdFromUri } from "../spotify/tracks.js";

export function createEntry(track) {
    return {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        timestamp: Date.now(),
        track,
        removedFromLiked: false,
        removedFromPlaylists: [],
        restored: false,
        restoredAt: null,
    };
}

// Writes the removal to the history first and then does it, so there is no moment
// in which tracks are gone without an undo. Until it is confirmed it is "pending",
// and an undo then checks what is really missing. Without a history: no removal.
export async function removeRecorded(entry, record, remove) {
    const isNew = !loadHistory().some((item) => item.id === entry.id);
    const store = () => updateHistoryEntry(entry.id, entry);
    const drop = () => {
        entry.removedFromPlaylists.pop();
        if (isNew) deleteHistoryEntry(entry.id);
        else store();
    };
    record.pending = true;
    entry.removedFromPlaylists.push(record);
    if (!(isNew ? addHistoryEntry(entry) : store())) {
        drop();
        throw new Error("history could not be saved");
    }
    try {
        await remove();
    } catch (err) {
        const uids = record.runs.flatMap((run) => run.uids || []);
        let left = null; // unknown
        if (uids.length > 0 && uids.every(Boolean)) {
            try {
                const items = await getPlaylistItems(record.uri);
                const present = new Set(items.map((item) => item?.uid));
                left = uids.filter((uid) => present.has(uid)).length;
            } catch {
                // It stays pending.
            }
        }
        if (left === uids.length) drop();
        if (left !== 0) throw err;
    }
    record.pending = false;
    store();
}

const idsOf = (item) =>
    [item?.uri, item?.linkedFrom?.uri].filter(Boolean).map((uri) => getIdFromUri(uri));

export const saveEntry = (entry) =>
    loadHistory().some((item) => item.id === entry.id)
        ? updateHistoryEntry(entry.id, entry)
        : addHistoryEntry(entry);

// A playlist that is only made once tracks go there. The address is a stand-in until then.
let newTargets = 0;
export const newTarget = (name) => ({ isNew: true, uri: `new:${++newTargets}`, id: "", name });

// The target itself gets the address, so another try does not make a second one.
async function createTarget(target) {
    const made = await Spicetify.Platform.RootlistAPI.createPlaylist(target.name, {
        before: "start",
    });
    const uri = typeof made === "string" ? made : made?.uri;
    if (!/^spotify:playlist:/.test(uri)) throw new Error("the playlist was not created");
    Object.assign(target, { isNew: false, uri, id: getIdFromUri(uri) });
    playlistIndex.storePlaylistContents({ ...target, own: true, totalLength: 0 }, []);
    playlistIndex.onLocalRestore(uri);
}

// Adds the tracks to a playlist and writes it down first. Tracks that are already
// there are not added again, so an undo can take out exactly what came in.
// attach puts the record into the entry, detach takes it out again.
export async function addRecorded(entry, target, attach, detach) {
    const isFresh = target.isNew;
    if (isFresh) await createTarget(target);
    const items = isFresh ? [] : await getPlaylistItems(target.uri);
    const present = new Set(items.flatMap(idsOf));
    const uris = urisOf(entry.track).filter((uri) => !present.has(getIdFromUri(uri)));
    const { uri, id, name } = target;
    const record = { uri, id, name, uris, uids: [] };
    const isNew = !loadHistory().some((item) => item.id === entry.id);
    const drop = () => {
        detach();
        if (isNew) deleteHistoryEntry(entry.id);
        else updateHistoryEntry(entry.id, entry);
    };
    attach(record);
    if (!saveEntry(entry)) {
        drop();
        throw new Error("history could not be saved");
    }
    try {
        for (const part of chunks(uris, ADD_CHUNK)) {
            await addToPlaylist(target, part, items, null, async () => {
                const now = new Set((await getPlaylistItems(uri)).flatMap(idsOf));
                return part.every((added) => now.has(getIdFromUri(added)));
            });
        }
    } catch (err) {
        // Some of them may have arrived. If they cannot be taken out, the
        // entry stays in the history and can still be undone there.
        await takeOut(record);
        drop();
        throw err;
    }
    if (uris.length > 0) {
        const old = new Set(items.map((item) => item?.uid));
        const now = await getPlaylistItems(uri).catch(() => []);
        record.uids = now.map((item) => item?.uid).filter((uid) => uid && !old.has(uid));
        updateHistoryEntry(entry.id, entry);
        playlistIndex.onLocalRestore(uri);
    }
}

// The first half of a move.
export const addMoved = (entry, target) =>
    addRecorded(
        entry,
        target,
        (record) => (entry.movedTo = record),
        () => delete entry.movedTo
    );

// Takes added tracks out of their new playlist, one entry for each.
export async function takeOut({ uri, uris, uids }) {
    if (uris.length === 0) return;
    const items = await getPlaylistItems(uri);
    const added = new Set(uids);
    const chosen = new Set();
    for (const wanted of uris) {
        const id = getIdFromUri(wanted);
        const same = items.filter((item) => idsOf(item).includes(id) && !chosen.has(item));
        const item = same.find(({ uid }) => added.has(uid)) || same[0];
        if (item) chosen.add(item);
    }
    for (const part of chunks([...chosen], 100)) {
        await Spicetify.Platform.PlaylistAPI.remove(
            uri,
            part.map((item) => ({ uri: item.uri, uid: item.uid || "" }))
        );
    }
    playlistIndex.onLocalRestore(uri);
}
