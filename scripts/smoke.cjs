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
        assert.equal(await page.locator(".tp-history-card .tp-history-undo").count(), 0);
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
        await page.click('[data-topic="look"]');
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
        assert.match(await partial.page.getAttribute(badge, "title"), /could not be read/);
        // Neither the cleanup nor a scan with a gap says that all is well.
        await partial.page.click('[data-key="4"]');
        await partial.page.waitForSelector(".tp-kinds + .tp-warning");
        await partial.page.click('[aria-label="Rescan Playlists"]');
        await partial.page.waitForFunction(() =>
            mock.notifications.some(({ text, isError }) => isError && /could not be read/.test(text))
        );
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
        await page.click('[data-topic="playlists"]');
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
        await page.click('[data-topic="about"]');
        await page.evaluate(() => {
            window.opened = [];
            window.open = (url) => window.opened.push(url);
        });
        for (const row of await page.locator(".tp-project").all()) await row.click();
        for (const link of await page.locator(".tp-about button").all()) await link.click();
        const from = "?utm_source=who-added-this";
        assert.deepEqual(await page.evaluate(() => window.opened), [
            `https://v0visualizer.com/${from}`,
            `https://github.com/V0-Visualizer/modern-waveform${from}`,
            `https://observer.hasanjws.com/${from}`,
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
        await page.click('[data-topic="about"]');
        await page.evaluate(() => (window.open = (url) => (window.opened = url)));
        const send = page.locator(".tp-feedback:not(.tp-diag) .tp-feedback-end button");
        assert.ok(await send.isDisabled(), "nothing to send yet");

        // Typing the shortcut must not close the panel, and closing it keeps the text.
        await page.click(".tp-feedback textarea");
        await page.keyboard.type("Undo & put it #1\nat the wrong spot");
        await page.click('.tp-feedback [role="radio"]:nth-child(2)');
        await page.click('[aria-label="Statistics"]');
        await page.click('[aria-label="Settings"]');
        await page.click('[data-topic="about"]');
        await send.click();
        await page.waitForFunction(() => window.opened);
        const url = new URL(await page.evaluate(() => window.opened));
        assert.equal(url.origin + url.pathname, "https://github.com/V0-Visualizer/who-added-this/issues/new");
        assert.equal(url.searchParams.get("title"), "Idea: Undo & put it #1");
        assert.match(
            url.searchParams.get("body"),
            /^Undo & put it #1\nat the wrong spot\n\n---\nWho Added This\?! [\d.]+, Spotify 1\.3\.14, Spicetify 2\.46\.7, windows, /
        );
        assert.match(await page.textContent(".tp-feedback:not(.tp-diag) .tp-feedback-end"), /Opened in your browser/);

        // An idea needs no diagnostics. A problem has them, unless they are turned off.
        const add = page.locator('.tp-feedback [role="switch"]');
        assert.equal(await add.count(), 0);
        const sent = async () => {
            await page.evaluate(() => (window.opened = null));
            await send.click();
            await page.waitForFunction(() => window.opened);
            const address = await page.evaluate(() => window.opened);
            return { address, text: new URL(address).searchParams.get("body") };
        };
        await page.click('.tp-feedback [role="radio"]:nth-child(1)');
        assert.equal(await add.getAttribute("aria-checked"), "true");
        const full = await sent();
        assert.ok(full.address.length <= 2000);
        assert.match(full.text, /^Undo & put it #1\nat the wrong spot\n\n<details><summary>Diagnostics/);
        assert.match(full.text, /Index: 6 playlists[^]*Last errors[^]*Last steps[^]*opened settings[^]*<\/details>$/);
        await add.click();
        assert.doesNotMatch((await sent()).text, /Diagnostics|Index:/);
        assert.match((await sent()).text, /---\nWho Added This/);
        await page.click('[aria-label="Statistics"]');
        await page.click('[aria-label="Settings"]');
        await page.click('[data-topic="about"]');
        assert.equal(await add.getAttribute("aria-checked"), "false", "the choice stays");
        await add.click();

        // With a long message and many errors, the oldest ones are left out.
        await page.evaluate(() => {
            for (let i = 0; i < 12; i++) {
                const err = new Error(`number ${i}\n\n${"broken ".repeat(12)}`);
                err.stack = "Error\n    at foo (https://cdn/who-added-this.js:1:1)";
                Promise.reject(err);
            }
        });
        await page.waitForFunction(
            () => JSON.parse(localStorage.spicetify_track_purger_problems_v1 || "[]").length === 12
        );
        await page.fill(".tp-feedback textarea", "It did not work, ğüşiöç. ".repeat(16));
        const cut = await sent();
        assert.ok(cut.address.length <= 2000);
        assert.match(cut.text, /Index: 6 playlists[^]*\(shortened\)\n```\n<\/details>$/);
        assert.match(cut.text, /number 11 broken/, "the newest error is there");
        assert.doesNotMatch(cut.text, /number 0 broken/);

        // A text that is too long for an address is copied, and the page says so.
        const long = "曲".repeat(700);
        await page.fill(".tp-feedback textarea", long);
        await page.evaluate(() => {
            window.opened = null;
            Spicetify.Platform.ClipboardAPI = { copy: async (text) => (window.copied = text) };
        });
        await send.click();
        await page.waitForFunction(() => window.opened);
        assert.ok((await page.evaluate(() => window.opened.length)) <= 2000);
        const copied = await page.evaluate(() => window.copied);
        assert.ok(copied.startsWith(long) && copied.includes("Index: 6 playlists"));
        const body = new URL(await page.evaluate(() => window.opened)).searchParams.get("body");
        assert.match(body, /Paste here.*\n\n曲+…$/);
        assert.match(await page.evaluate(() => mock.notifications.at(-1).text), /are copied/);
        // Without a clipboard nothing is left out.
        await page.evaluate(() => {
            window.opened = null;
            Spicetify.Platform.ClipboardAPI = { copy: () => Promise.reject(new Error("no")) };
        });
        await send.click();
        await page.waitForFunction(() => window.opened);
        assert.ok(new URL(await page.evaluate(() => window.opened)).searchParams.get("body").includes(long));
        // The 12 from above are thrown on purpose.
        assert.deepEqual(errors.filter((text) => !/^number \d+\s+broken/.test(text)), []);
    },
    diagnostics: async (browser) => {
        for (const works of [true, false]) {
            const { page, errors } = await openMock(browser, {
                resume: true, // nothing changed in the settings
                storage: { "marketplace:installed-extensions": '["marketplace:installed:a/b/dist/sort-play.js"]' },
                setup: `(${(works) => {
                    Spicetify.Platform.ClipboardAPI = {
                        copy: async (text) => {
                            if (!works) throw new Error("no");
                            window.copied = text;
                        },
                    };
                    Spicetify.Config = { version: "2.46.7", extensions: ["who-added-this.js", "loop.js"] };
                    mock.failRead.add("Gym rotation");
                }})(${works})`,
            });
            await page.waitForFunction((s) => document.querySelector(s)?.textContent === "5", badge);
            await page.click(badge);
            await page.click('[aria-label="Settings"]');
            await page.click('[data-topic="about"]');
            await page.click(".tp-diag-copy");
            await page.waitForSelector(".tp-diag-text");
            const text = await page.textContent(".tp-diag-text");
            assert.match(text, /Spicetify 2\.46\.7/);
            assert.match(text, /Index: 5 playlists \(0 ignored\), 2 songs, 9 entries/);
            assert.match(text, /could not be read: 1/);
            assert.match(text, /Other extensions: loop\.js, sort-play\.js/);
            assert.match(text, /Missing in Spotify: nothing\nNot there, but not needed: PlaylistAPI\.getMetadata/);
            assert.match(text, /panel \d+x\d+, window/);
            assert.match(text, /Changed settings: none/);
            assert.match(text, /Last steps \(UTC\):\n- [\d:]+ opened purge\n- [\d:]+ opened settings\n/);
            assert.match(text, /Failed to index a playlist: /);
            for (const name of ["Gym", "Road trip", "Paper Lanterns", "Mira", "demo"])
                assert.ok(!text.includes(name), name);
            const status = await page.textContent(".tp-diag [role=status]");
            assert.match(status, works ? /^Copied$/ : /could not be copied/i);
            if (works) assert.equal(await page.evaluate(() => window.copied), text);
            await page.click('.tp-diag button:has-text("Hide")');
            assert.equal(await page.locator(".tp-diag-text").count(), 0);
            assert.deepEqual(errors, []);
        }
    },
    "a crash": async (browser) => {
        const { page, errors } = await openMock(browser, {});
        await page.click(badge);
        await page.waitForSelector(panel);
        await page.evaluate(() => {
            window.open = (url) => (window.opened = url);
            Spicetify.Platform.ClipboardAPI = { copy: async (text) => (window.copied = text) };
            window.format = Intl.NumberFormat;
            Intl.NumberFormat = function () {
                throw new TypeError("broken spotify:playlist:abc");
            };
        });
        await page.click('[aria-label="Settings"]');
        await page.click('[data-topic="playlists"]');
        await page.waitForSelector(".tp-crash");
        await page.click('.tp-crash button:has-text("GitHub")');
        await page.waitForFunction(() => window.opened);
        const url = new URL(await page.evaluate(() => window.opened));
        assert.equal(url.searchParams.get("title"), "Panel crashed: broken spotify:playlist:…");
        assert.ok(url.href.length <= 2000);
        assert.match(url.searchParams.get("body"), /What were you doing/);
        assert.equal(await page.evaluate(() => window.copied), undefined, "nothing to paste");
        const details = url.searchParams.get("body");
        assert.match(details, /Panel crashed: TypeError: broken spotify:playlist:…/);
        assert.match(details, /opened settings/);
        // Still broken, then not any more.
        await page.click('.tp-crash button:has-text("Try again")');
        await page.waitForSelector(".tp-crash");
        await page.evaluate(() => (Intl.NumberFormat = window.format));
        await page.click('.tp-crash button:has-text("Try again")');
        await page.waitForSelector(".tp-settings-body");
        assert.equal(await page.locator(".tp-crash").count(), 0);
        assert.deepEqual(errors, []);
    },
    "something missing in Spotify": async (browser) => {
        const setup = () => delete Spicetify.Platform.PlaylistAPI.add;
        const { page, errors, context } = await openMock(browser, { setup });
        const said = (page) =>
            page.evaluate(() => mock.notifications.filter(({ text }) => /may not work/.test(text)).length);
        await page.click(badge);
        assert.equal(await said(page), 1);
        await page.click('[aria-label="Settings"]');
        assert.match(await page.textContent(".tp-compat"), /needs: PlaylistAPI\.add\./);
        assert.deepEqual(errors, []);
        // Without a whole part it cannot start, and says so after a while.
        const stuck = await openMock(browser, {
            starts: false,
            setup: () => {
                delete Spicetify.Platform.RootlistAPI;
                const now = Date.now;
                setTimeout(() => (Date.now = () => now() + 61000), 500);
            },
        });
        await stuck.page.waitForFunction(() => mock.notifications.length > 0);
        await stuck.page.waitForTimeout(500);
        assert.deepEqual(
            await stuck.page.evaluate(() => mock.notifications.map(({ text }) => text)),
            ["Who Added This?! cannot start with this version of Spotify. Missing: RootlistAPI"]
        );
        // Said once, and the note goes away when it is there again.
        const again = await openMock(browser, { setup, context });
        await again.page.waitForSelector(badge);
        assert.equal(await said(again.page), 0);
        const fine = await openMock(browser, { context });
        await fine.page.click(badge);
        await fine.page.click('[aria-label="Settings"]');
        assert.equal(await fine.page.locator(".tp-compat").count(), 0);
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
            await page.click('[data-topic="about"]');
            await page.click('.tp-version [role="switch"]');
            await page.waitForSelector(marked, { state: "detached" });
            assert.equal(await page.locator(".tp-update-btn").count(), 0);
            assert.deepEqual(errors, []);
        }

        // Marketplace: told only once the new file is really there. One click loads it, and so
        // does every later start, however old the file is that Marketplace loads.
        const pinned =
            "https://cdn.jsdelivr.net/gh/V0-Visualizer/who-added-this@99.0.0/who-added-this.js";
        const newer = {
            contentType: "text/javascript; charset=utf-8",
            headers: { "access-control-allow-origin": "*" },
            body: "// VERSION: 99.0.0\nwindow.__whoAddedThis = '99.0.0';",
        };
        const serve = async (context, answer) => {
            await context.unroute(pinned);
            await context.route(pinned, (route) =>
                answer ? route.fulfill(answer) : route.fulfill({ status: 404, body: "" })
            );
        };
        const state = (page) =>
            page.evaluate(() => JSON.parse(localStorage.getItem("who_added_this_update_v1")));
        for (const answer of [null, { ...newer, body: "// VERSION: 98.0.0\n" }]) {
            const context = await browser.newContext({ viewport: { width: 760, height: 560 } });
            await serve(context, answer);
            const { page, errors } = await openMock(browser, { release: release(2), src, context });
            await page.click(badge);
            await page.click('[aria-label="Settings"]');
            await page.click('[data-topic="about"]');
            await page.waitForFunction(() =>
                document.querySelector(".tp-version").textContent.includes("99.0.0 is on its way")
            );
            assert.equal(await page.locator(marked).count(), 0);
            assert.equal(await page.locator(".tp-update").count(), 0);
            // Asked again by hand once it is there.
            await serve(context, newer);
            await page.click(".tp-version > button:first-of-type");
            assert.match(await page.textContent("button.tp-update"), /Click to update/);
            await page.click(".tp-update-btn");
            const reloaded = page.waitForNavigation();
            await page.click("button.tp-update");
            await reloaded;
            assert.deepEqual(errors, []);

            // The next start: this file steps aside for the new one.
            const next = await openMock(browser, { src, context, starts: false });
            await next.page.waitForFunction(() => window.__whoAddedThis);
            await next.page.waitForTimeout(500);
            assert.equal(await next.page.evaluate(() => window.__whoAddedThis), "99.0.0");
            assert.equal(await next.page.locator(badge).count(), 0);

            // Not to be had after all: this one starts, and no longer says to update.
            await serve(context, null);
            const back = await openMock(browser, { src, context });
            assert.notEqual(await back.page.evaluate(() => window.__whoAddedThis), "99.0.0");
            assert.equal((await state(back.page)).fetched, null);
            await back.page.click(badge);
            assert.equal(await back.page.locator(marked).count(), 0);
        }

        // Up to date, and offline.
        for (const [answer, text] of [
            [release(1, "v1.0.0"), "Up to date"],
            [undefined, "Could not check"],
        ]) {
            const { page, errors } = await openMock(browser, { release: answer });
            await page.click(badge);
            await page.click('[aria-label="Settings"]');
            await page.click('[data-topic="about"]');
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
        await page.focus(".tp-pl");
        await page.keyboard.press("p");
        await page.fill(".tp-search-input", "");
        await page.click('.tp-title-tabs [aria-label="Locked"]');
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
        await page.click('[data-topic="controls"]');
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

        // The button leads to the site.
        await page.evaluate(() => {
            window.open = (url) => (window.eggLink = url);
        });
        await page.click(".tp-egg-go");
        assert.equal(
            await page.evaluate(() => window.eggLink),
            "https://v0visualizer.com/?utm_source=who-added-this#collections"
        );
        await page.mouse.move(...center);

        // Dragging to the left shows the next card.
        await page.mouse.down();
        await page.mouse.move(center[0] - 60, center[1], { steps: 4 });
        await page.mouse.up();
        assert.equal(await page.textContent(".tp-egg-name"), "Moonwake");
        // The wheel goes back and on again.
        const name = (text) =>
            page.waitForFunction((n) => document.querySelector(".tp-egg-name").textContent === n, text);
        await page.mouse.wheel(0, -100);
        await name("Black Hole");
        await page.waitForTimeout(300);
        await page.mouse.wheel(0, 100);
        await name("Moonwake");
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
        await page.click('[data-topic="controls"]');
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
        await page.waitForSelector('.tp-lists .tp-title:text-is("Locked")');
        await page.click('.tps [aria-label="Settings"]');
        await page.click('[data-topic="controls"]');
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
        await page.click('[data-topic="look"]');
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
        assert.equal(await page.textContent(".tps-title"), "Paper Lanterns+1");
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
        await page.click('.tp-pl:has-text("Road trip 2026") .tp-lock');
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
        await next.page.click('[data-topic="controls"]');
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
        await page.click('[data-topic="controls"]');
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
        await page.click('[data-topic="look"]');
        await pick(page, "tr");
        assert.equal(await page.textContent(".tps .tp-title"), "Ayarlar");
        assert.notEqual(await menu(page), before);

        // The next start remembers it; "Same as Spotify" goes back.
        const next = await openMock(browser, { context });
        assert.notEqual(await menu(next.page), before);
        await next.page.click(badge);
        await next.page.click('.tps [aria-label="Ayarlar"]');
        await next.page.click('[data-topic="look"]');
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
        await page.click('[data-topic="look"]');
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
        await page.click('[data-topic="playlists"]');
        assert.equal(await background(".tp-switch-on"), "rgb(30, 215, 96)");
        await page.click('[data-topic="look"]');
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
            await page.click('[data-topic="playlists"]');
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
            assert.equal(await page.locator('.tp-history-card .tp-covers-tail [aria-label="Moved to Unrelated"]').count(), 1);
            await page.click(".tp-history-card .tp-history-undo");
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
            mock.playlists["Only Bea"] = {
                art: "rain",
                joined: true,
                owner: "spotify:user:bea",
                items: [
                    song("i", "From Bea", {
                        addedBy: { uri: "spotify:user:bea", displayName: "Bea" },
                    }),
                    song("j", "Mine With Bea", by("demo")),
                ],
            };
            mock.playlists.Theirs = {
                art: "late",
                joined: true,
                owner: "spotify:user:cleo",
                items: [
                    song("f", "Not Yours", by("ada")),
                    song("g", "From The Creator", {
                        addedBy: { uri: "spotify:user:cleo", displayName: "Cleo" },
                    }),
                    song("h", "From Nobody Knows"),
                ],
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
            await page.evaluate(() => {
                const { get } = Spicetify.CosmosAsync;
                Spicetify.CosmosAsync.get = async (url) =>
                    url.endsWith("/profile/demo")
                        ? { name: "Demo", image_url: "https://i.scdn.co/image/demo" }
                        : get(url);
            });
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
            // It comes back out of the bin, and is back in its old place.
            await page.waitForFunction(() => mock.playlists.Mix.items[1].uri === "spotify:track:a2");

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
            assert.ok(!(await mix()).split(" ").includes("ud"));
            await page.click(".tp-copies-done .tp-btn-primary");
            await rows(1);

            // What someone else added, all of it with one click.
            // First come the people, and that they lose it too.
            await page.click(pill("others"));
            await page.waitForSelector('.tp-person:has-text("Ada")');
            assert.match(await page.textContent(".tp-loss-note"), /gone for them too/);
            assert.equal(await page.locator('.tps-strip[role="checkbox"]').count(), 0);
            assert.equal(await page.locator(".tp-master").count(), 0);
            await page.click(".tp-person");
            await page.waitForSelector('.tps-strip:has-text("Old Two") .tp-adder');
            await page.click(".tp-master");
            assert.equal(await page.locator('.tps-strip[aria-checked="true"]').count(), 1);

            // In a playlist the menu has the people who are in it, and nothing else.
            const by = ".tp-by > button";
            const inMenu = () => page.locator(".tp-menu-row").allTextContents();
            assert.match(await page.textContent(".tp-place"), /Mix/);
            await page.click(by);
            assert.deepEqual(await inMenu(), ["Added by others1", "AAda1"]);
            assert.equal(await page.locator(".tp-menu-panel .tp-scope").count(), 0);
            await page.click('.tp-menu-row:has-text("Added by others")');
            await page.waitForSelector(".tp-place"); // still that playlist
            await page.click(".tp-tidy-bar .tp-back");

            // All of them at once: also what you added yourself.
            await page.click(".tp-crew-title .tp-option");
            assert.equal(await page.locator(".tp-place").count(), 0);
            await page.click(by);
            await page.waitForSelector(
                '.tp-menu-row:has-text("Added by me") img.tp-face[src$="/image/demo"]',
                { state: "attached" }
            );
            await page.click('.tp-menu-row:has-text("Added by me")');
            await page.waitForSelector('.tps-strip:has-text("Mine Alone")');
            assert.equal(await page.locator(".tp-tidy .tps-strip").count(), 1);

            // The other kinds ask before they show the playlists of others.
            await page.click(pill("unplayable"));
            await page.click(by);
            await page.click('.tp-scope button:has-text("Shared with me")');
            await page.click('.tp-joined-ask button:text-is("Cancel")');
            await page.click('.tp-scope button:has-text("Shared with me")');
            assert.match(await page.textContent(".tp-joined-ask"), /gone for everyone/);
            await page.click('.tp-joined-ask button:text-is("Show them")');
            assert.match(await page.textContent(by), /Shared with me/);
            await rows(0);

            // Here that is chosen on the first page.
            await page.click(pill("others"));
            await page.click('.tp-scope button:has-text("Shared with me")');
            await page.click('.tp-crew:has-text("Theirs") .tp-crew-head');
            await page.waitForSelector('.tps-strip:has-text("Not Yours")');
            await rows(1);
            assert.match(await page.textContent(".tp-place"), /Theirs.*Made by Cleo/);
            await page.click(by);
            assert.deepEqual(await inMenu(), ["Added by others1", "AAda1", "CMade by Cleo"]);
            await page.keyboard.press("Escape");
            await page.click(".tp-tidy-bar .tp-back");
            await page.click(".tp-crew-title .tp-option");
            await page.waitForSelector('.tps-strip:has-text("Not Yours")');
            // Not the song of its creator, nor one that could be.
            assert.equal(await page.locator(".tp-tidy .tps-strip").count(), 1);
            assert.match(await page.textContent(".tp-creator-note"), /protected/);

            // Back at the people, those of the other playlists are still shown.
            await page.click(".tp-tidy-bar .tp-back");
            await page.waitForSelector('.tp-person:has-text("Ada")');
            // With the playlist it is about, and who made that.
            assert.match(await page.textContent(".tp-crew-head"), /Theirs.*Made by Cleo/);
            // Also the one where only its creator added songs, and how many there are.
            assert.match(
                await page.textContent(".tp-crew-quiet ~ .tp-crew"),
                /Only Bea.*Made by Bea/
            );
            assert.equal(await page.locator("div.tp-crew-head").count(), 1);
            assert.match(
                await page.textContent(".tp-crew-title small"),
                /Creators: 2.*Playlists: 2.*Songs by you: 1/
            );
            // Your own songs there, and the cover leads to the playlist.
            for (const name of ["Theirs", "Only Bea"]) {
                await page.click(`.tp-crew:has-text("${name}") .tp-crew-art`);
                assert.equal(
                    await page.evaluate(() => mock.pages.at(-1)),
                    `/playlist/${name.replace(" ", "")}`
                );
            }
            assert.equal(await page.locator(".tp-crew").count(), 2);
            await page.click('.tp-crew:has-text("Only Bea") .tp-person:has-text("You")');
            await page.waitForSelector('.tps-strip:has-text("Mine With Bea")');
            assert.equal(await page.locator('.tps-strip[role="checkbox"]').count(), 1);
            await page.click(".tp-tidy-bar .tp-back");
            assert.deepEqual(
                await page.locator(".tp-person .tp-item-name").allTextContents(),
                ["Ada", "You"]
            );
            await page.click('.tp-scope button:has-text("My playlists")');
            await page.click('.tp-crew:has-text("Mix") .tp-person');
            await page.waitForSelector('.tps-strip:has-text("Old Two")');

            await page.click(pill("compare"));
            for (const name of ["Late night", "Rainy"]) {
                await page.locator(".tp-side").nth(name === "Rainy" ? 1 : 0).click();
                await page.click(`.tp-pick:has-text("${name}")`);
            }
            await rows(2);
            assert.match(await page.textContent(".tp-side-goes"), /Rainy/);

            // The kept track is in the Playlists tab too, and can be put back there.
            await page.click('.tp-panel [aria-label="Playlists"]');
            await page.click('.tp-title-tabs [aria-label="Kept"]');
            await page.fill(".tp-search-input", "old");
            await page.click('.tps-strip:has-text("Old One") .tp-item-action');
            await rows(0);

            // The history says which cleanup it was, and with which filter.
            await page.click('.tp-panel [aria-label="History"]');
            await page.waitForSelector(".tp-history-card");
            for (const toggle of await page.locator(".tp-history-toggle").all()) await toggle.click();
            const cards = await page.locator(".tp-history-details").allInnerTexts();
            assert.ok(cards.some((text) => /Forgotten • .*Over 7 years ago/s.test(text)), cards[0]);
            assert.ok(cards.some((text) => text.includes("• Versions")), cards.join());

            // Switched off: gone from the pills.
            await page.click('[aria-label="Settings"]');
            await page.click('[data-topic="playlists"]');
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

    "tick boxes": async (browser) => {
        for (const skin of ["slice", "piano"]) {
            const locked = { "spotify:playlist:Gymrotation": { name: "Gym rotation" } };
            const { page, errors } = await openMock(browser, {
                storage: {
                    spicetify_track_purger_skin_v3: skin,
                    spicetify_track_purger_prefs_v1: JSON.stringify({ protectedPlaylists: locked }),
                },
            });
            const tick = (name) => page.locator(`.tp-tick:has-text("${name}")`);
            const save = page.locator(".tp-ticks-save");
            const state = async (name) => tick(name).getAttribute("aria-selected");
            await page.waitForFunction((s) => document.querySelector(s).textContent === "6", badge);
            const before = await order(page);

            // From the panel of the track, and back.
            await page.click(badge);
            await page.click(".tp-ticks-open");
            await page.click(".tp-back");
            await page.click(".tp-ticks-open");
            assert.equal(await page.locator(".tp-tick").count(), 7);
            assert.equal(await state("Unrelated"), "false");
            assert.equal(await state("Road trip"), "true");
            assert.equal(await save.isDisabled(), true);

            // Only with the keyboard: filter, tick, next word. Escape is not needed.
            await page.keyboard.type("unrel");
            assert.equal(await page.locator(".tp-tick").count(), 1);
            await page.keyboard.press("Enter");
            await page.keyboard.type("road");
            assert.equal(await page.inputValue(".tp-search-input"), "road");
            await page.keyboard.press("Enter");
            await page.fill(".tp-search-input", "");
            assert.equal(await save.textContent(), "Save: +1 −1");

            // Back to how it was is no change. A locked playlist asks first.
            await tick("Rainy Sunday").click();
            await tick("Rainy Sunday").click();
            await tick("Gym rotation").click();
            await page.click(".tp-ask button:not(.tp-ask-yes)");
            assert.equal(await state("Gym rotation"), "true");
            await tick("Gym rotation").click();
            await page.click(".tp-ask-yes");
            assert.equal(await save.textContent(), "Save: +1 −2");
            assert.deepEqual(await order(page), before);

            await save.click();
            await page.waitForSelector(".tp-ticks-undo:enabled");
            assert.match(await page.textContent(".tp-ticks-note"), /Saved: \+1 −2/);
            const now = await count(page);
            assert.equal(now.Unrelated, 1);
            assert.equal(now["Road trip 2026"] + now["Gym rotation"], 0);
            assert.equal(await state("Unrelated"), "true");

            await page.click(".tp-ticks-undo");
            await page.waitForFunction(() => /undone/.test(document.querySelector(".tp-ticks-note")?.textContent));
            assert.deepEqual(await order(page), before);
            assert.equal(await state("Unrelated"), "false");

            // Again, and this time from the history.
            await tick("Unrelated").click();
            await save.click();
            await page.waitForSelector(".tp-ticks-undo:enabled");
            await page.click('[aria-label="History"]');
            const card = page.locator(".tp-history-card").first();
            assert.equal(await card.locator('.tp-covers-tail [aria-label="Added to Unrelated"]').count(), 1);
            await card.locator(".tp-history-undo").click();
            await page.waitForFunction(() => document.querySelectorAll(".tp-history-restored").length === 2);
            assert.deepEqual(await order(page), before);

            // Several tracks: some of them, all, none, and back to some.
            const uris = ["spotify:track:PAPERLANTERNS", "spotify:track:GLASSHARBOUR"];
            assert.equal(await page.evaluate((u) => mock.menus.ticks.shouldAdd(u), uris), true);
            await page.evaluate((u) => mock.menus.ticks.onClick(u), uris);
            await page.waitForSelector(".tp-ticks");
            const kitchen = tick("Kitchen");
            const label = () => kitchen.getAttribute("aria-label");
            assert.match(await label(), /some of them/);
            await kitchen.click();
            assert.equal(await save.textContent(), "Save: +1");
            await kitchen.click();
            assert.equal(await save.textContent(), "Save: −1");
            await kitchen.click();
            assert.match(await label(), /some of them/);
            assert.equal(await save.isDisabled(), true);
            assert.deepEqual(errors, []);
        }
    },

    "one playlist": async (browser) => {
        const setup = () => {
            const base = mock.playlists.Unrelated.items[0];
            const song = (id, name, artist, addedAt, more) => ({
                ...base,
                uri: `spotify:track:${id}`,
                uid: `u${id}`,
                name,
                artists: [{ name: artist }],
                addedAt,
                ...more,
            });
            const ada = { addedBy: { uri: "spotify:user:ada", displayName: "Ada" } };
            mock.playlists.Mix = {
                art: "late",
                items: [
                    song("a", "Zebra", "Mori", "2015-01-01T00:00:00Z"),
                    song("b", "Apple", "Zed", "2026-06-01T00:00:00Z", ada),
                    song("c", "Mango", "Abe", "2026-05-01T00:00:00Z", { isPlayable: false }),
                ],
            };
        };
        for (const skin of ["slice", "piano"]) {
            const storage = { spicetify_track_purger_skin_v3: skin };
            const { page, errors } = await openMock(browser, { storage, setup });
            const uids = (name) =>
                page.evaluate((n) => mock.playlists[n].items.map((it) => it.uri.slice(-1)).join(""), name);
            const shown = () => page.locator(".tp-tidy .tp-item-name").evaluateAll((all) =>
                all.map((el) => el.firstChild.textContent).join(" ")
            );
            const pick = async (menu, text) => {
                await page.click(`${menu} > button`);
                await page.click(`.tp-menu-row:has-text("${text}")`);
            };
            const run = async () => {
                if (skin === "slice") {
                    await page.focus(".tps-knob");
                    await page.keyboard.press("Enter");
                } else {
                    await page.click(".tp-btn-danger");
                    await page.click(".tp-sure-yes");
                }
                await page.waitForSelector(".tp-copies-done");
            };
            await page.click(badge);
            await page.waitForSelector(panel);
            await page.click('.tp-panel [aria-label="Playlists"]');
            await page.fill(".tp-search-input", "mix");
            await page.click(".tp-pl-art");
            assert.equal(await page.textContent(".tp-tidy .tp-title"), "Mix");
            assert.equal(await shown(), "Zebra Apple Mango");

            await pick(".tp-sort", "Title");
            assert.equal(await shown(), "Apple Mango Zebra");
            await pick(".tp-sort", "Artist");
            assert.equal(await shown(), "Mango Zebra Apple");
            await pick(".tp-sort", "Newest first");
            assert.equal(await shown(), "Apple Mango Zebra");
            await pick(".tp-filter", "Unplayable");
            assert.equal(await shown(), "Mango");
            await pick(".tp-filter", "Forgotten");
            assert.equal(await shown(), "Zebra");
            await pick(".tp-filter", "All tracks");
            await pick(".tp-by", "Ada");
            assert.equal(await shown(), "Apple");
            await pick(".tp-by", "Added by anyone");

            // A search only hides rows: what is ticked behind it still counts.
            await page.click('.tps-strip:has-text("Zebra")');
            await page.fill(".tp-search-input", "abe");
            assert.equal(await shown(), "Mango");
            await page.click(".tp-master");
            await page.fill(".tp-search-input", "");
            assert.equal(await page.locator('.tps-strip[aria-checked="true"]').count(), 2);

            // Move them, and take that back.
            await page.click(".tp-move");
            await page.click('.tp-pick:has-text("Kitchen")');
            assert.match(await page.textContent(".tp-move"), /Moves to Kitchen/);
            await run();
            assert.match(await page.textContent(".tp-copies-done"), /moved to Kitchen dance floor: 2/);
            assert.equal(await uids("Mix"), "b");
            assert.match(await uids("Kitchen dance floor"), /ca$|ac$/);
            await page.click(".tp-copies-done .tp-btn-primary");
            // The rows are there right away, and the tracks land in them.
            await page.waitForSelector(".tps-toss-out .tps-sleeve");
            assert.equal(await page.locator(".tp-tidy .tps-strip").count(), 3);
            await page.waitForSelector(".tps-toss", { state: "detached" });
            assert.equal(await page.locator(".tps-away").count(), 0);
            assert.equal(await uids("Mix"), "abc");
            assert.equal((await uids("Kitchen dance floor")).length, 1);

            // Add one somewhere else: it stays here too.
            await page.click('.tps-strip:has-text("Apple")');
            await page.click(".tp-acts .tp-ticks-open");
            await page.click('.tp-tick:has-text("Unrelated")');
            assert.match(await page.textContent('.tp-tick:has-text("Unrelated")'), /Will be added/);
            await page.click('.tp-tick:has-text("Mix")');
            assert.match(await page.textContent('.tp-tick:has-text("Mix")'), /Will be removed/);
            await page.click('.tp-tick:has-text("Mix")');
            await page.click(".tp-ticks-save");
            await page.waitForSelector(".tp-ticks-undo:enabled");
            await page.click(".tp-back");
            assert.equal(await page.textContent(".tp-tidy .tp-title"), "Mix");
            assert.equal(await uids("Unrelated").then((all) => all.slice(-1)), "b");

            // Remove one.
            await page.click('.tps-strip:has-text("Mango")');
            await run();
            assert.equal(await uids("Mix"), "ab");

            // Locked: only to look at.
            await page.click(".tp-tidy .tp-lock");
            assert.equal(await page.locator('.tp-tidy [role="checkbox"]').count(), 0);
            assert.match(await page.textContent(".tp-options"), /locked/);

            // Back to the list as it was.
            await page.click(".tp-back");
            assert.equal(await page.inputValue(".tp-search-input"), "mix");
            assert.equal(await page.locator(".tp-pl-locked").count(), 1);
            assert.deepEqual(errors, []);
        }
    },

    "move from cleanup": async (browser) => {
        for (const skin of ["slice", "piano"]) {
            const { page, errors } = await openMock(browser, {
                storage: { spicetify_track_purger_skin_v3: skin },
                setup: () => {
                    const base = mock.playlists.Unrelated.items[0];
                    mock.playlists.Old = {
                        art: "late",
                        items: [
                            { ...base, uri: "spotify:track:o", uid: "uo", name: "Old", addedAt: "2015-01-01T00:00:00Z" },
                        ],
                    };
                },
            });
            const size = (name) => page.evaluate((n) => mock.playlists[n].items.length, name);
            await page.click(badge);
            await page.waitForSelector(panel);
            await page.click('.tp-panel [aria-label="Cleanup"]');
            await page.click('[data-kind="forgotten"]');
            assert.ok(await page.isDisabled(".tp-move"));
            await page.click('.tps-strip:has-text("Old")');
            await page.keyboard.press("m");
            await page.click('.tp-pick:has-text("Unrelated")');
            if (skin === "slice") {
                assert.match(await page.textContent(".tps-slide-label"), /Slide to move/);
                await page.focus(".tps-knob");
                await page.keyboard.press("Enter");
            } else {
                await page.click(".tp-btn-danger");
                assert.match(await page.textContent(".tp-sure"), /Move 1 tracks to Unrelated/);
                await page.click(".tp-sure-yes");
            }
            await page.waitForSelector(".tp-copies-done");
            assert.deepEqual([await size("Old"), await size("Unrelated")], [0, 2]);
            await page.click('.tp-panel [aria-label="History"]');
            const card = page.locator(".tp-history-card").first();
            assert.match(await card.textContent(), /Forgotten/);
            assert.equal(await card.locator('[aria-label="Moved to Unrelated"]').count(), 1);
            await card.locator(".tp-history-undo").click();
            await page.waitForSelector(".tp-history-restored");
            assert.deepEqual([await size("Old"), await size("Unrelated")], [1, 1]);
            assert.deepEqual(errors, []);
        }
    },

    "keys in the panel": async (browser) => {
        const { page, errors } = await openMock(browser);
        await page.waitForFunction((s) => document.querySelector(s).textContent === "6", badge);
        const before = await order(page);
        // Straight to the tick boxes and closed again. The search keeps the letters.
        await page.keyboard.press("Shift+T");
        await page.waitForSelector(".tp-ticks");
        await page.keyboard.type("unrelam");
        assert.equal(await page.inputValue(".tp-search-input"), "unrelam");
        await page.keyboard.press("Backspace");
        assert.equal(await page.inputValue(".tp-search-input"), "unrela");
        await page.keyboard.press("Enter");
        await page.keyboard.press("Control+Enter");
        await page.waitForSelector(".tp-ticks-undo:enabled");
        assert.equal((await count(page)).Unrelated, 1);
        await page.focus(".tp-ticks-undo");
        await page.keyboard.press("Control+z");
        await page.waitForFunction(() => /undone/.test(document.querySelector(".tp-ticks-note")?.textContent));
        assert.deepEqual(await order(page), before);
        await page.focus(".tp-panel");
        await page.keyboard.press("Shift+T");
        assert.equal(await page.locator(panel).count(), 0);

        await page.keyboard.press("t");
        await page.waitForSelector(".tps-knob");
        await page.keyboard.press("a");
        await page.waitForSelector(".tp-ticks");
        await page.focus(".tp-panel");
        await page.keyboard.press("Backspace");
        await page.waitForSelector(".tps-knob");
        await page.keyboard.press("m");
        await page.waitForSelector(".tp-pick");
        await page.keyboard.press("Escape");
        await page.focus(".tp-panel");
        for (const [key, name] of [["2", "Playlists"], ["3", "Most saved"], ["4", "Cleanup"], ["5", "History"], ["6", "Statistics"], ["7", "Settings"]]) {
            await page.keyboard.press(key);
            await page.waitForSelector(`.tps-bar [aria-current="page"][aria-label="${name}"]`);
        }
        // The open page of the settings is still there after a look at another tab.
        await page.focus('[data-topic="controls"]');
        await page.keyboard.press("Enter");
        await page.waitForSelector(".tp-choices");
        await page.click('[aria-label="Statistics"]');
        await page.click('[aria-label="Settings"]');
        await page.waitForSelector(".tp-choices");
        // A new shortcut is only that, and one key never does two things.
        await page.click('.tp-setting:has-text("Shortcut for adding")');
        await page.keyboard.press("t");
        assert.equal(await page.locator(".tp-setting .tp-keys").first().textContent(), "Off");
        await page.click('.tp-setting:has-text("Shortcut for adding")');
        await page.keyboard.press("m");
        assert.match(await page.textContent('.tp-setting:has-text("Shortcut for adding")'), /M$/);
        await page.click('.tp-setting:has-text("All shortcuts")');
        assert.equal(await page.locator(".tp-guide-rows > div").count(), 18);
        await page.keyboard.press("2");
        assert.equal(await page.locator(".tp-guide").count(), 1);
        await page.click(".tp-guide .tp-btn");
        await page.focus(".tp-panel");
        await page.keyboard.press("2");
        await page.keyboard.press("/");
        await page.keyboard.type("3a");
        assert.equal(await page.inputValue(".tp-search-input"), "3a");
        // In the rest of Spotify they do nothing.
        await page.evaluate(() => {
            const el = document.createElement("button");
            el.id = "outside";
            document.body.append(el);
            el.focus();
        });
        await page.keyboard.press("5");
        assert.equal(await page.locator('[aria-current="page"][aria-label="History"]').count(), 0);
        assert.deepEqual(errors, []);
    },

    "other keyboards": async (browser) => {
        const { page, errors } = await openMock(browser, { storage: classic });
        await page.waitForFunction((s) => document.querySelector(s).textContent === "6", badge);
        await page.click(badge);
        await page.waitForSelector(panel);
        const press = (init) =>
            page.evaluate(
                (init) =>
                    (document.activeElement || document.body).dispatchEvent(
                        new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init })
                    ),
                init
            );
        // P on a Russian keyboard locks the row.
        await page.locator('.tp-panel [role="checkbox"]').nth(1).focus();
        await press({ key: "з", code: "KeyP" });
        await page.waitForFunction(() =>
            /protectedPlaylists":\{"/.test(localStorage.getItem("spicetify_track_purger_prefs_v1"))
        );
        // A French one needs Shift for the digits.
        await press({ key: "@", code: "Digit2", shiftKey: true });
        assert.equal(await page.locator('[data-key="2"][aria-current="page"]').count(), 0);
        await press({ key: "2", code: "Digit2", shiftKey: true });
        await page.waitForSelector('[data-key="2"][aria-current="page"]');
        assert.deepEqual(errors, []);
    },
    "an open playlist that is gone": async (browser) => {
        const { page, errors } = await openMock(browser, { storage: classic });
        await page.waitForFunction((s) => document.querySelector(s).textContent === "6", badge);
        await page.click(badge);
        await page.click('[data-key="2"]');
        await page.waitForSelector(".tp-pl");
        // Deleted on another device, so nothing here knows it yet.
        await page.evaluate(() => delete mock.playlists["Gym rotation"]);
        await page.locator(".tp-pl", { hasText: "Gym rotation" }).click();
        await page.waitForFunction(
            () => document.querySelectorAll(".tp-pl").length > 0 && !document.querySelector(".tp-tidy")
        );
        assert.equal(await page.locator(".tp-crash").count(), 0);
        assert.equal(await page.locator(".tp-pl", { hasText: "Gym rotation" }).count(), 0);
        assert.deepEqual(errors, []);
    },
    "leaving the history during an undo": async (browser) => {
        const { page, errors } = await openMock(browser, { storage: classic });
        await page.waitForFunction((s) => document.querySelector(s).textContent === "6", badge);
        const open = async (text) => {
            await page.keyboard.press("Control+Space");
            await page.waitForSelector(".tp-power");
            await page.keyboard.type(text);
        };
        await open("unrel");
        await page.keyboard.press("Control+Enter");
        await page.waitForFunction(() => mock.playlists.Unrelated.items.length === 2);
        await page.keyboard.press("Escape");
        await page.keyboard.press("Escape");
        // The opening of the bin ends in the very moment the page goes away.
        await page.evaluate(() => {
            const { animate } = Element.prototype;
            window.held = [];
            Element.prototype.animate = function (...args) {
                if (!this.closest(".tps-goals")) return animate.apply(this, args);
                return { finished: new Promise((resolve) => window.held.push(resolve)) };
            };
            const letGo = () => window.held.splice(0).forEach((resolve) => resolve());
            window.letGo = letGo;
            new MutationObserver(() => {
                if (window.seen && !document.querySelector(".tps-toss")) letGo();
            }).observe(document.body, { childList: true, subtree: true });
        });
        await open("undo");
        await page.keyboard.press("Enter");
        await page.waitForFunction(() => window.held.length > 0);
        await page.evaluate(() => window.letGo());
        await page.waitForFunction(() => window.held.length > 0);
        await page.evaluate(() => (window.seen = true));
        await open("glass harb");
        await page.keyboard.press("Enter");
        await page.waitForSelector(".tps-toss", { state: "detached" });
        await page.waitForTimeout(100);
        assert.deepEqual(errors, []);
    },
    "on a mac": async (browser) => {
        const context = await browser.newContext({ viewport: { width: 760, height: 900 } });
        await context.addInitScript(() =>
            Object.defineProperty(navigator, "platform", { get: () => "MacIntel" })
        );
        const { page, errors } = await openMock(browser, { context, storage: classic });
        await page.waitForFunction((s) => document.querySelector(s).textContent === "6", badge);
        // The system keeps Ctrl+Space for itself.
        await page.keyboard.press("Control+Space");
        assert.equal(await page.locator(".tp-power").count(), 0);
        await page.keyboard.press("Control+Shift+Space");
        await page.waitForSelector(".tp-power");
        await page.keyboard.type("unrelated");
        await page.waitForFunction(() => document.querySelector('.tp-power-foot kbd[title="Command"]'));
        await page.keyboard.press("Control+Shift+Space");

        // Cmd does in the panel what Ctrl does elsewhere.
        await page.click(badge);
        await page.waitForSelector(panel);
        const ticked = () => page.locator('.tp-panel [role="checkbox"][aria-checked="true"]').count();
        const before = await ticked();
        await page.keyboard.press("Meta+a");
        await page.waitForFunction(
            (n) => document.querySelectorAll('.tp-panel [role="checkbox"][aria-checked="true"]').length !== n,
            before
        );

        await page.click('[data-key="7"]');
        await page.click('[data-topic="controls"]');
        await page.click(".tp-setting-link:has-text('All shortcuts')");
        const keys = await page
            .locator(".tp-guide .tp-keys")
            .evaluateAll((all) =>
                all.map((one) => [...one.children].map((key) => key.title || key.textContent).join("+"))
            );
        for (const key of ["Control+Shift+Space", "Command+Z", "Command+A", "Delete"])
            assert.ok(keys.includes(key), key);
        assert.equal(await page.locator(".tp-guide kbd svg").count(), 6);
        assert.deepEqual(errors, []);
        await context.close();
    },
    "search bar": async (browser) => {
        for (const skin of ["slice", "glass"]) {
            const { page, errors } = await openMock(browser, {
                storage: { spicetify_track_purger_skin_v3: skin },
            });
            await page.waitForFunction((s) => document.querySelector(s).textContent === "6", badge);
            const bar = ".tp-power";
            const input = ".tp-power input";
            const chosen = () => page.textContent('.tp-power-row[aria-selected="true"] b');
            const open = async (text = "") => {
                await page.keyboard.press("Control+Space");
                await page.waitForSelector(bar);
                await page.keyboard.type(text);
            };
            // It is in the middle, takes the focus and gives it back.
            await page.focus(badge);
            await open();
            const box = await page.locator(".tp-power-box").boundingBox();
            assert.ok(Math.abs(box.x + box.width / 2 - 380) < 2);
            assert.equal(await page.evaluate(() => document.activeElement.matches(".tp-power input")), true);
            await page.keyboard.press("Control+Space");
            assert.equal(await page.locator(bar).count(), 0);
            assert.equal(await page.evaluate((s) => document.activeElement.matches(s), badge), true);

            // The playing song: tick boxes, then removing.
            await open();
            await page.keyboard.press("Enter");
            await page.waitForSelector(".tp-ticks");
            assert.equal(await page.locator(bar).count(), 0);
            await open("remove from all");
            await page.keyboard.press("Enter");
            await page.waitForSelector('.tp-panel [role="checkbox"]');
            // Escape closes only the bar, and the panel does not hear the letters.
            await open("4");
            await page.keyboard.press("Escape");
            assert.equal(await page.inputValue(input), "");
            await page.keyboard.press("Escape");
            assert.equal(await page.locator(bar).count(), 0);
            assert.equal(await page.locator(panel).count(), 1);

            await open("forgot");
            assert.equal(await chosen(), "Forgotten");
            await page.keyboard.press("Enter");
            await page.waitForSelector('[data-kind="forgotten"][aria-pressed="true"]');
            await open("shortcuts");
            await page.keyboard.press("Enter");
            await page.waitForSelector(".tp-guide");
            await page.click(".tp-guide .tp-btn");

            // A playlist: Ctrl+Enter adds the song and stays, Enter opens it.
            await open("unrel");
            assert.equal(await chosen(), "Unrelated");
            await page.keyboard.press("Control+Enter");
            await page.waitForSelector(".tp-power-in");
            assert.equal((await count(page)).Unrelated, 1);
            await page.keyboard.press("Control+Enter");
            await page.waitForTimeout(100);
            assert.equal((await count(page)).Unrelated, 1);
            await page.keyboard.press("Enter");
            await page.waitForFunction(() => document.querySelector(".tp-tidy .tp-title")?.textContent === "Unrelated");
            // Take that back.
            await open("undo");
            await page.keyboard.press("Enter");
            await page.waitForFunction(() => mock.playlists.Unrelated.items.length === 1);

            // A song in the library opens its page.
            await open("glass harb");
            const row = page.locator(".tp-power-row").first();
            assert.match(await row.textContent(), /Glass Harbour/i);
            await page.keyboard.press("Enter");
            await page.waitForSelector(bar, { state: "detached" });

            // A typo and Enter make nothing, choosing the row does.
            await open("Brand new");
            await page.keyboard.press("Enter");
            assert.equal(await page.locator(bar).count(), 1);
            await page.keyboard.press("ArrowDown");
            await page.keyboard.press("Enter");
            await page.waitForFunction(() => mock.playlists["Brand new"]?.items.length === 1);

            // A click beside it closes it.
            await open();
            await page.mouse.click(5, 550);
            assert.equal(await page.locator(bar).count(), 0);
            assert.deepEqual(errors, []);
        }
    },

    "your own order": async (browser) => {
        for (const skin of ["slice", "piano"]) {
            const { page, errors } = await openMock(browser, {
                storage: { spicetify_track_purger_skin_v3: skin },
                viewport: { width: 900, height: 900 },
            });
            await page.waitForFunction((s) => document.querySelector(s).textContent === "6", badge);
            await page.evaluate(() => {
                for (const name of ["Alpha", "Beta", "Gamma", "Delta"]) {
                    mock.playlists[name] = { art: "gym", items: [] };
                }
            });
            const open = async () => {
                await page.keyboard.press("Shift+T");
                await page.waitForSelector(".tp-ticks");
            };
            const names = (from) =>
                page.evaluate((heading) => {
                    const all = [...document.querySelector("#tp-ticks-list").children];
                    const start = all.findIndex((el) => el.textContent === heading);
                    const rest = all.slice(start + 1);
                    const end = rest.findIndex((el) => el.matches(".tp-tick-heading"));
                    return rest
                        .slice(0, end < 0 ? undefined : end)
                        .map((el) => el.querySelector(".tp-row-label")?.textContent)
                        .join(" ");
                }, from);
            const other = () => names("Other playlists");
            const pick = async (text) => {
                await page.click(".tp-sort > button");
                await page.click(`.tp-menu-row:has-text("${text}")`);
            };
            const drag = async (from, to, drop = true) => {
                // Both ends in sight, but not at the edge: the list would scroll along there.
                await page.evaluate((ends) => {
                    const rows = [...document.querySelectorAll("[data-drag]")].filter((el) =>
                        ends.some((name) => el.textContent.includes(name))
                    );
                    const top = Math.min(...rows.map((el) => el.offsetTop));
                    const end = Math.max(...rows.map((el) => el.offsetTop + el.offsetHeight));
                    const list = document.querySelector(".tp-sortable");
                    list.scrollTop = (top + end - list.clientHeight) / 2;
                }, [from, to]);
                const [a, b] = await Promise.all(
                    [from, to].map((name) => page.locator(`[data-drag]:has-text("${name}")`).boundingBox())
                );
                await page.mouse.move(a.x + 30, a.y + 12);
                await page.mouse.down();
                await page.mouse.move(b.x + 28, b.y + 10, { steps: 6 });
                await page.waitForTimeout(80);
                assert.equal(await page.locator(".tp-dragged").count(), 1);
                if (drop) await page.mouse.up();
            };
            await page.click(badge);
            await page.click('.tp-panel [aria-label="Playlists"]');
            await page.waitForSelector('.tp-pl:has-text("Delta")');
            await page.click('.tp-panel [aria-label="Close"]');

            await open();
            assert.equal(await other(), "Alpha Beta Delta Gamma Unrelated");
            await drag("Gamma", "Alpha");
            assert.equal(await other(), "Gamma Alpha Beta Delta Unrelated");
            assert.equal(await page.locator(".tp-ticks-save").isDisabled(), true, "a drag is no click");
            // Escape gives up the drag, and nothing else.
            await drag("Beta", "Unrelated", false);
            await page.keyboard.press("Escape");
            await page.mouse.up();
            assert.equal(await other(), "Gamma Alpha Beta Delta Unrelated");
            // With the keys.
            await page.focus(".tp-search-input");
            await page.locator('.tp-tick:has-text("Delta")').click();
            await page.keyboard.press("Alt+ArrowUp");
            assert.equal(await other(), "Gamma Alpha Delta Beta Unrelated");
            await page.locator('.tp-tick:has-text("Delta")').click();
            // The grid has the same order, and can be dragged too.
            await page.click(".tp-ticks-view");
            assert.equal(await page.locator(".tp-ticks-grid").count(), 1);
            await drag("Unrelated", "Gamma");
            assert.equal(await other(), "Unrelated Gamma Alpha Delta Beta");
            // Everything stays after closing it, also on the other pages.
            await page.keyboard.press("Escape");
            await open();
            assert.equal(await page.locator(".tp-ticks-grid").count(), 1);
            assert.equal(await other(), "Unrelated Gamma Alpha Delta Beta");
            await pick("Played last");
            await page.waitForFunction(() => /Kitchen.*Gym/.test(document.querySelector("#tp-ticks-list").textContent));
            await pick("Name");
            assert.equal(await other(), "Alpha Beta Delta Gamma Unrelated");
            await pick("Your own order");
            assert.equal(await other(), "Unrelated Gamma Alpha Delta Beta");
            await page.click('.tp-panel [aria-label="Playlists"]');
            const cards = () => page.locator(".tp-pl-name").allTextContents().then((all) => all.join(" "));
            assert.match(await cards(), /Unrelated.*Gamma.*Alpha.*Delta.*Beta/);
            await drag("Beta", "Alpha");
            assert.match(await cards(), /Unrelated Gamma Beta Alpha Delta/);
            assert.equal(await page.locator(".tp-tidy").count(), 0, "a drag does not open it");
            // Sorted by play date the cards say when, and the menu lies over them.
            await pick("Played last");
            assert.match(await cards(), /^Kitchen dance floor Gym rotation/);
            assert.match(await page.locator(".tp-pl").first().textContent(), /ago|last/);
            await pick("Reverse");
            assert.match(await cards(), /Gym rotation Kitchen dance floor$/);
            await page.click(".tp-sort > button"); // the switch leaves the menu open
            await pick("Reverse");
            await page.click(".tp-sort > button");
            await pick("Most songs");
            await page.click(".tp-lists-filter > button");
            await page.click('.tp-menu-row:has-text("Empty")');
            assert.equal(await cards(), "Alpha Beta Delta Gamma");
            assert.deepEqual(errors, []);
        }
    },

    // As large as the largest library somebody has reported: 909 playlists, 59,757 songs.
    "a very large library": async (browser) => {
        const watch = () => {
            window.__long = [];
            new PerformanceObserver((list) => {
                for (const { duration } of list.getEntries()) __long.push(Math.round(duration));
            }).observe({ type: "longtask" });
        };
        const { page, errors, context } = await openMock(browser, {
            setup: `(${() => {
                const base = mock.playlists.Unrelated.items[0];
                let next = 0;
                for (let p = 0; p < 903; p++) {
                    const items = [];
                    for (let k = 0; k < (p < 8 ? 10000 : 180); k++) {
                        const i = k % 3 ? next++ % 59757 : (p * 7919 + k * 31) % 59757;
                        items.push({
                            ...base,
                            uri: `spotify:track:big${i}`,
                            uid: `${p}-${k}`,
                            name: `Song ${i}`,
                            artists: [{ name: `Artist ${i % 4000}` }],
                            addedAt: new Date(Date.now() - ((k * 37 + p) % 3000) * 864e5).toISOString(),
                        });
                    }
                    mock.playlists[`Big ${p}`] = { art: "gym", items };
                }
            }})();(${watch})()`,
        });
        page.setDefaultTimeout(25000);
        await page.waitForFunction((s) => document.querySelector(s)?.textContent === "6", badge);
        const steps = {};
        const step = async (name, act, sign) => {
            await page.evaluate(() => __long.splice(0));
            await act();
            await page.waitForSelector(sign);
            await page.waitForTimeout(250);
            steps[name] = Math.max(0, ...(await page.evaluate(() => __long)));
        };
        const tab = (name) => () => page.click(`.tp-panel [aria-label="${name}"]`);
        await step("open", () => page.click(badge), ".tp-panel");
        await step("playlists", tab("Playlists"), ".tp-pl");
        // The cards follow in parts, but all of them come, each with its real height.
        await page.waitForFunction(() => document.querySelectorAll(".tp-pl").length === 910);
        const high = await page.evaluate(() => {
            const list = document.querySelector(".tp-sortable");
            const before = list.scrollHeight;
            for (const el of document.querySelectorAll(".tp-pl")) el.style.contentVisibility = "visible";
            const after = list.scrollHeight;
            for (const el of document.querySelectorAll(".tp-pl")) el.style.contentVisibility = "";
            return [before, after];
        });
        assert.equal(high[0], high[1]);
        // Going back from a playlist far down shows the same place.
        await page.$eval(".tp-sortable", (el) => (el.scrollTop = 20000));
        const far = await page.evaluate(() => {
            const { left, top, width, height } = document.querySelector(".tp-sortable").getBoundingClientRect();
            const card = document.elementFromPoint(left + width / 2, top + height / 2).closest(".tp-pl");
            return card?.getAttribute("aria-label");
        });
        assert.ok(far);
        await page.click(`.tp-pl[aria-label="${far}"]`);
        await page.waitForSelector(".tp-tidy");
        await page.locator('[aria-label="Back"]').first().click();
        await page.waitForSelector(".tp-pl");
        assert.equal(await page.$eval(".tp-sortable", (el) => el.scrollTop), 20000);
        await step(
            "10,000 tracks",
            () => page.locator('.tp-pl[aria-label="Big 3"]').click(),
            ".tp-tidy .tps-strip"
        );
        await page.click(".tp-tidy .tp-search-input");
        await step("search it", () => page.keyboard.type("song 12"), ".tp-tidy .tps-strip");
        await step("cleanup", tab("Cleanup"), ".tp-kinds");
        await step("settings", tab("Settings"), ".tp-skin-grid");
        await step("index", () => page.click('[data-topic="playlists"]'), '.tp-tiles b:has-text("MB")');
        assert.match(await page.locator(".tp-tiles").first().textContent(), /909.*(MB)/);
        // No value in the boxes is cut or broken into two lines.
        assert.deepEqual(
            await page.evaluate(() =>
                [...document.querySelectorAll(".tp-tiles b")]
                    .filter((el) => el.scrollWidth > el.clientWidth + 1 || el.offsetHeight > 30)
                    .map((el) => el.textContent)
            ),
            []
        );
        await step("search bar", () => page.keyboard.press("Control+Space"), ".tp-power");
        await step("search everything", () => page.keyboard.type("song 123"), ".tp-power");
        console.log(`     longest standstill in ms: ${JSON.stringify(steps)}`);
        // Generous, because some computers are slow.
        for (const [name, time] of Object.entries(steps)) assert.ok(time < 1000, `${name}: ${time}`);
        assert.deepEqual(errors, []);
        await page.close();

        // The next start shows the saved index and never stands still for long.
        const again = await openMock(browser, { context, setup: `(${watch})()` });
        again.page.setDefaultTimeout(25000);
        await again.page.waitForFunction((s) => document.querySelector(s)?.textContent === "6", badge);
        const start = Math.max(0, ...(await again.page.evaluate(() => __long)));
        console.log(`     longest standstill at the next start: ${start} ms`);
        assert.ok(start < 1000, `next start: ${start}`);
    },

    "recently used folds away": async (browser) => {
        const { page, errors } = await openMock(browser, {
            setup: () => {
                const base = mock.playlists.Unrelated.items[0];
                for (const [name, day] of [["Fresh", "2026-02-02"], ["Older", "2020-01-01"]]) {
                    mock.playlists[name] = { art: "gym", items: [{ ...base, uid: name, addedAt: day }] };
                }
            },
        });
        await page.waitForFunction((s) => document.querySelector(s).textContent === "6", badge);
        const headings = () =>
            page.locator(".tp-tick-heading").allTextContents().then((all) => all.join(" / "));
        await page.keyboard.press("Shift+T");
        await page.waitForSelector(".tp-ticks");
        const count = await page.locator(".tp-tick").count();
        assert.match(await headings(), /Recently used/);
        await page.click(".tp-tick-fold");
        assert.equal(await headings(), "Already in / Recently used / Other playlists");
        assert.equal(await page.locator(".tp-tick").count(), count, "none is lost");
        await page.keyboard.press("Escape");
        await page.keyboard.press("Shift+T");
        await page.waitForSelector(".tp-ticks");
        assert.equal(await page.getAttribute(".tp-tick-fold", "aria-expanded"), "false");
        assert.deepEqual(errors, []);
    },

    "only the keyboard": async (browser) => {
        for (const view of ["list", "grid"]) {
            const { page, errors } = await openMock(browser, {
                storage: { spicetify_track_purger_prefs_v1: JSON.stringify({ ticksView: view }) },
            });
            await page.waitForFunction((s) => document.querySelector(s).textContent === "6", badge);
            const active = () => page.textContent(".tp-tick-active .tp-row-label");
            const press = async (...keys) => {
                for (const key of keys) await page.keyboard.press(key);
            };
            // From the search bar to a saved song, without a mouse.
            await press("Control+Space");
            await page.waitForSelector(".tp-power");
            await press("Enter");
            await page.waitForSelector(".tp-ticks");
            assert.equal(await page.locator(".tp-ticks-grid").count(), view === "grid" ? 1 : 0);
            await press("ArrowDown", "Space");
            const first = await active();
            assert.match(await page.textContent(".tp-tick-active"), /Will be removed/);
            await press("Space");
            await press(view === "grid" ? "ArrowRight" : "ArrowDown");
            assert.notEqual(await active(), first);
            await press("ArrowUp");
            await press("ArrowUp");
            assert.equal(await active(), "New playlist");
            await press("Space");
            await page.keyboard.type("By hand");
            await press("Enter");
            assert.equal(await page.textContent(".tp-ticks-save"), "Save: +1");
            // A name with a space is still a search.
            await page.keyboard.type("unrel ated");
            assert.equal(await page.inputValue(".tp-search-input"), "unrel ated");
            await page.fill(".tp-search-input", "unrel");
            await press("Enter");
            assert.equal(await page.inputValue(".tp-search-input"), "");
            assert.equal(await page.textContent(".tp-ticks-save"), "Save: +2");
            // Enter once more saves: each playlist shows its cover and takes the song.
            await press("Enter");
            await page.waitForSelector(".tps-toss-in");
            assert.equal(await page.locator(".tps-sleeve").count(), 2);
            assert.equal(await page.locator(".tps-bin").count(), 0);
            await page.waitForSelector(".tp-ticks-undo:enabled");
            assert.equal(await page.evaluate(() => mock.playlists["By hand"].items.length), 1);
            await press("Control+z");
            await page.waitForSelector(".tps-toss-out .tps-sleeve");
            await page.waitForFunction(() => /undone/.test(document.querySelector(".tp-ticks-note")?.textContent));
            assert.equal(await page.evaluate(() => mock.playlists["By hand"].items.length), 0);
            // The other pages go from row to row too.
            await press("Escape");
            await press("t");
            await page.waitForSelector(".tps-strip");
            await press("ArrowDown", "ArrowDown");
            const name = () => page.evaluate(() => document.activeElement.textContent);
            const second = await name();
            await press("ArrowDown");
            assert.notEqual(await name(), second);
            await press("Space");
            assert.equal(await page.evaluate(() => document.activeElement.getAttribute("aria-checked")), "false");
            assert.deepEqual(errors, []);
        }
    },

    "the bin on every page": async (browser) => {
        for (const skin of ["slice", "glass"]) {
            const { page, errors } = await openMock(browser, {
                storage: { spicetify_track_purger_skin_v3: skin },
            });
            await page.waitForFunction((s) => document.querySelector(s).textContent === "6", badge);
            const before = await order(page);
            const tray = (kind, what) => page.waitForSelector(`.tps-toss-${kind} .tps-${what}`);
            const over = () => page.waitForSelector(".tps-toss", { state: "detached" });
            await page.evaluate(() => {
                window.pieces = 0;
                new MutationObserver((list) => {
                    for (const { addedNodes } of list)
                        for (const el of addedNodes) if (el.className === "tps-fly") window.pieces++;
                }).observe(document.body, { childList: true, subtree: true });
            });
            const flown = () => page.evaluate(() => [window.pieces, (window.pieces = 0)][0]);
            const run = async () => {
                if (skin === "slice") {
                    await page.focus(".tps-knob");
                    await page.keyboard.press("Enter");
                } else {
                    await page.click(".tp-btn-danger");
                    await page.click(".tp-sure-yes");
                }
            };
            // The page of a track: its cover and each of the six places.
            await page.click(badge);
            await run();
            await tray("in", "bin");
            await over();
            assert.equal(await flown(), 7);
            if (skin === "slice") {
                await page.focus(".tps-knob");
                await page.keyboard.press("Enter");
            } else await page.click(".tp-result ~ .tp-footer .tp-btn-primary");
            await tray("out", "bin");
            await over();
            assert.equal(await flown(), 7);
            assert.deepEqual(await order(page), before);

            // One playlist in the Playlists tab.
            await page.click('.tp-panel [aria-label="Playlists"]');
            await page.click('.tp-pl:has-text("Gym")');
            const rows = await page.locator(".tps-strip").count();
            await page.click(".tp-master");
            await run();
            await tray("in", "bin");
            await over();
            assert.equal(await flown(), rows);
            await page.click(".tp-copies-done .tp-btn-primary");
            await tray("out", "bin");
            await over();
            assert.equal(await flown(), rows);
            assert.deepEqual(await order(page), before);

            // History, from the search bar.
            await page.click(".tps-strip");
            await run();
            await tray("in", "bin");
            await over();
            await flown();
            await page.keyboard.press("Control+Space");
            await page.keyboard.type("undo");
            await page.keyboard.press("Enter");
            await tray("out", "bin");
            await over();
            assert.equal(await flown(), 1);
            assert.deepEqual(await order(page), before);

            // The search bar adds: the song drops into the cover.
            await page.keyboard.press("Control+Space");
            await page.keyboard.type("unrel");
            await page.keyboard.press("Control+Enter");
            await page.waitForSelector(".tp-power-drop");
            await page.waitForSelector(".tp-power-drop", { state: "detached" });
            assert.deepEqual(errors, []);
        }
    },

    "every chosen song": async (browser) => {
        for (const skin of ["slice", "piano"]) {
            const { page, errors } = await openMock(browser, {
                storage: { spicetify_track_purger_skin_v3: skin },
                setup: () => {
                    const base = mock.playlists.Unrelated.items[0];
                    mock.playlists.Big = {
                        art: "gym",
                        items: Array.from({ length: 1200 }, (_, i) => ({
                            ...base,
                            uri: `spotify:track:s${i}`,
                            uid: `s${i}`,
                            name: `Song ${i + 1}`,
                        })),
                    };
                },
            });
            await page.waitForFunction((s) => document.querySelector(s).textContent === "6", badge);
            const open = (menu) =>
                page.evaluate((kind) => {
                    const uris = Array.from({ length: 1200 }, (_, i) => `spotify:track:s${i}`);
                    mock.menus[kind].onClick(uris);
                }, menu);
            for (const [menu, at] of [["ticks", ".tp-ticks"], ["context", ".tp-options"]]) {
                await open(menu);
                await page.waitForSelector(at);
                assert.equal(await page.textContent(".tp-songs-more"), "+1199");
                await page.click(".tp-songs-more");
                const list = page.locator(".tp-songs");
                assert.match(await list.textContent(), /Tracks: 1200/);
                const [box, frame] = [await list.boundingBox(), await page.locator(panel).boundingBox()];
                assert.ok(box.x >= frame.x && box.x + box.width <= frame.x + frame.width);
                assert.ok(box.y + box.height <= frame.y + frame.height);
                // The last one can be reached.
                await page.waitForFunction(() => {
                    const el = document.querySelector(".tp-songs");
                    el.scrollTop = el.scrollHeight;
                    return /Song 1200/.test(el.lastChild.lastChild.textContent);
                });
                await page.keyboard.press("Escape");
                assert.equal(await list.count(), 0);
                assert.equal(await page.locator(panel).count(), 1);
            }
            assert.deepEqual(errors, []);
        }
    },

    "history filters and names": async (browser) => {
        for (const skin of ["slice", "piano"]) {
            const { page, errors } = await openMock(browser, {
                storage: { spicetify_track_purger_skin_v3: skin },
                setup: () => {
                    const day = 864e5;
                    const entry = (id, days, more) => ({
                        id,
                        timestamp: Date.now() - days * day,
                        track: { uri: `spotify:track:${id}`, name: id, artists: "Someone" },
                        removedFromPlaylists: [
                            { uri: "spotify:playlist:Gone", name: "Gone list", count: 1 },
                        ],
                        ...more,
                    });
                    const uris = Array.from({ length: 130 }, (_, i) => `spotify:track:old${i}`);
                    localStorage.setItem(
                        "spicetify_track_purger_history_v1",
                        JSON.stringify([
                            entry("Fresh", 0),
                            entry("Back", 3, { restored: true }),
                            entry("Many", 60, {
                                track: { name: "Many", artists: "Someone", uris },
                                cleanup: { kind: "versions" },
                            }),
                        ])
                    );
                    Spicetify.GraphQL = {
                        Definitions: { decorateContextTracks: {} },
                        Request: async (_, { uris }) => ({
                            data: {
                                tracks: uris.map((uri) => ({
                                    uri,
                                    name: uri.replace("spotify:track:old", "Lost song "),
                                    artists: { items: [{ profile: { name: "Band" } }] },
                                })),
                            },
                        }),
                    };
                },
            });
            await page.click("#tp-nowplaying-btn");
            await page.waitForSelector(panel);
            await page.click('.tp-panel [aria-label="History"]');
            const cards = page.locator(".tp-history-card");
            const have = (count) =>
                page.waitForFunction(
                    (n) => document.querySelectorAll(".tp-history-card").length === n,
                    count
                );
            const pick = async (menu, text) => {
                await page.click(`${menu} button`);
                await page.click(`.tp-menu-row:has-text("${text}")`);
            };
            await have(3);

            await pick(".tp-lists-filter", "Restored");
            await have(1);
            assert.match(await cards.first().textContent(), /Back/);
            assert.equal(await page.locator(".tp-history-back").count(), 1);
            await page.click(".tp-history-chosen .tp-pill");
            await have(3);
            await pick(".tp-when", "Last 7 days");
            await have(2);
            await page.click(".tp-history-chosen .tp-pill");
            await pick(".tp-sort", "Oldest first");
            assert.match(await cards.first().textContent(), /Versions130Lost song 0, /);

            // The details read the names they show, not only the first few of the card.
            await cards.first().locator(".tp-history-toggle").click();
            await page.click(".tp-history-more");
            await page.waitForFunction(() => {
                const all = [...document.querySelectorAll(".tp-history-song")];
                return all.length === 105 && all.every((el) => /Lost song/.test(el.textContent));
            });
            await cards.first().locator(".tp-history-toggle").click();

            // One of many tracks is found, also when it is in no playlist any more.
            await page.fill(".tp-search-input", "lost song 129");
            await have(1);
            assert.match(await cards.first().textContent(), /Versions130Lost song 129, /);
            await page.click(".tp-history-title");
            const songs = page.locator(".tp-history-song");
            assert.equal(await songs.count(), 5);
            assert.match(await songs.first().textContent(), /Lost song 129Band/);
            await page.click(".tp-history-more");
            assert.equal(await songs.count(), 105);
            assert.doesNotMatch(await page.textContent(".tp-history-details"), /Unknown/);
            await page.click(".tp-history-toggle");
            await page.fill(".tp-search-input", "");
            await have(3);

            // A record goes only after a yes.
            const ask = () => cards.first().locator(".tp-history-delete").click();
            await cards.first().locator(".tp-history-toggle").click();
            await ask();
            await have(3);
            await page.click('.tp-history-ask button:has-text("No")');
            assert.equal(await page.locator(".tp-history-ask").count(), 0);
            await have(3);
            await ask();
            await page.click(".tp-history-ask .tp-btn-danger");
            await have(2);
            assert.deepEqual(errors, []);
        }
    },

    "a new playlist": async (browser) => {
        for (const skin of ["slice", "piano"]) {
            const { page, errors } = await openMock(browser, {
                storage: { spicetify_track_purger_skin_v3: skin },
            });
            const size = (name) => page.evaluate((n) => mock.playlists[n]?.items.length, name);
            await page.waitForFunction((s) => document.querySelector(s).textContent === "6", badge);
            await page.click(badge);
            await page.click(".tp-ticks-open");
            await page.click(".tp-new-row");
            await page.keyboard.type("Nope");
            await page.keyboard.press("Escape");
            assert.equal(await page.locator(panel).count(), 1);
            await page.click(".tp-new-row");
            await page.keyboard.type("First");
            await page.keyboard.press("Enter");
            assert.match(await page.textContent('.tp-tick:has-text("First")'), /Will be added/);
            // From the search, only with the keyboard.
            await page.keyboard.type("Second");
            await page.keyboard.press("Enter");
            assert.equal(await page.textContent(".tp-ticks-save"), "Save: +2");
            assert.equal(await size("First"), undefined, "nothing before Save");

            // It cannot be made, and the next try works.
            await page.evaluate(() => (mock.failCreate = true));
            await page.click(".tp-ticks-save");
            await page.waitForFunction(() => /Could not add/.test(document.querySelector(".tp-ticks-note")?.textContent));
            await page.evaluate(() => (mock.failCreate = false));
            await page.click(".tp-ticks-save");
            await page.waitForSelector(".tp-ticks-undo:enabled");
            assert.deepEqual([await size("First"), await size("Second")], [1, 1]);
            assert.equal(await page.getAttribute('.tp-tick:has-text("First")', "aria-selected"), "true");
            await page.click(".tp-ticks-undo");
            await page.waitForFunction(() => /undone/.test(document.querySelector(".tp-ticks-note")?.textContent));
            assert.deepEqual([await size("First"), await size("Second")], [0, 0]);

            // Move the song from everywhere to a new one.
            await page.click(".tp-back");
            await page.click(".tp-move");
            await page.fill(".tp-search-input", "Third");
            await page.keyboard.press("Enter");
            assert.match(await page.textContent(".tp-move"), /Moves to Third/);
            if (skin === "slice") {
                await page.focus(".tps-knob");
                await page.keyboard.press("Enter");
                await page.waitForSelector(".tps-note");
            } else {
                await page.click(".tp-btn-danger");
                await page.click(".tp-sure-yes");
                await page.waitForSelector(".tp-result");
            }
            assert.equal(await size("Third"), 1);
            const left = Object.values(await count(page)).reduce((sum, n) => sum + n, 0);
            assert.equal(left, 1);
            assert.deepEqual(errors, []);
        }
    },

    "size and place": async (browser) => {
        for (const skin of ["slice", "piano"]) {
            const big = { width: 1300, height: 900 };
            const { page, errors } = await openMock(browser, {
                storage: { spicetify_track_purger_skin_v3: skin },
                viewport: big,
            });
            const box = async () => {
                const { x, y, width, height } = await page.locator(panel).boundingBox();
                return [x, y, width, height].map(Math.round);
            };
            const resize = async (size) => {
                await page.setViewportSize(size);
                await page.waitForTimeout(300);
            };
            await page.click(badge);
            await page.waitForTimeout(400);
            const first = await box();
            // The list of shortcuts leaves the panel as it is.
            await page.click('.tp-panel [aria-label="Settings"]');
            await page.click('[data-topic="controls"]');
            await page.click('.tp-setting:has-text("All shortcuts")');
            await page.waitForTimeout(300);
            assert.deepEqual(await box(), first);
            await page.click(".tp-guide .tp-btn");

            // A smaller window and back.
            await resize({ width: 420, height: 380 });
            const [x, y, width, height] = await box();
            assert.ok(x >= 9 && y >= 9 && x + width <= 411 && y + height <= 371);
            await resize(big);
            assert.deepEqual(await box(), first);

            // Moved to the right: it keeps its distance from there.
            await page.mouse.move(first[0] + 200, first[1] + (skin === "slice" ? 80 : 30));
            await page.mouse.down();
            await page.mouse.move(1200, 200, { steps: 4 });
            await page.mouse.up();
            const moved = await box();
            assert.ok(moved[0] > first[0] + 300);
            await resize({ width: 500, height: 500 });
            await resize(big);
            assert.deepEqual(await box(), moved);
            await resize({ width: 1500, height: 900 });
            assert.equal((await box())[0], moved[0] + 200);
            assert.deepEqual(errors, []);
        }
    },

    "a track that is nowhere": async (browser) => {
        for (const skin of ["slice", "piano"]) {
            const { page, errors } = await openMock(browser, {
                storage: { spicetify_track_purger_skin_v3: skin },
                setup: () => {
                    mock.liked = false;
                    const { uri } = mock.playlists["Kitchen dance floor"].items[0];
                    for (const pl of Object.values(mock.playlists)) {
                        pl.items = pl.items.filter((it) => it.uri !== uri);
                    }
                },
            });
            await page.click(badge);
            await page.click(".tp-empty-add");
            await page.click('.tp-tick:has-text("Kitchen")');
            await page.click(".tp-ticks-save");
            await page.waitForSelector(".tp-ticks-undo:enabled");
            await page.click(".tp-back");
            await page.waitForSelector('[role="checkbox"]:has-text("Kitchen")');
            assert.equal(await page.locator(".tp-empty-add").count(), 0);
            assert.deepEqual(errors, []);
        }
    },

    "tick boxes with many playlists": async (browser) => {
        const { page, errors } = await openMock(browser, {
            setup: () => {
                for (let i = 0; i < 1500; i++) {
                    mock.playlists[`Mix ${i}`] = { art: "gym", items: [] };
                }
            },
        });
        await page.waitForFunction((s) => document.querySelector(s).textContent === "6", badge);
        const uri = "spotify:track:GLASSHARBOUR";
        await page.evaluate((u) => mock.menus.ticks.onClick([u]), uri);
        await page.waitForSelector(".tp-ticks");
        // From a key to the drawn list.
        const time = await page.evaluate(async () => {
            const input = document.querySelector(".tp-search-input");
            const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
            let worst = 0;
            for (const text of ["m", "mi", "mix", "mix 1", "mix 14", "mix 149", "mix 1499"]) {
                const start = performance.now();
                set.call(input, text);
                input.dispatchEvent(new Event("input", { bubbles: true }));
                document.body.offsetHeight;
                worst = Math.max(worst, performance.now() - start);
                await new Promise(requestAnimationFrame);
            }
            return worst;
        });
        console.log(`     slowest filter step with 1500 playlists: ${Math.round(time)} ms`);
        assert.ok(time < 300, `${time} ms`);
        assert.equal(await page.locator(".tp-tick").count(), 1);
        await page.keyboard.press("Enter");
        await page.click(".tp-ticks-save");
        await page.waitForSelector(".tp-ticks-undo:enabled");
        assert.equal(await page.evaluate(() => mock.playlists["Mix 1499"].items.length), 1);
        assert.deepEqual(errors, []);
    },

    "what is new": async (browser) => {
        const versions = (page) => page.locator(".tp-news h3").evaluateAll((all) =>
            all.map((el) => el.firstChild.textContent)
        );
        const all = ["1.8.1", "1.8.0", "1.7.0", "1.6.2", "1.6.1", "1.6.0", "1.5.2", "1.5.1", "1.5.0", "1.4.0", "1.3.0", "1.2.0", "1.1.0", "1.0.1", "1.0.0"];
        const newer = (version) => all.slice(0, all.indexOf(version));
        const update = { who_added_this_update_v1: "{}" };
        // null: from a time when the version was not written down.
        for (const [before, storage, seen] of [
            [null, {}, newer("1.0.0")],
            [null, update, newer("1.1.0")],
            ["1.2.0", {}, newer("1.2.0")],
        ]) {
            const { page, errors, context } = await openMock(browser, { before, storage });
            await page.waitForSelector(".tp-news");
            assert.deepEqual(await versions(page), seen);
            const text = await page.textContent(".tp-news-head");
            assert.ok(text.includes(before ? `Updated from ${before} to ${all[0]}` : `Version ${all[0]}`));
            await page.click(".tp-news .tp-btn");
            await page.waitForSelector(panel, { state: "detached" });

            // Only once. After that it is in the settings, with every version.
            const next = await openMock(browser, { context, before: null });
            await next.page.waitForTimeout(1900);
            assert.equal(await next.page.locator(panel).count(), 0);
            await next.page.click(badge);
            await next.page.click('.tps [aria-label="Settings"]');
            await next.page.click('[data-topic="about"]');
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
        await page.click(".tp-history-card .tp-history-undo");
        await page.waitForSelector(".tp-history-restored");
        assert.equal((await count(page)).Unrelated, 1);
        assert.deepEqual(errors, []);
    },
    "names of the rail are above the page": async (browser) => {
        const { page, errors } = await openMock(browser, { storage: classic });
        await page.click(badge);
        await page.waitForSelector(".tp-row");
        // Lets the pointer find the names, which it normally goes through.
        await page.addStyleTag({
            content: ".tp-side-btn::after { pointer-events: auto !important; }",
        });
        for (const key of ["1", "2", "3", "4", "5", "6", "7"]) {
            await page.click(`.tp-sidebar [data-key="${key}"]`);
            await page.waitForTimeout(150);
            const hidden = await page.$$eval(".tp-side-btn[data-tooltip]", (buttons) =>
                buttons
                    .filter((el) => {
                        const box = el.getBoundingClientRect();
                        const width = parseFloat(getComputedStyle(el, "::after").width);
                        return [14, 14 + width].some(
                            (x) =>
                                document.elementFromPoint(
                                    box.right + x,
                                    box.top + box.height / 2
                                ) !== el
                        );
                    })
                    .map((el) => el.dataset.tooltip)
            );
            assert.deepEqual(hidden, [], `page ${key}`);
        }
        assert.deepEqual(errors, []);
    },
    "the scrollbar does not resize the panel": async () => {
        const browser = await launch({ scrollbars: true });
        for (const storage of [{}, classic]) {
            const { page, errors } = await openMock(browser, {
                storage,
                setup: () => {
                    for (let i = 0; i < 60; i++)
                        mock.playlists[`Mix ${i}`] = { art: "gym", items: [mock.current] };
                },
            });
            await page.click(badge);
            await page.waitForSelector(".tps-strip, .tp-row");
            await page.$eval(panel, (el) => Promise.all(el.getAnimations().map((a) => a.finished)));
            for (const open of [null, '[data-key="2"]', '[data-key="7"]']) {
                if (open) await page.click(open);
                const list = page
                    .locator(".tps-list, .tp-main > .tp-scroll, .tp-settings-body")
                    .first();
                // Whatever is above fades out below the header, on every page.
                const fade = () =>
                    list.evaluate((el) => getComputedStyle(el).getPropertyValue("--fade-top"));
                await list.evaluate((el) => (el.scrollTop = 40));
                await page.waitForSelector("[data-scrolled]");
                assert.equal(await fade(), "7px");
                await list.evaluate((el) => (el.scrollTop = 0));
                await page.waitForSelector("[data-scrolled]", { state: "detached" });
                assert.equal(await fade(), "0px");
                const box = await list.boundingBox();
                const before = await page.locator(panel).boundingBox();
                // Every pixel of the scrollbar belongs to the list, down to its end.
                const hits = await list.evaluate((el) => {
                    const { right, top, bottom } = el.getBoundingClientRect();
                    const at = (x, y) => el === document.elementFromPoint(right - x, y);
                    return [1, 5, 9].flatMap((x) => [at(x, top + 20), at(x, bottom - 16)]);
                });
                assert.ok(hits.every(Boolean), `${open}: ${hits}`);
                const x = box.x + box.width - 2;
                await page.mouse.move(x, box.y + 12);
                await page.mouse.down();
                await page.mouse.move(x + 15, box.y + 90, { steps: 4 });
                await page.mouse.up();
                assert.ok((await list.evaluate((el) => el.scrollTop)) > 0, `${open} scrolls`);
                assert.deepEqual(await page.locator(panel).boundingBox(), before);
            }
            assert.deepEqual(errors, []);
        }
        await browser.close();
    },
    "a panel that was closed by accident": async (browser) => {
        const { page, errors, context } = await openMock(browser, { resume: true });
        const shown = () => page.waitForSelector(".tp-panel", { state: "visible" });
        const hidden = () => page.waitForSelector(".tp-panel", { state: "hidden" });
        // An open playlist with a search and a ticked song. However it closes, it comes back.
        await page.click(badge);
        await page.click('[data-key="2"]');
        await page.click('.tp-pl[aria-label="Road trip 2026"]');
        await page.fill(".tp-search-input", "a");
        await page.click(".tp-tidy .tps-strip");
        const look = () =>
            page.evaluate(() => [
                document.querySelector(".tp-title").textContent,
                document.querySelector(".tp-search-input").value,
                document.querySelectorAll('.tp-tidy [aria-checked="true"]').length,
            ]);
        const before = await look();
        assert.equal(before[2], 1);
        for (const [close, open] of [
            [() => page.keyboard.press("Escape"), () => page.keyboard.press("t")],
            [() => page.click('.tp-panel [aria-label="Close"]'), () => page.click(badge)],
            [() => page.mouse.click(5, 5), () => page.click(badge)],
            // The panel can lie over the badge in this small window.
            [() => page.dispatchEvent(badge, "click"), () => page.click(badge)],
        ]) {
            await close();
            await hidden();
            assert.equal(
                await page.evaluate(() => document.querySelector(".tp-panel").contains(document.activeElement)),
                false
            );
            await open();
            await shown();
            assert.deepEqual(await look(), before);
            await page.waitForTimeout(100); // clicks next to it only count from here on
        }
        // Asked for something else: a new panel.
        await page.keyboard.press("Escape");
        await hidden();
        await page.keyboard.press("Shift+T");
        await page.waitForSelector(".tp-ticks");
        // The page of a song does not come back once another one plays.
        await page.click('[data-key="1"]');
        await page.waitForSelector(".tps-knob");
        await page.locator(".tps-strip").first().click();
        const ticked = () => page.locator('.tps-list [aria-checked="true"]').count();
        const left = await ticked();
        const song = await page.textContent(".tps-title");
        await page.keyboard.press("Escape");
        await hidden();
        await page.click(badge);
        await shown();
        assert.equal(await ticked(), left);
        await page.keyboard.press("Escape");
        await hidden();
        await page.evaluate(() => {
            window.first = Spicetify.Player.data;
            Spicetify.Player.data = { item: { ...mock.current, uri: "spotify:track:GLASSHARBOUR", name: "Glass Harbour" } };
        });
        await page.click(badge);
        await page.waitForFunction((song) => document.querySelector(".tps-title")?.textContent !== song, song);
        await page.keyboard.press("Escape");
        await page.evaluate(() => (Spicetify.Player.data = window.first));
        await page.click(badge);
        await page.waitForFunction((song) => document.querySelector(".tps-title")?.textContent === song, song);
        // A removal that ends while the panel is closed is still reported.
        await page.focus(".tps-knob");
        await page.keyboard.press("Enter");
        await page.keyboard.press("Escape");
        await page.waitForFunction(() => mock.notifications.some(({ text }) => /Removed|removed/.test(text)));
        await page.click(badge);
        await page.waitForSelector(".tps-note");
        // Undone, and closed with the button for it: nothing waits.
        await page.focus(".tps-knob");
        await page.keyboard.press("Enter");
        await page.click(".tps-close");
        await page.waitForSelector(".tp-panel", { state: "detached" });
        // After a while it is gone.
        await page.click(badge);
        await page.click('[data-key="7"]');
        await page.clock.install();
        await page.keyboard.press("Escape");
        await hidden();
        await page.clock.fastForward(16000);
        await page.waitForSelector(".tp-panel", { state: "detached" });
        assert.deepEqual(errors, []);
        // Switched off, nothing waits.
        const off = await openMock(browser, { context, resume: true });
        await off.page.click(badge);
        await off.page.click('[data-key="7"]');
        await off.page.click('[data-topic="controls"]');
        await off.page.click('.tp-setting:has-text("Pick up where you left off") .tp-switch');
        await off.page.keyboard.press("Escape");
        await off.page.waitForSelector(".tp-panel", { state: "detached" });
        assert.deepEqual(off.errors, []);
    },
    "the tabs of the settings": async (browser) => {
        for (const [skin, width] of [["slice", 420], ["slice", 340], ["piano", 320], ["native", 460]]) {
            const { page, errors } = await openMock(browser, {
                storage: { spicetify_track_purger_skin_v3: skin },
            });
            await page.click(badge);
            await page.click('[data-key="7"]');
            await page.$eval(panel, (el, width) => (el.style.width = `${width}px`), width);
            for (const id of ["about", "playlists", "controls", "look"]) {
                await page.click(`[data-topic="${id}"]`);
                // The mark ends up behind the open tab, and its name is not cut.
                await page.waitForFunction((id) => {
                    const tabs = document.querySelector(".tp-pages");
                    const tab = tabs.querySelector(`[data-topic="${id}"]`);
                    const { width, transform } = getComputedStyle(tabs, "::before");
                    const name = tab.lastElementChild;
                    return (
                        Math.abs(parseFloat(width) - tab.offsetWidth) < 1 &&
                        Math.abs(new DOMMatrix(transform).e - tab.offsetLeft) < 1 &&
                        name.scrollWidth <= name.clientWidth + 1 &&
                        tabs.scrollWidth <= tabs.clientWidth
                    );
                }, id);
            }
            // The list only fades out under them once it is scrolled.
            const body = page.locator(".tp-settings-body");
            const fades = () => body.evaluate((el) => getComputedStyle(el).getPropertyValue("--fade-top") !== "0px");
            assert.equal(await fades(), false);
            await body.evaluate((el) => (el.scrollTop = 80));
            await page.waitForSelector(".tp-settings-body[data-scrolled]");
            assert.equal(await fades(), true);
            // Below: the version, and the way to the form. All of it fits.
            assert.equal(
                await page.$eval(".tp-footer", (el) => el.scrollWidth <= el.clientWidth),
                true
            );
            await page.click(".tp-foot-version");
            await page.waitForSelector('.tp-foot-version:enabled:has-text("Could not check")');
            await page.click(".tp-foot-report");
            await page.waitForFunction(() => {
                const { activeElement: text } = document;
                if (!text.matches(".tp-feedback textarea")) return false;
                const box = document.querySelector(".tp-settings-body").getBoundingClientRect();
                const { top, bottom } = text.getBoundingClientRect();
                return top >= box.top && bottom <= box.bottom;
            });
            assert.deepEqual(errors, []);
        }
    },
    "a click on the cover of a song": async (browser) => {
        const GLASS = "spotify:track:GLASSHARBOUR";
        // [setting, what was opened and played after each click]
        const cases = {
            twice: [[1, []], [1, [GLASS]], [1, [GLASS, "toggle"]]],
            open: [[1, []], [2, []]],
            both: [[1, [GLASS]], [2, [GLASS]]],
            play: [[0, [GLASS]], [0, [GLASS, "toggle"]], [0, [GLASS, "toggle", "toggle"]]],
        };
        await Promise.all(
            Object.entries(cases).map(async ([mode, clicks]) => {
                const { page, errors } = await openMock(browser);
                const cover = async (row) => {
                    await page.evaluate(() => {
                        mock.pages.length = mock.played.length = 0;
                        mock.playing = false;
                        Spicetify.Player.data = { item: mock.current };
                    });
                    for (const [opened, played] of clicks) {
                        await page.click(`${row} .tps-art`);
                        await page.waitForFunction(
                            ([opened, played]) =>
                                mock.pages.length === opened && mock.played.join() === played,
                            [opened, played.join()]
                        );
                    }
                };
                await page.click(badge);
                await page.waitForSelector(".tps-knob");
                await page.click('[data-key="7"]');
                await page.click('[data-topic="controls"]');
                const options = page.locator(".tp-choices [role=radio]");
                assert.equal(await options.first().getAttribute("aria-checked"), "true");
                await options.nth(Object.keys(cases).indexOf(mode)).click();
                await page.click('[data-key="3"]');
                await cover(".tp-most-row:nth-child(2)");
                assert.equal(
                    await page.locator(".tp-most-row:nth-child(2).tp-most-playing").count(),
                    mode === "play" ? 1 : 0,
                    "the button only stays while it plays"
                );
                // The same in an open playlist, where it opens at its place.
                await page.click('[data-key="2"]');
                await page.click('.tp-pl[aria-label="Road trip 2026"]');
                await cover('.tps-strip:has-text("Glass Harbour")');
                if (clicks[0][0])
                    assert.match(
                        await page.evaluate(() => mock.pages[0]),
                        /^\/playlist\/Roadtrip2026\?highlight=/
                    );
                assert.deepEqual(errors, []);
            })
        );
    },
    // Only the rows near the part in sight are in the page, however long the list is.
    "long lists stay light": async (browser) => {
        for (const storage of [{}, classic]) {
            const { page, errors } = await openMock(browser, {
                storage,
                setup: () => {
                    const base = mock.playlists.Unrelated.items[0];
                    const items = (list) =>
                        Array.from({ length: 1500 }, (_, i) => ({
                            ...base,
                            uri: `spotify:track:long${i}`,
                            uid: `${list}-${i}`,
                            name: `Song ${String(i).padStart(4, "0")}`,
                            artists: [{ name: `Artist ${i}` }],
                        }));
                    mock.playlists["Long one"] = { art: "gym", items: items("a") };
                    mock.playlists["Long two"] = { art: "road", items: items("b") };
                    const entry = (i) => ({
                        id: `e${i}`,
                        timestamp: Date.now() - i * 6e6,
                        track: { uri: `spotify:track:long${i}`, name: `Song ${i}`, artists: "A" },
                        removedFromPlaylists: [
                            { uri: "spotify:playlist:Longone", id: "a", name: "Long one", count: 1, runs: [] },
                        ],
                    });
                    localStorage.setItem(
                        "spicetify_track_purger_history_v1",
                        JSON.stringify(Array.from({ length: 90 }, (_, i) => entry(i)))
                    );
                },
            });
            await page.click(badge);
            const scroll = (to) =>
                page.$eval(".tp-scroll", (el, to) => (el.scrollTop = to ?? el.scrollHeight), to);
            const count = (row) => page.locator(row).count();
            // Nothing is empty where the list is seen.
            const filled = (row) =>
                page.waitForFunction((row) => {
                    const box = document.querySelector(".tp-scroll").getBoundingClientRect();
                    return [0.1, 0.5, 0.9].every((part) =>
                        document
                            .elementsFromPoint(box.left + 60, box.top + box.height * part)
                            .some((el) => el.closest(row))
                    );
                }, row);
            const row = ".tp-most-row";
            await page.click('[aria-label="Most saved"]');
            for (const view of ["list", "grid"]) {
                await page.waitForSelector(row);
                await scroll();
                // The last one is there, and the first one has left the page.
                await page.waitForSelector(`${row}[aria-label^="1502."]`);
                await page.waitForFunction(
                    () => !document.querySelector('.tp-most-row[aria-label^="1."]')
                );
                assert.ok((await count(row)) < 150, `${view}: ${await count(row)}`);
                await scroll(30000);
                await filled(row);
                assert.ok((await count(row)) < 150, `${view}: ${await count(row)}`);
                if (view === "list") await page.click('[aria-label="Show as grid"]');
            }
            await page.click('[aria-label="Show as list"]');
            // Back from the page of a song the list is where it was.
            await scroll(50000);
            await filled(row);
            const seen = () =>
                page.evaluate(() => {
                    const box = document.querySelector(".tp-scroll").getBoundingClientRect();
                    const at = document.elementFromPoint(box.left + 60, box.top + box.height / 2);
                    return at.closest(".tp-most-row")?.ariaLabel;
                });
            const before = await seen();
            assert.ok(before);
            await page.locator(`${row}[aria-label="${before}"] .tp-most-rank`).click();
            await page.waitForSelector(".tp-main:not(.tp-most)");
            await page.click('[data-key="3"]');
            await page.waitForSelector(row);
            assert.equal(await seen(), before);

            // The page of one playlist: all of it, without a button for more.
            await page.click('.tp-panel [aria-label="Playlists"]');
            await page.click('.tp-pl[aria-label="Long one"]');
            const strip = ".tp-tidy .tps-strip";
            await page.waitForSelector(strip);
            await page.locator(strip).first().click();
            await scroll();
            await page.waitForSelector('.tp-item-name:has-text("Song 1499")');
            assert.ok((await count(strip)) < 150);
            // The tick is still there after its row was away.
            await page.locator(strip).last().click();
            await scroll(0);
            await page.waitForSelector('.tp-item-name:has-text("Song 0000")');
            await page.waitForFunction(
                () => document.querySelector(".tp-tidy .tps-strip").ariaChecked === "true"
            );

            // An open entry of the history stays open.
            await page.click('.tp-panel [aria-label="History"]');
            await page.locator(".tp-history-toggle").first().click();
            await page.waitForSelector(".tp-history-details");
            await page.evaluate(() => document.activeElement.blur());
            await scroll();
            await page.waitForFunction(() => !document.querySelector(".tp-history-details"));
            await scroll(0);
            await page.waitForSelector(".tp-history-details");
            assert.deepEqual(errors, []);
            await page.close();
        }
    },
    "ignored playlists": async (browser) => {
        const uri = (name) => `spotify:playlist:${name.replace(/\W/g, "")}`;
        for (const storage of [{}, classic]) {
            const first = await openMock(browser, { storage, resume: true });
            let { page } = first;
            const label = () => page.$eval("#tp-nowplaying-btn", (el) => el.textContent.trim());
            const tab = (name) => page.click(`.tp-title-tabs [aria-label="${name}"]`);
            await page.click(badge);
            await page.waitForSelector(".tp-panel");
            const before = await label();
            await page.click('.tp-panel [aria-label="Playlists"]');
            await page.waitForSelector(".tp-pl");
            // Liked Songs has its own switches.
            assert.equal(await page.locator('.tp-pl[aria-label="Liked Songs"] .tp-ignore').count(), 0);
            // With the mouse, and with the key: the next card has the focus then.
            await page.hover('.tp-pl[aria-label="Gym rotation"]');
            await page.click('.tp-pl[aria-label="Gym rotation"] .tp-ignore');
            // The first time the panel says what it means. Escape only closes that.
            const note = ".tp-ignored-note";
            await page.waitForSelector(`${note}:has-text("Gym rotation")`);
            await page.keyboard.press("i"); // nothing behind it hears a key
            assert.equal(await page.evaluate(() => mock.notifications.length), 0);
            if (storage === classic) await page.keyboard.press("Escape");
            else await page.click(`${note} .tp-btn`);
            assert.equal(await page.locator(note).count(), 0);
            assert.equal(await page.locator(".tp-panel").count(), 1);
            await page.focus('.tp-pl[aria-label="Rainy Sunday"]');
            await page.keyboard.press("i");
            assert.equal(await page.locator(".tp-pl").count(), 5);
            assert.equal(
                await page.evaluate(() => document.activeElement.ariaLabel),
                "Road trip 2026"
            );
            assert.equal(await page.locator(note).count(), 0, "only once");
            // The badge counts two less.
            await page.waitForFunction(
                ([id, old]) => +document.querySelector(id).textContent.trim() === old - 2,
                ["#tp-nowplaying-btn", +before]
            );

            // Nowhere: song page, tick boxes, ranking, cleanup, search bar, menu of Spotify.
            const seen = async () => {
                const text = await page.$eval(".tp-panel", (el) => el.innerHTML);
                return /Gym rotation|Rainy Sunday/.test(text);
            };
            await page.click('[data-key="1"]');
            await page.waitForSelector('[role="checkbox"]:has-text("Road trip 2026")');
            assert.equal(await seen(), false);
            await page.click('[data-key="3"]');
            await page.waitForSelector(".tp-most-row");
            assert.match(
                await page.locator(".tp-most-row").first().getAttribute("aria-label"),
                /Playlists: 3$/
            );
            assert.equal(await seen(), false);
            await page.click('[data-key="4"]');
            await page.waitForTimeout(100);
            assert.equal(await seen(), false);

            // After a restart too, and they are not even read.
            ({ page } = await openMock(browser, { context: first.context }));
            await page.click(badge);
            await page.waitForSelector(".tp-panel");
            const reads = await page.evaluate(() => JSON.stringify(mock.reads));
            assert.ok(!reads.includes(uri("Gym rotation")) && !reads.includes("Gym rotation"));

            // The settings name them and lead to the list, where they come back.
            await page.click('[data-key="7"]');
            await page.click('[data-topic="playlists"]');
            assert.match(await page.textContent(".tp-ignored-row"), /Gym rotation, Rainy Sunday2/);
            await page.click(".tp-ignored-row");
            assert.equal(await page.locator(".tp-pl-ignored").count(), 2);
            await page.click('.tp-pl-ignored[aria-label="Gym rotation"] .tp-ignore');
            await page.focus('.tp-pl-ignored[aria-label="Rainy Sunday"]');
            await page.keyboard.press("i");
            await page.waitForSelector('.tp-empty:has-text("No playlist is ignored")');
            await tab("Playlists");
            await page.waitForSelector('.tp-pl[aria-label="Gym rotation"]');
            await page.waitForSelector('.tp-pl[aria-label="Rainy Sunday"]');
            await page.waitForFunction(
                ([id, old]) => document.querySelector(id).textContent.trim() === old,
                ["#tp-nowplaying-btn", before]
            );
            assert.deepEqual(first.errors, []);
        }
    },
    "songs in the most playlists": async (browser) => {
        for (const storage of [{}, classic]) {
            const { page, errors } = await openMock(browser, { storage });
            await page.click(badge);
            await page.click('[aria-label="Most saved"]');
            const rows = page.locator(".tp-most-row");
            await rows.first().waitFor();
            const read = () => rows.evaluateAll((all) => all.map((row) => row.ariaLabel));
            assert.deepEqual(await read(), [
                "1. Paper Lanterns, Mira Okafor. Playlists: 5",
                "2. Glass Harbour, The Low Tide. Playlists: 4",
            ]);
            // The place stays the same in a search.
            await page.keyboard.press("/");
            await page.keyboard.type("glass");
            assert.deepEqual((await read()).length, 1);
            assert.match((await read())[0], /^2\. /);
            // A song opens its own page, and the list is still there afterwards.
            await page.keyboard.press("ArrowDown");
            await page.keyboard.press("Enter");
            await page.waitForSelector('.tp-main:not(.tp-most) >> text="Glass Harbour"');
            await page.click('[data-key="3"]');
            await rows.first().waitFor();
            assert.equal((await read()).length, 1);
            // The search knows the playlists too.
            await page.fill(".tp-search-input", "gym");
            assert.deepEqual((await read()).length, 1);
            assert.match((await read())[0], /Paper Lanterns/);
            await page.fill(".tp-search-input", "");
            // A small cover opens its playlist, not the page of the song.
            assert.equal(await rows.first().locator(".tp-covers button").count(), 5);
            await page.click('.tp-covers [aria-label="Gym rotation"]');
            await page.waitForFunction(() => /Gymrotation/.test(mock.pages.at(-1)));
            assert.equal(await page.locator(".tp-most").count(), 1);
            // Under the pointer it is large, with its name.
            await page.hover('.tp-covers [aria-label="Road trip 2026"]');
            assert.equal(await page.textContent(".tp-peek"), "Road trip 2026Tracks: 3");
            await page.hover(".tp-search-input");
            assert.equal(await page.locator(".tp-peek").count(), 0);
            // Liked Songs as one more, with its cover first
            await page.click(".tp-most-switch");
            await page.waitForFunction(() =>
                /Playlists: 6$/.test(document.querySelector(".tp-most-row")?.ariaLabel)
            );
            assert.match((await read())[1], /Playlists: 4$/);
            const first = rows.first().locator(".tp-covers button");
            assert.equal(await first.count(), 6);
            assert.equal(await first.first().getAttribute("aria-label"), "Liked Songs");
            await page.click(".tp-most-switch");
            assert.match((await read())[0], /Playlists: 5$/);
            // Locked playlists only have a switch when there are some.
            assert.equal(await page.locator(".tp-most-switch").count(), 1);
            await page.click('.tp-panel [aria-label="Playlists"]');
            await page.focus('.tp-pl[aria-label="Gym rotation"]');
            await page.keyboard.press("p");
            await page.click('[data-key="3"]');
            await page.click('.tp-most-switch:has-text("Hide locked")');
            assert.match((await read())[0], /Glass Harbour.*Playlists: 4$/);
            assert.match((await read())[1], /Paper Lanterns.*Playlists: 4$/);
            await page.click('.tp-most-switch:has-text("Hide locked")');
            assert.match((await read())[0], /Playlists: 5$/);
            // Filters, order and grid
            const pick = async (menu, name) => {
                await page.click(`${menu} > button`);
                await page.click(`.tp-menu-row:has-text("${name}")`);
            };
            await pick(".tp-lists-filter", "In 5 or more");
            assert.equal((await read()).length, 1);
            await pick(".tp-lists-filter", "Not in Liked");
            await page.waitForFunction(
                () => /^2\. Glass/.test(document.querySelector(".tp-most-row")?.ariaLabel)
            );
            assert.equal((await read()).length, 1);
            await pick(".tp-lists-filter", "All tracks");
            await pick(".tp-sort", "Title");
            assert.match((await read())[0], /^2\. Glass/);
            await page.click('[aria-label="Show as grid"]');
            assert.equal(await page.locator(".tp-most-grid .tp-most-row").count(), 2);
            assert.deepEqual(errors, []);
        }
    },
};

(async () => {
    const browser = await launch();
    try {
        // A few at a time: with all of them at once, the animations fall behind.
        // Names on the command line run only those.
        const only = process.argv.slice(2);
        const chosen = Object.entries(scenarios).filter(
            ([name]) => only.length === 0 || only.includes(name)
        );
        // These measure time, so they run alone at the end.
        const measured = [
            "a very large library",
            "bin animation",
            "tick boxes with many playlists",
        ];
        const queue = chosen.filter(([name]) => !measured.includes(name));
        const alone = chosen.filter(([name]) => measured.includes(name));
        const work = async (queue) => {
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
        await Promise.all(Array.from({ length: 6 }, () => work(queue)));
        await work(alone);
    } finally {
        await browser.close();
    }
})();
