import { t } from "./i18n/index.js";
import { ICONS } from "./icons.js";
import { openPanelForCurrentTrack, openTicks, startScanAndOpenPurge } from "./overlay/open.js";
import { updateOverlay } from "./overlay/state.js";
import { playlistIndex } from "./playlist-index/index.js";
import { isTrackUri } from "./spotify/tracks.js";

// Register UI Entrypoints & Background Warmup
let menuItems = [];

// Runs again when the language changes.
export function registerMenus() {
    for (const item of menuItems) item.deregister();

    // Track Right-Click Context Menu: Purge Track
    const context = new Spicetify.ContextMenu.Item(
        t("contextRemove"),
        (uris) => {
            startScanAndOpenPurge(uris, { openIfEmpty: true });
        },
        (uris) => Array.isArray(uris) && uris.some(isTrackUri),
        ICONS.menu
    );

    // Profile Dropdown Menu: Opens the exact same panel
    const profile = new Spicetify.Menu.Item(
        t("profileMenu"),
        false,
        () => {
            openPanelForCurrentTrack();
        },
        ICONS.menu
    );

    const ticks = new Spicetify.ContextMenu.Item(
        t("ticksMenu"),
        (uris) => openTicks(uris),
        (uris) => Array.isArray(uris) && uris.some(isTrackUri),
        ICONS.plus
    );

    const copies = new Spicetify.ContextMenu.Item(
        t("copiesMenu"),
        ([uri]) => updateOverlay({ open: true, tab: "copies", kind: "copies", copiesOf: uri }),
        (uris) =>
            Array.isArray(uris) && uris.length === 1 && playlistIndex.playlists.has(uris[0]),
        ICONS.menu
    );

    menuItems = [ticks, context, copies, profile];
    for (const item of menuItems) item.register();
}
