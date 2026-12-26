import { MAX_STEPS } from "../constants.js";

// The last things that were done, for a report. Only while Spotify runs, and without
// any names.
export const steps = {
    list: [], // [{ at, text }], text can be a function
    view: "",

    add(text) {
        this.list = [...this.list, { at: Date.now(), text }].slice(-MAX_STEPS);
    },

    // Which page is open.
    look({ open, tab, kind, playlist, copiesOf, power }) {
        const one = (tab === "playlists" && playlist) || (tab === "copies" && copiesOf);
        const page = tab === "copies" ? `Cleanup, ${kind}` : tab;
        const view = [open && `${page}${one ? " (one playlist)" : ""}`, power && "search bar"]
            .filter(Boolean)
            .join(" + ");
        if (view === this.view) return;
        this.view = view;
        this.add(view ? `opened ${view}` : "closed the panel");
    },

    // The entry is written before anything happens, so it is only read later.
    change(entry) {
        this.add(() => {
            const out = entry.removedFromPlaylists || [];
            const count = out.reduce((sum, pl) => sum + (pl.count || 1), 0);
            const into = entry.addedTo?.length || entry.movedTo;
            return [
                `changed ${entry.kind || "a track"}`,
                out.length > 0 && `${count} taken out of ${out.length} playlists`,
                entry.removedFromLiked && "out of Liked Songs",
                into && "added to others",
            ]
                .filter(Boolean)
                .join(", ");
        });
    },

    describe() {
        return this.list.map(
            ({ at, text }) =>
                `- ${new Date(at).toISOString().slice(11, 19)} ${typeof text === "function" ? text() : text}`
        );
    },
};
