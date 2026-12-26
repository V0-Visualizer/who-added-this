import { DAY_MS, SUPPORT_STORAGE_KEY } from "../constants.js";
import { dayKey, stats, weekStart } from "./stats.js";

// The support screen opens by itself only when the extension has just been useful:
// after a large cleanup or a round number, to someone who has used it on more than
// one day, when nothing failed and nothing was undone lately. At least two weeks lie
// in between, a month or more after "Not now", and after three of those it stays away.
// Besides that it leads into the statistics once in every calendar week, with the
// numbers of the week before. (week: the last one it did, recapAt: not before)
export const supportNote = {
    milestones: [25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000],

    load() {
        try {
            const saved = JSON.parse(localStorage.getItem(SUPPORT_STORAGE_KEY));
            if (saved && typeof saved === "object") return saved;
        } catch {
            // Start over
        }
        return { quietUntil: 0, closed: 0, over: false };
    },

    save(state) {
        try {
            localStorage.setItem(SUPPORT_STORAGE_KEY, JSON.stringify(state));
        } catch {
            // Storage is full
        }
    },

    isQuiet() {
        const { over, quietUntil } = this.load();
        return over || Date.now() < quietUntil;
    },

    // count: what the last cleanup removed
    isGoodMoment(count) {
        const { total, actions, activeDays, lastUndo } = stats.load();
        const reached = this.milestones.some((at) => total >= at && total - count < at);
        return (
            !this.isQuiet() &&
            (count >= 10 || reached) &&
            total >= 15 &&
            actions >= 3 &&
            activeDays >= 2 &&
            Date.now() - lastUndo > DAY_MS
        );
    },

    opened() {
        const now = Date.now();
        this.save({
            ...this.load(),
            quietUntil: now + 14 * DAY_MS,
            recapAt: now + 2 * DAY_MS,
        });
    },

    // On the way to the statistics. Says yes once a week, and never to a supporter.
    takeWeekly() {
        const state = this.load();
        const now = Date.now();
        const week = dayKey(weekStart(now));
        if (state.over || state.week === week || now < (state.recapAt || 0)) return false;
        if (stats.load().total === 0) return false;
        // Not twice on one day either.
        const quietUntil = Math.max(state.quietUntil, now + DAY_MS);
        this.save({ ...state, quietUntil, week });
        return true;
    },

    close() {
        const state = this.load();
        state.closed += 1;
        state.over = state.over || state.closed >= 3;
        state.quietUntil = Date.now() + state.closed * 30 * DAY_MS;
        this.save(state);
    },
};
