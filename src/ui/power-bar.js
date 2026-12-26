import { quickAdd } from "../changes/add.js";
import { newTarget } from "../changes/record.js";
import { placesOf } from "../changes/ticks.js";
import { cleanupCounts } from "../cleanup/counts.js";
import { SCAN_CONCURRENCY } from "../constants.js";
import { loadHistory } from "../history.js";
import { t, TRANSLATIONS } from "../i18n/index.js";
import { ICONS } from "../icons.js";
import { togglePower } from "../keyboard.js";
import { rankOf, searchable, trackSearch } from "../lists/search.js";
import { openTicks, startScanAndOpenPurge } from "../overlay/open.js";
import { openStats, updateOverlay } from "../overlay/state.js";
import { playlistIndex } from "../playlist-index/index.js";
import { getTrackMetadata } from "../playlist-index/track-details.js";
import { isTrackUri } from "../spotify/tracks.js";
import { CLEANUP_KINDS } from "./cleanup/pills.js";
import { Keys } from "./news-and-guide.js";
import { svgNode } from "./parts.js";
import { isStill } from "./purge/toss.js";
import { h, React, useEffect, useRef, useState } from "./react.js";

const POWER_ROWS = 7; // of playlists and of songs

// A search bar over Spotify: songs, playlists, and what the panel can do.
// Enter opens, Ctrl+Enter adds.
// The cover of the song drops into the cover of a playlist in the search bar.
function dropInto(song, cover) {
    if (!song?.offsetWidth || !cover || isStill()) return;
    const [from, to] = [song, cover].map((el) => el.getBoundingClientRect());
    const piece = song.cloneNode();
    piece.className = "tp-power-drop";
    piece.style.cssText = `left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px`;
    song.closest(".tp-power").append(piece);
    const x = to.left + to.width / 2 - from.left - from.width / 2;
    const y = to.top + to.height / 2 - from.top - from.height / 2;
    const flight = piece.animate(
        [
            { transform: "none", easing: "cubic-bezier(0.3, 0, 0.6, 1)" },
            { transform: `translate(${x}px, ${Math.min(0, y) - 22}px) scale(1.3)`, offset: 0.6 },
            { transform: `translate(${x}px, ${y}px) scale(0.3)`, opacity: 0.6 },
        ],
        { duration: 480, easing: "ease-in" }
    );
    const land = () => {
        piece.remove();
        cover.animate([{}, { transform: "scale(1.14, 0.88)" }, { transform: "none" }], 180);
    };
    flight.finished.then(land, () => piece.remove());
}

export function PowerBar({ skin, prefs }) {
    const [query, setQuery] = useState("");
    const [active, setActive] = useState(null); // null: nothing chosen by hand
    const [, redraw] = useState(null);
    const [adding, setAdding] = useState(null); // the playlist that gets the song
    const [added, setAdded] = useState(() => new Set());
    const [playing, setPlaying] = useState(null); // the song, with its name
    const inputRef = useRef(null);
    const listRef = useRef(null);
    const barRef = useRef(null);
    const mountedRef = useRef(true);
    const uri = Spicetify.Player.data?.item?.uri;
    const song = isTrackUri(uri) ? uri : null;

    useEffect(() => {
        const before = document.activeElement;
        mountedRef.current = true;
        inputRef.current.focus();
        playlistIndex
            .hydrate()
            .then(() => playlistIndex.initialized && cleanupCounts.prepare())
            .catch(() => {})
            .then(() => mountedRef.current && redraw({}));
        return () => {
            mountedRef.current = false;
            if (before?.isConnected) before.focus({ preventScroll: true });
        };
    }, []);
    useEffect(() => {
        setAdded(new Set());
        setPlaying(null);
        if (!song) return;
        let alive = true;
        getTrackMetadata(song)
            .then((track) => alive && setPlaying(track))
            .catch(() => {});
        return () => {
            alive = false;
        };
    }, [song]);
    useEffect(() => {
        listRef.current
            ?.querySelector('[aria-selected="true"]')
            ?.scrollIntoView({ block: "nearest" });
    }, [active, query]);

    const words = searchable(query).split(/\s+/).filter(Boolean);
    const page = (tab, more) => () => updateOverlay({ open: true, tab, ...more });
    const has = song ? placesOf({ uri: song }) : new Map();

    function commands() {
        const ready = playlistIndex.initialized && cleanupCounts.isReady();
        const counts = ready ? cleanupCounts.read() : {};
        const last = loadHistory().find((entry) => !entry.restored);
        const name = last?.track?.name;
        const command = (group, key, icon, run, more) => ({
            id: key,
            group,
            icon,
            label: t(key),
            // The English name works in every language.
            text: searchable(`${t(key)} ${group} ${TRANSLATIONS.en[key]}`),
            run,
            ...more,
        });
        const now = t("powerSong");
        const clean = t("tabCleanup");
        const go = t("powerPages");
        return [
            ...(song
                ? [
                      command(now, "ticksMenu", ICONS.plus, () => openTicks(song)),
                      command(now, "contextRemove", ICONS.trash, () =>
                          startScanAndOpenPurge(song, { openIfEmpty: true })
                      ),
                  ]
                : []),
            ...CLEANUP_KINDS.filter(
                ([kind]) => kind !== "versions" || prefs.findVersions
            ).map(([kind, icon, key]) =>
                command(clean, key, icon, page("copies", { kind, copiesOf: null }), {
                    count: counts[kind],
                })
            ),
            command(go, "tabPlaylists", ICONS.library, page("playlists", { playlist: null })),
            command(go, "tabHistory", ICONS.history, page("history")),
            command(go, "tabStats", ICONS.stats, () => {
                updateOverlay({ open: true });
                openStats();
            }),
            command(go, "tabSettings", ICONS.settings, page("settings")),
            name
                ? command(go, "powerUndo", ICONS.undo, page("history", { undo: last.id }), {
                      label: t("powerUndo", { name }),
                  })
                : null,
            command(go, "refresh", ICONS.refresh, rescanAll),
            command(go, "keysAll", ICONS.list, page("settings", { guide: "again" })),
            command(
                go,
                "newsTitle",
                ICONS.news,
                page("settings", { news: { from: null, alone: false } })
            ),
        ].filter(Boolean);
    }

    async function rescanAll() {
        Spicetify.showNotification(t("scanning"));
        try {
            await playlistIndex.sync({ force: true, concurrency: SCAN_CONCURRENCY });
            Spicetify.showNotification(
                t("rescanDone", { count: playlistIndex.playlists.size })
            );
        } catch (err) {
            console.error("[WhoAddedThis] Rescan failed:", err);
            Spicetify.showNotification(t("scanError"), true);
        }
    }

    function results() {
        const all = commands();
        if (words.length === 0) return all;
        const best = (rows) =>
            rows
                .map((row) => ({ row, rank: rankOf(row.text, words) }))
                .filter(({ rank }) => rank > 0)
                .sort((a, b) => b.rank - a.rank)
                .map(({ row }) => row);
        const playlists = [...playlistIndex.playlists.values()].map((pl) => ({
            id: pl.uri,
            group: t("tabPlaylists"),
            label: pl.name,
            text: searchable(pl.name),
            imageUrl: pl.imageUrl,
            icon: ICONS.playlist,
            run: page("playlists", { playlist: pl.uri }),
            inside: has.has(pl.uri) || added.has(pl.uri),
            also: song
                ? { label: t("powerAdd"), stay: true, run: () => addTo(pl) }
                : null,
        }));
        const tracks = trackSearch.find(words, POWER_ROWS).map((track) => ({
            id: track.uri,
            group: t("powerTracks"),
            label: track.name,
            small: track.artists,
            imageUrl: track.imageUrl,
            icon: ICONS.track,
            run: () => startScanAndOpenPurge(track.uri, { openIfEmpty: true }),
            also: { label: t("keyAdd"), run: () => openTicks(track.uri) },
        }));
        // Actions stay together under their headings. They only answer to the start
        // of a word, so they do not push the playlists down.
        const named = ({ text }) => words.every((word) => ` ${text}`.includes(` ${word}`));
        return [
            ...all.filter(named),
            ...best(playlists).slice(0, POWER_ROWS),
            ...tracks,
            ...(song
                ? [
                      {
                          id: "new",
                          group: t("powerAdd"),
                          label: t("newPlaylistNamed", { name: query.trim() }),
                          icon: ICONS.plus,
                          run: () =>
                              quickAdd(song, newTarget(query.trim())).catch(() => {}),
                      },
                  ]
                : []),
        ];
    }

    const rows = results();
    // A typo and Enter must not make a playlist.
    const at = Math.min(active ?? (rows[0]?.id === "new" ? -1 : 0), rows.length - 1);

    async function addTo(pl) {
        if (adding || has.has(pl.uri) || added.has(pl.uri)) return;
        setAdding(pl.uri);
        const done = await quickAdd(song, pl).catch(() => false);
        if (!mountedRef.current) return;
        setAdding(null);
        const row = listRef.current.querySelector('[aria-busy="true"] > :first-child');
        if (done) dropInto(barRef.current.querySelector(".tp-power-song img"), row);
        if (done) setAdded((prev) => new Set([...prev, pl.uri]));
    }

    function choose(row, second) {
        const action = second ? row?.also : row;
        if (!action) return;
        if (!action.stay) togglePower(false);
        action.run();
    }

    function onKeyDown(e) {
        e.stopPropagation(); // The panel and Spotify do not hear it.
        if (e.nativeEvent.isComposing) return;
        const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
        if (step && rows.length > 0) {
            e.preventDefault();
            setActive((at + step + rows.length) % rows.length);
        } else if (e.key === "Enter") {
            e.preventDefault();
            if (!e.repeat) choose(rows[at], e.ctrlKey || e.metaKey);
        } else if (e.key === "Tab") {
            e.preventDefault(); // The focus stays here.
        } else if (e.key === "Escape") {
            if (query) {
                setQuery("");
                setActive(null);
            } else togglePower(false);
        }
    }

    const second = rows[at]?.also;
    return h(
        "div",
        {
            ref: barRef,
            className: `tp-power tp-skin-${skin}`,
            dir: "ltr",
            onMouseDown: (e) => {
                if (e.target === e.currentTarget) togglePower(false);
            },
            onKeyDown,
        },
        h(
            "div",
            { className: "tp-power-box", role: "dialog", "aria-label": t("appName") },
            h(
                "div",
                { className: "tp-power-top" },
                h("span", { className: "tp-power-mark" }, svgNode(ICONS.logo)),
                h("input", {
                    ref: inputRef,
                    type: "text",
                    role: "combobox",
                    "aria-expanded": true,
                    "aria-controls": "tp-power-list",
                    "aria-activedescendant": rows[at] ? `tp-power-${at}` : undefined,
                    placeholder: t("powerPlaceholder"),
                    "aria-label": t("powerPlaceholder"),
                    spellCheck: false,
                    value: query,
                    onChange: (e) => {
                        setQuery(e.target.value);
                        setActive(null);
                        listRef.current.scrollTop = 0;
                    },
                }),
                playing
                    ? h(
                          "span",
                          {
                              className: "tp-power-song",
                              title: `${t("powerSong")}: ${playing.name}`,
                          },
                          playing.imageUrl
                              ? h("img", { src: playing.imageUrl, alt: "" })
                              : null,
                          h("b", null, playing.name)
                      )
                    : null
            ),
            h(
                "div",
                {
                    ref: listRef,
                    id: "tp-power-list",
                    className: "tp-power-list",
                    role: "listbox",
                    "aria-label": t("powerPlaceholder"),
                },
                rows.length === 0
                    ? h("div", { className: "tp-power-none" }, t("historyNoMatch"))
                    : null,
                rows.map((row, i) =>
                    h(
                        React.Fragment,
                        { key: `${row.group}|${row.id}` },
                        row.group === rows[i - 1]?.group
                            ? null
                            : h(
                                  "div",
                                  { className: "tp-power-group", role: "presentation" },
                                  row.group
                              ),
                        h(
                            "div",
                            {
                                id: `tp-power-${i}`,
                                className: "tp-power-row",
                                role: "option",
                                "aria-selected": i === at,
                                "aria-busy": adding === row.id || undefined,
                                onMouseDown: (e) => e.preventDefault(), // keeps the focus
                                onMouseMove: () => i !== at && setActive(i),
                                onClick: (e) => choose(row, e.ctrlKey || e.metaKey),
                            },
                            row.imageUrl
                                ? h("img", { src: row.imageUrl, alt: "", loading: "lazy" })
                                : h("span", { className: "tp-power-icon" }, svgNode(row.icon)),
                            h(
                                "span",
                                { className: "tp-power-label" },
                                h("b", null, row.label),
                                row.small ? h("small", null, row.small) : null
                            ),
                            row.count > 0
                                ? h("span", { className: "tp-power-count" }, row.count)
                                : null,
                            row.inside
                                ? h(
                                      "span",
                                      { className: "tp-power-in" },
                                      svgNode(ICONS.check),
                                      t("moveHas")
                                  )
                                : row.also && (i === at || adding === row.id)
                                  ? h(
                                        "button",
                                        {
                                            type: "button",
                                            tabIndex: -1,
                                            className: "tp-power-also",
                                            disabled: Boolean(adding),
                                            onClick: (e) => {
                                                e.stopPropagation();
                                                choose(row, true);
                                            },
                                        },
                                        svgNode(
                                            adding === row.id ? ICONS.spinner : ICONS.plus
                                        ),
                                        row.also.label
                                    )
                                  : null
                        )
                    )
                )
            ),
            h(
                "div",
                { className: "tp-power-foot", "aria-hidden": true },
                h(Keys, { keys: ["↑", "↓"] }),
                h("span", null, h(Keys, { keys: ["Enter"] }), t("powerOpen")),
                second && !rows[at].inside
                    ? h("span", null, h(Keys, { keys: ["Ctrl", "Enter"] }), second.label)
                    : null,
                h(
                    "span",
                    { className: "tp-power-esc" },
                    h(Keys, { keys: ["Esc"] }),
                    t("close")
                )
            )
        )
    );
}
