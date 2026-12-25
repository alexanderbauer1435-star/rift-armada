'use strict';
/* node tests/aiMedics60.js · Eskorte, Flankenwechsel und Rückzugspriorität */
const assert=require('node:assert/strict');
const X=require('./harness').loadSim(['save.js']),C=X.ctx;
for(const [f,healer,front] of [
  ['alliance','mender','bulwark'],['mars','anvil','spear'],['legion','hospitaller','bastion'],
  ['nexus','lumen','prism'],['brood','nurse','ravager']]){
  const g=X.createGame({map:'test',seed:7,players:[{faction:f,ai:2,team:0},{faction:'mars',ai:0,team:1}]});
  for(const u of g.ships.slice()) X.removeShip(g,u);
  const a=g.players[0].ai, anchor={x:850,y:1600};
  const add=(id,x,y,side=0)=>X.addShip(g,id,side,x,y,0);
  const one=add(front,1700,1600),two=add(front,1750,1600),away=add(front,820,1710);
  const first=add(healer,1700,1760),second=add(healer,1750,1760),ret=add(healer,1780,1760);
  const enemy=add('hammer',1700,1350,1);
  ret.retreat=1;ret.o={t:'move',ret:1,x:800,y:1790};
  a.atk={ids:[one.id,two.id],cp:one.def.cp+two.def.cp,t0:0};
  const repeat=()=>C.aiSupport(g,0,[first,second,ret,one,two,away],[one,two,away],[],anchor,0);
  C.rebuildGrid(g);C.updateVision(g);repeat();
  assert.equal(first.o.t,'escort');assert.equal(second.o.t,'escort');
  assert.equal(first.o.n,2);assert.notEqual(first.o.k,second.o.k);
  assert.deepEqual(Array.from(first.o.team),[one.id,two.id]);assert.equal(ret.o.ret,1);
  assert.equal(ret.o.t,'move');
  C.medicStep(g,first,first.o,X.STEP);
  assert.equal(first.o.eid,enemy.id);
  assert(first.o.y>one.y+80,'Schutzposition auf der dem Feind abgewandten Seite');
  const order=first.o;const path=first.path={x:1800};
  g.time=5;repeat();assert.equal(first.o,order);assert.equal(first.path,path);first.path=null;
  const g2=C.loadGame(JSON.parse(JSON.stringify(C.saveGame(g))));
  assert.deepEqual(Array.from(g2.byId.get(first.id).o.team),[one.id,two.id]);
  enemy.y=1850;C.rebuildGrid(g);C.updateVision(g);
  for(let i=0;i<60;i++){g.tick++;C.medicStep(g,first,first.o,X.STEP)}
  assert(first.o.y<one.y-75,'Flankenwechsel');
  one.retreat=1;g.time=10;repeat();assert.equal(first.o.tid,two.id);
  assert.deepEqual(Array.from(first.o.team),[two.id]);
  X.removeShip(g,two);g.time=15;repeat();assert.equal(first.o.tid,away.id);
  away.retreat=1;g.time=20;repeat();assert.equal(first.o.t,'move');assert.equal(ret.o.ret,1);
  console.log('OK',f,healer,'Deckung, Formation, Kurswechsel, Laden, Rückzug und Ersatz');
}
