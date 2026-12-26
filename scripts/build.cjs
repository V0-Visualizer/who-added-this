// Puts src/ together into who-added-this.js, the one file that Spicetify loads.
// --check only says whether that file is up to date.
const fs = require("node:fs");
const path = require("node:path");
const { buildSync } = require("esbuild");

const root = path.join(__dirname, "..");
const target = path.join(root, "who-added-this.js");
const [, version] = fs
    .readFileSync(path.join(root, "src/constants.js"), "utf8")
    .match(/VERSION = "([\d.]+)"/);

const { outputFiles } = buildSync({
    absWorkingDir: root,
    entryPoints: ["src/main.js"],
    outfile: target,
    write: false,
    bundle: true,
    format: "iife",
    target: "es2022",
    charset: "utf8",
    loader: { ".css": "text" },
    legalComments: "none",
    logLevel: "warning",
    banner: {
        js: `// NAME: Who Added This?!
// AUTHOR: HasanJWS
// VERSION: ${version}
// DESCRIPTION: Remove a track from every playlist you can edit and Liked Songs at once, then undo it if you change your mind.

// Made from src/ with "npm run build". Changes in this file get lost.
"use strict";`,
    },
});
const made = outputFiles[0].text;

if (process.argv.includes("--check")) {
    if (fs.readFileSync(target, "utf8").replace(/\r\n/g, "\n") !== made) {
        console.error('who-added-this.js does not match src/. Run "npm run build" and commit it too.');
        process.exit(1);
    }
    console.log("who-added-this.js matches src/.");
} else {
    fs.writeFileSync(target, made);
    console.log(`who-added-this.js ${version}, ${Math.round(made.length / 1024)} KB`);
}
