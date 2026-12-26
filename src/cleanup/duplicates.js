import { purgeGroups } from "../changes/purge.js";
import { digestOf } from "./digests.js";
import { activeLocaleTag, t } from "../i18n/index.js";
import { playlistIndex } from "../playlist-index/index.js";
import { isProtected, userPrefs } from "../settings/prefs.js";
import { isShared } from "../shared.js";

// "joined": it belongs to someone else, "shared": yours, but others are in it too.
export function crowdOf(playlistUri) {
    const pl = playlistIndex.playlists.get(playlistUri);
    if (!pl) return null;
    if (!pl.own) return "joined";
    return isShared(playlistUri) ? "shared" : null;
}

export const crowdPref = (crowd) => (crowd === "joined" ? "cleanJoined" : "cleanShared");
// What is removed there is gone for others too, so the user has to allow it first.
export const isHeld = (playlistUri) => {
    const crowd = crowdOf(playlistUri);
    return Boolean(crowd) && !userPrefs[crowdPref(crowd)];
};

// Every track that is in one playlist more than once. Playlists that are locked, or
// held back because others use them, are marked.
// Local files have no track ID, so they cannot be compared.
export function findDuplicates() {
    return [...playlistIndex.playlists.values()]
        .map((pl) => ({
            uri: pl.uri,
            id: pl.id,
            name: pl.name,
            imageUrl: pl.imageUrl,
            locked: isProtected(pl.uri),
            crowd: crowdOf(pl.uri),
            held: isHeld(pl.uri),
            tracks: digestOf(pl).copies,
        }))
        .filter((group) => group.tracks.length > 0)
        .sort((a, b) => a.name.localeCompare(b.name, activeLocaleTag || "en"));
}

// Keeps one copy of each track, see copiesIn.
export function purgeDuplicates(groups, onStep = () => {}) {
    return purgeGroups(
        groups,
        { kind: "copies" },
        (group) => {
            const ticked = new Set(
                group.tracks.flatMap(({ copies }) => copies.map(({ uri }) => uri))
            );
            return digestOf(playlistIndex.playlists.get(group.uri))
                .copies.filter(({ copies }) => copies.some(({ uri }) => ticked.has(uri)))
                .flatMap(({ copies }) => copies.slice(1));
        },
        (gone) => ({ name: t("copiesCount", { count: gone.length }), artists: "" }),
        onStep
    );
}
