import { people } from "./people.js";
import { playlistIndex } from "./playlist-index/index.js";

// Who made a playlist, when the list of all playlists did not say so.
export async function learnOwners(playlists) {
    const api = Spicetify.Platform.PlaylistAPI;
    if (typeof api.getMetadata !== "function") return;
    await Promise.all(
        playlists
            .filter((pl) => !pl.owner)
            .map(async (pl) => {
                try {
                    const owner = (await api.getMetadata(pl.uri))?.owner?.uri;
                    if (!owner) return;
                    pl.owner = owner;
                    playlistIndex.revision++;
                } catch {
                    // Unknown: then nothing of it is offered
                }
            })
    );
}

// Your own playlist can have guests who never added anything. Only its own page says so.
const guests = new Map(); // playlist uri: is anyone else in it

export async function learnShared(playlists) {
    const api = Spicetify.Platform.PlaylistAPI;
    if (typeof api.getMetadata !== "function") return;
    const asking = playlists
        .filter(({ uri }) => !guests.has(uri))
        .map(async ({ uri }) => {
            try {
                const metadata = await api.getMetadata(uri);
                people.learn(metadata);
                const count = metadata?.collaborators?.count;
                if (typeof count === "number") {
                    guests.set(uri, count > 1);
                    playlistIndex.revision++;
                }
            } catch {
                // Then the index decides
            }
        });
    // The panel does not wait long for this.
    if (asking.length > 0) {
        await Promise.race([
            Promise.all(asking),
            new Promise((resolve) => setTimeout(resolve, 1000)),
        ]);
    }
}

export function isShared(playlistUri) {
    const pl = playlistIndex.playlists.get(playlistUri);
    if (!pl) return false;
    return Boolean(pl.open) || (guests.get(playlistUri) ?? Boolean(pl.mixed));
}
