import { Plugin, type PluginDescriptor } from "@runelite/client/plugins/Plugin";
import { CLIENT_TOKEN, inject } from "@runelite/client/plugins/PluginInjector";
import type { OsrsClient } from "../../OsrsClient";
import type { ClientPlugin, ScriptCallbackEvent } from "../ClientPluginManager";
import { subscribePluginMessages } from "../../../network/serverConnection/domain/pluginMessages";
import { CasketBurst, type CasketNews } from "./casket";
import { setTitles, titled } from "./titles";

const CASKET = "worldboss2010:casket", TITLES = "worldboss2010:titles";

/** Opens the world bosses' caskets, and shows the titles of those who beat them often. */
export class WorldBoss2010Plugin extends Plugin implements ClientPlugin {
    static descriptor: PluginDescriptor = {
        name: "World bosses",
        description: "Shows caskets bursting open, and players' titles.",
        configKey: "worldboss2010plugin",
        enabledByDefault: true,
    };

    private readonly client = inject<OsrsClient>(CLIENT_TOKEN);
    private readonly burst = new CasketBurst(() => this.client.widgetManager);
    private stopListening?: () => void;

    protected async startUp(): Promise<void> {
        this.stopListening = subscribePluginMessages(({ channel, data }) => {
            if (channel === CASKET) this.burst.start(data as CasketNews);
            else if (channel === TITLES) setTitles(data);
        });
    }

    protected async shutDown(): Promise<void> {
        this.stopListening?.();
        this.burst.stop();
        setTitles({});
    }

    /** Puts a player's title after their name in the chat. */
    onScriptCallback({ eventName, vm }: ScriptCallbackEvent): void {
        if (eventName === "chatTitle") vm.stringStack[vm.stringStackSize - 1] = titled(vm.stringStack[vm.stringStackSize - 1]);
    }
}
