import { digestOf } from "./digests.js";
import { entriesOf } from "./duplicates.js";
import { forgottenTest } from "./forgotten.js";
import { kept } from "./kept.js";
import { recordingKey } from "./songs.js";
import { cleanupGroup } from "./versions.js";
import { COPY_GAP_MS } from "../constants.js";
import { playlistIndex } from "../playlist-index/index.js";
import { isProtected } from "../settings/prefs.js";

// The tracks of one playlist, all of them or what a filter leaves. Of the duplicates
// only the extra copies.
export function findIn(uri, filter = "all") {
    const pl = playlistIndex.playlists.get(uri);
    if (!pl) return [];
    const digest = digestOf(pl);
    const keep = kept.load();
    const matches = forgottenTest();
    const tracks = {
        all: () => entriesOf(pl),
        copies: () =>
            digest.copies
                .flatMap(({ copies }) => copies.slice(1))
                .sort((a, b) => a.index - b.index),
        versions: () => digest.versions,
        unplayable: () => digest.unplayable,
        forgotten: () =>
            entriesOf(pl, (occ) => occ.addedAt && matches(occ.addedAt)).filter(
                (entry) => !keep.has(kept.key(entry))
            ),
    }[filter]();
    return tracks.length > 0 ? [cleanupGroup(pl, tracks)] : [];
}

// The entries of the second playlist that the first one has too.
export function findCommon(firstUri, secondUri) {
    const first = playlistIndex.playlists.get(firstUri);
    const second = playlistIndex.playlists.get(secondUri);
    if (!first || !second || first === second || isProtected(secondUri)) return [];
    const shared = new Set();
    for (const [id, occurrences] of second.tracksById) {
        if (first.tracksById.has(id)) for (const occ of occurrences) shared.add(occ.index);
    }
    const lengths = new Map(); // of each recording in the first one
    for (const entry of entriesOf(first)) {
        const key = recordingKey(entry);
        if (key) lengths.set(key, [...(lengths.get(key) || []), entry.duration]);
    }
    const tracks = entriesOf(second).filter(
        (entry) =>
            shared.has(entry.index) ||
            lengths
                .get(recordingKey(entry))
                ?.some((length) => Math.abs(length - entry.duration) <= COPY_GAP_MS)
    );
    return tracks.length > 0 ? [cleanupGroup(second, tracks)] : [];
}
