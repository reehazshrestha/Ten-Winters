// Copy one animation clip from another build of the same rig.
// Usage: node tools/restore-run.mjs <from.glb> <into.glb> [clip]
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { meshopt, prune } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";

const [from, into, name = "run"] = process.argv.slice(2);
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const [src, dst] = [await io.read(from), await io.read(into)];
const find = (d) => d.getRoot().listAnimations().find((a) => a.getName() === name);
const nodes = new Map(dst.getRoot().listNodes().map((n) => [n.getName(), n]));
const buffer = dst.getRoot().listBuffers()[0];
find(dst).dispose();
const anim = dst.createAnimation(name);
const copy = (a) => dst.createAccessor().setType(a.getType()).setArray(a.getArray().slice()).setNormalized(a.getNormalized()).setBuffer(buffer);
for (const c of find(src).listChannels()) {
  const node = nodes.get(c.getTargetNode().getName());
  if (!node) throw new Error(`missing node ${c.getTargetNode().getName()}`);
  const s = c.getSampler();
  const sampler = dst.createAnimationSampler().setInput(copy(s.getInput())).setOutput(copy(s.getOutput())).setInterpolation(s.getInterpolation());
  anim.addSampler(sampler).addChannel(dst.createAnimationChannel().setTargetNode(node).setTargetPath(c.getTargetPath()).setSampler(sampler));
}
await dst.transform(prune(), meshopt({ encoder: MeshoptEncoder, level: "medium" }));
await io.write(into, dst);
