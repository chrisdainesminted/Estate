import { ConfigManager } from "@runelite/client/config/ConfigManager";
import { Plugin, type PluginDescriptor } from "@runelite/client/plugins/Plugin";
import { CLIENT_TOKEN, inject } from "@runelite/client/plugins/PluginInjector";
import type { OsrsClient } from "../../OsrsClient";
import { evening } from "./evening";
import { turnOff, turnOn } from "./settings";
import { sharpness } from "./sharpness";

/** One switch for the best picture HD can give in our style. Switched off, HD is as the player had it. */
export class Uhd2010Plugin extends Plugin {
    static descriptor: PluginDescriptor = {
        name: "UHD",
        description: "A golden sun, water like a mirror, thick grass, and detailed ground, walls and roofs. Switch it off if the game runs slowly.",
        configKey: "uhd2010plugin",
        tags: ["ultra", "super", "hd", "graphics", "quality"],
        enabledByDefault: true,
    };

    private readonly settings = inject(ConfigManager);
    private readonly client = inject<OsrsClient>(CLIENT_TOKEN);

    protected async startUp(): Promise<void> {
        sharpness.users.add("uhd");
        evening(true);
        turnOn(this.settings, this.settings.getHubState("hdplugin") === "true");
        await this.hd(true);
    }

    protected async shutDown(): Promise<void> {
        sharpness.users.delete("uhd");
        evening(false);
        if (!turnOff(this.settings)) await this.hd(false);
    }

    /** UHD is a way to use HD, so HD has to be on for it. */
    private async hd(on: boolean): Promise<void> {
        const plugins = this.client.runeLite?.pluginManager, hd = plugins?.getPluginClasses().find(({ descriptor }) => descriptor.configKey === "hdplugin");
        if (plugins && hd && plugins.isEnabled(hd) !== on) await plugins.setPluginEnabled(hd, on);
    }
}
