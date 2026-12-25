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
function load(playlists, { cosmos = async () => ({}), store = new Map(), hang = null, fetch } = {}) {
    const calls = { add: [], remove: [], reads: [], liked: [], unliked: [] };
    const fail = { add: new Set(), remove: new Set(), read: new Set(), late: new Set() };
    const name = (uri) => uri.split(":")[2];
    let uid = 0;
    let beforeAdd = () => {};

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
            Session: { user: { uri: "spotify:user:me" } },
            LibraryAPI: {
                contains: async () => [true],
                add: async ({ uris }) => calls.liked.push(plain(uris)),
                remove: async ({ uris }) => calls.unliked.push(plain(uris)),
            },
            RootlistAPI: {
                getContents: async () => ({
                    items: Object.keys(playlists).map((id) => ({
                        type: "playlist",
                        uri: `spotify:playlist:${id}`,
                        name: id,
                        canAdd: true,
                        totalLength: playlists[id].length,
                    })),
                }),
            },
            PlaylistAPI: {
                getContents: async (uri) => {
                    calls.reads.push(name(uri));
                    if (fail.read.has(name(uri))) throw new Error("read");
                    const items = playlists[name(uri)].slice();
                    return { items, totalLength: items.length };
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
    const end = "    waitForSpicetify();\n})();";
    assert.ok(source.includes(end));
    vm.runInNewContext(
        source.replace(
            end,
            "globalThis.tp = { TRANSLATIONS, stats, supportNote, updates, VERSION, playlistIndex, purgeTrack, findDuplicates, purgeDuplicates, setProtected, restoreEntry, resumeRestores, loadHistory, addHistoryEntry, getTrackMetadata };\n})();"
        ),
        context
    );
    return { ...context.tp, calls, fail, playlists, onAdd: (fn) => (beforeAdd = fn) };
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
