import { entriesOf } from "./duplicates.js";
import { KEPT_STORAGE_KEY } from "../constants.js";
import { activeLocaleTag } from "../i18n/index.js";
import { playlistIndex } from "../playlist-index/index.js";

// Tracks the user chose to keep are not asked about again.
export const kept = {
    load() {
        try {
            const saved = JSON.parse(localStorage.getItem(KEPT_STORAGE_KEY));
            return new Set(Array.isArray(saved) ? saved : []);
        } catch {
            return new Set();
        }
    },
    key: (entry) => `${entry.playlist}|${entry.root}`,
    set(entry, on) {
        const all = this.load();
        if (on) all.add(this.key(entry));
        else all.delete(this.key(entry));
        try {
            localStorage.setItem(KEPT_STORAGE_KEY, JSON.stringify([...all]));
        } catch {
            // Storage is full: it is asked again next time
        }
    },
};

// What was kept and is still in its playlist, by name.
export function findKept() {
    const keep = kept.load();
    const lists = new Set([...keep].map((key) => key.split("|")[0]));
    const found = new Map(); // a track that is in there twice was kept once
    for (const uri of lists) {
        const pl = playlistIndex.playlists.get(uri);
        for (const entry of pl ? entriesOf(pl) : []) {
            const key = kept.key(entry);
            if (keep.has(key) && !found.has(key)) found.set(key, entry);
        }
    }
    return [...found.values()].sort((a, b) =>
        a.name.localeCompare(b.name, activeLocaleTag || "en")
    );
}
