import { entriesOf } from "./entries.js";
import { kept } from "./kept.js";
import { markRecordings } from "./songs.js";
import { cleanupGroup, copiesIn, openPlaylists, versionsIn } from "./versions.js";
import { indexStore } from "../playlist-index/store.js";
import { playlistEdited } from "../signals.js";

// What the cleanup needs to know about a playlist. Worked out once for each time it
// is read, because a large library takes a while.
export const digests = new WeakMap();
playlistEdited.on((pl) => digests.delete(pl));

export const isByOther = ({ addedBy }) =>
    Boolean(addedBy && indexStore.userUri && addedBy !== indexStore.userUri);

export function digestOf(pl) {
    if (!digests.has(pl)) {
        const entries = entriesOf(pl);
        markRecordings(entries);
        digests.set(pl, {
            copies: copiesIn(pl, entries),
            unplayable: entries.filter((entry) => entry.unplayable),
            dated: entries
                .filter((entry) => entry.addedAt)
                .map((entry) => ({ addedAt: entry.addedAt, key: kept.key(entry) })),
            versions: versionsIn(pl, entries),
            others: entries.filter(isByOther),
        });
    }
    return digests.get(pl);
}

// Your own playlists, or the ones of others that you can edit. Those only come when
// asked for: what goes there is gone for the people it belongs to.
export const playlistsOf = (joined = false) =>
    openPlaylists().filter((pl) => pl.own === !joined);

const digestGroups = (kind, joined) =>
    playlistsOf(joined)
        .map((pl) => cleanupGroup(pl, digestOf(pl)[kind]))
        .filter((group) => group.tracks.length > 0);

export const findVersions = (joined) => digestGroups("versions", joined);
export const findUnplayable = (joined) => digestGroups("unplayable", joined);
export const findOthers = (joined) => digestGroups("others", joined);

export const isByMe = ({ addedBy }) => Boolean(addedBy) && addedBy === indexStore.userUri;
export const findMine = (joined) =>
    playlistsOf(joined)
        .map((pl) => cleanupGroup(pl, entriesOf(pl, isByMe)))
        .filter((group) => group.tracks.length > 0);
