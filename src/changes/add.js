import { saveTicks } from "./ticks.js";
import { t } from "../i18n/index.js";
import { describeTracks } from "../overlay/open.js";

// Adds one track to one playlist, with an entry in the history. Says true if it is
// in there now.
export async function quickAdd(uri, pl) {
    const track = await describeTracks([uri], []);
    const { entry, failures } = await saveTicks(
        track,
        { [pl.uri]: true },
        undefined,
        new Map([[pl.uri, pl]])
    );
    const failed = failures.length > 0;
    const { name } = pl;
    Spicetify.showNotification(
        failed
            ? t("ticksFailed", { list: name })
            : entry
              ? `${track.name}: ${t("addedTag", { name })}`
              : `${name}: ${t("moveHas")}`,
        failed
    );
    return !failed;
}
