import {
    findAddButtonInLeftBar,
    findLeftNowPlayingContainer,
    mountNowPlayingButton,
    npButtonEl,
} from "./now-playing.js";
import { updateLockMark } from "./playlist-page.js";
import { updateRowCounts } from "./track-rows.js";
import { prefsListeners } from "../settings/prefs.js";

export function observeNowPlayingBar() {
    prefsListeners.add(updateLockMark);
    mountNowPlayingButton();

    // Retry briefly during Spotify's initial React hydration
    let retries = 0;
    const retryTimer = setInterval(() => {
        retries++;
        const ok = mountNowPlayingButton();
        if ((ok && findAddButtonInLeftBar(findLeftNowPlayingContainer())) || retries >= 20) {
            clearInterval(retryTimer);
        }
    }, 500);

    // Spotify mutates the page constantly: check at most once per frame.
    let checkQueued = false;
    const checkMount = () => {
        checkQueued = false;
        updateRowCounts();
        updateLockMark();
        const container = findLeftNowPlayingContainer();
        if (!container) return;
        const addBtn = findAddButtonInLeftBar(container);
        const needsMount =
            !npButtonEl ||
            !npButtonEl.isConnected ||
            (addBtn && addBtn.nextElementSibling !== npButtonEl);
        if (needsMount) {
            mountNowPlayingButton();
        }
    };
    const observer = new MutationObserver(() => {
        if (checkQueued) return;
        checkQueued = true;
        requestAnimationFrame(checkMount);
    });
    // A reused row only changes the address of its track link.
    observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["href"],
    });
}
