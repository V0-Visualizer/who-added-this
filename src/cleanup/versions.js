import { songKey } from "./songs.js";
import { VERSION_GAP_MS } from "../constants.js";
import { activeLocaleTag } from "../i18n/index.js";
import { playlistIndex } from "../playlist-index/index.js";
import { isProtected } from "../settings/prefs.js";
import { getIdFromUri } from "../spotify/tracks.js";

// The first copy stays, or the first one that can be played.
export function copiesIn(pl, entries) {
    const recordings = new Map();
    for (const entry of entries) {
        if (!recordings.has(entry.recording)) recordings.set(entry.recording, []);
        recordings.get(entry.recording).push(entry);
    }
    return [...recordings.values()]
        .filter((copies) => copies.length > 1)
        .map((all) => {
            const stays = all.find((entry) => !entry.unplayable) || all[0];
            const copies = [stays, ...all.filter((entry) => entry !== stays)];
            const id = getIdFromUri(stays.uri);
            return {
                ...stays,
                id,
                key: `${pl.uri}|${id}`,
                copies,
                indexes: copies.map((entry) => entry.index),
                extra: copies.length - 1,
            };
        })
        .sort((a, b) => a.index - b.index);
}

export const cleanupGroup = (pl, tracks) => ({
    uri: pl.uri,
    id: pl.id,
    name: pl.name,
    imageUrl: pl.imageUrl,
    tracks,
});

export const openPlaylists = () =>
    [...playlistIndex.playlists.values()]
        .filter((pl) => !isProtected(pl.uri))
        .sort((a, b) => a.name.localeCompare(b.name, activeLocaleTag || "en"));

// Tracks with their own IDs that are most likely one song: same main artist, same
// title without the release, and nearly the same length.
export function versionsIn(pl, entries) {
    const songs = new Map();
    for (const entry of entries) {
        const key = entry.duration ? songKey(entry) : null;
        if (!key) continue;
        if (!songs.has(key)) songs.set(key, []);
        songs.get(key).push(entry);
    }
    const tracks = [];
    for (const [key, same] of songs) {
        if (same.length < 2) continue;
        const byLength = same.sort((a, b) => a.duration - b.duration);
        while (byLength.length > 0) {
            const { duration } = byLength[0];
            const end = byLength.findIndex((e) => e.duration - duration > VERSION_GAP_MS);
            const set = byLength.splice(0, end === -1 ? byLength.length : end);
            if (new Set(set.map((entry) => entry.recording)).size < 2) continue;
            set.sort((a, b) => a.index - b.index);
            const song = `${pl.uri}|${key}|${duration}`;
            tracks.push(...set.map((entry) => ({ ...entry, song })));
        }
    }
    return tracks;
}
