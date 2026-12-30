import { LAYOUT_STORAGE_KEY } from "../constants.js";
import { t } from "../i18n/index.js";
import { ICONS } from "../icons.js";
import { rescan, startScanAndOpenPurge } from "../overlay/open.js";
import { openStats, updateOverlay } from "../overlay/state.js";
import { playlistIndex } from "../playlist-index/index.js";
import { cycleSkin, getNextSkinOption } from "../settings/skins.js";
import { openSupportPage } from "../spotify/open.js";
import { urisOf } from "../spotify/playlists.js";
import { isTrackUri } from "../spotify/tracks.js";
import { CopiesView } from "./cleanup/copies-view.js";
import { TidyView } from "./cleanup/tidy-view.js";
import { EasterEgg } from "./easter-egg.js";
import { HistoryView } from "./history-view.js";
import { MostSavedView } from "./most-saved-view.js";
import { IgnoredNote } from "./ignored-note.js";
import { Guide, News } from "./news-and-guide.js";
import { svgNode } from "./parts.js";
import { PlaylistsView } from "./playlists-view.js";
import { PurgeView } from "./purge/purge-view.js";
import { SliceView } from "./purge/slice-view.js";
import { h, useEffect, useRef, useState } from "./react.js";
import { SettingsView } from "./settings/settings-view.js";
import { openUpdate, useSettingsLabel } from "./settings/version.js";
import { SliceBar } from "./slice-bar.js";
import { StatsView } from "./stats-view.js";
import { SupportScreen } from "./support-screen.js";
import { TicksView } from "./ticks-view.js";
import { useDraggableResizable } from "./use-panel-size.js";

// A list fades out at its top once something is above. See --fade-top in the styles.
const onScrollCapture = ({ target }) =>
    target.toggleAttribute?.("data-scrolled", target.scrollTop > 2);

function RailButton({
    icon,
    label,
    active = false,
    marked = false,
    fresh = false,
    disabled = false,
    onClick,
    page,
}) {
    return h(
        "button",
        {
            type: "button",
            "data-key": page,
            className: `tp-side-btn${active ? " tp-side-btn-active" : ""}${marked ? " tp-has-update" : ""}${fresh ? " tp-update-btn" : ""}`,
            "data-tooltip": label,
            "aria-label": label,
            "aria-current": active ? "page" : undefined,
            disabled,
            onClick,
        },
        svgNode(icon)
    );
}

export function UnifiedWindow({ state, skin, prefs, interactingRef }) {
    const [refreshing, setRefreshing] = useState(false);
    const panelRef = useRef(null);
    const [egg, setEgg] = useState(false);
    const settings = useSettingsLabel();

    const slice = skin === "slice";

    const { size, pos, interacting, onDragStart, onResizeStart, onResetSize, fitContent } =
        useDraggableResizable({
            storageKey: slice ? `${LAYOUT_STORAGE_KEY}_slice` : LAYOUT_STORAGE_KEY,
            defaultSize: slice ? { width: 420, height: 590 } : { width: 384, height: 372 },
            minSize: slice ? { width: 340, height: 330 } : { width: 320, height: 348 },
            maxSize: { width: 720, height: Math.round(window.innerHeight * 0.86) },
            interactingRef,
        });

    useEffect(() => {
        const panel = panelRef.current;
        const holdsFocus = panel.contains(document.activeElement);
        panel.inert = !state.open;
        if (state.open) {
            if (!holdsFocus) panel.focus({ preventScroll: true });
            return;
        }
        // Closed just now. It waits out of sight, and nothing in it hears a key.
        if (holdsFocus) document.activeElement.blur();
        setEgg(false);
    }, [state.open]);

    async function handleRescan() {
        if (refreshing) return;
        setRefreshing(true);
        try {
            const target = state.purgeData
                ? urisOf(state.purgeData.track)
                : [Spicetify.Player.data?.item?.uri];
            if (state.tab === "purge" && target.some(isTrackUri)) {
                await startScanAndOpenPurge(target, { force: true, openIfEmpty: true });
            } else {
                await rescan();
            }
        } catch (err) {
            console.error("[WhoAddedThis] Rescan failed:", err);
            Spicetify.showNotification(t("scanError"), true);
        } finally {
            setRefreshing(false);
        }
    }

    function handleSelectPurge() {
        if (state.tab === "purge" && state.purgeData) return;
        const currentUri = Spicetify.Player.data?.item?.uri;
        if (currentUri && isTrackUri(currentUri)) {
            startScanAndOpenPurge(currentUri, { openIfEmpty: true });
        } else {
            Spicetify.showNotification(t("noPlayingTrack"), true);
        }
    }

    const viewProps = { onDragStart };

    return h(
        "div",
        {
            ref: panelRef,
            className: `tp-panel tp-skin-${skin}${slice ? " tps" : ""}${interacting ? " tp-interacting" : ""}${state.open ? "" : " tp-resting"}`,
            role: "dialog",
            "aria-label": t("appName"),
            tabIndex: -1,
            dir: "ltr",
            style: {
                left: `${pos.left}px`,
                top: `${pos.top}px`,
                width: `${size.width}px`,
                height: `${size.height}px`,
            },
            onClick: (e) => e.stopPropagation(),
            onScrollCapture,
        },
        slice
            ? h(SliceBar, {
                  tab: state.tab,
                  onSelectPurge: handleSelectPurge,
                  onLogoClick: () => setEgg(true),
                  onDragStart,
              })
            : h(
                  "div",
                  { className: "tp-sidebar" },
                  h(
                      "button",
                      {
                          type: "button",
                          className: "tp-brand",
                          "aria-label": t("playEgg"),
                          onClick: () => setEgg(true),
                      },
                      svgNode(ICONS.logo)
                  ),
                  h(RailButton, {
                      page: 1,
                      icon: ICONS.track,
                      label: t("tabPurge"),
                      active: state.tab === "purge",
                      onClick: handleSelectPurge,
                  }),
                  h(RailButton, {
                      page: 2,
                      icon: ICONS.library,
                      label: t("tabPlaylists"),
                      active: state.tab === "playlists",
                      onClick: () => updateOverlay({ tab: "playlists", lists: "all", playlist: null }),
                  }),
                  h(RailButton, {
                      page: 3,
                      icon: ICONS.crown,
                      label: t("mostSaved"),
                      active: state.tab === "ranking",
                      onClick: () => updateOverlay({ tab: "ranking" }),
                  }),
                  h(RailButton, {
                      page: 4,
                      icon: ICONS.copies,
                      label: t("tabCleanup"),
                      active: state.tab === "copies",
                      onClick: () => updateOverlay({ tab: "copies", kind: "copies", copiesOf: null }),
                  }),
                  h(RailButton, {
                      page: 5,
                      icon: ICONS.history,
                      label: t("tabHistory"),
                      active: state.tab === "history",
                      onClick: () => updateOverlay({ tab: "history" }),
                  }),
                  h(RailButton, {
                      page: 6,
                      icon: ICONS.stats,
                      label: t("tabStats"),
                      active: state.tab === "stats",
                      onClick: openStats,
                  }),
                  h(RailButton, {
                      page: 7,
                      icon: ICONS.settings,
                      label: settings.label,
                      marked: settings.marked,
                      active: state.tab === "settings",
                      onClick: () => updateOverlay({ tab: "settings" }),
                  }),
                  h("div", { className: "tp-sidebar-spacer" }),
                  settings.marked
                      ? h(RailButton, {
                            icon: ICONS.download,
                            label: settings.news,
                            fresh: true,
                            onClick: openUpdate,
                        })
                      : null,
                  h(RailButton, {
                      icon: refreshing ? ICONS.spinner : ICONS.refresh,
                      label: refreshing ? t("refreshing") : t("refresh"),
                      disabled: refreshing,
                      onClick: handleRescan,
                  }),
                  h(RailButton, {
                      icon: ICONS.skin,
                      label: `${t("appearanceSection")}: ${t(getNextSkinOption(skin).labelKey)}`,
                      onClick: cycleSkin,
                  }),
                  h(RailButton, {
                      icon: ICONS.support,
                      label: t("supportProject"),
                      onClick: () => openSupportPage(),
                  })
              ),
        state.tab === "purge" && state.purgeData
            ? h(slice ? SliceView : PurgeView, {
                  key: `${state.purgeData.track.uri}-${state.purgeData.refreshedAt}`,
                  purgeData: state.purgeData,
                  ...viewProps,
              })
            : state.tab === "ticks" && state.ticks
              ? h(TicksView, {
                    key: state.ticks.openedAt,
                    ticks: state.ticks,
                    prefs,
                    refreshing,
                    ...viewProps,
                })
            : state.tab === "settings"
              ? h(SettingsView, {
                    section: state.section,
                    skin,
                    prefs,
                    refreshing,
                    onRescan: handleRescan,
                    onPlayEgg: () => setEgg(true),
                    ...viewProps,
                })
              : state.tab === "playlists"
                ? playlistIndex.playlists.has(state.playlist)
                    ? h(TidyView, {
                          key: state.playlist,
                          kind: "playlist",
                          only: state.playlist,
                          prefs,
                          slice,
                          guards: prefs.protectedPlaylists,
                          refreshing,
                          ...viewProps,
                      })
                    : h(PlaylistsView, { lists: state.lists, prefs, refreshing, ...viewProps })
                : state.tab === "copies"
                  ? h(state.kind === "copies" ? CopiesView : TidyView, {
                        key: state.kind,
                        kind: state.kind,
                        prefs,
                        slice,
                        only: state.copiesOf,
                        guards: prefs.protectedPlaylists,
                        refreshing,
                        ...viewProps,
                    })
                  : state.tab === "stats"
                    ? h(StatsView, viewProps)
                    : state.tab === "ranking"
                    ? h(MostSavedView, { prefs, refreshing, ...viewProps })
                    : h(HistoryView, { undo: state.undo, ...viewProps }),
        state.ignored ? h(IgnoredNote, { pl: state.ignored, onDragStart }) : null,
        state.news ? h(News, { ...state.news, onDragStart }) : null,
        state.guide
            ? h(Guide, {
                  first: state.guide === "first",
                  prefs,
                  onDragStart,
                  fitContent,
              })
            : null,
        state.support ? h(SupportScreen, { onDragStart }) : null,
        ["n", "e", "s", "w", "ne", "se", "sw", "nw"].map((side) =>
            h("div", {
                key: side,
                className: `tp-edge tp-edge-${side}`,
                onMouseDown: (e) => onResizeStart(e, side),
                onDoubleClick: onResetSize,
            })
        ),
        egg ? h(EasterEgg, { onClose: () => setEgg(false), onDragStart }) : null
    );
}
