import { STYLE_ID } from "../constants.js";
import { ACCENTS } from "../settings/accents.js";
import { userPrefs } from "../settings/prefs.js";
import motion from "./motion.css";
import nowPlaying from "./now-playing.css";
import trackRows from "./track-rows.css";
import skins from "./skins.css";
import panel from "./panel.css";
import shortcutsAndCrash from "./shortcuts-and-crash.css";
import powerBar from "./power-bar.css";
import guideAndNews from "./guide-and-news.css";
import duplicates from "./duplicates.css";
import playlists from "./playlists.css";
import covers from "./covers.css";
import history from "./history.css";
import locks from "./locks.css";
import stats from "./stats.css";
import mostSaved from "./most-saved.css";
import support from "./support.css";
import easterEgg from "./easter-egg.css";
import settings from "./settings.css";
import footer from "./footer.css";
import slice from "./slice.css";
import cleanup from "./cleanup.css";
import ticks from "./ticks.css";
import bin from "./bin.css";
import slider from "./slider.css";

// The order counts: what comes later wins.
const css = [
    motion,
    nowPlaying,
    trackRows,
    skins,
    panel,
    shortcutsAndCrash,
    powerBar,
    guideAndNews,
    duplicates,
    playlists,
    covers,
    history,
    locks,
    stats,
    support,
    easterEgg,
    settings,
    footer,
    slice,
    cleanup,
    ticks,
    mostSaved,
    bin,
    slider,
].join("\n");

// Everything else is mixed from these three, see the --tp-* tokens.
export function applyAccent() {
    const accent = ACCENTS.find(({ id }) => id === userPrefs.accent);
    let style = document.getElementById("tp-accent");
    if (!style) {
        style = document.createElement("style");
        style.id = "tp-accent";
        document.head.appendChild(style);
    }
    const { bg, deep, bright, tokens } = accent;
    style.textContent = `:root { ${Object.entries({ bg, deep, bright, ...tokens })
        .map(([name, value]) => `--tpa-${name}: ${value};`)
        .join(" ")} }`;
}

export function injectStyles() {
    applyAccent();
    for (const old of document.querySelectorAll('style[id^="who-added-this-styles"]')) {
        old.remove();
    }

    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = css;
    document.head.appendChild(style);
}
