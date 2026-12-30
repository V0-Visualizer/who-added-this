import { LIKED_KEY } from "../constants.js";
import { activeLocaleTag, t } from "../i18n/index.js";
import { ICONS } from "../icons.js";
import { mostSaved, withLiked } from "../lists/most-saved.js";
import { searchable } from "../lists/search.js";
import { startScanAndOpenPurge } from "../overlay/open.js";
import { formatDay } from "../people.js";
import { playlistIndex } from "../playlist-index/index.js";
import { problems } from "../reports/problems.js";
import { updatePrefs } from "../settings/prefs.js";
import { readLiked } from "../spotify/liked.js";
import { openInSpotify } from "../spotify/open.js";
import { getIdFromUri } from "../spotify/tracks.js";
import { Covers, Peek, usePeek, useRoom } from "./covers.js";
import { Header } from "./header.js";
import { LongList, placeOf } from "./long-list.js";
import { PickMenu } from "./menus.js";
import { EmptyState, rowHandlers, svgNode } from "./parts.js";
import { openProps } from "./place-row.js";
import { Artwork } from "./purge/strip.js";
import { useSongCover } from "./song-cover.js";
import { h, React, useEffect, useRef, useState } from "./react.js";

const FROM = [3, 5, 10, 20];

// Both stay chosen while Spotify is open.
const chosen = { filter: "all", sort: "most" };
// Where the list was when one of its songs was opened.
let listPlace = null;
// Which of them are in Liked Songs. Shown at once the next time, then read again.
let likedBefore = null;

// The playlists of a song. One opens at the song.
const listsOf = (song) =>
    song.playlists.map((uri) => ({
        uri,
        open: openProps(uri, uri === LIKED_KEY ? undefined : song.uri),
        facts() {
            if (!playlistIndex.playlists.has(uri)) return [];
            const addedAt = playlistIndex
                .findOccurrences(uri, [getIdFromUri(song.uri)])
                .reduce((last, occ) => Math.max(last, occ.addedAt || 0), 0);
            return addedAt ? [t("addedOn", { date: formatDay(addedAt) })] : [];
        },
    }));

function Song({ song, room, peek, onOpen }) {
    const cover = useSongCover(song.uri);
    const visit = () => openInSpotify(song.uri);
    const label = t("clearedFrom", { count: song.count });
    return h(
        "div",
        {
            className: `tps-strip tp-most-row${cover.playing ? " tp-most-playing" : ""}`,
            role: "button",
            tabIndex: 0,
            "aria-label": `${song.rank}. ${song.name}, ${song.artists}. ${label}`,
            ...rowHandlers(false, () => onOpen(song), visit, visit),
            "aria-keyshortcuts": "O",
        },
        h("span", { className: "tp-most-rank" }, song.rank),
        h(Artwork, {
            className: "tps-art",
            imageUrl: song.imageUrl,
            icon: ICONS.track,
            hint: cover.hint,
            open: cover.props,
        }),
        h(
            "span",
            { className: "tp-most-text" },
            h("span", { className: "tp-item-name", title: song.name }, song.name),
            h("span", { className: "tp-item-fact", title: song.artists }, song.artists),
            h(Covers, { lists: listsOf(song), room, peek })
        ),
        h(
            "span",
            { className: "tp-most-count", title: label },
            svgNode(ICONS.stack),
            h("b", null, song.count)
        )
    );
}

// What counts in the ranking
function CountSwitch({ icon, look, label, on, onChange }) {
    return h(
        "button",
        {
            type: "button",
            className: "tp-most-switch",
            role: "switch",
            "aria-checked": on,
            onClick: () => onChange(!on),
        },
        h("span", { className: `tp-most-mark ${look}` }, svgNode(icon)),
        h("b", null, label),
        h("span", { className: `tp-switch${on ? " tp-switch-on" : ""}` })
    );
}

// The songs that are in the most playlists. A click shows in which ones.
export function MostSavedView({ prefs, refreshing, onDragStart }) {
    const [query, setQuery] = useState(() => listPlace?.query || "");
    const [loaded, setLoaded] = useState(playlistIndex.initialized);
    const [{ filter, sort }, setChosen] = useState(() => ({ ...chosen }));
    const [liked, setLiked] = useState(likedBefore); // a Set, once it was asked for
    const scrollRef = useRef(null);
    const start = useRef(listPlace?.drawn).current;
    const drawn = useRef({}).current;
    const peek = usePeek();
    const [room, listRef] = useRoom();
    const countsLiked = prefs.rankingLiked;
    const hidesLocked = prefs.rankingHidesLocked;
    const hasLocked = Object.keys(prefs.protectedPlaylists).some((uri) => uri !== LIKED_KEY);
    const grid = prefs.rankingView === "grid";
    React.useLayoutEffect(() => {
        if (listPlace) scrollRef.current.scrollTop = listPlace.top;
        listPlace = null;
    }, []);

    useEffect(() => {
        if (refreshing) return;
        let alive = true;
        playlistIndex
            .sync()
            .catch((err) => problems.add("Using the saved index", err))
            .then(() => alive && setLoaded({})); // a new object, so it draws again
        return () => {
            alive = false;
        };
    }, [refreshing]);

    const plain = loaded ? mostSaved.read(hidesLocked) : [];

    function toTop() {
        scrollRef.current.scrollTop = 0;
    }
    function choose(patch) {
        Object.assign(chosen, patch);
        setChosen({ ...chosen });
        toTop();
    }

    // Only the filter and the switch need them, and with many songs it takes a moment.
    const asksLiked = filter === "unliked";
    const needsLiked = asksLiked || countsLiked;
    useEffect(() => {
        if (!needsLiked || !loaded) return;
        let alive = true;
        readLiked(plain.map(({ uri }) => uri))
            .then((uris) => {
                likedBefore = new Set(uris);
                if (alive) setLiked(likedBefore);
            })
            .catch((err) => {
                problems.add("Liked check failed", err);
                if (!alive) return;
                Spicetify.showNotification(t("scanError"), true);
                // Without them nothing can be filtered, and nothing is counted.
                setLiked((known) => known || new Set());
                if (asksLiked) choose({ filter: "all" });
            });
        return () => {
            alive = false;
        };
    }, [needsLiked, plain]);
    const songs = React.useMemo(
        () => (countsLiked && liked ? withLiked(plain, liked) : plain),
        [countsLiked, liked, plain]
    );

    const isUnliked = ({ uri }) => !liked.has(uri);
    const choices = [
        ["all", t("filterAll"), ICONS.track, songs.length],
        ...FROM.map((from) => [
            from,
            t("mostSavedFrom", { count: from }),
            ICONS.library,
            songs.filter(({ count }) => count >= from).length,
        ]),
        [
            "unliked",
            t("mostSavedUnliked"),
            ICONS.heart,
            liked ? songs.filter(isUnliked).length : undefined,
        ],
    ];
    const waiting = !loaded || (needsLiked && !liked);
    const words = searchable(query).split(/\s+/).filter(Boolean);
    const found = waiting
        ? []
        : songs.filter(
              (song) =>
                  (filter === "all" || (asksLiked ? isUnliked(song) : song.count >= filter)) &&
                  words.every((word) => song.text.includes(word))
          );
    if (sort !== "most") {
        const { compare } = new Intl.Collator(activeLocaleTag || "en");
        found.sort(
            {
                newest: (a, b) => b.addedAt - a.addedAt,
                title: (a, b) => compare(a.name, b.name),
                artist: (a, b) => compare(a.artists, b.artists),
            }[sort]
        );
    }

    function open(song) {
        listPlace = { query, drawn: placeOf(drawn), top: scrollRef.current.scrollTop };
        startScanAndOpenPurge(song.uri, { openIfEmpty: true });
    }

    const viewLabel = grid ? t("viewList") : t("viewGrid");
    return h(
        "div",
        { className: "tp-main tp-lists tp-most" },
        h(Header, {
            title: t("mostSaved"),
            subtitle: waiting ? null : t("tracksFound", { count: found.length }),
            info: t("mostSavedInfo"),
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
                    placeholder: t("searchPlaceholder"),
                    "aria-label": t("searchPlaceholder"),
                    value: query,
                    onChange: (e) => {
                        setQuery(e.target.value);
                        toTop();
                    },
                })
            ),
            h(PickMenu, {
                className: "tp-lists-filter",
                icon: ICONS.filter,
                title: t("filterLabel"),
                choices,
                value: filter,
                bare: true,
                on: filter !== "all",
                onChange: (next) => choose({ filter: next }),
            }),
            h(PickMenu, {
                className: "tp-sort",
                icon: ICONS.sort,
                title: t("sortLabel"),
                choices: [
                    ["most", t("mostSaved"), ICONS.crown],
                    ["newest", t("sortNewest"), ICONS.clock],
                    ["title", t("sortTitle"), ICONS.list],
                    ["artist", t("sortArtist"), ICONS.people],
                ],
                value: sort,
                bare: true,
                on: sort !== "most",
                onChange: (next) => choose({ sort: next }),
            }),
            h(
                "button",
                {
                    type: "button",
                    className: "tp-tool",
                    title: viewLabel,
                    "aria-label": viewLabel,
                    onClick: () => updatePrefs({ rankingView: grid ? "list" : "grid" }),
                },
                svgNode(grid ? ICONS.list : ICONS.grid)
            )
        ),
        h(
            "div",
            {
                className: "tp-scroll",
                ref: scrollRef,
                onScroll: () => peek.show(null),
            },
            loaded
                ? h(CountSwitch, {
                      icon: ICONS.heart,
                      look: "tp-pl-liked",
                      label: t("includeLikedLabel"),
                      on: countsLiked,
                      onChange: (on) => updatePrefs({ rankingLiked: on }),
                  })
                : null,
            // Without a locked playlist there is nothing to hide.
            loaded && hasLocked
                ? h(CountSwitch, {
                      icon: ICONS.lockClosed,
                      look: "tp-most-locked",
                      label: t("hideLocked"),
                      on: hidesLocked,
                      onChange: (on) => updatePrefs({ rankingHidesLocked: on }),
                  })
                : null,
            waiting
                ? h(EmptyState, { icon: ICONS.spinner, text: t("scanning") })
                : found.length === 0
                  ? h(EmptyState, {
                        icon: songs.length ? ICONS.emptySearch : ICONS.crown,
                        text: songs.length ? t("historyNoMatch") : t("mostSavedEmpty"),
                    })
                  : h(LongList, {
                        key: grid ? "grid" : "list", // measured anew
                        items: found,
                        className: grid ? "tp-most-grid" : "tp-most-list",
                        grid,
                        size: grid ? 4 : 12,
                        rowHigh: 78,
                        start,
                        listRef,
                        memory: drawn,
                        render: (song) =>
                            h(Song, { key: song.uri, song, room, peek, onOpen: open }),
                    })
        ),
        h(Peek, { handle: peek })
    );
}
