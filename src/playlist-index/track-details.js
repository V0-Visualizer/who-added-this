import { t } from "../i18n/index.js";
import { playlistIndex } from "./index.js";
import { problems } from "../reports/problems.js";
import { getIdFromUri, normalizeImageUrl } from "../spotify/tracks.js";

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

    try {
        const data = await Spicetify.CosmosAsync.get(
            `https://api.spotify.com/v1/tracks/${trackId}`
        );
        return {
            uri: trackUri,
            id: trackId,
            name: data?.name || t("unknownTrack"),
            artists: (data?.artists || []).map((a) => a.name).join(", ") || t("unknownArtist"),
            album: data?.album?.name || "",
            imageUrl: data?.album?.images?.[1]?.url || data?.album?.images?.[0]?.url || "",
        };
    } catch (err) {
        problems.add("Track metadata fetch failed", err);
        return {
            uri: trackUri,
            id: trackId,
            name: trackId || trackUri,
            artists: t("unknownArtist"),
            album: "",
            imageUrl: "",
        };
    }
}
