import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, prune, weld } from "@gltf-transform/functions";
import { restoreSourceTextures } from "../source_textures.mjs";
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const d = await io.read(process.argv[2]);
const out = process.argv[3] ?? "public/assets/gate.glb";
await d.transform(dedup(), prune(), weld());
if (process.argv[4]) await restoreSourceTextures(io, d, process.argv[4]);
// No quantising: it moves each node's origin, and the doors must turn about their hinges.
await io.write(out, d);
