'use strict';
/* Szenarien aus den Kampfproben 1.0.59. Ohne UI, Netzwerk oder echten Zeitgeber. */
const assert = require('node:assert/strict');
const X = require('./harness').loadSim(['save.js']), C = X.ctx;
function arena(f = 'alliance', other = 'mars', seed = 4) {
  const g = X.createGame({ map:'test', seed, pace:'tactical', players:[{ faction:f, human:true, team:0 }, { faction:other, ai:0, team:1 }] });
  for (const u of g.ships.slice()) X.removeShip(g, u);
  g.gates.length = g.sites.length = 0;
  for (const p of g.players) p.nob = true;
  g.reveals.push({ owner:0, x:1500, y:1600, r:1450, until:999 });
  g.ev.length = 0;
  return g;
}
function add(g, id, player, x, y = 1600) {
  const u = X.addShip(g, id, player, x, y, player ? Math.PI : 0);
  u.auto = false;
  u.wcd.fill(0);
  C.rebuildGrid(g); C.updateVision(g);
  return u;
}
for(const turn of [false,true]){
 const g=arena(),s=add(g,'haven',0,1220),t=add(g,'anvil',1,1590);
 t.hull=t.hullMax=1e7;t.hold=true;t.stance=2;
 s.hangar.dock=6;s.ang=turn?1.6:0;
 X.execCmd(g,{t:'attack',p:0,u:[s.id],e:t.id});
 const side=[],angles=[];
 for(let i=0;i<270&&side.length<6;i++){
   X.stepGame(g);
   for(const e of g.ev.filter(e=>e.t==='launch'&&e.par===s.id)){
    const a=e.ang-.145*s.hangar.side,dx=e.x-s.x,dy=e.y-s.y;
    side.push(Math.sign(dy*Math.cos(a)-dx*Math.sin(a)));angles.push(a);
    assert(Math.abs(Math.hypot(dx,dy)-Math.hypot(21,10))<3);
   }
   g.ev.length=0;
 }
 assert.deepEqual(side,[-1,1,-1,1,-1,1]);if(turn)assert(Math.max(...angles)-Math.min(...angles)>.15);
 X.execCmd(g,{t:'move',u:[s.id],p:0,x:380,y:1400});
 for(let i=0;i<120;i++){X.stepGame(g);g.ev.length=0}
 C.kill(g,s,null,1);
 for(let i=0;i<220;i++){X.stepGame(g);g.ev.length=0}
 assert(!g.ships.some(u=>!u.dead&&u.par===s.id));
 console.log('OK launch lanes, six starts, loss during withdrawal',turn?'turn':'straight');
}
const g=arena();
const us=['lancer','haven','mender','bulwark'].map((k,i)=>add(g,k,0,500,1300+100*i));
const pos=C.formSlots(us,1400,1500,'range',0);assert(pos[2].x<pos[1].x&&pos[1].x<pos[0].x);
assert.deepEqual(C.formSlots([...us].reverse(),1400,1500,'range',0).reverse(),pos);
console.log('OK range formation, deterministic slot order');
