import { RESUME_MS } from "../../constants.js";
import { t } from "../../i18n/index.js";
import { LANGUAGE_NAMES } from "../../i18n/languages.js";
import { ICONS } from "../../icons.js";
import { updateOverlay } from "../../overlay/state.js";
import { playlistIndex } from "../../playlist-index/index.js";
import { ACCENTS } from "../../settings/accents.js";
import { updatePrefs } from "../../settings/prefs.js";
import { setSkin, SKIN_OPTIONS } from "../../settings/skins.js";
import { Header } from "../header.js";
import { Footer, Info, svgNode } from "../parts.js";
import { h, React, useRef } from "../react.js";
import { AboutSection, ProjectsSection } from "./about.js";
import { Choices, Select, ShortcutSetting, Switch } from "./controls.js";
import { CompatNote, DiagnosticsSection, FeedbackSection } from "./feedback.js";
import { IndexCard } from "./index-card.js";
import { SlicePreview } from "./slice-preview.js";
import { UpdateRow, VersionButton, VersionSection } from "./version.js";

// The pages of the settings, as tabs. The first one is open at the start.
const PAGES = [
    { id: "look", label: "appearanceSection", parts: lookParts },
    { id: "controls", label: "controlsSection", parts: controlParts },
    { id: "playlists", label: "tabPlaylists", parts: playlistParts },
    { id: "about", label: "aboutSection", parts: aboutParts },
];

// The mark behind the open tab slides to the next one.
function Tabs({ section }) {
    const ref = useRef(null);
    React.useLayoutEffect(() => {
        const tabs = ref.current;
        const place = () => {
            const { offsetLeft, offsetWidth } = tabs.querySelector('[aria-pressed="true"]');
            tabs.style.setProperty("--at", `${offsetLeft}px`);
            tabs.style.setProperty("--wide", `${offsetWidth}px`);
        };
        place();
        // The first place is not slid to.
        const frame = requestAnimationFrame(() => (tabs.dataset.placed = ""));
        // Also when the panel gets another size, or the text another language.
        const observer = new ResizeObserver(place);
        for (const tab of tabs.children) observer.observe(tab);
        return () => {
            cancelAnimationFrame(frame);
            observer.disconnect();
        };
    }, [section]);
    return h(
        "div",
        { ref, className: "tp-pages", role: "group", "aria-label": t("tabSettings") },
        ...PAGES.map(({ id, label }) =>
            h(
                "button",
                {
                    key: id,
                    type: "button",
                    "data-topic": id,
                    title: t(label),
                    "aria-label": t(label),
                    "aria-pressed": id === section,
                    onClick: () => updateOverlay({ section: id }),
                },
                h("span", null, t(label))
            )
        )
    );
}

// The form is on the last page, further down.
function openFeedback() {
    updateOverlay({ section: "about" });
    requestAnimationFrame(() => {
        const text = document.querySelector(".tp-settings-body .tp-feedback textarea");
        text?.closest(".tp-feedback").parentElement.scrollIntoView({ block: "start" });
        text?.focus({ preventScroll: true });
    });
}

export function SettingsView(props) {
    const { section, onPlayEgg, onDragStart } = props;
    return h(
        "div",
        { className: "tp-main" },
        h(Header, {
            title: t("tabSettings"),
            onDragStart,
        }),
        h(Tabs, { section }),
        h(
            "div",
            { key: section, className: "tp-settings-body" }, // each starts at its top
            h(CompatNote),
            h(UpdateRow),
            ...PAGES.find(({ id }) => id === section).parts(props)
        ),
        h(
            Footer,
            { slim: true },
            h(VersionButton),
            h(
                "button",
                {
                    type: "button",
                    className: "tp-foot-chip tp-foot-report",
                    title: t("feedbackSection"),
                    "aria-label": t("feedbackSection"),
                    onClick: openFeedback,
                },
                svgNode(ICONS.message),
                h("span", null, t("feedbackSection"))
            ),
            h(
                "button",
                {
                    type: "button",
                    className: "tp-foot-chip tp-play-egg",
                    title: t("playEgg"),
                    "aria-label": t("playEgg"),
                    onClick: onPlayEgg,
                },
                svgNode(ICONS.v0)
            )
        )
    );
}

function lookParts({ skin, prefs }) {
    const sample = Array.from(playlistIndex.playlists.values()).find((pl) => pl.imageUrl);
    return [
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
    ];
}

function controlParts({ prefs }) {
    return [
        h(
            "div",
            null,
            h("div", { className: "tp-section-label" }, t("coverLabel"), h(Info, { text: t("coverDesc") })),
            h(Choices, {
                label: t("coverLabel"),
                value: prefs.coverClick,
                options: [
                    ["twice", t("coverTwice"), [ICONS.open, null, ICONS.playFull]],
                    ["open", t("coverOpen"), [ICONS.open]],
                    ["both", t("coverBoth"), [ICONS.open, ICONS.playFull]],
                    ["play", t("coverPlay"), [ICONS.playFull]],
                ],
                onChange: (coverClick) => updatePrefs({ coverClick }),
            })
        ),
        h(
            "div",
            null,
            h("div", { className: "tp-section-label" }, t("behaviorSection")),
            h(Switch, {
                on: prefs.resumePanel,
                title: t("resumeLabel"),
                desc: t("resumeDesc", { count: RESUME_MS / 1000 }),
                onChange: (on) => updatePrefs({ resumePanel: on }),
            }),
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
            h("div", { className: "tp-section-label" }, t("shortcutsSection")),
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
            )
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
    ];
}

// Which playlists are ignored. The Playlists tab is where that changes.
function IgnoredRow({ ignored }) {
    const names = ignored.map(({ name }) => name).join(", ");
    return h(
        "button",
        {
            type: "button",
            className: "tp-setting tp-setting-link tp-ignored-row",
            title: names || undefined,
            onClick: () => updateOverlay({ tab: "playlists", lists: "ignored", playlist: null }),
        },
        h("span", { className: "tp-ignored-mark" }, svgNode(ICONS.eyeOff)),
        h("span", { className: "tp-toggle-title" }, names || t("ignoredNone")),
        ignored.length > 0 ? h("b", null, ignored.length) : null,
        svgNode(ICONS.chevron)
    );
}

function playlistParts({ prefs, refreshing, onRescan }) {
    return [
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
            h(
                "div",
                { className: "tp-section-label" },
                t("ignoredSection"),
                h(Info, { text: t("ignoredHint") })
            ),
            h(IgnoredRow, { ignored: Object.values(prefs.ignoredPlaylists) })
        ),
        h(
            "div",
            null,
            h("div", { className: "tp-section-label" }, t("indexSection")),
            h(IndexCard, { refreshing, onRescan })
        ),
    ];
}

function aboutParts({ prefs }) {
    return [
        h(AboutSection),
        h(VersionSection, { prefs }),
        h(FeedbackSection, { prefs }),
        h(DiagnosticsSection),
        h(ProjectsSection),
    ];
}
