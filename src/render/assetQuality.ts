/** Reversible texture budgets: originals remain available when the player raises quality. */
import * as THREE from 'three';
const slots=['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap'] as const;
const originals=new WeakMap<object,CanvasImageSource>();
const textures=new Set<THREE.Texture>();
let limit=2048,aniso=4;
function apply(texture:THREE.Texture):void{
 const image=originals.get(texture.source) as (CanvasImageSource & {width:number;height:number})|undefined;
 if(!image?.width||!image.height)return;
 const scale=Math.min(1,limit/Math.max(image.width,image.height)),width=Math.max(1,Math.round(image.width*scale)),height=Math.max(1,Math.round(image.height*scale));
 const current=texture.image as {width?:number;height?:number}|undefined;
 if(current?.width!==width||current?.height!==height){
  let next:CanvasImageSource=image;
  if(scale<1){const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const ctx=canvas.getContext('2d');if(!ctx)return;ctx.drawImage(image,0,0,width,height);next=canvas;}
  texture.dispose();texture.image=next;
 }
 texture.anisotropy=aniso;texture.needsUpdate=true;
}
export function registerAssetTextures(root:THREE.Object3D):void{
 root.traverse(object=>{const mesh=object as THREE.Mesh;if(!mesh.isMesh)return;for(const mat of [mesh.material].flat() as THREE.MeshStandardMaterial[])for(const slot of slots){const texture=mat[slot];if(!texture||texture.isRenderTargetTexture)continue;if(!originals.has(texture.source))originals.set(texture.source,texture.image as CanvasImageSource);textures.add(texture);apply(texture);}});
}
export function configureAssetQuality(size:number,renderer:THREE.WebGLRenderer):void{
 limit=Math.min(size,renderer.capabilities.maxTextureSize);aniso=Math.min(size>=8192?16:size>=4096?8:size>=2048?4:2,renderer.capabilities.getMaxAnisotropy());for(const texture of textures)apply(texture);
}
