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
    collectEditablePlaylists(root?.items || [], userUri, seen, playlists);
    return playlists;
}

export async function getPlaylistItems(playlistUri) {
    const allItems = [];
    const limit = 1000;
    let offset = 0;

    while (true) {
        const page = await Spicetify.Platform.PlaylistAPI.getContents(playlistUri, {
            offset,
            limit,
        });
        const items = page?.items || [];
        allItems.push(...items);

        const total = page?.totalLength ?? items.length;
        offset += items.length;
        if (items.length === 0 || offset >= total || items.length < limit) {
            break;
        }
    }
    return allItems;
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
