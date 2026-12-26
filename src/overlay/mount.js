import { ROOT_ID } from "../constants.js";
import { createOverlayApp } from "../ui/overlay-app.js";

export function mountOverlay() {
    let rootEl = document.getElementById(ROOT_ID);
    if (!rootEl) {
        rootEl = document.createElement("div");
        rootEl.id = ROOT_ID;
        document.body.appendChild(rootEl);
    }
    const OverlayApp = createOverlayApp();
    const element = Spicetify.React.createElement(OverlayApp);
    if (typeof Spicetify.ReactDOM.createRoot === "function") {
        Spicetify.ReactDOM.createRoot(rootEl).render(element);
    } else {
        Spicetify.ReactDOM.render(element, rootEl);
    }
}
