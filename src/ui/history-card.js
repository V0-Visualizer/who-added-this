import { LIKED_KEY } from "../constants.js";
import { activeLocaleTag, t } from "../i18n/index.js";
import { ICONS } from "../icons.js";
import { searchable } from "../lists/search.js";
import { playlistIndex } from "../playlist-index/index.js";
import { formatDate, getIdFromUri } from "../spotify/tracks.js";
import { CLEANUP_KINDS } from "./cleanup/pills.js";
import { Cover, Covers, likedClass, nameOf } from "./covers.js";
import { formatYears } from "./format.js";
import { adderName } from "./menus.js";
import { svgNode } from "./parts.js";
import { OpenHint, openProps } from "./place-row.js";
import { h, useState } from "./react.js";
import { useSongCover } from "./song-cover.js";
import { useSongNames } from "./song-names.js";

const formatTime = (time) =>
    new Date(time).toLocaleTimeString(activeLocaleTag, { hour: "2-digit", minute: "2-digit" });

// How many songs of a playlist the details show at first, and with every "more"
const SONGS_FIRST = 5;
const SONGS_MORE = 100;

// How a cleanup chose its tracks: the icon, and words for its kind and its filters.
// Older entries do not say.
export function describeCleanup({ cleanup }) {
    if (!cleanup) return null;
    const { kind, years, year, by, kept: keeper } = cleanup;
    const [, icon, label] = CLEANUP_KINDS.find(([id]) => id === kind);
    const words = [t(label)];
    if (Number.isInteger(year)) words.push(t("periodIn", { year }));
    else if (years) words.push(t("periodOlder", { years: formatYears(years) }));
    if (by) words.push(adderName(by));
    if (keeper) words.push(`${t("copyStays")}: ${keeper}`);
    return { icon, words };
}

const urisIn = ({ track }) => track?.uris || (track?.uri ? [track.uri] : []);

// Where an entry took tracks from and where it put them:
// { uri, name, count, uris, action }, action is "removed", "moved" or "added".
export function placesIn(entry) {
    const liked = { uri: LIKED_KEY, name: t("likedSongs") };
    const place = (action, { uri, name }, uris, count = uris.length) => ({
        action,
        uri,
        name,
        uris: [...new Set(uris)],
        count,
    });
    const own = urisIn(entry);
    const places = [];
    if (entry.removedFromLiked) {
        places.push(place("removed", liked, entry.likedUris || own));
    }
    for (const pl of entry.removedFromPlaylists || []) {
        const uris = (pl.runs || []).flatMap((run) => run.uris);
        places.push(place("removed", pl, uris.length > 0 ? uris : own, pl.count));
    }
    if (entry.movedTo) places.push(place("moved", entry.movedTo, entry.movedTo.uris));
    if (entry.addedToLiked?.length > 0) places.push(place("added", liked, entry.addedToLiked));
    for (const pl of entry.addedTo || []) {
        if (pl.uris.length > 0) places.push(place("added", pl, pl.uris));
    }
    return places;
}

export const songsIn = (entry) => [
    ...new Set([...urisIn(entry), ...placesIn(entry).flatMap(({ uris }) => uris)]),
];

// What is known about a track of an entry: { name, artists, imageUrl }
export function songIn({ track }, uri) {
    const meta = playlistIndex.trackMeta.get(getIdFromUri(uri));
    if (meta) return meta;
    if (track?.uri === uri) {
        return track.first ? { ...track, name: track.first, artists: "" } : track;
    }
    // The address of a local file has its name.
    const [, artists, , name] = uri.match(/^spotify:local:([^:]*):([^:]*):([^:]*)/) || [];
    if (!name) return null;
    const read = (text) => {
        try {
            return decodeURIComponent(text.replace(/\+/g, " "));
        } catch {
            return text;
        }
    };
    return { name: read(name), artists: read(artists), imageUrl: "" };
}

const actionIcon = { removed: ICONS.minus, moved: ICONS.move, added: ICONS.plus };
const actionOf = (places) =>
    ["moved", "removed", "added"].find((one) => places.some(({ action }) => action === one)) ||
    "removed";

// What was done, when it was no cleanup
const actionName = (action) =>
    ({ removed: t("didRemove"), moved: t("didMove"), added: t("didAdd") })[action];

// Undo, or that it was undone. Only the first one looks like a button.
function UndoButton({ entry, busy, onRestore }) {
    if (entry.restored) {
        return h(
            "span",
            { className: "tp-history-back" },
            svgNode(ICONS.undo),
            t("restoredBadge")
        );
    }
    return h(
        "button",
        {
            type: "button",
            className: "tp-history-undo",
            disabled: busy,
            title: t("undoTooltip"),
            "aria-label": t("undo"),
            onClick: onRestore,
        },
        svgNode(busy ? ICONS.spinner : ICONS.undoLarge)
    );
}

// At the end of the details, and nothing goes with one click. A click elsewhere
// means no.
function DeleteRecord({ onDelete }) {
    const [asking, setAsking] = useState(false);
    if (!asking) {
        return h(
            "button",
            { type: "button", className: "tp-history-delete", onClick: () => setAsking(true) },
            t("deleteRecord")
        );
    }
    return h(
        "div",
        {
            className: "tp-history-ask",
            onBlur: (e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) setAsking(false);
            },
        },
        h("span", null, t("deleteAsk")),
        h(
            "button",
            {
                type: "button",
                className: "tp-btn tp-btn-ghost tp-btn-xs",
                autoFocus: true,
                onClick: () => setAsking(false),
            },
            t("no")
        ),
        h(
            "button",
            { type: "button", className: "tp-btn tp-btn-danger tp-btn-xs", onClick: onDelete },
            t("yes")
        )
    );
}

function Art({ song }) {
    return song?.imageUrl
        ? h("img", { src: song.imageUrl, alt: "", loading: "lazy", draggable: false })
        : h("span", null, svgNode(ICONS.track));
}

// One playlist in the details, with the songs that left it or came to it.
function Place({ place, entry, alone, isHit }) {
    const [limit, setLimit] = useState(SONGS_FIRST);
    const { uri, action, uris, count } = place;
    const name = nameOf(place);
    const label = {
        removed: name,
        moved: t("movedTag", { name }),
        added: t("addedTag", { name }),
    }[action];
    const at = entry.restored && uri !== LIKED_KEY ? uris[0] : undefined;
    const songs = alone ? [] : [...uris].sort((a, b) => isHit(b) - isHit(a));
    const shown = songs.slice(0, limit);
    const reading = useSongNames(shown, (song) => songIn(entry, song));
    return h(
        "section",
        { className: "tp-history-place" },
        h(
            "button",
            { type: "button", className: "tp-history-list", ...openProps(uri, at) },
            h("span", { className: `tp-history-art ${likedClass(uri)}` }, h(Cover, { uri })),
            h("b", null, label),
            h(
                "small",
                null,
                svgNode(actionIcon[action]),
                alone && count === 1 ? null : count
            )
        ),
        ...shown.map((song) => {
            const known = songIn(entry, song);
            return h(
                "button",
                {
                    key: song,
                    type: "button",
                    className: `tp-history-song${isHit(song) ? " tp-history-hit" : ""}`,
                    ...openProps(song),
                },
                h("span", { className: "tp-history-art" }, h(Art, { song: known })),
                h("b", null, known?.name || (reading ? "…" : t("unknownTrack"))),
                h("small", null, known?.artists)
            );
        }),
        songs.length > limit
            ? h(
                  "button",
                  {
                      type: "button",
                      className: "tp-history-more",
                      onClick: () => setLimit(limit + SONGS_MORE),
                  },
                  `${t("showMore")} (${songs.length - limit})`
              )
            : null
    );
}

// withDate: the row is not below the name of its day. opened: the ids of all open cards.
export function HistoryCard(props) {
    const { entry, busy, opened, room, peek, words, withDate, onRestore, onDelete } = props;
    const [open, setOpenState] = useState(() => opened.has(entry.id));
    const setOpen = (next) => {
        if (next) opened.add(entry.id);
        else opened.delete(entry.id);
        setOpenState(next);
    };
    const has = (...texts) => {
        const text = searchable(texts.filter(Boolean).join("\n"));
        return words.length > 0 && words.every((word) => text.includes(word));
    };
    const isHit = (uri) => {
        const song = songIn(entry, uri);
        return Boolean(song) && has(song.name, song.artists);
    };
    // What a search is about comes first, so it is in sight.
    const places = placesIn(entry);
    const songs = songsIn(entry).sort((a, b) => isHit(b) - isHit(a));
    const known = songs.map((uri) => songIn(entry, uri));
    const alone = songs.length < 2;
    const names = known.filter(Boolean).map(({ name }) => name);
    const cleanup = describeCleanup(entry);
    // A cleanup is stored with its size as the name, and the names of its tracks as
    // the artists.
    const { uri: ownUri, name: ownName, artists: ownArtists } = entry.track || {};
    const first = names[0] || (!ownUri && ownArtists) || ownName || t("unknownTrack");
    const second = alone ? names.length > 0 && known[0].artists : names.slice(1, 12).join(", ");
    const action = actionOf(places);
    const title = cleanup?.words[0] || actionName(action);
    const when = withDate ? formatDate(entry.timestamp) : formatTime(entry.timestamp);
    const facts = [
        formatDate(entry.timestamp),
        ...(cleanup?.words || []),
        !alone && !ownUri && names.length > 0 ? ownName : null,
    ];
    const toggle = () => setOpen(!open);
    const cover = useSongCover(alone ? songs[0] : undefined);
    const images = [...new Set(known.map((song) => song?.imageUrl).filter(Boolean))];

    const asList = (place) => ({
        uri: place.uri,
        name: place.name,
        label: {
            moved: t("movedTag", { name: nameOf(place) }),
            added: t("addedTag", { name: nameOf(place) }),
        }[place.action],
        open: openProps(
            place.uri,
            entry.restored && place.uri !== LIKED_KEY ? place.uris[0] : undefined
        ),
        facts: () =>
            alone
                ? []
                : [
                      place.uris
                          .slice(0, 3)
                          .map((uri) => songIn(entry, uri)?.name)
                          .filter(Boolean)
                          .join(", ") + (place.uris.length > 3 ? ` +${place.uris.length - 3}` : ""),
                  ].filter(Boolean),
        hit: has(nameOf(place)),
    });
    const listsOf = (action) =>
        places
            .filter((place) => place.action === action)
            .map(asList)
            .sort((a, b) => b.hit - a.hit);
    const tail = ["added", "moved"]
        .map((action) => ({ icon: actionIcon[action], lists: listsOf(action) }))
        .filter(({ lists }) => lists.length > 0);

    return h(
        "div",
        {
            className: [
                "tp-history-card",
                entry.restored && "tp-history-restored",
                open && "tp-history-open",
            ]
                .filter(Boolean)
                .join(" "),
            "data-entry": entry.id,
        },
        h(
            "div",
            {
                className: "tp-history-row",
                // The arrow does the same for the keyboard.
                onClick: (e) => {
                    if (!e.target.closest("button, .tp-open")) toggle();
                },
            },
            h(
                "span",
                {
                    className: `tp-history-art-wrap${cover.props ? " tp-open" : ""}`,
                    ...cover.props,
                },
                h(
                    "span",
                    { className: `tp-cover tp-history-cover${images.length > 3 ? " tp-history-four" : ""}` },
                    ...(images.length > 0
                        ? images
                              .slice(0, images.length > 3 ? 4 : 1)
                              .map((src) => h("img", { key: src, src, alt: "", draggable: false }))
                        : [svgNode(cleanup?.icon || ICONS.track)])
                ),
                cover.props ? h(OpenHint, { icon: cover.hint }) : null,
                h(
                    "i",
                    { className: `tp-history-mark tp-history-${action}`, "aria-hidden": true },
                    svgNode(entry.restored ? ICONS.undo : actionIcon[action])
                )
            ),
            h(
                "div",
                { className: "tp-history-text" },
                h(
                    "div",
                    { className: "tp-history-line" },
                    h(
                        "div",
                        { className: "tp-history-names" },
                        h(
                            "div",
                            { className: "tp-history-title" },
                            cleanup ? svgNode(cleanup.icon) : null,
                            h("b", { title }, title),
                            alone ? null : h("span", null, songs.length)
                        ),
                        h(
                            "div",
                            {
                                className: "tp-history-sub",
                                title: [first, second].filter(Boolean).join(alone ? " • " : ", "),
                            },
                            h("em", null, first),
                            second ? (alone ? " • " : ", ") + second : null
                        )
                    ),
                    h(UndoButton, { entry, busy, onRestore })
                ),
                h(
                    "div",
                    { className: "tp-history-line" },
                    h(Covers, {
                        lists: listsOf("removed"),
                        tail,
                        room,
                        peek,
                        onMore: () => setOpen(true),
                    }),
                    h(
                        "button",
                        {
                            type: "button",
                            className: "tp-history-toggle",
                            "aria-expanded": open,
                            "aria-label": t("details"),
                            title: t("details"),
                            onClick: toggle,
                        },
                        h("time", null, when),
                        svgNode(ICONS.chevron)
                    )
                )
            )
        ),
        open
            ? h(
                  "div",
                  { className: "tp-history-details" },
                  h("p", null, facts.filter(Boolean).join(" • ")),
                  ...places.map((place) =>
                      h(Place, {
                          key: `${place.action}|${place.uri}`,
                          place,
                          entry,
                          alone,
                          isHit,
                      })
                  ),
                  busy ? null : h(DeleteRecord, { onDelete })
              )
            : null
    );
}
