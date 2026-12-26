import { t } from "../i18n/index.js";
import { ICONS } from "../icons.js";
import { openReport } from "../reports/issue.js";
import { withoutNames } from "../reports/names.js";
import { problems } from "../reports/problems.js";
import { svgNode } from "./parts.js";
import { h, React, whenReact } from "./react.js";

export function ReportButton({ title }) {
    return h(
        "button",
        {
            type: "button",
            className: "tp-btn tp-btn-danger tp-btn-xs",
            onClick: () => openReport(title),
        },
        t("crashReport"),
        svgNode(ICONS.out)
    );
}

// Takes the place of a panel that could not be drawn. Without it, one error would
// take away everything until the next start of Spotify.
export let Guard;
whenReact(() => {
    Guard = class Guard extends React.Component {
        constructor(props) {
            super(props);
            this.state = { error: null };
        }
        static getDerivedStateFromError(error) {
            return { error: error || new Error("unknown") };
        }
        componentDidCatch(error) {
            problems.add(`${this.props.name} crashed`, error);
        }
        render() {
            const { error } = this.state;
            if (!error) return this.props.children;
            const title = withoutNames(
                `${this.props.name} crashed: ${error.message || error}`
            ).slice(0, 100);
            return h(
                "div",
                { className: "tp-crash", role: "alert" },
                h("b", null, t("crashTitle")),
                h("p", null, t("crashText")),
                h("p", null, t("feedbackNote")),
                h(
                    "div",
                    null,
                    h(
                        "button",
                        {
                            type: "button",
                            className: "tp-btn tp-btn-ghost tp-btn-xs",
                            onClick: this.props.onClose,
                        },
                        t("close")
                    ),
                    h(
                        "button",
                        {
                            type: "button",
                            className: "tp-btn tp-btn-ghost tp-btn-xs",
                            onClick: () => this.setState({ error: null }),
                        },
                        t("crashRetry")
                    ),
                    h(ReportButton, { title })
                )
            );
        }
    };
});
