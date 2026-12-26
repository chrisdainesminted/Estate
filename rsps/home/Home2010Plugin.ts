import { Plugin, type PluginDescriptor } from "@runelite/client/plugins/Plugin";
import { CLIENT_TOKEN, inject } from "@runelite/client/plugins/PluginInjector";
import type { OsrsClient } from "../../OsrsClient";
import type { ClientPlugin } from "../ClientPluginManager";
import type { ScenerySettings } from "../ScenePresentation";

/** Home's tiles: `ZONE` in home/server/Islands.Home.js. */
const HOME = { minX: 4480, maxX: 4799, minY: 3840, maxY: 4159 };
/** All of home shows, from any of its islands to the one furthest away. There is no fog in its sky. */
const VIEW: ScenerySettings = { drawDistance: 230, detailDistance: 120, fog: { mode: "off" } };

/** Lets a player see all the islands of home while there. Elsewhere their own draw distance counts. */
export class Home2010Plugin extends Plugin implements ClientPlugin {
    static descriptor: PluginDescriptor = {
        name: "Home view",
        description: "Shows all the islands of home while you are there.",
        configKey: "home2010plugin",
        enabledByDefault: true,
    };

    private readonly client = inject<OsrsClient>(CLIENT_TOKEN);

    scenerySettings(): ScenerySettings | undefined {
        const { playerEcs, controlledPlayerServerId } = this.client;
        const index = playerEcs.getIndexForServerId(controlledPlayerServerId);
        if (index === undefined) return undefined;
        const x = playerEcs.getX(index) / 128, y = playerEcs.getY(index) / 128;
        return x >= HOME.minX && x <= HOME.maxX && y >= HOME.minY && y <= HOME.maxY ? VIEW : undefined;
    }
}
