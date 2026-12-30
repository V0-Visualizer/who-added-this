import { t } from "../i18n/index.js";
import { problems } from "../reports/problems.js";
import { chunks } from "./liked.js";
import { assertOk, getCurrentUserUri, getIdFromUri, normalizeImageUrl } from "./tracks.js";

function collectEditablePlaylists(items, userUri, seen, out) {
    if (!Array.isArray(items)) return;
    for (const item of items) {
        if (!item) continue;
        if (item.type === "folder" && Array.isArray(item.items)) {
            collectEditablePlaylists(item.items, userUri, seen, out);
        } else if (item.type === "playlist" && item.uri && !seen.has(item.uri)) {
            const isEditable =
                item.isOwnedBySelf === true ||
                item.canAdd === true ||
                item.collaborative === true ||
                (userUri && item.owner?.uri === userUri);

            if (isEditable) {
                const isOwn =
                    item.isOwnedBySelf === true || (userUri && item.owner?.uri === userUri);
                seen.add(item.uri);
                const rawImg = item.images?.[0]?.url || item.image?.url || "";
                out.push({
                    uri: item.uri,
                    id: getIdFromUri(item.uri),
                    name: item.name || t("untitledPlaylist"),
                    imageUrl: normalizeImageUrl(rawImg),
                    totalLength: typeof item.totalLength === "number" ? item.totalLength : null,
                    // Editable without being yours, or open to everyone with the link.
                    open: item.collaborative === true || !isOwn,
                    own: Boolean(isOwn),
                    owner: item.owner?.uri || null, // who made it
                });
            }
        }
    }
}

export async function getAllEditablePlaylists() {
    const userUri = await getCurrentUserUri();
    const root = await Spicetify.Platform.RootlistAPI.getContents();
    const playlists = [];
    const seen = new Set();
    // Without this check a failed answer would look like an empty library.
    if (!Array.isArray(root?.items)) throw new Error("the playlists could not be read");
    collectEditablePlaylists(root.items, userUri, seen, playlists);
    return playlists;
}

const PAGE_SIZE = 1000;
const MAX_PAGES = 1000; // in one read, so that it always ends
const EMPTY_TRIES = 3; // the same page, when it brings nothing new
const READ_TRIES = 3; // the whole playlist, when it changes on the way

const isSameEntry = (a, b) => a?.uri === b?.uri && a?.uid === b?.uid;

// One read from start to end. null: the pages do not fit together, because the
// playlist was edited in between.
async function readPages(playlistUri) {
    const all = [];
    const uids = new Set();
    let total = null; // unknown
    let empty = 0;

    for (let asked = 0; asked < MAX_PAGES; asked++) {
        // Every page starts with the last entry of the one before. If another one is
        // there, the list has moved, even when its length is still the same.
        const overlap = all.length > 0 ? 1 : 0;
        const page = await Spicetify.Platform.PlaylistAPI.getContents(playlistUri, {
            offset: all.length - overlap,
            limit: PAGE_SIZE,
        });
        const items = page?.items;
        if (!Array.isArray(items)) throw new Error("a page of the playlist has no items");

        // Spotify says 0 when it does not know the length.
        const { totalLength } = page;
        if (totalLength > 0 || (totalLength === 0 && all.length + items.length === 0)) {
            if (total !== null && total !== totalLength) return null;
            total = totalLength;
        }
        if (overlap && items.length > 0 && !isSameEntry(items[0], all.at(-1))) return null;
        const more = items.slice(overlap);
        // An entry that comes again has moved.
        if (more.some((item) => item?.uid && uids.has(item.uid))) return null;
        for (const item of more) {
            all.push(item);
            if (item?.uid) uids.add(item.uid);
        }

        if (all.length === total) return all;
        if (total !== null && all.length > total) return null;
        // A short page is not the end: Spotify may send less than was asked for.
        empty = more.length === 0 ? empty + 1 : 0;
        if (empty === EMPTY_TRIES) {
            // Without a total, the end is where only the last entry comes back.
            if (total === null && items.length > 0) return all;
            break;
        }
    }
    throw new Error(`the playlist is incomplete: ${all.length} of ${total ?? "unknown"}`);
}

// Every entry of a playlist, or an error. Never only a part of it: what is missing
// here counts as not in the playlist.
export async function getPlaylistItems(playlistUri) {
    for (let i = 0; i < READ_TRIES; i++) {
        const items = await readPages(playlistUri);
        if (items) return items;
    }
    throw new Error("the pages of the playlist do not fit together");
}

export async function removeFromPlaylist(playlist, occurrences, trackUris) {
    try {
        const payload = occurrences.map((occ) =>
            // Spotify reads uid.length, so it has to be a string.
            ({ uri: occ.uri, uid: occ.uid || "" })
        );
        await Spicetify.Platform.PlaylistAPI.remove(playlist.uri, payload);
        return;
    } catch (err) {
        problems.add("PlaylistAPI.remove fallback", err, playlist.name);
    }

    const uniqueUris = Array.from(new Set(occurrences.map((o) => o.uri).concat(trackUris)));
    for (const part of chunks(uniqueUris, 100)) {
        assertOk(
            await Spicetify.CosmosAsync.del(
                `https://api.spotify.com/v1/playlists/${playlist.id}/tracks`,
                { tracks: part.map((uri) => ({ uri })) }
            )
        );
    }
}

// index is a spot in items; without one the tracks go to the end.
export async function addToPlaylist(playlist, trackUris, items, index, hasLanded) {
    let position = { after: "end" };
    if (index === 0) position = { before: "start" };
    else if (index !== null && items[index - 1]?.uid) {
        position = { after: { uri: items[index - 1].uri, uid: items[index - 1].uid } };
    }

    try {
        await Spicetify.Platform.PlaylistAPI.add(playlist.uri, trackUris, position);
        return;
    } catch (err) {
        problems.add("PlaylistAPI.add fallback", err, playlist.name);
        // An error can also arrive after the tracks did.
        if (await hasLanded()) return;
    }

    assertOk(
        await Spicetify.CosmosAsync.post(
            `https://api.spotify.com/v1/playlists/${playlist.id}/tracks`,
            index === null ? { uris: trackUris } : { uris: trackUris, position: index }
        )
    );
}

// Purge & Restore

// A "track" can stand for several selected ones: then it has a list of uris.
export const urisOf = (track) => track.uris || [track.uri];
