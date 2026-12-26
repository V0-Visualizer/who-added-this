import { digestOf } from "./cleanup/digests.js";
import { PEOPLE_STORAGE_KEY } from "./constants.js";
import { activeLocaleTag, t } from "./i18n/index.js";
import { playlistIndex } from "./playlist-index/index.js";
import { getIdFromUri, normalizeImageUrl } from "./spotify/tracks.js";

// People and shared playlists

// Playlist entries often come with the address of who added them, but no name.
export const people = {
    known: null, // uri: { name, image }
    asked: new Set(),
    listeners: new Set(),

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

    async ask(uri) {
        const id = encodeURIComponent(getIdFromUri(uri));
        // Without this one that never answers would hold up all the others.
        const get = (url) =>
            Promise.race([
                Promise.resolve(Spicetify.CosmosAsync.get(url)).catch(() => null),
                new Promise((resolve) => setTimeout(resolve, 8000, null)),
            ]);
        // Where Spotify's own profile page gets it from.
        const profile = await get(
            `https://spclient.wg.spotify.com/user-profile-view/v3/profile/${id}`
        );
        if (profile?.name) return [profile.name, profile.image_url];
        await this.askPlaylist(uri);
        if (this.load().has(uri)) return [];
        const user = await get(`https://api.spotify.com/v1/users/${id}`);
        return [user?.display_name, user?.images?.[0]?.url];
    },

    // A playlist knows the names of everyone who is in it.
    async askPlaylist(uri) {
        const api = Spicetify.Platform.PlaylistAPI;
        if (typeof api.getMetadata !== "function") return;
        const pl = [...playlistIndex.playlists.values()].find((one) =>
            digestOf(one).others.some((entry) => entry.addedBy === uri)
        );
        if (!pl || this.asked.has(pl.uri)) return;
        this.asked.add(pl.uri);
        try {
            this.learn(await api.getMetadata(pl.uri));
        } catch {
            // The next source may know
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

    // Looks up names and pictures that are missing, each person once per start.
    async want(uris) {
        const missing = [...new Set(uris)].filter(
            (uri) => uri && !this.load().get(uri)?.image && !this.asked.has(uri)
        );
        for (const uri of missing) this.asked.add(uri);
        const next = async () => {
            while (missing.length > 0) {
                const uri = missing.shift();
                this.set(uri, ...(await this.ask(uri)));
                for (const fn of this.listeners) fn();
            }
        };
        await Promise.all([next(), next(), next()]);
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

// Your own playlist can have guests who never added anything. Only its own page says so.
const guests = new Map(); // playlist uri: is anyone else in it

export async function learnShared(playlists) {
    const api = Spicetify.Platform.PlaylistAPI;
    if (typeof api.getMetadata !== "function") return;
    const asking = playlists
        .filter(({ uri }) => !guests.has(uri))
        .map(async ({ uri }) => {
            try {
                const metadata = await api.getMetadata(uri);
                people.learn(metadata);
                const count = metadata?.collaborators?.count;
                if (typeof count === "number") {
                    guests.set(uri, count > 1);
                    playlistIndex.revision++;
                }
            } catch {
                // Then the index decides
            }
        });
    // The panel does not wait long for this.
    if (asking.length > 0) {
        await Promise.race([
            Promise.all(asking),
            new Promise((resolve) => setTimeout(resolve, 1000)),
        ]);
    }
}

export function isShared(playlistUri) {
    const pl = playlistIndex.playlists.get(playlistUri);
    if (!pl) return false;
    return Boolean(pl.open) || (guests.get(playlistUri) ?? Boolean(pl.mixed));
}
