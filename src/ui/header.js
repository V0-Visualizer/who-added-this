import { CloseButton, Info } from "./parts.js";
import { h } from "./react.js";
import { songsOf } from "./songs.js";

export function Header({ title, tabs, subtitle, info, track, onDragStart }) {
    return h(
        "div",
        { className: "tp-header", onMouseDown: onDragStart },
        track
            ? track.imageUrl
                ? h("img", {
                      className: "tp-cover",
                      src: track.imageUrl,
                      alt: "",
                      draggable: false,
                  })
                : h("div", { className: "tp-cover" })
            : null,
        h(
            "div",
            { className: "tp-title-wrap" },
            h(
                "div",
                { className: "tp-title-line" },
                h("div", { className: "tp-title", title }, track?.first || title),
                songsOf(track),
                info ? h(Info, { text: info }) : null
            ),
            subtitle
                ? h("div", { className: "tp-subtitle", title: subtitle }, subtitle)
                : null
        ),
        tabs,
        h(CloseButton)
    );
}
