import { REPO_URL, V0_URL, VERSION } from "../../constants.js";
import { t } from "../../i18n/index.js";
import { ICONS } from "../../icons.js";
import { fromHere, openPage } from "../../spotify/open.js";
import { svgNode } from "../parts.js";
import { h } from "../react.js";

// The app icon of each project, drawn from its own logo.
const PROJECTS = [
    {
        name: "V0 Visualizer",
        desc: "projectV0",
        url: V0_URL,
        logo: ICONS.v0Tile,
    },
    {
        name: "Modern Waveform",
        desc: "projectWaveform",
        url: "https://github.com/V0-Visualizer/modern-waveform",
        logo: `<svg viewBox="0 0 144 144"><rect width="144" height="144" rx="33" fill="#2538d9"/>${[
            18, 34, 26, 46, 66, 80, 58, 72, 40, 20, 34, 60, 74, 50, 30, 16,
        ]
            .map(
                (v, i) =>
                    `<rect x="${25 + i * 6}" y="${72 - v / 2}" width="3.4" height="${v}" fill="${i < 9 ? "#ffefd9" : "#14218f"}"/>`
            )
            .join("")}</svg>`,
    },
    {
        name: "Observer",
        desc: "projectObserver",
        url: "https://observer.hasanjws.com/",
        logo: `<svg viewBox="0 0 128 128"><defs><linearGradient id="tp-obs-tile" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2a30"/><stop offset="1" stop-color="#121215"/></linearGradient><linearGradient id="tp-obs-ring" x1="96" y1="30" x2="34" y2="100" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ffc24a"/><stop offset=".55" stop-color="#ff8a24"/><stop offset="1" stop-color="#ff5a1f"/></linearGradient></defs><rect width="128" height="128" rx="30" fill="url(#tp-obs-tile)"/><circle cx="64" cy="64" r="29" fill="none" stroke="url(#tp-obs-ring)" stroke-width="14" stroke-linecap="round" stroke-dasharray="142.126 182.212" transform="rotate(-5.4 64 64)"/><circle cx="71.5" cy="56.5" r="10.5" fill="#fff4e6"/></svg>`,
    },
];

export function AboutSection() {
    const link = (label, url) =>
        h(
            "button",
            {
                type: "button",
                className: "tp-btn tp-btn-ghost tp-btn-xs",
                onClick: () => openPage(url),
            },
            label
        );
    return h(
        "div",
        null,
        h(
            "div",
            { className: "tp-about" },
            h("span", { className: "tp-about-mark" }, svgNode(ICONS.logo)),
            h(
                "div",
                null,
                h("b", null, t("appName"), h("small", null, VERSION)),
                h("p", null, t("aboutDesc")),
                h(
                    "div",
                    { className: "tp-about-links" },
                    link("GitHub", REPO_URL)
                )
            )
        )
    );
}

export function ProjectsSection() {
    return h(
        "div",
        null,
        h("div", { className: "tp-section-label" }, t("projectsSection")),
        ...PROJECTS.map(({ name, desc, url, logo }) =>
            h(
                "button",
                {
                    key: name,
                    type: "button",
                    className: "tp-setting tp-project",
                    onClick: () => openPage(fromHere(url)),
                },
                h("span", {
                    className: "tp-project-logo",
                    "aria-hidden": true,
                    dangerouslySetInnerHTML: { __html: logo },
                }),
                h(
                    "span",
                    { className: "tp-project-text" },
                    h("span", { className: "tp-toggle-title" }, name),
                    h("span", { className: "tp-toggle-desc" }, t(desc))
                ),
                svgNode(ICONS.out)
            )
        )
    );
}
