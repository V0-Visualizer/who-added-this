// What a module lower down tells the ones above it, without knowing them. Each listener
// is added by the module that needs it.
function signal() {
    const listeners = new Set();
    const send = (...args) => {
        for (const listener of listeners) listener(...args);
    };
    send.on = (listener) => listeners.add(listener);
    return send;
}

export const badgeChanged = signal(); // something the badge and the row numbers show
export const indexSynced = signal(); // the playlists were compared with Spotify
export const playlistEdited = signal(); // (pl): tracks were taken out of its index entry
