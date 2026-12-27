/**
 * What the cape's quest changes in TSPS's own files: [file, [[from, to]…]]. The server skips which shapes a body part has;
 * a player's shadow needs them. And a new monster kept the tint of the one that had its place before.
 */
export const COMPLETIONIST_EDITS = [
  ["server/src/main/typescript/elvarg/game/cache/codec/rs/config/idktype/IdkType.ts", [
    ["    bodyPartId = -1;\n", "    bodyPartId = -1;\n\n    /** The shapes it is made of. */\n    modelIds: number[] = [];\n"],
    ["        } else if (opcode === 2) {\n            this.skip(buffer, buffer.readUnsignedByte() * 2);\n", "        } else if (opcode === 2) {\n            this.modelIds = Array.from({ length: buffer.readUnsignedByte() }, () => buffer.readUnsignedShort());\n"],
    ["        } else if (opcode === 5) {\n            this.skip(buffer, buffer.readUnsignedByte() * 4);\n", "        } else if (opcode === 5) {\n            this.modelIds = Array.from({ length: buffer.readUnsignedByte() }, () => buffer.readInt());\n"],
  ]],
  ["client/game/ecs/NpcEcs.ts", [
    ["        this.movementDelayCounter[id] = 0;\n        this.exactActive[id] = 0;\n\n        let list = this.perMap.get(mid);\n", "        this.movementDelayCounter[id] = 0;\n        this.exactActive[id] = 0;\n        this.clearColorOverride(id);\n\n        let list = this.perMap.get(mid);\n"],
  ]],
];
