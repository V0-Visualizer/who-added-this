import { isByOther } from "../cleanup/digests.js";
import { LIKED_KEY } from "../constants.js";
import { t } from "../i18n/index.js";
import { sortLists } from "./sort.js";
import { playlistIndex } from "../playlist-index/index.js";

export const allLists = () =>
    sortLists([...playlistIndex.playlists.values(), { uri: LIKED_KEY, name: t("likedSongs") }]);

// The playlists you added a track to last, the newest first. The index knows the dates,
// so what you add in Spotify itself counts too.
const lastAdds = new WeakMap(); // for each time a playlist is read: { mine, any }
function lastAddsOf(pl) {
    if (!lastAdds.has(pl)) {
        const last = { mine: 0, any: 0 };
        for (const occurrences of pl.tracksById.values()) {
            for (const occ of occurrences) {
                if (occ.addedAt > last.any) last.any = occ.addedAt;
                if (occ.addedAt > last.mine && !isByOther(occ)) last.mine = occ.addedAt;
            }
        }
        lastAdds.set(pl, last);
    }
    return lastAdds.get(pl);
}
export const lastAddTo = (pl) => lastAddsOf(pl).any;

export function recentPlaylists() {
    const lastAdd = (pl) => lastAddsOf(pl).mine;
    return [...playlistIndex.playlists.values()]
        .filter((pl) => lastAdd(pl) > 0)
        .sort((a, b) => lastAdd(b) - lastAdd(a))
        .map((pl) => pl.uri);
}
