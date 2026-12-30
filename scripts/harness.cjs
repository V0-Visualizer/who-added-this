// Opens Who Added This?! against mock-spotify.js in a real browser.
const fs = require("node:fs");
const path = require("node:path");
const { createRequire } = require("node:module");

// Set TP_MODULES to use packages installed outside the repo.
const load = createRequire(
    path.join(process.env.TP_MODULES || path.join(__dirname, ".."), "noop.js")
);
const { chromium } = load("playwright");
const umd = (pkg) =>
    fs.readFileSync(
        path.join(
            path.dirname(load.resolve(`${pkg}/package.json`)),
            `umd/${pkg}.production.min.js`
        ),
        "utf8"
    );
const local = (file) => fs.readFileSync(path.join(__dirname, file), "utf8");

// scrollbars: show them, which Playwright does not by itself.
async function launch({ scrollbars = false } = {}) {
    return chromium.launch({
        executablePath: process.env.TP_CHROMIUM || undefined,
        ignoreDefaultArgs: scrollbars ? ["--hide-scrollbars"] : [],
    });
}

async function openMock(
    browser,
    { setup, storage = {}, viewport, context, guide = false, before, release, src, starts = true, resume = false, ...options } = {}
) {
    // Pass a context to act as the next start of the same Spotify.
    context ??= await browser.newContext({
        viewport: viewport || { width: 760, height: 560 },
        ...options,
    });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));

    // localStorage needs a real origin, so serve a blank page.
    await page.route("https://mock.test/", (route) =>
        route.fulfill({
            contentType: "text/html",
            body: "<!doctype html><html><body></body></html>",
        })
    );
    // release: what GitHub answers. Without one it cannot be reached.
    await page.route("https://api.github.com/**", (route) =>
        release
            ? route.fulfill({ json: release, headers: { "access-control-allow-origin": "*" } })
            : route.abort()
    );
    await page.goto("https://mock.test/");
    await page.evaluate((data) => {
        for (const [key, value] of Object.entries(data)) localStorage.setItem(key, value);
    }, storage);
    // Most tests want a new panel each time. resume: true leaves it as it is for users.
    if (!resume && !process.env.TP_RESUME) {
        await page.evaluate(() => {
            const key = "spicetify_track_purger_prefs_v1";
            const saved = JSON.parse(localStorage.getItem(key) || "{}");
            localStorage.setItem(key, JSON.stringify({ resumePanel: false, ...saved }));
        });
    }
    // The first start opens the shortcuts by itself.
    if (!guide) {
        await page.evaluate(() => localStorage.setItem("spicetify_track_purger_guide_v1", "1"));
    }
    // before: the version that ran here last. A new one shows what has changed.
    if (!guide && before !== null) {
        await page.evaluate(
            (version) => localStorage.setItem("spicetify_track_purger_version_v1", version),
            before || "99.0.0"
        );
    }
    await page.addScriptTag({ content: umd("react") });
    await page.addScriptTag({ content: umd("react-dom") });
    await page.addScriptTag({ content: local("mock-spotify.js") });
    if (setup) await page.evaluate(setup);
    // src: load it from there, like Marketplace does.
    const content = local("../who-added-this.js");
    if (src) {
        await page.route(src, (route) =>
            route.fulfill({ contentType: "text/javascript; charset=utf-8", body: content })
        );
    }
    await page.addScriptTag(src ? { url: src } : { content });
    // starts: false for a Spotify it cannot start in.
    if (starts) await page.waitForSelector("#tp-nowplaying-btn");
    return { page, errors, context };
}

module.exports = { launch, openMock };
