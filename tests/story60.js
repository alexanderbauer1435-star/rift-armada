'use strict';
/* Grenzfälle der Handlung, der Einsätze und des Tutorials auf dem echten Simulationspfad. */
const assert = require('node:assert/strict');
const X = require('./harness').loadSim(['save.js']), C = X.ctx;
const game = (id, lvl, fac) => X.createGame(X.misOpts(id, lvl, {}, fac || X.MISSIONS[id].f || 'alliance'));
const reload = g => C.loadGame(JSON.parse(JSON.stringify(C.saveGame(g))));
const goal = (g, id) => C.misGoal(g, id);
const step = g => C.misStep(g);
const kill = (g, id) => C.kill(g, g.byId.get(id), null, 0);
const own = g => g.ships.filter(u => !u.dead && !u.derelict && u.owner === 0);
const tag = (g, k, i = 0) => g.byId.get(g.mis.tag[k][i]);
const choose = (g, id, v) => { assert.equal(X.misChoose(g, 0, id, v), null); step(g); };
for (const lvl of [1,2,3]) {
  for (const evac of ['wait','leave','two']) {
    let g = game('p1',lvl);
    g.mis.f.phase = 4; g.mis.S.rally = { x: 380, y: 380 };
    C.misSet(g,'gate',2); C.misSet(g,'mars',2); C.misSet(g,'flee',1);
    own(g).forEach((u,i) => { u.x = i < 3 ? 380 : 900; u.y = 380; if (evac === 'two' && i >= 2) X.removeShip(g,u); });
    step(g);
    if (evac !== 'two') {
      assert.equal(goal(g,'keep').v,3); assert(!g.over); g=reload(g);
      choose(g,'evac',evac);
      if (evac==='wait') { assert(!g.over); own(g)[3].x = 380; step(g); }
    }
    assert.equal(g.mis.res,1); assert.equal(goal(g,'keep').st,evac==='wait'?2:3);
  }
  let g = game('a1m1',lvl);
  for (const b of g.bldgs.filter(b => b.owner === 1)) kill(g,b.id);
  step(g); assert(!g.over); assert.equal(goal(g,'build').v,0); assert.equal(goal(g,'vex').st,2);
  g = reload(g); X.misWin(g); assert(!g.over);
  let fail = reload(g); kill(fail,fail.mis.tag.col[0]); kill(fail,fail.mis.tag.col[1]); step(fail); assert.equal(fail.mis.res,2);
  C.misBldg(g,0,'yard',600,1700); step(g); assert(!g.over);
  C.misBldg(g,0,'reactor',500,900); step(g); assert.equal(g.mis.res,1);
  for (const outcome of ['gate','convoy','both']) {
    g = game('a1m2',lvl); g.mis.f.wave=2; g.mis.t.next=0; step(g);
    choose(g,'save',outcome==='convoy'?'convoy':'gate'); g = reload(g);
    if (outcome !== 'gate') { for (const u of C.misLive(g,g.mis.tag.convoy)) u.x=3250; step(g); }
    g=reload(g); g.time+=13; step(g);
    g.mis.f.wave=6; for (const u of C.misLive(g,g.mis.tag.brood)) X.removeShip(g,u); step(g);
    assert.equal(g.mis.ch.save,outcome); assert.equal(g.mis.res,1);
    assert.equal(goal(g,'escort').st,outcome==='gate'?3:2); assert.equal(goal(g,'guard').st,outcome==='convoy'?3:2);
  }
  g = game('a1m3',lvl); g.mis.tag.nest.forEach(id=>kill(g,id)); step(g);
  assert(!g.mis.f.intel); assert.equal(goal(g,'scout').st,3); g = reload(g);
  for (let k=1;k<=3;k++) g.mis.tag['w'+k]=[];
  step(g); assert.equal(g.mis.res,1);
  g = game('a1m3',lvl);
  Object.assign(tag(g,'wren'),g.map.starts[1]); tag(g,'wren').abT.cloak=5; step(g); assert(g.mis.f.intel);
  g = game('a2m1',lvl); C.misBldg(g,0,'base',1605,2130); step(g); assert.equal(goal(g,'outpost').st,1);
  g=reload(g); const at=g.mis.marks.find(m=>m.key==='kas'); C.misBldg(g,0,'base',at.x+at.r,at.y); step(g); assert.equal(goal(g,'outpost').st,2);
  for (const t of [899.9,900,900.1]) { g=game('a2m2',lvl); g.time=t; g.fort.done=true; step(g); assert.equal(goal(g,'fast').st,t<900?2:3); }
  g=game('a3m2',lvl);
  for (const f of [.26,.25,.249]) { const u=tag(g,'voss'); u.hull=f*u.hullMax; step(g); assert.equal(!!g.mis.ask,f<.25); g=reload(g); }
  choose(g,'voss','spare'); assert.equal(g.mis.ch.voss,'spare'); assert(X.misChoose(g,0,'voss','kill'));
  g=game('a4m2',lvl); kill(g,g.mis.tag.k7[0]); step(g); g=reload(g);
  assert(!g.mis.ask); assert.equal(g.mis.ch.node,'lost'); assert(X.misChoose(g,0,'node','live')); assert.equal(goal(g,'gate').st,1);
  const base=g.byId.get(g.mis.f.coreId); base.shield=0; X.damage(g,base,40,'kin',null,1,base.x-30,base.y); base.hull=base.hullMax;
  step(g); assert.equal(goal(g,'core').st,3);
  g=game('a4m2',lvl); const k=tag(g,'k7'); Object.assign(tag(g,'own'),{x:k.x,y:k.y}); step(g);
  choose(g,'node','live'); assert.equal(g.mis.ch.node,'live'); assert.equal(goal(g,'gate').st,1);
  g.gates[0].owner=0; g.gates[0].state='active'; step(g); assert.equal(g.mis.t.wave-g.time,30);
  kill(g,g.mis.f.coreId); C.misBldg(g,0,'base',500,1200); step(g); assert.equal(goal(g,'core').st,3);
  for (const ending of ['open','seal']) {
    g=game('a5m1',lvl,'nexus'); const b=tag(g,'nest'); g.mis.tag.nest.slice(1).forEach(id=>kill(g,id));
    b.hull=.1*b.hullMax; const ship=X.addShip(g,'conduit',0,b.x-120,b.y,0);
    C.rebuildGrid(g); C.updateVision(g);
    assert.equal(X.cmdAbility(g,0,[ship.id],'bind',b.id),null);
    g=reload(g); step(g); assert.equal(goal(g,'nests').v,7);
    g.time+=6; step(g);
    const mat=tag(g,'mat'), binder=own(g).find(u=>u.type==='binder');
    mat.hull=.1*mat.hullMax; binder.x=mat.x-100; binder.y=mat.y;
    C.rebuildGrid(g); C.updateVision(g);
    if (ending==='open') { C.rebuildGrid(g); C.updateVision(g); C.abilityAuto(g,binder); }
    else assert.equal(X.cmdAbility(g,0,[binder.id],'bind',mat.id),null);
    assert.equal(mat.owner,0); const hp=mat.hull;
    step(g); assert.equal(mat.hull,hp); assert.equal(g.mis.ask.id,'end'); assert(g.mis.f.matBound);
    g=reload(g); choose(g,'end',ending); assert.equal(g.mis.res,1); assert.equal(g.mis.ch.end,ending); assert(X.misChoose(g,0,'end','open'));
  }
  g=game('bx2',lvl); const coc=g.byId.get(g.mis.f.coc); coc.hull=coc.hullMax/2; g.time=g.mis.f.T; step(g); assert.equal(goal(g,'hull').st,3);
  console.log('OK campaign 60, save + reload, level',lvl);
}
for (const time of [359.9,360]) {
  const g=game('e1',2); for (const u of C.misLive(g,g.mis.tag.convoy)) u.x=4250;
  g.time=time; step(g); assert.equal(goal(g,'fast').st,time<360?2:3);
}
let g=game('e2',2); const b=g.byId.get(g.mis.f.relay); b.hull=b.hullMax/2; g.time=300; step(g); assert.equal(goal(g,'hull').st,3);
g=game('e4',2); kill(g,g.mis.f.r1); kill(g,g.mis.f.r2);
for (const u of own(g)) { u.x=640; u.y=2000; }
step(g); assert(!g.over); assert.equal(goal(g,'home').v,0);
for (const u of own(g)) u.x=620;
step(g); assert.equal(g.mis.res,1);
g=game('e6',2); kill(g,g.mis.f.depot); step(g); assert(!g.over); assert.equal(X.sortieStars(g),0); assert.equal(goal(g,'tur').v,0);
g=reload(g); g.mis.tag.tur.forEach(id=>kill(g,id)); step(g); assert.equal(g.mis.res,1); assert.equal(goal(g,'tur').v,6);
console.log('OK sortie objectives, boundary values');
g=game('tut',2); g.mis.f.k=1; g.mis.t.next=1; g.time=2; step(g);
let ids=C.misLive(g,g.mis.tag.lan).map(u=>u.id);
for (const id of ids) {
  X.execCmd(g,{t:'move',p:0,u:[id],x:1350,y:1350});
  Object.assign(g.byId.get(id),{x:1350,y:1350});
}
step(g); assert.equal(goal(g,'group').st,1);
X.execCmd(g,{t:'move',p:0,u:ids,x:1350,y:1350}); g=reload(g); step(g); assert.equal(goal(g,'group').st,2);
g.time+=4; step(g); g.time+=20; step(g); assert.equal(goal(g,'selhow').st,1);
X.execCmd(g,{t:'tutAction',p:0,id:'selhow',skip:true}); step(g); assert.equal(goal(g,'selhow').st,2);
g.time+=4; step(g); for (const u of C.misLive(g,g.mis.tag.t2)) X.removeShip(g,u); step(g); assert.equal(goal(g,'amove').st,1);
X.execCmd(g,{t:'move',p:0,u:ids,x:2100,y:1150,am:1}); step(g); assert.equal(goal(g,'amove').st,2);
g.mis.f.k=7; g.time+=4; step(g); X.addShip(g,'wren',0,300,500,0); step(g); assert.equal(goal(g,'train').st,1);
g.mis.f.k=8; g.mis.t.next=g.time; step(g); g.byId.get(ids[0]).abcd.overload=8; step(g); assert.equal(goal(g,'ability').st,1);
console.log('OK training ignores single-unit orders, passive completion, wrong ship and active cooldown');
