import { updateOverlay } from "./state.js";
import { playlistIndex } from "../playlist-index/index.js";
import { problems } from "../reports/problems.js";
import { userPrefs } from "../settings/prefs.js";

// The page of a song was made with the playlists that counted then, so it is made again.
const forgetPage = () => updateOverlay({ purgeData: null });

export function ignorePlaylist(pl) {
    playlistIndex.ignore(pl);
    forgetPage();
    // Where it went is only explained until that was read once.
    if (!userPrefs.ignoreExplained) updateOverlay({ ignored: pl });
}

export async function stopIgnoring(uri) {
    try {
        await playlistIndex.stopIgnoring(uri);
    } catch (err) {
        // The next sync reads it.
        problems.add("Using the saved index", err);
    }
    forgetPage();
}
