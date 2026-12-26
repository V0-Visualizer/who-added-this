import { newTarget } from "../changes/record.js";
import { activeLocaleTag, t } from "../i18n/index.js";
import { ICONS } from "../icons.js";
import { sortLists } from "../lists/sort.js";
import { isShared } from "../people.js";
import { playlistIndex } from "../playlist-index/index.js";
import { userPrefs } from "../settings/prefs.js";
import { useLastPlayed } from "./list-sort.js";
import { CloseButton, EmptyState, svgNode } from "./parts.js";
import { SharedMark } from "./people.js";
import { h, useEffect, useRef, useState } from "./react.js";

// The first row where a playlist is chosen. What was searched for is the name, else
// it asks for one.
export function NewPlaylistRow({ name, active, onCreate, onCancel }) {
    const [asking, setAsking] = useState(false);
    const [text, setText] = useState("");
    const create = () => {
        if (!text.trim()) return;
        onCreate(text.trim());
        setAsking(false);
        setText("");
    };
    if (asking && !name) {
        return h(
            "div",
            { className: "tp-row tp-new-row tp-new-asking" },
            h("span", { className: "tp-row-art tp-new-art" }, svgNode(ICONS.plus)),
            h("input", {
                type: "text",
                autoFocus: true,
                maxLength: 100,
                placeholder: t("newPlaylistName"),
                "aria-label": t("newPlaylistName"),
                value: text,
                onChange: (e) => setText(e.target.value),
                onKeyDown: (e) => {
                    if (e.nativeEvent.isComposing) return;
                    if (e.key === "Enter") create();
                    else if (e.key === "Escape") {
                        setAsking(false);
                        setText("");
                        onCancel();
                    } else return;
                    e.preventDefault();
                    e.stopPropagation(); // Only the name is given up
                },
            }),
            h(
                "button",
                {
                    type: "button",
                    className: "tp-btn tp-btn-primary tp-btn-xs",
                    disabled: !text.trim(),
                    onClick: create,
                },
                t("newPlaylistAdd")
            )
        );
    }
    return h(
        "button",
        {
            type: "button",
            id: "tp-tick-new",
            className: `tp-row tp-new-row${active ? " tp-tick-active" : ""}`,
            title: t("newPlaylistHint"),
            onClick: () => (name ? onCreate(name) : setAsking(true)),
        },
        h("span", { className: "tp-row-art tp-new-art" }, svgNode(ICONS.plus)),
        h(
            "span",
            { className: "tp-row-label" },
            name ? t("newPlaylistNamed", { name }) : t("newPlaylist")
        )
    );
}

// Takes the place of a view while a playlist is chosen. has: already in there.
// fresh: a new playlist can be chosen too.
export function PlaylistPicker({
    title,
    has = [],
    without = null,
    fresh = false,
    onPick,
    onBack,
    onDragStart,
}) {
    const [query, setQuery] = useState("");
    const [active, setActive] = useState(null); // a row, or -1: the new playlist
    const inputRef = useRef(null);
    const listRef = useRef(null);
    useLastPlayed(userPrefs.listSort === "played");
    useEffect(() => showActive(listRef.current), [active]);
    const locale = activeLocaleTag || "en";
    const needle = query.trim().toLocaleLowerCase(locale);
    const shown = sortLists(playlistIndex.playlists.values()).filter(
        (pl) => pl.uri !== without && pl.name.toLocaleLowerCase(locale).includes(needle)
    );
    return h(
        "div",
        {
            className: "tp-main tp-copies-one",
            onKeyDown: (e) => {
                if (e.key !== "Escape") return;
                e.stopPropagation(); // Only the picker closes
                onBack();
            },
        },
        h(
            "div",
            { className: "tp-header", onMouseDown: onDragStart },
            h(
                "button",
                {
                    type: "button",
                    className: "tp-back",
                    title: t("back"),
                    "aria-label": t("back"),
                    onClick: onBack,
                },
                svgNode(ICONS.chevron)
            ),
            h(
                "div",
                { className: "tp-title-wrap" },
                h("div", { className: "tp-title", title }, title)
            ),
            h(CloseButton)
        ),
        h(
            "div",
            { className: "tp-search-wrap" },
            h(
                "div",
                { className: "tp-search-box" },
                svgNode(ICONS.search),
                h("input", {
                    ref: inputRef,
                    className: "tp-search-input",
                    type: "text",
                    role: "combobox",
                    "aria-expanded": true,
                    "aria-controls": "tp-pick-list",
                    "aria-activedescendant":
                        active === -1 ? "tp-tick-new" : active !== null ? `tp-pick-${active}` : undefined,
                    autoFocus: true,
                    placeholder: t("playlistsSearch"),
                    "aria-label": t("playlistsSearch"),
                    value: query,
                    onChange: (e) => {
                        setQuery(e.target.value);
                        setActive(null);
                    },
                    onKeyDown: (e) => {
                        if (e.nativeEvent.isComposing || e.repeat && e.key === "Enter") return;
                        const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
                        if (step) {
                            e.preventDefault();
                            const next = active === null ? (step > 0 ? 0 : -1) : active + step;
                            const first = fresh ? -1 : 0;
                            setActive(Math.max(first, Math.min(shown.length - 1, next)));
                            return;
                        }
                        if (e.key !== "Enter" && (e.key !== " " || active === null)) return;
                        if (active === null && !needle) return;
                        e.preventDefault();
                        if (active === -1) pressNew(listRef.current);
                        else if (shown[active ?? 0]) onPick(shown[active ?? 0]);
                        else if (fresh) onPick(newTarget(query.trim()));
                    },
                })
            )
        ),
        h(
            "div",
            { className: "tp-scroll", ref: listRef, id: "tp-pick-list" },
            fresh
                ? h(NewPlaylistRow, {
                      name: query.trim(),
                      active: active === -1,
                      onCancel: () => inputRef.current.focus(),
                      onCreate: (name) => onPick(newTarget(name)),
                  })
                : null,
            shown.length === 0
                ? h(EmptyState, { icon: ICONS.emptySearch, text: t("historyNoMatch") })
                : shown.map((pl, i) =>
                      h(
                          "button",
                          {
                              key: pl.uri,
                              type: "button",
                              id: `tp-pick-${i}`,
                              className: `tp-row tp-pick${i === active ? " tp-tick-active" : ""}`,
                              onClick: () => onPick(pl),
                          },
                          pl.imageUrl
                              ? h("img", {
                                    className: "tp-row-art",
                                    src: pl.imageUrl,
                                    alt: "",
                                    loading: "lazy",
                                })
                              : h(
                                    "span",
                                    { className: "tp-row-art" },
                                    svgNode(ICONS.playlist)
                                ),
                          h("span", { className: "tp-row-label", title: pl.name }, pl.name),
                          isShared(pl.uri) ? h(SharedMark) : null,
                          has.includes(pl.uri)
                              ? h("span", { className: "tp-pill" }, t("moveHas"))
                              : null
                      )
                  )
        )
    );
}

// The row the arrow keys are on.
export const showActive = (list) => {
    list?.querySelector(".tp-tick-active")?.scrollIntoView({ block: "nearest" });
};
export const pressNew = (list) => list.querySelector(".tp-new-row").click();
