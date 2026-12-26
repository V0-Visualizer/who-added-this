import { saveEntry } from "./record.js";
import { saveTicks } from "./ticks.js";
import { t } from "../i18n/index.js";
import { markCurrentLiked, updateNowPlayingButton } from "../in-spotify/now-playing.js";
import { describeTracks } from "../overlay/open.js";
import { addToLiked, chunks, filterLiked, LIKED_CHUNK } from "../spotify/liked.js";
import { urisOf } from "../spotify/playlists.js";

// Adds one track to one playlist, with an entry in the history. Says true if it is
// in there now.
export async function quickAdd(uri, pl) {
    const track = await describeTracks([uri], []);
    const { entry, failures } = await saveTicks(
        track,
        { [pl.uri]: true },
        undefined,
        new Map([[pl.uri, pl]])
    );
    const failed = failures.length > 0;
    const { name } = pl;
    Spicetify.showNotification(
        failed
            ? t("ticksFailed", { list: name })
            : entry
              ? `${track.name}: ${t("addedTag", { name })}`
              : `${name}: ${t("moveHas")}`,
        failed
    );
    return !failed;
}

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
    updateNowPlayingButton();
}
