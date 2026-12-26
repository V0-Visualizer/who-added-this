import { steps } from "../reports/steps.js";
import { supportNote } from "../settings/support.js";
import { badgeChanged } from "../signals.js";

// Unified Overlay Controller (Purge / History / Settings in ONE window)
let overlayListener = null;
export const setOverlayListener = (listener) => (overlayListener = listener);
export let overlayState = {
    open: false,
    tab: "purge", // "purge" | "ticks" | "playlists" | "copies" | "history" | "stats" | "settings"
    purgeData: null, // { track, scanResult, refreshedAt }
    ticks: null, // { track, back, openedAt }: the tracks whose playlists are ticked
    kind: "copies", // "copies" | "versions" | "unplayable" | "forgotten" | "compare"
    copiesOf: null, // the one playlist whose duplicates are shown
    playlist: null, // the one that is open in the Playlists tab
    undo: null, // the entry that History undoes as soon as it opens
    power: false, // the search bar in the middle of the window
    news: null, // { from }: what is new, over the panel
    guide: null, // "first" on the first start, "again" from the settings
    support: null, // the support screen: "moment" when it opened by itself, "weekly" or "asked"
};

export function updateOverlay(patch) {
    overlayState = { ...overlayState, ...patch };
    steps.look(overlayState);
    if (overlayListener) overlayListener(overlayState);
    badgeChanged();
}

export function openStats() {
    if (overlayState.tab === "stats") return;
    updateOverlay({ tab: "stats", support: supportNote.takeWeekly() ? "weekly" : null });
}

export function closeOverlay() {
    if (overlayState.support === "moment") supportNote.close();
    updateOverlay({ open: false, guide: null, news: null, support: null });
}

// What the badge says while the playlists are read, or null.
export let loadingText = null;
export function setTriggerLoading(loading, text = "...") {
    loadingText = loading ? text : null;
    badgeChanged();
}
