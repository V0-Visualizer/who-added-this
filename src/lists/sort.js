import { LIKED_KEY } from "../constants.js";
import { activeLocaleTag, t } from "../i18n/index.js";
import { lastAddTo } from "./last-added.js";
import { lastPlayed } from "./last-played.js";
import { playlistIndex } from "../playlist-index/index.js";
import { updatePrefs, userPrefs } from "../settings/prefs.js";
import { formatDate } from "../spotify/tracks.js";

// Playlists in the order that was chosen, everywhere the same. Returns a new list.
export function sortLists(rows, keyOf = ({ uri }) => uri) {
    const { listSort, listOrder, listReverse } = userPrefs;
    const { compare } = new Intl.Collator(activeLocaleTag || "en");
    const places = new Map(listOrder.map((key, i) => [key, i]));
    const ofList = (read) => (key) => {
        const pl = playlistIndex.playlists.get(key);
        return pl ? -read(pl) : 0;
    };
    const rank = {
        name: () => 0,
        // One that is newer than your order comes first, like in Spotify.
        own: (key) => places.get(key) ?? (key === LIKED_KEY ? -2 : -1),
        spotify: (key) => playlistIndex.places.get(key) ?? 0,
        played: (key) => -(lastPlayed.times.get(key) || 0),
        added: ofList(lastAddTo),
        size: ofList((pl) => pl.totalLength || 0),
    }[listSort];
    const turn = listReverse && listSort !== "own" ? -1 : 1;
    // Only the play dates know Liked Songs. Elsewhere they stay on top.
    const top = (key) => (key === LIKED_KEY && !["own", "played"].includes(listSort) ? 0 : 1);
    return [...rows].sort((a, b) => {
        const [x, y] = [keyOf(a), keyOf(b)];
        return (
            top(x) - top(y) || turn * (rank(x) - rank(y) || compare(a.name, b.name))
        );
    });
}

// "3 days ago", in the language of the panel
function formatAgo(ts) {
    const minutes = (ts - Date.now()) / 60000;
    const units = [
        ["year", 525600],
        ["month", 43800],
        ["day", 1440],
        ["hour", 60],
        ["minute", 1],
    ];
    const [unit, size] = units.find(([, length]) => -minutes >= length) || units.at(-1);
    return new Intl.RelativeTimeFormat(activeLocaleTag || "en", { numeric: "auto" }).format(
        Math.round(Math.min(0, minutes) / size),
        unit
    );
}

// When a playlist was played, and when something was added to it: { text, title } or null
export const listFacts = {
    played(key) {
        const time = lastPlayed.times.get(key);
        return time
            ? { text: formatAgo(time), title: t("playedAgo", { when: formatDate(time) }) }
            : null;
    },
    added(key) {
        const pl = playlistIndex.playlists.get(key);
        const time = pl && lastAddTo(pl);
        return time
            ? { text: formatAgo(time), title: t("addedAgo", { when: formatDate(time) }) }
            : null;
    },
};

// Puts one playlist between its new neighbours. shown can be a part of all.
export function moveList(all, shown, key) {
    const rest = all.filter((other) => other !== key);
    const at = shown.indexOf(key);
    const [before, after] = [shown[at - 1], shown[at + 1]].map((other) => rest.indexOf(other));
    rest.splice(before >= 0 ? before + 1 : Math.max(0, after), 0, key);
    // One that cannot be read right now keeps its place for later.
    const known = new Set(rest);
    const others = userPrefs.listOrder.filter((other) => !known.has(other));
    updatePrefs({ listSort: "own", listOrder: [...rest, ...others] });
}
