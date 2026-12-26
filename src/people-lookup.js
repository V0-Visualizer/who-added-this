import { digestOf } from "./cleanup/digests.js";
import { people } from "./people.js";
import { playlistIndex } from "./playlist-index/index.js";
import { getIdFromUri } from "./spotify/tracks.js";

// Asks Spotify for the names and pictures that the playlists did not bring along.
export const peopleLookup = {
    asked: new Set(),
    listeners: new Set(),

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
        if (people.load().has(uri)) return [];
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
            people.learn(await api.getMetadata(pl.uri));
        } catch {
            // The next source may know
        }
    },

    // Looks up names and pictures that are missing, each person once per start.
    async want(uris) {
        const missing = [...new Set(uris)].filter(
            (uri) => uri && !people.load().get(uri)?.image && !this.asked.has(uri)
        );
        for (const uri of missing) this.asked.add(uri);
        const next = async () => {
            while (missing.length > 0) {
                const uri = missing.shift();
                people.set(uri, ...(await this.ask(uri)));
                for (const fn of this.listeners) fn();
            }
        };
        await Promise.all([next(), next(), next()]);
    },
};
