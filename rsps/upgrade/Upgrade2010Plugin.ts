import { Plugin, type PluginDescriptor } from "@runelite/client/plugins/Plugin";
import { CLIENT_TOKEN, inject } from "@runelite/client/plugins/PluginInjector";
import type { OsrsClient } from "../../OsrsClient";
import type { ClientPlugin } from "../ClientPluginManager";
import type { SimpleMenuEntry } from "../../../ui/menu/MenuEngine";
import type { MenuTransformContext } from "../../../ui/menu/menuTransforms";
import { subscribePluginMessages } from "../../../network/serverConnection/domain/pluginMessages";
import { levelAt, setLevels, soulsAt } from "./levels";

const CHANNEL = "upgrade2010:levels";

/** Shows how far a weapon or a piece of armour has been upgraded: on its picture, which the game's own drawing asks for, and in its name. Dominion weapons say how many souls they hold. */
export class Upgrade2010Plugin extends Plugin implements ClientPlugin {
    static descriptor: PluginDescriptor = {
        name: "Upgrade levels",
        description: "Shows the level of upgraded weapons and armour.",
        configKey: "upgrade2010plugin",
        enabledByDefault: true,
    };

    private readonly client = inject<OsrsClient>(CLIENT_TOKEN);
    private stopListening?: () => void;

    protected async startUp(): Promise<void> {
        this.stopListening = subscribePluginMessages(({ channel, data }) => {
            if (channel !== CHANNEL) return;
            setLevels(data);
            // The game only redraws parts that change, and a level is not such a change.
            this.client.widgetManager?.invalidateAll();
        });
    }

    protected async shutDown(): Promise<void> {
        this.stopListening?.();
        setLevels({});
        this.client.widgetManager?.invalidateAll();
    }

    transformMenuEntries(entries: SimpleMenuEntry[], context: MenuTransformContext): SimpleMenuEntry[] {
        if (context.surface === "world" || !context.widgetId || !context.itemId) return entries;
        // A slot has a number of its own; the list it belongs to is its `id`.
        const list = this.client.widgetManager?.getWidgetByUid(context.widgetId)?.id ?? context.widgetId;
        const level = levelAt(list, context.childIndex ?? -1, context.itemId), souls = soulsAt(list, context.childIndex ?? -1, context.itemId);
        const words = souls !== undefined ? ` Souls: ${souls.toLocaleString("en-US")}` : level ? ` +${level}` : "";
        if (!words) return entries;
        return entries.map((entry) => (entry.target && !entry.target.includes(words) ? { ...entry, target: `${entry.target}<col=e0a8ff>${words}</col>` } : entry));
    }
}
