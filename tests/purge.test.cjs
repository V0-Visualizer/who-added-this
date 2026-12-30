"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../who-added-this.js"), "utf8");
const TRACK = "spotify:track:one";
const RELINKED = "spotify:track:one-relinked";
const plain = (value) => JSON.parse(JSON.stringify(value));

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

// Runs the extension without its UI and returns the internals under test.
function load(playlists, { cosmos = async () => ({}), store = new Map(), hang = null, fetch, joined = [], owner, members, liked = new Set([TRACK]), library = [], platform = "Win32" } = {}) {
    const calls = { add: [], remove: [], reads: [], liked: [], unliked: [], pages: [] };
    const fail = { add: new Set(), remove: new Set(), read: new Set(), late: new Set() };
    const name = (uri) => uri.split(":")[2];
    let uid = 0;
    let beforeAdd = () => {};
    let onRead = (page) => page;

    // Spotify closes at one moment: from then on nothing answers and nothing is saved.
    let moment = 0;
    const closed = () => hang !== null && moment > hang;
    const step = async () => {
        moment++;
        if (closed()) await new Promise(() => {});
    };

    const Spicetify = {
        showNotification() {},
        CosmosAsync: { get: cosmos, put: cosmos, post: cosmos, del: cosmos },
        Player: { data: null },
        Platform: {
            History: { push: (path) => calls.pages.push(path) },
            Session: { user: { uri: "spotify:user:me" } },
            LibraryAPI: {
                contains: async (...uris) => {
                    if (fail.contains) throw new Error("contains");
                    return uris.map((uri) => liked.has(uri));
                },
                getContents: async ({ offset, limit }) => ({
                    items: library.slice(offset, offset + Math.min(limit, 50)),
                    totalLength: library.length,
                }),
                add: async ({ uris }) => {
                    if (fail.like) throw new Error("like");
                    calls.liked.push(plain(uris));
                    for (const uri of uris) liked.add(uri);
                    if (fail.lateLike) throw new Error("late");
                },
                remove: async ({ uris }) => {
                    if (fail.unlike) throw new Error("unlike");
                    calls.unliked.push(plain(uris));
                    for (const uri of uris) liked.delete(uri);
                    if (fail.lateLike) throw new Error("late");
                },
            },
            RootlistAPI: {
                createPlaylist: async (id) => {
                    if (fail.create) throw new Error("create");
                    if (playlists[id]) throw new Error("made twice");
                    playlists[id] = [];
                    return `spotify:playlist:${id}`;
                },
                getContents: async () => fail.root ? {} : ({
                    items: Object.keys(playlists).map((id) => ({
                        type: "playlist",
                        uri: `spotify:playlist:${id}`,
                        name: id,
                        canAdd: true,
                        isOwnedBySelf: !joined.includes(id),
                        owner: joined.includes(id) && owner ? { uri: owner } : undefined,
                        totalLength: playlists[id].length,
                    })),
                }),
            },
            PlaylistAPI: {
                getMetadata: members && (async () => ({ collaborators: { items: members } })),
                getContents: async (uri, { offset, limit }) => {
                    calls.reads.push(name(uri));
                    if (fail.read.has(name(uri))) throw new Error("read");
                    const all = playlists[name(uri)];
                    const items = all.slice(offset, offset + limit);
                    return onRead({ items, totalLength: all.length }, offset, name(uri));
                },
                remove: async (uri, items) => {
                    await step();
                    if (fail.remove.has(name(uri))) throw new Error("remove");
                    calls.remove.push([name(uri), plain(items)]);
                    const uids = items.map((i) => i.uid);
                    playlists[name(uri)] = playlists[name(uri)].filter(
                        (i) => !uids.includes(i.uid)
                    );
                    await step();
                },
                add: async (uri, uris, position) => {
                    await step();
                    if (fail.add.has(name(uri))) throw new Error("add");
                    beforeAdd();
                    calls.add.push([name(uri), plain(uris)]);
                    place(
                        playlists[name(uri)],
                        position,
                        uris.map((u) => ({
                            uri: u,
                            uid: `new${store.size}-${Math.random()}-${uid++}`,
                        }))
                    );
                    if (fail.late.delete(name(uri))) throw new Error("late");
                    await step();
                },
            },
        },
    };
    const context = {
        Spicetify,
        window: { Spicetify },
        fetch,
        AbortSignal,
        navigator: { platform },
        console: { log() {}, warn() {}, error() {} },
        requestAnimationFrame: () => 0,
        setTimeout: () => 0,
        clearTimeout() {},
        localStorage: {
            getItem: (key) => store.get(key) ?? null,
            setItem: (key, value) => {
                if (fail.save) throw new Error("full");
                if (!closed()) store.set(key, value);
            },
        },
    };
    const end = "  startNewest(waitForSpicetify);\n})();";
    assert.ok(source.includes(end));
    vm.runInNewContext(
        source.replace(
            end,
            "globalThis.tp = { TRANSLATIONS, stats, supportNote, updates, VERSION, playlistIndex, saveTicks, newTarget, trackSearch, mostSaved, searchable, placesOf, recentPlaylists, purgeTrack, findDuplicates, purgeDuplicates, setProtected, isIgnored, topPlaces, restoreEntry, resumeRestores, loadHistory, addHistoryEntry, getTrackMetadata, learnTracks, Spicetify, openInSpotify, updatePrefs, isHeld, learnShared, CHANGELOG, changesSince, songKey, findVersions, findUnplayable, findForgotten, findCommon, purgePicked, importHistory, kept, isShared, cleanupCounts, people, peopleLookup, findKept, findOthers, findIn, readPrefs, lastPlayed, yearsAdded, problems, compat, withoutNames, describeError };\n})();"
        ),
        context
    );
    return { ...context.tp, liked, calls, fail, playlists, onAdd: (fn) => (beforeAdd = fn), onRead: (fn) => (onRead = fn) };
}

const track = { uri: TRACK, id: "one", name: "One", artists: "A" };
const row = (uid, uri = TRACK, extra = {}) => ({ uri, uid, ...extra });

test("undo restores every copy, using the exact entries that were removed", async () => {
    const app = load({
        a: [row("1"), row("2", "spotify:track:x"), row("3")],
        b: [row("4", RELINKED, { linkedFrom: { uri: TRACK } })],
    });
    await app.playlistIndex.sync();
    const result = await app.purgeTrack(track, {
        liked: true,
        playlists: app.playlistIndex.lookup(TRACK),
    });
    assert.equal(result.removed, 3);
    assert.deepEqual(
        app.playlists.a.map((i) => i.uid),
        ["2"]
    );
    assert.equal(app.playlistIndex.getPlaylistCount(TRACK), 0);

    assert.deepEqual(plain(await app.restoreEntry(result.entry)), []);
    assert.deepEqual(app.calls.add, [
        ["a", [TRACK]],
        ["a", [TRACK]],
        ["b", [RELINKED]],
    ]);
    assert.deepEqual(
        app.playlists.a.map((i) => i.uri),
        [TRACK, "spotify:track:x", TRACK]
    );
    assert.equal(app.loadHistory()[0].restored, true);
});

test("a second undo does nothing, even when both start together", async () => {
    const app = load({ a: [row("1")] });
    await app.playlistIndex.sync();
    const { entry } = await app.purgeTrack(track, {
        liked: false,
        playlists: app.playlistIndex.lookup(TRACK),
    });
    const [first, second] = await Promise.all([app.restoreEntry(entry), app.restoreEntry(entry)]);
    assert.equal(first.length, 0);
    assert.equal(second, null);
    assert.equal(await app.restoreEntry(entry), null);
    assert.equal(app.playlists.a.length, 1);
});

test("retrying a partial undo only touches the places that failed", async () => {
    const app = load({ a: [row("1")], b: [row("2")] }, { cosmos: async () => ({ code: 429 }) });
    await app.playlistIndex.sync();
    const { entry } = await app.purgeTrack(track, {
        liked: false,
        playlists: app.playlistIndex.lookup(TRACK),
    });
    app.fail.add.add("b");
    assert.deepEqual(plain(await app.restoreEntry(entry)), ["b"]);
    assert.equal(app.loadHistory()[0].restored, false);

    app.fail.add.clear();
    assert.deepEqual(plain(await app.restoreEntry(entry)), []);
    assert.deepEqual(
        app.calls.add.map(([id]) => id),
        ["a", "b"]
    );
});

test("removal uses fresh entries when the index is stale", async () => {
    const app = load({ a: [row("old")], b: [row("2")] });
    await app.playlistIndex.sync();
    const found = app.playlistIndex.lookup(TRACK);
    app.playlists.a = [row("new")];
    app.playlists.b = [];

    const result = await app.purgeTrack(track, { liked: false, playlists: found });
    assert.deepEqual(app.calls.remove, [["a", [{ uri: TRACK, uid: "new" }]]]);
    assert.equal(result.removed, 1, "a playlist that no longer has the track is not counted");
    assert.equal(result.entry.removedFromPlaylists.length, 1);
});

test("an error body from the Web API fallback counts as a failure", async () => {
    const app = load({ a: [row("1")], b: [row("2")] }, { cosmos: async () => ({ code: 429 }) });
    await app.playlistIndex.sync();
    app.fail.remove.add("a");
    const result = await app.purgeTrack(track, {
        liked: false,
        playlists: app.playlistIndex.lookup(TRACK),
    });
    assert.deepEqual(plain(result.failures), ["a"]);
    assert.deepEqual(plain(app.loadHistory()[0].removedFromPlaylists.map((p) => p.id)), ["b"]);
});

const song = (id) => row(id, `spotify:track:${id}`);
const names = (list) => list.map((i) => i.uri.split(":")[2]).join(" ");
async function purgeA(app) {
    await app.playlistIndex.sync();
    return app.purgeTrack(track, { liked: false, playlists: app.playlistIndex.lookup(TRACK) });
}

test("undo puts the track back in place at the start, middle and end", async () => {
    const lists = {
        a: [row("1"), song("x"), song("y")],
        b: [song("x"), row("2"), row("3"), song("y"), row("4")],
        c: [song("x"), song("y"), row("5")],
        d: [row("6")],
    };
    const app = load(lists);
    const before = Object.values(lists).map(names);
    const { entry } = await purgeA(app);
    assert.deepEqual(plain(await app.restoreEntry(entry)), []);
    assert.deepEqual(Object.values(lists).map(names), before);
});

test("undo follows the neighbours when the playlist has changed", async () => {
    const app = load({ a: [song("x"), row("1"), song("y"), song("z")] });
    const { entry } = await purgeA(app);
    app.playlists.a.unshift(song("new1"), song("new2"));
    await app.restoreEntry(entry);
    assert.equal(names(app.playlists.a), "new1 new2 x one y z");
});

test("undo falls back to the next neighbour, then to the old index", async () => {
    const next = load({ a: [song("x"), row("1"), song("y"), song("z")] });
    let { entry } = await purgeA(next);
    next.playlists.a = [song("z"), song("y")];
    await next.restoreEntry(entry);
    assert.equal(names(next.playlists.a), "z one y");

    const index = load({ a: [song("x"), row("1"), song("y")] });
    ({ entry } = await purgeA(index));
    index.playlists.a = [song("p"), song("q"), song("r")];
    await index.restoreEntry(entry);
    assert.equal(names(index.playlists.a), "p one q r");
});

test("a retry inside one playlist skips the copies that are already back", async () => {
    const app = load(
        { a: [row("1"), song("x"), row("2")] },
        { cosmos: async () => ({ code: 429 }) }
    );
    const { entry } = await purgeA(app);
    let adds = 0;
    app.onAdd(() => {
        if (++adds === 2) throw new Error("add");
    });
    assert.deepEqual(plain(await app.restoreEntry(entry)), ["a"]);
    assert.equal(names(app.playlists.a), "one x");
    assert.deepEqual(plain(await app.restoreEntry(entry)), []);
    assert.equal(names(app.playlists.a), "one x one");
});

test("the Web API fallback gets the position too", async () => {
    const posts = [];
    const app = load(
        { a: [song("x"), row("1"), song("y")] },
        { cosmos: async (url, body) => (posts.push(plain(body)), {}) }
    );
    const { entry } = await purgeA(app);
    app.fail.add.add("a");
    await app.restoreEntry(entry);
    assert.deepEqual(posts, [{ uris: [TRACK], position: 1 }]);
});

test("history saved by older versions can still be restored", async () => {
    const app = load({ a: [] });
    const entry = {
        id: "legacy",
        timestamp: 1,
        track,
        removedFromLiked: false,
        removedFromPlaylists: [{ uri: "spotify:playlist:a", id: "a", name: "a", count: 2 }],
        restored: false,
    };
    app.addHistoryEntry(entry);
    await app.restoreEntry(entry);
    assert.deepEqual(app.calls.add, [["a", [TRACK, TRACK]]]);
});

test("the index only reads playlists that changed", async () => {
    const app = load({ a: [row("1")], b: [row("2")] });
    await app.playlistIndex.sync();
    app.calls.reads.length = 0;
    await app.playlistIndex.sync();
    assert.deepEqual(app.calls.reads, []);

    app.playlists.b.push(row("3"));
    await app.playlistIndex.sync();
    assert.deepEqual(app.calls.reads, ["b"]);
});

test("old entries are read again quietly, so a swap with the same count is found", async () => {
    const app = load({ a: [row("1")], b: [song("x")] });
    await app.playlistIndex.sync();
    app.playlists.a = [song("y")];
    app.playlists.b = [row("2")];
    app.calls.reads.length = 0;
    await app.playlistIndex.recheckOld();
    assert.deepEqual(app.calls.reads, [], "fresh entries are left alone");

    for (const pl of app.playlistIndex.playlists.values()) pl.fetchedAt = 0;
    await app.playlistIndex.recheckOld();
    assert.deepEqual(plain(app.playlistIndex.lookup(TRACK).map((pl) => pl.name)), ["b"]);
});

test("the list of errors has no names, IDs, addresses or folders", () => {
    const store = new Map();
    const app = load({ a: [] }, { store });
    const err = new Error(
        "My Secret Mix spotify:playlist:37i9dQZF1DXcBWIGoYBM5M https://api.spotify.com/v1/users/ada/x C:\\Users\\Ada\\AppData me@example.com 4uLU6hMCjMI75M1A2tKUQC"
    );
    app.problems.add("PlaylistAPI.add fallback", err, "My Secret Mix");
    app.problems.add("PlaylistAPI.add fallback", err, "My Secret Mix");
    const saved = [...store.values()].join();
    assert.doesNotMatch(saved, /Secret|37i9|Ada|ada|example|4uLU/);
    assert.match(saved, /spotify:playlist:… https:\/\/api\.spotify\.com\/…/);
    const [first, ...rest] = app.problems.load();
    assert.equal(first.count, 2, "the same error is only listed once");
    assert.equal(rest.length, 0);
    for (let i = 0; i < 30; i++) app.problems.add("Other", new Error(`number ${i}`));
    assert.equal(app.problems.load().length, 12);
    assert.match(app.problems.load()[0].text, /number 29/);
});

test("names are taken out, and the error stays readable", async () => {
    const app = load({ a: [], "Road Trip": [], "Road Trip 2": [], C: [] });
    await app.playlistIndex.sync();
    const clean = app.withoutNames;
    assert.equal(clean("a is not a function, C too"), "a is not a function, C too");
    assert.equal(clean('no playlist "a"'), 'no playlist "…"');
    assert.equal(clean("Road Trip 2 and Road Trip, not Road Trips"), "… and …, not Road Trips");
    assert.equal(clean("ENOENT C:\\Users\\Ada Mary Lovelace\\x.js: gone"), "ENOENT …: gone");
    assert.equal(clean("open '/home/ada/My Music/x.js' failed"), "open '…' failed");
    assert.equal(clean("track 'Some Song Title' not found"), "track '…' not found");
    assert.equal(clean("can't read (reading 'uri'), it isn't there"), "can't read (reading 'uri'), it isn't there");
});

test("an error of any kind says what it was", () => {
    const { describeError } = load({ a: [] });
    assert.equal(describeError({ code: 500, error: { message: "backend" } }), "500: backend");
    assert.equal(describeError({ status: 429 }), "429");
    assert.equal(describeError({ body: { error: { message: "no scope" } } }), "no scope");
    assert.equal(describeError({ foo: 1, bar: 2 }), "object with foo, bar");
    assert.equal(describeError(undefined), "undefined");
    assert.equal(describeError("just text"), "just text");
    assert.equal(describeError("two\n\nlines"), "two lines");
});

test("a quiet check leaves a playlist alone when nothing in it has changed", async () => {
    const app = load({ a: [row("1")], b: [song("x")] });
    await app.playlistIndex.sync();
    const { playlists } = app.playlistIndex;
    const [a, b] = ["a", "b"].map((id) => playlists.get(`spotify:playlist:${id}`));
    const { revision } = app.playlistIndex;
    a.fetchedAt = b.fetchedAt = 0;
    await app.playlistIndex.recheckOld();
    assert.equal(playlists.get(a.uri), a, "not stored again");
    assert.equal(app.playlistIndex.revision, revision, "nothing has to be built again");
    assert.ok(a.fetchedAt > 0 && b.fetchedAt > 0);

    // The same track under another name, and one that can no longer be played
    app.playlists.a = [{ ...row("1"), name: "New name" }];
    app.playlists.b = [{ ...song("x"), isPlayable: false }];
    a.fetchedAt = b.fetchedAt = 0;
    await app.playlistIndex.recheckOld();
    assert.notEqual(playlists.get(a.uri), a);
    assert.notEqual(playlists.get(b.uri), b);
});

test("a quiet check does not bring back a track removed while it was reading", async () => {
    const app = load({ a: [row("1")] });
    await app.playlistIndex.sync();
    app.playlistIndex.playlists.get("spotify:playlist:a").fetchedAt = 0;
    const checking = app.playlistIndex.recheckOld();
    app.playlistIndex.onLocalRemove("spotify:playlist:a", ["one"]);
    await checking;
    assert.equal(app.playlistIndex.getPlaylistCount(TRACK), 0);
});

test("an edit that arrives during a sync is picked up by the next caller", async () => {
    const app = load({ a: [row("1")] });
    await app.playlistIndex.sync();
    const running = app.playlistIndex.sync({ force: true });
    app.calls.reads.length = 0;
    await new Promise((resolve) => setImmediate(resolve));
    app.playlistIndex.markDirty("spotify:playlist:a");
    await Promise.all([running, app.playlistIndex.sync()]);
    assert.equal(app.playlistIndex.hasPendingChanges(), false);
});

test("unreadable playlists are tracked until they can be read", async () => {
    const app = load({ a: [row("1")], b: [row("2")] });
    app.fail.read.add("b");
    await app.playlistIndex.sync();
    assert.equal(app.playlistIndex.failedPlaylists.size, 1);
    app.fail.read.clear();
    await app.playlistIndex.sync();
    assert.equal(app.playlistIndex.failedPlaylists.size, 0);
    assert.equal(app.playlistIndex.getPlaylistCount(TRACK), 2);
});

test("track details come from the index before the Web API", async () => {
    const app = load(
        { a: [row("1", TRACK, { name: "One", artists: [{ name: "A" }, { name: "B" }] })] },
        { cosmos: async () => assert.fail("no request expected") }
    );
    await app.playlistIndex.sync();
    const meta = await app.getTrackMetadata(TRACK);
    assert.equal(meta.name, "One");
    assert.equal(meta.artists, "A, B");
});

test("an error from Spotify is never kept as the name of a track", async () => {
    let busy = true;
    const app = load(
        {},
        {
            cosmos: async () =>
                busy ? { code: 429 } : { name: "Two", artists: [{ name: "B" }], album: {} },
        }
    );
    const two = "spotify:track:two";
    await app.learnTracks([two]);
    assert.equal(app.playlistIndex.trackMeta.size, 0);
    busy = false;
    await app.learnTracks([two]);
    assert.equal(app.playlistIndex.trackMeta.get("two").name, "Two");
});

test("the details of many tracks are read together", async () => {
    const app = load({}, { cosmos: async () => assert.fail("no request expected") });
    const asked = [];
    app.Spicetify.GraphQL = {
        Definitions: { decorateContextTracks: {} },
        Request: async (_, { uris }) => {
            asked.push(uris.length);
            const tracks = uris.map((uri) => ({
                uri,
                name: `Name of ${uri}`,
                artists: { items: [{ profile: { name: "A" } }] },
                albumOfTrack: { name: "", coverArt: { sources: [] } },
            }));
            return { data: { tracks } };
        },
    };
    const uris = Array.from({ length: 120 }, (_, i) => `spotify:track:t${i}`);
    // Twice at once: nothing is asked for twice.
    await Promise.all([app.learnTracks(uris), app.learnTracks(uris)]);
    assert.equal(asked.reduce((a, b) => a + b), 120);
    assert.equal(app.playlistIndex.trackMeta.get("t119").artists, "A");
});

test("several tracks go together and come back in their old order", async () => {
    const two = "spotify:track:two";
    const x = "spotify:track:x";
    const app = load({
        a: [row("1"), row("2", two), row("3", x), row("4", two), row("5", x)],
        b: [row("6", two)],
        c: [row("7", x)],
    });
    await app.playlistIndex.sync();
    const found = app.playlistIndex.lookup(TRACK, two);
    assert.deepEqual(plain(found.map((pl) => [pl.name, pl.count])), [
        ["a", 3],
        ["b", 1],
    ]);
    const { entry, removed } = await app.purgeTrack(
        { ...track, uris: [TRACK, two], likedUris: [two] },
        { liked: true, playlists: found }
    );
    assert.equal(removed, 3);
    assert.equal(app.loadHistory().length, 1);
    assert.deepEqual(app.calls.unliked, [[two]]);
    assert.equal(app.playlistIndex.getPlaylistCount(two), 0);

    await app.restoreEntry(entry);
    assert.deepEqual(
        app.playlists.a.map((i) => i.uri),
        [TRACK, two, x, two, x]
    );
    assert.deepEqual(app.calls.liked, [[two]]);
    assert.equal(app.playlists.c.length, 1);
});

test("extra copies go, the first stays, and undo puts them back in place", async () => {
    const x = "spotify:track:x";
    const uris = [TRACK, x, TRACK, TRACK, x];
    const app = load({ a: uris.map((uri, i) => row(`${i}`, uri)), b: [row("9")] });
    await app.playlistIndex.sync();
    const groups = app.findDuplicates();
    assert.deepEqual(plain(groups.map((g) => g.tracks.map((tr) => [tr.id, tr.extra]))), [
        [
            ["one", 2],
            ["x", 1],
        ],
    ]);
    const result = await app.purgeDuplicates(groups);
    assert.equal(result.removed, 3);
    assert.deepEqual(
        app.playlists.a.map((i) => i.uid),
        ["0", "1"]
    );
    assert.equal(app.findDuplicates().length, 0);
    assert.equal(app.playlistIndex.getPlaylistCount(TRACK), 2);

    await app.restoreEntry(result.entry);
    assert.deepEqual(
        app.playlists.a.map((i) => i.uri),
        uris
    );
});

test("a failed copy removal never falls back to removing every copy", async () => {
    const requests = [];
    const app = load(
        { a: [row("1"), row("2")], b: [row(null), row(null)] },
        { cosmos: async (url) => (requests.push(url), {}) }
    );
    await app.playlistIndex.sync();
    const groups = app.findDuplicates();
    app.fail.remove.add("a");
    requests.length = 0;
    const result = await app.purgeDuplicates(groups);
    assert.deepEqual(plain(result), { entry: null, removed: 0, failures: ["a", "b"] });
    assert.deepEqual(requests, []);
    assert.equal(app.playlists.a.length + app.playlists.b.length, 4);
});

test("local files are not copies, and copies in a locked playlist stay", async () => {
    const local = (title) => `spotify:local:Artist:Album:${title}:180`;
    const app = load({
        a: [row("1", local("One")), row("2", local("Two"))],
        b: [row("3"), row("4")],
    });
    await app.playlistIndex.sync();
    app.setProtected("spotify:playlist:b", { name: "b" });
    const groups = app.findDuplicates();
    assert.deepEqual(plain(groups.map((g) => [g.name, g.locked])), [["b", true]]);
    assert.equal((await app.purgeDuplicates(groups)).removed, 0);
    assert.equal(app.playlists.b.length, 2);
});

const big = () => {
    const list = (prefix) =>
        Array.from({ length: 24 }, (_, i) => row(`${prefix}${i}`, `spotify:track:${i % 5}`));
    return { a: list("a"), b: list("b") };
};
const order = (playlists) => plain(Object.values(playlists).map((p) => p.map((i) => i.uri)));
const settle = () => new Promise((resolve) => setTimeout(resolve, 15));

test("an undo cut off at any moment continues at the next start, adding nothing twice", async () => {
    const before = order(big());
    let cuts = 0;
    for (let hang = 0; ; hang++) {
        const playlists = big();
        const store = new Map();
        const first = load(playlists, { store });
        await first.playlistIndex.sync();
        const { entry, removed } = await first.purgeDuplicates(first.findDuplicates());
        assert.equal(removed, 38);

        let finished = false;
        load(playlists, { store, hang })
            .restoreEntry(entry)
            .then(() => (finished = true));
        await settle();
        if (finished) break;
        cuts++;
        const next = load(playlists, { store });
        await next.resumeRestores();
        assert.deepEqual(order(playlists), before, `cut at step ${hang}`);
        assert.equal(next.loadHistory()[0].restored, true);
        await next.resumeRestores();
        assert.deepEqual(order(playlists), before);
    }
    assert.ok(cuts > 3);
});

test("a removal cut off at any moment can be undone exactly", async () => {
    const before = order(big());
    for (let hang = 0; hang < 4; hang++) {
        const playlists = big();
        const store = new Map();
        const app = load(playlists, { store, hang });
        await app.playlistIndex.sync();
        app.purgeDuplicates(app.findDuplicates());
        await settle();
        const next = load(playlists, { store });
        await next.restoreEntry(next.loadHistory()[0]);
        assert.deepEqual(order(playlists), before, `cut at step ${hang}`);
    }
});

test("250 copies go and come back in order, reading the playlist only a few times", async () => {
    const playlists = {
        a: Array.from({ length: 500 }, (_, i) =>
            row(`${i}`, `spotify:track:${i % 2 ? i - 1 : i}`)
        ).sort((x, y) => ((x.uid * 7919) % 500) - ((y.uid * 7919) % 500)),
    };
    const before = order(playlists);
    const app = load(playlists);
    await app.playlistIndex.sync();
    const { entry, removed } = await app.purgeDuplicates(app.findDuplicates());
    assert.equal(removed, 250);
    app.calls.reads.length = 0;
    const seen = [];
    await app.restoreEntry(entry, ({ done, total }) => seen.push([done, total]));
    assert.deepEqual(order(playlists), before);
    assert.deepEqual(plain(seen.at(-1)), [250, 250]);
    assert.ok(app.calls.reads.length < 5, `${app.calls.reads.length} reads`);
});

test("an error that arrives after the tracks did adds nothing twice", async () => {
    const app = load({ a: [row("1"), song("x"), row("2")] });
    const { entry } = await purgeA(app);
    app.fail.late.add("a");
    assert.deepEqual(plain(await app.restoreEntry(entry)), []);
    assert.equal(names(app.playlists.a), "one x one");
});

test("nothing is removed when the history cannot be saved", async () => {
    const app = load({ a: [row("1"), row("2")] });
    await app.playlistIndex.sync();
    app.fail.save = true;
    const copies = await app.purgeDuplicates(app.findDuplicates());
    assert.deepEqual(plain(copies), { entry: null, removed: 0, failures: ["a"] });
    const all = await app.purgeTrack(track, {
        liked: true,
        playlists: app.playlistIndex.lookup(TRACK),
    });
    assert.equal(all.removed, 0);
    assert.equal(app.playlists.a.length, 2);
    assert.deepEqual(app.calls.unliked, []);
});

test("statistics count what went, and an undo takes back exactly that", async () => {
    const app = load({ a: [row("1"), row("2"), song("x")], b: [row("3")] });
    await app.playlistIndex.sync();
    const copies = await app.purgeDuplicates(app.findDuplicates());
    const all = await app.purgeTrack(track, {
        liked: true,
        playlists: app.playlistIndex.lookup(TRACK),
    });
    const numbers = () => {
        const { total, songs, copies, playlists } = app.stats.load();
        return [total, songs, copies, Object.keys(playlists).length];
    };
    assert.deepEqual(numbers(), [4, 1, 1, 3]);
    await app.restoreEntry(all.entry);
    assert.deepEqual(numbers(), [1, 0, 1, 1]);
    await app.restoreEntry(all.entry);
    await app.restoreEntry(copies.entry);
    assert.deepEqual(numbers(), [0, 0, 0, 0]);
});

test("statistics start with the history, once", async () => {
    const app = load({ a: [] });
    const pl = { uri: "spotify:playlist:a", id: "a", name: "a", count: 2 };
    const entry = (id, more) => ({
        id,
        timestamp: Date.now(),
        track,
        removedFromPlaylists: [{ ...pl }],
        ...more,
    });
    app.addHistoryEntry(entry("back", { restored: true }));
    app.addHistoryEntry(entry("gone"));
    app.stats.init();
    app.stats.init();
    assert.equal(app.stats.load().total, 2);
    await app.restoreEntry({ id: "gone" });
    assert.equal(app.stats.load().total, 0);
});

test("support is only suggested at a good moment, and less each time", () => {
    const app = load({});
    const day = 24 * 60 * 60 * 1000;
    const good = { actions: 4, total: 60, activeDays: 2, lastUndo: 0 };
    const ask = (more, count = 12) => {
        app.stats.save({ ...good, ...more });
        return app.supportNote.isGoodMoment(count);
    };
    assert.equal(ask({}), true, "a large cleanup");
    assert.equal(ask({ total: 51 }, 2), true, "a round number");
    assert.equal(ask({}, 2), false, "a small one");
    assert.equal(ask({ actions: 2 }), false, "a new user");
    assert.equal(ask({ activeDays: 1 }), false, "the first day");
    assert.equal(ask({ lastUndo: Date.now() - day / 2 }), false, "a recent undo");
    app.supportNote.opened();
    assert.equal(ask({}), false, "just seen");
    const again = () => app.supportNote.save({ ...app.supportNote.load(), quietUntil: 0 });
    for (const closed of [1, 2, 3]) {
        again();
        assert.equal(ask({}), true);
        app.supportNote.close();
        const { quietUntil } = app.supportNote.load();
        assert.ok(quietUntil > Date.now() + closed * 29 * day);
    }
    again();
    assert.equal(ask({}), false, "three times no is no");
});

test("every language has the same strings and placeholders", () => {
    const { TRANSLATIONS } = load({});
    const slots = (text) => (text.match(/\{\w+\}/g) || []).sort().join();
    for (const [lang, strings] of Object.entries(TRANSLATIONS)) {
        assert.deepEqual(Object.keys(strings).sort(), Object.keys(TRANSLATIONS.en).sort(), lang);
        for (const [key, text] of Object.entries(strings)) {
            assert.equal(slots(text), slots(TRANSLATIONS.en[key]), `${lang}.${key}`);
        }
    }
});

test("the statistics start with the support screen once a week, and never for a supporter", () => {
    const { supportNote, stats } = load({});
    assert.equal(supportNote.takeWeekly(), false, "nothing to show yet");
    stats.save({ ...stats.load(), total: 5 });
    assert.equal(supportNote.takeWeekly(), true);
    assert.equal(supportNote.takeWeekly(), false);
    supportNote.save({ ...supportNote.load(), week: "2026-01-05" });
    assert.equal(supportNote.takeWeekly(), true);
    assert.equal(supportNote.load().closed, 0);
    supportNote.save({ ...supportNote.load(), week: "", over: true });
    assert.equal(supportNote.takeWeekly(), false);
});

test("the update check compares numbers and asks GitHub once a day", async () => {
    let asked = 0;
    let answer = { tag_name: "v99.0.0", published_at: "2026-01-01T00:00:00Z" };
    const fetch = async () => {
        asked++;
        if (!answer) throw new Error("offline");
        return { ok: true, json: async () => answer };
    };
    const { updates, VERSION } = load({}, { fetch });
    const [major, minor, patch] = VERSION.split(".").map(Number);
    assert.equal(updates.isNewer(VERSION), false);
    assert.equal(updates.isNewer(`${major}.${minor}.${patch + 10}`), true);
    assert.equal(updates.isNewer(`${major}.${minor + 10}.0`), true);
    assert.equal(updates.isNewer(`${major - 1}.99.99`), false);
    for (const odd of [undefined, "", "next", "99", "99.0.0-beta"]) {
        assert.equal(updates.isNewer(odd), false, String(odd));
    }

    assert.equal(await updates.check(), true);
    assert.equal(updates.available().version, "99.0.0");
    assert.equal(await updates.check(), false);
    assert.equal(asked, 1, "once a day");

    // A failure keeps what is known, and is not repeated right away.
    answer = null;
    const day = 24 * 60 * 60 * 1000;
    updates.save({ ...updates.load(), checkedAt: Date.now() - day, triedAt: 0 });
    assert.equal(await updates.check(), false);
    assert.equal(await updates.check(), false);
    assert.equal(asked, 2);
    assert.equal(updates.available().version, "99.0.0");

    answer = { tag_name: "<b>", published_at: "x" };
    assert.equal(await updates.check({ force: true }), false);
    assert.equal(updates.available().version, "99.0.0");
});

const full = (id, name, extra = {}) =>
    row(id, `spotify:track:${id}`, {
        name,
        artists: [{ name: "Ada" }],
        duration: { milliseconds: 200000 },
        ...extra,
    });
const found = (groups) => groups.flatMap((g) => g.tracks.map((tr) => tr.uid)).join(" ");
const target = { uri: "spotify:playlist:c", id: "c", name: "c" };

test("versions: releases match, other recordings and other lengths do not", async () => {
    const app = load({});
    const key = (name) => app.songKey({ name, artists: "Beyoncé, B" });
    for (const same of ["Halo - 2011 Remaster", "Halo (Remastered 2009)", "HALO", "Halo [Deluxe Edition]", "Halo (feat. X)", "Halo - Single Version"]) {
        assert.equal(key(same), key("Halo"), same);
    }
    for (const other of ["Halo (Live)", "Halo - Acoustic", "Halo (Remix)", "Halo - Live / Remastered", "Halo (Part 2)", "Halo 2"]) {
        assert.notEqual(key(other), key("Halo"), other);
    }
    assert.notEqual(key("夜に駆ける"), key("群青"));

    const lists = load({
        a: [
            full("1", "Halo"),
            full("2", "Halo - Remastered", { duration: { milliseconds: 203000 } }),
            full("3", "Halo", { duration: { milliseconds: 300000 } }),
            full("4", "Solo"),
            full("5", "Solo", { uri: "spotify:track:4" }),
        ],
    });
    await lists.playlistIndex.sync();
    assert.equal(found(lists.findVersions()), "1 2", "an exact copy is not a version");
    lists.setProtected("spotify:playlist:a", { name: "a" });
    assert.equal(lists.findVersions().length, 0);
});

test("unplayable and forgotten tracks, and a kept one is not asked about again", async () => {
    const app = load({
        a: [
            full("1", "One", { isPlayable: false, addedAt: "2015-01-01T00:00:00Z" }),
            full("2", "Two", { isPlayable: true, addedAt: new Date().toISOString() }),
            full("3", "Three"),
        ],
    });
    await app.playlistIndex.sync();
    assert.equal(found(app.findUnplayable()), "1");
    const old = app.findForgotten();
    assert.equal(found(old), "1", "without a date nothing is said");
    assert.equal(app.cleanupCounts.read().forgotten, 1);
    app.kept.set(old[0].tracks[0], true);
    assert.equal(app.findForgotten().length, 0);
    assert.equal(app.cleanupCounts.read().forgotten, 0);
});

test("common tracks go from the second playlist only, and come back in place", async () => {
    const app = load({ a: [song("x"), song("y")], b: [song("p"), song("x"), song("q"), song("y")] });
    await app.playlistIndex.sync();
    const [a, b] = ["spotify:playlist:a", "spotify:playlist:b"];
    const groups = app.findCommon(a, b);
    const { entry, removed } = await app.purgePicked(groups);
    assert.equal(removed, 2);
    assert.equal(names(app.playlists.b), "p q");
    assert.equal(names(app.playlists.a), "x y");
    assert.deepEqual(plain(await app.restoreEntry(entry)), []);
    assert.equal(names(app.playlists.b), "p x q y");
    app.setProtected(b, { name: "b" });
    assert.equal(app.findCommon(a, b).length, 0);
});

test("cleaned up tracks can move, and an undo takes back both halves", async () => {
    const setup = async (options) => {
        const lists = { a: [song("x"), song("y")], b: [song("z"), song("x")], c: [song("y")] };
        const app = load(lists, options);
        await app.playlistIndex.sync();
        return app;
    };
    const of = (app, ...lists) => lists.flatMap((name) => app.findIn(listOf(name)));
    const goal = { uri: listOf("c"), id: "c", name: "c" };
    const app = await setup();

    // What the target has is not added twice, and what is ticked in there stays.
    const result = await app.purgePicked(of(app, "a", "c"), { kind: "forgotten" }, goal);
    assert.equal(result.removed, 2);
    assert.equal(names(app.playlists.a), "");
    assert.equal(names(app.playlists.c).split(" ").sort().join(" "), "x y");
    assert.equal(app.loadHistory().length, 1);
    assert.deepEqual(plain(await app.restoreEntry(result.entry)), []);
    assert.equal(names(app.playlists.a), "x y");
    assert.equal(names(app.playlists.c), "y");

    // Cannot be added: nothing leaves, and the history says nothing.
    const offline = async () => {
        throw new Error("offline");
    };
    const other = await setup({ cosmos: offline });
    other.fail.add.add("c");
    const failed = await other.purgePicked(of(other, "a", "b"), undefined, goal);
    assert.equal(failed.moveFailed, true);
    assert.equal(names(other.playlists.a), "x y");
    assert.equal(names(other.playlists.b), "z x");
    assert.equal(other.loadHistory().length, 0);

    // One playlist cannot be read: its tracks stay, the others move.
    const half = await setup();
    const groups = of(half, "a", "b");
    half.fail.read.add("a");
    const part = await half.purgePicked(groups, undefined, goal);
    assert.deepEqual(plain(part.failures), ["a"]);
    assert.equal(names(half.playlists.a), "x y");
    assert.equal(names(half.playlists.b), "");
    assert.deepEqual(plain(await half.restoreEntry(part.entry)), []);
    assert.equal(names(half.playlists.b), "z x");
    assert.equal(names(half.playlists.c), "y");
});

test("a new playlist is made when tracks go there, and only once", async () => {
    const offline = async () => {
        throw new Error("offline");
    };
    const app = load({ a: [song("x"), song("y")], b: [] }, { cosmos: offline });
    await app.playlistIndex.sync();
    const goal = app.newTarget("fresh");
    assert.equal(app.playlists.fresh, undefined, "not before it is needed");

    // It cannot be made: nothing leaves.
    app.fail.create = true;
    const move = () => app.purgePicked(app.findIn(listOf("a")), undefined, goal);
    assert.equal((await move()).moveFailed, true);
    assert.equal(names(app.playlists.a), "x y");
    assert.equal(app.loadHistory().length, 0);

    // It is made but stays empty: the next try uses the same one.
    app.fail.create = false;
    app.fail.add.add("fresh");
    assert.equal((await move()).moveFailed, true);
    app.fail.add.delete("fresh");
    const { entry, removed } = await move();
    assert.equal(removed, 2);
    assert.equal(names(app.playlists.fresh), "x y");
    assert.equal(names(app.playlists.a), "");
    assert.deepEqual(plain(await app.restoreEntry(entry)), []);
    assert.equal(names(app.playlists.a), "x y");
    assert.equal(names(app.playlists.fresh), "");

    // The same with tick boxes, next to one that exists.
    const other = app.newTarget("ticked");
    const changes = { [other.uri]: true, [listOf("b")]: true };
    const made = new Map([[other.uri, other]]);
    const result = await app.saveTicks(track, changes, undefined, made);
    assert.equal(result.added, 2);
    assert.equal(app.playlists.ticked.length, 1);
    assert.ok(app.playlistIndex.playlists.has(listOf("ticked")));
});

test("the search bar finds songs without accents and lists each once", async () => {
    const named = (id, name, artist) => ({ ...song(id), name, artists: [{ name: artist }] });
    const app = load({
        a: [named("1", "Işıklar", "Şebnem"), named("2", "Night Light", "Ada"), named("3", "Light", "Bo")],
        b: [named("4", "Light", "Bo"), named("5", "Moonlight", "Cy")],
    });
    await app.playlistIndex.sync();
    const find = (text) =>
        plain(app.trackSearch.find(app.searchable(text).split(" "), 9).map((row) => row.name));
    assert.deepEqual(find("isiklar sebnem"), ["Işıklar"]);
    assert.deepEqual(find("LIGHT"), ["Light", "Night Light", "Moonlight"]);
    assert.deepEqual(find("nothing"), []);
});

test("the songs in the most playlists: each playlist once, ties share a place", async () => {
    let uid = 0;
    const song = (id, name = id, more) => ({
        uri: `spotify:track:${id}`,
        uid: `u${uid++}`,
        name,
        artists: [{ name: "Émile" }],
        album: { name: "Album" },
        duration: { milliseconds: 1000 },
        ...more,
    });
    const file = { ...song("x", "File"), uri: "spotify:local:a:b:File:10" };
    const app = load({
        A: [song("top"), song("top"), song("b"), song("c"), song("once"), file],
        // Another ID of the same recording is no second song.
        B: [song("top", "top", { linkedFrom: { uri: "spotify:track:old" } }), song("c"), file],
        C: [song("top"), song("b"), song("d")],
        D: [song("d")],
    });
    await app.playlistIndex.sync();
    const read = () => plain(app.mostSaved.read().map((s) => [s.rank, s.name, s.count]));
    assert.deepEqual(read(), [
        [1, "top", 3],
        [2, "b", 2],
        [3, "c", 2],
        [4, "d", 2],
    ]);
    assert.equal(app.mostSaved.read()[0].uri, "spotify:track:top");
    app.playlistIndex.onLocalRemove("spotify:playlist:C", ["top", "b"]);
    assert.deepEqual(read(), [
        [1, "c", 2],
        [2, "d", 2],
        [3, "top", 2],
    ]);
});

test("the filters of one playlist, and the playlists used last", async () => {
    const at = (id, date, more) => ({ ...song(id), addedAt: date, ...more });
    const app = load({
        a: [at("x", "2015-01-01"), at("y", "2024-05-01", { isPlayable: false }), at("x", "2024-06-01")],
        b: [at("z", "2025-01-01")],
        c: [at("z", "2026-01-01", { addedBy: { uri: "spotify:user:ada" } })],
        d: [],
    });
    await app.playlistIndex.sync();
    const spots = (filter) =>
        app.findIn(listOf("a"), filter).flatMap(({ tracks }) => tracks.map(({ index }) => index));
    assert.deepEqual(plain(spots()), [0, 1, 2]);
    assert.deepEqual(plain(spots("copies")), [2]);
    assert.deepEqual(plain(spots("unplayable")), [1]);
    assert.deepEqual(plain(spots("forgotten")), [0]);
    assert.deepEqual(plain(app.findIn("spotify:playlist:gone")), []);
    // What someone else added is not your doing.
    assert.deepEqual(plain(app.recentPlaylists()), [listOf("b"), listOf("a")]);
});

test("only the ticked copy goes, and nothing if the playlist has changed", async () => {
    const app = load({ a: [row("1"), song("x"), row("2")], b: [row("3"), song("x"), row("4")] });
    await app.playlistIndex.sync();
    const pick = (list, uid, index) => [
        { uri: `spotify:playlist:${list}`, id: list, name: list, tracks: [{ uri: TRACK, uid, index }] },
    ];
    assert.equal((await app.purgePicked(pick("a", "2", 2))).removed, 1);
    assert.deepEqual(app.playlists.a.map((i) => i.uid), ["1", "x"]);
    // An unknown entry, and none at its old place: which copy was meant is not clear.
    const unclear = await app.purgePicked(pick("b", "old", 1));
    assert.deepEqual(plain(unclear.failures), ["b"]);
    assert.equal(app.playlists.b.length, 3);
});

test("a move adds first, and undo takes back both halves", async () => {
    const app = load({ a: [song("x"), row("1")], c: [song("z")] });
    await app.playlistIndex.sync();
    const places = { liked: true, playlists: app.playlistIndex.lookup(TRACK), target };
    const { entry, failures } = await app.purgeTrack(track, places);
    assert.deepEqual(plain(failures), []);
    assert.equal(names(app.playlists.a), "x");
    assert.equal(names(app.playlists.c), "z one");
    assert.deepEqual(plain(await app.restoreEntry(entry)), []);
    assert.equal(names(app.playlists.a), "x one");
    assert.equal(names(app.playlists.c), "z");
    assert.equal(app.loadHistory().length, 1);
});

test("a move that cannot add removes nothing", async () => {
    const app = load({ a: [row("1")], c: [] }, { cosmos: async () => ({ code: 429 }) });
    await app.playlistIndex.sync();
    app.fail.add.add("c");
    const places = { liked: true, playlists: app.playlistIndex.lookup(TRACK), target };
    const result = await app.purgeTrack(track, places);
    assert.equal(result.moveFailed, true);
    assert.equal(app.playlists.a.length, 1);
    assert.equal(app.calls.unliked.length, 0);
    assert.equal(app.loadHistory().length, 0);
});

test("a track that was already in the new playlist stays there on undo", async () => {
    const app = load({ a: [row("1")], c: [row("9")] });
    await app.playlistIndex.sync();
    const playlists = app.playlistIndex.lookup(TRACK).filter((pl) => pl.id === "a");
    const { entry } = await app.purgeTrack(track, { liked: false, playlists, target });
    assert.equal(app.playlists.c.length, 1);
    await app.restoreEntry(entry);
    assert.equal(app.playlists.c[0].uid, "9");
    assert.equal(app.playlists.a.length, 1);
});

test("a failed undo keeps the moved copy, so the track is never nowhere", async () => {
    const app = load({ a: [row("1")], c: [] }, { cosmos: async () => ({ code: 429 }) });
    await app.playlistIndex.sync();
    const places = { liked: false, playlists: app.playlistIndex.lookup(TRACK), target };
    const { entry } = await app.purgeTrack(track, places);
    app.fail.add.add("a");
    assert.deepEqual(plain(await app.restoreEntry(entry)), ["a"]);
    assert.equal(app.playlists.c.length, 1);
    app.fail.add.clear();
    assert.deepEqual(plain(await app.restoreEntry(entry)), []);
    assert.equal(app.playlists.c.length, 0);
    assert.equal(app.playlists.a.length, 1);
});

test("a move cut off at any moment never loses the track", async () => {
    for (let hang = 0; hang < 8; hang++) {
        const store = new Map();
        const lists = { a: [song("x"), row("1")], c: [song("z")] };
        const first = load(lists, { store, hang });
        await first.playlistIndex.sync();
        const places = { liked: false, playlists: first.playlistIndex.lookup(TRACK), target };
        first.purgeTrack(track, places);
        await new Promise((resolve) => setTimeout(resolve, 20));
        const all = [...first.playlists.a, ...first.playlists.c].map((i) => i.uri);
        assert.ok(all.includes(TRACK), `nowhere at ${hang}`);
        const next = load(first.playlists, { store });
        await next.playlistIndex.sync();
        const [entry] = next.loadHistory();
        if (entry) assert.deepEqual(plain(await next.restoreEntry(entry)), []);
        assert.equal(names(next.playlists.a), "x one", `a at ${hang}`);
        assert.equal(names(next.playlists.c), "z", `c at ${hang}`);
    }
});

test("an exported history can be read again, and undone", async () => {
    const app = load({ a: [song("x"), row("1"), song("y")] });
    const { entry } = await purgeA(app);
    const next = load(app.playlists);
    const file = JSON.stringify(app.loadHistory());
    assert.equal(next.importHistory(file), 1);
    assert.equal(next.importHistory(file), 0);
    await next.playlistIndex.sync();
    assert.deepEqual(plain(await next.restoreEntry(entry)), []);
    assert.equal(names(next.playlists.a), "x one y");
});

test("a file that is no history changes nothing", () => {
    const app = load({});
    const bad = { id: "1", timestamp: 1, track: { uri: TRACK } };
    for (const file of ["", "{}", "[]", "[1]", '[{"id":"1"}]']) {
        assert.equal(app.importHistory(file), null, file);
    }
    const list = { ...bad, removedFromPlaylists: [{ uri: "javascript:1", runs: [] }] };
    assert.equal(app.importHistory(JSON.stringify([list])), null);
    assert.equal(app.loadHistory().length, 0);
});

test("a playlist where someone else added a track counts as shared", async () => {
    const by = (id) => ({ addedBy: { uri: `spotify:user:${id}` }, addedAt: "2024-01-01" });
    const app = load({ a: [row("1", TRACK, by("me"))], b: [row("2", TRACK, by("ada"))] });
    await app.playlistIndex.sync();
    // Not marked as your own here, so both would count as open.
    for (const pl of app.playlistIndex.playlists.values()) pl.open = false;
    assert.equal(app.isShared("spotify:playlist:a"), false);
    assert.equal(app.isShared("spotify:playlist:b"), true);
});

test("one calendar year, and what was kept can be found again", async () => {
    const at = (date) => ({ addedAt: date });
    const app = load(
        {
            a: [
                full("1", "One", at("2023-12-30T12:00:00Z")),
                full("2", "Two", at("2024-06-01T12:00:00Z")),
                full("3", "Three", at("2025-01-02T12:00:00Z")),
            ],
        },
        {
            store: new Map([
                ["spicetify_track_purger_prefs_v1", JSON.stringify({ forgottenIn: 2024 })],
            ]),
        }
    );
    await app.playlistIndex.sync();
    assert.deepEqual(plain(app.yearsAdded()), [2025, 2024, 2023]);
    const groups = app.findForgotten();
    assert.equal(found(groups), "2");
    const [track] = groups[0].tracks;
    app.kept.set(track, true);
    assert.equal(app.findForgotten().length, 0);
    assert.deepEqual(plain(app.findKept().map((entry) => entry.uid)), ["2"]);
    app.kept.set(track, false);
    assert.equal(app.findKept().length, 0);
    assert.equal(found(app.findForgotten()), "2");
});

test("tracks of others: yours and those without a name are left out", async () => {
    const by = (id) => ({ addedBy: { uri: `spotify:user:${id}` } });
    const app = load({
        a: [full("1", "One", by("me")), full("2", "Two", by("ada")), full("3", "Three")],
    });
    await app.playlistIndex.sync();
    assert.equal(found(app.findOthers()), "2");
    assert.equal(app.cleanupCounts.read().others, 1);
});

test("tracks of others are only offered in playlists of your own", async () => {
    const by = { addedBy: { uri: "spotify:user:ada" } };
    const app = load(
        { mine: [full("1", "One", by)], theirs: [full("2", "Two", by)] },
        { joined: ["theirs"], owner: "spotify:user:cleo" }
    );
    await app.playlistIndex.sync();
    assert.equal(found(app.findOthers()), "1");
    assert.equal(app.cleanupCounts.read().others, 1);
    // The others have to be asked for.
    assert.equal(found(app.findOthers(true)), "2");
});

test("in the playlist of someone else, the songs of its creator are left alone", async () => {
    const old = "2015-01-01T00:00:00Z";
    const by = (id, extra) => ({
        addedBy: { uri: `spotify:user:${id}` },
        addedAt: old,
        isPlayable: false,
        ...extra,
    });
    const theirs = () => [
        full("1", "One", by("cleo")),
        full("2", "Two", by("ada")),
        full("3", "Three", by("me")),
        full("4", "Four", { addedAt: old, isPlayable: false }), // nobody knows whose
    ];
    const lists = { mine: [full("5", "Five", by("cleo"))], theirs: theirs() };
    const app = load(lists, { joined: ["theirs"], owner: "spotify:user:cleo" });
    await app.playlistIndex.sync();
    assert.equal(found(app.findOthers(true)), "2");
    assert.equal(found(app.findUnplayable(true)), "2 3");
    assert.equal(found(app.findForgotten(true)), "2 3");
    // In your own playlist everyone else's songs are offered.
    assert.equal(found(app.findOthers()), "5");

    // Without knowing who made it, nothing is.
    const unsure = load({ theirs: theirs() }, { joined: ["theirs"] });
    await unsure.playlistIndex.sync();
    assert.equal(found(unsure.findOthers(true)), "");
    assert.equal(found(unsure.findUnplayable(true)), "");
});

test("the same song from someone else is not taken for the one that was ticked", async () => {
    const by = (id) => ({ addedBy: { uri: `spotify:user:${id}` } });
    const lists = { theirs: [full("2", "Two", by("ada"))] };
    const app = load(lists, { joined: ["theirs"], owner: "spotify:user:cleo" });
    await app.playlistIndex.sync();
    const groups = app.findOthers(true);
    // Ada's copy went in the meantime, and the creator added the same song.
    lists.theirs = [{ ...full("2", "Two", by("cleo")), uid: "new" }];
    const { removed, failures } = await app.purgePicked(groups, { kind: "others" });
    assert.equal(removed, 0);
    assert.deepEqual(plain(failures), ["theirs"]);
    assert.equal(lists.theirs.length, 1);
});

test("names come from the profile, else from the members of the playlist", async () => {
    const by = (id) => ({ addedBy: { uri: `spotify:user:${id}` } });
    const members = [{ user: { uri: "spotify:user:bob", displayName: "Bob" } }];
    const app = load(
        { a: [full("1", "One", by("ada")), full("2", "Two", by("bob"))] },
        {
            members,
            cosmos: async (url) =>
                url === "https://spclient.wg.spotify.com/user-profile-view/v3/profile/ada"
                    ? { name: "Ada", image_url: "https://i.scdn.co/ada" }
                    : { code: 404 },
        }
    );
    await app.playlistIndex.sync();
    await app.peopleLookup.want(["spotify:user:ada", "spotify:user:bob"]);
    assert.deepEqual(plain(app.people.get("spotify:user:ada")), {
        name: "Ada",
        image: "https://i.scdn.co/ada",
    });
    assert.equal(app.people.get("spotify:user:bob").name, "Bob");
});

test("one recording under several IDs is a duplicate, not a version", async () => {
    const on = (album, length = 200000, extra = {}) => ({
        album: { name: album },
        duration: { milliseconds: length },
        ...extra,
    });
    const app = load({
        a: [
            full("1", "Wake Up", on("Come Over", 239100, { isPlayable: false })),
            full("2", "Wake Up", on("Come Over", 239400)),
            full("3", "Other", on("Come Over")),
            full("4", "Wake Up", on("Come Over", 239900)),
            full("5", "Wake Up", on("Best of", 239100)),
            full("6", "Other", on("Come Over", 203000)),
            full("9", "Other", on("Come Over", 200000, { isExplicit: true })),
        ],
        b: [full("7", "Wake Up", on("Come Over", 239500)), full("8", "Other", on("Best of"))],
    });
    await app.playlistIndex.sync();
    const groups = app.findDuplicates();
    assert.deepEqual(plain(groups.map((g) => g.tracks.map((tr) => tr.indexes))), [[[1, 0, 3]]]);
    // Another album or length is still a version, with all of its entries.
    assert.equal(found(app.findVersions()), "1 2 4 5 3 6 9");
    assert.equal(found(app.findCommon("spotify:playlist:a", "spotify:playlist:b")), "7");

    const before = order(app.playlists);
    const { entry, removed } = await app.purgeDuplicates(groups);
    assert.equal(removed, 2);
    assert.deepEqual(app.playlists.a.map((i) => i.uid), ["2", "3", "5", "6", "9"]);
    await app.restoreEntry(entry);
    assert.deepEqual(order(app.playlists), before);
});

test("a track opens at its place in the playlist, with the ID it has now", async () => {
    const list = "spotify:playlist:a";
    const app = load({ a: [row("1"), row("2", "spotify:track:x"), row("3")] });
    await app.playlistIndex.sync();
    await app.openInSpotify(list, { uri: TRACK, uid: "3", index: 2 });
    await app.openInSpotify(list, TRACK);
    app.playlistIndex.playlists.get(list).fetchedAt = 0; // read before this start
    app.playlists.a[2].uid = "new";
    await app.openInSpotify(list, { uri: TRACK, uid: "3", index: 2 });
    await app.openInSpotify("spotify:track:x");
    const at = (uid) => `/playlist/a?highlight=${TRACK}&uid=${uid}&uri=${TRACK}`;
    assert.deepEqual(app.calls.pages, [at("3"), at("1"), at("new"), "/track/x"]);

    // While it looks for the place, a later click wins.
    const slow = app.openInSpotify(list, TRACK);
    await app.openInSpotify("spotify:track:y");
    await slow;
    assert.deepEqual(plain(app.calls.pages.slice(4)), ["/track/y"]);
});

test("the list of changes starts with this version and has a text for everything", () => {
    const { CHANGELOG, VERSION, TRANSLATIONS, changesSince } = load({});
    assert.equal(CHANGELOG[0].version, VERSION);
    const since = (version) => plain(changesSince(version).map((entry) => entry.version));
    assert.deepEqual(since(VERSION), []);
    assert.deepEqual(since("99.0.0"), []);
    assert.deepEqual(since("nonsense"), []);
    assert.deepEqual(since("1.0.1"), plain(CHANGELOG.slice(0, -2).map((entry) => entry.version)));
    for (const { items, date } of CHANGELOG) {
        assert.ok(Date.parse(date));
        for (const [, key] of items) {
            for (const strings of Object.values(TRANSLATIONS)) {
                assert.equal(strings[key]?.split("|").filter(Boolean).length, 2, key);
            }
        }
    }
});

test("duplicates in playlists that others use are held back until it is allowed", async () => {
    const twice = (extra) => [full("1", "One", extra), { ...full("1", "One", extra), uid: "1b" }];
    const app = load(
        { mine: twice(), shared: twice({ addedBy: { uri: "spotify:user:ada" } }), theirs: twice() },
        { joined: ["theirs"] }
    );
    await app.playlistIndex.sync();
    const held = () =>
        plain(app.findDuplicates().filter((g) => g.held).map((g) => [g.id, g.crowd]));
    assert.deepEqual(held(), [["shared", "shared"], ["theirs", "joined"]]);
    assert.equal(app.cleanupCounts.read().copies, 1);
    app.updatePrefs({ cleanShared: true });
    assert.deepEqual(held(), [["theirs", "joined"]]);
    assert.equal(app.cleanupCounts.read().copies, 2);
    app.updatePrefs({ cleanShared: false, cleanJoined: true });
    assert.deepEqual(held(), [["shared", "shared"]]);
});

const listOf = (name) => `spotify:playlist:${name}`;
const uidsOf = (app, name) => app.playlists[name].map((it) => it.uid);

test("tick boxes add and remove in one entry, and undo takes back both", async () => {
    const store = new Map();
    const app = load(
        { a: [row("1", "spotify:track:x"), row("2"), row("3", "spotify:track:y")], b: [], c: [row("4")] },
        { store }
    );
    await app.playlistIndex.sync();
    assert.deepEqual(plain([...app.placesOf(track)]), [[listOf("a"), "all"], [listOf("c"), "all"]]);
    const result = await app.saveTicks(track, { [listOf("b")]: true, [listOf("a")]: false });
    assert.equal(result.added, 1);
    assert.equal(result.removed, 1);
    assert.deepEqual(plain(result.failures), []);
    assert.equal(app.playlists.b.length, 1);
    assert.deepEqual(uidsOf(app, "a"), ["1", "3"]);
    assert.equal(app.loadHistory().length, 1);

    // The entry survives an export.
    const json = store.get("spicetify_track_purger_history_v1");
    const lists = app.playlists;
    const next = load(lists);
    assert.equal(next.importHistory(json), 1);
    assert.deepEqual(plain(await next.restoreEntry(next.loadHistory()[0])), []);
    assert.equal(next.playlists.b.length, 0);
    assert.deepEqual(
        next.playlists.a.map((it) => it.uri),
        ["spotify:track:x", TRACK, "spotify:track:y"]
    );
});

test("tick boxes with several tracks only add what is missing, and undo leaves the rest", async () => {
    const X = "spotify:track:x";
    const several = { ...track, uris: [TRACK, X], likedUris: [] };
    const app = load({ a: [row("1")], b: [row("2"), row("3", X)] });
    await app.playlistIndex.sync();
    assert.equal(app.placesOf(several).get(listOf("a")), "some");
    assert.equal(app.placesOf(several).get(listOf("b")), "all");
    const { entry } = await app.saveTicks(several, { [listOf("a")]: true });
    assert.deepEqual(plain(app.calls.add), [["a", [X]]]);
    await app.restoreEntry(entry);
    assert.deepEqual(uidsOf(app, "a"), ["1"]);
});

test("tick boxes remove nothing when something could not be added", async () => {
    const app = load(
        { a: [row("1")], b: [], c: [] },
        { cosmos: async () => ({ error: { status: 500 } }) }
    );
    await app.playlistIndex.sync();
    app.fail.add.add("b");
    const changes = { [listOf("b")]: true, [listOf("c")]: true, [listOf("a")]: false };
    const result = await app.saveTicks(track, changes);
    assert.equal(result.addFailed, true);
    assert.deepEqual(plain(result.failures), ["b"]);
    assert.deepEqual(uidsOf(app, "a"), ["1"]);
    assert.equal(app.playlists.c.length, 1);
    // What did work can be undone.
    assert.deepEqual(plain(await app.restoreEntry(result.entry)), []);
    assert.equal(app.playlists.c.length, 0);
});

test("a track that was liked already stays liked after an undo", async () => {
    const app = load({ a: [] });
    await app.playlistIndex.sync();
    const result = await app.saveTicks({ ...track, likedUris: [] }, { __liked__: true });
    assert.equal(result.entry, null);
    assert.deepEqual(app.calls.liked, []);
    assert.equal(app.loadHistory().length, 0);
});

test("saved ticks cut off at any moment can be undone exactly", async () => {
    const lists = () => ({ a: [row("1", "spotify:track:x"), row("2")], b: [], c: [] });
    const changes = { [listOf("b")]: true, [listOf("c")]: true, [listOf("a")]: false };
    for (let hang = 0; hang < 7; hang++) {
        const store = new Map();
        const app = load(lists(), { store, hang });
        await app.playlistIndex.sync();
        await Promise.race([
            app.saveTicks(track, changes),
            new Promise((resolve) => setTimeout(resolve, 20)),
        ]);
        const next = load(app.playlists, { store });
        await next.playlistIndex.sync();
        const total = Object.values(next.playlists).flat().filter((it) => it.uri === TRACK).length;
        assert.ok(total > 0, `gone at ${hang}`);
        for (const entry of next.loadHistory()) await next.restoreEntry(entry);
        const uris = (name) => next.playlists[name].map((it) => it.uri);
        assert.deepEqual([uris("a"), uris("b"), uris("c")], [["spotify:track:x", TRACK], [], []], `at ${hang}`);
    }
});

// How Spotify hands out a playlist in pages, and what goes wrong with them.
const many = (n, first = 0) =>
    Array.from({ length: n }, (_, i) => row(`u${first + i}`, `spotify:track:t${first + i}`));
const cut = (size) => (page) => ({ ...page, items: page.items.slice(0, size) });
const uidsIn = (app, id = "a") => {
    const pl = app.playlistIndex.playlists.get(listOf(id));
    return pl && [...pl.tracksById.values()].flat().sort((a, b) => a.index - b.index).map(({ uid }) => uid);
};
const listUids = (list) => list.map(({ uid }) => uid);

test("full pages and a short last one are read without detours", async () => {
    for (const [size, requests] of [[0, 1], [1, 1], [999, 1], [1000, 1], [1001, 2], [1999, 2], [2000, 3], [2500, 3]]) {
        const app = load({ a: many(size) });
        await app.playlistIndex.sync();
        assert.equal(app.calls.reads.length, requests, `${size} entries`);
        assert.deepEqual(plain(uidsIn(app)), listUids(app.playlists.a));
    }
});

test("pages that Spotify cuts short are read to the end", async () => {
    const app = load({ a: many(2500) });
    app.onRead(cut(300));
    await app.playlistIndex.sync();
    assert.equal(app.playlistIndex.failedPlaylists.size, 0);
    assert.equal(app.calls.reads.length, 9);
    assert.deepEqual(plain(uidsIn(app)), listUids(app.playlists.a));
});

test("an empty page before the end is asked for again, but not forever", async () => {
    const app = load({ a: many(1500) });
    let empty = 2;
    app.onRead((page, offset) => (offset > 0 && empty-- > 0 ? { ...page, items: [] } : page));
    await app.playlistIndex.sync();
    assert.deepEqual(plain(uidsIn(app)), listUids(app.playlists.a));

    const stuck = load({ a: many(1500) });
    stuck.onRead((page, offset) => (offset > 0 ? { ...page, items: [] } : page));
    await stuck.playlistIndex.sync();
    assert.equal(stuck.calls.reads.length, 4);
    assert.equal(stuck.playlistIndex.failedPlaylists.size, 1);
    assert.equal(uidsIn(stuck), undefined, "a part of it is not an index");
});

test("without a total the end is where nothing new comes", async () => {
    const app = load({ a: many(1500) });
    app.onRead(({ items }) => ({ items: items.slice(0, 700) }));
    await app.playlistIndex.sync();
    assert.deepEqual(plain(uidsIn(app)), listUids(app.playlists.a));

    // Spotify itself says 0 when it does not know.
    app.onRead((page) => ({ ...page, totalLength: 0 }));
    await app.playlistIndex.sync({ force: true });
    assert.equal(app.playlistIndex.failedPlaylists.size, 0);
    assert.deepEqual(plain(uidsIn(app)), listUids(app.playlists.a));

    // A page without even the last entry again is not the end.
    const gap = load({ a: many(1500) });
    gap.onRead(({ items }, offset) => ({ items: offset > 0 ? [] : items }));
    await gap.playlistIndex.sync();
    assert.equal(gap.playlistIndex.failedPlaylists.size, 1);

    // One page knowing it is enough.
    const once = load({ a: many(1500) });
    once.onRead((page, offset) => (offset === 0 ? page : { items: page.items }));
    await once.playlistIndex.sync();
    assert.equal(once.calls.reads.length, 2);
    assert.deepEqual(plain(uidsIn(once)), listUids(once.playlists.a));

    // Nothing at all says nothing.
    for (const answer of [undefined, {}, { totalLength: 0 }, { items: [] }, { items: [], totalLength: 5 }]) {
        const none = load({ a: many(5) });
        none.onRead(() => answer);
        await none.playlistIndex.sync();
        assert.equal(none.playlistIndex.failedPlaylists.size, 1);
        assert.equal(uidsIn(none), undefined);
    }
});

test("a playlist edited while it is read is read from the start", async () => {
    const edits = {
        added: (list) => list.unshift(row("new", "spotify:track:new")),
        removed: (list) => list.splice(0, 1),
        // The same length, but an entry of the first page is now in the second.
        moved: (list) => list.push(...list.splice(0, 1)),
        // The same length, and nothing comes twice: one entry would be missed.
        swapped: (list) => {
            list.splice(0, 1);
            list.push(row("new", "spotify:track:new"));
        },
    };
    for (const [kind, edit] of Object.entries(edits)) {
        const app = load({ a: many(1500) });
        let left = 1;
        app.onRead((page, offset) => {
            if (offset === 0 && left-- > 0) edit(app.playlists.a);
            return page;
        });
        await app.playlistIndex.sync();
        assert.equal(app.calls.reads.length, 4, kind);
        assert.deepEqual(plain(uidsIn(app)), listUids(app.playlists.a), kind);
    }

    const busy = load({ a: many(1500) });
    busy.onRead((page) => {
        edits.added(busy.playlists.a);
        return page;
    });
    await busy.playlistIndex.sync();
    assert.equal(busy.calls.reads.length, 6, "it gives up");
    assert.equal(busy.playlistIndex.failedPlaylists.size, 1);
});

test("a read that breaks off keeps the last good index until the next one", async () => {
    const app = load({ a: [...many(1500), row("1")] });
    await app.playlistIndex.sync();
    const known = plain(uidsIn(app));
    const breaks = {
        error: () => {
            throw new Error("offline");
        },
        empty: (page) => ({ ...page, items: [] }),
    };
    for (const answer of Object.values(breaks)) {
        app.onRead((page, offset) => (offset > 0 ? answer(page) : page));
        await app.playlistIndex.sync({ force: true });
        assert.deepEqual(plain(uidsIn(app)), known);
        assert.equal(app.playlistIndex.getPlaylistCount(TRACK), 1);
        assert.equal(app.playlistIndex.failedPlaylists.size, 1);

        // The check of old entries neither.
        app.playlistIndex.playlists.get(listOf("a")).fetchedAt = 0;
        await app.playlistIndex.recheckOld();
        assert.deepEqual(plain(uidsIn(app)), known);
    }
    app.onRead((page) => page);
    await app.playlistIndex.sync();
    assert.equal(app.playlistIndex.failedPlaylists.size, 0);
});

test("nothing is changed in a playlist that is only read in part", async () => {
    const lists = () => ({ a: [...many(1500), row("1"), row("2")], b: [row("3")] });
    const half = (app) =>
        app.onRead((page, offset, id) => (id === "a" && offset > 0 ? { ...page, items: [] } : page));

    // Removing: the other playlist still goes, and the undo leaves this one alone.
    const app = load(lists());
    await app.playlistIndex.sync();
    half(app);
    const found = app.playlistIndex.lookup(TRACK);
    const { entry, removed, failures } = await app.purgeTrack(track, { liked: false, playlists: found });
    assert.deepEqual(plain(failures), ["a"]);
    assert.equal(removed, 1);
    assert.equal(app.playlists.a.length, 1502);
    assert.equal(app.playlistIndex.getPlaylistCount(TRACK), 1, "still known to be there");
    assert.deepEqual(plain(await app.restoreEntry(entry)), []);
    assert.equal(app.playlists.a.length, 1502);

    // Adding: it may be there already.
    const add = load(lists());
    await add.playlistIndex.sync();
    half(add);
    const ticks = await add.saveTicks(track, { [listOf("a")]: true, [listOf("b")]: false });
    assert.equal(ticks.addFailed, true);
    assert.equal(add.calls.add.length, 0);
    assert.equal(add.playlists.b.length, 1);

    // Duplicates.
    const tidy = load(lists());
    await tidy.playlistIndex.sync();
    half(tidy);
    const result = await tidy.purgeDuplicates(tidy.findDuplicates());
    assert.deepEqual(plain(result.failures), ["a"]);
    assert.equal(tidy.calls.remove.length, 0);

    // Moving there: it stays where it is.
    const move = load(lists());
    await move.playlistIndex.sync();
    half(move);
    const target = move.playlistIndex.playlists.get(listOf("a"));
    const moved = await move.purgeTrack(track, {
        liked: false,
        playlists: move.playlistIndex.lookup(TRACK).filter(({ name }) => name === "b"),
        target,
    });
    assert.equal(moved.moveFailed, true);
    assert.equal(move.playlists.b.length, 1);
});

test("undoing an add waits until the whole playlist can be read", async () => {
    const app = load({ a: many(1500) });
    await app.playlistIndex.sync();
    const { entry } = await app.saveTicks(track, { [listOf("a")]: true });
    assert.equal(app.playlists.a.length, 1501);
    app.onRead((page, offset) => (offset > 0 ? { ...page, items: [] } : page));
    assert.deepEqual(plain(await app.restoreEntry(entry)), ["a"]);
    assert.equal(app.playlists.a.length, 1501);
    app.onRead((page) => page);
    assert.deepEqual(plain(await app.restoreEntry(entry)), []);
    assert.deepEqual(listUids(app.playlists.a), listUids(many(1500)));
});

test("undoing a removal waits until the playlist can be read, and keeps the place", async () => {
    const app = load({ a: [song("x"), row("1"), song("y")] });
    const { entry } = await purgeA(app);
    app.fail.read.add("a");
    assert.deepEqual(plain(await app.restoreEntry(entry)), ["a"]);
    assert.equal(names(app.playlists.a), "x y");
    app.fail.read.clear();
    assert.deepEqual(plain(await app.restoreEntry(entry)), []);
    assert.equal(names(app.playlists.a), "x one y");
});

test("an old entry without places is not added twice when the answer is lost", async () => {
    let posts = 0;
    const cosmos = async () => (posts++, {});
    const app = load({ a: [song("x")] }, { cosmos });
    await app.playlistIndex.sync();
    app.addHistoryEntry({
        id: "old",
        timestamp: 1,
        track,
        removedFromPlaylists: [{ uri: listOf("a"), id: "a", name: "a", count: 1 }],
    });
    app.fail.late.add("a");
    assert.deepEqual(plain(await app.restoreEntry(app.loadHistory()[0])), []);
    assert.equal(names(app.playlists.a), "x one");
    assert.equal(posts, 0);
});

const noWeb = { cosmos: async () => ({ code: 429 }) };

test("a track is not taken as not liked when nobody can say", async () => {
    const app = load({ a: [row("1")] }, noWeb);
    await app.playlistIndex.sync();
    app.fail.contains = true;
    const { entry, failures } = await app.saveTicks(track, { __liked__: true });
    assert.equal(failures.length, 1);
    if (entry) await app.restoreEntry(entry);
    assert.deepEqual([...app.liked], [TRACK], "it was liked before");
});

test("Liked Songs can be undone when the answer to a change is lost", async () => {
    const out = load({ a: [] }, noWeb);
    await out.playlistIndex.sync();
    out.fail.lateLike = true;
    const { entry, failures } = await out.purgeTrack(track, { liked: true, playlists: [] });
    assert.equal(out.liked.size, 0);
    assert.deepEqual(plain(failures), [], "it is gone, as asked");
    out.fail.lateLike = false;
    assert.deepEqual(plain(await out.restoreEntry(entry)), []);
    assert.deepEqual([...out.liked], [TRACK]);

    // Nobody can say if it is gone: the undo stays possible.
    const unsure = load({ a: [] }, noWeb);
    await unsure.playlistIndex.sync();
    unsure.fail.lateLike = unsure.fail.contains = true;
    const result = await unsure.purgeTrack(track, { liked: true, playlists: [] });
    assert.equal(result.failures.length, 1);
    unsure.fail.lateLike = unsure.fail.contains = false;
    await unsure.restoreEntry(result.entry);
    assert.deepEqual([...unsure.liked], [TRACK]);

    // It is still there: nothing to undo.
    const none = load({ a: [] }, noWeb);
    none.fail.unlike = true;
    const still = await none.purgeTrack(track, { liked: true, playlists: [] });
    assert.equal(still.failures.length, 1);
    assert.equal(still.entry, null);
    assert.equal(none.loadHistory().length, 0);

    const into = load({ a: [] }, { ...noWeb, liked: new Set() });
    await into.playlistIndex.sync();
    into.fail.lateLike = true;
    const ticks = await into.saveTicks(track, { __liked__: true });
    assert.deepEqual(plain(ticks.failures), []);
    into.fail.lateLike = false;
    await into.restoreEntry(ticks.entry);
    assert.equal(into.liked.size, 0);
});

test("comparing removes nothing that the other playlist no longer has", async () => {
    const setup = async () => {
        const app = load({ a: [song("x"), song("y")], b: [song("x"), song("y")] });
        await app.playlistIndex.sync();
        const groups = app.findCommon(listOf("a"), listOf("b"));
        const remove = () =>
            app.purgePicked(groups, { kind: "compare" }, null, undefined, listOf("a"));
        return { app, remove };
    };
    // Swapped on another device: the length is the same, so the index did not notice.
    const swapped = await setup();
    swapped.app.playlists.a = [song("y"), song("z")];
    assert.deepEqual(plain((await swapped.remove()).failures), ["b"]);
    assert.equal(names(swapped.app.playlists.b), "x y");

    const unread = await setup();
    unread.app.fail.read.add("a");
    assert.deepEqual(plain((await unread.remove()).failures), ["b"]);
    assert.equal(names(unread.app.playlists.b), "x y");

    const same = await setup();
    assert.equal((await same.remove()).removed, 2);
    assert.equal(names(same.app.playlists.b), "");
});

test("a list of playlists that did not arrive does not empty the index", async () => {
    const app = load({ a: [row("1")] });
    await app.playlistIndex.sync();
    app.fail.root = true;
    await app.playlistIndex.sync().catch(() => {});
    assert.equal(app.playlistIndex.getPlaylistCount(TRACK), 1);
});

test("a playlist made during a sync is read right after it", async () => {
    const app = load({ a: [row("1")] });
    let second;
    app.onRead((page) => {
        if (!second) {
            app.playlists.b = [row("2")];
            // What the event of Spotify does once its timer ends.
            app.playlistIndex.scheduleSync();
            second = app.playlistIndex.sync();
        }
        return page;
    });
    await app.playlistIndex.sync();
    await second;
    assert.equal(app.playlistIndex.getPlaylistCount(TRACK), 2);
});

test("a removal that was cut off is read again", async () => {
    const app = load({ a: [row("1")] }, noWeb);
    await app.playlistIndex.sync();
    app.fail.remove.add("a");
    await purgeA(app);
    assert.ok(app.playlistIndex.dirtyPlaylists.has(listOf("a")));
});

test("play dates are read to the end when Spotify sends short pages", async () => {
    const library = Array.from({ length: 120 }, (_, i) => ({
        uri: listOf(`l${i}`),
        lastPlayedAt: "2026-01-01",
    }));
    const app = load({}, { library });
    await app.lastPlayed.load();
    assert.equal(app.lastPlayed.times.size, 120);
});

test("a Mac gets its own keys for the search bar, and keeps the ones you chose", () => {
    const keys = (platform, saved) => load({}, { platform }).readPrefs(saved).shortcutPower;
    assert.equal(keys("Win32"), "ctrl+space");
    assert.equal(keys("Win32", { shortcutPower: "ctrl+space" }), "ctrl+space");
    assert.equal(keys("MacIntel"), "ctrl+shift+space");
    assert.equal(keys("MacIntel", { shortcutPower: "ctrl+space" }), "ctrl+shift+space", "the old default");
    assert.equal(keys("MacIntel", { shortcutPower: "ctrl+space", macKeys: true }), "ctrl+space");
    assert.equal(keys("MacIntel", { shortcutPower: "meta+j" }), "meta+j");
    assert.equal(keys("MacIntel", { shortcutPower: "" }), "", "turned off");
});

test("local files and episodes are never taken for tracks with the same number", async () => {
    // The last part of a local file is its length in seconds.
    const local = (name) => `spotify:local:A:B:${name}:215`;
    const file = (uid, name) => row(uid, local(name), { name });
    const app = load({
        a: [file("1", "Demo"), row("2")],
        b: [file("3", "Other"), row("4", "spotify:episode:talk", { name: "Talk" })],
        c: [row("5", "spotify:track:one", { name: "One" })],
    });
    await app.playlistIndex.sync();
    assert.equal(app.playlistIndex.getPlaylistCount(local("Demo")), 1);
    assert.equal(app.playlistIndex.getPlaylistCount(local("Other")), 1);
    // The search offers songs only: it opens them to be removed.
    const found = (word) => plain(app.trackSearch.find([word], 5).map(({ uri }) => uri));
    assert.deepEqual(found("other"), []);
    assert.deepEqual(found("talk"), []);
    assert.deepEqual(found("one"), [TRACK]);
});

test("an ignored playlist counts nowhere, is never changed and can still be undone", async () => {
    const app = load({
        a: [row("1"), row("2")],
        b: [row("3")],
        c: [row("4")],
    });
    await app.playlistIndex.sync();
    const all = app.playlistIndex.lookup(TRACK);
    const done = await app.purgeTrack(track, {
        liked: false,
        playlists: all.filter(({ name }) => name === "a"),
    });
    const b = app.playlistIndex.playlists.get("spotify:playlist:b");
    app.playlistIndex.ignore(app.playlistIndex.playlists.get("spotify:playlist:a"));
    app.playlistIndex.ignore(b);
    assert.equal(app.playlistIndex.getPlaylistCount(TRACK), 1);
    assert.deepEqual(plain(app.recentPlaylists()), []);
    assert.deepEqual(
        plain(app.topPlaces({ playlists: { [b.uri]: { count: 3 }, x: { count: 1 } } }, 9)),
        [["x", { count: 1 }]]
    );
    // An old page still has it in its list.
    await app.purgeTrack(track, { liked: false, playlists: all.filter(({ name }) => name === "b") });
    await app.purgePicked([{ ...b, tracks: [{ uri: TRACK, uid: "3", index: 0 }] }], { kind: "compare" });
    assert.equal(app.playlists.b.length, 1);
    // A sync does not bring it back, and neither does an undo that goes there.
    await app.playlistIndex.sync({ force: true });
    assert.deepEqual([...app.playlistIndex.playlists.keys()], ["spotify:playlist:c"]);
    assert.deepEqual(plain(await app.restoreEntry(done.entry)), []);
    assert.equal(app.playlists.a.length, 2);
    await app.playlistIndex.sync();
    assert.equal(app.playlistIndex.getPlaylistCount(TRACK), 1);
    // Back again it is read anew, also what came in meanwhile.
    app.playlists.b.push(row("5"));
    await Promise.all([app.playlistIndex.sync(), app.playlistIndex.stopIgnoring(b.uri)]);
    assert.equal(app.playlistIndex.lookup(TRACK).find(({ uri }) => uri === b.uri).count, 2);
    assert.equal(app.isIgnored("spotify:playlist:a"), true);
});

test("a playlist that is ignored while it is read does not come in", async () => {
    const app = load({ a: [row("1")], b: [row("2")] });
    const reading = app.playlistIndex.sync();
    app.playlistIndex.ignore({ uri: "spotify:playlist:a", name: "a" });
    await reading;
    assert.deepEqual([...app.playlistIndex.playlists.keys()], ["spotify:playlist:b"]);
});

test("the ranking can leave out locked playlists", async () => {
    const app = load({ a: [row("1")], b: [row("2")], c: [row("3")] });
    for (const list of Object.values(app.playlists))
        for (const item of list) Object.assign(item, { name: "One", artists: [{ name: "A" }] });
    await app.playlistIndex.sync();
    app.setProtected("spotify:playlist:a", { name: "a" });
    assert.equal(app.mostSaved.read()[0].count, 3);
    assert.equal(app.mostSaved.read(true)[0].count, 2);
    app.setProtected("spotify:playlist:b", { name: "b" });
    assert.equal(app.mostSaved.read(true).length, 0);
    assert.equal(app.mostSaved.read()[0].count, 3);
});
