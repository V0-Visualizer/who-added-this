import {
    digestOf,
    digests,
    findOthers,
    findUnplayable,
    findVersions,
    playlistsOf,
} from "./digests.js";
import { findDuplicates } from "./duplicates.js";
import { forgottenTest } from "./forgotten.js";
import { kept } from "./kept.js";
import { openPlaylists } from "./versions.js";
import { playlistIndex } from "../playlist-index/index.js";
import { userPrefs } from "../settings/prefs.js";
import { dayKey } from "../settings/stats.js";
import { indexSynced } from "../signals.js";

export const countTracks = (groups) => groups.reduce((sum, { tracks }) => sum + tracks.length, 0);

// How much there is of each kind. Kept until the index or a setting changes.
export const cleanupCounts = {
    stamp: null,
    value: null,
    preparing: null,

    isReady: () => openPlaylists().every((pl) => digests.has(pl)),

    // Reads the playlists in small steps, so Spotify never stops for it.
    prepare() {
        this.preparing ??= (async () => {
            let since = Date.now();
            for (const pl of openPlaylists()) {
                digestOf(pl);
                if (Date.now() - since < 12) continue;
                await new Promise((resolve) => setTimeout(resolve, 0));
                since = Date.now();
            }
        })().finally(() => (this.preparing = null));
        return this.preparing;
    },

    read() {
        const { protectedPlaylists, findVersions: on } = userPrefs;
        const stamp = [
            playlistIndex.revision,
            Object.keys(protectedPlaylists).join(),
            on,
            userPrefs.forgottenYears,
            userPrefs.forgottenIn,
            userPrefs.cleanShared,
            userPrefs.cleanJoined,
            kept.load().size,
            dayKey(Date.now()),
        ].join("|");
        if (this.stamp !== stamp) {
            this.stamp = stamp;
            const matches = forgottenTest();
            const keep = kept.load();
            const songs = on ? findVersions().flatMap((group) => group.tracks) : [];
            this.value = {
                copies: findDuplicates()
                    .filter((group) => !group.locked && !group.held)
                    .flatMap((group) => group.tracks)
                    .reduce((sum, track) => sum + track.extra, 0),
                versions: new Set(songs.map((track) => track.song)).size,
                unplayable: countTracks(findUnplayable()),
                others: countTracks(findOthers()),
                forgotten: playlistsOf().reduce(
                    (sum, pl) =>
                        sum +
                        digestOf(pl).dated.filter(
                            ({ addedAt, key }) => matches(addedAt) && !keep.has(key)
                        ).length,
                    0
                ),
            };
        }
        return this.value;
    },
};

indexSynced.on(() => cleanupCounts.prepare());
