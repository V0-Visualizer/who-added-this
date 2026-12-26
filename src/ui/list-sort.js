import { t } from "../i18n/index.js";
import { ICONS } from "../icons.js";
import { lastPlayed } from "../lists/last-played.js";
import { listFacts } from "../lists/sort.js";
import { playlistIndex } from "../playlist-index/index.js";
import { problems } from "../reports/problems.js";
import { updatePrefs, userPrefs } from "../settings/prefs.js";
import { PickMenu } from "./menus.js";
import { h, useEffect, useState } from "./react.js";

// Reads when the playlists were played, if they are sorted by that.
export function useLastPlayed(on) {
    const [, redraw] = useState(null);
    useEffect(() => {
        if (!on) return;
        let alive = true;
        lastPlayed
            .load()
            .then(() => alive && redraw({}))
            .catch((err) => problems.add("No play dates", err));
        return () => {
            alive = false;
        };
    }, [on]);
    return lastPlayed.times;
}

export const listSortMenu = (disabled) =>
    h(PickMenu, {
        className: "tp-sort",
        icon: ICONS.sort,
        title: t("sortLabel"),
        choices: [
            ["name", t("listSortName"), ICONS.list],
            ["own", t("listSortOwn"), ICONS.grip],
            ["spotify", t("listSortSpotify"), ICONS.library],
            ["played", t("listSortPlayed"), ICONS.history],
            ["added", t("listSortAdded"), ICONS.plus],
            ["size", t("listSortSize"), ICONS.note],
        ],
        value: userPrefs.listSort,
        bare: true,
        on: userPrefs.listSort !== "name" || userPrefs.listReverse,
        more:
            userPrefs.listSort === "own"
                ? null
                : {
                      label: t("listReverse"),
                      icon: ICONS.swap,
                      on: userPrefs.listReverse,
                      onToggle: () => updatePrefs({ listReverse: !userPrefs.listReverse }),
                  },
        disabled,
        onChange: (listSort) => updatePrefs({ listSort }),
    });

// What a playlist is sorted by, below its name.
export function sortedBy(key) {
    const { listSort } = userPrefs;
    const { totalLength } = playlistIndex.playlists.get(key) || {};
    const fact = {
        played: () => listFacts.played(key) || { text: t("neverPlayed") },
        added: () => listFacts.added(key),
        size: () =>
            Number.isInteger(totalLength)
                ? { text: t("tracksFound", { count: totalLength }) }
                : null,
    }[listSort]?.();
    // Without any play dates nothing is known about one of them either.
    if (!fact || (listSort === "played" && lastPlayed.times.size === 0)) return null;
    return h("small", { className: "tp-row-fact", title: fact.title }, fact.text);
}
