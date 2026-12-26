import { isByOther } from "../cleanup/digests.js";

// When something was added to a playlist: by you, and by anyone
const lastAdds = new WeakMap(); // for each time a playlist is read: { mine, any }
export function lastAddsOf(pl) {
    if (!lastAdds.has(pl)) {
        const last = { mine: 0, any: 0 };
        for (const occurrences of pl.tracksById.values()) {
            for (const occ of occurrences) {
                if (occ.addedAt > last.any) last.any = occ.addedAt;
                if (occ.addedAt > last.mine && !isByOther(occ)) last.mine = occ.addedAt;
            }
        }
        lastAdds.set(pl, last);
    }
    return lastAdds.get(pl);
}
export const lastAddTo = (pl) => lastAddsOf(pl).any;
