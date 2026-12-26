import { VERSION } from "../constants.js";
import { activeLocaleTag } from "../i18n/index.js";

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
