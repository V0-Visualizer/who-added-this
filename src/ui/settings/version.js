import { FROM_MARKETPLACE, REPO_URL, VERSION } from "../../constants.js";
import { t } from "../../i18n/index.js";
import { ICONS } from "../../icons.js";
import { updateOverlay } from "../../overlay/state.js";
import { updatePrefs, userPrefs } from "../../settings/prefs.js";
import { updates } from "../../settings/updates.js";
import { openPage } from "../../spotify/open.js";
import { svgNode } from "../parts.js";
import { h, React, useEffect, useState } from "../react.js";
import { Switch } from "./controls.js";

function useUpdate() {
    const [, redraw] = React.useReducer((n) => n + 1, 0);
    useEffect(() => {
        updates.listeners.add(redraw);
        return () => updates.listeners.delete(redraw);
    }, []);
    return updates.available();
}

// The settings button names the new version, as long as the check is on.
export function useSettingsLabel() {
    const update = useUpdate();
    const marked = Boolean(update?.ready && userPrefs.checkUpdates);
    const news = marked ? t("updateOut", { version: update.version }) : null;
    return { label: marked ? `${t("tabSettings")}: ${news}` : t("tabSettings"), marked, news };
}

// A manual copy goes to the download, Marketplace to the row that says to restart.
export function openUpdate() {
    if (FROM_MARKETPLACE) updateOverlay({ tab: "settings" });
    else openPage(`${REPO_URL}/releases/latest`);
}

// A new version is there. Nothing without one.
export function UpdateRow() {
    const update = useUpdate();
    if (!update?.ready) return null;
    return h(
        FROM_MARKETPLACE ? "div" : "button",
        {
            className: "tp-setting tp-update",
            ...(!FROM_MARKETPLACE && {
                type: "button",
                onClick: openUpdate,
            }),
        },
        h(
            "span",
            null,
            h(
                "span",
                { className: "tp-toggle-title" },
                t("updateOut", { version: update.version })
            ),
            h(
                "span",
                { className: "tp-toggle-desc" },
                t(FROM_MARKETPLACE ? "updateRestart" : "updateGet", { version: VERSION })
            )
        ),
        svgNode(FROM_MARKETPLACE ? ICONS.refresh : ICONS.download)
    );
}

// Asks for a newer version when it is told to, and says how that went.
function useVersionCheck() {
    const update = useUpdate();
    const [checking, setChecking] = useState(false);
    const [failed, setFailed] = useState(false);

    async function check() {
        setChecking(true);
        const answered = await updates.check({ force: true });
        setChecking(false);
        setFailed(!answered);
    }

    const state = checking
        ? t("refreshing")
        : failed
          ? t("updateFailed")
          : update
            ? t(update.ready ? "updateOut" : "updateSoon", { version: update.version })
            : updates.load().checkedAt
              ? t("updateNone")
              : null;
    return { update, checking, check, state };
}

// Always in reach, below the settings.
export function VersionButton() {
    const { update, checking, check, state } = useVersionCheck();
    const version = t("versionRow", { version: VERSION });
    const getsIt = update?.ready && !FROM_MARKETPLACE;
    return h(
        "button",
        {
            type: "button",
            className: "tp-foot-chip tp-foot-version",
            title: [version, state, getsIt ? null : t("updateLabel")].filter(Boolean).join(" • "),
            disabled: checking,
            onClick: getsIt ? openUpdate : check,
        },
        svgNode(checking ? ICONS.spinner : getsIt ? ICONS.download : ICONS.refresh),
        h("b", null, VERSION),
        h("span", { role: "status" }, state)
    );
}

export function VersionSection({ prefs }) {
    const { update, checking, check, state } = useVersionCheck();
    const waiting = update?.ready;

    return h(
        "div",
        { className: "tp-version" },
        h("div", { className: "tp-section-label" }, t("updateSection")),
        waiting
            ? null // UpdateRow is above the tabs
            : h(
                  "button",
                  {
                      type: "button",
                      className: "tp-setting",
                      title: t("updateLabel"),
                      disabled: checking,
                      onClick: check,
                  },
                  h(
                      "span",
                      { className: "tp-toggle-title" },
                      t("versionRow", { version: VERSION })
                  ),
                  h("span", { className: "tp-index-state", role: "status" }, state),
                  svgNode(checking ? ICONS.spinner : ICONS.refresh)
              ),
        h(
            "button",
            {
                type: "button",
                className: "tp-setting",
                onClick: () => updateOverlay({ news: { from: null, alone: false } }),
            },
            h(
                "span",
                null,
                h("span", { className: "tp-toggle-title" }, t("newsTitle")),
                h("span", { className: "tp-toggle-desc" }, t("newsDesc"))
            ),
            svgNode(ICONS.news)
        ),
        h(Switch, {
            on: prefs.checkUpdates,
            title: t("updateLabel"),
            desc: t("updateDesc"),
            onChange: (on) => {
                updatePrefs({ checkUpdates: on });
                updates.check();
            },
        })
    );
}
