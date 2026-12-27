import { LIKED_KEY } from "../constants.js";

// When each playlist was played last. Spotify keeps that for its own library.
export const lastPlayed = {
    times: new Map(),

    async load() {
        const times = new Map();
        const limit = 200;
        let offset = 0;
        while (offset < 10000) {
            const page = await Spicetify.Platform.LibraryAPI.getContents({
                flattenTree: true,
                offset,
                limit,
            });
            const items = page?.items || [];
            for (const { uri, lastPlayedAt } of items) {
                const time = lastPlayedAt ? new Date(lastPlayedAt).getTime() : 0;
                if (!uri || !(time > 0)) continue;
                times.set(/:collection(:tracks)?$/.test(uri) ? LIKED_KEY : uri, time);
            }
            offset += items.length;
            // A short page is only the end when Spotify does not say how many there are.
            const total = page?.totalLength ?? (items.length < limit ? offset : Infinity);
            if (items.length === 0 || offset >= total) break;
        }
        this.times = times;
    },
};
