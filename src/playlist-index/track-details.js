import { t } from "../i18n/index.js";
import { playlistIndex } from "./index.js";
import { problems } from "../reports/problems.js";
import { chunks } from "../spotify/liked.js";
import { assertOk, getIdFromUri, normalizeImageUrl } from "../spotify/tracks.js";

export async function getTrackMetadata(trackUri) {
    const trackId = getIdFromUri(trackUri);

    const currentItem = Spicetify.Player.data?.item;
    if (currentItem && currentItem.uri === trackUri) {
        const meta = currentItem.metadata || {};
        const artists = Array.isArray(currentItem.artists)
            ? currentItem.artists.map((a) => a.name).join(", ")
            : meta.artist_name || t("unknownArtist");
        const imageUrl = currentItem.album?.images?.[0]?.url || meta.image_url || "";
        return {
            uri: trackUri,
            id: trackId,
            name: currentItem.name || meta.title || t("unknownTrack"),
            artists,
            album: currentItem.album?.name || meta.album_title || "",
            imageUrl: normalizeImageUrl(imageUrl),
        };
    }

    const indexed = playlistIndex.trackMeta.get(trackId);
    if (indexed) return { uri: trackUri, id: trackId, ...indexed };

    const [found] = await readDetails([trackUri]);
    if (found) return found;
    return {
        uri: trackUri,
        id: trackId,
        name: t("unknownTrack"),
        artists: t("unknownArtist"),
        album: "",
        imageUrl: "",
    };
}

// Spotify's own way to read many tracks at once. The Web API soon says "too many
// requests", so it is only asked when this one is missing or fails.
const DETAILS_CHUNK = 50;
async function askSpotify(uris) {
    const { Definitions, Request } = Spicetify.GraphQL || {};
    const query = Definitions?.decorateContextTracks;
    if (!query || !Request) return []; // The diagnostics say so already.
    const answer = await Request(query, { uris });
    const tracks = answer?.data?.tracks;
    if (!Array.isArray(tracks)) {
        throw new Error(answer?.errors?.[0]?.message || "tracks could not be read");
    }
    return tracks
        .filter((track) => track?.uri && track.name)
        .map((track) => ({
            uri: track.uri,
            name: track.name,
            artists: (track.artists?.items || []).map((a) => a?.profile?.name),
            album: track.albumOfTrack?.name,
            imageUrl: track.albumOfTrack?.coverArt?.sources?.[0]?.url,
        }));
}

async function askWebApi(uri) {
    const data = await Spicetify.CosmosAsync.get(
        `https://api.spotify.com/v1/tracks/${getIdFromUri(uri)}`
    );
    assertOk(data);
    if (!data?.name) throw new Error("track without a name");
    const images = data.album?.images || [];
    return {
        uri,
        name: data.name,
        artists: (data.artists || []).map((a) => a.name),
        album: data.album?.name,
        imageUrl: (images[1] || images[0])?.url,
    };
}

// The details of up to DETAILS_CHUNK tracks. Those that nobody knows are left out.
async function readDetails(uris) {
    let found = [];
    try {
        found = await askSpotify(uris);
    } catch (err) {
        problems.add("Track details failed", err);
    }
    const known = new Set(found.map(({ uri }) => uri));
    let failed = 0;
    for (const uri of uris) {
        if (known.has(uri) || !uri.startsWith("spotify:track:")) continue;
        try {
            found.push(await askWebApi(uri));
        } catch (err) {
            problems.add("Track metadata fetch failed", err);
            if (++failed === 3) break; // The next one would fail too.
        }
    }
    return found.map(({ uri, name, artists, album, imageUrl }) => ({
        uri,
        id: getIdFromUri(uri),
        name,
        artists: artists.filter(Boolean).join(", ") || t("unknownArtist"),
        album: album || "",
        imageUrl: normalizeImageUrl(imageUrl || ""),
    }));
}

// Tracks that are in none of your playlists are not in the index. This adds what is
// missing. Only real answers are kept, so a failed one is asked for again next time.
const asked = new Map(); // uri -> the run that reads it
export async function learnTracks(uris, onPart = () => {}) {
    const isMissing = (uri) =>
        uri.startsWith("spotify:track:") && !playlistIndex.trackMeta.has(getIdFromUri(uri));
    const missing = [...new Set(uris)].filter(isMissing);
    const others = new Set(missing.map((uri) => asked.get(uri)).filter(Boolean));
    const mine = missing.filter((uri) => !asked.has(uri));
    const run = async () => {
        for (const part of chunks(mine, DETAILS_CHUNK)) {
            const list = await readDetails(part);
            if (list.length === 0) return; // Spotify does not answer now.
            for (const meta of list) playlistIndex.trackMeta.set(meta.id, meta);
            onPart();
        }
    };
    const reading = run().finally(() => mine.forEach((uri) => asked.delete(uri)));
    for (const uri of mine) asked.set(uri, reading);
    await Promise.all([reading, ...others]);
    if (others.size > 0) onPart();
}
