import { t } from "../../i18n/index.js";
import { LANGUAGE_NAMES } from "../../i18n/languages.js";
import { ICONS } from "../../icons.js";
import { updateOverlay } from "../../overlay/state.js";
import { playlistIndex } from "../../playlist-index/index.js";
import { ACCENTS } from "../../settings/accents.js";
import { updatePrefs } from "../../settings/prefs.js";
import { setSkin, SKIN_OPTIONS } from "../../settings/skins.js";
import { updates } from "../../settings/updates.js";
import { Header } from "../header.js";
import { Footer, svgNode } from "../parts.js";
import { h, useState } from "../react.js";
import { AboutSection, ProjectsSection } from "./about.js";
import { Select, ShortcutSetting, Switch } from "./controls.js";
import { CompatNote, DiagnosticsSection, FeedbackSection } from "./feedback.js";
import { IndexCard } from "./index-card.js";
import { SlicePreview } from "./slice-preview.js";
import { VersionSection } from "./version.js";

export function SettingsView({ skin, prefs, refreshing, onRescan, onPlayEgg, onDragStart }) {
    const sample = Array.from(playlistIndex.playlists.values()).find((pl) => pl.imageUrl);
    // An update comes first. It stays in its place while the settings are open.
    const [versionFirst] = useState(() => Boolean(updates.available()?.ready));

    return h(
        "div",
        { className: "tp-main" },
        h(Header, {
            title: t("tabSettings"),
            onDragStart,
        }),
        h(
            "div",
            { className: "tp-settings-body" },
            h(CompatNote),
            versionFirst ? h(VersionSection, { prefs }) : null,
            h(
                "div",
                null,
                h("div", { className: "tp-section-label" }, t("accentSection")),
                h(
                    "div",
                    {
                        className: "tp-accents",
                        role: "radiogroup",
                        "aria-label": t("accentSection"),
                    },
                    ...ACCENTS.map(({ id, bright, swatch, tokens }, i) => {
                        const name = t("accentNames").split("|")[i];
                        const on = id === prefs.accent;
                        return h(
                            "button",
                            {
                                key: id,
                                type: "button",
                                role: "radio",
                                "aria-checked": on,
                                "aria-label": name,
                                title: name,
                                className: "tp-accent",
                                style: {
                                    "--swatch": swatch || bright,
                                    "--swatch-ink": tokens?.ink || "#f8e9d8",
                                },
                                onClick: () => updatePrefs({ accent: id }),
                            },
                            on ? svgNode(ICONS.check) : null
                        );
                    })
                )
            ),
            h(
                "div",
                null,
                h("div", { className: "tp-section-label" }, t("languageSection")),
                h(Select, {
                    label: t("languageSection"),
                    value: prefs.language,
                    options: [["", t("languageAuto")], ...Object.entries(LANGUAGE_NAMES)],
                    onChange: (language) => updatePrefs({ language }),
                })
            ),
            h(
                "div",
                null,
                h("div", { className: "tp-section-label" }, t("badgeSection")),
                h(Switch, {
                    on: prefs.includeLikedInCount,
                    title: t("includeLikedLabel"),
                    desc: t("includeLikedDesc"),
                    onChange: (on) => updatePrefs({ includeLikedInCount: on }),
                }),
                h(Switch, {
                    on: prefs.showRowCounts,
                    title: t("rowCountLabel"),
                    desc: t("rowCountDesc"),
                    onChange: (on) => updatePrefs({ showRowCounts: on }),
                }),
                h(Switch, {
                    on: prefs.showLockMark,
                    title: t("lockMarkLabel"),
                    desc: t("lockMarkDesc"),
                    onChange: (on) => updatePrefs({ showLockMark: on }),
                })
            ),
            h(
                "div",
                null,
                h("div", { className: "tp-section-label" }, t("controlsSection")),
                h(ShortcutSetting, {
                    pref: "shortcut",
                    label: t("shortcutLabel"),
                    desc: t("shortcutDesc"),
                    value: prefs.shortcut,
                }),
                h(ShortcutSetting, {
                    pref: "shortcutAdd",
                    label: t("shortcutAddLabel"),
                    desc: t("shortcutAddDesc"),
                    value: prefs.shortcutAdd,
                }),
                h(ShortcutSetting, {
                    pref: "shortcutPower",
                    label: t("powerLabel"),
                    desc: t("powerDesc"),
                    value: prefs.shortcutPower,
                }),
                h(
                    "button",
                    {
                        type: "button",
                        className: "tp-setting tp-setting-link",
                        onClick: () => updateOverlay({ guide: "again" }),
                    },
                    h("span", { className: "tp-toggle-title" }, t("keysAll")),
                    svgNode(ICONS.chevron)
                ),
                h(Switch, {
                    on: prefs.skipAfterRemove,
                    title: t("skipLabel"),
                    desc: t("skipDesc"),
                    onChange: (on) => updatePrefs({ skipAfterRemove: on }),
                })
            ),
            h(
                "div",
                null,
                h("div", { className: "tp-section-label" }, t("tabCleanup")),
                h(Switch, {
                    on: prefs.findVersions,
                    title: t("versionsLabel"),
                    desc: t("versionsDesc"),
                    onChange: (on) => updatePrefs({ findVersions: on }),
                }),
                ...["cleanShared", "cleanJoined"].map((pref) =>
                    h(Switch, {
                        key: pref,
                        on: prefs[pref],
                        title: t(pref),
                        desc: `${t("tabCopies")}, ${t("kindCompare")}: ${t("cleanGone")}`,
                        onChange: (on) => updatePrefs({ [pref]: on }),
                    })
                ),
                h(Switch, {
                    on: prefs.sharedOff,
                    title: t("sharedOffLabel"),
                    desc: t("sharedOffDesc"),
                    onChange: (on) => updatePrefs({ sharedOff: on }),
                })
            ),
            h(
                "div",
                null,
                h("div", { className: "tp-section-label" }, t("indexSection")),
                h(IndexCard, { refreshing, onRescan })
            ),
            h(
                "div",
                null,
                h("div", { className: "tp-section-label" }, t("appearanceSection")),
                h(
                    "div",
                    {
                        className: "tp-skin-grid",
                        role: "radiogroup",
                        "aria-label": t("appearanceSection"),
                    },
                    ...SKIN_OPTIONS.map((opt) =>
                        h(
                            "button",
                            {
                                key: opt.id,
                                type: "button",
                                role: "radio",
                                "aria-checked": skin === opt.id,
                                title: t(opt.descKey),
                                className: `tp-skin-card${opt.id === "slice" ? " tp-skin-card-wide" : ""}`,
                                onClick: () => setSkin(opt.id),
                            },
                            opt.id === "slice"
                                ? h(SlicePreview)
                                : h(
                                      "span",
                                      { className: "tp-skin-stage", "aria-hidden": true },
                                      sample
                                          ? h("img", {
                                                className: "tp-skin-cover",
                                                src: sample.imageUrl,
                                                alt: "",
                                            })
                                          : null,
                                      h(
                                          "span",
                                          { className: `tp-skin-mini tp-skin-${opt.id}` },
                                          h(
                                              "span",
                                              { className: "tp-row" },
                                              h(
                                                  "span",
                                                  { className: "tp-row-label" },
                                                  sample?.name || t("likedSongs")
                                              ),
                                              h(
                                                  "span",
                                                  { className: "tp-check tp-check-on" },
                                                  svgNode(ICONS.check)
                                              )
                                          ),
                                          h(
                                              "span",
                                              { className: "tp-footer" },
                                              h(
                                                  "span",
                                                  { className: "tp-btn tp-btn-danger" },
                                                  t("removeCount", { count: 3 })
                                              )
                                          )
                                      )
                                  ),
                            h("span", { className: "tp-skin-name" }, t(opt.labelKey))
                        )
                    )
                )
            ),
            versionFirst ? null : h(VersionSection, { prefs }),
            h(FeedbackSection, { prefs }),
            h(DiagnosticsSection),
            h(ProjectsSection),
            h(AboutSection)
        ),
        h(
            Footer,
            { slim: true },
            h(
                "button",
                {
                    type: "button",
                    className: "tp-btn tp-btn-ghost tp-btn-xs tp-play-egg",
                    onClick: onPlayEgg,
                },
                svgNode(ICONS.v0),
                t("playEgg")
            )
        )
    );
}
