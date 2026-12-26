"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const src = path.join(__dirname, "../src");

// In a circle a module can run before what it imports is ready.
test("no modules import each other in a circle", () => {
    const imports = new Map();
    for (const name of fs.readdirSync(src, { recursive: true })) {
        if (!name.endsWith(".js")) continue;
        const file = path.join(src, name);
        const found = fs.readFileSync(file, "utf8").matchAll(/(?:from|import) "(\.[^"]+\.js)"/g);
        imports.set(file, Array.from(found, ([, to]) => path.resolve(path.dirname(file), to)));
    }
    assert.ok([...imports.values()].flat().length > 300);

    const done = new Set();
    const visit = (file, way) => {
        const at = way.indexOf(file);
        if (at >= 0) {
            const circle = [...way.slice(at), file].map((one) => path.relative(src, one));
            assert.fail(circle.join(" -> "));
        }
        if (done.has(file)) return;
        assert.ok(imports.has(file), `${file} is missing`);
        for (const to of imports.get(file)) visit(to, [...way, file]);
        done.add(file);
    };
    for (const file of imports.keys()) visit(file, []);
});
