// A stand-in for Spotify Desktop: a now playing bar plus the parts of the
// Spicetify API that Who Added This?! uses. All names and covers are made up.
(function () {
    "use strict";

    const svg = (body) =>
        `data:image/svg+xml,${encodeURIComponent(
            `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${body}</svg>`
        )}`;
    const covers = {
        track: svg(
            '<rect width="64" height="64" fill="#1f3a5f"/><circle cx="42" cy="24" r="15" fill="#f2b04a"/><path d="M0 46q16-12 32 0t32 0v18H0z" fill="#0f1f36"/>'
        ),
        late: svg(
            '<rect width="64" height="64" fill="#2a1840"/><circle cx="32" cy="32" r="18" fill="#c06be0"/><circle cx="40" cy="27" r="16" fill="#2a1840"/>'
        ),
        road: svg(
            '<rect width="64" height="64" fill="#d9823b"/><path d="M26 64 31 24h2l5 40z" fill="#3a2417"/><rect y="20" width="64" height="4" fill="#f3c98b"/>'
        ),
        gym: svg(
            '<rect width="64" height="64" fill="#17635a"/><path d="M8 32h48M16 20v24M48 20v24" stroke="#d6f5df" stroke-width="7"/>'
        ),
        rain: svg(
            '<rect width="64" height="64" fill="#4b6275"/><path d="M14 10 8 30M30 14l-6 20M46 8l-6 20M56 28l-6 20M38 36l-6 20M18 40l-5 16" stroke="#c6d9e6" stroke-width="4"/>'
        ),
        dance: svg(
            '<rect width="64" height="64" fill="#b8264f"/><path d="M0 64 32 8l32 56z" fill="#ffd0a8"/><path d="M16 64l16-28 16 28z" fill="#b8264f"/>'
        ),
    };
    const item = (id, name, artist, art, uid) => ({
        uri: `spotify:track:${id}`,
        uid,
        name,
        artists: [{ name: artist }],
        album: { name: `${name} EP`, images: [{ url: covers[art] }] },
    });

    const current = item("PAPERLANTERNS", "Paper Lanterns", "Mira Okafor", "track");
    const other = item("GLASSHARBOUR", "Glass Harbour", "The Low Tide", "rain", "o1");
    const copy = (uid) => ({ ...current, uid });

    const mock = {
        current,
        liked: true,
        playlists: {
            "Late night drive": { art: "late", items: [other, copy("a1")] },
            "Road trip 2026": { art: "road", items: [copy("b1"), other, copy("b2")] },
            "Gym rotation": { art: "gym", items: [copy("c1")] },
            "Rainy Sunday": { art: "rain", items: [other, copy("d1")] },
            "Kitchen dance floor": { art: "dance", items: [copy("e1")] },
            Unrelated: { art: "gym", items: [other] },
        },
        notifications: [],
        menus: { all: [],},
        reads: [],
        opDelay: 0,
        skips: 0,
        played: [],
        player: [], // listeners
        pages: [],
        failRead: new Set(),
        failRemove: new Set(),
        failAdd: new Set(),
        locale: "en",
    };
    window.mock = mock;
    window.mockEdited = (name) => changed(uriOf(name));

    const uriOf = (name) => `spotify:playlist:${name.replace(/\W/g, "")}`;
    const find = (uri) => Object.entries(mock.playlists).find(([name]) => uriOf(name) === uri);
    const wait = () => new Promise((r) => setTimeout(r, mock.opDelay));
    const place = (list, position, added) => {
        const { before, after } = position;
        if (before === "start") list.unshift(...added);
        else if (after === "end") list.push(...added);
        else {
            const at = list.findIndex((it) => it.uid === (after || before).uid);
            if (at === -1) throw new Error("unknown row");
            list.splice(after ? at + 1 : at, 0, ...added);
        }
    };
    const known = new Map(); // every track that was read once, by uri
    const listeners = [];
    const changed = (uri) => listeners.forEach((fn) => fn({ data: { uri, error: null } }));

    window.Spicetify = {
        React: window.React,
        ReactDOM: window.ReactDOM,
        Locale: { getLocale: () => mock.locale },
        URI: {
            Type: { TRACK: "track" },
            fromString: (uri) => ({ type: uri.split(":")[1] }),
        },
        Player: {
            data: { item: current },
            addEventListener: (type, fn) => mock.player.push(fn),
            next: () => mock.skips++,
            isPlaying: () => mock.playing === true,
            playUri: async (uri) => {
                mock.played.push(uri);
                Spicetify.Player.data = { item: known.get(uri) || current };
                mock.playing = true;
                mock.player.forEach((fn) => fn());
            },
            togglePlay: () => {
                mock.played.push("toggle");
                mock.playing = !mock.playing;
                mock.player.forEach((fn) => fn());
            },
        },
        CosmosAsync: {
            get: async () => ({ code: 429 }),
            put: async () => ({ code: 429 }),
            post: async () => ({ code: 429 }),
            del: async () => ({ code: 429 }),
        },
        showNotification: (text, isError = false) => mock.notifications.push({ text, isError }),
        ContextMenu: {
            Item: class {
                constructor(name, onClick, shouldAdd) {
                    Object.assign(this, { name, onClick, shouldAdd });
                }
                register() {
                    const kinds = {
                        "Find duplicates": "copies",
                        "Add to / remove from playlists": "ticks",
                    };
                    mock.menus[kinds[this.name] || "context"] = this;
                    mock.menus.all.push(this); // in any language
                }
                deregister() {
                    mock.menus.context = null;
                }
            },
        },
        Menu: {
            Item: class {
                constructor(name, checked, onClick) {
                    Object.assign(this, { name, onClick });
                }
                register() {
                    mock.menus.profile = this;
                }
                deregister() {
                    mock.menus.profile = null;
                }
            },
        },
        Platform: {
            Session: { user: { uri: "spotify:user:demo" } },
            History: { push: (path) => mock.pages.push(path) },
            LibraryAPI: {
                // Played last: Kitchen, then Gym. The others never.
                getContents: async () => ({
                    items: Object.keys(mock.playlists).map((name) => ({
                        uri: uriOf(name),
                        lastPlayedAt:
                            { "Gym rotation": "2026-01-01", "Kitchen dance floor": "2026-02-01" }[
                                name
                            ] || null,
                    })),
                }),
                contains: async (...uris) => uris.map((uri) => uri === current.uri && mock.liked),
                remove: async () => {
                    await wait();
                    mock.liked = false;
                },
                add: async () => {
                    await wait();
                    mock.liked = true;
                },
                getEvents: () => ({ addListener() {} }),
            },
            RootlistAPI: {
                createPlaylist: async (name) => {
                    await wait();
                    if (mock.failCreate) throw new Error("create failed");
                    mock.playlists[name] = { art: "gym", items: [] };
                    return uriOf(name);
                },
                getContents: async () => {
                    const all = Object.entries(mock.playlists).map(([name, pl]) => ({
                        type: "playlist",
                        uri: uriOf(name),
                        name,
                        isOwnedBySelf: pl.joined !== true,
                        owner: pl.owner ? { uri: pl.owner } : undefined,
                        canAdd: true,
                        collaborative: pl.collaborative === true,
                        images: [{ url: covers[pl.art] }],
                        totalLength: pl.items.length,
                    }));
                    // Half of them live in a folder.
                    return { items: [...all.slice(0, 3), { type: "folder", items: all.slice(3) }] };
                },
            },
            PlaylistAPI: {
                getContents: async (uri, { offset, limit }) => {
                    const [name, pl] = find(uri);
                    for (const it of pl.items) known.set(it.uri, it);
                    mock.reads.push(name);
                    await wait();
                    if (mock.failRead.has(name)) throw new Error("read failed");
                    return { items: pl.items.slice(offset, offset + limit), totalLength: pl.items.length };
                },
                remove: async (uri, entries) => {
                    await wait();
                    const [name, pl] = find(uri);
                    if (mock.failRemove.has(name)) throw new Error("remove failed");
                    const uids = new Set(entries.map((e) => e.uid));
                    pl.items = pl.items.filter((it) => !uids.has(it.uid));
                    changed(uri);
                },
                add: async (uri, uris, position) => {
                    await wait();
                    const [name, pl] = find(uri);
                    if (mock.failAdd.has(name)) throw new Error("add failed");
                    const added = uris.map((u) => ({
                        ...(known.get(u) || current),
                        uri: u,
                        uid: Math.random().toString(36).slice(2),
                    }));
                    place(pl.items, position, added);
                    changed(uri);
                },
                getEvents: () => ({
                    addListener: (type, fn, options) => {
                        // Like Spotify, which wants a playlist for this one.
                        if (type === "update" && !options?.uri) throw new TypeError("options");
                        if (type === "operation_complete") listeners.push(fn);
                    },
                }),
            },
        },
    };

    document.body.innerHTML = `
        <style>
            body { margin: 0; height: 100vh; background: #121212; color: #fff; overflow: hidden;
                   font-family: "Helvetica Neue", Helvetica, Arial, sans-serif; }
            footer { position: absolute; inset: auto 0 0 0; height: 80px; background: #000; }
            [data-testid="now-playing-widget"] { display: flex; align-items: center; gap: 12px; height: 80px; padding: 0 16px; }
            [data-testid="now-playing-widget"] img { width: 56px; height: 56px; border-radius: 4px; }
            .info b { display: block; font-size: 14px; font-weight: 500; margin-bottom: 4px; }
            .info span { font-size: 12px; color: #b3b3b3; }
            [data-testid="add-button"] { width: 18px; height: 18px; padding: 0; border: 0; border-radius: 50%; background: #1ed760;
                   display: grid; place-items: center; }
        </style>
        <footer data-testid="now-playing-bar"><div>
            <div data-testid="now-playing-widget">
                <img alt="" src='${covers.track}'>
                <div class="info"><b>Paper Lanterns</b><span>Mira Okafor</span></div>
                <button data-testid="add-button" aria-label="Add to playlist"><svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="#000" stroke-width="2.6"><path d="M3 8.5l3.4 3.4L13 4.8"/></svg></button>
            </div>
        </div></footer>`;
})();
