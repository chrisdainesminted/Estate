import { Plugin, type PluginDescriptor } from "@runelite/client/plugins/Plugin";
import { CLIENT_TOKEN, inject } from "@runelite/client/plugins/PluginInjector";
import type { OsrsClient } from "../../OsrsClient";
import type { ClientPlugin } from "../ClientPluginManager";
import type { ScenerySettings } from "../ScenePresentation";

/** Our land in the sky: home, which is `ZONE` in home/server/Islands.Home.js, and the Fallen throne, in worldboss/server/Place.WorldBoss.js. */
const LANDS = [{ minX: 4480, maxX: 4799, minY: 3840, maxY: 4159 }, { minX: 5248, maxX: 5311, minY: 3840, maxY: 3903 }];
/** All of it shows, from any of home's islands to the one furthest away. There is no fog in its sky. */
const VIEW: ScenerySettings = { drawDistance: 190, detailDistance: 120, fog: { mode: "off" } };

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
        return LANDS.some((land) => x >= land.minX && x <= land.maxX && y >= land.minY && y <= land.maxY) ? VIEW : undefined;
    }
}
