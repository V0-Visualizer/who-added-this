import { t } from "../i18n/index.js";
import { playlistIndex } from "../playlist-index/index.js";
import { getIdFromUri } from "../spotify/tracks.js";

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
