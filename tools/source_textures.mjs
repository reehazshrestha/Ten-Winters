/** Restore source PBR image bytes after rigging. Never resize or recompress owner-supplied maps. */
export async function restoreSourceTextures(io, doc, sourcePath) {
  const source = await io.read(sourcePath);
  const original = source.getRoot().listMaterials();
  let count = 0;
  for (const [i, mat] of doc.getRoot().listMaterials().entries()) {
    if (mat.getName() === 'contact_underside') { mat.setDoubleSided(true); continue; }
    const src = original.find(m => m.getName() === mat.getName()) ?? original[i];
    if (!src) throw new Error(`No source material for ${mat.getName()}`);
    for (const slot of ['BaseColor', 'Normal', 'MetallicRoughness', 'Occlusion', 'Emissive']) {
      const input = src[`get${slot}Texture`]();
      if (!input) continue;
      let target = mat[`get${slot}Texture`]();
      if (!target) {
        target = doc.createTexture();
        mat[`set${slot}Texture`](target);
      }
      target.setImage(input.getImage()).setMimeType(input.getMimeType()).setName(input.getName());
      count++;
    }
    mat.setBaseColorFactor(src.getBaseColorFactor()).setMetallicFactor(src.getMetallicFactor())
      .setRoughnessFactor(src.getRoughnessFactor()).setNormalScale(src.getNormalScale())
      .setOcclusionStrength(src.getOcclusionStrength()).setAlphaMode(src.getAlphaMode());
    // Thin cloth, fingers and the newly capped contact surfaces must also render from behind.
    mat.setDoubleSided(true);
  }
  doc.getRoot().setExtras({ ...doc.getRoot().getExtras(), sourceTextures: sourcePath.split('/').at(-1), texturePolicy: 'original-image-bytes' });
  console.log(`Restored ${count} native source PBR texture slots from ${sourcePath}`);
}
