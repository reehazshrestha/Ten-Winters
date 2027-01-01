/** Deformation rig: distribute forearm roll over three twist joints, keeping the hand transform.
 * Adjacent weighted joints differ by at most a third of the roll, avoiding a 180-degree skin fold.
 * Called after clip retargeting; no gameplay IK or pose edits are baked into the mesh.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';

export function addForearmTwists(doc, clean) {
  const buffer = doc.getRoot().listBuffers()[0];
  const skin = doc.getRoot().listSkins()[0];
  const joints = skin.listJoints();
  const byName = new Map(joints.map(j => [clean(j.getName()), j]));
  const ibm = skin.getInverseBindMatrices();
  const matrices = Array.from(ibm.getArray());
  const controls = [];
  for (const side of ['Left', 'Right']) {
    const fore = byName.get(`${side}ForeArm`), hand = byName.get(`${side}Hand`);
    if (!fore || !hand || hand.getParentNode() !== fore) throw new Error(`${side}: expected direct forearm/hand chain`);
    const axis = new Vector3(...hand.getTranslation());
    const length = axis.length();
    axis.normalize();
    const index = joints.indexOf(fore);
    const helpers = [1,2,3].map(i => {
      const node = doc.createNode(`mixamorig:${side}ForeArmTwist${i}`);
      fore.addChild(node);
      const jointIndex = skin.listJoints().length;
      skin.addJoint(node);
      matrices.push(...ibm.getElement(index, []));
      return { node, index: jointIndex };
    });
    helpers[2].node.addChild(hand);
    controls.push({fore,hand,axis,length,index,helpers});
    const rest = new Quaternion(...fore.getRotation());
    for (const anim of doc.getRoot().listAnimations()) {
      const channel = anim.listChannels().find(c => c.getTargetNode() === fore && c.getTargetPath() === 'rotation');
      if (!channel) continue;
      const sampler = channel.getSampler();
      const values = sampler.getOutput().getArray().slice();
      const rolls = helpers.map(() => new Float32Array(values.length));
      let previousRoll;
      for (let i=0;i<values.length;i+=4) {
        const q = new Quaternion().fromArray(values,i).normalize();
        const delta = rest.clone().invert().multiply(q);
        if(delta.w<0) delta.set(-delta.x,-delta.y,-delta.z,-delta.w);
        const dot = delta.x*axis.x+delta.y*axis.y+delta.z*axis.z;
        const twist = new Quaternion(axis.x*dot,axis.y*dot,axis.z*dot,delta.w);
        if(twist.lengthSq()<1e-10)twist.identity();else twist.normalize();
        rest.clone().multiply(delta).multiply(twist.clone().invert()).normalize().toArray(values,i);
        let roll = 2 * Math.atan2(twist.x*axis.x+twist.y*axis.y+twist.z*axis.z, twist.w);
        if (previousRoll !== undefined) {
          while (roll-previousRoll > Math.PI) roll -= Math.PI*2;
          while (roll-previousRoll < -Math.PI) roll += Math.PI*2;
        }
        previousRoll = roll;
        helpers.forEach((_,k)=>new Quaternion().setFromAxisAngle(axis,roll*(k+1)/3).toArray(rolls[k],i));
      }
      sampler.setOutput(doc.createAccessor().setType('VEC4').setArray(values).setBuffer(buffer));
      helpers.forEach(({node},k)=>{
        const output=doc.createAccessor().setType('VEC4').setArray(rolls[k]).setBuffer(buffer);
        const track=doc.createAnimationSampler().setInput(sampler.getInput()).setOutput(output).setInterpolation(sampler.getInterpolation());
        anim.addSampler(track).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath('rotation').setSampler(track));
      });
    }
  }
  ibm.setArray(new Float32Array(matrices));
  let changed=0, worstDropped=0;
  for (const meshNode of doc.getRoot().listNodes().filter(n=>n.getSkin()===skin&&n.getMesh())) {
    // Inverse binds include the vertex-space dequantization for Meshopt skinned meshes.
    // Inverting the node's world matrix alone gives incorrect longitudinal weights.
    const frames=controls.map(c=>new Matrix4().fromArray(ibm.getElement(c.index,[])));
    for(const prim of meshNode.getMesh().listPrimitives()) {
      const pos=prim.getAttribute('POSITION'), ji=prim.getAttribute('JOINTS_0'), jw=prim.getAttribute('WEIGHTS_0');
      // Decouple shared accessors so a processed primitive is never weighted a second time.
      const indices=new Uint16Array(ji.getCount()*4), weights=new Float32Array(jw.getCount()*4);
      for(let i=0;i<pos.getCount();i++) {
        const entries=new Map();
        const ids=ji.getElement(i,[]), ws=jw.getElement(i,[]);
        for(let k=0;k<4;k++) {
          if(ws[k]<=0)continue;
          const ci=controls.findIndex(c=>c.index===ids[k]);
          if(ci<0){entries.set(ids[k],(entries.get(ids[k])??0)+ws[k]);continue;}
          const c=controls[ci];
          const p=new Vector3().fromArray(pos.getElement(i,[])).applyMatrix4(frames[ci]);
          const u=Math.min(1,Math.max(0,p.dot(c.axis)/c.length))*3;
          const lo=Math.min(2,Math.floor(u)), f=u-lo;
          const chain=[c.index,...c.helpers.map(h=>h.index)];
          for(const [id,w] of [[chain[lo],ws[k]*(1-f)],[chain[lo+1],ws[k]*f]])entries.set(id,(entries.get(id)??0)+w);
          changed++;
        }
        const sorted=[...entries].sort((a,b)=>b[1]-a[1]);
        const kept=sorted.slice(0,4), sum=kept.reduce((n,e)=>n+e[1],0);
        worstDropped=Math.max(worstDropped,sorted.slice(4).reduce((n,e)=>n+e[1],0));
        if(sum<1e-8)throw new Error(`Unweighted vertex ${i}`);
        kept.forEach(([id,w],k)=>{indices[i*4+k]=id;weights[i*4+k]=w/sum;});
      }
      prim.setAttribute('JOINTS_0',doc.createAccessor().setType('VEC4').setArray(indices).setBuffer(buffer));
      prim.setAttribute('WEIGHTS_0',doc.createAccessor().setType('VEC4').setArray(weights).setBuffer(buffer));
    }
  }
  console.log(`Forearm twist rig: ${controls.length*3} joints, ${changed} weighted influences, max trimmed weight ${worstDropped.toFixed(4)}`);
}
