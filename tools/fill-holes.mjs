// Close small open loops in a character mesh. Only triangles are added, on existing vertices,
// so skin weights, UVs and textures are untouched. Usage: node tools/fill-holes.mjs <glb>...
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { meshopt } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";

const MAX_EDGES = 60; // longer loops are real openings (hems, helmet rim, sleeves)
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });

for (const file of process.argv.slice(2)) {
  const doc = await io.read(file);
  let loops = 0, added = 0, left = 0;
  for (const mesh of doc.getRoot().listMeshes())
    for (const prim of mesh.listPrimitives()) {
      const pos = prim.getAttribute("POSITION");
      const indices = prim.getIndices();
      const idx = indices.getArray();
      const ids = new Map(), weld = new Int32Array(pos.getCount()), el = [];
      for (let i = 0; i < pos.getCount(); i++) {
        const key = pos.getElement(i, el).join();
        if (!ids.has(key)) ids.set(key, ids.size);
        weld[i] = ids.get(key);
      }
      // A directed edge with no opposite is on a boundary.
      const edges = new Map();
      for (let t = 0; t < idx.length; t += 3)
        for (let e = 0; e < 3; e++) {
          const a = idx[t + e], b = idx[t + ((e + 1) % 3)];
          if (weld[a] !== weld[b]) edges.set(`${weld[a]},${weld[b]}`, [a, b]);
        }
      const next = new Map();
      for (const [key, [a, b]] of edges) {
        const [u, v] = key.split(",");
        if (edges.has(`${v},${u}`)) continue;
        if (!next.has(+u)) next.set(+u, []);
        next.get(+u).push({ a, to: weld[b] });
      }
      const extra = [];
      for (const start of next.keys()) {
        while (next.get(start)?.length) {
          const path = [], at = new Map();
          let node = start;
          while (next.get(node)?.length) {
            const edge = next.get(node).pop();
            at.set(node, path.length);
            path.push(edge.a);
            node = edge.to;
            if (!at.has(node)) continue;
            const loop = path.splice(at.get(node));
            for (const v of loop) at.delete(weld[v]);
            if (loop.length >= 3 && loop.length <= MAX_EDGES) {
              // Wound against the boundary, so the patch faces the same way as its neighbours.
              for (let i = 1; i < loop.length - 1; i++) extra.push(loop[0], loop[i + 1], loop[i]);
              loops++;
            } else left++;
          }
        }
      }
      if (!extra.length) continue;
      added += extra.length / 3;
      const out = new idx.constructor(idx.length + extra.length);
      out.set(idx);
      out.set(extra, idx.length);
      indices.setArray(out);
    }
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: "medium" }));
  await io.write(file, doc);
  console.log(file, { loops, added, left });
}
