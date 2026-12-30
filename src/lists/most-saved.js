import { recordingKey } from "../cleanup/songs.js";
import { LIKED_KEY } from "../constants.js";
import { activeLocaleTag } from "../i18n/index.js";
import { playlistIndex } from "../playlist-index/index.js";
import { isProtected, userPrefs } from "../settings/prefs.js";
import { searchable } from "./search.js";

// Every song has a place of its own. Those in as many playlists go by name.
const ranked = (rows) => rows.map((row, i) => ({ ...row, rank: i + 1 }));

// The same songs with Liked Songs as one more playlist. liked: a Set of addresses
export function withLiked(rows, liked) {
    const { compare } = new Intl.Collator(activeLocaleTag || "en");
    const all = rows.map((row) =>
        liked.has(row.uri)
            ? { ...row, count: row.count + 1, playlists: [LIKED_KEY, ...row.playlists] }
            : row
    );
    return ranked(all.sort((a, b) => b.count - a.count || compare(a.name, b.name)));
}

// The songs that are in the most playlists, from two on. Counts like the badge does:
// every playlist once, without Liked Songs. Built again after a change.
export const mostSaved = {
    stamp: null,
    rows: [],

    // hidesLocked: what is in locked playlists does not count
    read(hidesLocked = false) {
        const { revision, trackMeta, trackToPlaylists } = playlistIndex;
        const locked = hidesLocked ? Object.keys(userPrefs.protectedPlaylists) : [];
        const stamp = [revision, trackMeta.size, activeLocaleTag, ...locked].join("|");
        if (this.stamp === stamp) return this.rows;
        const { compare } = new Intl.Collator(activeLocaleTag || "en");
        const all = [];
        for (const [id, places] of trackToPlaylists) {
            if (places.size < 2 || id.includes(":")) continue; // a local file or an episode
            const uris = [...places].filter((uri) => !locked.length || !isProtected(uri));
            const count = uris.length;
            if (count < 2) continue;
            const meta = trackMeta.get(id);
            if (meta?.name) all.push({ id, count, meta, uris });
        }
        all.sort((a, b) => b.count - a.count || compare(a.meta.name, b.meta.name));

        const seen = new Set(); // one recording can have several IDs
        const rows = [];
        for (const { id, count, meta, uris } of all) {
            const key = recordingKey(meta) || id;
            if (seen.has(key)) continue;
            seen.add(key);
            const lists = uris.map((uri) => playlistIndex.playlists.get(uri)).filter(Boolean);
            const names = lists.map((pl) => pl.name).join(" ");
            const dates = lists.flatMap((pl) =>
                pl.tracksById.get(id).map((occ) => occ.addedAt || 0)
            );
            rows.push({
                uri: `spotify:track:${id}`,
                name: meta.name,
                artists: meta.artists || "",
                imageUrl: meta.imageUrl,
                count,
                playlists: lists.map((pl) => pl.uri),
                addedAt: dates.reduce((a, b) => Math.max(a, b), 0), // the last time
                text: searchable(`${meta.name} ${meta.artists || ""} ${names}`),
            });
        }
        // Those with a cover come first, there is only room for some.
        const plain = (uri) => (playlistIndex.playlists.get(uri).imageUrl ? 0 : 1);
        for (const row of rows) row.playlists.sort((a, b) => plain(a) - plain(b));
        Object.assign(this, { stamp, rows: ranked(rows) });
        return this.rows;
    },
};
