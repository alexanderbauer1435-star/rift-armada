/* Fraktionsmerkmale vor dem Backen, in Weltmaßen. Stationen mit gemeinsamer
   Grundform unterscheiden sich an ihrer Außenkante auch im Fernmodell. */
import * as T from 'three';
import { at, blk, annulus, cyl, sphere, hull } from './kit.js';
const service = new Set(['mender','anvil','hospitaller','lumen','nurse']);
const mines = new Set(['tripwire','caltrop','censer','geode','clutch']);
const assault = new Set(['boarder','dropship','envoy','breacher','templar','assimilator','parasitepod']);
const pi=Math.PI;
function fit(root) {
  const part = new T.Group();
  part.scale.set(1/root.scale.x,1/root.scale.y,1/root.scale.z);
  root.add(part);
  return part;
}
export function hull61(root,M,d) {
  const id=d.id, l=d.len, bio=d.f==='brood', alloy=bio ? M.chitin : M.hull2, light=bio ? M.acid : M.glow;
  if (id==='sovereign') {
    // Spitze mit gefasstem Kiel und zwei Lanzetten statt einer weiteren breiten Kuppel
    const a=fit(root);
    a.add(hull([[32,14,9],[45,9,7],[59,.8,1]],M.trim));
    a.add(at(hull([[32,8,7],[44,6,6],[56,.5,.5]],M.dark),0,2,0));
    a.add(at(blk(1.3,1.3,16,light),0,5,43));
    for(const s of [-1,1])a.add(at(hull([[0,5,4],[12,3,3],[22,.5,.5]],M.trim),s*10,0,29,0,-s*.2));
  }
  if (id==='basilica') {
    const a=fit(root);
    for(const s of [-1,1]){
      const arm=at(blk(20,6,17,M.hull),s*34,1,-7);
      a.add(arm,at(blk(6,7,21,M.trim),s*41,2,-7),at(blk(3,8,16,M.dark),s*41,2,-7));
      for(const z of [-14,-6,2])a.add(at(hull([[0,6,7],[7,4,4],[11,.65,1]],M.trim),s*39,2,z,0,s*pi/2));
    }
  }
  if (id==='facet') {
    const a=fit(root);
    a.add(at(annulus(30,33,1.5,M.crystal,12),0,1.2,-2));
    a.add(at(annulus(30,30.7,1,light,12),0,2,-2));
    for(const s of [-1,1])a.add(at(hull([[0,11,5],[6,9,4],[13,.3,.3]],M.crystal),s*29,1,-2,0,s*pi/2));
  }
  if (id==='broodmother') {
    const a=fit(root);
    const sac=at(sphere(9,M.chitin,10,7),0,.4,-25);sac.scale.set(1.45,.8,1.53);a.add(sac);
    for(const s of [-1,1])for(let i=0;i<3;i++){
      const n=at(sphere(4.5,i===1?M.bone:M.chitin,8,6),s*(9+i%2*2),3,-30+i*7);
      n.scale.set(1,.83,1.22);a.add(n,at(sphere(2.2,light,6,4),s*5.7,6,-29+i*6));
    }
  }
  if(service.has(id)){
    const a=fit(root);
    // Auf einem erhöhten Gehäuse liegt ein lesbares Reparaturkreuz.
    a.add(at(blk(11,5,11,alloy),0,6,-5),at(blk(12,1,3.8,light),0,9,-5),at(blk(3.8,1,12,light),0,9,-5));
    for(const s of [-1,1])a.add(at(blk(6,2.4,15,alloy),s*l*.25,1.5,4,0,s*.26),at(blk(4,3.5,5,M.trim),s*l*.29,1.5,11));
  } else if (mines.has(id)) {
    const a=fit(root);
    for(const s of [-1,1]){
      a.add(at(blk(7,4,13,alloy),s*l*.25,0,-6));
      for(const z of [-10,-2])a.add(at(sphere(4.35,alloy,8,5),s*l*.32,1,z),at(cyl(2,2,1,light,6),s*l*.32,5,z,pi/2));
    }
  } else if (assault.has(id)) {
    const a=fit(root);
    for(const s of [-1,1]){
      a.add(at(hull([[0,6,6],[l*.29,5.5,5],[l*.4,2,2]],alloy),s*l*.21,1,l*.16,0,-s*.13));
      a.add(at(blk(6,5,3,M.trim),s*l*.18,1,l*.46,0,-s*.13));
    }
  }
}
function wing(group,M,f,r,lv,role) {
  const bio=f==='brood', nexus=f==='nexus', metal=bio?M.chitin:nexus?M.crystal:M.hull2;
  const height=r*.094, end=lv===3?1.26:1.08;
  const segment=(w,h,z0,z1,m,x=0,y=height)=>group.add(at(blk(r*w,r*h,r*(z1-z0),m),r*x,y,r*(z0+z1)/2));
  segment(.154,.127,.48,end-.08,metal);
  switch(f){
    case 'alliance':
      segment(.28,.155,.86,end,M.hull);
      segment(.22,.04,end-.09,end-.04,M.trim,0,height+r*.084);
      if(lv===3)for(const s of [-1,1])segment(.05,.13,.8,end+.015,M.dark,s*.15);
      break;
    case 'mars':
      for(const s of [-1,1]){
        segment(.123,.14,.76,end,M.dark,s*.096);
        segment(.12,.046,end-.2,end-.09,M.trim,s*.096,height+r*.08);
      }
      segment(.33,.168,.73,.83,M.hull);
      break;
    case 'legion':
      group.add(at(hull([[0,.32*r,.15*r],[r*.14,.25*r,.15*r],[r*.4,.014*r,.04*r]],M.trim),0,height,(end-.3)*r));
      segment(.075,.085,end-.3,end-.05,M.dark,0,height+.06*r);
      break;
    case 'nexus':
      group.add(at(hull([[0,.017*r,.06*r],[r*.21,.38*r,.22*r],[r*.41,.017*r,.018*r]],metal),0,height,(end-.3)*r));
      group.add(at(sphere(r*.06,M.glow,6,4),0,height+.1*r,(end-.09)*r));
      break;
    case 'brood':
      for(const s of [-1,1]){
        const pod=at(sphere(.135*r,metal,8,5),s*r*.076,height,(end-.16)*r,0,s*.41);
        pod.scale.z=1.65;group.add(pod,at(sphere(r*.059,M.acid,6,4),s*r*.14,height+r*.1,(end-.099)*r));
      }
      break;
  }
  if(role==='dock') {
    segment(.04,.04,.94,1.14,M.glow,0,height+.105*r);
    segment(.2,.04,1.02,1.06,M.glow,0,height+.105*r);
  }
}
export function station61(root,M,f,role,r,lv){
  if(!root || root.userData.profile61 || !(r>0) || f==='guardian' || role==='seal')return;
  root.userData.profile61=true;
  const industry=role==='yard'||role==='dock';
  if(lv===1&&!industry)return;
  const a=fit(root), paired=role==='turret'||role==='radar'||role==='relay';
  const n=industry? (lv===3?6:lv===2?4:2) : paired? (lv===3?4:2) : lv===3? (role==='base'?8:6):3;
  for(let i=0;i<n;i++){
    const m=new T.Group();a.add(m);
    m.rotation.y=industry?(i%2===0?1:-1)*(pi/2+([0,-.55,.55][i>>1])):pi*2*i/n+(role==='turret'?pi/4:role==='relay'?0:pi/2);
    wing(m,M,f,r,lv,role);
  }
}
// Nur der bewegliche Werkzeugschlitten braucht eine separate Zeichnung.
// Geometrien und Materialien bleiben zwischen allen Stationen geteilt.
const rail61=new T.BoxGeometry(1,1,1);
export function tools61(m,role,M,r) {
  const root=new T.Group();m.add(root);
  for(const s of [-1,1]){
    const crane=new T.Mesh(rail61,M.trim);crane.position.set(s*.48*r,r*.37,0);
    crane.scale.set(.47*r,.057*r,.062*r);root.add(crane);
    const lamp=new T.Mesh(rail61,M.glow);lamp.position.set(s*.24*r,.33*r,0);lamp.scale.set(.065*r,.12*r,.063*r);root.add(lamp);
  }
  return root;
}

// Bezugspunkt für den Strahl ist die Stirnfläche des ersten schwenkbaren
// Geschützkopfs. Einmal je Bauplan messen, noch vor dem Zusammenfassen.
export function aperture61(root){
  let head;
  root.traverse(o=>{if(!head&&o.userData.aim)head=o});
  if(!head)return;
  root.updateMatrixWorld(true);
  const a=head.rotation.y,si=Math.sin(a),co=Math.cos(a),q=new T.Vector3(),p=new T.Vector3();
  head.getWorldPosition(p);
  let length=0,h=0,n=0;
  head.traverse(o=>{
    if(!o.isMesh||o.material.transparent||!o.geometry?.attributes.position)return;
    const pos=o.geometry.attributes.position;
    for(let i=0;i<pos.count;i++){
      q.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);
      const z=si*(q.x-p.x)+co*(q.z-p.z);
      if(z>length+.09){length=z;h=0;n=0}
      if(Math.abs(length-z)<.1){h+=q.y;n++}
    }
  });
  if(n&&length>1)root.userData.tip61={x:p.x,z:p.z,r:length,y:h/n};
}
