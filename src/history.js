import { MAX_HISTORY_ITEMS, STORAGE_KEY } from "./constants.js";
import { t } from "./i18n/index.js";
import { steps } from "./reports/steps.js";
import { getIdFromUri } from "./spotify/tracks.js";

// Storage (History & Saved Panel Size)
export function loadHistory() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch (err) {
        console.error("[WhoAddedThis] Failed to read history:", err);
        return [];
    }
}

// Returns false if it could not be saved. When the storage is full, entries that
// were undone already make room. One that can still be undone is never dropped.
export function saveHistory(entries) {
    const kept = entries.slice(0, MAX_HISTORY_ITEMS);
    for (const list of [kept, kept.filter((item) => !item.restored)]) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
            return true;
        } catch (err) {
            console.error("[WhoAddedThis] Failed to save history:", err);
        }
    }
    return false;
}

export function addHistoryEntry(entry) {
    steps.change(entry);
    return saveHistory([entry, ...loadHistory()]);
}

export function updateHistoryEntry(id, patch) {
    const history = loadHistory();
    const idx = history.findIndex((item) => item.id === id);
    if (idx === -1) return false;
    history[idx] = { ...history[idx], ...patch };
    return saveHistory(history);
}

export function deleteHistoryEntry(id) {
    const history = loadHistory().filter((item) => item.id !== id);
    saveHistory(history);
    return history;
}

export function clearHistory() {
    saveHistory([]);
}

// Takes over what an undo needs from an exported file, and nothing else. A file
// can be edited by hand, so every address is checked. Returns null if it is
// not a history.
function readCleanup(raw) {
    const kinds = ["copies", "versions", "unplayable", "forgotten", "others", "compare"];
    if (!kinds.includes(raw?.kind)) return undefined;
    const text = (value) => (typeof value === "string" ? value : undefined);
    return {
        kind: raw.kind,
        years: Number.isInteger(raw.years) ? raw.years : undefined,
        year: Number.isInteger(raw.year) ? raw.year : null,
        by: text(raw.by),
        kept: text(raw.kept),
    };
}

function readExportedEntry(raw) {
    const text = (value) => (typeof value === "string" ? value : "");
    const isUri = (value) => /^spotify:(track|episode|local):\S+$/.test(value);
    const isList = (value) => /^spotify:playlist:\w+$/.test(value);
    const picture = (value) => (/^https:\/\//.test(value) ? value : "");
    const only = (list) => (Array.isArray(list) ? list.filter(isUri) : []);
    if (!raw || !text(raw.id) || !Number.isFinite(raw.timestamp) || !raw.track) return null;
    const { track } = raw;
    const uid = (value) => text(value) || null;
    const number = (value) => (Number.isInteger(value) && value >= 0 ? value : undefined);

    const removedFromPlaylists = [];
    for (const pl of Array.isArray(raw.removedFromPlaylists) ? raw.removedFromPlaylists : []) {
        if (!isList(pl?.uri)) return null;
        const runs = (Array.isArray(pl.runs) ? pl.runs : []).map((run) => {
            const all = Array.isArray(run?.uris) ? run.uris : [];
            if (!all.every(isUri)) return null;
            return {
                index: number(run.index),
                afterUid: uid(run.afterUid),
                beforeUid: uid(run.beforeUid),
                uris: all,
                uids: Array.isArray(run.uids) ? all.map((_, i) => uid(run.uids[i])) : undefined,
                done: number(run.done),
                before: number(run.before),
                restored: run.restored === true,
            };
        });
        if (runs.includes(null) || (runs.length === 0 && !isUri(track.uri))) return null;
        removedFromPlaylists.push({
            uri: pl.uri,
            id: getIdFromUri(pl.uri),
            name: text(pl.name) || t("untitledPlaylist"),
            count: number(pl.count) || 1,
            runs: runs.length > 0 ? runs : undefined,
            pending: pl.pending === true,
            restored: pl.restored === true,
        });
    }
    const readAdded = (added) =>
        isList(added?.uri)
            ? {
                  uri: added.uri,
                  id: getIdFromUri(added.uri),
                  name: text(added.name),
                  uris: only(added.uris),
                  uids: (Array.isArray(added.uids) ? added.uids : []).filter(text),
                  undone: added.undone === true,
              }
            : undefined;
    const addedTo = (Array.isArray(raw.addedTo) ? raw.addedTo : [])
        .map(readAdded)
        .filter(Boolean);
    const addedToLiked = only(raw.addedToLiked);
    const uris = only(track.uris);
    const likedUris = only(raw.likedUris);
    return {
        id: raw.id,
        timestamp: raw.timestamp,
        track: {
            uri: isUri(track.uri) ? track.uri : undefined,
            id: text(track.id),
            name: text(track.name),
            artists: text(track.artists),
            album: text(track.album),
            imageUrl: picture(track.imageUrl),
            uris: uris.length > 0 ? uris : undefined,
        },
        removedFromLiked:
            raw.removedFromLiked === true && (likedUris.length > 0 || isUri(track.uri)),
        likedUris: likedUris.length > 0 ? likedUris : undefined,
        likedRestored: raw.likedRestored === true,
        removedFromPlaylists,
        cleanup: readCleanup(raw.cleanup),
        movedTo: readAdded(raw.movedTo),
        addedTo: addedTo.length > 0 ? addedTo : undefined,
        addedToLiked: addedToLiked.length > 0 ? addedToLiked : undefined,
        addedLikedUndone: raw.addedLikedUndone === true,
        restored: raw.restored === true,
        restoredAt: number(raw.restoredAt) || null,
    };
}

// Adds what is missing here. Returns how many entries that were, or null if the
// file is no history. An entry that is already here stays as it is.
export function importHistory(json) {
    let list;
    try {
        list = JSON.parse(json);
    } catch {
        return null;
    }
    if (!Array.isArray(list)) return null;
    const read = list.map(readExportedEntry).filter(Boolean);
    if (read.length === 0) return null;
    const here = loadHistory();
    const known = new Set(here.map((entry) => entry.id));
    const fresh = read.filter((entry) => !known.has(entry.id) && known.add(entry.id));
    // What is here comes first, so a full history never loses one of its own.
    const room = fresh
        .sort((a, b) => b.timestamp - a.timestamp)
        .slice(0, Math.max(0, MAX_HISTORY_ITEMS - here.length));
    if (room.length === 0) return 0;
    const all = [...here, ...room].sort((a, b) => b.timestamp - a.timestamp);
    return saveHistory(all) ? room.length : null;
}
