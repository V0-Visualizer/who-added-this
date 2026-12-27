import { problems } from "../reports/problems.js";
import { assertOk, getIdFromUri } from "./tracks.js";

export const LIKED_CHUNK = 50; // the most the Web API takes at once

export function chunks(list, size) {
    return Array.from({ length: Math.ceil(list.length / size) }, (_, i) =>
        list.slice(i * size, (i + 1) * size)
    );
}

const joinIds = (uris) => encodeURIComponent(uris.map(getIdFromUri).join(","));

// Which of up to LIKED_CHUNK tracks are in Liked Songs. An error if nobody can say.
async function askLiked(uris) {
    const isAnswer = (list) => Array.isArray(list) && list.length >= uris.length;
    let answers = null;
    try {
        answers = await Spicetify.Platform.LibraryAPI.contains(...uris);
        if (typeof answers === "boolean") answers = [answers];
    } catch {
        // fallback
    }
    if (!isAnswer(answers)) {
        answers = await Spicetify.CosmosAsync.get(
            `https://api.spotify.com/v1/me/tracks/contains?ids=${joinIds(uris)}`
        );
    }
    if (!isAnswer(answers)) throw new Error("Liked Songs could not be read");
    return uris.filter((_, i) => answers[i]);
}

// Before a change it has to be certain, so this one fails when it is not.
export async function readLiked(uris) {
    const liked = [];
    for (const part of chunks(uris, LIKED_CHUNK)) liked.push(...(await askLiked(part)));
    return liked;
}

// To show it: what is unknown counts as not liked.
export async function filterLiked(uris) {
    const liked = [];
    for (const part of chunks(uris, LIKED_CHUNK)) {
        try {
            liked.push(...(await askLiked(part)));
        } catch (err) {
            problems.add("Liked check failed", err);
        }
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
