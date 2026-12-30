import { isByOther } from "../cleanup/digests.js";
import { findDuplicates } from "../cleanup/duplicates.js";
import { findKept, kept } from "../cleanup/kept.js";
import { CARDS_FIRST, CARDS_MORE, DAY_MS, LIKED_KEY } from "../constants.js";
import { activeLocaleTag, t } from "../i18n/index.js";
import { ICONS } from "../icons.js";
import { listFacts, moveList, sortLists } from "../lists/sort.js";
import { ignorePlaylist, stopIgnoring } from "../overlay/ignored.js";
import { updateOverlay } from "../overlay/state.js";
import { playlistIndex } from "../playlist-index/index.js";
import { problems } from "../reports/problems.js";
import { isIgnored, setProtected, updatePrefs } from "../settings/prefs.js";
import { isShared } from "../shared.js";
import { openInSpotify } from "../spotify/open.js";
import { KeptRow } from "./cleanup/tidy-view.js";
import { Header } from "./header.js";
import { listSortMenu, useLastPlayed } from "./list-sort.js";
import { LongList } from "./long-list.js";
import { PickMenu } from "./menus.js";
import { EmptyState, IgnoreButton, LockButton, rowHandlers, svgNode } from "./parts.js";
import { usePeople } from "./people.js";
import { h, React, useEffect, useRef, useState } from "./react.js";
import { useReorder } from "./use-reorder.js";

// Every playlist that can be edited. A click locks or unlocks it.
// Cards out of sight are not drawn, so they get the height of the first ones. It
// changes with the width of the panel. Returns the ref for the list of cards.
function useCardHeight() {
    const observer = useRef(null);
    return React.useCallback((list) => {
        observer.current?.disconnect();
        if (!list) return;
        let width = 0;
        const measure = () => {
            if (list.clientWidth === width) return;
            width = list.clientWidth;
            // Liked Songs has less in it, so one card is not enough. The others in
            // its row must not make it higher.
            const cards = [...list.children].slice(0, 3);
            const real = (on) => {
                for (const card of cards) {
                    card.style.contentVisibility = on ? "visible" : "";
                    card.style.alignSelf = on ? "start" : "";
                }
            };
            real(true);
            const heights = cards.map((card) => {
                const style = getComputedStyle(card);
                // Without its padding: that is added again.
                return ["paddingTop", "paddingBottom", "borderTopWidth", "borderBottomWidth"]
                    .map((side) => parseFloat(style[side]) || 0)
                    .reduce((left, size) => left - size, parseFloat(style.height) || 0);
            });
            real(false);
            const high = Math.max(0, ...heights);
            if (high) list.style.setProperty("--tp-pl-high", `${high}px`);
        };
        measure();
        observer.current = new ResizeObserver(measure);
        observer.current.observe(list);
    }, []);
}

const pictureOf = ({ uri, imageUrl }) =>
    imageUrl
        ? h("img", { src: imageUrl, alt: "", loading: "lazy", draggable: false })
        : svgNode(uri === LIKED_KEY ? ICONS.heart : ICONS.playlist);

// Where the list was when one of its playlists was opened.
let listsPlace = null;

export function PlaylistsView({ lists, prefs, refreshing, onDragStart }) {
    const [query, setQuery] = useState(() => listsPlace?.query || "");
    const [filter, setFilter] = useState(() => listsPlace?.filter || "all");
    const scrollRef = useRef(null);
    const cardsRef = useCardHeight();
    // Hundreds of cards at once would stop everything for a moment, so the ones
    // further down follow in parts. Back at an old place all are needed.
    const [room, setRoom] = useState(() => (listsPlace ? Infinity : CARDS_FIRST));
    const startsAt = useRef(true); // the first list keeps the place it comes back to
    React.useLayoutEffect(() => {
        if (listsPlace) scrollRef.current.scrollTop = listsPlace.top;
        listsPlace = null;
    }, []);
    const showKept = lists === "kept";
    const showLocked = lists === "locked";
    const showIgnored = lists === "ignored";
    const [loaded, setLoaded] = useState(playlistIndex.initialized);
    const guards = prefs.protectedPlaylists;
    const grid = prefs.playlistView === "grid";

    useEffect(() => {
        if (refreshing) return;
        let alive = true;
        setLoaded(playlistIndex.initialized);
        playlistIndex
            .sync()
            .catch((err) => problems.add("Using the saved index", err))
            .then(() => alive && setLoaded({})); // a new object, so it draws again
        return () => {
            alive = false;
        };
    }, [refreshing]);

    const aliveRef = useRef(true);
    useEffect(() => {
        aliveRef.current = true;
        return () => (aliveRef.current = false);
    }, []);
    useEffect(() => {
        if (scrollRef.current && !startsAt.current) scrollRef.current.scrollTop = 0;
        startsAt.current = false;
    }, [lists]);

    const played = useLastPlayed(true);
    const extras = React.useMemo(
        () =>
            new Map(
                findDuplicates().map((pl) => [
                    pl.uri,
                    pl.tracks.reduce((sum, track) => sum + track.extra, 0),
                ])
            ),
        [loaded]
    );
    const locale = activeLocaleTag || "en";
    const all = sortLists([
        { uri: LIKED_KEY, name: t("likedSongs") },
        ...playlistIndex.playlists.values(),
        // Locked, but no longer there or not editable: can still be unlocked.
        ...Object.entries(guards)
            .filter(
                ([uri]) =>
                    uri !== LIKED_KEY && !playlistIndex.playlists.has(uri) && !isIgnored(uri)
            )
            .map(([uri, info]) => ({ uri, ...info })),
    ]);

    const isLocked = ({ uri }) => Object.hasOwn(guards, uri);
    const locked = all.filter(isLocked).length;
    const halfYear = Date.now() - 182 * DAY_MS;
    const inIndex = ({ uri }) => playlistIndex.playlists.has(uri);
    const filters = {
        all: () => true,
        own: (pl) => pl.own && !isShared(pl.uri),
        shared: (pl) => isShared(pl.uri),
        copies: ({ uri }) => extras.get(uri) > 0,
        // Nothing is known without any play dates.
        stale: (pl) => played.size > 0 && inIndex(pl) && !(played.get(pl.uri) > halfYear),
        empty: (pl) => inIndex(pl) && pl.totalLength === 0,
    };
    const choices = [
        ["all", t("onlyAll"), ICONS.library],
        ["own", t("onlyOwn"), ICONS.shield],
        ["shared", t("onlyShared"), ICONS.people],
        ["copies", t("onlyCopies"), ICONS.copies],
        ["stale", t("onlyStale"), ICONS.clock],
        ["empty", t("onlyEmpty"), ICONS.playlist],
    ].map(([id, label, icon]) => [id, label, icon, all.filter(filters[id]).length]);
    const needle = query.trim().toLocaleLowerCase(locale);
    const reorder = useReorder({
        listRef: scrollRef,
        enabled: !needle && (lists === "all" || showLocked),
        onDrop: (keys, key) => moveList(all.map(({ uri }) => uri), keys, key),
    });
    const ignored = Object.entries(prefs.ignoredPlaylists)
        .map(([uri, info]) => ({ uri, ...info }))
        .sort((a, b) => a.name.localeCompare(b.name, locale));
    const listed = showIgnored ? ignored : all.filter(showLocked ? isLocked : filters[filter]);
    const shown = listed.filter((pl) => pl.name.toLocaleLowerCase(locale).includes(needle));

    useEffect(() => {
        if (!loaded || room >= shown.length || reorder.dragged) return;
        const timer = setTimeout(() => setRoom(room + CARDS_MORE), 16);
        return () => clearTimeout(timer);
    }, [loaded, room, shown.length, reorder.dragged]);

    const keptList = React.useMemo(() => (loaded ? findKept() : []), [loaded]);
    usePeople(keptList.filter(isByOther).map((track) => track.addedBy));
    const keptShown = keptList.filter((track) =>
        [track.name, track.artists, playlistIndex.playlists.get(track.playlist).name].some(
            (text) => text.toLocaleLowerCase(locale).includes(needle)
        )
    );
    // What the tab shows: all playlists, the locked ones, the tracks that were kept, the
    // ignored playlists.
    const pages = [
        ["all", t("tabPlaylists"), ICONS.library],
        ["locked", t("lockedLists"), ICONS.lockClosed],
        ["kept", t("keptTracks"), ICONS.shield],
        ["ignored", t("ignoredLists"), ICONS.eyeOff],
    ];
    const tabs = h(
        "div",
        { className: "tp-title-tabs", role: "group", onMouseDown: (e) => e.stopPropagation() },
        ...pages.map(([id, label, icon]) =>
            h(
                "button",
                {
                    key: id,
                    type: "button",
                    title: label,
                    "aria-label": label,
                    "aria-pressed": id === lists,
                    onClick: () => updateOverlay({ lists: id }),
                },
                svgNode(icon)
            )
        )
    );

    // The card goes, so its neighbour gets the focus for the next key.
    function leave(run) {
        const row = document.activeElement?.closest(".tp-pl");
        const next = row?.nextElementSibling || row?.previousElementSibling;
        run();
        next?.focus({ preventScroll: true, focusVisible: false });
    }
    const ignore = (pl) => leave(() => ignorePlaylist(pl));
    const bringBack = (pl) =>
        leave(() => stopIgnoring(pl.uri).then(() => aliveRef.current && setLoaded({})));

    // One that is ignored: nothing is known about it, and it can only come back.
    function ignoredCard(pl) {
        const visit = () => openInSpotify(pl.uri);
        const back = () => bringBack(pl);
        return h(
            "div",
            {
                key: pl.uri,
                className: "tp-pl tp-pl-ignored",
                role: "button",
                tabIndex: 0,
                "aria-label": pl.name,
                ...rowHandlers(false, visit, () => {}, visit, back),
                "aria-keyshortcuts": "I O",
            },
            h("span", { className: "tp-pl-art" }, pictureOf(pl)),
            h("span", { className: "tp-pl-name", title: pl.name }, pl.name),
            h(IgnoreButton, { on: true, onToggle: back })
        );
    }

    function card(pl) {
        const on = isLocked(pl);
        const lock = () => setProtected(pl.uri, on ? null : pl);
        const toggle = () => (showLocked ? leave(lock) : lock());
        const visit = () => openInSpotify(pl.uri);
        const open = () => {
            // Liked Songs are not in the index, only Spotify can show them.
            if (!playlistIndex.playlists.has(pl.uri)) return visit();
            listsPlace = { query, filter, top: scrollRef.current.scrollTop };
            updateOverlay({ playlist: pl.uri });
        };
        const copies = extras.get(pl.uri);
        const handlers = rowHandlers(
            false,
            open,
            toggle,
            visit,
            pl.uri === LIKED_KEY ? undefined : () => ignore(pl)
        );
        return h(
            "div",
            {
                key: pl.uri,
                className: `tp-pl${on ? " tp-pl-locked" : ""}${reorder.dragged === pl.uri ? " tp-dragged" : ""}`,
                "data-drag": pl.uri,
                "data-group": "all",
                role: "button",
                tabIndex: 0,
                "aria-label": pl.name,
                ...handlers,
                onMouseDown: (e) => {
                    handlers.onMouseDown(e);
                    reorder.start(e, pl.uri, "all");
                },
                onKeyDown: (e) => {
                    const step = { ArrowUp: -1, ArrowDown: 1 }[e.key];
                    if (!e.altKey || !step) return handlers.onKeyDown(e);
                    e.preventDefault();
                    const row = e.currentTarget;
                    reorder.nudge(pl.uri, "all", step);
                    // Moving it in the page takes the focus away.
                    requestAnimationFrame(() => row.focus());
                },
            },
            h(
                "span",
                {
                    className: `tp-pl-art${pl.uri === LIKED_KEY ? " tp-pl-liked" : ""}`,
                },
                pictureOf(pl)
            ),
            h("span", { className: "tp-pl-name", title: pl.name }, pl.name),
            h(
                "span",
                { className: "tp-pl-info" },
                Number.isInteger(pl.totalLength)
                    ? h("span", null, svgNode(ICONS.note), pl.totalLength)
                    : null,
                copies
                    ? h(
                          "button",
                          {
                              type: "button",
                              tabIndex: -1,
                              title: t("copiesCount", { count: copies }),
                              "aria-label": t("copiesCount", { count: copies }),
                              onClick: (e) => {
                                  e.stopPropagation();
                                  updateOverlay({ tab: "copies", kind: "copies", copiesOf: pl.uri });
                              },
                          },
                          svgNode(ICONS.copies),
                          copies
                      )
                    : null,
                // A card only has room for what it is sorted by.
                ...["played", "added"]
                    .filter((id) => !grid || id === prefs.listSort)
                    .map((id) => [id, listFacts[id](pl.uri)])
                    .filter(([, fact]) => fact)
                    .map(([id, fact]) =>
                        h(
                            "span",
                            { key: id, className: "tp-pl-fact", title: fact.title },
                            svgNode(id === "played" ? ICONS.play : ICONS.plus),
                            h("span", null, fact.text)
                        )
                    )
            ),
            h(LockButton, { on, onToggle: toggle }),
            pl.uri === LIKED_KEY
                ? null
                : h(IgnoreButton, { on: false, onToggle: () => ignore(pl) })
        );
    }

    return h(
        "div",
        { className: "tp-main tp-lists" },
        h(Header, {
            title: pages.find(([id]) => id === lists)[1],
            tabs,
            subtitle: showKept
                ? t("tracksFound", { count: keptList.length })
                : showIgnored || showLocked
                  ? t("ignoredCount", { count: listed.length })
                  : t("playlistsSummary", { count: all.length, locked }),
            info: showKept
                ? t("forgottenHint")
                : showIgnored
                  ? t("ignoredHint")
                : showLocked
                  ? `${t("protectedDesc")} ${t("lockHint")}`
                  : `${t("lockHint")} ${t("protectedDesc")} ${t("ignoreHint")} ${t("listDragHint")}`,
            onDragStart,
        }),
        h(
            "div",
            { className: "tp-lists-tools" },
            h(
                "div",
                { className: "tp-search-box" },
                svgNode(ICONS.search),
                h("input", {
                    className: "tp-search-input",
                    type: "text",
                    placeholder: showKept ? t("searchPlaceholder") : t("playlistsSearch"),
                    "aria-label": showKept
                        ? t("searchPlaceholder")
                        : t("playlistsSearch"),
                    value: query,
                    onChange: (e) => setQuery(e.target.value),
                })
            ),
            lists !== "all"
                ? null
                : h(PickMenu, {
                      className: "tp-lists-filter",
                      icon: ICONS.filter,
                      title: t("filterLabel"),
                      choices,
                      value: filter,
                      bare: true,
                      on: filter !== "all",
                      onChange: (next) => {
                          setFilter(next);
                          scrollRef.current.scrollTop = 0;
                      },
                  }),
            lists === "all" || showLocked ? listSortMenu(false) : null,
            showKept ? null : h(
                "button",
                {
                    type: "button",
                    className: "tp-tool",
                    title: grid ? t("viewList") : t("viewGrid"),
                    "aria-label": grid ? t("viewList") : t("viewGrid"),
                    onClick: () => updatePrefs({ playlistView: grid ? "list" : "grid" }),
                },
                svgNode(grid ? ICONS.list : ICONS.grid)
            )
        ),
        h(
            "div",
            { className: "tp-scroll tp-sortable", ref: scrollRef },
            !loaded
                ? h(EmptyState, { icon: ICONS.spinner, text: t("scanning") })
                : showKept
                  ? h(
                        "div",
                        { className: "tp-tidy tp-kept-list" },
                        keptShown.length === 0
                            ? h(EmptyState, {
                                  icon: needle ? ICONS.emptySearch : ICONS.shield,
                                  text: needle ? t("historyNoMatch") : t("keptEmpty"),
                              })
                            : h(LongList, {
                                  items: keptShown,
                                  render: (track) =>
                                      h(KeptRow, {
                                          key: track.key,
                                          track,
                                          onBack: () => {
                                              kept.set(track, false);
                                              setLoaded({});
                                          },
                                      }),
                              })
                    )
                : showIgnored && ignored.length === 0
                  ? h(EmptyState, { icon: ICONS.eyeOff, text: t("ignoredEmpty") })
                : showLocked && locked === 0
                  ? h(EmptyState, { icon: ICONS.lockOpen, text: t("noLocked") })
                : shown.length === 0
                  ? h(EmptyState, { icon: ICONS.emptySearch, text: t("historyNoMatch") })
                  : h(
                        "div",
                        {
                            key: `${lists}-${grid ? "grid" : "list"}`, // measured anew
                            className: grid ? "tp-pl-grid" : "tp-pl-list",
                            ref: cardsRef,
                        },
                        ...reorder
                            .arrange(shown.slice(0, room), ({ uri }) => uri, () => "all")
                            .map(showIgnored ? ignoredCard : card)
                    )
        )
    );
}
