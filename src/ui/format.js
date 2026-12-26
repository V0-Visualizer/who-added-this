import { activeLocaleTag } from "../i18n/index.js";

export const formatYears = (count) =>
    new Intl.NumberFormat(activeLocaleTag || "en", {
        style: "unit",
        unit: "year",
        unitDisplay: "long",
    }).format(count);
