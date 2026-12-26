import { resumeRestores } from "./changes/restore.js";
import {
    BG_WARMUP_CONCURRENCY,
    BG_WARMUP_DELAY_MS,
    CHECK_INTERVAL_MS,
    GUIDE_DELAY_MS,
    GUIDE_STORAGE_KEY,
    START_WAIT_MS,
    STARTED_AT,
    VERSION,
    VERSION_STORAGE_KEY,
} from "./constants.js";
import { activeLang, activeLocaleTag, detectLocale, t } from "./i18n/index.js";
import { refreshCurrentTrackLiked } from "./in-spotify/current-liked.js";
import { updateNowPlayingButton } from "./in-spotify/now-playing.js";
import { observeNowPlayingBar } from "./in-spotify/observe.js";
import { onPowerKey, onShortcut } from "./keyboard.js";
import { registerMenus } from "./menus.js";
import { mountOverlay } from "./overlay/mount.js";
import { overlayState, updateOverlay } from "./overlay/state.js";
import { subscribeToSpotifyEvents } from "./playlist-index/events.js";
import { playlistIndex } from "./playlist-index/index.js";
import { compat } from "./reports/compat.js";
import { problems, watchErrors } from "./reports/problems.js";
import { changesSince, lastVersion } from "./settings/changelog.js";
import { prefsListeners } from "./settings/prefs.js";
import { activeSkin } from "./settings/skins.js";
import { stats } from "./settings/stats.js";
import { updates } from "./settings/updates.js";
import { applyAccent, injectStyles } from "./styles/index.js";

// Wait for Spicetify APIs
// Without this nothing would show that the extension is waiting for something that
// an update of Spotify has taken away. On the sign-in page there is no player yet.
let saidCannotStart = false;
function sayCannotStart() {
    if (saidCannotStart || !window.Spicetify?.Platform?.History) return;
    if (!Spicetify.showNotification || !Spicetify.Player?.data) return;
    saidCannotStart = true;
    const list = [
        "Platform.LibraryAPI",
        "Platform.PlaylistAPI",
        "Platform.RootlistAPI",
        "ContextMenu",
        "Menu",
        "URI",
        "CosmosAsync",
        "React",
        "ReactDOM",
    ]
        .filter((path) => !path.split(".").reduce((at, key) => at?.[key], Spicetify))
        .map((path) => path.replace("Platform.", ""))
        .join(", ");
    problems.add("Cannot start, missing in Spotify", list);
    detectLocale();
    Spicetify.showNotification(t("compatStart", { list }), true);
}

export function waitForSpicetify() {
    if (
        !window.Spicetify ||
        !Spicetify.Platform ||
        !Spicetify.Platform.LibraryAPI ||
        !Spicetify.Platform.PlaylistAPI ||
        !Spicetify.Platform.RootlistAPI ||
        !Spicetify.ContextMenu ||
        !Spicetify.Menu ||
        !Spicetify.Player ||
        !Spicetify.URI ||
        !Spicetify.CosmosAsync ||
        !Spicetify.React ||
        !Spicetify.ReactDOM
    ) {
        if (Date.now() - STARTED_AT > START_WAIT_MS) sayCannotStart();
        setTimeout(waitForSpicetify, 200);
        return;
    }
    // A Marketplace install next to a manual copy: two of them undo each other's changes.
    if (window.__whoAddedThis) {
        console.warn(`[WhoAddedThis] v${window.__whoAddedThis} is already running.`);
        return;
    }
    window.__whoAddedThis = VERSION;
    init();
}

// The first start shows the shortcuts once.
function showGuideOnce() {
    try {
        if (localStorage.getItem(GUIDE_STORAGE_KEY)) return;
        localStorage.setItem(GUIDE_STORAGE_KEY, "1");
    } catch {
        return; // It would come back on every start.
    }
    updateOverlay({ open: true, guide: "first" });
}

// The first start after an update shows what is new since the version before, once.
function showNewsOnce(last) {
    try {
        localStorage.setItem(VERSION_STORAGE_KEY, VERSION);
        if (localStorage.getItem(VERSION_STORAGE_KEY) !== VERSION) return;
    } catch {
        return; // It would come back on every start.
    }
    if (!last || changesSince(last.version).length === 0) return;
    updateOverlay({ news: { from: last, alone: !overlayState.open }, open: true });
}

function onPrefsChange(prefs, patch) {
    if (patch.accent) applyAccent();
    if ("language" in patch) {
        detectLocale();
        registerMenus();
        for (const el of document.querySelectorAll(".tp-row-count")) el.remove();
    }
    updateNowPlayingButton();
}

function init() {
    const last = lastVersion(); // before this start saves anything
    window.addEventListener("keydown", onShortcut);
    window.addEventListener("keydown", onPowerKey, true);
    watchErrors();
    prefsListeners.add(onPrefsChange);
    detectLocale();
    compat.check();
    stats.init();
    injectStyles();
    mountOverlay();
    subscribeToSpotifyEvents();
    observeNowPlayingBar();
    refreshCurrentTrackLiked();
    setTimeout(() => {
        showGuideOnce();
        showNewsOnce(last);
    }, GUIDE_DELAY_MS);

    registerMenus();

    // Show the saved index right away, then keep it current in the background
    const refreshIndex = async () => {
        updates.check();
        try {
            await playlistIndex.sync({ concurrency: BG_WARMUP_CONCURRENCY });
            await resumeRestores();
            await playlistIndex.recheckOld();
        } catch (err) {
            problems.add("Background check skipped", err);
        }
    };
    playlistIndex.hydrate().catch((err) => {
        problems.add("Saved index not loaded", err);
    });
    setTimeout(refreshIndex, BG_WARMUP_DELAY_MS);
    setInterval(refreshIndex, CHECK_INTERVAL_MS);

    console.log(
        `[WhoAddedThis] v${VERSION} loaded (locale: ${activeLocaleTag} -> ${activeLang}, skin: ${activeSkin}).`
    );
}
