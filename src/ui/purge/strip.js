import { ICONS } from "../../icons.js";
import { openInSpotify } from "../../spotify/open.js";
import { LockButton, rowHandlers, svgNode } from "../parts.js";
import { Adder, SharedMark } from "../people.js";
import { LockQuestion, OpenHint, openProps } from "../place-row.js";
import { h, React, whenReact } from "../react.js";

// Slice layout

// The playlist as a row of blocks, one per track (or per few tracks in a
// long one). Copies of the track are lit at their real position.
export const formatSpots = (indexes) =>
    indexes.length > 3 ? `×${indexes.length}` : indexes.map((i) => i + 1).join(", ");

export function stripBlocks(total, indexes) {
    const count = Math.max(indexes.length, Math.min(Math.max(total, 1), 20));
    const lit = new Set(
        indexes.map((index) =>
            Math.min(count - 1, Math.floor((index / Math.max(total, 1)) * count))
        )
    );
    return Array.from({ length: count }, (_, i) => ({ lit: lit.has(i) }));
}

export function Blocks({ blocks, order }) {
    return h(
        "span",
        { className: "tps-blocks", "aria-hidden": true, style: { "--n": order } },
        ...blocks.map((block, i) =>
            h("span", {
                key: i,
                className: `tps-block${block.lit ? " tps-lit" : ""}`,
                style: { "--w": block.weight },
            })
        )
    );
}

export const COVER_KEY = "cover";

export function Artwork({ className, imageUrl, icon, away, open, hint, children }) {
    return h(
        "span",
        {
            className: `tps-frame tp-open ${className}${away ? " tps-away" : ""}`,
            ...open,
        },
        imageUrl
            ? h("img", { className: "tps-pic", src: imageUrl, alt: "", draggable: false })
            : h("span", { className: "tps-pic" }, svgNode(icon)),
        children,
        h(OpenHint, { icon: hint })
    );
}

export let Strip;
whenReact(() => {
    Strip = React.memo(function Strip({
        id,
        place,
        order,
        checked,
        state,
        locked,
        guarded,
        asking,
        onAnswer,
        trackUri,
        onToggle,
        onProtect,
    }) {
        const blocks = React.useMemo(
            () =>
                // The order of Liked Songs is not read: one piece, one long block.
                place.liked
                    ? [{ lit: true }, { lit: false, weight: 19 }]
                    : stripBlocks(place.total, place.indexes),
            [place]
        );
        return h(
            "div",
            {
                className: `tps-strip${checked ? "" : " tps-kept"}${state ? ` tps-${state}` : ""}`,
                "data-strip": id,
                role: "checkbox",
                tabIndex: locked ? -1 : 0,
                "aria-checked": checked,
                "aria-disabled": locked,
                ...rowHandlers(
                    locked,
                    () => onToggle(id),
                    () => onProtect(id),
                    () => openInSpotify(id, place.liked ? undefined : trackUri)
                ),
            },
            h(Artwork, {
                className: "tps-art",
                imageUrl: place.imageUrl,
                icon: place.liked ? ICONS.heart : ICONS.playlist,
                away: state === "gone",
                open: openProps(id, place.liked ? undefined : trackUri),
            }),
            h(
                "span",
                { className: "tps-line" },
                h("span", { title: place.name }, place.name),
                place.shared ? h(SharedMark) : null,
                h(LockButton, { on: guarded, onToggle: () => !locked && onProtect(id) }),
                place.spot
                    ? h("span", { className: "tps-spot", dir: "ltr" }, place.spot)
                    : null,
                h(
                    "span",
                    { className: `tps-tick${checked ? " tps-tick-on" : ""}` },
                    checked ? svgNode(ICONS.check) : null
                )
            ),
            asking
                ? h(LockQuestion, { onAnswer })
                : h(Blocks, { blocks, order: Math.min(order, 8) }),
            place.adder ? h(Adder, { entry: place.adder }) : null
        );
    });
});
