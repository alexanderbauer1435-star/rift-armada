'use strict';
/* Verlust der Ausbildungsschiffe, Fehlschuss und voreiliges Missionsende. */
const assert = require('node:assert/strict');
const X = require('./harness').loadSim(), C = X.ctx;
const game = (id,lvl) => X.createGame(X.misOpts(id,lvl,{}));
const own = (g,t) => C.chOwn(g,t)[0];
const step = g => C.misStep(g);
function at(g,id) {
  const M=g.mis;
  M.f.k=M.goals.findIndex(q=>q.id===id)-1;
  g.time=M.t.next=10;
  step(g); assert(C.misOn(g,id));
}
for(const lvl of [1,2,3]) {
  const g=game('cM',lvl);
  X.removeShip(g,own(g,'hammer'));
  at(g,'broad');
  assert(!own(g,'hammer'));
  assert.equal(X.execCmd(g,{p:0,t:'ab',id:'broadside',u:[own(g,'olympus').id]}),null);
  step(g); assert(C.misDone(g,'broad'));
  X.removeShip(g,own(g,'olympus'));
  g.time=g.mis.t.next;
  step(g);
  assert(C.misOn(g,'salvo') && own(g,'olympus'));
  X.removeShip(g,own(g,'olympus'));
  step(g); assert.equal(g.mis.res,2);
  const h=game('cN',lvl);
  at(h,'res');
  const fire = (x,y)=>assert.equal(X.execCmd(h,{p:0,t:'super',x,y}),null);
  assert.equal(X.execCmd(h,{p:0,t:'super',x:200,y:100}),'Kein Ziel in Reichweite');
  assert.equal(h.bldgs.find(b=>b.role==='super').charge,1); step(h);
  assert(C.misOn(h,'res') && !h.mis.f.resHit);
  assert.equal(h.bldgs.find(b=>b.role==='super').charge,1);
  fire(2500,1100); step(h); assert(C.misDone(h,'res'));
  assert(C.misLive(h,h.mis.tag.x1).some(u=>u.owner===0));
  const m=game('a2m1',lvl);
  C.misBldg(m,0,'base',1920,2130,1);
  for(const b of m.bldgs) if(b.owner===1 && b.role==='base') b.dead=true;
  step(m);
  assert(!m.over && C.misOn(m,'base') && C.misDone(m,'outpost') && C.misDone(m,'dal'));
  const yard=C.misBldg(m,0,'yard',800,1600,1);
  step(m); assert(!m.over);
  C.misSetLv(m,yard,2); step(m); assert.equal(m.mis.res,1);
  console.log('OK Mars, Nexus, Ankunft · Stufe '+lvl);
}
