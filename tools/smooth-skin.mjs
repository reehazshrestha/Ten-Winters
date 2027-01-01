// Regularize surface weights across shared positions while keeping separated limbs independent.
// node tools/smooth-skin.mjs input.glb output.glb [iterations=8]
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {meshopt} from '@gltf-transform/functions';
import {MeshoptDecoder,MeshoptEncoder} from 'meshoptimizer';
await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});
const [src,out,steps='8']=process.argv.slice(2),doc=await io.read(src);
const family=n=>/Left.*(Arm|Hand)/.test(n)?1:/Right.*(Arm|Hand)/.test(n)?2:0;
for(const node of doc.getRoot().listNodes().filter(n=>n.getSkin()&&n.getMesh())){
 const joints=node.getSkin().listJoints();
 for(const prim of node.getMesh().listPrimitives()){
  const p=prim.getAttribute('POSITION'),ids=prim.getAttribute('JOINTS_0'),ws=prim.getAttribute('WEIGHTS_0'),ix=prim.getIndices();if(!ids||!ws||!ix)continue;
  const groups=[],lookup=new Map(),mapping=[];
  for(let v=0;v<p.getCount();v++){
   const js=ids.getElement(v,[]),w=ws.getElement(v,[]),own=family(joints[js[w.indexOf(Math.max(...w))]].getName());
   const key=p.getElement(v,[]).join(',')+':'+own;
   let index=lookup.get(key);if(index===undefined){index=groups.length;lookup.set(key,index);groups.push({vertices:[],neighbors:new Set(),weights:new Map(),own});}
   mapping[v]=index;const g=groups[index];g.vertices.push(v);for(let k=0;k<4;k++)if(w[k])g.weights.set(js[k],(g.weights.get(js[k])??0)+w[k]);
  }
  for(const g of groups){for(const[j,w]of g.weights)g.weights.set(j,w/g.vertices.length);}
  for(let i=0;i<ix.getCount();i+=3)for(let k=0;k<3;k++){
   const a=mapping[ix.getScalar(i+k)],b=mapping[ix.getScalar(i+(k+1)%3)];
   if(a!==b&&groups[a].own===groups[b].own){groups[a].neighbors.add(b);groups[b].neighbors.add(a);}
  }
  for(let s=0;s<+steps;s++){
   const next=groups.map(g=>{
    if(!g.neighbors.size)return g.weights;
    const w=new Map([...g.weights].map(([j,v])=>[j,v*.5]));
    for(const n of g.neighbors)for(const[j,v]of groups[n].weights)w.set(j,(w.get(j)??0)+v*.5/g.neighbors.size);
    return w;
   });groups.forEach((g,i)=>g.weights=next[i]);
  }
  for(const g of groups){const top=[...g.weights].sort((a,b)=>b[1]-a[1]).slice(0,4),sum=top.reduce((s,x)=>s+x[1],0);while(top.length<4)top.push([0,0]);for(const v of g.vertices){ids.setElement(v,top.map(x=>x[0]));ws.setElement(v,top.map(x=>x[1]/sum));}}
  console.log('Smoothed',p.getCount(),'vertices;',groups.length,'surface groups;',steps,'iterations');
 }
}
await doc.transform(meshopt({encoder:MeshoptEncoder,level:'medium'}));await io.write(out,doc);
