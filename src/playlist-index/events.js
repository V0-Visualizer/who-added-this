import { refreshCurrentTrackLiked } from "../in-spotify/current-liked.js";
import { updateNowPlayingButton } from "../in-spotify/now-playing.js";
import { rowLikedAsked } from "../in-spotify/track-rows.js";
import { playlistIndex } from "./index.js";

export function subscribeToSpotifyEvents() {
    const listen = (api, type, handler) => {
        try {
            api?.getEvents?.()?.addListener?.(type, handler);
        } catch {
            // Optional internal API
        }
    };

    // "update" needs one subscription per playlist, so listen for finished
    // edits here and leave changes from other devices to the regular check.
    listen(Spicetify.Platform.PlaylistAPI, "operation_complete", (ev) => {
        if (!ev?.data?.uri || ev.data.error) return;
        playlistIndex.markDirty(ev.data.uri);
        playlistIndex.scheduleSync();
    });
    listen(Spicetify.Platform.RootlistAPI, "operation_complete", () => {
        playlistIndex.scheduleSync();
    });
    const onLibraryChange = () => {
        rowLikedAsked.clear();
        refreshCurrentTrackLiked();
    };
    listen(Spicetify.Platform.LibraryAPI, "update", onLibraryChange);
    listen(Spicetify.Platform.LibraryAPI, "operation_complete", onLibraryChange);

    try {
        Spicetify.Player.addEventListener("songchange", () => {
            refreshCurrentTrackLiked();
            updateNowPlayingButton();
        });
    } catch {
        // ignore
    }
}
