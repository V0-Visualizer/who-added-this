import { learnTracks } from "../playlist-index/track-details.js";
import { useEffect, useState } from "./react.js";

// Reads the names of the songs a list shows, when they are missing: isKnown(uri) tells.
// Returns true while it reads. Every list is asked for once, so a song that nobody knows
// is not asked for forever.
export function useSongNames(uris, isKnown) {
    const list = uris.join();
    const [done, setDone] = useState("");
    const [, redraw] = useState(null);
    const missing = uris.filter((uri) => !isKnown(uri));
    useEffect(() => {
        if (missing.length === 0) return;
        let alive = true;
        learnTracks(missing, () => alive && redraw({}))
            .catch(() => {})
            .then(() => alive && setDone(list));
        return () => {
            alive = false;
        };
    }, [list]);
    return missing.length > 0 && done !== list;
}
