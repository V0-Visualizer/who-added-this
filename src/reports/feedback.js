import { VERSION } from "../constants.js";
import { activeLocaleTag } from "../i18n/index.js";
import { openIssue } from "./issue.js";
import { userPrefs } from "../settings/prefs.js";

// Feedback. The form fills in a GitHub issue, and the person sends it there.
export const FEEDBACK_MAX = 700; // Longer, and GitHub refuses the address in some languages.
// Kept while Spotify runs, so closing the panel does not lose the text.
export let feedbackDraft = { kind: "problem", text: "" };
export const keepFeedbackDraft = (draft) => (feedbackDraft = draft);

export function describeSetup() {
    const { version: spotify, PlatformData } = Spicetify.Platform;
    return [
        `Who Added This?! ${VERSION}`,
        spotify && `Spotify ${spotify}`,
        Spicetify.Config?.version && `Spicetify ${Spicetify.Config.version}`,
        PlatformData?.os_name,
        activeLocaleTag,
    ]
        .filter(Boolean)
        .join(", ");
}

export function sendFeedback({ kind, text }) {
    const message = text.trim();
    const [line] = message.split("\n");
    const letters = Array.from(line);
    const title = letters.length > 70 ? `${letters.slice(0, 69).join("")}…` : line;
    return openIssue(
        `${kind === "idea" ? "Idea" : "Problem"}: ${title}`,
        message,
        kind !== "idea" && userPrefs.addDiagnostics
    );
}
