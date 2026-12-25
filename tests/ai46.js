'use strict';
const assert = require('node:assert/strict');
const X = require('./harness').loadSim(['save.js']), C = X.ctx;
function duel(level) {
  return X.createGame({seed:42, map:'haven', players:['alliance','mars'].map(faction=>({faction, ai:level}))});
}
// Gleiche Sichtkontakte für alle Slots. Tatsächlicher Simulationsschritt mit normalen Denkpausen.
for (const level of [1,2,3]) {
  const g = X.createGame({seed:42,map:'expanse',players:['alliance','mars','nexus','brood'].map(faction=>({faction,ai:level}))});
  const counts = [0,0,0,0], checks=[0,0,0,0];
  for (let i=0;i<4;i++) g.reveals.push({owner:i,x:g.map.w/2,y:g.map.h/2,r:30000,until:1000});
  for (let t=0;t<900;t++) {
    X.stepGame(g); g.ev.length=0;
    for (let i=0;i<4;i++) {
      const A=g.players[i].ai;
      if (A.nextScout===g.tick+30) {
        counts[i]++;
        if (C.aiDue(A,'artTest',g.tick,90)) checks[i]++;
      }
    }
  }
  for(const p of g.players.slice(0,4)) assert.ok(p.ai.seen,'sichtbare Flotte erfasst');
  assert.ok(counts[0]>5 && counts.every(n=>n===counts[0]));
  assert.ok(checks[0]>3 && checks.every(n=>n===checks[0]));
  const saved=C.loadGame(JSON.parse(JSON.stringify(C.saveGame(g))));
  assert.equal(saved.players[1].ai.nextScout,g.players[1].ai.nextScout);
  assert.equal(JSON.stringify(saved.players[1].ai.intel),JSON.stringify(g.players[1].ai.intel));
  console.log('OK level',level,'scout',counts,'due',checks);
}
const g=duel(2), p=g.players[0], b=X.addBldg(g,'refinery',1,1600,1600,true);
g.tick=18030; g.time=601;
const idx=Math.floor(b.y/64)*g.vw+Math.floor(b.x/64);
p.explored[idx]=1;
C.aiObserve(g,0);
assert.ok(!C.artKnownAi(g,0,b));
assert.equal(C.aiTarget(g,0,p.start.x,p.start.y).id,undefined);
p.vis[idx]=g.visStamp; C.aiObserve(g,0);
assert.equal(C.aiTarget(g,0,p.start.x,p.start.y).id,b.id);
assert.ok(C.artKnownAi(g,0,b));
p.vis[idx]=0; b.lv=3; b.dead=true;
C.aiObserve(g,0); assert.equal(p.ai.intel.find(o=>o.id===b.id).lv,1);
p.vis[idx]=g.visStamp; C.aiObserve(g,0); assert.ok(!p.ai.intel.some(o=>o.id===b.id));
const s=g.players[1].start;
p.explored[Math.floor(s.y/64)*g.vw+Math.floor(s.x/64)]=1;
const t=C.aiTarget(g,0,s.x,s.y), v=C.aiTarget(g,0,t.x,t.y);
assert.notEqual(t.x+','+t.y,v.x+','+v.y);
console.log('OK hidden base, memory, corrected sighting, search');
