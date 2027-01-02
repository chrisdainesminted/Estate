import { Plugin, type PluginDescriptor } from "@runelite/client/plugins/Plugin";
import { CLIENT_TOKEN, inject } from "@runelite/client/plugins/PluginInjector";
import type { OsrsClient } from "../../OsrsClient";
import type { ClientPlugin } from "../ClientPluginManager";
import type { SimpleMenuEntry } from "../../../ui/menu/MenuEngine";
import type { MenuTransformContext } from "../../../ui/menu/menuTransforms";
import { subscribePluginMessages } from "../../../network/serverConnection/domain/pluginMessages";
import { ASCENDED, ascend, levelAt, setLevels, soulsAt } from "./levels";
import { UpgradeWheel, type WheelNews } from "./wheel";

const CHANNEL = "upgrade2010:levels", WHEEL = "upgrade2010:wheel";
const NUMERALS = ["", "I", "II", "III", "IV", "V"];

/** Turns the wheel of the upgrading station, and shows how far a weapon or a piece of armour has been upgraded, behind its name: Abyssal whip (II), or Ascended Zaryte Crossbow. Dominion weapons say how many souls they hold. */
export class Upgrade2010Plugin extends Plugin implements ClientPlugin {
    static descriptor: PluginDescriptor = {
        name: "Upgrade levels",
        description: "Shows the level of upgraded weapons and armour.",
        configKey: "upgrade2010plugin",
        enabledByDefault: true,
    };

    private readonly client = inject<OsrsClient>(CLIENT_TOKEN);
    private readonly wheel = new UpgradeWheel(() => this.client.widgetManager);
    private stopListening?: () => void;

    protected async startUp(): Promise<void> {
        this.stopListening = subscribePluginMessages(({ channel, data }) => {
            if (channel === WHEEL) this.wheel.tell(data as WheelNews);
            else if (channel === CHANNEL) setLevels(data);
        });
    }

    protected async shutDown(): Promise<void> {
        this.stopListening?.();
        this.wheel.stop();
        setLevels({});
    }

    transformMenuEntries(entries: SimpleMenuEntry[], context: MenuTransformContext): SimpleMenuEntry[] {
        if (context.surface === "world" || !context.widgetId || !context.itemId) return entries;
        // A slot has a number of its own; the list it belongs to is its `id`.
        const list = this.client.widgetManager?.getWidgetByUid(context.widgetId)?.id ?? context.widgetId;
        const level = levelAt(list, context.childIndex ?? -1, context.itemId), souls = soulsAt(list, context.childIndex ?? -1, context.itemId);
        if (souls === undefined && !level) return entries;
        if (souls === undefined && level === ASCENDED) return entries.map((entry) => (entry.target ? { ...entry, target: ascend(entry.target) } : entry));
        // A level is part of the name and has its colour; souls have one of their own.
        const words = souls !== undefined ? `<col=e0a8ff> Souls: ${souls.toLocaleString("en-US")}</col>` : ` (${NUMERALS[level]})`;
        const put = (name: string) => (name.replace(/<\/col>$/, "").endsWith(words.replace(/<\/col>$/, "")) ? name : souls !== undefined ? name + words : name.replace(/(<\/col>)?$/, `${words}$1`));
        return entries.map((entry) => (entry.target ? { ...entry, target: put(entry.target) } : entry));
    }
}
