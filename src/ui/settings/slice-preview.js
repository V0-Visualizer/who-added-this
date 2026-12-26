import { ICONS } from "../../icons.js";
import { svgNode } from "../parts.js";
import { Blocks, stripBlocks } from "../purge/strip.js";
import { h } from "../react.js";

export function SlicePreview() {
    return h(
        "span",
        { className: "tp-skin-stage", "aria-hidden": true },
        h(
            "span",
            { className: "tp-mini-slice tp-skin-slice" },
            ...[4, 11, 7].map((at, i) =>
                h(Blocks, {
                    key: i,
                    order: i,
                    blocks: stripBlocks(15, [at]),
                })
            ),
            h(
                "span",
                { className: "tps-slide" },
                h("span", { className: "tps-knob" }, svgNode(ICONS.slide))
            )
        )
    );
}
