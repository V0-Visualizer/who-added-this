import { COPY_GAP_MS } from "../constants.js";

// What a release adds to a title. Live, remix, acoustic and the like stay in the
// title, because those are other recordings.
const RELEASE_WORDS =
    /\b(re-?master(ed)?|(single|album|original|mono|stereo|lp|ep|explicit|clean|radio) (version|edit|mix)|deluxe|bonus track|anniversary|mono|stereo|explicit|feat\.?|ft\.?|featuring)(?!\w)/;
const OTHER_RECORDING =
    /\b(live|remix|acoustic|instrumental|karaoke|demo|cover|sped|slowed|orchestral|session|unplugged)\b/;

export function songKey({ name, artists }) {
    const plain = (text) =>
        text
            .normalize("NFKD")
            .replace(/\p{M}/gu, "")
            .toLowerCase();
    const drop = (whole, inner) =>
        RELEASE_WORDS.test(inner) && !OTHER_RECORDING.test(inner) ? " " : whole;
    const title = plain(name)
        .replace(/[([]([^)\]]*)[)\]]/g, drop)
        .replace(/\s[-–—]\s(.*)$/, drop)
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim();
    const artist = plain(artists.split(", ")[0]).trim();
    return title && artist ? `${artist}|${title}` : null;
}

// Spotify can give one recording several IDs, for example when an album is uploaded
// again. Then the title, all artists, the album and the length are the same.
// A clean edition of an explicit track is another recording.
export const recordingKey = ({ name, artists, album, duration, explicit }) =>
    duration && name && album
        ? [name, artists, album, Boolean(explicit)].join("|").toLowerCase()
        : null;

// Marks the entries that are the same recording with the same value.
export function markRecordings(entries) {
    const links = new Map();
    const rootOf = (id) => {
        while (links.has(id)) id = links.get(id);
        return id;
    };
    const recordings = new Map();
    for (const entry of entries) {
        const key = recordingKey(entry);
        if (!key) continue;
        if (!recordings.has(key)) recordings.set(key, []);
        recordings.get(key).push(entry);
    }
    for (const same of recordings.values()) {
        if (same.length < 2) continue;
        let [first] = same.sort((a, b) => a.duration - b.duration);
        for (const entry of same) {
            if (entry.duration - first.duration > COPY_GAP_MS) first = entry;
            const [a, b] = [rootOf(first.root), rootOf(entry.root)];
            if (a !== b) links.set(b, a);
        }
    }
    for (const entry of entries) entry.recording = rootOf(entry.root);
}
