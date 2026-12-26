import {
    CDN_DELAY_MS,
    DAY_MS,
    FROM_MARKETPLACE,
    RELEASE_API,
    UPDATE_RETRY_MS,
    UPDATE_STORAGE_KEY,
    VERSION,
} from "../constants.js";
import { userPrefs } from "./prefs.js";

export const updates = {
    listeners: new Set(),
    running: null, // the promise of a check that is under way

    load() {
        try {
            const saved = JSON.parse(localStorage.getItem(UPDATE_STORAGE_KEY));
            if (saved && typeof saved === "object") return saved;
        } catch {
            // Ask again
        }
        return {};
    },

    save(state) {
        try {
            localStorage.setItem(UPDATE_STORAGE_KEY, JSON.stringify(state));
        } catch {
            // Storage is full
        }
    },

    isNewer(version, than = VERSION) {
        const parts = (text) => /^(\d+)\.(\d+)\.(\d+)$/.exec(text)?.slice(1).map(Number);
        const theirs = parts(version);
        const ours = parts(than);
        const at = theirs && ours ? theirs.findIndex((n, i) => n !== ours[i]) : -1;
        return at !== -1 && theirs[at] > ours[at];
    },

    // null, or the newer version. ready: installing or restarting brings it now.
    available() {
        const { version, publishedAt } = this.load();
        if (!this.isNewer(version)) return null;
        const ready = !FROM_MARKETPLACE || Date.now() - publishedAt > CDN_DELAY_MS;
        return { version, ready };
    },

    notify() {
        for (const fn of this.listeners) fn();
    },

    // Says if GitHub answered. Without force it asks once a day, or an hour after a failure.
    async check({ force = false } = {}) {
        const { checkedAt = 0, triedAt = 0 } = this.load();
        const within = (time, span) => Math.abs(Date.now() - time) < span;
        if (this.running) return this.running;
        if (!force) {
            if (!userPrefs.checkUpdates) return false;
            if (within(checkedAt, DAY_MS) || within(triedAt, UPDATE_RETRY_MS)) return false;
        }
        this.running = this.ask();
        const answered = await this.running;
        this.running = null;
        this.notify();
        return answered;
    },

    async ask() {
        this.save({ ...this.load(), triedAt: Date.now() });
        try {
            const res = await fetch(RELEASE_API, {
                credentials: "omit",
                signal: AbortSignal.timeout(10000),
            });
            if (!res.ok) return false;
            const release = await res.json();
            const version = String(release.tag_name).replace(/^v/, "");
            const publishedAt = Date.parse(release.published_at);
            if (!/^\d+\.\d+\.\d+$/.test(version) || !publishedAt) return false;
            const now = Date.now();
            this.save({ version, publishedAt, checkedAt: now, triedAt: now });
            return true;
        } catch {
            return false; // Offline, or GitHub is not reachable from here.
        }
    },
};
