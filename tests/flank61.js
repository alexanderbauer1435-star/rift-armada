'use strict';
const X=require('./harness').loadSim(['save.js']),C=X.ctx,A=require('node:assert/strict');
for (const lv of [1,2,3]) for (const before of [false,true]) {
  let g=X.createGame(X.misOpts('bx2',lv,{},'brood'));
  const step=()=>X.MISSIONS.bx2.step(g,g.mis);
  const post=()=>{ for(const id of g.mis.tag.post) C.kill(g,g.byId.get(id),null,0); step() };
  const hatch=()=>{g.time=g.mis.f.T;step()};
  const flanks=()=>g.ships.filter(s=>s.owner===0&&s.x>3600&&s.y<450);
  before?post():hatch();
  A.equal(flanks().length,0);
  before?hatch():post();
  A.equal(flanks().length,6);
  A.equal(flanks().filter(s=>s.type==='boomer').length,4);
  A.equal(flanks().filter(s=>s.type==='leviathan').length,2);
  step(); A.equal(flanks().length,6);
  g=C.loadGame(JSON.parse(JSON.stringify(C.saveGame(g))));
  A.ok(g); step(); A.equal(flanks().length,6);
  A.equal(g.mis.f.flank61,1);
  console.log('OK',lv,before?'post then hatch':'hatch then post','once + reload');
}
for (const lv of [1,2,3]) {
  const g=X.createGame(X.misOpts('bx2',lv,{},'brood')),M=g.mis;
  for(const id of M.tag.post) C.kill(g,g.byId.get(id),null,0);
  C.kill(g,g.byId.get(M.f.coc),null,1);
  g.time=M.f.T; X.MISSIONS.bx2.step(g,M);
  A.ok(g.over);A.ok(!M.f.flank61);A.ok(!M.f.mat);A.notEqual(M.res,1);
  console.log('OK',lv,'broken cocoon means defeat, no flank');
}
