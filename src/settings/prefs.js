import { IS_MAC, MAX_YEARS, PREFS_STORAGE_KEY } from "../constants.js";
import { LANGUAGE_NAMES } from "../i18n/languages.js";
import { ACCENTS, DEFAULT_ACCENT } from "./accents.js";

// What a click on the cover of a song does. "twice": open it, and play it on the next.
export const COVER_CLICKS = ["twice", "open", "both", "play"];
const LIST_SORTS = ["name", "own", "spotify", "played", "added", "size"];

// On a Mac, Ctrl+Space belongs to the system: it switches the keyboard language.
const POWER_KEYS = IS_MAC ? "ctrl+shift+space" : "ctrl+space";

export const clampYears = (count) => Math.max(1, Math.min(MAX_YEARS, Math.round(count) || 1));

function loadPrefs() {
    let saved = null;
    try {
        saved = JSON.parse(localStorage.getItem(PREFS_STORAGE_KEY));
    } catch {
        // Fall back to the defaults
    }
    return readPrefs(saved);
}

// Without anything saved these are the defaults.
export function readPrefs(saved) {
    // uri -> { name, imageUrl }, or nothing when it was saved in another shape
    const lists = (value) =>
        value && typeof value === "object" && !Array.isArray(value) ? value : {};
    // Up to 1.5.1 a Mac had the keys of the others. Then they were no choice.
    const isOldMac = IS_MAC && !saved?.macKeys && saved?.shortcutPower === "ctrl+space";
    return {
        addDiagnostics: saved?.addDiagnostics !== false, // to a problem that is reported
        includeLikedInCount: saved?.includeLikedInCount !== false,
        showRowCounts: saved?.showRowCounts !== false,
        showLockMark: saved?.showLockMark !== false,
        checkUpdates: saved?.checkUpdates !== false,
        playlistView: saved?.playlistView === "list" ? "list" : "grid",
        coverClick: COVER_CLICKS.includes(saved?.coverClick) ? saved.coverClick : "twice",
        rankingView: saved?.rankingView === "grid" ? "grid" : "list",
        rankingLiked: saved?.rankingLiked === true, // Liked Songs counts there
        rankingHidesLocked: saved?.rankingHidesLocked === true, // locked ones do not count there
        ticksView: saved?.ticksView === "grid" ? "grid" : "list",
        ticksRecent: saved?.ticksRecent !== false, // is "Recently used" open
        listSort: LIST_SORTS.includes(saved?.listSort) ? saved.listSort : "name",
        listReverse: saved?.listReverse === true,
        // The order you dragged the playlists into: uris (or LIKED_KEY)
        listOrder: Array.isArray(saved?.listOrder)
            ? saved.listOrder.filter((key) => typeof key === "string")
            : [],
        resumePanel: saved?.resumePanel !== false, // a panel closed by accident
        skipAfterRemove: saved?.skipAfterRemove === true,
        findVersions: saved?.findVersions !== false,
        sharedOff: saved?.sharedOff === true,
        // May Duplicates and Compare remove tracks there?
        cleanShared: saved?.cleanShared === true, // your own that others are in
        cleanJoined: saved?.cleanJoined === true, // the ones of someone else
        forgottenYears: clampYears(saved?.forgottenYears ?? 3),
        // A calendar year instead, like 2024. null: go by the number of years.
        forgottenIn: Number.isInteger(saved?.forgottenIn) ? saved.forgottenIn : null,
        shortcut: typeof saved?.shortcut === "string" ? saved.shortcut : "t", // "": off
        shortcutPower:
            typeof saved?.shortcutPower === "string" && !isOldMac
                ? saved.shortcutPower
                : POWER_KEYS,
        macKeys: IS_MAC || saved?.macKeys === true,
        shortcutAdd: typeof saved?.shortcutAdd === "string" ? saved.shortcutAdd : "shift+t",
        accent: ACCENTS.some(({ id }) => id === saved?.accent) ? saved.accent : DEFAULT_ACCENT,
        language: Object.hasOwn(LANGUAGE_NAMES, saved?.language) ? saved.language : "", // "": like Spotify
        // uri (or LIKED_KEY) -> { name, imageUrl }: never ticked on their own
        protectedPlaylists: lists(saved?.protectedPlaylists),
        ignoreExplained: saved?.ignoreExplained === true, // what that means was read
        // Left out everywhere, as if they did not exist. The index never reads them.
        ignoredPlaylists: lists(saved?.ignoredPlaylists),
    };
}

export let userPrefs = loadPrefs();
export const prefsListeners = new Set();

export function updatePrefs(patch) {
    userPrefs = { ...userPrefs, ...patch };
    try {
        localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(userPrefs));
    } catch {
        // ignore
    }
    for (const fn of prefsListeners) {
        try {
            fn(userPrefs, patch);
        } catch {
            // ignore
        }
    }
}

export function isProtected(key) {
    return Object.hasOwn(userPrefs.protectedPlaylists, key);
}

export const isIgnored = (uri) => Object.hasOwn(userPrefs.ignoredPlaylists, uri);

function setListed(pref, key, info) {
    const next = { ...userPrefs[pref] };
    if (info) next[key] = { name: info.name, imageUrl: info.imageUrl || "" };
    else delete next[key];
    updatePrefs({ [pref]: next });
}

export const setProtected = (key, info) => setListed("protectedPlaylists", key, info);

// Only for the index, which has to forget the playlist or read it again.
export const setIgnored = (uri, info) => setListed("ignoredPlaylists", uri, info);
