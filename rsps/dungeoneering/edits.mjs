/** What changes in the game for the dungeons: [the file, [[text it has, text it gets], ...]]. */

// A new room has the page build the picture of the whole floor again. The page says when it has: until then a
// door stays shut and the room's monsters stay out of sight (`drawn` in server/Floor.Dungeoneering.js).
export const ROOM_EDITS = [["client/game/OsrsClient.ts", [[
  "import { subscribePluginMessages } from '../network/serverConnection/domain/pluginMessages';\n",
  `import { subscribePluginMessages } from '../network/serverConnection/domain/pluginMessages';
import { send as sendToServer } from "../network/serverConnection/connection/send";
`,
], [
  `                        void this.renderer?.loadInstanceScene(
                            payload.templateChunks,
                            payload.regionX,
                            payload.regionY,
                        );
`,
  `                        void this.renderer?.loadInstanceScene(
                            payload.templateChunks,
                            payload.regionX,
                            payload.regionY,
                        ).then(() => {
                            // Built isn't drawn yet: word goes out two pictures after nothing is pending, unless a newer one is on its way.
                            const renderer = this.renderer as any;
                            const tell = (frames: number): void => {
                                if (ClientState.instanceTemplateChunks !== payload.templateChunks) return;
                                const pending = renderer.pendingInstanceScene || renderer.instanceBuildsInFlight > 0 || renderer.instances?.hasPendingWork?.();
                                if (!pending && frames === 0) sendToServer({ type: "plugin_message", payload: { channel: "instance2010:drawn", data: {} } });
                                else requestAnimationFrame(() => tell(pending ? 2 : frames - 1));
                            };
                            tell(2);
                        });
`,
]]]];
