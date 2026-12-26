import { MAX_PROBLEMS, PROBLEMS_STORAGE_KEY, VERSION } from "../constants.js";
import { withoutNames } from "./names.js";

// Problems. The last errors stay on this computer, without any names, until the
// person copies them or sends them in a report. Nothing is sent by itself.
export const problems = {
    list: null, // [{ at, where, text, version, count }], the newest first

    load() {
        if (this.list) return this.list;
        try {
            const saved = JSON.parse(localStorage.getItem(PROBLEMS_STORAGE_KEY));
            this.list = Array.isArray(saved) ? saved.filter((item) => item?.where) : [];
        } catch {
            this.list = [];
        }
        return this.list;
    },

    // name is only for the console: it never gets into the list.
    add(where, err, name) {
        console.warn(`[WhoAddedThis] ${where}${name ? ` (${name})` : ""}:`, err);
        try {
            const text = withoutNames(describeError(err), name);
            const old = this.load().find(
                (item) =>
                    item.where === where && item.text === text && item.version === VERSION
            );
            const count = (old?.count || 0) + 1;
            this.list = [
                { at: Date.now(), where, text, version: VERSION, count },
                ...this.list.filter((item) => item !== old),
            ].slice(0, MAX_PROBLEMS);
            localStorage.setItem(PROBLEMS_STORAGE_KEY, JSON.stringify(this.list));
        } catch {
            // Storage is full: the list lasts until the next start.
        }
    },
};

// The message, and where in the file it happened.
function describeError(err) {
    // Spotify also throws plain objects, with the message somewhere inside.
    const inner = [err?.message, err?.error?.message, err?.body?.error?.message, err?.error]
        .concat(err?.statusText, err?.reason)
        .find((text) => typeof text === "string" && text);
    const code = err?.status || err?.code || err?.error?.status;
    const kind = err instanceof Error || err?.stack ? err.name || "Error" : null;
    const parts = typeof err === "string" ? [err] : [kind, code, inner].filter(Boolean);
    if (parts.length === 0) {
        const keys = err && typeof err === "object" ? Object.keys(err).slice(0, 8) : [];
        parts.push(keys.length > 0 ? `object with ${keys.join(", ")}` : `${typeof err}`);
    }
    const message = parts.join(": ").replace(/\s+/g, " "); // one line in a report
    const places = String(err?.stack || "")
        .split("\n")
        .map((line) => line.match(/^\s*at (?:async )?(?:(\S+) )?.*?([^/\\(\s]+:\d+:\d+)\)?$/))
        .filter(Boolean)
        .slice(0, 4)
        .map(([, name, place]) => (name ? `${name} ${place}` : place));
    return [message.slice(0, 300), ...places].join(" < ");
}

// Errors nobody caught, if they come from this file.
export function watchErrors() {
    const isOurs = (...texts) => texts.some((text) => /who-added-this/i.test(text || ""));
    window.addEventListener("error", ({ error, filename }) => {
        if (error && isOurs(filename, error.stack)) problems.add("Uncaught", error);
    });
    window.addEventListener("unhandledrejection", ({ reason }) => {
        if (isOurs(reason?.stack)) problems.add("Uncaught in a promise", reason);
    });
}
