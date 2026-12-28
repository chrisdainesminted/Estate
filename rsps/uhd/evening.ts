import { golden } from "./golden";
import { lush } from "./grass";
import { mirror } from "./mirror";
import { rays } from "./rays";
import { textures } from "./textures";

/** Everything of UHD that isn't one of HD's settings, on or off together: the golden sun, the mirroring water, the sun's rays, the sharper pictures, the fuller grass. */
export function evening(on: boolean): void {
    golden.on = mirror.on = rays.on = textures.on = on;
    lush(on);
}
