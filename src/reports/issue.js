import { IS_MAC, MIN_REPORT_LINES, REPO_URL, REPORT_URL_MAX } from "../constants.js";
import { t } from "../i18n/index.js";
import { describeState } from "./diagnostics.js";
import { describeSetup } from "./setup.js";
import { copyText, openPage } from "../spotify/open.js";

// The marks that may stay as they are save a lot of room in an address.
const inAddress = (text) =>
    encodeURIComponent(text)
        .replace(/%20/g, "+")
        .replace(/%(3A|2C|2F|40|3B|3F)/g, (code) => decodeURIComponent(code));

const issueUrl = (title, body) =>
    `${REPO_URL}/issues/new?title=${inAddress(title)}&body=${inAddress(body)}`;

// The message, and below it the diagnostics to fold out.
const issueBody = (message, lines) =>
    lines.length === 0
        ? `${message}\n\n---\n${describeSetup()}`
        : `${message}\n\n<details><summary>Diagnostics</summary>\n\n\`\`\`\n${lines.join("\n")}\n\`\`\`\n</details>`;

// In a report the errors come first: what does not fit in the address is left out
// from the end, so the person has nothing to paste.
function inOrder(state) {
    const [facts, done, errors] = state.split("\n\n");
    const [title, ...list] = errors.split("\n");
    return [facts, title, ...list.slice(0, 3), done, ...list.slice(3)].join("\n").split("\n");
}

// Opens a new issue. GitHub takes no files from here, so everything is in its text.
export async function openIssue(title, message, withState) {
    const all = withState ? inOrder(await describeState()) : [];
    const whole = issueUrl(title, issueBody(message, all));
    if (whole.length <= REPORT_URL_MAX) return openPage(whole);
    for (let count = all.length - 1; count >= MIN_REPORT_LINES; count--) {
        const url = issueUrl(title, issueBody(message, [...all.slice(0, count), "(shortened)"]));
        if (url.length <= REPORT_URL_MAX) return openPage(url);
    }

    // The message alone is too long. All of it goes to the clipboard, and the page says
    // where to paste it. Without the clipboard, only the long address has all of it.
    if (!(await copyText(issueBody(message, all)))) return openPage(whole);
    const letters = Array.from(message);
    const at = (count) =>
        issueUrl(
            title,
            `<!-- Paste here, all of it is copied (${IS_MAC ? "Cmd" : "Ctrl"}+V) -->\n\n${letters.slice(0, count).join("")}…`
        );
    let count = letters.length;
    while (count > 0 && at(count).length > REPORT_URL_MAX) count -= 10;
    openPage(at(Math.max(0, count)));
    Spicetify.showNotification(t("reportPaste"));
}

export const openReport = (title) =>
    openIssue(title, "**What were you doing when it happened?**\n\n", true);
