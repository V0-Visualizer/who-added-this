import { activeLocaleTag, t } from "../../i18n/index.js";
import { ICONS } from "../../icons.js";
import { playlistIndex } from "../../playlist-index/index.js";
import { indexStore } from "../../playlist-index/store.js";
import { svgNode } from "../parts.js";
import { h, React, useEffect, useState } from "../react.js";

export function IndexCard({ refreshing, onRescan }) {
    const [size, setSize] = useState(null); // bytes
    const [asking, setAsking] = useState(false);
    const [cleared, setCleared] = useState(0);
    const locale = activeLocaleTag || "en";
    const { playlists, checkedAt } = playlistIndex;

    useEffect(() => {
        if (refreshing) return;
        let alive = true;
        indexStore.size(playlistIndex).then((bytes) => alive && setSize(bytes));
        return () => {
            alive = false;
        };
    }, [refreshing, cleared]);

    const songs = React.useMemo(() => {
        const uris = new Set();
        for (const { tracksById } of playlists.values())
            for (const list of tracksById.values())
                for (const { uri } of list) uris.add(uri);
        return uris.size;
    }, [refreshing, cleared, size]);

    const number = (value, options) =>
        new Intl.NumberFormat(locale, { maximumFractionDigits: 1, ...options }).format(
            value
        );
    const unit = size >= 1e6 ? ["megabyte", 1e6] : ["kilobyte", 1e3];
    const minutes = Math.round((Date.now() - checkedAt) / 60000);
    const ago = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
    async function clear() {
        setAsking(false);
        await playlistIndex.clear();
        setCleared((n) => n + 1);
        Spicetify.showNotification(t("indexCleared"));
    }

    const tiles = [
        [number(playlists.size), t("statPlaylists")],
        [number(songs), t("statSongs")],
        [
            size === null ? "…" : number(size / unit[1], { style: "unit", unit: unit[0] }),
            t("statSize"),
        ],
    ];
    const state =
        playlists.size === 0
            ? t("indexEmpty")
            : checkedAt
              ? t("indexChecked", {
                    time:
                        minutes < 60
                            ? ago.format(-minutes, "minute")
                            : ago.format(-Math.round(minutes / 60), "hour"),
                })
              : null;

    return h(
        "div",
        { className: "tp-index" },
        h(
            "div",
            {
                className: `tp-tiles${tiles.some(([value]) => String(value).length > 6) ? " tp-tiles-long" : ""}`,
            },
            ...tiles.map(([value, label]) =>
                h("div", { key: label }, h("b", null, value), label)
            )
        ),
        h(
            "button",
            {
                type: "button",
                className: "tp-setting tp-index-scan",
                disabled: refreshing,
                onClick: onRescan,
            },
            h(
                "span",
                { className: "tp-toggle-title" },
                refreshing ? t("refreshing") : t("rescanNow")
            ),
            h("span", { className: "tp-index-state" }, state),
            svgNode(refreshing ? ICONS.spinner : ICONS.refresh)
        ),
        asking
            ? h(
                  "div",
                  { className: "tp-setting tp-index-ask" },
                  h("span", null, t("indexAsk")),
                  h(
                      "button",
                      {
                          type: "button",
                          className: "tp-btn tp-btn-ghost tp-btn-xs",
                          onClick: () => setAsking(false),
                      },
                      t("no")
                  ),
                  h(
                      "button",
                      {
                          type: "button",
                          className: "tp-btn tp-btn-danger tp-btn-xs",
                          autoFocus: true,
                          onClick: clear,
                      },
                      t("indexClear")
                  )
              )
            : h(
                  "button",
                  {
                      type: "button",
                      className: "tp-setting tp-index-clear",
                      disabled: refreshing || playlists.size === 0,
                      onClick: () => setAsking(true),
                  },
                  h("span", { className: "tp-toggle-title" }, t("indexClearRow")),
                  svgNode(ICONS.trash)
              )
    );
}
