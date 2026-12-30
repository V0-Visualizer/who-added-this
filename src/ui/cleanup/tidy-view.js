import { purgePicked } from "../../changes/purge.js";
import { notifyRestored, restoreEntry } from "../../changes/restore.js";
import { findCommon, findIn } from "../../cleanup/common.js";
import { countTracks } from "../../cleanup/counts.js";
import {
    digestOf,
    findMine,
    findOthers,
    findUnplayable,
    findVersions,
    isByMe,
    isByOther,
    playlistsOf,
} from "../../cleanup/digests.js";
import { crowdOf, isHeld } from "../../cleanup/duplicates.js";
import { findForgotten } from "../../cleanup/forgotten.js";
import { entriesOf } from "../../cleanup/entries.js";
import { findKept, kept } from "../../cleanup/kept.js";
import { activeLocaleTag, t } from "../../i18n/index.js";
import { ICONS } from "../../icons.js";
import { listFacts } from "../../lists/sort.js";
import { openTicks } from "../../overlay/open.js";
import { shortcutOf } from "../../keyboard.js";
import { overlayState, updateOverlay } from "../../overlay/state.js";
import { formatDay, people } from "../../people.js";
import { playlistIndex } from "../../playlist-index/index.js";
import { indexStore } from "../../playlist-index/store.js";
import { problems } from "../../reports/problems.js";
import { isProtected, setProtected, updatePrefs } from "../../settings/prefs.js";
import { isShared, learnOwners, learnShared } from "../../shared.js";
import { openInSpotify } from "../../spotify/open.js";
import { CrowdSwitch } from "./copies-view.js";
import { CLEANUP_KINDS, CleanupPills } from "./pills.js";
import { Header } from "../header.js";
import { useLastPlayed } from "../list-sort.js";
import { LongList, placeOf } from "../long-list.js";
import { AdderMenu, PeriodMenu, PickMenu, ScopeSwitch } from "../menus.js";
import {
    BackButton,
    CloseButton,
    EmptyState,
    focusRow,
    Footer,
    Info,
    LockButton,
    MasterTick,
    svgNode,
} from "../parts.js";
import { Adder, Face, SharedMark, SharedNote, usePeople } from "../people.js";
import { OpenHint, openProps } from "../place-row.js";
import { useSongCover } from "../song-cover.js";
import { PlaylistPicker } from "../playlist-picker.js";
import { RemoveButton } from "../purge/purge-view.js";
import { SlideControl } from "../purge/slide-control.js";
import { Artwork } from "../purge/strip.js";
import { findByKey, goalOf, useToss } from "../purge/toss.js";
import { h, React, useEffect, useRef, useState } from "../react.js";

const formatLength = (ms) => {
    const seconds = Math.round(ms / 1000);
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

// One entry of a playlist. facts: what tells it apart, shown under the name.
// action: a button of its own. Without onToggle there is nothing to tick.
function TidyRow({ track, facts, checked, locked, held, gone, action, onToggle }) {
    const cover = useSongCover(track.uri, {
        place: track.playlist,
        at: track,
        unplayable: track.unplayable,
    });
    return h(
        "div",
        {
            className: `tps-strip${checked || !onToggle ? "" : " tps-kept"}${held ? " tp-held" : ""}${gone ? " tp-copies-gone" : ""}`,
            "data-strip": track.key,
            ...(onToggle
                ? {
                      role: "checkbox",
                      tabIndex: locked ? -1 : 0,
                      "aria-checked": checked,
                      "aria-disabled": locked,
                      onMouseEnter: locked ? undefined : focusRow,
                      onClick: () => !locked && onToggle(track),
                      onKeyDown: (e) => {
                          if (e.target !== e.currentTarget) return;
                          if (e.key !== " " && e.key !== "Enter") return;
                          e.preventDefault();
                          e.stopPropagation();
                          if (!locked) onToggle(track);
                      },
                  }
                : null),
        },
        h(Artwork, {
            className: "tps-art",
            imageUrl: track.imageUrl,
            icon: ICONS.track,
            away: gone,
            hint: cover.hint,
            open: cover.props,
        }),
        h(
            "span",
            { className: "tp-item" },
            h(
                "span",
                { className: "tp-item-name", title: `${track.name} • ${track.artists}` },
                track.name,
                track.artists
                    ? h("span", { className: "tp-copy-artist" }, track.artists)
                    : null
            ),
            facts ? h("span", { className: "tp-item-fact", title: facts }, facts) : null,
            isByOther(track) ? h(Adder, { entry: track }) : null
        ),
        action
            ? h(
                  "button",
                  {
                      type: "button",
                      className: "tp-option tp-item-action",
                      title: action.label,
                      "aria-label": action.label,
                      disabled: locked,
                      onClick: (e) => {
                          e.stopPropagation();
                          action.run(track);
                      },
                  },
                  svgNode(action.icon),
                  h("b", null, action.label)
              )
            : null,
        onToggle
            ? h(
                  "span",
                  { className: `tps-tick${checked ? " tps-tick-on" : ""}` },
                  checked ? svgNode(ICONS.check) : null
              )
            : null
    );
}

export function KeptRow({ track, onBack }) {
    return h(TidyRow, {
        track,
        facts: playlistIndex.playlists.get(track.playlist)?.name,
        action: { icon: ICONS.undo, label: t("keptBack"), run: onBack },
    });
}

function Covers({ tracks }) {
    const covers = [...new Set(tracks.map((track) => track.imageUrl).filter(Boolean))];
    return h(
        "span",
        { className: "tp-person-songs", "aria-hidden": true },
        ...covers
            .slice(0, 5)
            .map((src) => h("img", { key: src, src, alt: "", draggable: false }))
    );
}

// Someone who added songs to a playlist, with the covers of the first ones
function PersonRow({ uri, tracks, disabled, onOpen }) {
    const isMe = uri === indexStore.userUri;
    const { image } = people.get(uri);
    const name = isMe ? t("you") : people.get(uri).name;
    return h(
        "button",
        { type: "button", className: "tps-strip tp-person", disabled, onClick: onOpen },
        h(Face, { name, image }),
        h(
            "span",
            { className: "tp-item" },
            h("span", { className: "tp-item-name", title: name }, name),
            h("span", { className: "tp-item-fact" }, t("tracksFound", { count: tracks.length }))
        ),
        h(Covers, { tracks }),
        svgNode(ICONS.chevron)
    );
}

// Which playlist it is, and who made it when that is someone else (owner). The cover opens
// it in Spotify. onOpen: what the rest does, without it that is only to look at.
function PlaylistHead({ group, owner, disabled, onOpen, children }) {
    const maker = owner && people.get(owner);
    const cover = openProps(group.uri);
    return h(
        onOpen ? "button" : "div",
        {
            className: "tp-crew-head",
            ...(onOpen
                ? {
                      type: "button",
                      disabled,
                      "aria-keyshortcuts": "O",
                      onClick: onOpen,
                      onKeyDown: (e) => {
                          if (shortcutOf(e.nativeEvent) !== "o") return;
                          e.preventDefault();
                          e.stopPropagation();
                          openInSpotify(group.uri);
                      },
                  }
                : null),
        },
        h(
            // Inside a button it cannot be one itself.
            onOpen ? "span" : "button",
            {
                className: "tp-crew-art tp-open",
                ...cover,
                ...(onOpen ? null : { type: "button", "aria-label": cover.title }),
            },
            group.imageUrl
                ? h("img", { src: group.imageUrl, alt: "", draggable: false })
                : svgNode(ICONS.playlist),
            h(OpenHint)
        ),
        h(
            "span",
            { className: "tp-item" },
            h("span", { className: "tp-item-name", title: group.name }, group.name),
            maker
                ? h(
                      "span",
                      { className: "tp-item-fact tp-crew-maker", title: t("creatorNote") },
                      h(Face, maker),
                      h("span", null, t("createdBy", { name: maker.name })),
                      svgNode(ICONS.shield)
                  )
                : h(
                      "span",
                      { className: "tp-item-fact" },
                      t("tracksFound", { count: group.tracks.length })
                  )
        ),
        children
    );
}

// A playlist and the people who added songs to it: you, then the ones with the most. Without
// tracks of others it is only to look at, with the songs of its owner.
function PlaylistPeople({ group, owner, disabled, onOpen }) {
    const each = byCount(group.tracks);
    const isEmpty = each.length === 0;
    if (group.mine?.length > 0) each.unshift([indexStore.userUri, group.mine]);
    return h(
        "section",
        { className: "tp-crew", "data-crew": group.uri },
        h(
            PlaylistHead,
            { group, owner, disabled, onOpen: isEmpty ? null : () => onOpen(group.uri, "others") },
            isEmpty ? h(Covers, { tracks: group.kept }) : svgNode(ICONS.chevron)
        ),
        ...each.map(([uri, tracks]) =>
            h(PersonRow, {
                key: uri,
                uri,
                tracks,
                disabled,
                onOpen: () => onOpen(group.uri, uri === indexStore.userUri ? "me" : uri),
            })
        )
    );
}

// Who added them and what, the ones with the most first
const byCount = (tracks) =>
    [...groupBy(tracks, (track) => track.addedBy)].sort(([, a], [, b]) => b.length - a.length);

function groupBy(all, keyOf) {
    const groups = new Map();
    for (const one of all) {
        const key = keyOf(one);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(one);
    }
    return groups;
}

const MOST_THROWN = 100; // covers that fly into the bin
// The two playlists stay chosen while Spotify is open.
const compared = { first: null, second: null };

// Every kind of cleanup but the duplicates, and the page of one playlist (kind
// "playlist", only: its address). Nothing is ticked at first.
export function TidyView({ kind, only, slice, prefs, guards, refreshing, onDragStart }) {
    const isList = kind === "playlist";
    // Shown right away from the index. null while there is none yet.
    const [loaded, setLoaded] = useState(() => (playlistIndex.initialized ? {} : null));
    const [on, setOn] = useState(() => new Set()); // ticked entries
    const [busy, setBusy] = useState(null); // "removing" | "restoring"
    const [outcome, setOutcome] = useState(null);
    const [pair, setPair] = useState(() => ({ ...compared }));
    const [picking, setPicking] = useState(null); // "first" | "second"
    const [by, setBy] = useState(kind === "others" ? "others" : "all");
    const [joined, setJoined] = useState(false); // showing playlists of others
    // What goes there is gone for the people who added it. So it starts with them.
    const [within, setWithin] = useState(null); // only the songs of this playlist
    const [atPeople, setAtPeople] = useState(kind === "others");
    const [showKept, setShowKept] = useState(false);
    const [justKept, setJustKept] = useState(null);
    const [target, setTarget] = useState(null); // the playlist to move to
    const [filter, setFilter] = useState("all"); // of the one playlist
    const [sort, setSort] = useState("order");
    const [query, setQuery] = useState("");
    const mountedRef = useRef(true);
    const mainRef = useRef(null);
    // The page of the people: what of it is drawn, and where it was left
    const crewsDrawn = useRef({}).current;
    const leftAt = useRef(null);
    const toss = useToss();
    useLastPlayed(isList);
    // An undo shows the list from before, as long as it is the same page.
    const page = [filter, pair.first, pair.second, joined].join();
    const before = toss.now?.kind === "out" && toss.now.page === page && toss.now.found;
    const bySong = kind === "versions" || (isList && filter === "versions");
    const byAge = kind === "forgotten" || (isList && filter === "forgotten");

    async function load() {
        try {
            await playlistIndex.sync();
        } catch (err) {
            problems.add("Using the saved index", err);
        }
        if (mountedRef.current) setLoaded({}); // a new object, so it reads again
    }

    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
        };
    }, []);
    useEffect(() => {
        if (!refreshing) load();
    }, [refreshing]);

    // Deleted in the meantime: back to the others.
    const isGone = isList && !playlistIndex.playlists.has(only);
    useEffect(() => {
        if (isGone) updateOverlay({ playlist: null });
    }, [isGone]);

    useEffect(() => {
        const uri = isList ? only : kind === "compare" ? pair.second : null;
        if (!uri) return;
        learnShared([{ uri }]).then(() => {
            if (mountedRef.current) setLoaded((prev) => prev && {});
        });
    }, [pair.second]);

    useEffect(() => {
        if (!joined) return;
        learnOwners(playlistsOf(true)).then(() => {
            if (mountedRef.current) setLoaded((prev) => prev && {});
        });
    }, [joined]);

    const found = React.useMemo(() => {
        if (!loaded) return [];
        if (before) return before;
        if (isList) return findIn(only, filter);
        if (kind === "versions") return prefs.findVersions ? findVersions(joined) : [];
        if (kind === "unplayable") return findUnplayable(joined);
        if (kind === "forgotten") return findForgotten(joined);
        if (kind === "others") return by === "me" ? findMine(joined) : findOthers(joined);
        return findCommon(pair.first, pair.second);
    }, [
        loaded,
        before,
        kind,
        filter,
        pair,
        guards,
        joined,
        kind === "others" && by === "me",
        prefs.forgottenYears,
        prefs.forgottenIn,
        prefs.findVersions,
    ]);
    const keptList = React.useMemo(
        () => (loaded && kind === "forgotten" ? findKept() : []),
        [loaded, kind]
    );

    // By others, one playlist can be open: then its people are the ones to choose from.
    const added = React.useMemo(() => {
        const from = kind === "others" ? (loaded ? findOthers(joined) : []) : found;
        return byCount(
            from
                .filter((group) => !within || group.uri === within)
                .flatMap((group) => group.tracks)
                .filter(isByOther)
        );
    }, [found, within]);
    const adders = added.map(([uri]) => uri);
    const mine = React.useMemo(
        () => (loaded && kind === "others" && (joined || !atPeople) ? findMine(joined) : []),
        [found, joined, atPeople]
    );
    // The playlists on the page of the people. Of someone else's all that you are in: last
    // the ones where nobody else added a song.
    const crews = React.useMemo(() => {
        if (!atPeople || !loaded) return [];
        if (!joined) return found;
        const listed = new Set(found.map((group) => group.uri));
        const byUri = new Map(mine.map(({ uri, tracks }) => [uri, tracks]));
        const quiet = playlistsOf(true)
            .filter((pl) => !listed.has(pl.uri))
            .map((pl) => ({
                uri: pl.uri,
                name: pl.name,
                imageUrl: pl.imageUrl,
                tracks: [],
                kept: entriesOf(pl, ({ addedBy }) => addedBy && addedBy === pl.owner),
            }));
        if (quiet.length > 0) quiet[0].isFirst = true;
        return [...found, ...quiet].map((group) => ({ ...group, mine: byUri.get(group.uri) }));
    }, [found, joined, atPeople, mine]);
    const myCount = crews.reduce((sum, { mine }) => sum + (mine?.length || 0), 0);
    const makers = joined
        ? [
              ...new Set(
                  crews.map(({ uri }) => playlistIndex.playlists.get(uri)?.owner).filter(Boolean)
              ),
          ]
        : [];
    usePeople([...adders, ...makers, indexStore.userUri]);
    // The person can be gone after a removal.
    const who = by.includes(":") && !adders.includes(by) ? "others" : by;
    const matches = (track) =>
        who === "all" ||
        (who === "others" && isByOther(track)) ||
        (who === "me" && isByMe(track)) ||
        track.addedBy === who;

    function arrange(tracks) {
        const locale = activeLocaleTag || "en";
        const needle = query.trim().toLocaleLowerCase(locale);
        const list = tracks.filter((track) =>
            [track.name, track.artists, track.album].some((text) =>
                text?.toLocaleLowerCase(locale).includes(needle)
            )
        );
        const { compare } = new Intl.Collator(locale, { numeric: true });
        const text = {
            title: (track) => track.name,
            artist: (track) => track.artists,
            person: (track) => (track.addedBy ? people.get(track.addedBy).name : ""),
        }[sort];
        // Versions of a song stay together.
        if (bySong || sort === "order") return list;
        if (text) return list.sort((a, b) => compare(text(a), text(b)));
        const turn = sort === "newest" ? -1 : 1;
        return list.sort((a, b) => turn * ((a.addedAt || 0) - (b.addedAt || 0)));
    }

    const { groups, rows } = React.useMemo(() => {
        // A version that matches brings the others of its song along.
        const songs = new Set(
            found.flatMap((group) => group.tracks.filter(matches).map((tr) => tr.song))
        );
        const list = found
            .filter((group) => !within || group.uri === within)
            .map((group) => ({
                ...group,
                tracks: group.tracks.filter((track) =>
                    track.song ? songs.has(track.song) : matches(track)
                ),
            }))
            .filter((group) => group.tracks.length > 0);
        const all = list.flatMap((group) => group.tracks);
        if (kind === "forgotten") all.sort((a, b) => a.addedAt - b.addedAt);
        return { groups: list, rows: isList ? arrange(all) : all };
    }, [found, within, who, sort, query]);

    // What the list is made of: tracks, the names of playlists, and the versions of a song.
    const parts = React.useMemo(() => {
        if (kind === "forgotten" || kind === "compare" || (isList && !bySong)) return rows;
        const tracksOf = groupBy(rows, (track) => track.playlist);
        return groups.flatMap((group) => {
            const tracks = tracksOf.get(group.uri) || [];
            const songs = bySong
                ? [...groupBy(tracks, (track) => track.song)].map(([song, versions]) => ({
                      key: `${group.uri}|${song}`,
                      versions,
                  }))
                : tracks;
            return isList || within || tracks.length === 0 ? songs : [{ group }, ...songs];
        });
    }, [rows, groups, bySong]);

    // What the tick for all of them covers. One version of each song stays.
    const pickable = React.useMemo(() => {
        const fitting = rows.filter(matches);
        if (!bySong) return fitting;
        const left = new Map();
        for (const { song } of rows) left.set(song, (left.get(song) || 0) + 1);
        return [...fitting].reverse().filter(({ song }) => {
            if (left.get(song) < 2) return false;
            left.set(song, left.get(song) - 1);
            return true;
        });
    }, [rows, who]);

    // Compare shows the tracks, but only removes them where it is allowed.
    const affected = isList ? only : kind === "compare" ? pair.second : null;
    const locked = isList && isProtected(only);
    // In your own playlist a note says that it is shared. The playlist of someone
    // else has to be allowed first, and Compare asks for both.
    const others = affected && !locked ? crowdOf(affected) : null;
    const crowd = isList && others === "shared" ? null : others;
    const held = locked || Boolean(crowd && isHeld(affected));
    const chosen = (held ? [] : groups)
        .map((group) => ({ ...group, tracks: group.tracks.filter((tr) => on.has(tr.key)) }))
        .filter((group) => group.tracks.length > 0);
    const selected = countTracks(chosen);

    function toggle(track) {
        setOn((prev) => {
            const next = new Set(prev);
            if (!next.delete(track.key)) next.add(track.key);
            return next;
        });
    }

    function keep(track, yes = true) {
        kept.set(track, yes);
        setJustKept(yes ? track : null);
        setOn((prev) => new Set([...prev].filter((key) => key !== track.key)));
        setLoaded({});
    }

    function choose(next) {
        Object.assign(compared, next);
        setPair({ ...compared });
        setOn(new Set());
        setPicking(null);
    }

    function describe(result) {
        const { name } = result.target || {};
        if (result.moveFailed) return t("moveFailed", { name });
        if (result.failures.length > 0) {
            return t("copiesFailed", { list: result.failures.join(", ") });
        }
        return name
            ? t("tracksMoved", { name, count: result.removed })
            : t("tracksRemoved", { count: result.removed });
    }

    async function remove() {
        if (busy || selected === 0) return;
        setBusy("removing");
        setOutcome(null);
        setJustKept(null);
        const cleanup = {
            kind: isList ? filter : kind,
            ...(byAge ? { years: prefs.forgottenYears, year: prefs.forgottenIn } : null),
            by: who === "all" || who === kind ? undefined : who,
            // The playlist that kept its tracks
            kept: kind === "compare" ? nameOf(pair.first) : undefined,
        };
        const thrown = rows.filter((track) => on.has(track.key)).slice(0, MOST_THROWN);
        const flight = {
            page,
            found,
            goals: target ? [goalOf(target.uri, target)] : undefined,
            coverOf: (key) => thrown.find((track) => track.key === key).imageUrl,
            findFrame: (key) =>
                findByKey(mainRef.current, "strip", key)?.querySelector(".tps-art") || "air",
        };
        toss.start("in", thrown.map(({ key }) => key), flight);
        const result = await purgePicked(
            chosen,
            // All tracks of a playlist: no kind of cleanup
            cleanup.kind === "all" ? undefined : cleanup,
            target,
            (uri, ok) => {
                for (const { key, playlist } of thrown) {
                    if (playlist === uri) toss.land(key, ok);
                }
            },
            kind === "compare" ? pair.first : null
        );
        await toss.settle();
        if (!mountedRef.current || !overlayState.open)
            Spicetify.showNotification(describe(result), result.failures.length > 0);
        if (!mountedRef.current) return;
        toss.clear();
        setOutcome({ ...result, thrown, flight });
        if (!result.moveFailed) {
            setOn(new Set());
            setTarget(null);
        }
        setLoaded({});
        setBusy(null);
    }

    async function undo() {
        if (busy) return;
        setBusy("restoring");
        const { thrown, flight } = outcome;
        const land = (uri) => {
            for (const { key, playlist } of thrown) if (playlist === uri) toss.land(key);
        };
        toss.start("out", thrown.map(({ key }) => key).reverse(), flight);
        const failures = await restoreEntry(outcome.entry, ({ playlists }) => {
            for (const { uri, restored } of playlists) if (restored) land(uri);
        });
        await toss.settle();
        if (failures) notifyRestored(outcome.entry, failures);
        if (!mountedRef.current) return;
        if (failures?.length === 0) setOutcome(null);
        await load();
        if (!mountedRef.current) return;
        toss.clear();
        setBusy(null);
    }

    const crewAt = (uri) =>
        uri && mainRef.current.querySelector(`[data-crew="${CSS.escape(uri)}"]`);
    // Back at the people, the page is where it was left.
    React.useLayoutEffect(() => {
        if (!atPeople || !leftAt.current) return;
        const { top, playlist, y } = leftAt.current;
        const list = mainRef.current.querySelector(".tp-scroll");
        list.scrollTop = top;
        // What is above it can have another height now, so the playlist itself counts.
        const crew = crewAt(playlist);
        if (crew) list.scrollTop += crew.getBoundingClientRect().top - y;
    }, [atPeople]);

    if (isGone) return null;
    if (picking === "move") {
        return h(PlaylistPicker, {
            title: t("moveTitle"),
            fresh: true,
            without: affected,
            onPick: ({ uri, id, name, isNew }) => {
                setTarget({ uri, id, name, isNew });
                setPicking(null);
            },
            onBack: () => setPicking(null),
            onDragStart,
        });
    }
    if (picking) {
        return h(PlaylistPicker, {
            title: t("comparePick"),
            without: picking === "first" ? pair.second : pair.first,
            onPick: (pl) => choose({ [picking]: pl.uri }),
            onBack: () => setPicking(null),
            onDragStart,
        });
    }

    const nameOf = (uri) => playlistIndex.playlists.get(uri)?.name;
    const ready = kind !== "compare" || (nameOf(pair.first) && nameOf(pair.second));
    const action = { icon: ICONS.shield, label: t("forgottenKeep"), run: keep };

    function factsOf(track) {
        if (bySong) {
            return [track.album, formatLength(track.duration), `#${track.index + 1}`]
                .filter(Boolean)
                .join(" • ");
        }
        if (isList) {
            // Of someone else's track the date is in the line below.
            const date = track.addedAt && !isByOther(track) && formatDay(track.addedAt);
            return [`#${track.index + 1}`, date, track.album].filter(Boolean).join(" • ");
        }
        if (kind !== "forgotten") return track.album;
        // Of someone else's track the date is in the line below.
        return isByOther(track)
            ? nameOf(track.playlist)
            : `${nameOf(track.playlist)} • ${formatDay(track.addedAt)}`;
    }

    const row = (track) =>
        h(TidyRow, {
            key: track.key,
            track,
            facts: factsOf(track),
            checked: !held && on.has(track.key),
            locked: Boolean(busy) || held,
            held: held && !locked,
            gone: toss.gone.has(track.key),
            action: kind === "forgotten" ? action : null,
            onToggle: locked ? null : toggle, // only to look at
        });

    function part(item) {
        const { group, versions } = item;
        if (group) {
            return h(
                "div",
                { key: group.uri, className: "tp-tidy-list" },
                h("span", { title: group.name }, group.name),
                isShared(group.uri) ? h(SharedMark) : null,
                kind === "versions" ? null : h("small", null, group.tracks.length)
            );
        }
        if (!versions) return row(item);
        return h(
            "div",
            { key: item.key, className: "tp-song", role: "group" },
            h(
                "div",
                { className: "tp-song-mark" },
                svgNode(ICONS.versions),
                t("versionsBadge", { count: versions.length })
            ),
            ...versions.map(row)
        );
    }

    // The shield keeps its tracks, the bin loses them.
    const side = (which) => {
        const pl = playlistIndex.playlists.get(pair[which]);
        const goes = which === "second";
        const fate = goes ? t("copyGoes") : t("copyStays");
        return h(
            "button",
            {
                type: "button",
                className: `tp-side${goes ? " tp-side-goes" : ""}`,
                disabled: Boolean(busy),
                title: pl?.name,
                "aria-label": `${fate}: ${pl?.name || t("comparePick")}`,
                onClick: () => setPicking(which),
            },
            pl?.imageUrl
                ? h("img", { src: pl.imageUrl, alt: "", draggable: false })
                : pl
                  ? h("span", { className: "tp-side-art" }, svgNode(ICONS.playlist))
                  : null,
            h(
                "span",
                { className: `tp-side-text${pl ? "" : " tp-side-none"}` },
                h("b", null, pl?.name || t("comparePick")),
                h("small", null, fate)
            ),
            h(
                "span",
                { className: "tp-side-mark" },
                svgNode(goes ? ICONS.trash : ICONS.shield)
            )
        );
    };

    const hint = {
        versions: t("versionsHint"),
        unplayable: t("unplayableHint"),
        forgotten: t("forgottenHint"),
        others: t("othersHint"),
        compare: t("compareHint"),
        playlist: t("playlistHint"),
    }[kind];
    const nothing = {
        versions: t("versionsEmpty"),
        unplayable: t("unplayableEmpty"),
        forgotten: t("forgottenEmpty"),
        others: who === "others" ? t("othersEmpty") : t("historyNoMatch"),
        compare: isProtected(pair.second) ? t("copiesLockedHint") : t("compareEmpty"),
        playlist: t("historyNoMatch"),
    }[kind];
    const [, icon] = CLEANUP_KINDS.find(([id]) => id === kind) || [, ICONS.emptySearch];
    // Without a name one could not tell them apart.
    const named = adders.filter((uri) => people.load().has(uri));
    const choices = [kind === "others" ? "others" : "all", "others", "me", ...named];
    // How many songs of each there are, which leaves out who has none.
    const counts = new Map(added.map(([uri, tracks]) => [uri, tracks.length]));
    counts.set("others", [...counts.values()].reduce((sum, n) => sum + n, 0));
    counts.set(
        "me",
        mine
            .filter((group) => !within || group.uri === within)
            .reduce((sum, { tracks }) => sum + tracks.length, 0)
    );
    const place = within && playlistIndex.playlists.get(within);
    const hasJoined = !isList && playlistsOf(true).length > 0;
    const hasMenu = kind === "others" || adders.length > 0 || hasJoined;
    const ticked = pickable.filter((track) => on.has(track.key)).length;

    // Another part of the list: the ticks start over.
    const anew = (set) => (value) => {
        setOn(new Set());
        set(value);
    };

    function listMenus() {
        const digest = digestOf(playlistIndex.playlists.get(only));
        const count = (name) => findIn(only, name)[0]?.tracks.length || 0;
        const filters = [
            ["all", t("filterAll"), ICONS.track, count("all")],
            ...CLEANUP_KINDS.filter(
                ([id]) =>
                    ["copies", "unplayable", "forgotten"].includes(id) ||
                    (id === "versions" && prefs.findVersions)
            ).map(([id, mark, label]) => [
                id,
                t(label),
                mark,
                // Any period can be chosen there.
                id === "forgotten" ? (digest.dated.length ? undefined : 0) : count(id),
            ]),
        ];
        const sorts = [
            ["order", t("sortOrder"), ICONS.list],
            ["newest", t("sortNewest"), ICONS.clock],
            ["oldest", t("sortOldest"), ICONS.history],
            ["title", t("sortTitle"), ICONS.track],
            ["artist", t("sortArtist"), ICONS.library],
            adders.length > 0 ? ["person", t("sortPerson"), ICONS.people] : null,
        ].filter(Boolean);
        return [
            h(PickMenu, {
                key: "filter",
                className: "tp-filter",
                icon: ICONS.filter,
                title: t("filterLabel"),
                choices: filters,
                value: filter,
                on: filter !== "all",
                disabled: Boolean(busy),
                onChange: anew(setFilter),
            }),
            bySong
                ? null
                : h(PickMenu, {
                      key: "sort",
                      className: "tp-sort",
                      icon: ICONS.sort,
                      title: t("sortLabel"),
                      choices: sorts,
                      value: sorts.some(([id]) => id === sort) ? sort : "order",
                      bare: true,
                      on: sort !== "order",
                      disabled: Boolean(busy),
                      onChange: setSort,
                  }),
        ];
    }

    // Whose songs to look at: in one playlist (its uri), or everywhere (null)
    const open = (playlist, id) => {
        const list = mainRef.current.querySelector(".tp-scroll");
        leftAt.current = {
            ...placeOf(crewsDrawn),
            top: list.scrollTop,
            playlist,
            y: crewAt(playlist)?.getBoundingClientRect().top,
        };
        setWithin(playlist);
        setBy(id);
        setAtPeople(false);
    };
    const crew = (group) => [
        group.isFirst
            ? h("div", { key: "quiet", className: "tp-crew-quiet" }, t("crewQuiet"))
            : null,
        h(PlaylistPeople, {
            key: group.uri,
            group,
            owner: joined ? playlistIndex.playlists.get(group.uri)?.owner : null,
            disabled: Boolean(busy),
            onOpen: open,
        }),
    ];

    function bar() {
        if (atPeople) {
            return [
                hasJoined || joined
                    ? h(ScopeSwitch, {
                          key: "scope",
                          joined,
                          disabled: Boolean(busy),
                          onChange: (value) => {
                              leftAt.current = null;
                              setJoined(value);
                          },
                      })
                    : h("span", { key: "hint", className: "tp-bar-hint", title: hint }, hint),
            ];
        }
        if (kind === "compare") {
            return [
                side("first"),
                h(
                    "button",
                    {
                        key: "swap",
                        type: "button",
                        className: "tp-tool",
                        title: t("compareSwap"),
                        "aria-label": t("compareSwap"),
                        disabled: Boolean(busy),
                        onClick: () => choose({ first: pair.second, second: pair.first }),
                    },
                    svgNode(ICONS.swap)
                ),
                side("second"),
            ];
        }
        return [
            ...(isList ? listMenus() : []),
            kind === "others"
                ? h(BackButton, {
                      key: "people",
                      onClick: () => {
                          if (busy) return;
                          setOn(new Set());
                          setBy("others");
                          setWithin(null);
                          setAtPeople(true);
                      },
                  })
                : null,
            byAge && !showKept
                ? h(PeriodMenu, {
                      key: "period",
                      prefs,
                      joined,
                      disabled: Boolean(busy),
                      onChange: (change) => {
                          setOn(new Set());
                          updatePrefs(change);
                      },
                  })
                : null,
            hasMenu && !showKept
                ? h(AdderMenu, {
                      key: "by",
                      value: who,
                      choices: [...new Set(choices)].filter(
                          (id) => kind !== "others" || id === who || counts.get(id) > 0
                      ),
                      counts: kind === "others" ? counts : undefined,
                      maker: joined ? place?.owner : null,
                      disabled: Boolean(busy),
                      onChange: anew(setBy),
                      // By others, the page before this one asks whose playlists.
                      joined: kind !== "others" && (hasJoined || joined) ? joined : undefined,
                      onScope: anew(setJoined),
                  })
                : null,
            !hasMenu && kind !== "forgotten" && !isList
                ? h("span", { key: "hint", className: "tp-bar-hint", title: hint }, hint)
                : null,
            kind === "forgotten"
                ? h(
                      "button",
                      {
                          key: "kept",
                          type: "button",
                          className: `tp-option tp-kept-toggle${showKept ? " tp-option-on" : ""}`,
                          "aria-pressed": showKept,
                          title: t("keptTracks"),
                          "aria-label": `${t("keptTracks")}: ${keptList.length}`,
                          disabled: Boolean(busy),
                          onClick: () => {
                              setOn(new Set());
                              setShowKept(!showKept);
                          },
                      },
                      svgNode(ICONS.shield),
                      showKept ? h("b", null, t("keptTracks")) : null,
                      String(keptList.length)
                  )
                : null,
        ];
    }

    const noteBox = (className, icon, text) =>
        h(
            "div",
            { className: `tp-creator-note ${className}` },
            svgNode(icon),
            h("span", null, t(text))
        );

    const master = (disabled) =>
        h(MasterTick, {
            total: pickable.length,
            // A search only hides rows, what is ticked behind it still counts.
            picked: ticked || (selected > 0 ? 1 : 0),
            disabled,
            onPick: () => {
                const keys = pickable.map((track) => track.key);
                const all = ticked === keys.length;
                if (isList && !bySong) {
                    setOn((prev) => {
                        const next = new Set(prev);
                        for (const key of keys) all ? next.delete(key) : next.add(key);
                        return next;
                    });
                } else setOn(new Set(all ? [] : keys));
            },
        });

    const note = (text, button) =>
        h(
            "div",
            { className: "tp-copies-done", role: "status" },
            h("b", { title: text }, text),
            button
        );
    const undoButton = (onClick) =>
        h(
            "button",
            {
                type: "button",
                className: "tp-btn tp-btn-primary tp-btn-xs",
                "data-key": "undo",
                disabled: Boolean(busy),
                onClick,
            },
            svgNode(busy ? ICONS.spinner : ICONS.undo),
            t("undo")
        );

    // What to do with the ticked tracks, other than removing them.
    function acts() {
        const none = selected === 0 || Boolean(busy);
        const crowded = chosen.filter((group) => isShared(group.uri));
        const label = target ? t("movingTo", { name: target.name }) : t("moveTo");
        const uris = chosen.flatMap(({ tracks }) => tracks.map(({ uri }) => uri));
        const add = () =>
            openTicks(uris, {
                back: isList
                    ? { tab: "playlists", playlist: only }
                    : { tab: "copies", kind, copiesOf: null },
            });
        return h(
            "div",
            { className: `tp-acts${selected === 0 && !target ? " tp-acts-idle" : ""}` },
            target
                ? null
                : h(
                      "button",
                      {
                          type: "button",
                          className: "tp-option tp-ticks-open",
                          "data-key": "a",
                          title: t("ticksMenu"),
                          "aria-label": t("ticksMenu"),
                          disabled: none,
                          onClick: add,
                      },
                      svgNode(ICONS.plus),
                      h("b", null, t("ticksShort"))
                  ),
            h(
                "button",
                {
                    type: "button",
                    className: `tp-option tp-move${target ? " tp-option-on" : ""}`,
                    "data-key": "m",
                    title: target ? t("moveStop") : label,
                    "aria-label": target ? `${label}. ${t("moveStop")}` : label,
                    disabled: target ? Boolean(busy) : none,
                    onClick: () => (target ? setTarget(null) : setPicking("move")),
                },
                svgNode(ICONS.move),
                h("b", null, label),
                target ? svgNode(ICONS.close) : null
            ),
            h(SharedNote, { playlists: crowded }),
            outcome?.entry && crowded.length === 0
                ? h(
                      "button",
                      {
                          type: "button",
                          className: "tp-option tp-acts-undo",
                          "data-key": "undo",
                          title: t("undo"),
                          "aria-label": t("undo"),
                          disabled: Boolean(busy),
                          onClick: undo,
                      },
                      svgNode(busy ? ICONS.spinner : ICONS.undo)
                  )
                : null
        );
    }
    const opened = isList ? playlistIndex.playlists.get(only) : null;
    const count = showKept ? keptList.length : rows.length;
    const playedFact = opened && listFacts.played(only);

    // There is nothing to tick among the people, only a last removal to take back.
    const idle = atPeople && (count > 0 || crews.length > 0) && !outcome && !busy;

    // Always there, so a message never pushes the list.
    const options = () =>
        h(
            "div",
            { className: "tp-options" },
            selected > 0 || target
                ? acts()
                : locked
                  ? note(t("copiesLockedHint"), null)
                  : justKept
                  ? note(
                        t("keptDone", { name: justKept.name }),
                        undoButton(() => keep(justKept, false))
                    )
                  : outcome
                    ? note(describe(outcome), outcome.entry ? undoButton(undo) : null)
                    : showKept || held
                      ? null
                      : acts()
        );

    return h(
        "div",
        { className: "tp-main tp-copies tp-tidy", ref: mainRef },
        opened
            ? h(
                  "div",
                  { className: "tp-header", onMouseDown: onDragStart },
                  h(BackButton, { onClick: () => updateOverlay({ playlist: null }) }),
                  opened.imageUrl
                      ? h("img", {
                            className: "tp-cover tp-open",
                            src: opened.imageUrl,
                            alt: "",
                            draggable: false,
                            ...openProps(only),
                        })
                      : null,
                  h(
                      "div",
                      { className: "tp-title-wrap" },
                      h(
                          "div",
                          { className: "tp-title-line" },
                          h("div", { className: "tp-title", title: opened.name }, opened.name),
                          h(Info, { text: hint })
                      ),
                      h(
                          "div",
                          { className: "tp-subtitle", title: playedFact?.title },
                          [
                              t("tracksFound", { count }),
                              playedFact && t("playedAgo", { when: playedFact.text }),
                          ]
                              .filter(Boolean)
                              .join(" • ")
                      )
                  ),
                  h(LockButton, {
                      on: locked,
                      onToggle: () => {
                          setOn(new Set());
                          setTarget(null);
                          setProtected(only, locked ? null : opened);
                      },
                  }),
                  h(CloseButton)
              )
            : h(Header, {
                  title: t("tabCleanup"),
                  subtitle: t("tracksFound", { count }),
                  info: `${hint} ${t("lockedLeftOut")}`,
                  onDragStart,
              }),
        isList
            ? h(
                  "div",
                  { className: "tp-search-wrap" },
                  h(
                      "div",
                      { className: "tp-search-box" },
                      svgNode(ICONS.search),
                      h("input", {
                          className: "tp-search-input",
                          type: "text",
                          placeholder: t("searchTracks"),
                          "aria-label": t("searchTracks"),
                          value: query,
                          onChange: (e) => setQuery(e.target.value),
                      })
                  )
              )
            : h(CleanupPills, { active: kind, prefs }),
        h(
            "div",
            { className: `tp-tidy-bar${kind === "compare" ? " tp-pair" : ""}` },
            ...bar(),
            showKept || atPeople || kind === "compare" || held ? null : master(Boolean(busy))
        ),
        h(
            "div",
            { className: "tp-scroll", key: showKept ? "kept" : atPeople ? "people" : "list" },
            !loaded
                ? h(EmptyState, { icon: ICONS.spinner, text: t("scanning") })
                : count === 0 && crews.length === 0
                  ? h(
                        EmptyState,
                        joined && !showKept
                            ? { icon: ICONS.shield, text: t("creatorNote") }
                            : showKept
                              ? { icon: ICONS.shield, text: t("keptEmpty") }
                              : { icon, text: ready ? nothing : hint }
                    )
                  : showKept
                    ? h(LongList, {
                          items: keptList,
                          render: (track) =>
                              h(KeptRow, {
                                  key: track.key,
                                  track,
                                  onBack: () => keep(track, false),
                              }),
                      })
                    : [
                          place
                              ? h(
                                    "div",
                                    { key: "place", className: "tp-place" },
                                    h(PlaylistHead, {
                                        group: { ...place, tracks: rows },
                                        owner: joined ? place.owner : null,
                                    })
                                )
                              : null,
                          atPeople || (joined && !place)
                              ? h(
                                    "div",
                                    { key: "notes", className: "tp-notes" },
                                    atPeople
                                        ? noteBox("tp-loss-note", ICONS.warning, "othersLoss")
                                        : null,
                                    joined ? noteBox("", ICONS.shield, "creatorSafe") : null
                                )
                              : null,
                          atPeople
                              ? h(
                                    "div",
                                    { key: "who", className: "tp-crew-title" },
                                    h(
                                        "span",
                                        null,
                                        joined ? null : h("b", null, t("crewMine")),
                                        joined
                                            ? h(
                                                  "small",
                                                  null,
                                                  ...[
                                                      t("creatorsFound", { count: makers.length }),
                                                      t("playlistsFound", { count: crews.length }),
                                                      t("mineFound", { count: myCount }),
                                                  ].map((text) => h("span", { key: text }, text))
                                              )
                                            : null
                                    ),
                                    count > 0 &&
                                        h(
                                            "button",
                                            {
                                                type: "button",
                                                className: "tp-option",
                                                disabled: Boolean(busy),
                                                onClick: () => open(null, "others"),
                                            },
                                            h("b", null, t("showAll")),
                                            count
                                        )
                                )
                              : null,
                          crowd
                              ? h(CrowdSwitch, {
                                    key: "crowd",
                                    crowd,
                                    disabled: Boolean(busy),
                                })
                              : null,
                          kind === "compare"
                              ? h(
                                    "div",
                                    { key: "all", className: "tp-tidy-list tp-tidy-all" },
                                    h("span", null, t("tracksFound", { count })),
                                    held ? null : master(Boolean(busy))
                                )
                              : null,
                          atPeople
                              ? h(LongList, {
                                    key: "people",
                                    items: crews,
                                    size: 6,
                                    rowHigh: 180,
                                    render: crew,
                                    memory: crewsDrawn,
                                    start: leftAt.current,
                                })
                              : h(LongList, {
                                    key: "list",
                                    items: parts,
                                    size: bySong ? 8 : 20,
                                    rowHigh: bySong ? 160 : 58,
                                    render: part,
                                }),
                      ]
        ),
        toss.tray,
        slice && !idle ? options() : null,
        idle
            ? null
            : slice
              ? h(
                    "div",
                    { className: "tps-dock" },
                    h(SlideControl, {
                        label:
                            busy === "removing"
                                ? t("removing")
                                : target
                                  ? t("slideMove")
                                  : t("slideRemove"),
                        count: busy ? 0 : selected,
                        icon: ICONS.slide,
                        armedIcon: target ? ICONS.move : ICONS.trash,
                        busy: busy === "removing",
                        disabled: selected === 0 || busy === "restoring",
                        onDone: remove,
                    })
                )
              : h(
                    Footer,
                    null,
                    options(),
                    h(RemoveButton, {
                        label: t(target ? "moveCount" : "removeCount", { count: selected }),
                        question: target
                            ? t("tracksMoveAsk", { count: selected, name: target.name })
                            : t("tracksAsk", { count: selected }),
                        busy: busy === "removing",
                        disabled: selected === 0 || Boolean(busy),
                        onRemove: remove,
                    })
                )
    );
}
