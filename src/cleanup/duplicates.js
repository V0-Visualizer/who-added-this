import { purgeGroups } from "../changes/purge.js";
import { digestOf } from "./digests.js";
import { activeLocaleTag, t } from "../i18n/index.js";
import { isShared } from "../people.js";
import { playlistIndex } from "../playlist-index/index.js";
import { isProtected, userPrefs } from "../settings/prefs.js";
import { getIdFromUri } from "../spotify/tracks.js";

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

// Cleanup: other versions, unplayable, forgotten and common tracks

// Every entry of a playlist once, in order. A relinked track is listed under two
// IDs: entries that share one have the same root, so they are the same track.
// wanted sorts out by the entry itself, before its details are put together.
export function entriesOf(pl, wanted = () => true) {
    const roots = new Map();
    for (const [id, occurrences] of pl.tracksById) {
        const known = occurrences.find((occ) => roots.has(occ));
        const root = known ? roots.get(known) : id;
        for (const occ of occurrences) if (!roots.has(occ)) roots.set(occ, root);
    }
    return [...roots]
        .filter(([occ]) => occ.uri.startsWith("spotify:track:") && wanted(occ))
        .sort(([a], [b]) => a.index - b.index)
        .map(([occ, root]) => ({
            name: t("unknownTrack"),
            artists: "",
            ...playlistIndex.trackMeta.get(getIdFromUri(occ.uri)),
            ...occ,
            root,
            key: `${pl.uri}|${occ.uid || occ.index}`,
            playlist: pl.uri,
        }));
}
