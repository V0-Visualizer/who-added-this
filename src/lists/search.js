import { playlistIndex } from "../playlist-index/index.js";

// For searching: no accents, no case. Ranks a name: 0 none, 3 the best.
export const searchable = (text) =>
    String(text)
        .replace(/[ıİ]/g, "i")
        .normalize("NFKD")
        .replace(/\p{M}/gu, "")
        .toLowerCase();

export function rankOf(text, words) {
    if (!words.every((word) => text.includes(word))) return 0;
    if (text.startsWith(words[0])) return 3;
    return ` ${text}`.includes(` ${words[0]}`) ? 2 : 1;
}

// Every track in a playlist, ready to be searched. Built again after a change.
export const trackSearch = {
    revision: null,
    size: 0,
    rows: [],

    find(words, most) {
        const { revision, trackMeta, trackToPlaylists } = playlistIndex;
        if (this.revision !== revision || this.size !== trackMeta.size) {
            Object.assign(this, { revision, size: trackMeta.size, rows: [] });
            for (const [id, { name, artists, imageUrl }] of trackMeta) {
                if (!name || !trackToPlaylists.get(id)?.size) continue;
                if (id.includes(":")) continue; // a local file or an episode
                const text = searchable(`${name} ${artists || ""}`);
                this.rows.push({ uri: `spotify:track:${id}`, name, artists, imageUrl, text });
            }
        }
        const found = [[], [], [], []];
        const seen = new Set(); // one song can have several IDs
        for (const row of this.rows) {
            const rank = rankOf(row.text, words);
            if (rank === 0 || seen.has(row.text) || found[rank].length >= most) continue;
            seen.add(row.text);
            found[rank].push(row);
        }
        return [...found[3], ...found[2], ...found[1]].slice(0, most);
    },
};
