import { PEOPLE_STORAGE_KEY } from "./constants.js";
import { activeLocaleTag, t } from "./i18n/index.js";
import { nameSources } from "./reports/names.js";
import { normalizeImageUrl } from "./spotify/tracks.js";

// Playlist entries often come with the address of who added them, but no name.
export const people = {
    known: null, // uri: { name, image }

    load() {
        if (this.known) return this.known;
        let saved = null;
        try {
            saved = JSON.parse(localStorage.getItem(PEOPLE_STORAGE_KEY));
        } catch {
            // Ask again
        }
        const all = saved && typeof saved === "object" ? Object.entries(saved) : [];
        this.known = new Map(all.filter(([, person]) => typeof person?.name === "string"));
        return this.known;
    },

    get(uri) {
        return this.load().get(uri) || { name: t("someone"), image: "" };
    },

    // Without a picture the one from before stays.
    set(uri, name, image) {
        if (!name) return;
        const old = this.load().get(uri);
        const url = normalizeImageUrl(image);
        const next = { name, image: /^https:/.test(url) ? url : old?.image };
        if (old && old.name === next.name && old.image === next.image) return;
        this.known.set(uri, next);
        try {
            localStorage.setItem(
                PEOPLE_STORAGE_KEY,
                JSON.stringify(Object.fromEntries(this.known))
            );
        } catch {
            // Storage is full: the name lasts until the next start
        }
    },

    learn(metadata) {
        for (const member of metadata?.collaborators?.items || []) {
            const user = member?.user;
            if (user?.uri) {
                this.set(user.uri, user.displayName || user.name, user.images?.[0]?.url);
            }
        }
    },
};

// Making a formatter is slow, and a long playlist needs thousands of dates.
const dayFormats = new Map();
export function formatDay(ts) {
    const locale = activeLocaleTag || "en";
    if (!dayFormats.has(locale)) {
        dayFormats.set(
            locale,
            new Intl.DateTimeFormat(locale, {
                day: "numeric",
                month: "short",
                year: "numeric",
            })
        );
    }
    return dayFormats.get(locale).format(new Date(ts));
}

nameSources.add(() =>
    [...people.load()].flatMap(([uri, person]) => [person.name, uri.split(":").pop()])
);
