import { digestOf, playlistsOf } from "./digests.js";
import { entriesOf } from "./duplicates.js";
import { kept } from "./kept.js";
import { cleanupGroup } from "./versions.js";
import { userPrefs } from "../settings/prefs.js";

// Says for a date if a track from then counts as forgotten.
export function forgottenTest() {
    const { forgottenYears, forgottenIn } = userPrefs;
    if (forgottenIn !== null) {
        const [from, to] = [0, 1].map((n) => new Date(forgottenIn + n, 0, 1).getTime());
        return (time) => time >= from && time < to;
    }
    const limit = new Date();
    limit.setFullYear(limit.getFullYear() - forgottenYears);
    return (time) => time < limit.getTime();
}

// The calendar years in which tracks were added, the latest first.
export function yearsAdded(joined) {
    const years = new Set();
    for (const pl of playlistsOf(joined)) {
        for (const { addedAt } of digestOf(pl).dated) years.add(new Date(addedAt).getFullYear());
    }
    return [...years].sort((a, b) => b - a);
}

export function findForgotten(joined) {
    const matches = forgottenTest();
    const keep = kept.load();
    return playlistsOf(joined)
        .map((pl) =>
            cleanupGroup(
                pl,
                entriesOf(pl, (occ) => occ.addedAt && matches(occ.addedAt)).filter(
                    (entry) => !keep.has(kept.key(entry))
                )
            )
        )
        .filter((group) => group.tracks.length > 0);
}
