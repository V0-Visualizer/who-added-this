import { DAY_MS, LIKED_KEY, STATS_STORAGE_KEY } from "../constants.js";
import { loadHistory, saveHistory } from "../history.js";
import { urisOf } from "../spotify/playlists.js";

export const dayKey = (time) => {
    const date = new Date(time);
    const two = (n) => String(n).padStart(2, "0");
    return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
};

// The Monday that starts the week, or one some weeks earlier or later.
export const weekStart = (time, weeks = 0) => {
    const date = new Date(time);
    date.setHours(12, 0, 0, 0);
    date.setDate(date.getDate() - ((date.getDay() + 6) % 7) + weeks * 7);
    return date.getTime();
};

// What was cleared so far. Kept apart from the history, which can be emptied.
// Never leaves this computer.
export const stats = {
    load() {
        let saved = null;
        try {
            saved = JSON.parse(localStorage.getItem(STATS_STORAGE_KEY));
        } catch {
            // Start over
        }
        const state = {
            since: Date.now(),
            actions: 0,
            total: 0,
            songs: 0,
            copies: 0,
            playlists: {}, // uri or LIKED_KEY: { name, count }
            days: {}, // "2026-01-31": count, for ten weeks
            activeDays: 0,
            lastUndo: 0,
            ...(saved && typeof saved === "object" ? saved : null),
        };
        state.activeDays = Math.max(state.activeDays, Object.keys(state.days).length);
        return state;
    },

    save(state) {
        try {
            localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(state));
        } catch {
            // Storage is full: the numbers stay as they were
        }
    },

    // The first start takes over what is in the history.
    init() {
        try {
            if (localStorage.getItem(STATS_STORAGE_KEY)) return;
        } catch {
            return;
        }
        this.save(this.load());
        const history = loadHistory();
        for (const entry of history) if (!entry.restored) this.record(entry);
        if (history.length > 0) saveHistory(history);
    },

    // Marks what it counts, so an undo takes back exactly that.
    record(entry) {
        const state = this.load();
        const isCopies = !entry.track?.uri && !entry.track?.uris;
        let count = 0;
        const add = (key, name, n) => {
            count += n;
            state.playlists[key] = { name, count: (state.playlists[key]?.count || 0) + n };
        };
        if (entry.removedFromLiked && !entry.likedRestored) {
            entry.likedCounted = entry.likedUris?.length || 1;
            add(LIKED_KEY, "", entry.likedCounted);
        }
        for (const pl of entry.removedFromPlaylists || []) {
            if (pl.pending || pl.restored) continue;
            pl.counted = pl.count || 1;
            add(pl.uri, pl.name, pl.counted);
        }
        if (count === 0) return 0;

        if (isCopies) state.copies += count;
        else state.songs += entry.songsCounted = urisOf(entry.track).length;
        state.total += count;
        state.actions += 1;
        state.since = Math.min(state.since, entry.timestamp);
        const day = dayKey(entry.timestamp);
        if (!(day in state.days)) state.activeDays += 1;
        state.days[day] = (state.days[day] || 0) + count;
        const oldest = dayKey(Date.now() - 70 * DAY_MS);
        for (const key of Object.keys(state.days)) if (key < oldest) delete state.days[key];
        this.save(state);
        return count;
    },

    // One place is back.
    undo(entry, key, count) {
        if (!count) return;
        const state = this.load();
        const less = (from) => Math.max(0, (from || 0) - count);
        state.total = less(state.total);
        if (!entry.songsCounted) state.copies = less(state.copies);
        const place = state.playlists[key];
        if (place) place.count = less(place.count);
        if (!place?.count) delete state.playlists[key];
        const day = dayKey(entry.timestamp);
        if (state.days[day]) state.days[day] = less(state.days[day]);
        state.lastUndo = Date.now();
        this.save(state);
    },

    // The whole entry is back.
    undoSongs(entry) {
        if (!entry.songsCounted) return;
        const state = this.load();
        state.songs = Math.max(0, state.songs - entry.songsCounted);
        this.save(state);
    },
};

export const countOfEntry = (entry) =>
    (entry.likedCounted || 0) +
    entry.removedFromPlaylists.reduce((sum, pl) => sum + (pl.counted || 0), 0);
