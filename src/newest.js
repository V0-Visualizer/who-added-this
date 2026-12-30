import { fileOfVersion, FROM_MARKETPLACE, NEWEST_WAIT_MS } from "./constants.js";
import { updates } from "./settings/updates.js";

// Marketplace may still load an old file when a newer version is out. Then this one loads
// the newer one and does not start itself, unless that fails.
export function startNewest(startThis) {
    const update = FROM_MARKETPLACE ? updates.available() : null;
    if (!update?.ready) {
        startThis();
        return;
    }
    const script = document.createElement("script");
    const giveUp = () => {
        clearTimeout(timer);
        script.onload = script.onerror = null;
        updates.notReady();
        startThis();
    };
    const timer = setTimeout(giveUp, NEWEST_WAIT_MS);
    script.onload = () => clearTimeout(timer);
    script.onerror = giveUp;
    script.src = fileOfVersion(update.version);
    document.body.appendChild(script);
}
