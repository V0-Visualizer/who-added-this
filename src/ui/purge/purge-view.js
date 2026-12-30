import { purgeTrack } from "../../changes/purge.js";
import { notifyRestored, restoreEntry } from "../../changes/restore.js";
import { isByOther } from "../../cleanup/digests.js";
import { LIKED_KEY } from "../../constants.js";
import { t } from "../../i18n/index.js";
import { ICONS } from "../../icons.js";
import { openTicks } from "../../overlay/open.js";
import { finishOverlay, overlayState } from "../../overlay/state.js";
import { isProtected, setProtected, userPrefs } from "../../settings/prefs.js";
import { countOfEntry } from "../../settings/stats.js";
import { supportNote } from "../../settings/support.js";
import { isShared } from "../../shared.js";
import { urisOf } from "../../spotify/playlists.js";
import { Header } from "../header.js";
import { EmptyTrack, Footer, Info, SupportCue, svgNode } from "../parts.js";
import { SharedNote, usePeople } from "../people.js";
import { PlaceRow } from "../place-row.js";
import { PlaylistPicker } from "../playlist-picker.js";
import { COVER_KEY } from "./strip.js";
import { findByKey, usePurgeToss } from "./toss.js";
import { h, useEffect, useRef, useState } from "../react.js";

// Between the list and the slider: move instead of remove, and who else it affects.
export function PurgeOptions({ purge, track, onMove }) {
    const { target } = purge;
    if (purge.totalFound === 0) return null;
    const label = target ? t("movingTo", { name: target.name }) : t("moveTo");
    return h(
        "div",
        { className: "tp-options" },
        target
            ? null
            : h(
                  "button",
                  {
                      type: "button",
                      className: "tp-option tp-ticks-open",
                      "data-key": "a",
                      disabled: purge.phase !== "select",
                      title: t("ticksMenu"),
                      "aria-label": t("ticksMenu"),
                      onClick: () => openTicks(urisOf(track), { back: true }),
                  },
                  svgNode(ICONS.plus),
                  h("b", null, t("ticksShort"))
              ),
        h(
            "button",
            {
                type: "button",
                "data-key": "m",
                className: `tp-option tp-move${target ? " tp-option-on" : ""}`,
                disabled: purge.phase !== "select",
                title: target ? t("moveStop") : label,
                "aria-label": target ? `${label}. ${t("moveStop")}` : label,
                onClick: () => (target ? purge.moveTo(null) : onMove()),
            },
            svgNode(ICONS.move),
            h("b", null, label),
            target ? svgNode(ICONS.close) : null
        ),
        h(SharedNote, { playlists: purge.shared })
    );
}

export const pickerFor = (purge, scanResult, onDragStart, close) => ({
    title: t("moveTitle"),
    fresh: true,
    has: scanResult.playlists.map((pl) => pl.uri),
    onPick: (pl) => {
        purge.moveTo({ uri: pl.uri, id: pl.id, name: pl.name, isNew: pl.isNew });
        close();
    },
    onBack: close,
    onDragStart,
});

export const addersOf = (playlists) =>
    playlists
        .flatMap((pl) => pl.occurrences)
        .filter(isByOther)
        .map((occ) => occ.addedBy);

// Selection, removal and undo, shared by every layout.
export function usePurge(purgeData) {
    const { track, scanResult } = purgeData;
    const [removeLiked, setRemoveLiked] = useState(
        Boolean(scanResult.liked) && !isProtected(LIKED_KEY)
    );
    const [target, setTarget] = useState(null); // the playlist to move to
    const [selectedMap, setSelectedMap] = useState(() => {
        const map = {};
        for (const pl of scanResult.playlists) {
            map[pl.uri] =
                !isProtected(pl.uri) && !(userPrefs.sharedOff && isShared(pl.uri));
        }
        return map;
    });
    const [steps, setSteps] = useState({});
    const [phase, setPhase] = useState("select"); // select | removing | removed | restoring | restored
    const [outcome, setOutcome] = useState(null); // { entry, removed, failures }
    const [cue, setCue] = useState(false); // a good moment for the support screen
    const [asking, setAsking] = useState(null); // the locked playlist in question

    const mountedRef = useRef(true);
    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
        };
    }, []);

    const selectedPlaylists = scanResult.playlists.filter((pl) => selectedMap[pl.uri]);
    const totalFound = (scanResult.liked ? 1 : 0) + scanResult.playlists.length;
    const totalSelected = (removeLiked ? 1 : 0) + selectedPlaylists.length;
    // Select all leaves protected playlists as they are.
    const open = scanResult.playlists.filter(
        (pl) => !isProtected(pl.uri) && pl.uri !== target?.uri
    );
    const likedOpen = Boolean(scanResult.liked) && !isProtected(LIKED_KEY);
    const allSelected =
        (likedOpen || open.length > 0) &&
        (!likedOpen || removeLiked) &&
        open.every((pl) => selectedMap[pl.uri]);

    function toggleAll() {
        const next = !allSelected;
        if (!next) {
            setRemoveLiked(false);
            setSelectedMap({});
            return;
        }
        if (likedOpen) setRemoveLiked(true);
        setSelectedMap((prev) => ({
            ...prev,
            ...Object.fromEntries(open.map((pl) => [pl.uri, true])),
        }));
    }

    // The track stays in the playlist it moves to, or arrives there.
    function moveTo(pl) {
        setTarget(pl);
        setAsking(null);
        if (pl) setTicked(pl.uri, false);
    }

    function removedMessage(removed) {
        if (target) return t("movedDone", { name: track.name, playlist: target.name });
        return removed === 1
            ? t("removedSuccessOne", { name: track.name })
            : t("removedSuccessMany", { name: track.name, count: removed });
    }

    async function handleRemove() {
        if (totalSelected === 0 || phase !== "select") return;
        setAsking(null);
        setPhase("removing");

        const result = await purgeTrack(
            track,
            { liked: removeLiked, playlists: selectedPlaylists, target },
            (key, step) => setSteps((prev) => ({ ...prev, [key]: step }))
        );

        const playing = Spicetify.Player.data?.item?.uri;
        if (
            userPrefs.skipAfterRemove &&
            result.removed &&
            urisOf(track).includes(playing)
        ) {
            Spicetify.Player.next();
        }

        const support =
            result.removed > 0 &&
            mountedRef.current &&
            overlayState.open &&
            result.failures.length === 0 &&
            supportNote.isGoodMoment(countOfEntry(result.entry));
        if (mountedRef.current) {
            setCue(support);
            setOutcome(result);
            setPhase("removed");
            if (overlayState.open) return;
        }
        // The panel was closed while removing: report outside it.
        if (result.moveFailed) {
            Spicetify.showNotification(t("moveFailed", { name: target.name }), true);
        } else if (result.failures.length === 0) {
            Spicetify.showNotification(removedMessage(result.removed));
        } else {
            Spicetify.showNotification(
                t("removedPartial", {
                    removed: result.removed,
                    failed: result.failures.length,
                }),
                true
            );
        }
    }

    async function handleUndo() {
        if (phase !== "removed" || !outcome?.entry) return;
        setPhase("restoring");
        const failures = await restoreEntry(outcome.entry);
        if (failures === null) return;
        if (mountedRef.current && failures.length === 0) {
            setPhase("restored");
            if (overlayState.open) return;
        }
        else if (mountedRef.current) setPhase("removed");
        notifyRestored(outcome.entry, failures);
    }

    function setTicked(key, on) {
        if (on && key === target?.uri) setTarget(null);
        if (key === LIKED_KEY) setRemoveLiked(on);
        else setSelectedMap((prev) => ({ ...prev, [key]: on }));
    }

    function toggle(key) {
        const on = key === LIKED_KEY ? removeLiked : Boolean(selectedMap[key]);
        const ask = !on && isProtected(key);
        setAsking(ask ? key : null);
        if (!ask) setTicked(key, !on);
    }

    function answer(yes) {
        if (yes && asking) setTicked(asking, true);
        setAsking(null);
    }

    // A locked playlist starts unticked. Ticking it for one track takes a second yes.
    function toggleProtected(key) {
        if (phase !== "select") return;
        const pl = scanResult.playlists.find((item) => item.uri === key);
        const protect = !isProtected(key);
        setProtected(key, protect ? pl || { name: t("likedSongs") } : null);
        setAsking(null);
        setTicked(key, !protect);
    }

    function message() {
        if (!outcome) return null;
        if (phase === "restored") return t("restoredSuccess", { name: track.name });
        if (outcome.moveFailed) return t("moveFailed", { name: target.name });
        return outcome.failures.length > 0
            ? t("removedPartial", {
                  removed: outcome.removed,
                  failed: outcome.failures.length,
              })
            : removedMessage(outcome.removed);
    }

    return {
        phase,
        steps,
        outcome,
        removeLiked,
        selectedMap,
        totalFound,
        totalSelected,
        allSelected,
        toggle,
        asking: phase === "select" ? asking : null,
        answer,
        toggleAll,
        toggleProtected,
        target,
        moveTo,
        shared: selectedPlaylists.filter((pl) => isShared(pl.uri)),
        cue: phase === "removed" && cue,
        message,
        remove: handleRemove,
        undo: handleUndo,
    };
}

// Asks once more before it removes. The slider does not need this.
export function RemoveButton({ label, question, busy, disabled, onRemove, children }) {
    const [asking, setAsking] = useState(false);
    const noRef = useRef(null);
    useEffect(() => setAsking(false), [question]);
    useEffect(() => {
        if (asking) noRef.current.focus({ preventScroll: true });
    }, [asking]);
    const button = (className, props, ...content) =>
        h(
            "button",
            { type: "button", className: `tp-btn ${className}`, ...props },
            ...content
        );

    if (asking && !busy && !disabled) {
        return h(
            "div",
            { className: "tp-footer-end tp-sure" },
            h("span", { role: "alert" }, question),
            button(
                "tp-btn-ghost",
                { ref: noRef, onClick: () => setAsking(false) },
                t("no")
            ),
            button(
                "tp-btn-danger tp-sure-yes",
                {
                    onClick: (e) => {
                        // The second half of a double click is not an answer.
                        if (e.detail > 1) return;
                        setAsking(false);
                        onRemove();
                    },
                },
                t("yes")
            )
        );
    }
    return h(
        "div",
        { className: "tp-footer-end" },
        children,
        button(
            "tp-btn-danger",
            { disabled: disabled || busy, onClick: () => setAsking(true) },
            busy ? svgNode(ICONS.spinner) : null,
            busy ? t("removing") : label
        )
    );
}

export function PurgeView({ purgeData, onDragStart }) {
    const { track, scanResult } = purgeData;
    const purge = usePurge(purgeData);
    const { phase, steps, outcome, removeLiked, selectedMap } = purge;
    const { totalFound, totalSelected, allSelected } = purge;
    const mainRef = useRef(null);
    const places = [
        ...(scanResult.liked ? [{ key: LIKED_KEY }] : []),
        ...scanResult.playlists.map(({ uri }) => ({ key: uri })),
    ];
    const { toss, view, away, isAway, remove, undo, tray } = usePurgeToss(
        purge,
        places,
        track,
        (key) =>
            key === COVER_KEY
                ? mainRef.current.querySelector(".tp-header .tp-cover")
                : findByKey(mainRef.current, "place", key)?.querySelector(".tp-row-art")
    );
    const removing = view === "removing" || view === "restoring";
    const [picking, setPicking] = useState(false);
    usePeople(addersOf(scanResult.playlists));
    if (picking) {
        return h(
            PlaylistPicker,
            pickerFor(purge, scanResult, onDragStart, () => setPicking(false))
        );
    }

    const header = h(Header, {
        title: track.name,
        subtitle: track.artists,
        track,
        onDragStart,
    });

    if (outcome && !toss) {
        const restored = phase === "restored";
        const restoring = phase === "restoring";
        const partial = outcome.failures.length > 0;
        return h(
            "div",
            { className: "tp-main" },
            header,
            h(
                "div",
                { className: "tp-result", role: "status" },
                h(
                    "span",
                    {
                        key: restored ? "restored" : "removed",
                        className: `tp-result-mark${restored ? " tp-result-mark-keep" : ""}`,
                    },
                    svgNode(restored ? ICONS.undoLarge : ICONS.logoLarge)
                ),
                h(
                    "div",
                    { className: "tp-result-text" },
                    purge.message(),
                    outcome.entry && !restored ? h(Info, { text: t("restoreNote") }) : null
                ),
                partial && !restored
                    ? h("div", { className: "tp-result-note" }, outcome.failures.join(", "))
                    : null
            ),
            purge.cue ? h(SupportCue) : null,
            h(
                Footer,
                null,
                h(
                    "div",
                    { className: "tp-footer-end" },
                    h(
                        "button",
                        {
                            type: "button",
                            className: "tp-btn tp-btn-ghost",
                            onClick: finishOverlay,
                        },
                        t("close")
                    ),
                    outcome.entry && !restored
                        ? h(
                              "button",
                              {
                                  type: "button",
                                  className: "tp-btn tp-btn-primary",
                                  disabled: restoring,
                                  "data-key": "undo",
                                  onClick: undo,
                              },
                              svgNode(restoring ? ICONS.spinner : ICONS.undo),
                              t("undo")
                          )
                        : null
                )
            )
        );
    }

    return h(
        "div",
        {
            className: `tp-main${toss && away.has(COVER_KEY) ? " tp-cover-away" : ""}`,
            ref: mainRef,
        },
        header,
        scanResult.unreadable > 0
            ? h(
                  "div",
                  { className: "tp-warning", role: "status" },
                  t("unreadable", { count: scanResult.unreadable })
              )
            : null,
        totalFound > 0
            ? h(
                  "div",
                  { className: "tp-subbar" },
                  h("span", null, t("foundInMany"), h("b", null, String(totalFound))),
                  totalFound > 1
                      ? h(
                            "button",
                            {
                                type: "button",
                                className: "tp-text-btn",
                                disabled: removing,
                                "data-key": "all",
                                onClick: purge.toggleAll,
                            },
                            allSelected ? t("deselectAll") : t("selectAll")
                        )
                      : null
              )
            : null,
        h(
            "div",
            { className: "tp-scroll" },
            totalFound === 0
                ? h(EmptyTrack, { track })
                : null,
            scanResult.liked
                ? h(PlaceRow, {
                      key: LIKED_KEY,
                      id: LIKED_KEY,
                      away: isAway(LIKED_KEY),
                      label: t("likedSongs"),
                      art: h(
                          "span",
                          { className: "tp-row-art tp-row-art-liked" },
                          svgNode(ICONS.heart)
                      ),
                      checked: removeLiked,
                      step: steps[LIKED_KEY],
                      locked: removing,
                      guarded: isProtected(LIKED_KEY),
                      asking: purge.asking === LIKED_KEY,
                      onAnswer: purge.answer,
                      openKey: LIKED_KEY,
                      onToggle: () => purge.toggle(LIKED_KEY),
                      onProtect: () => purge.toggleProtected(LIKED_KEY),
                  })
                : null,
            ...scanResult.playlists.map((pl) =>
                h(PlaceRow, {
                    key: pl.uri,
                    id: pl.uri,
                    away: isAway(pl.uri),
                    label: pl.name,
                    art: pl.imageUrl
                        ? h("img", { className: "tp-row-art", src: pl.imageUrl, alt: "" })
                        : h("span", { className: "tp-row-art" }, svgNode(ICONS.playlist)),
                    count: pl.count,
                    checked: Boolean(selectedMap[pl.uri]),
                    step: steps[pl.uri],
                    locked: removing,
                    guarded: isProtected(pl.uri),
                    asking: purge.asking === pl.uri,
                    onAnswer: purge.answer,
                    openKey: pl.uri,
                    trackUri: track.uri,
                    adder: pl.occurrences.find(isByOther),
                    shared: isShared(pl.uri),
                    onToggle: () => purge.toggle(pl.uri),
                    onProtect: () => purge.toggleProtected(pl.uri),
                })
            )
        ),
        tray,
        toss ? null : h(PurgeOptions, { purge, track, onMove: () => setPicking(true) }),
        h(
            Footer,
            null,
            view === "restoring"
                ? h(
                      "div",
                      { className: "tp-footer-end" },
                      h(
                          "button",
                          {
                              type: "button",
                              className: "tp-btn tp-btn-primary",
                              disabled: true,
                          },
                          svgNode(ICONS.spinner),
                          t("undo")
                      )
                  )
                : totalFound > 0
                ? h(
                      RemoveButton,
                      {
                          label: purge.target
                              ? t("moveCount", { count: totalSelected })
                              : t("removeCount", { count: totalSelected }),
                          question: purge.target
                              ? t("moveAsk", { name: purge.target.name })
                              : t("removeAsk", { count: totalSelected }),
                          busy: removing,
                          disabled: totalSelected === 0,
                          onRemove: remove,
                      },
                      h(
                          "button",
                          {
                              type: "button",
                              className: "tp-btn tp-btn-ghost",
                              disabled: removing,
                              onClick: finishOverlay,
                          },
                          totalFound > 0 ? t("cancel") : t("close")
                      )
                  )
                : h(
                      "div",
                      { className: "tp-footer-end" },
                      h(
                          "button",
                          {
                              type: "button",
                              className: "tp-btn tp-btn-ghost",
                              disabled: removing,
                              onClick: finishOverlay,
                          },
                          totalFound > 0 ? t("cancel") : t("close")
                      )
                  )
        )
    );
}
