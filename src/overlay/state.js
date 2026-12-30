import { RESUME_MS } from "../constants.js";
import { steps } from "../reports/steps.js";
import { userPrefs } from "../settings/prefs.js";
import { supportNote } from "../settings/support.js";
import { badgeChanged } from "../signals.js";

// Unified Overlay Controller (Purge / History / Settings in ONE window)
let overlayListener = null;
export const setOverlayListener = (listener) => (overlayListener = listener);
export let overlayState = {
    open: false,
    session: 0, // goes up with each new panel, so nothing of the last one is left in it
    resting: null, // { playing }: closed just now, and still there out of sight
    tab: "purge", // "purge" | "ticks" | "playlists" | "ranking" | "copies" | "history" | "stats" | "settings"
    purgeData: null, // { track, scanResult, refreshedAt }
    ticks: null, // { track, back, openedAt }: the tracks whose playlists are ticked
    kind: "copies", // "copies" | "versions" | "unplayable" | "forgotten" | "compare"
    copiesOf: null, // the one playlist whose duplicates are shown
    lists: "all", // "all" | "locked" | "kept" | "ignored": the open page of the Playlists tab
    playlist: null, // the one that is open in the Playlists tab
    section: "look", // the open page of the settings
    undo: null, // the entry that History undoes as soon as it opens
    power: false, // the search bar in the middle of the window
    news: null, // { from }: what is new, over the panel
    guide: null, // "first" on the first start, "again" from the settings
    ignored: null, // the first playlist that was ignored, while the panel explains it
    support: null, // the support screen: "moment" when it opened by itself, "weekly" or "asked"
};

let restTimer = null;

export function updateOverlay(patch) {
    const { open, session } = overlayState;
    overlayState = { ...overlayState, ...patch };
    if (patch.open && !open) {
        clearTimeout(restTimer);
        overlayState.session = session + 1;
        overlayState.resting = null;
        // It comes back as it was.
        if (patch.session) overlayState.session = patch.session;
    }
    steps.look(overlayState);
    if (overlayListener) overlayListener(overlayState);
    badgeChanged();
}

export function openStats() {
    if (overlayState.tab === "stats") return;
    updateOverlay({ tab: "stats", support: supportNote.takeWeekly() ? "weekly" : null });
}

// Without a word about why, so it may have been a slip: the panel waits a moment.
export function closeOverlay() {
    const { open, guide, news, support } = overlayState;
    const isPage = open && guide !== "first" && !news?.alone && support !== "moment";
    close(isPage && userPrefs.resumePanel ? { playing: playingUri() } : null);
}

// With a button that says so: the next one starts anew.
export const finishOverlay = () => close(null);

function close(resting) {
    if (overlayState.support === "moment") supportNote.close();
    clearTimeout(restTimer);
    if (resting) restTimer = setTimeout(() => updateOverlay({ resting: null }), RESUME_MS);
    updateOverlay({ open: false, guide: null, news: null, ignored: null, support: null, resting });
}

const playingUri = () => Spicetify.Player.data?.item?.uri;

// Brings back the panel that was closed just now. False when there is none, or when it
// is about a song and another one plays by now.
export function resumeOverlay() {
    const { resting, session, tab } = overlayState;
    if (!resting) return false;
    if (["purge", "ticks"].includes(tab) && resting.playing !== playingUri()) return false;
    updateOverlay({ open: true, session });
    return true;
}

// What the badge says while the playlists are read, or null.
export let loadingText = null;
export function setTriggerLoading(loading, text = "...") {
    loadingText = loading ? text : null;
    badgeChanged();
}
