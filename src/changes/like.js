import { saveEntry } from "./record.js";
import { markCurrentLiked } from "../in-spotify/current-liked.js";
import { badgeChanged } from "../signals.js";
import { addToLiked, chunks, LIKED_CHUNK, readLiked } from "../spotify/liked.js";
import { urisOf } from "../spotify/playlists.js";

// Only what is not liked yet, so an undo leaves the others liked.
export async function likeRecorded(entry) {
    const known = new Set([
        ...(entry.track.likedUris || []),
        ...(await readLiked(urisOf(entry.track))),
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
            // An error can also arrive after the tracks did. If nobody can say, the note
            // stays: none of them was liked before, so an undo cannot take too much.
            const landed = saved ? await readLiked(part).catch(() => null) : [];
            entry.addedToLiked.splice(-part.length, part.length, ...(landed || part));
            saveEntry(entry);
            if (landed?.length !== part.length) throw err;
        }
        markCurrentLiked(part, true);
    }
    badgeChanged();
}
