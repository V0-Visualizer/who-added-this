const assert = require("node:assert/strict");
const { launch, openMock } = require("./harness.cjs");

const classic = { spicetify_track_purger_skin_v3: "piano" };
const badge = "#tp-nowplaying-btn";
const panel = ".tp-panel";
const count = (page) =>
    page.evaluate(() =>
        Object.fromEntries(
            Object.entries(mock.playlists).map(([name, pl]) => [
                name,
                pl.items.filter((it) => it.uri === mock.current.uri).length,
            ])
        )
    );

const order = (page) =>
    page.evaluate(() => Object.values(mock.playlists).map((pl) => pl.items.map((it) => it.uri)));

// Each scenario has its own browser context, so several can run side by side.
const scenarios = {
    "purge, undo, keyboard, skins, resize": async (browser) => {
        // Purge everything, then undo from the result screen.
        const { page, errors } = await openMock(browser, { storage: classic });
        await page.waitForFunction((s) => document.querySelector(s).textContent === "6", badge);
        const before = await order(page);
        await page.click(badge);
        assert.equal(await page.locator(".tp-row").count(), 6);
        await page.click(".tp-btn-danger");
        await page.click(".tp-sure-yes");
        await page.waitForSelector(".tp-result");
        assert.ok(Object.values(await count(page)).every((n) => n === 0));
        assert.equal(await page.evaluate(() => mock.playlists.Unrelated.items.length), 1);
        assert.equal(await page.evaluate(() => mock.liked), false);
        assert.equal(await page.textContent(badge), "");

        await page.click(".tp-btn-primary");
        await page.waitForSelector(".tp-result-mark-keep");
        assert.deepEqual(await order(page), before, "undo restores every copy in place");
        await page.waitForFunction((s) => document.querySelector(s).textContent === "6", badge);

        // A restored entry cannot be restored a second time.
        await page.click('[aria-label="History"]');
        assert.equal(await page.locator(".tp-history-card").count(), 1);
        assert.equal(await page.locator(".tp-history-card .tp-btn-primary").count(), 0);
        await page.keyboard.press("Escape");
        await page.waitForSelector(panel, { state: "detached" });

        // Keyboard: deselect one row and leave it alone.
        await page.click(badge);
        await page.locator('.tp-row:has-text("Gym rotation")').focus();
        await page.keyboard.press("Space");
        await page.click(".tp-btn-danger");
        await page.click(".tp-sure-yes");
        await page.waitForSelector(".tp-result");
        assert.equal((await count(page))["Gym rotation"], 1);

        // Skins, and staying on screen when the window shrinks.
        await page.click('[aria-label="Settings"]');
        for (const card of await page.locator(".tp-skin-card").all()) {
            await card.click();
            assert.equal(await card.getAttribute("aria-checked"), "true");
        }
        await page.setViewportSize({ width: 420, height: 340 });
        await page.waitForFunction((s) => {
            const r = document.querySelector(s).getBoundingClientRect();
            return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;
        }, panel);
        assert.deepEqual(errors, []);
    },
    "unreadable playlists": async (browser) => {
        // Playlists that could not be read are reported.
        const partial = await openMock(browser, {
            storage: classic,
            setup: () => mock.failRead.add("Rainy Sunday"),
        });
        await partial.page.click(badge);
        await partial.page.waitForSelector(".tp-warning");
        assert.deepEqual(partial.errors, []);
    },
    "saved index": async (browser) => {
        // The index survives a restart: only the changed playlist is read.
        const first = await openMock(browser);
        await first.page.waitForFunction(
            (s) => document.querySelector(s).textContent === "6",
            badge
        );
        assert.equal(await first.page.evaluate(() => mock.reads.length), 6);
        await first.page.waitForTimeout(200);
        await first.page.close();
        const second = await openMock(browser, {
            context: first.context,
            setup: () => mock.playlists["Gym rotation"].items.pop(),
        });
        await second.page.waitForFunction(
            (s) => document.querySelector(s).textContent === "6",
            badge,
            { timeout: 1200 }
        );
        assert.deepEqual(
            await second.page.evaluate(() => mock.reads),
            [],
            "count comes from the saved index"
        );
        await second.page.waitForFunction(
            (s) => document.querySelector(s).textContent === "5",
            badge
        );
        assert.deepEqual(await second.page.evaluate(() => mock.reads), ["Gym rotation"]);

        // An edit made in Spotify updates the count by itself.
        await second.page.evaluate(() => {
            mock.playlists["Rainy Sunday"].items.pop();
            mockEdited("Rainy Sunday");
        });
        await second.page.waitForFunction(
            (s) => document.querySelector(s).textContent === "4",
            badge
        );
        assert.deepEqual([...first.errors, ...second.errors], []);
    },
    spinner: async (browser) => {
        // The spinner stays the same element while the numbers change.
        const { page, errors } = await openMock(browser, { setup: () => (mock.opDelay = 300) });
        await page.click(badge);
        await page.waitForFunction(
            (s) => document.querySelector(s).textContent.trim() === "0/6",
            badge
        );
        const spinner = await page.$(`${badge} svg`);
        await page.waitForFunction(
            (s) => /^[1-6]\/6$/.test(document.querySelector(s).textContent.trim()),
            badge
        );
        assert.ok(await spinner.evaluate((el) => el.isConnected));
        await page.waitForSelector(panel);
        assert.deepEqual(errors, []);
    },
    "index details and clearing": async (browser) => {
        const { page, errors } = await openMock(browser, {
            storage: {
                spicetify_track_purger_prefs_v1:
                    '{"protectedPlaylists":{"spotify:playlist:Gymrotation":{"name":"Gym rotation"}}}',
            },
        });
        const stats = () => page.locator(".tp-index .tp-tiles b").allTextContents();
        await page.click(badge);
        await page.waitForSelector(".tps-knob");
        await page.click('[aria-label="Settings"]');
        await page.waitForFunction(() =>
            /[1-9].* kB/.test(document.querySelector(".tp-index .tp-tiles").textContent)
        );
        assert.deepEqual((await stats()).slice(0, 2), ["6", "2"]);
        // The background scan after the start would fill the index again.
        await page.evaluate(() => new Promise((done) => setTimeout(done, 1700)));
        await page.click(".tp-index-clear");
        await page.click('.tp-index .tp-btn:text-is("No")');
        assert.equal((await stats())[0], "6");
        await page.click(".tp-index-clear");
        await page.click(".tp-index .tp-btn-danger");
        await page.waitForSelector('.tp-index:has-text("Empty")');
        await page.waitForFunction(
            () => document.querySelectorAll(".tp-index .tp-tiles b")[2].textContent === "0 kB"
        );
        assert.deepEqual(await stats(), ["0", "0", "0 kB"]);
        assert.match(
            await page.evaluate(() => localStorage.spicetify_track_purger_prefs_v1),
            /Gymrotation/
        );
        await page.click(".tp-index-scan");
        await page.waitForFunction(
            () => document.querySelector(".tp-index .tp-tiles b").textContent === "6"
        );
        assert.deepEqual(errors, []);
    },
    "about and other projects": async (browser) => {
        const { page, errors } = await openMock(browser);
        await page.click(badge);
        await page.click('[aria-label="Settings"]');
        await page.evaluate(() => {
            window.opened = [];
            window.open = (url) => window.opened.push(url);
        });
        for (const row of await page.locator(".tp-project").all()) await row.click();
        for (const link of await page.locator(".tp-about button").all()) await link.click();
        assert.deepEqual(await page.evaluate(() => window.opened), [
            "https://v0visualizer.com/",
            "https://github.com/V0-Visualizer/modern-waveform",
            "https://observer.hasanjws.com/",
            "https://github.com/V0-Visualizer/who-added-this",
        ]);
        assert.deepEqual(errors, []);
    },
    feedback: async (browser) => {
        const { page, errors } = await openMock(browser, {
            setup: () => {
                Object.assign(Spicetify.Platform, {
                    version: "1.3.14",
                    PlatformData: { os_name: "windows" },
                });
                Spicetify.Config = { version: "2.46.7" };
            },
        });
        await page.click(badge);
        await page.click('[aria-label="Settings"]');
        await page.evaluate(() => (window.open = (url) => (window.opened = url)));
        const send = page.locator(".tp-feedback-end button");
        assert.ok(await send.isDisabled(), "nothing to send yet");

        // Typing the shortcut must not close the panel, and closing it keeps the text.
        await page.click(".tp-feedback textarea");
        await page.keyboard.type("Undo & put it #1\nat the wrong spot");
        await page.click('.tp-feedback [role="radio"]:nth-child(2)');
        await page.click('[aria-label="Statistics"]');
        await page.click('[aria-label="Settings"]');
        await send.click();
        const url = new URL(await page.evaluate(() => window.opened));
        assert.equal(url.origin + url.pathname, "https://github.com/V0-Visualizer/who-added-this/issues/new");
        assert.equal(url.searchParams.get("title"), "Idea: Undo & put it #1");
        assert.match(
            url.searchParams.get("body"),
            /^Undo & put it #1\nat the wrong spot\n\n---\nWho Added This\?! [\d.]+, Spotify 1\.3\.14, Spicetify 2\.46\.7, windows, /
        );
        assert.match(await page.textContent(".tp-feedback-end"), /Opened in your browser/);

        // The longest text in a wide script still fits in an address.
        await page.fill(".tp-feedback textarea", "曲".repeat(700));
        await send.click();
        assert.ok((await page.evaluate(() => window.opened.length)) < 8000);
        assert.deepEqual(errors, []);
    },
    updates: async (browser) => {
        const release = (hours, tag_name = "v99.0.0") => ({
            tag_name,
            published_at: new Date(Date.now() - hours * 3600e3).toISOString(),
        });
        const marked = ".tp-has-update";
        const src =
            "https://cdn.jsdelivr.net/gh/V0-Visualizer/who-added-this@main/who-added-this.js?time=1";
        const looks = ["slice", "piano"].map((skin) => ({
            spicetify_track_purger_skin_v3: skin,
        }));

        // A manual copy: a dot, and a row that opens the download page.
        for (const storage of looks) {
            const { page, errors } = await openMock(browser, { release: release(1), storage });
            await page.click(badge);
            await page.click(marked);
            await page.evaluate(() => (window.open = (url) => (window.opened = url)));
            assert.match(await page.textContent(".tp-update"), /99\.0\.0/);
            await page.click("button.tp-update");
            assert.equal(
                await page.evaluate(() => window.opened),
                "https://github.com/V0-Visualizer/who-added-this/releases/latest"
            );
            // The button next to the others goes there right away, and fits in the smallest panel.
            await page.evaluate(() => (window.opened = null));
            await page.click(".tp-update-btn");
            assert.match(await page.evaluate(() => window.opened), /releases\/latest$/);
            const outside = await page.evaluate(() => {
                const panel = document.querySelector(".tp-panel");
                const slice = panel.classList.contains("tps");
                panel.style.width = slice ? "340px" : "320px";
                panel.style.height = slice ? "330px" : "348px";
                const box = panel.getBoundingClientRect();
                return [...panel.querySelectorAll(".tps-bar button, .tp-sidebar button")].filter((el) => {
                    const { right, bottom, width, height } = el.getBoundingClientRect();
                    return right > box.right || bottom > box.bottom || width < 22 || height < 22;
                }).length;
            });
            assert.equal(outside, 0);
            // Switched off: no dot and no button.
            await page.click('.tp-version [role="switch"]');
            await page.waitForSelector(marked, { state: "detached" });
            assert.equal(await page.locator(".tp-update-btn").count(), 0);
            assert.deepEqual(errors, []);
        }

        // Marketplace: nothing to download, and quiet while the CDN may still have the old file.
        const old = await openMock(browser, { release: release(2), src });
        await old.page.click(badge);
        await old.page.click(".tp-update-btn");
        assert.match(await old.page.textContent("div.tp-update"), /Restart Spotify/);
        const fresh = await openMock(browser, { release: release(0.5), src });
        await fresh.page.click(badge);
        await fresh.page.click('[aria-label="Settings"]');
        await fresh.page.waitForFunction(() =>
            document.querySelector(".tp-version").textContent.includes("99.0.0 arrives")
        );
        assert.equal(await fresh.page.locator(marked).count(), 0);

        // Up to date, and offline.
        for (const [answer, text] of [
            [release(1, "v1.0.0"), "Up to date"],
            [undefined, "Could not check"],
        ]) {
            const { page, errors } = await openMock(browser, { release: answer });
            await page.click(badge);
            await page.click('[aria-label="Settings"]');
            await page.waitForTimeout(1800); // the check of the start
            await page.click(".tp-version > button:first-of-type");
            await page.waitForFunction(
                (state) => document.querySelector(".tp-version").textContent.includes(state),
                text
            );
            assert.equal(await page.locator(marked).count(), 0);
            assert.deepEqual(errors, []);
        }
    },
    "slice layout": async (browser) => {
        const { page, errors } = await openMock(browser);
        await page.waitForFunction((s) => document.querySelector(s).textContent === "6", badge);
        const before = await order(page);
        const drag = async (share) => {
            const [knob, track] = [
                await page.locator(".tps-knob").boundingBox(),
                await page.locator(".tps-slide").boundingBox(),
            ];
            const [x, y] = [knob.x + knob.width / 2, knob.y + knob.height / 2];
            await page.mouse.move(x, y);
            await page.mouse.down();
            await page.mouse.move(x + share * track.width, y, { steps: 6 });
            return () => page.mouse.up();
        };

        // Letting go early removes nothing, and neither does a click.
        await page.click(badge);
        let release = await drag(0.6);
        const cut = () =>
            page.$eval(".tps-list", (el) =>
                parseFloat(getComputedStyle(el).getPropertyValue("--tps-cut"))
            );
        assert.ok((await cut()) > 0, "the fade follows the handle");
        await release();
        await page.waitForTimeout(500);
        assert.equal(await cut(), -60);
        await page.click(".tps-knob");
        await page.waitForTimeout(600);
        assert.deepEqual(await order(page), before);

        // Keep one, slide across, slide back.
        await page.locator('.tps-strip:has-text("Gym rotation")').click();
        release = await drag(1);
        await release();
        await page.waitForSelector(".tps-toss-in .tps-bin");
        await page.waitForSelector(".tps-note");
        await page.waitForSelector(".tps-toss", { state: "detached" });
        assert.deepEqual(Object.values(await count(page)), [0, 0, 1, 0, 0, 0]);
        assert.equal(await page.textContent(".tps-count"), "1");
        assert.equal(await page.locator(".tps-gone").count(), 5);
        release = await drag(-1);
        await release();
        await page.waitForSelector(".tps-toss-out .tps-bin");
        await page.waitForSelector(".tps-dock .tp-btn-primary");
        await page.waitForSelector(".tps-toss", { state: "detached" });
        assert.equal(await page.locator(".tps-away").count(), 0);
        assert.deepEqual(await order(page), before);

        // The keyboard can do the same.
        await page.click(".tps-dock .tp-btn-primary");
        await page.click(badge);
        await page.focus(".tps-knob");
        await page.keyboard.press("Enter");
        await page.waitForSelector(".tps-note");
        assert.ok(Object.values(await count(page)).every((n) => n === 0));
        assert.deepEqual(errors, []);
    },
    "bin animation": async (browser) => {
        const slideAll = async (page) => {
            await page.waitForFunction(
                (s) => /^\d+$/.test(document.querySelector(s).textContent.trim()),
                badge
            );
            await page.click(badge);
            await page.focus(".tps-knob");
            await page.keyboard.press("Enter");
        };
        const manyPlaylists = () => {
            for (let i = 0; i < 20; i++) {
                mock.playlists[`Extra ${i}`] = {
                    ...Object.values(mock.playlists)[0],
                    items: [{ ...mock.current, uid: `extra${i}` }],
                };
            }
        };
        await Promise.all([
            // A long list scrolls along, and the whole show stays short.
            (async () => {
                const { page, errors } = await openMock(browser, { setup: manyPlaylists });
                await slideAll(page);
                await page.waitForSelector(".tps-toss-in .tps-bin");
                const start = Date.now();
                await page.waitForSelector(".tps-toss", { state: "detached" });
                assert.ok(Date.now() - start < 7000, `took ${Date.now() - start} ms`);
                assert.ok((await page.$eval(".tps-list", (el) => el.scrollTop)) > 200);
                assert.equal(await page.textContent(".tps-count"), "0");
                await page.focus(".tps-knob");
                await page.keyboard.press("Enter");
                const back = Date.now();
                await page.waitForSelector(".tps-dock .tp-btn-primary");
                assert.ok(Date.now() - back < 7000, `undo took ${Date.now() - back} ms`);
                assert.equal(await page.$eval(".tps-list", (el) => el.scrollTop), 0);
                assert.equal(await page.locator(".tps-away").count(), 0);
                assert.deepEqual(errors, []);
            })(),
            // A playlist that could not be changed stays out of the bin.
            (async () => {
                const { page, errors } = await openMock(browser, {
                    setup: () => mock.failRemove.add("Rainy Sunday"),
                });
                await slideAll(page);
                await page.waitForSelector(".tps-note");
                assert.equal(await page.textContent(".tps-count"), "1");
                assert.equal(
                    await page.locator('.tps-strip:has-text("Rainy Sunday") .tps-away').count(),
                    0
                );
                assert.deepEqual(errors, []);
            })(),
            // Without motion the result is there at once.
            (async () => {
                const { page, errors } = await openMock(browser);
                await page.emulateMedia({ reducedMotion: "reduce" });
                await slideAll(page);
                await page.waitForSelector(".tps-note");
                assert.equal(await page.locator(".tps-toss").count(), 0);
                await page.focus(".tps-knob");
                await page.keyboard.press("Enter");
                await page.waitForSelector(".tps-dock .tp-btn-primary");
                assert.equal(await page.textContent(".tps-count"), "6");
                assert.deepEqual(errors, []);
            })(),
            // Closing halfway still removes everything.
            (async () => {
                const { page, errors } = await openMock(browser);
                await slideAll(page);
                await page.waitForSelector(".tps-fly");
                await page.keyboard.press("Escape");
                await page.waitForSelector(panel, { state: "detached" });
                await page.waitForTimeout(800);
                assert.ok(Object.values(await count(page)).every((n) => n === 0));
                assert.deepEqual(errors, []);
            })(),
        ]);
    },
    "protected playlists": async (browser) => {
        const guarded = '.tps-strip:has-text("Gym rotation")';
        const first = await openMock(browser);
        let { page } = first;
        await page.click(badge);
        await page.locator(guarded).click({ button: "middle" });
        assert.equal(await page.getAttribute(guarded, "aria-checked"), "false");
        // P does the same from the keyboard.
        await page.focus('.tps-strip:has-text("Liked Songs")');
        await page.keyboard.press("p");

        // The next start remembers both, and removing leaves them alone.
        ({ page } = await openMock(browser, { context: first.context }));
        await page.click(badge);
        await page.waitForSelector(guarded);
        assert.equal(await page.locator('.tps-strip[aria-checked="false"]').count(), 2);
        // Ticking a locked playlist asks first.
        await page.click(guarded);
        await page.click('.tp-ask button:has-text("No")');
        assert.equal(await page.getAttribute(guarded, "aria-checked"), "false");
        await page.click(guarded);
        await page.click(".tp-ask-yes");
        assert.equal(await page.getAttribute(guarded, "aria-checked"), "true");
        await page.click(guarded);
        assert.equal(await page.getAttribute(guarded, "aria-checked"), "false");
        await page.focus(".tps-knob");
        await page.keyboard.press("Enter");
        await page.waitForSelector(".tps-note");
        const kept = Object.entries(await count(page)).filter(([, n]) => n > 0);
        assert.deepEqual(kept, [["Gym rotation", 1]]);
        assert.equal(await page.evaluate(() => mock.liked), true);

        // Artwork opens its page, also after the removal, for playlists, Liked Songs and the track.
        await page.click('.tps-strip:has-text("Gym rotation") .tps-art', { force: true });
        await page.waitForFunction(() => mock.pages.length === 1);
        await page.click('.tps-strip:has-text("Liked Songs") .tps-art', { force: true });
        await page.click(".tps-title .tp-link");
        const [playlist, liked, trackPage] = await page.evaluate(() => mock.pages);
        assert.match(playlist, /^\/playlist\/[^/?]+\?highlight=spotify:track:/);
        assert.equal(liked, "/collection/tracks");
        assert.match(trackPage, /^\/track\/[^/?]+$/);

        // The playlists tab can lock and unlock.
        await page.click('[aria-label="Playlists"]');
        assert.equal(await page.locator(".tp-pl").count(), 7);
        assert.equal(await page.locator(".tp-pl-locked").count(), 2);
        await page.fill(".tp-search-input", "rainy");
        await page.click(".tp-pl-name");
        await page.fill(".tp-search-input", "");
        await page.click('[aria-label="Only locked"]');
        assert.equal(await page.locator(".tp-pl").count(), 3);
        await page.click('[aria-label="Show as list"]');
        await page.click('.tp-pl-list .tp-pl:has-text("Gym rotation") .tp-lock');
        assert.equal(await page.locator(".tp-pl").count(), 2);

        // Select all skips protected playlists in the list skins.
        const list = await openMock(browser, {
            storage: {
                ...classic,
                spicetify_track_purger_prefs_v1:
                    '{"protectedPlaylists":{"__liked__":{"name":"Liked Songs"}}}',
            },
        });
        await list.page.click(badge);
        await list.page.click("text=Deselect all");
        assert.equal(await list.page.locator('.tp-row[aria-checked="true"]').count(), 0);
        await list.page.click("text=Select all");
        assert.equal(await list.page.locator('.tp-row[aria-checked="true"]').count(), 5);
        assert.deepEqual([...first.errors, ...list.errors], []);
    },
    "support screen": async (browser) => {
        const key = "spicetify_track_purger_support_v2";
        const numbers = JSON.stringify({
            since: Date.now() - 1e10,
            actions: 5,
            total: 48,
            songs: 9,
            copies: 4,
            playlists: { "spotify:playlist:Gymrotation": { name: "Gym rotation", count: 48 } },
            activeDays: 2,
            lastUndo: 0,
        });
        const removeWith = async (storage, setup) => {
            const { page, errors } = await openMock(browser, {
                setup,
                storage: { spicetify_track_purger_stats_v1: numbers, ...storage },
            });
            await page.evaluate(() => (window.open = (url) => (window.opened = url)));
            await page.click(badge);
            if (storage.spicetify_track_purger_skin_v3) {
                await page.click(".tp-btn-danger");
                await page.click(".tp-sure-yes");
            } else {
                await page.focus(".tps-knob");
                await page.keyboard.press("Enter");
            }
            await page.waitForSelector(".tp-result, .tps-note");
            return { page, errors };
        };
        const saved = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
        const opens = (page) => page.waitForSelector(".tp-give", { timeout: 4000 });

        await Promise.all([
            ...[{}, classic].map(async (storage) => {
                const { page, errors } = await removeWith(storage);
                await opens(page);
                await page.waitForFunction(
                    () => document.querySelector(".tp-give .tp-hero-total b").textContent === "55"
                );
                // Escape leaves the panel and its undo in place.
                await page.keyboard.press("Escape");
                assert.equal(await page.locator(".tp-give").count(), 0);
                assert.equal(await page.locator(".tp-panel").count(), 1);
                assert.equal((await saved(page)).closed, 1);
                await page.waitForTimeout(1700);
                assert.equal(await page.locator(".tp-give").count(), 0, "only once");
                assert.deepEqual(errors, []);
            }),
            (async () => {
                const { page } = await removeWith({});
                await opens(page);
                await page.click(".tp-give-go");
                assert.match(await page.evaluate(() => window.opened), /buymeacoffee/);
                assert.equal((await saved(page)).over, true);
            })(),
            (async () => {
                const { page } = await removeWith(classic);
                await page.click('.tp-btn-primary:has-text("Undo")');
                await page.waitForSelector(".tp-result-mark-keep");
                await page.waitForTimeout(1700);
                assert.equal(await page.locator(".tp-give").count(), 0, "never after undo");
            })(),
            (async () => {
                const { page } = await removeWith({}, () => mock.failRemove.add("Rainy Sunday"));
                await page.waitForTimeout(1700);
                assert.equal(await page.locator(".tp-give").count(), 0, "after a failure");
            })(),
            // The coffee button goes straight to the page.
            (async () => {
                const { page } = await openMock(browser);
                await page.evaluate(() => (window.open = (url) => (window.opened = url)));
                await page.click(badge);
                await page.click(".tps-support");
                assert.match(await page.evaluate(() => window.opened), /buymeacoffee/);
                assert.equal(await page.locator(".tp-give").count(), 0);
            })(),
        ]);
    },
    "resize from every side": async (browser) => {
        const { page, errors } = await openMock(browser, {
            viewport: { width: 1000, height: 900 },
        });
        await page.click(badge);
        await page.waitForSelector(".tps-knob");
        const box = () => page.locator(panel).boundingBox();
        // The opening animation scales the panel, so let it end before measuring.
        await page.$eval(panel, (el) => Promise.all(el.getAnimations().map((a) => a.finished)));
        const start = await box();
        // Away from the window's edges first.
        await page.mouse.move(start.x + 200, start.y + 70);
        await page.mouse.down();
        await page.mouse.move(start.x + 420, start.y - 60);
        await page.mouse.up();
        for (const [side, dx, dy] of [
            ["n", 0, -40],
            ["s", 0, 30],
            ["e", 50, 0],
            ["w", -60, 0],
            ["nw", 25, 35],
            ["se", -30, -20],
            ["ne", 20, -15],
            ["sw", 15, 10],
        ]) {
            const a = await box();
            const grip = await page.locator(`.tp-edge-${side}`).boundingBox();
            const [x, y] = [grip.x + grip.width / 2, grip.y + grip.height / 2];
            await page.mouse.move(x, y);
            await page.mouse.down();
            await page.mouse.move(x + dx, y + dy, { steps: 3 });
            await page.mouse.up();
            const b = await box();
            const near = (value, wanted, what) =>
                assert.ok(
                    Math.abs(value - wanted) <= 1,
                    `${side} ${what}: ${value}, not ${wanted}`
                );
            near(b.x, a.x + (side.includes("w") ? dx : 0), "left");
            near(b.y, a.y + (side.includes("n") ? dy : 0), "top");
            near(b.x + b.width, a.x + a.width + (side.includes("e") ? dx : 0), "right");
            near(b.y + b.height, a.y + a.height + (side.includes("s") ? dy : 0), "bottom");
        }
        assert.equal(await page.locator(panel).count(), 1);
        assert.deepEqual(errors, []);
    },
    "the list looks ask before removing": async (browser) => {
        const { page, errors } = await openMock(browser, { storage: classic });
        const before = await order(page);
        await page.click(badge);
        await page.dblclick(".tp-btn-danger");
        await page.waitForTimeout(300);
        assert.deepEqual(await order(page), before, "a double click is not a yes");
        assert.match(await page.textContent(".tp-sure"), /Remove from 6 places/);
        await page.click('.tp-sure button:text-is("No")');
        await page.click('.tp-row:has-text("Gym rotation")');
        await page.click(".tp-btn-danger");
        assert.match(await page.textContent(".tp-sure"), /Remove from 5 places/);
        await page.click(".tp-sure-yes");
        await page.waitForSelector(".tp-result");
        assert.equal((await count(page))["Gym rotation"], 1);
        assert.deepEqual(errors, []);
    },
    "look back at last week": async (browser) => {
        const DAY = 24 * 60 * 60 * 1000;
        const key = (time) => new Date(time).toLocaleDateString("sv");
        const monday = new Date();
        monday.setHours(12, 0, 0, 0);
        monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7) - 7);
        const open = async (timestamp) => {
            const entry = {
                id: "old",
                timestamp,
                track: { uri: "spotify:track:OLD", name: "Old song", artists: "Someone" },
                removedFromLiked: true,
                likedCounted: 1,
                removedFromPlaylists: [
                    { uri: "spotify:playlist:Gymrotation", name: "Gym rotation", counted: 3 },
                ],
            };
            const numbers = {
                since: timestamp,
                actions: 9,
                total: 40,
                songs: 9,
                copies: 5,
                playlists: { "spotify:playlist:Unrelated": { name: "Unrelated", count: 40 } },
                days: { [key(timestamp)]: 4 },
            };
            const { page, errors } = await openMock(browser, {
                storage: {
                    spicetify_track_purger_history_v1: JSON.stringify([entry]),
                    spicetify_track_purger_stats_v1: JSON.stringify(numbers),
                },
            });
            await page.click(badge);
            await page.click('[aria-label="Statistics"]');
            await page.waitForSelector(".tp-give");
            await page.waitForTimeout(2000);
            const hero = await page.textContent(".tp-give .tp-hero");
            const days = await page.locator(".tp-give .tp-days > *").count();
            assert.equal(await page.locator(".tp-give .tp-day-on").count(), 1);
            assert.deepEqual(errors, []);
            return { hero, days };
        };
        const [first, last, before] = await Promise.all([
            open(monday.getTime()),
            open(monday.getTime() + 6 * DAY),
            open(monday.getTime() - DAY),
        ]);
        for (const { hero, days } of [first, last]) {
            assert.match(hero, /^4places cleared last week.*removed1.*copies0.*cleaned2/);
            assert.equal(days, 7);
        }
        // Nothing last week: everything so far.
        assert.match(before.hero, /^40places cleared in total/);
        assert.equal(before.days, 35);
    },
    "statistics and info": async (browser) => {
        const { page, errors } = await openMock(browser);
        await page.click(badge);
        await page.click('[aria-label="Statistics"]');
        await page.waitForSelector(".tp-stats .tp-empty, .tp-stats:has-text('Nothing cleared')");
        await page.click('[aria-label="Track"], .tps-bar .tp-icon-btn');
        await page.focus(".tps-knob");
        await page.keyboard.press("Enter");
        await page.waitForSelector(".tps-note");
        await page.click('[aria-label="Statistics"]');
        // Once a week the support screen comes first; "Not now" leads on.
        await page.waitForSelector(".tp-give");
        await page.click('.tp-give button:has-text("Not now")');
        await page.click('[aria-label="History"]');
        await page.click('[aria-label="Statistics"]');
        assert.equal(await page.locator(".tp-give").count(), 0, "once a week");
        await page.waitForFunction(
            () => document.querySelector(".tp-hero-total b")?.textContent === "7"
        );
        assert.equal(await page.locator(".tp-day-on").count(), 1);
        assert.equal(await page.locator(".tp-rank").count(), 6);
        // A day filters the list below, Liked Songs included.
        const label = page.locator(".tp-top-label");
        await page.click(".tp-day-on");
        assert.doesNotMatch(await label.textContent(), /Cleaned the most/);
        assert.equal(await page.locator(".tp-rank").count(), 6);
        assert.equal(await page.locator('.tp-rank:has-text("Liked Songs")').count(), 1);
        await page.click(".tp-day-on");
        assert.match(await label.textContent(), /Cleaned the most/);
        await page.click(".tp-days button >> nth=0");
        assert.match(await page.textContent(".tp-top-list"), /Nothing was cleared/);
        await page.click(".tp-top-label button");
        assert.match(await label.textContent(), /Cleaned the most/);
        // Neither way of opening it counts as turned down.
        await page.click(".tp-ask-support");
        await page.click('.tp-give button:has-text("Not now")');
        assert.equal(await page.locator(".tp-give").count(), 0);
        const note = await page.evaluate(() =>
            JSON.parse(localStorage.getItem("spicetify_track_purger_support_v2"))
        );
        assert.equal(note.closed, 0);
        // Explanations wait behind a small i.
        await page.click('[aria-label="Playlists"]');
        assert.equal(await page.locator(".tp-info-bubble").count(), 0);
        await page.hover(".tp-lists .tp-info");
        assert.match(await page.textContent(".tp-info-bubble"), /starts unticked/);
        await page.click('.tps [aria-label="Settings"]');
        const row = page.locator('[role="switch"]').first();
        const before = await row.getAttribute("aria-checked");
        await row.locator(".tp-info").click();
        assert.equal(await page.locator(".tp-info-bubble").count(), 1);
        assert.equal(await row.getAttribute("aria-checked"), before);
        assert.deepEqual(errors, []);
    },
    "easter egg": async (browser) => {
        const { page, errors } = await openMock(browser);
        // Without a network the cards keep their plain face.
        await page.route("https://v0visualizer.com/**", (route) => route.abort());
        await page.click(badge);
        // From the settings, and from the logo.
        await page.click('.tps [aria-label="Settings"]');
        await page.click(".tp-play-egg");
        await page.waitForSelector(".tp-egg");
        await page.keyboard.press("Escape");
        await page.waitForSelector(".tp-egg", { state: "detached" });
        await page.click(".tps-mark");
        await page.waitForSelector(".tp-egg");
        await page.waitForTimeout(1500);
        // A block brings its card to the front, a click on that card turns it over.
        await page.click('.tp-egg-pips [aria-label="Black Hole"]');
        assert.equal(await page.textContent(".tp-egg-name"), "Black Hole");
        assert.equal(await page.textContent(".tp-egg-number"), "07");
        const box = await page.locator(".tp-egg-stage").boundingBox();
        const center = [box.x + box.width / 2, box.y + box.height / 2];
        await page.mouse.move(...center);
        await page.waitForTimeout(700);
        await page.mouse.down();
        await page.mouse.up();
        await page.waitForSelector('.tp-egg-turned[aria-label="Black Hole"]');
        await page.keyboard.press("Escape");
        assert.equal(await page.locator(".tp-egg-turned").count(), 0);

        // Dragging to the left shows the next card.
        await page.mouse.down();
        await page.mouse.move(center[0] - 60, center[1], { steps: 4 });
        await page.mouse.up();
        assert.equal(await page.textContent(".tp-egg-name"), "Moonwake");
        assert.equal(await page.locator(".tp-egg").count(), 1);
        await page.keyboard.press("Escape");
        await page.waitForSelector(".tp-egg", { state: "detached" });
        assert.equal(await page.locator(panel).count(), 1, "the panel stays open");
        assert.deepEqual(errors, []);
    },
    "numbers in track lists": async (browser) => {
        const { page, errors } = await openMock(browser);
        // Rendered by React with the class names of Spotify Desktop, where the title is
        // plain text and only the props of the add button name the track.
        await page.evaluate(() => {
            const h = React.createElement;
            const Add = () =>
                h("button", {
                    className: "main-trackList-rowAddToPlaylistButton",
                    "aria-checked": true,
                });
            const Row = ({ id }) =>
                h(
                    "div",
                    { className: "main-trackList-trackListRow" },
                    h("div", null, "Title"),
                    h(
                        "div",
                        { className: "main-trackList-rowSectionEnd", role: "gridcell" },
                        h("span", null, h(Add, { uri: `spotify:track:${id}` })),
                        h("span", null, "3:40")
                    )
                );
            const list = document.createElement("div");
            list.addEventListener("click", () => (window.rowClicks = (window.rowClicks || 0) + 1));
            document.body.prepend(list);
            const root = ReactDOM.createRoot(list);
            window.showRows = (...ids) =>
                root.render(ids.map((id, i) => h(Row, { key: id + i, id })));
            showRows("PAPERLANTERNS", "GLASSHARBOUR", "NOWHERE");
        });
        const numbers = () =>
            page.$$eval(".main-trackList-trackListRow", (rows) =>
                rows.map((r) => r.querySelector(".tp-row-count")?.textContent || "")
            );
        const expect = async (wanted) => {
            await page.waitForFunction(
                (text) =>
                    [...document.querySelectorAll(".main-trackList-trackListRow")]
                        .map((r) => r.querySelector(".tp-row-count")?.textContent || "")
                        .join() === text,
                wanted.join()
            );
            assert.deepEqual(await numbers(), wanted);
        };
        await expect(["6", "4", ""]);

        // Rows come and go while scrolling.
        await page.evaluate(() => showRows("PAPERLANTERNS", "GLASSHARBOUR", "PAPERLANTERNS"));
        await expect(["6", "4", "6"]);

        // The number opens the panel for its own track and leaves the row alone.
        await page.locator(".tp-row-count").nth(1).click();
        await page.waitForSelector('.tps-strip:has-text("Unrelated")');
        assert.equal(await page.evaluate(() => window.rowClicks || 0), 0);

        await page.click('.tps [aria-label="Settings"]');
        await page.click('.tp-setting:has-text("Numbers in track lists")');
        await expect(["", "", ""]);
        await page.click('.tp-setting:has-text("Numbers in track lists")');
        await page.click('.tp-setting:has-text("Liked Songs")');
        await expect(["5", "4", "5"]);
        assert.deepEqual(errors, []);
    },

    "numbers next to buttons of other extensions": async (browser) => {
        const { page, errors } = await openMock(browser);
        // Quick Queue and Sort Play copy the classes of the add button. Sort Play also moves
        // its button back whenever something comes between the two.
        await page.evaluate(() => {
            const h = React.createElement;
            const add = "main-trackList-rowAddToPlaylistButton";
            const list = document.createElement("div");
            document.body.prepend(list);
            ReactDOM.createRoot(list).render(
                h(
                    "div",
                    { className: "main-trackList-trackListRow" },
                    h("div", { className: "title", role: "gridcell" }, "Title"),
                    h(
                        "div",
                        {
                            className: "main-trackList-rowSectionEnd",
                            role: "gridcell",
                            style: { display: "flex", justifyContent: "flex-end", width: 120 },
                        },
                        h(() => h("button", { className: add, "aria-checked": true }, "+"), {
                            uri: "spotify:track:PAPERLANTERNS",
                        }),
                        h("span", null, "3:40")
                    )
                )
            );
            window.moves = 0;
            window.addForeign = (name, where) => {
                const wrapper = document.createElement("div");
                wrapper.className = name;
                wrapper.style.display = "contents";
                wrapper.innerHTML = `<button class="${add}" aria-checked="false">x</button>`;
                const cell = document.querySelector(where);
                const target = cell.querySelector(`:scope > .${add}`);
                const put = () => {
                    if (!wrapper.isConnected || wrapper.nextElementSibling === target) return;
                    window.moves++;
                    cell.insertBefore(wrapper, target);
                };
                cell.insertBefore(wrapper, target);
                if (target) new MutationObserver(put).observe(cell, { childList: true });
            };
        });
        const end = ".main-trackList-rowSectionEnd";
        const plain = `${end} > .tp-row-count:first-child:not(.tp-row-count-between)`;
        const between = `${end} > button + .tp-row-count-between`;
        await page.waitForSelector(plain);

        // Quick Queue on the left is in the title cell, and must not attract the number.
        await page.evaluate(() => addForeign("queueControl-wrapper", ".title"));
        await page.waitForTimeout(100);
        assert.equal(await page.locator(plain).count(), 1);

        await page.evaluate((where) => addForeign("likeControl-wrapper", where), end);
        await page.waitForSelector(between);
        await page.waitForTimeout(200);
        assert.equal(await page.textContent(".tp-row-count"), "6");
        assert.equal(await page.locator(".tp-row-count").count(), 1);
        // The number may be in the way once, but the two must not keep moving each other.
        assert.ok((await page.evaluate(() => window.moves)) <= 1);
        const [other, number, add] = await page.evaluate((where) => {
            const own = `${where} > .main-trackList-rowAddToPlaylistButton`;
            document.querySelector(own).style.cssText = "width: 16px; padding: 0; border: 0; margin-inline-end: 12px; flex-shrink: 0";
            document.querySelector(".likeControl-wrapper > button").style.marginInlineEnd = "12px";
            return [".likeControl-wrapper > button", ".tp-row-count", own].map((selector) => {
                const { left, right } = document.querySelector(selector).getBoundingClientRect();
                return { left, right };
            });
        }, end);
        const measured = JSON.stringify([other, number, add]);
        assert.ok(other.right + 5 <= number.left && number.right + 5 <= add.left, measured);

        await page.click(".tp-row-count");
        await page.waitForSelector(".tps-strip");

        // Without the other button there is room again.
        await page.evaluate(() => document.querySelector(".likeControl-wrapper").remove());
        await page.waitForSelector(plain);
        assert.deepEqual(errors, []);
    },

    "lock on the playlist page": async (browser) => {
        const uri = "spotify:playlist:Gymrotation";
        const prefs = { protectedPlaylists: { [uri]: { name: "Gym rotation" } } };
        const { page, errors } = await openMock(browser, {
            storage: { spicetify_track_purger_prefs_v1: JSON.stringify(prefs) },
        });
        await page.evaluate(() => {
            const span = document.createElement("span");
            span.className = "main-entityHeader-pretitle";
            document.body.prepend(span);
            window.visit = (pathname) => {
                Spicetify.Platform.History.location = { pathname };
                span.textContent = "Public Playlist";
            };
            visit("/playlist/Gymrotation");
        });
        const mark = ".main-entityHeader-pretitle .tp-lock-mark";
        await page.waitForSelector(mark);
        assert.equal(await page.locator(mark).count(), 1);
        await page.evaluate(() => visit("/playlist/Unrelated"));
        await page.waitForTimeout(150);
        assert.equal(await page.locator(mark).count(), 0);
        await page.evaluate(() => visit("/playlist/Gymrotation"));
        await page.click(mark);
        await page.waitForSelector(".tp-lists");
        await page.click('.tps [aria-label="Settings"]');
        await page.click('.tp-setting:has-text("Lock on playlist pages")');
        assert.equal(await page.locator(mark).count(), 0);
        await page.click('.tp-setting:has-text("Lock on playlist pages")');
        assert.equal(await page.locator(mark).count(), 1);
        assert.deepEqual(errors, []);
    },

    "a second copy stays out of the way": async (browser) => {
        const uri = "spotify:playlist:Gymrotation";
        const { page, errors } = await openMock(browser);
        await page.addScriptTag({ path: `${__dirname}/../who-added-this.js` });
        await page.waitForTimeout(300);
        await page.evaluate(() => {
            const span = document.createElement("span");
            span.className = "main-entityHeader-pretitle";
            span.textContent = "Private Playlist";
            Spicetify.Platform.History.location = { pathname: "/playlist/Gymrotation" };
            document.body.prepend(span);
        });
        await page.click(badge);
        await page.click('.tps-strip:has-text("Gym rotation") button');
        await page.waitForFunction(
            (key) => (localStorage.spicetify_track_purger_prefs_v1 || "").includes(key),
            uri
        );
        await page.waitForTimeout(200);
        // Two running copies kept adding and removing the lock on every frame.
        const frames = await page.evaluate(async () => {
            let seen = 0;
            for (let i = 0; i < 20; i++) {
                await new Promise((done) => requestAnimationFrame(done));
                if (document.querySelector(".main-entityHeader-pretitle .tp-lock-mark")) seen++;
            }
            return seen;
        });
        assert.equal(frames, 20);
        assert.deepEqual(errors, []);
    },

    "first start fits without scrolling": async (browser) => {
        const sizes = async (storage, viewport) => {
            const { page, errors } = await openMock(browser, { guide: true, storage, viewport });
            await page.addStyleTag({ content: "html { scrollbar-color: red transparent; }" });
            const size = () => page.locator(panel).boundingBox();
            await page.waitForSelector(".tp-guide");
            await page.waitForTimeout(700);
            const hidden = await page.$eval(
                ".tp-guide-body",
                (el) => el.scrollHeight - el.clientHeight
            );
            const color = await page.$eval(panel, (el) => getComputedStyle(el).scrollbarColor);
            assert.equal(color, "auto");
            const box = await size();
            assert.ok(box.y >= 9 && box.y + box.height <= viewport.height - 9);
            await page.click(".tp-guide-end .tp-btn");
            await page.waitForSelector(".tp-guide", { state: "detached" });
            await page.waitForTimeout(100);
            assert.deepEqual(errors, []);
            return { hidden, after: await size() };
        };
        const big = { width: 1200, height: 900 };
        const skin = (id, language) => ({
            spicetify_track_purger_skin_v3: id,
            spicetify_track_purger_prefs_v1: JSON.stringify({ language }),
        });
        const [slice, list, long, small] = await Promise.all([
            sizes({}, big),
            sizes(classic, big),
            sizes(skin("piano", "ru"), big),
            sizes({}, { width: 800, height: 420 }),
        ]);
        for (const { hidden } of [slice, list, long]) assert.ok(hidden <= 0, `${hidden}px hidden`);
        assert.ok(small.hidden > 0, "a low window still scrolls");
        // Afterwards the panel has its usual size again.
        assert.deepEqual([slice.after.width, slice.after.height], [420, 590]);
        assert.deepEqual([list.after.width, list.after.height], [384, 372]);
    },

    "keys sink when pressed": async (browser) => {
        const { page, errors } = await openMock(browser, { guide: true });
        const press = async (selector) => {
            const top = async () => (await page.locator(selector).boundingBox()).y;
            await page.waitForSelector(selector);
            await page.waitForTimeout(600);
            const before = await top();
            const box = await page.locator(selector).boundingBox();
            // The very top edge, which moves away from under the pointer.
            await page.mouse.move(box.x + box.width / 2, box.y + 1.5);
            await page.mouse.down();
            await page.waitForTimeout(250);
            assert.ok(Math.abs((await top()) - before - 4) < 0.6, `${selector} goes down`);
            await page.mouse.up();
        };
        await press(".tp-guide-end .tp-btn");
        await page.waitForSelector(".tp-guide", { state: "detached" });
        await press(".tps-knob");
        assert.deepEqual(errors, []);
    },

    "slide label runs past the knob": async (browser) => {
        const { page, errors } = await openMock(browser);
        // The copy on the fill sits one knob width behind the label in the groove.
        const shift = () =>
            page.evaluate(() => {
                const [groove, fill] = [...document.querySelectorAll(".tps-slide-label b")].map(
                    (el) => el.getBoundingClientRect().left
                );
                const knob = document.querySelector(".tps-knob").offsetWidth;
                return Math.round((groove - fill) / knob);
            });
        await page.click(badge);
        await page.waitForSelector(".tps-knob");
        assert.equal(await shift(), 1, "remove");
        await page.focus(".tps-knob");
        await page.keyboard.press("Enter");
        await page.waitForSelector(".tps-note");
        assert.equal(await shift(), -1, "undo");
        assert.deepEqual(errors, []);
    },

    "language list by keyboard": async (browser) => {
        const { page, errors } = await openMock(browser);
        await page.click(badge);
        await page.click('.tps [aria-label="Settings"]');
        await page.click(".tp-select-button");
        // Same as Spotify, then English and Türkçe side by side.
        await page.keyboard.press("ArrowDown");
        await page.keyboard.press("ArrowRight");
        assert.equal(await page.evaluate(() => document.activeElement.textContent), "Türkçe");
        // Escape only closes the list.
        await page.keyboard.press("Escape");
        assert.equal(await page.locator(".tp-select-list").count(), 0);
        assert.equal(await page.locator(".tp-panel").count(), 1);
        await page.click(".tp-select-button");
        await page.click(".tp-title");
        assert.equal(await page.locator(".tp-select-list").count(), 0);
        assert.deepEqual(errors, []);
    },

    "several tracks at once": async (browser) => {
        const { page, errors } = await openMock(browser);
        const uris = await page.evaluate(() => [
            mock.current.uri,
            mock.playlists.Unrelated.items[0].uri,
        ]);
        assert.equal(await page.evaluate((u) => mock.menus.context.shouldAdd(u), uris), true);
        assert.equal(
            await page.evaluate(() => mock.menus.context.shouldAdd(["spotify:album:x"])),
            false
        );
        await page.evaluate((u) => mock.menus.context.onClick(u), uris);
        await page.waitForSelector(".tps-knob");
        assert.equal(await page.textContent(".tps-title"), "Paper Lanterns +1");
        assert.equal(await page.locator(".tps-strip").count(), 7);
        await page.focus(".tps-knob");
        await page.keyboard.press("Enter");
        await page.waitForSelector(".tps-note", { timeout: 15000 });
        const left = () =>
            page.evaluate(() => Object.values(mock.playlists).map((pl) => pl.items.length));
        assert.deepEqual(await left(), [0, 0, 0, 0, 0, 0]);
        await page.focus(".tps-knob");
        await page.keyboard.press("Enter");
        await page.waitForSelector(".tps-close", { timeout: 15000 });
        assert.deepEqual(await left(), [2, 3, 1, 2, 1, 1]);
        assert.deepEqual(errors, []);
    },

    duplicates: async (browser) => {
        const run = async (storage, button) => {
            const { page, errors } = await openMock(browser, { storage });
            const items = () =>
                page.evaluate(() => mock.playlists["Road trip 2026"].items.map((it) => it.uri));
            const before = await items();
            await page.click(badge);
            await page.click('.tp-panel [aria-label="Cleanup"]');
            await page.waitForSelector(".tp-copies .tps-strip");
            assert.equal(await page.locator(".tp-copies .tps-strip").count(), 1);
            // Nothing is ticked, so nothing can go.
            await page.click(".tp-copies-tick");
            assert.equal(await page.isDisabled(button), true);
            await page.click(".tp-copies-tick");
            await page.focus(button);
            await page.keyboard.press("Enter");
            if (button === ".tp-btn-danger") await page.click(".tp-sure-yes");
            await page.waitForSelector(".tp-cleared");
            await page.waitForFunction(
                () => document.querySelector(".tp-cleared-count").textContent === "1"
            );
            assert.deepEqual(await items(), before.slice(0, 2));
            assert.equal(await page.locator(".tp-copies .tps-strip").count(), 0);
            await page.click(".tp-cleared .tp-btn-primary");
            await page.waitForFunction(
                () => !document.querySelector(".tp-cleared, .tp-copies-done")
            );
            assert.equal(await page.locator(".tp-copies .tps-strip").count(), 1);
            assert.deepEqual(await items(), before);
            assert.deepEqual(errors, []);
        };
        await Promise.all([run({}, ".tps-knob"), run(classic, ".tp-btn-danger")]);
    },

    "duplicates in the bin": async (browser) => {
        const { page, errors } = await openMock(browser, {
            setup: () => {
                for (const name of ["Late night drive", "Gym rotation"]) {
                    const { items } = mock.playlists[name];
                    const [item] = items.slice(-1);
                    for (let i = 0; i < 60; i++) items.push({ ...item, uid: `${name}${i}` });
                }
            },
        });
        const sizes = () =>
            page.evaluate(() => Object.values(mock.playlists).map((pl) => pl.items.length));
        const before = await sizes();
        // Counts every piece that flies.
        await page.evaluate(() => {
            window.pieces = 0;
            new MutationObserver((list) => {
                for (const { addedNodes } of list)
                    for (const el of addedNodes) if (el.className === "tps-fly") window.pieces++;
            }).observe(document.body, { childList: true, subtree: true });
        });
        await page.click(badge);
        await page.click('.tps [aria-label="Cleanup"]');
        await page.waitForSelector(".tp-copies .tps-strip");
        await page.focus(".tps-knob");
        await page.keyboard.press("Enter");
        await page.waitForSelector(".tp-cleared", { timeout: 12000 });
        assert.equal(await page.evaluate(() => window.pieces), 121);
        assert.equal(await page.locator(".tps-toss").count(), 0);
        await page.evaluate(() => (window.pieces = 0));
        await page.click(".tp-cleared .tp-btn-primary");
        await page.waitForSelector('.tp-bar-hint:has-text("If Spotify closes")');
        await page.waitForSelector(".tp-copies-done", { state: "detached", timeout: 12000 });
        assert.equal(await page.evaluate(() => window.pieces), 121);
        assert.deepEqual(await sizes(), before);
        assert.equal(await page.locator(".tp-copies .tps-strip").count(), 3);
        assert.deepEqual(errors, []);
    },

    "duplicates of one playlist": async (browser) => {
        const { page, errors } = await openMock(browser, {
            setup: () => {
                const { items } = mock.playlists["Late night drive"];
                items.push({ ...items[1], uid: "a2" }, { ...items[1], uid: "a3" });
            },
        });
        const sizes = () =>
            page.evaluate(() =>
                ["Late night drive", "Road trip 2026"].map((n) => mock.playlists[n].items.length)
            );
        await page.click(badge);
        await page.click('.tps [aria-label="Cleanup"]');
        await page.waitForSelector(".tp-copies .tps-strip");
        assert.equal(await page.textContent(".tps-slide-count"), "3");
        await page.click('.tps-strip:has-text("Late night drive")');
        assert.equal(await page.textContent(".tps .tp-title"), "Late night drive");
        assert.equal(await page.textContent(".tps-slide-count"), "2");
        const fates = page.locator(".tp-fate");
        assert.deepEqual(await fates.allTextContents(), ["Stays#2", "Goes#3, #4"]);
        // Unticked, every copy stays.
        await page.click(".tp-copies .tps-strip");
        assert.deepEqual(await fates.allTextContents(), ["Stays#2", "Stays#3, #4"]);
        await page.keyboard.press("Space");
        await page.focus(".tps-knob");
        await page.keyboard.press("Enter");
        await page.waitForSelector(".tp-cleared");
        assert.deepEqual(await sizes(), [2, 3], "the other playlist keeps its copies");
        await page.click(".tp-back");
        assert.equal(await page.locator(".tp-copies .tps-strip").count(), 1);

        // Locked, it moves to the bottom and nothing can be removed from it.
        await page.click('[aria-label="Playlists"]');
        await page.click('.tp-pl:has-text("Road trip 2026") .tp-pl-name');
        await page.click('.tp-pl:has-text("Road trip 2026") .tp-pl-info button');
        assert.deepEqual(await fates.allTextContents(), ["Stays#1", "Stays#3"]);
        assert.ok(await page.isDisabled(".tps-knob"));
        await page.click(".tp-back");
        assert.equal(await page.locator(".tp-copies-closed").count(), 1);
        await page.click(".tp-copies .tps-strip");
        await page.click('.tp-header button:has-text("Unlock")');
        await page.waitForSelector(".tps-knob:not(:disabled)");

        // The right-click menu of a playlist leads to the same place.
        await page.keyboard.press("Escape");
        const road = "spotify:playlist:Roadtrip2026";
        assert.equal(await page.evaluate((u) => mock.menus.copies.shouldAdd([u]), road), true);
        await page.evaluate((u) => mock.menus.copies.onClick([u]), road);
        await page.waitForSelector(".tp-fate");
        assert.equal(await page.textContent(".tps .tp-title"), "Road trip 2026");
        assert.deepEqual(errors, []);
    },

    "shortcut guide": async (browser) => {
        const { page, errors, context } = await openMock(browser, { guide: true });
        await page.waitForSelector(".tp-guide");
        assert.equal(await page.textContent(".tp-guide .tp-keys"), "T");
        await page.keyboard.press("Enter");
        await page.waitForSelector(".tps-strip");
        assert.equal(await page.locator(".tp-guide").count(), 0);

        // The keys work on the row under the pointer.
        await page.hover('.tps-strip:has-text("Gym rotation")');
        await page.keyboard.press("p");
        assert.equal(
            await page.locator('.tps-strip:has-text("Gym rotation") .tp-lock-on').count(),
            1
        );

        // Only the first start shows it, the settings always can.
        const next = await openMock(browser, { context, guide: true });
        await next.page.waitForTimeout(1900);
        assert.equal(await next.page.locator(".tp-panel").count(), 0);
        await next.page.click(badge);
        await next.page.click('.tps [aria-label="Settings"]');
        await next.page.click('.tp-setting:has-text("All shortcuts")');
        await next.page.click(".tp-guide .tp-btn");
        assert.equal(await next.page.textContent(".tps .tp-title"), "Settings");
        assert.deepEqual([...errors, ...next.errors], []);
    },

    "shortcut and skip": async (browser) => {
        const { page, errors, context } = await openMock(browser);
        const open = () => page.locator(".tp-panel").count();
        await page.keyboard.press("t");
        await page.waitForSelector(".tps-knob");
        await page.keyboard.press("t");
        assert.equal(await open(), 0);
        // Typing is left alone.
        await page.evaluate(() => document.body.append(document.createElement("input")));
        await page.focus("input");
        await page.keyboard.press("t");
        await page.waitForTimeout(200);
        assert.equal(await open(), 0);
        await page.evaluate(() => document.querySelector("input").remove());

        await page.click(badge);
        await page.click('.tps [aria-label="Settings"]');
        await page.click('.tp-setting:has-text("Keyboard shortcut")');
        await page.keyboard.press("Control+Shift+K");
        assert.equal(await page.textContent(".tp-keys"), "CtrlShiftK");
        await page.click('.tp-setting:has-text("Skip after removing")');

        const next = await openMock(browser, { context });
        await next.page.keyboard.press("t");
        await next.page.waitForTimeout(200);
        assert.equal(await next.page.locator(".tp-panel").count(), 0);
        await next.page.keyboard.press("Control+Shift+K");
        await next.page.focus(".tps-knob");
        await next.page.keyboard.press("Enter");
        await next.page.waitForSelector(".tps-note");
        assert.equal(await next.page.evaluate(() => mock.skips), 1);
        assert.deepEqual([...errors, ...next.errors], []);
    },

    language: async (browser) => {
        const { page, errors, context } = await openMock(browser);
        const menu = (on) => on.evaluate(() => mock.menus.context.name);
        const names = { tr: "Türkçe", "": "Spotify ile aynı" };
        const pick = async (on, id) => {
            await on.click(".tp-select-button");
            await on.click(`.tp-select-list [role="option"]:has-text("${names[id]}")`);
        };
        const before = await menu(page);
        await page.click(badge);
        await page.click('.tps [aria-label="Settings"]');
        await pick(page, "tr");
        assert.equal(await page.textContent(".tps .tp-title"), "Ayarlar");
        assert.notEqual(await menu(page), before);

        // The next start remembers it; "Same as Spotify" goes back.
        const next = await openMock(browser, { context });
        assert.notEqual(await menu(next.page), before);
        await next.page.click(badge);
        await next.page.click('.tps [aria-label="Ayarlar"]');
        await pick(next.page, "");
        assert.equal(await next.page.textContent(".tps .tp-title"), "Settings");
        assert.equal(await menu(next.page), before);
        assert.deepEqual([...errors, ...next.errors], []);
    },

    "accent color": async (browser) => {
        const { page, errors, context } = await openMock(browser);
        const background = (selector) =>
            page.$eval(selector, (el) => getComputedStyle(el).backgroundColor);
        await page.waitForFunction(() =>
            document.querySelector("#tp-nowplaying-btn.tp-np-has-count")
        );
        await page.waitForTimeout(300);
        assert.equal(await background(badge), "rgb(30, 215, 96)");
        await page.click(badge);
        await page.waitForSelector(".tp-panel");
        assert.equal(await background(".tp-panel"), "rgb(18, 18, 18)");
        await page.click('.tps [aria-label="Settings"]');
        await page.click('.tp-accent[aria-label="Blue"]');
        assert.equal(await background(".tp-panel"), "rgb(26, 87, 161)");
        assert.equal(await page.getAttribute('[aria-label="Blue"]', "aria-checked"), "true");

        // Spotify's colors bring their own text and highlight colors.
        await page.click('.tp-accent[aria-label="Spotify Original (Sunken)"]');
        assert.equal(await background(".tp-panel"), "rgb(24, 24, 24)");
        await page.click('.tp-accent[aria-label="Red"]');
        assert.equal(await background(".tp-panel"), "rgb(165, 44, 29)");
        await page.click('.tp-accent[aria-label="Spotify Original"]');
        assert.equal(await background(".tp-panel"), "rgb(18, 18, 18)");
        await page.waitForTimeout(300);
        assert.equal(await background(".tp-switch-on"), "rgb(30, 215, 96)");
        await page.click('.tp-accent[aria-label="Blue"]');

        // The next start remembers it, for the badge as well.
        const next = await openMock(browser, { context });
        await next.page.waitForSelector(`${badge}.tp-np-has-count`);
        await next.page.waitForTimeout(300);
        const color = await next.page.$eval(badge, (el) => getComputedStyle(el).backgroundColor);
        assert.equal(color, "rgb(32, 113, 210)");
        assert.deepEqual([...errors, ...next.errors], []);
    },

    "badge lines up": async (browser) => {
        const { page, errors } = await openMock(browser);
        const offset = () =>
            page.evaluate(() => {
                const a = document
                    .querySelector('[data-testid="add-button"] svg')
                    .getBoundingClientRect();
                const b = document.querySelector("#tp-nowplaying-btn").getBoundingClientRect();
                return [a.top + a.height / 2 - b.top - b.height / 2, b.left - a.right - 12];
            });
        const lined = async () => (await offset()).every((v) => Math.abs(v) <= 0.75);
        assert.ok(await lined(), String(await offset()));
        // Spotify can wrap the add button so that nothing centers its neighbour.
        await page.evaluate(() => {
            const add = document.querySelector('[data-testid="add-button"]');
            const wrap = document.createElement("div");
            wrap.style.cssText = "display:flex;align-items:flex-start;height:44px;gap:20px";
            add.replaceWith(wrap);
            add.style.marginTop = "17px";
            wrap.append(add);
        });
        await page.waitForTimeout(200);
        assert.ok(await lined(), String(await offset()));
        assert.deepEqual(errors, []);
    },

    "badge matches panel": async (browser) => {
        // Spotify answers "not liked" at first and sends no event afterwards.
        const { page, errors } = await openMock(browser, { setup: () => (mock.liked = false) });
        await page.waitForFunction((s) => document.querySelector(s).textContent === "5", badge);
        await page.evaluate(() => (mock.liked = true));
        await page.click(badge);
        await page.waitForSelector(".tps-strip");
        assert.equal(await page.textContent(".tps-count"), "6");
        assert.equal((await page.textContent(badge)).trim(), "6");
        assert.deepEqual(errors, []);
    },

    "who added it, shared playlists": async (browser) => {
        for (const skin of ["slice", "piano"]) {
            const setup = () => {
                const { playlists } = mock;
                const year = (n) => ({ addedAt: `${n}-03-03T12:00:00Z` });
                Object.assign(playlists["Gym rotation"].items[0], year(2024), {
                    addedBy: { uri: "spotify:user:demo" },
                });
                Object.assign(playlists["Rainy Sunday"].items[1], year(2023), {
                    addedBy: { uri: "spotify:user:ada" },
                });
                playlists["Late night drive"].collaborative = true;
                Spicetify.CosmosAsync.get = async (url) =>
                    url.endsWith("/ada") ? { name: "Ada <b>" } : { code: 429 };
            };
            const storage = { spicetify_track_purger_skin_v3: skin };
            const { page, errors } = await openMock(browser, { storage, setup });
            await page.click(badge);
            await page.waitForFunction((s) => {
                const text = document.querySelector(s)?.innerText;
                return /Ada <b>\s*Mar 3, 2023/.test(text);
            }, panel);
            // Nothing is said about what you added yourself.
            assert.equal(await page.locator(".tp-adder").count(), 1);
            assert.ok(!(await page.innerText(panel)).includes("2024"));
            // Someone else added to one of them, the other one is collaborative.
            assert.equal(await page.locator(".tps-shared").count(), 2);
            assert.match(await page.textContent(".tp-shared-note"), /removed for everyone/);
            for (const name of ["Rainy Sunday", "Late night drive"]) {
                await page.click(`[role="checkbox"]:has-text("${name}")`);
            }
            assert.equal(await page.locator(".tp-shared-note").count(), 0);

            // With the setting they start unticked.
            await page.click('[aria-label="Settings"]');
            await page.click('[role="switch"]:has-text("Start shared") .tp-switch');
            await page.keyboard.press("Escape");
            await page.waitForSelector(panel, { state: "detached" });
            await page.click(badge);
            await page.waitForSelector(".tp-move");
            assert.equal(await page.locator('[role="checkbox"][aria-checked="false"]').count(), 2);
            assert.deepEqual(errors, []);
        }
    },

    "move to a playlist": async (browser) => {
        for (const skin of ["slice", "piano"]) {
            const storage = { spicetify_track_purger_skin_v3: skin };
            const { page, errors } = await openMock(browser, { storage });
            await page.waitForFunction((s) => document.querySelector(s).textContent === "6", badge);
            const before = await order(page);
            await page.click(badge);
            await page.click(".tp-move");
            // Escape closes the picker, not the panel.
            await page.keyboard.press("Escape");
            await page.click(".tp-move");
            await page.fill(".tp-search-input", "unrel");
            assert.equal(await page.locator(".tp-pick").count(), 1);
            await page.click(".tp-pick");
            assert.match(await page.textContent(".tp-move"), /Moves to Unrelated/);
            if (skin === "slice") {
                assert.match(await page.textContent(".tps-dock"), /Slide to move/);
                await page.focus(".tps-knob");
                await page.keyboard.press("End");
                await page.keyboard.press("Enter").catch(() => {});
            } else {
                await page.click(".tp-btn-danger");
                assert.match(await page.textContent(".tp-sure"), /Move it to Unrelated/);
                await page.click(".tp-sure-yes");
            }
            await page.waitForFunction(() => /moved to Unrelated/.test(document.querySelector(".tp-panel").innerText), null, { timeout: 15000 });
            const now = await count(page);
            assert.equal(now.Unrelated, 1);
            assert.equal(Object.values(now).reduce((a, b) => a + b), 1);
            await page.click('[aria-label="History"]');
            assert.match(await page.textContent(".tp-history-card"), /Moved to Unrelated/);
            await page.click(".tp-history-card .tp-btn-primary");
            await page.waitForSelector(".tp-history-restored");
            assert.deepEqual(await order(page), before);
            assert.deepEqual(errors, []);
        }
    },

    cleanup: async (browser) => {
        const setup = () => {
            const base = mock.playlists.Unrelated.items[0];
            const song = (id, name, more = {}) => ({
                ...base,
                uri: `spotify:track:${id}`,
                uid: `u${id}`,
                name,
                duration: { milliseconds: 200000 },
                addedAt: new Date().toISOString(),
                ...more,
            });
            mock.playlists.Mix = {
                art: "late",
                items: [
                    song("a1", "Tidal"),
                    song("a2", "Tidal - 2011 Remaster", { duration: { milliseconds: 201500 } }),
                    song("a3", "Tidal (Live)"),
                    song("b", "Gone", { isPlayable: false }),
                    song("c", "Old One", { addedAt: "2015-01-01T00:00:00Z" }),
                    song("d", "Old Two", {
                        addedAt: "2016-06-01T00:00:00Z",
                        addedBy: { uri: "spotify:user:ada", displayName: "Ada" },
                    }),
                ],
            };
            const by = (id) => ({ addedBy: { uri: `spotify:user:${id}` } });
            mock.playlists.Solo = { art: "late", items: [song("e", "Mine Alone", by("demo"))] };
            mock.playlists.Theirs = {
                art: "late",
                joined: true,
                items: [song("f", "Not Yours", by("ada"))],
            };
        };
        for (const skin of ["slice", "piano"]) {
            const storage = { spicetify_track_purger_skin_v3: skin };
            const { page, errors, context } = await openMock(browser, { storage, setup });
            const mix = () => page.evaluate(() => mock.playlists.Mix.items.map((it) => it.uid).join(" "));
            const pill = (kind) => `.tp-kind[data-kind="${kind}"]`;
            const run = async () => {
                if (skin === "slice") {
                    await page.focus(".tps-knob");
                    await page.keyboard.press("End");
                    await page.keyboard.press("Enter").catch(() => {});
                } else {
                    await page.click(".tp-btn-danger");
                    await page.click(".tp-sure-yes");
                }
                await page.waitForSelector(".tp-copies-done");
            };
            await page.click(badge);
            // The song's own page is only about the song.
            await page.waitForSelector('[role="checkbox"]');
            assert.equal(await page.locator(".tp-kind").count(), 0);
            await page.click('.tp-panel [aria-label="Cleanup"]');
            // With how much there is of each.
            await page.waitForSelector(pill("versions"));
            assert.deepEqual(
                await page.locator(".tp-kind b").allTextContents(),
                ["1", "1", "1", "2", "1"]
            );
            await page.click(pill("versions"));
            await page.waitForSelector(".tp-song");
            assert.match(await page.textContent(".tp-song-mark"), /Same song, 2 versions/);
            assert.equal(await page.locator(".tp-song .tps-strip").count(), 2);
            assert.equal(await page.locator('.tp-song [aria-checked="true"]').count(), 0);
            await page.click('.tp-song .tps-strip:has-text("Remaster")');
            await run();
            assert.equal(await mix(), "ua1 ua3 ub uc ud");
            await page.click(".tp-copies-done .tp-btn-primary");
            await page.waitForSelector(".tp-song");
            assert.equal(await page.evaluate(() => mock.playlists.Mix.items[1].uri), "spotify:track:a2");

            await page.click(pill("unplayable"));
            await page.waitForSelector('.tps-strip:has-text("Gone")');
            assert.equal(await page.locator(".tp-tidy .tps-strip").count(), 1);

            // Keep one, take that back, then keep it for good.
            const rows = (n) =>
                page.waitForFunction(
                    (all) => document.querySelectorAll(".tp-tidy .tps-strip").length === all,
                    n
                );
            await page.click(pill("forgotten"));
            const keepOld = '.tps-strip:has-text("Old One") .tp-item-action';
            await page.click(keepOld);
            await rows(1);
            await page.click(".tp-copies-done .tp-btn-primary");
            await rows(2);
            await page.click(keepOld);
            await page.click(".tp-kept-toggle");
            await page.waitForSelector('.tps-strip:has-text("Old One"):has-text("Ask again")');
            await page.click(".tp-kept-toggle");
            await rows(1);

            // Other periods: one calendar year, and a number of years of one's own.
            const period = ".tp-period > button";
            await page.click(period);
            await page.click('.tp-chips button:text-is("2015")');
            assert.match(await page.textContent(period), /Added in 2015/);
            await rows(0);
            await page.click(period);
            await page.fill(".tp-stepper input", "7");
            await page.keyboard.press("Enter");
            assert.match(await page.textContent(period), /Over 7 years ago/);
            await rows(1);
            await page.click(period);
            await page.keyboard.press("Escape");
            assert.equal(await page.locator(".tp-menu-panel").count(), 0);
            await page.click('.tps-strip:has-text("Old Two")');
            await run();
            assert.ok(!(await mix()).includes("ud"));
            await page.click(".tp-copies-done .tp-btn-primary");
            await rows(1);

            // What someone else added, all of it with one click.
            await page.click(pill("others"));
            await page.waitForSelector('.tps-strip:has-text("Old Two") .tp-adder');
            await page.click(".tp-master");
            assert.equal(await page.locator('.tps-strip[aria-checked="true"]').count(), 1);

            // What you added yourself, with the same menu.
            const by = ".tp-by > button";
            await page.click(by);
            await page.click('.tp-menu-row:has-text("Added by me")');
            await page.waitForSelector('.tps-strip:has-text("Mine Alone")');
            assert.equal(await page.locator(".tp-tidy .tps-strip").count(), 1);

            // The playlists of others only come after a warning.
            await page.click(by);
            await page.click('.tp-scope button:text-is("Someone else\'s")');
            await page.click('.tp-joined-ask button:text-is("Cancel")');
            await page.click('.tp-scope button:text-is("Someone else\'s")');
            assert.match(await page.textContent(".tp-joined-ask"), /gone for everyone/);
            await page.click('.tp-joined-ask button:text-is("Show them")');
            await rows(0);
            await page.click(by);
            await page.click('.tp-menu-row:has-text("Added by others")');
            await page.waitForSelector('.tps-strip:has-text("Not Yours")');
            assert.equal(await page.locator(".tp-tidy .tps-strip").count(), 1);

            await page.click(pill("compare"));
            for (const name of ["Late night", "Rainy"]) {
                await page.locator(".tp-side").nth(name === "Rainy" ? 1 : 0).click();
                await page.click(`.tp-pick:has-text("${name}")`);
            }
            await rows(2);
            assert.match(await page.textContent(".tp-side-goes"), /Rainy/);

            // The kept track is in the Playlists tab too, and can be put back there.
            await page.click('.tp-panel [aria-label="Playlists"]');
            await page.click('.tp-title-tab:text-is("Kept")');
            await page.fill(".tp-search-input", "old");
            await page.click('.tps-strip:has-text("Old One") .tp-item-action');
            await rows(0);

            // The history says which cleanup it was, and with which filter.
            await page.click('.tp-panel [aria-label="History"]');
            const cards = await page.locator(".tp-history-card").allInnerTexts();
            assert.ok(cards.some((text) => /Forgotten • .*Over 7 years ago/s.test(text)), cards[0]);
            assert.ok(cards.some((text) => text.includes("Versions • ")), cards.join());

            // Switched off: gone from the pills.
            await page.click('[aria-label="Settings"]');
            await page.click('[role="switch"]:has-text("Find other versions") .tp-switch');
            await page.click('.tp-panel [aria-label="Cleanup"]');
            await page.waitForSelector(pill("forgotten"));
            assert.equal(await page.locator(pill("versions")).count(), 0);
            assert.deepEqual(errors, []);
            await context.close();
        }
    },

    "cleanup does not jump": async (browser) => {
        const sizes = { slice: [undefined, [340, 330]], piano: [undefined, [320, 348]] };
        for (const [skin, all] of Object.entries(sizes)) {
            for (const size of all) {
                const { page, errors } = await openMock(browser, {
                    storage: {
                        spicetify_track_purger_skin_v3: skin,
                        spicetify_track_purger_prefs_v1: JSON.stringify({ cleanShared: true }),
                    },
                    setup: () => (mock.playlists["Road trip 2026"].collaborative = true),
                });
                await page.click(badge);
                await page.waitForSelector(panel);
                if (size) {
                    await page.$eval(
                        panel,
                        (el, [width, height]) =>
                            Object.assign(el.style, { width: `${width}px`, height: `${height}px` }),
                        size
                    );
                }
                await page.waitForTimeout(400); // the panel has grown to its size
                const places = (parts) =>
                    page.evaluate((selectors) => {
                        const { top } = document.querySelector(".tp-panel").getBoundingClientRect();
                        return selectors.map((selector) => {
                            const box = document.querySelector(selector).getBoundingClientRect();
                            return [selector, Math.round(box.top - top), Math.round(box.height)];
                        });
                    }, parts);
                await page.click('.tp-panel [aria-label="Cleanup"]');
                const parts = [".tp-kinds", ".tp-kind", ".tp-tidy-bar", ".tp-scroll", ".tps-dock, .tp-footer"];
                let first = null;
                for (const kind of ["copies", "versions", "unplayable", "forgotten", "others", "compare"]) {
                    await page.click(`[data-kind="${kind}"]`);
                    const now = await places(parts); // the first frame, and once it has settled
                    first ??= now;
                    assert.deepEqual(now, first, `${skin} ${kind}`);
                    await page.waitForTimeout(150);
                    assert.deepEqual(await places(parts), first, `${skin} ${kind} later`);
                }
                // Neither does a tick with its note about a shared playlist.
                await page.click('[data-kind="copies"]');
                await page.click(".tp-master");
                assert.deepEqual(await places(parts), first, `${skin} ticked`);
                assert.deepEqual(errors, []);
            }
        }
    },

    "what is new": async (browser) => {
        const versions = (page) => page.locator(".tp-news h3").evaluateAll((all) =>
            all.map((el) => el.firstChild.textContent)
        );
        const all = ["1.3.0", "1.2.0", "1.1.0", "1.0.1", "1.0.0"];
        const update = { who_added_this_update_v1: "{}" };
        // null: from a time when the version was not written down.
        for (const [before, storage, seen] of [
            [null, {}, all.slice(0, 4)],
            [null, update, all.slice(0, 2)],
            ["1.2.0", {}, all.slice(0, 1)],
        ]) {
            const { page, errors, context } = await openMock(browser, { before, storage });
            await page.waitForSelector(".tp-news");
            assert.deepEqual(await versions(page), seen);
            const text = await page.textContent(".tp-news-head");
            assert.match(text, before ? /Updated from 1\.2\.0 to 1\.3\.0/ : /Version 1\.3\.0/);
            await page.click(".tp-news .tp-btn");
            await page.waitForSelector(panel, { state: "detached" });

            // Only once. After that it is in the settings, with every version.
            const next = await openMock(browser, { context, before: null });
            await next.page.waitForTimeout(1900);
            assert.equal(await next.page.locator(panel).count(), 0);
            await next.page.click(badge);
            await next.page.click('.tps [aria-label="Settings"]');
            await next.page.click('.tp-setting:has-text("What\'s new")');
            assert.deepEqual(await versions(next.page), all);
            await next.page.click(".tp-news .tp-btn");
            assert.equal(await next.page.textContent(".tps .tp-title"), "Settings");
            assert.deepEqual([...errors, ...next.errors], []);
            await context.close();
        }
        // A new user gets the shortcuts, not the news.
        const { page, errors } = await openMock(browser, { guide: true });
        await page.waitForSelector(".tp-guide");
        assert.equal(await page.locator(".tp-news").count(), 0);
        assert.deepEqual(errors, []);
    },

    "playlists others use": async (browser) => {
        const setup = () => {
            const twice = (name, uid) => {
                const { items } = mock.playlists[name];
                items.push({ ...items[0], uid });
            };
            twice("Gym rotation", "c2");
            twice("Kitchen dance floor", "e2");
            mock.playlists["Gym rotation"].collaborative = true;
            mock.playlists["Kitchen dance floor"].joined = true;
        };
        const names = ["Road trip 2026", "Gym rotation", "Kitchen dance floor"];
        for (const [storage, button] of [[{}, ".tps-knob"], [classic, ".tp-btn-danger"]]) {
            const { page, errors } = await openMock(browser, { storage, setup });
            const sizes = () =>
                page.evaluate((all) => all.map((n) => mock.playlists[n].items.length), names);
            await page.click(badge);
            await page.click('.tp-panel [aria-label="Cleanup"]');
            await page.waitForSelector(".tp-crowd");
            // Last, grey, and without a tick.
            assert.deepEqual(
                await page.locator(".tps-strip .tps-line > span:first-child").allTextContents(),
                names
            );
            assert.equal(await page.locator(".tp-held").count(), 2);
            assert.equal(await page.locator(".tp-copies-tick").count(), 1);
            assert.equal(await page.locator('.tp-crowd[aria-checked="false"]').count(), 2);
            // Opened, there is nothing to tick either.
            await page.click('.tp-held:has-text("Gym")', { position: { x: 200, y: 40 } });
            await page.waitForSelector(".tp-copies-one .tp-crowd");
            assert.equal(await page.isDisabled(button), true);
            await page.click(".tp-back");

            await page.click('.tp-crowd:has-text("my shared")');
            await page.waitForFunction(() => document.querySelectorAll(".tp-held").length === 1);
            await page.focus(button);
            await page.keyboard.press("Enter");
            if (button === ".tp-btn-danger") await page.click(".tp-sure-yes");
            await page.waitForSelector(".tp-cleared");
            assert.deepEqual(await sizes(), [2, 1, 2]);

            // Compare shows what they share, but nothing can go.
            await page.locator(".tp-kind").nth(5).click();
            for (const [side, name] of [[0, "Road"], [1, "Kitchen"]]) {
                await page.locator(".tp-side").nth(side).click();
                await page.fill(".tp-search-input", name);
                await page.click(".tp-pick");
            }
            await page.waitForSelector(".tp-tidy .tp-held");
            await page.locator(".tp-held").first().click({ position: { x: 200, y: 20 }, force: true });
            assert.equal(await page.isDisabled(button), true);
            await page.click(".tp-crowd");
            await page.waitForFunction(() => !document.querySelector(".tp-held"));
            const row = page.locator('.tp-tidy [role="checkbox"].tps-strip').first();
            await row.click({ position: { x: 200, y: 20 } });
            assert.equal(await page.isDisabled(button), false);
            assert.deepEqual(errors, []);
        }
    },

    "history import": async (browser) => {
        const { page, errors } = await openMock(browser);
        await page.click(badge);
        await page.click('[aria-label="History"]');
        const give = (text) =>
            page.setInputFiles('.tp-panel input[type="file"]', {
                name: "history.json",
                mimeType: "application/json",
                buffer: Buffer.from(text),
            });
        const entry = {
            id: "x1",
            timestamp: 1,
            track: { uri: "spotify:track:PAPERLANTERNS", name: "Back again", artists: "A" },
            removedFromPlaylists: [{ uri: "spotify:playlist:Unrelated", name: "Unrelated", count: 1 }],
        };
        await give(JSON.stringify([entry]));
        await page.waitForSelector(".tp-history-card");
        await give(JSON.stringify([entry]));
        await give("nope");
        await page.waitForFunction(() => mock.notifications.length === 3);
        assert.deepEqual(
            await page.evaluate(() => mock.notifications.map((n) => n.text)),
            ["Entries added: 1", "Entries added: 0", "This file is not an exported history."]
        );
        await page.click(".tp-history-card .tp-btn-primary");
        await page.waitForSelector(".tp-history-restored");
        assert.equal((await count(page)).Unrelated, 1);
        assert.deepEqual(errors, []);
    },
};

(async () => {
    const browser = await launch();
    try {
        // A few at a time: with all of them at once, the animations fall behind.
        // Names on the command line run only those.
        const only = process.argv.slice(2);
        const queue = Object.entries(scenarios).filter(
            ([name]) => only.length === 0 || only.includes(name)
        );
        const work = async () => {
            while (queue.length > 0) {
                const [name, run] = queue.shift();
                try {
                    await run(browser);
                    console.log("PASS", name);
                } catch (err) {
                    console.log("FAIL", name);
                    console.error(err);
                    process.exitCode = 1;
                }
            }
        };
        await Promise.all(Array.from({ length: 6 }, work));
    } finally {
        await browser.close();
    }
})();
