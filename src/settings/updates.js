import {
    DAY_MS,
    fileOfVersion,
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

    // null, or the newer version. ready: it can be had now. From Marketplace that is only
    // so once its file was really there, and nothing tells people to update before.
    available() {
        const { version, fetched } = this.load();
        if (!this.isNewer(version)) return null;
        return { version, ready: !FROM_MARKETPLACE || fetched === version };
    },

    // Its file could not be loaded after all. The next check looks again.
    notReady() {
        this.save({ ...this.load(), fetched: null });
    },

    notify() {
        for (const fn of this.listeners) fn();
    },

    // Says if GitHub answered. Without force it asks once a day, or after an hour if
    // that failed or the new file was not there yet.
    async check({ force = false } = {}) {
        const { checkedAt = 0, triedAt = 0 } = this.load();
        const within = (time, span) => Math.abs(Date.now() - time) < span;
        if (this.running) return this.running;
        if (!force) {
            if (!userPrefs.checkUpdates) return false;
            const waiting = this.available()?.ready === false;
            if (within(checkedAt, DAY_MS) && !waiting) return false;
            if (within(triedAt, UPDATE_RETRY_MS)) return false;
        }
        this.running = this.ask();
        const answered = await this.running;
        this.running = null;
        this.notify();
        return answered;
    },

    // Loads the file of that version. The browser keeps it, so the next start is quick.
    async isThere(version) {
        try {
            const res = await fetch(fileOfVersion(version), {
                credentials: "omit",
                signal: AbortSignal.timeout(20000),
            });
            return res.ok && (await res.text()).includes(`// VERSION: ${version}\n`);
        } catch {
            return false;
        }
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
            if (!/^\d+\.\d+\.\d+$/.test(version)) return false;
            let { fetched } = this.load();
            if (FROM_MARKETPLACE && this.isNewer(version) && fetched !== version)
                fetched = (await this.isThere(version)) ? version : null;
            const now = Date.now();
            this.save({ version, fetched, checkedAt: now, triedAt: now });
            return true;
        } catch {
            return false; // Offline, or GitHub is not reachable from here.
        }
    },
};
