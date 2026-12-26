import { saveEntry } from "./record.js";
import { markCurrentLiked } from "../in-spotify/current-liked.js";
import { badgeChanged } from "../signals.js";
import { addToLiked, chunks, filterLiked, LIKED_CHUNK } from "../spotify/liked.js";
import { urisOf } from "../spotify/playlists.js";

// Only what is not liked yet, so an undo leaves the others liked.
export async function likeRecorded(entry) {
    const known = new Set([
        ...(entry.track.likedUris || []),
        ...(await filterLiked(urisOf(entry.track))),
    ]);
    const uris = urisOf(entry.track).filter((uri) => !known.has(uri));
    if (uris.length === 0) return;
    entry.addedToLiked = [];
    for (const part of chunks(uris, LIKED_CHUNK)) {
        entry.addedToLiked.push(...part);
        const saved = saveEntry(entry);
        try {
            if (!saved) throw new Error("history could not be saved");
            await addToLiked(part);
        } catch (err) {
            entry.addedToLiked.splice(-part.length);
            saveEntry(entry);
            throw err;
        }
        markCurrentLiked(part, true);
    }
    badgeChanged();
}
