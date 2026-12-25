'use strict';
// Fassung 52: Gefechts- und Wirtschaftssituationen mit identischen Startwerten.
const assert = require('node:assert/strict');
const X = require('./harness.js').loadSim(), C = X.ctx;
const game = f => X.createGame({map:'haven',seed:42, players:[{faction:f,ai:2},{faction:'mars'}]});
const spawn = (g, type, i, dy=0, x=1600) => X.addShip(g,type,i,x,1600+dy,0);
const idx = (g,x,y) => Math.floor(y/64)*g.vw+Math.floor(x/64);
{
  const g=game('brood'), p=g.players[0];
  g.nodes=['ice','ore'].map((kind,i)=>({kind,r:20,amount:2000,max:3000,miners:0,x:20+[400,120][i],y:0}));
  for (const stock of [50,1200,4000]) {
    p.ice=stock;
    assert.equal(C.pickNode(g,0,0,0,900).kind,'ore');
  }
  g.nodes[1].miners=4;
  assert.equal(C.pickNode(g,0,0,0,900).kind,'ice');
  p.ai.seen={l:1,m:0,s:0};
  assert.ok(C.aiFit(p.ai,X.SHIPS.spitter)>C.aiFit(p.ai,X.SHIPS.ravager));
  p.ai.seen={l:0,m:0,s:1};
  assert.ok(C.aiFit(p.ai,X.SHIPS.spitter)<C.aiFit(p.ai,X.SHIPS.ravager));
  console.log('OK Brood: equal resource value, congestion, acid/bite counters');
}
for (const [f,core,guard] of [['alliance','haven','lancer'],['mars','spear','hedgehog']]) {
  const g=game(f), p=g.players[0], units=[core,guard,guard,guard,guard].map((t,i)=>spawn(g,t,0,i*40));
  const e=spawn(g,'needle',1,0,1850);
  C.aiScreen(g,0,units); assert.ok(!units.some(u=>u.o.t==='escort'));
  p.vis[idx(g,e.x,e.y)] = g.visStamp;
  C.aiScreen(g,0,units); C.aiScreen(g,0,units);
  assert.equal(units.filter(u=>u.o.t==='escort').length,1);
  assert.equal(units[1].o.tid,units[0].id);
  console.log('OK',f,'one escort after visible threat');
}
{
  const g=game('legion'), p=g.players[0], builder=g.ships.find(u=>u.type==='restorer');
  const a=spawn(g,'herald',0,0), b=spawn(g,'paladin',0,600);
  for(const u of [a,b]) {u.derelict=true; u.dormant=1; u.derT=0;}
  const e=spawn(g,'needle',1); p.vis[idx(g,e.x,e.y)]=g.visStamp;
  C.aiRescue(g,0,[builder]); assert.equal(builder.o.oy,b.y);
  assert.ok(builder.o.rescue>g.time);
  console.log('OK Legion: rescue bypasses first wreck under fire');
}
{
  const g=game('nexus'), p=g.players[0], tankers=g.ships.filter(u=>u.owner===0 && u.def.cargo);
  const a=g.nodes.find(n=>n.kind==='ore'), b=g.nodes.find(n=>n.kind==='ice');
  const s=p.start;
  g.nodes=[a,b]; a.miners=2; a.x=s.x+100; a.y=s.y; b.x=s.x+200; b.y=s.y;
  for (const u of tankers) {u.x=s.x; u.y=s.y; u.mine=a.id; u.o={t:'harvest',nid:a.id,auto:1};u.ckind='ore';u.cargo=15;}
  p.ore=1000; p.ice=10;
  C.aiNetHarvest(g,0,tankers);
  assert.equal(a.miners,1); assert.equal(tankers[0].o.t,'return'); assert.equal(tankers[0].o.nid,b.id);
  X.stepGame(g); assert.ok(p.ore>1000); assert.equal(tankers[0].o.nid,b.id); assert.equal(tankers[0].cargo,0);
  assert.equal(tankers[1].o.nid,a.id);
  console.log('OK Nexus: resource switch, prior cargo delivered, one miner stays');
}
{
  const g=game('nexus'), p=g.players[0], trio=[0,1,2].map(i=>spawn(g,'shard',0,i*35));
  assert.equal(C.aiMergeReady(g,0,trio),false);
  X.addBldg(g,'yard',0,1700,1700,true).lv=3;
  X.addBldg(g,'lab',0,1900,1700,true).lv=2;
  p.ai.raid={ids:[trio[1].id]}; assert.equal(C.aiMergeReady(g,0,trio),false);
  p.ai.raid=null; assert.equal(C.aiMergeReady(g,0,trio),true);
  assert.ok(g.ships.some(u=>!u.dead && u.type==='prism'));
  const mono=[0,1,2].map(i=>spawn(g,'monolith',0,i*45));
  assert.equal(C.aiMergeReady(g,0,mono),false); p.doctrine='singularity';
  assert.equal(C.aiMergeReady(g,0,mono),true);
  assert.ok(g.ships.some(u=>!u.dead && u.type==='colossus'));
  console.log('OK Nexus: technology, raid, doctrine and merge-only Colossus');
}
// Mit drei echten Feindtürmen und ausgebauten Werften entscheiden alle vier
// Slots für Artillerie. Ohne Sicht bleibt die Bestellung aus.
for (const level of [2,3]) for (const contact of [false,true]) {
  const g=X.createGame({seed:42,map:'expanse',players:['alliance','mars','nexus','brood'].map(faction=>({faction,ai:level}))});
  g.time=605; g.tick=18150;
  for (const p of g.players.slice(0,4)) {
    const {x,y}=p.start;
    p.ice=10000; p.ore=10000;
    X.addBldg(g,'yard',p.id,x+50,y+30,true).lv=3;
    X.addBldg(g,'lab',p.id,x+60,y+70,true).lv=3;
    X.addBldg(g,'turret',p.id,x-100,y+70,true);
    if (contact) g.reveals.push({owner:p.id,x,y,r:30000,until:610});
  }
  X.stepGame(g);
  for (const p of g.players.slice(0,4)) {
    assert.equal(p.ai.nextSiegeCheck,g.tick+90);
    assert.equal(g.bldgs.some(b=>b.owner===p.id && b.role==='yard' && b.q.some(q=>!!X.SHIPS[q.id].art)),contact);
  }
  console.log('OK artillery level',level,'visible',contact);
}
