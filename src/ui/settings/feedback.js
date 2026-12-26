import { t } from "../../i18n/index.js";
import { ICONS } from "../../icons.js";
import { compat } from "../../reports/compat.js";
import { describeState } from "../../reports/diagnostics.js";
import {
    FEEDBACK_MAX,
    feedbackDraft,
    keepFeedbackDraft,
    sendFeedback,
} from "../../reports/feedback.js";
import { describeSetup } from "../../reports/setup.js";
import { updatePrefs } from "../../settings/prefs.js";
import { copyText } from "../../spotify/open.js";
import { ReportButton } from "../guard.js";
import { svgNode } from "../parts.js";
import { h, useRef, useState } from "../react.js";
import { Switch } from "./controls.js";

export function FeedbackSection({ prefs }) {
    const [draft, setDraft] = useState(feedbackDraft);
    const [opened, setOpened] = useState(false);
    const kinds = [
        ["problem", t("feedbackProblem"), t("feedbackProblemHint")],
        ["idea", t("feedbackIdea"), t("feedbackIdeaHint")],
    ];
    const hint = kinds.find(([kind]) => kind === draft.kind)[2];

    function change(patch) {
        setDraft(keepFeedbackDraft({ ...draft, ...patch }));
        setOpened(false);
    }

    return h(
        "div",
        null,
        h("div", { className: "tp-section-label" }, t("feedbackSection")),
        h(
            "div",
            { className: "tp-feedback" },
            h(
                "div",
                {
                    className: "tp-feedback-kinds",
                    role: "radiogroup",
                    "aria-label": t("feedbackSection"),
                },
                ...kinds.map(([kind, label]) =>
                    h(
                        "button",
                        {
                            key: kind,
                            type: "button",
                            role: "radio",
                            "aria-checked": draft.kind === kind,
                            className: "tp-btn tp-btn-xs",
                            onClick: () => change({ kind }),
                        },
                        label
                    )
                )
            ),
            h("textarea", {
                value: draft.text,
                maxLength: FEEDBACK_MAX,
                placeholder: hint,
                "aria-label": hint,
                onChange: (e) => change({ text: e.target.value }),
            }),
            draft.kind === "problem"
                ? h(Switch, {
                      on: prefs.addDiagnostics,
                      title: t("diagAdd"),
                      desc: t("diagDesc"),
                      onChange: (on) => updatePrefs({ addDiagnostics: on }),
                  })
                : null,
            draft.kind === "problem" && prefs.addDiagnostics
                ? null
                : h("p", null, t("feedbackAdds", { info: describeSetup() })),
            h("p", null, t("feedbackNote")),
            h(
                "div",
                { className: "tp-feedback-end" },
                h("p", { role: "status" }, opened ? t("feedbackOpened") : null),
                h(
                    "button",
                    {
                        type: "button",
                        className: "tp-btn tp-btn-danger tp-btn-xs",
                        disabled: !draft.text.trim(),
                        onClick: () => {
                            sendFeedback(draft);
                            setOpened(true);
                        },
                    },
                    t("feedbackSend"),
                    svgNode(ICONS.out)
                )
            )
        )
    );
}

// What helps to find a problem, to read and to copy.
export function DiagnosticsSection() {
    const [text, setText] = useState(null); // shown when there is some
    const [copied, setCopied] = useState(null); // did it work
    const busy = useRef(false);

    async function run(copy) {
        if (busy.current) return;
        busy.current = true;
        try {
            const state = await describeState();
            if (copy) setCopied(await copyText(state));
            setText(state);
        } finally {
            busy.current = false;
        }
    }

    return h(
        "div",
        { className: "tp-feedback tp-diag" },
        h("b", null, t("diagTitle")),
        h("p", null, t("diagDesc")),
        h(
            "div",
            { className: "tp-feedback-end" },
            h(
                "p",
                { role: "status" },
                copied === null ? null : t(copied ? "diagCopied" : "diagFailed")
            ),
            h(
                "button",
                {
                    type: "button",
                    className: "tp-btn tp-btn-ghost tp-btn-xs",
                    "aria-expanded": text !== null,
                    onClick: () => (text === null ? run(false) : setText(null)),
                },
                t(text === null ? "diagShow" : "diagHide")
            ),
            h(
                "button",
                {
                    type: "button",
                    className: "tp-btn tp-btn-danger tp-btn-xs tp-diag-copy",
                    onClick: () => run(true),
                },
                svgNode(ICONS.copies),
                t("diagCopy")
            )
        ),
        text === null ? null : h("pre", { className: "tp-diag-text", tabIndex: 0 }, text)
    );
}

// First in the settings when Spotify no longer has what is needed.
export function CompatNote() {
    const missing = compat.missing();
    if (missing.length === 0) return null;
    return h(
        "div",
        { className: "tp-feedback tp-compat", role: "alert" },
        h("b", null, t("compatTitle")),
        h("p", null, t("compatText", { list: missing.join(", ") })),
        h(
            "div",
            { className: "tp-feedback-end" },
            h(ReportButton, { title: `Missing in Spotify: ${missing.join(", ")}` })
        )
    );
}
