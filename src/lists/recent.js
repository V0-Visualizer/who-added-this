import { LIKED_KEY } from "../constants.js";
import { t } from "../i18n/index.js";
import { lastAddsOf } from "./last-added.js";
import { sortLists } from "./sort.js";
import { playlistIndex } from "../playlist-index/index.js";

export const allLists = () =>
    sortLists([...playlistIndex.playlists.values(), { uri: LIKED_KEY, name: t("likedSongs") }]);

// The playlists you added a track to last, the newest first. The index knows the dates,
// so what you add in Spotify itself counts too.
export function recentPlaylists() {
    const lastAdd = (pl) => lastAddsOf(pl).mine;
    return [...playlistIndex.playlists.values()]
        .filter((pl) => lastAdd(pl) > 0)
        .sort((a, b) => lastAdd(b) - lastAdd(a))
        .map((pl) => pl.uri);
}
