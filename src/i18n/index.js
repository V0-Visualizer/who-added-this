import { userPrefs } from "../settings/prefs.js";
import en from "./en.js";
import tr from "./tr.js";
import es from "./es.js";
import pt from "./pt.js";
import de from "./de.js";
import fr from "./fr.js";
import ru from "./ru.js";
import ja from "./ja.js";
import ko from "./ko.js";
import zh from "./zh.js";
import it from "./it.js";

// Localization (Auto-detects Spotify client locale, falls back to English)
export const TRANSLATIONS = { en, tr, es, pt, de, fr, ru, ja, ko, zh, it };

export let activeLocaleTag = "en";
export let activeLang = "en";

// The language from the settings, or else Spotify's.
export function detectLocale() {
    const raw =
        userPrefs.language ||
        (Spicetify.Locale && typeof Spicetify.Locale.getLocale === "function"
            ? Spicetify.Locale.getLocale()
            : null) ||
        Spicetify.Platform?.Session?.locale ||
        document.documentElement?.lang ||
        navigator.language ||
        "en";

    activeLocaleTag = String(raw || "en").replace("_", "-");
    const normalized = activeLocaleTag.toLowerCase();
    const base = normalized.split("-")[0];

    if (TRANSLATIONS[normalized]) {
        activeLang = normalized;
    } else if (TRANSLATIONS[base]) {
        activeLang = base;
    } else {
        activeLang = "en";
    }
}

export function t(key, vars = null) {
    const dict = TRANSLATIONS[activeLang] || TRANSLATIONS.en;
    let str = dict[key] ?? TRANSLATIONS.en[key] ?? key;
    if (vars) {
        for (const [k, v] of Object.entries(vars)) {
            str = str.replaceAll(`{${k}}`, String(v));
        }
    }
    return str;
}
