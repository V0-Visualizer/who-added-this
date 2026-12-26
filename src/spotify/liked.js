import { problems } from "../reports/problems.js";
import { assertOk, getIdFromUri, isTrackLiked } from "./tracks.js";

export const LIKED_CHUNK = 50; // the most the Web API takes at once

export function chunks(list, size) {
    return Array.from({ length: Math.ceil(list.length / size) }, (_, i) =>
        list.slice(i * size, (i + 1) * size)
    );
}

const joinIds = (uris) => encodeURIComponent(uris.map(getIdFromUri).join(","));

export async function filterLiked(uris) {
    if (uris.length === 1) return (await isTrackLiked(uris[0])) ? uris : [];
    const liked = [];
    for (const part of chunks(uris, LIKED_CHUNK)) {
        let answers = null;
        try {
            answers = await Spicetify.Platform.LibraryAPI.contains(...part);
        } catch {
            // fallback
        }
        if (!Array.isArray(answers)) {
            answers = await Spicetify.CosmosAsync.get(
                `https://api.spotify.com/v1/me/tracks/contains?ids=${joinIds(part)}`
            ).catch(() => []);
        }
        liked.push(...part.filter((_, i) => Array.isArray(answers) && answers[i]));
    }
    return liked;
}

// Both take up to LIKED_CHUNK tracks.
export async function removeFromLiked(uris) {
    try {
        await Spicetify.Platform.LibraryAPI.remove({ uris });
        return;
    } catch (err) {
        problems.add("LibraryAPI.remove fallback", err);
    }
    assertOk(
        await Spicetify.CosmosAsync.del(
            `https://api.spotify.com/v1/me/tracks?ids=${joinIds(uris)}`
        )
    );
}

export async function addToLiked(uris) {
    try {
        await Spicetify.Platform.LibraryAPI.add({ uris });
        return;
    } catch (err) {
        problems.add("LibraryAPI.add fallback", err);
    }
    assertOk(
        await Spicetify.CosmosAsync.put(
            `https://api.spotify.com/v1/me/tracks?ids=${joinIds(uris)}`
        )
    );
}
