import { t } from "../i18n/index.js";
import { ICONS } from "../icons.js";
import { userPrefs } from "../settings/prefs.js";
import { openInSpotify } from "../spotify/open.js";
import { isPlaying, onPlayerChange, togglePlay } from "../spotify/player.js";
import { openProps } from "./place-row.js";
import { useEffect, useState } from "./react.js";

// What a click on the cover of a song does, everywhere the same: coverClick in the
// settings. The covers of playlists always open them.

// The cover that was clicked last. With "twice" its next click plays.
let opened = null;
const openedListeners = new Set();
function setOpened(next) {
    opened = next;
    for (const listener of openedListeners) listener();
}

// place, at: where to open it, like openInSpotify. Without them it is its own page.
// Returns { props, hint, playing } for the cover: hint is the icon that shows on it.
export function useSongCover(uri, { place = uri, at, unplayable = false } = {}) {
    const id = `${place}|${uri}`;
    const mode = unplayable ? "open" : userPrefs.coverClick;
    // "open", "both", "play" or "pause": what the next click does
    const read = () => {
        if (!uri || mode === "open" || (mode === "twice" && opened !== id)) return "open";
        const playing = isPlaying(uri);
        if (mode === "both") return playing ? "open" : "both";
        return playing ? "pause" : "play";
    };
    const [, redraw] = useState(null);
    const next = read();
    useEffect(() => {
        let last = next;
        const update = () => {
            const now = read();
            if (now !== last) redraw({});
            last = now;
        };
        update();
        const stop = onPlayerChange(update);
        openedListeners.add(update);
        return () => {
            stop();
            openedListeners.delete(update);
        };
    }, [id, mode, next]);

    // An entry of the history can be about many songs.
    if (!uri) return { playing: false, hint: ICONS.open, props: null };
    return {
        playing: next === "pause",
        hint: {
            open: ICONS.open,
            both: ICONS.playFull,
            play: ICONS.playFull,
            pause: ICONS.pauseFull,
        }[next],
        props: {
            ...openProps(place, at),
            title: {
                open: t("openTrack"),
                both: t("coverBoth"),
                play: t("playSong"),
                pause: t("pauseSong"),
            }[next],
            onClick: (e) => {
                e.stopPropagation();
                const now = read(); // the player may have moved on
                if (now === "open" || now === "both") {
                    openInSpotify(place, at);
                    setOpened(id);
                }
                if (now !== "open") togglePlay(uri);
            },
        },
    };
}
