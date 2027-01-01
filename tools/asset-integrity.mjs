// Native image-byte fidelity, skin validity, and arm/clothing ownership checks.
import assert from 'node:assert/strict';import{existsSync}from'node:fs';import{createHash}from'node:crypto';import{NodeIO}from'@gltf-transform/core';import{ALL_EXTENSIONS}from'@gltf-transform/extensions';import{MeshoptDecoder}from'meshoptimizer';import sharp from'sharp';
await MeshoptDecoder.ready;const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
const cases=[
 ['public/assets/chars/player.glb','/home/batman/Downloads/newplayer.glb'],
 ['public/assets/chars/boss_jinpachi.glb','/home/batman/Downloads/first.glb'],
 ['public/assets/chars/boss_kagemaru.glb','/home/batman/Downloads/second.glb'],
 ['public/assets/chars/boss_masatora.glb','/tmp/claude-1000/s/888755684308/scratchpad/rig/newsamuraiwithrig.glb'],
 ['public/assets/katana_player.glb','/home/batman/Downloads/pairofkatana.glb'],
 ['public/assets/katana_boss.glb','/home/batman/Downloads/pairofkatana.glb'],
 ['public/assets/gate.glb','/home/batman/Downloads/gate.glb']
];
const hash=t=>createHash('sha256').update(t.getImage()).digest('hex');
const family=n=>/Left.*(Arm|Hand)/.test(n)?1:/Right.*(Arm|Hand)/.test(n)?2:0;
for(const [path,source]of cases){
 if(!existsSync(source)&&process.argv.includes('--skip-missing-source')){console.log('SKIP missing original source:',source);continue;}
 const doc=await io.read(path),original=await io.read(source);let textures=0,verts=0,tris=0,bridges=0;
 for(const mat of doc.getRoot().listMaterials()){
  if(mat.getName()==='contact_underside')continue;
  const src=original.getRoot().listMaterials().find(m=>m.getName()===mat.getName())??original.getRoot().listMaterials()[0];
  for(const slot of ['BaseColor','Normal','MetallicRoughness','Occlusion','Emissive']){
   const a=mat[`get${slot}Texture`](),b=src[`get${slot}Texture`]();if(!b)continue;
   assert(a,`${path}: missing ${slot}`);assert.equal(hash(a),hash(b),`${path}: ${slot} was resized or recompressed`);textures++;
  }
 }
 for(const node of doc.getRoot().listNodes().filter(n=>n.getMesh())){
  const skin=node.getSkin(),bones=skin?.listJoints();
  for(const p of node.getMesh().listPrimitives()){
   const positions=p.getAttribute('POSITION'),ix=p.getIndices();verts+=positions.getCount();tris+=(ix?.getCount()??positions.getCount())/3;
   if(!skin)continue;
   const ji=p.getAttribute('JOINTS_0'),jw=p.getAttribute('WEIGHTS_0');assert(ji&&jw);
   assert.equal(skin.getInverseBindMatrices().getCount(),bones.length);
   const owners=[];
   for(let i=0;i<positions.getCount();i++){
    const ids=ji.getElement(i,[]),weights=jw.getElement(i,[]),scores=[0,0,0];
    assert(weights.every(w=>Number.isFinite(w)&&w>=0));assert(Math.abs(weights.reduce((a,b)=>a+b,0)-1)<1e-4);
    ids.forEach((id,k)=>{assert(id<bones.length);scores[family(bones[id].getName())]+=weights[k];});
    owners.push(scores.indexOf(Math.max(...scores)));
   }
   if(ix)for(let i=0;i<ix.getCount();i+=3){const a=owners[ix.getScalar(i)],b=owners[ix.getScalar(i+1)],c=owners[ix.getScalar(i+2)];if(a!==b||b!==c)bridges++;}
  }
 }
 if(path.includes('player.glb')||path.includes('boss_jinpachi')||path.includes('boss_kagemaru'))assert.equal(bridges,0,`${path}: triangles still bridge arm/clothing ownership`);
 const dimensions=await Promise.all(doc.getRoot().listTextures().map(async t=>{const m=await sharp(t.getImage()).metadata();return `${m.width}x${m.height}`;}));
 console.log(`PASS ${path}: ${textures} original PBR slots; ${Math.round(tris)} triangles; ${verts} vertices; ${bridges} arm/body bridges; maps ${dimensions.join(', ')}`);
}
