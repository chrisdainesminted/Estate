import { ConfigManager } from "@runelite/client/config/ConfigManager";
import { Plugin, type PluginDescriptor } from "@runelite/client/plugins/Plugin";
import { inject } from "@runelite/client/plugins/PluginInjector";
import { turnOff, turnOn, X16 } from "./settings";
import { sharpness } from "./sharpness";

/** The smoothest edges there are, for those whose graphics card can take it. */
export class Uhd16x2010Plugin extends Plugin {
    static descriptor: PluginDescriptor = {
        name: "UHD x16",
        description: "The smoothest edges on characters and buildings. Use it with UHD or HD on. About three times the work for your graphics card.",
        configKey: "uhd16x2010plugin",
        tags: ["ultra", "super", "hd", "graphics", "quality", "anti-aliasing", "smooth"],
        enabledByDefault: false,
    };

    private readonly settings = inject(ConfigManager);

    protected async startUp(): Promise<void> {
        sharpness.users.add("x16");
        turnOn(this.settings, true, X16);
    }

    protected async shutDown(): Promise<void> {
        sharpness.users.delete("x16");
        turnOff(this.settings, X16);
    }
}
