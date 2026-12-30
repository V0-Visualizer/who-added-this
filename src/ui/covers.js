import { LIKED_KEY } from "../constants.js";
import { t } from "../i18n/index.js";
import { ICONS } from "../icons.js";
import { playlistIndex } from "../playlist-index/index.js";
import { userPrefs } from "../settings/prefs.js";
import { svgNode } from "./parts.js";
import { h, React, useRef, useState } from "./react.js";

// Playlists as a row of small covers, one over the other. A list in it is
// { uri, label, open, facts, hit }: label when it is not only the name, open for the
// click, facts() for the lines in the large one, hit when a search is about it.

// px. From one cover to the next it is step, or less when there are many.
const COVER = { size: 24, step: 19, least: 13, more: 34 };
const TAIL = { icon: 24, most: 3 };

// How wide the row is. All rows of a page are alike, so one is measured.
// Returns the width and the ref for what holds the rows.
export function useRoom() {
    const [room, setRoom] = useState(0);
    const observer = useRef(null);
    const measure = useRef(null);
    const ref = React.useCallback((list) => {
        observer.current?.disconnect();
        measure.current = null;
        if (!list) return;
        measure.current = () => {
            const row = list.querySelector(".tp-covers");
            if (row) setRoom(row.clientWidth);
        };
        measure.current();
        observer.current = new ResizeObserver(measure.current);
        observer.current.observe(list);
    }, []);
    // The first row may have come later.
    React.useLayoutEffect(() => {
        if (room === 0) measure.current?.();
    });
    return [room, ref];
}

export const nameOf = ({ uri, name }) =>
    uri === LIKED_KEY ? t("likedSongs") : playlistIndex.playlists.get(uri)?.name || name || "";

// The history still shows the ignored ones.
const pictureOf = (uri) =>
    (playlistIndex.playlists.get(uri) || userPrefs.ignoredPlaylists[uri])?.imageUrl;
const labelOf = (list) => list.label || nameOf(list);

export function Cover({ uri }) {
    const imageUrl = pictureOf(uri);
    if (uri !== LIKED_KEY && imageUrl)
        return h("img", { src: imageUrl, alt: "", loading: "lazy", draggable: false });
    return svgNode(uri === LIKED_KEY ? ICONS.heart : ICONS.playlist);
}

export const likedClass = (uri) => (uri === LIKED_KEY ? "tp-pl-liked" : "");

export const usePeek = () => useRef({ show() {} }).current;

// More about the playlist under the pointer: a large cover, its name and some facts.
// Has its own state, so the page is not drawn again for it.
// handle.show(list, element) or handle.show(null)
const PEEK = { width: 272, high: 100 };
export function Peek({ handle }) {
    const [spot, setSpot] = useState(null);
    handle.show = (list, el) => {
        if (!list) return setSpot(null);
        const panel = el.closest(".tp-panel");
        const [box, cover] = [panel, el].map((one) => one.getBoundingClientRect());
        const middle = cover.left + cover.width / 2 - box.left;
        const width = Math.min(PEEK.width, box.width - 20);
        const left = Math.max(8, Math.min(middle - 46, box.width - width - 12));
        // Below, so the name of the song stays in sight.
        const below = box.bottom - cover.bottom > PEEK.high + 20;
        setSpot({
            list,
            panel,
            below,
            style: {
                width: `${width}px`,
                left: `${left}px`,
                "--at": `${middle - left}px`,
                ...(below
                    ? { top: `${cover.bottom - box.top + 11}px` }
                    : { bottom: `${box.bottom - cover.top + 11}px` }),
            },
        });
    };
    if (!spot) return null;
    const { list, panel, below, style } = spot;
    const pl = playlistIndex.playlists.get(list.uri);
    return Spicetify.ReactDOM.createPortal(
        h(
            "span",
            {
                className: `tp-peek${below ? "" : " tp-peek-above"}`,
                style,
                "aria-hidden": true,
            },
            h(
                "span",
                { className: `tp-peek-art ${likedClass(list.uri)}` },
                h(Cover, { uri: list.uri })
            ),
            h(
                "span",
                { className: "tp-peek-text" },
                h("b", null, labelOf(list)),
                pl ? h("small", null, t("tracksFound", { count: pl.totalLength })) : null,
                ...(list.facts?.() || []).map((fact) => h("small", { key: fact }, fact))
            )
        ),
        panel
    );
}

// As many covers as fit into room. tail: more groups behind them, [{ icon, lists }].
// onMore: the number of the others is a button.
export function Covers({ lists, tail = [], room, peek, onMore }) {
    const { size, step, least, more } = COVER;
    const ends = tail.map(({ icon, lists }) => {
        const shown = lists.slice(0, TAIL.most);
        const rest = lists.length - shown.length;
        const width = TAIL.icon + size + (shown.length - 1) * step + (rest > 0 ? more : 0);
        return { icon, shown, rest, width };
    });
    const free = room - ends.reduce((sum, { width }) => sum + width, 0);
    const fits = (width) => Math.max(1, Math.floor((width - size) / least) + 1);
    const all = lists.length <= fits(free);
    const count = all ? lists.length : fits(free - more);
    const apart = (free - size - (all ? 0 : more)) / Math.max(1, count - 1);
    const overlap = Math.min(step, Math.max(least, apart)) - size;
    const cover = (list) =>
        h(
            "button",
            {
                key: list.uri,
                type: "button",
                className: `${likedClass(list.uri)}${list.hit ? " tp-covers-hit" : ""}`,
                tabIndex: -1, // the page of the song has them too
                ...list.open,
                title: undefined, // the name is in the large one
                "aria-label": labelOf(list),
                onMouseEnter: (e) => peek.show(list, e.currentTarget),
            },
            h(Cover, { uri: list.uri })
        );
    const others = (number) => (number > 0 ? h("small", null, `+${number}`) : null);
    return h(
        "span",
        {
            className: "tp-covers",
            style: { "--overlap": `${overlap}px`, "--step": `${step - size}px` },
            onMouseLeave: () => peek.show(null),
        },
        ...lists.slice(0, count).map(cover),
        lists.length > count && onMore
            ? h(
                  "button",
                  {
                      type: "button",
                      className: "tp-covers-more",
                      "aria-label": t("showMore"),
                      onMouseEnter: () => peek.show(null),
                      onClick: onMore,
                  },
                  `+${lists.length - count}`
              )
            : others(lists.length - count),
        ...ends.map(({ icon, shown, rest }) =>
            h(
                "span",
                { key: icon, className: "tp-covers-tail" },
                h("i", null, svgNode(icon)),
                ...shown.map(cover),
                others(rest)
            )
        )
    );
}
