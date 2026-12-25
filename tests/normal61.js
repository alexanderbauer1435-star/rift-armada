'use strict';
// A single campaign profile. No unlocking, funds or damage overrides.
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const files=['core.js', 'data.js', 'i18n.js', 'i18n_en.js', 'i18n_more.js', 'map.js', 'terrain.js', 'mapview.js', 'sim.js', 'combat.js', 'ai.js', 'waves.js', 'mission.js', 'missions.js', 'chron.js', 'sorties.js', 'conquest.js'];
const source=[...files,'campaign.js'].map(file=>fs.readFileSync(path.join(__dirname,'../src',file),'utf8')).join('\n');
const profile=new Map(),storage={getItem:k=>profile.get(k),setItem:(k,v)=>profile.set(k,v)};
const X=Function('localStorage',source+'\nreturn {CAMP,CAMP_ORDER,MISSIONS,misOpts,createGame,aiInit,stepGame,misChoose,hyp,execCmd,canSee,campWakeOrders,campRecord,campUnlocked,campLoad}')(storage);
function autopilot(g) {
  if (g.tick % 90) return;
  const h = g.human, t = g.tm[h], M = g.mis;
  if (M.S && M.S.rally && M.f.phase === 4) { for (const u of g.ships) if (!u.dead && u.owner === h) { u.o = { t: 'move', x: M.S.rally.x, y: M.S.rally.y }; u.path = null; } return; }
  for (const u of g.ships) {
    if (u.dead || u.owner !== h || !u.def.wpn.length || u.convoy || (u.o.t !== 'idle' && u.o.t !== 'hold')) continue;
    let best = null, bd = 1e9;
    for (const e of g.ships) if (!e.dead && !e.derelict && g.tm[e.owner] !== t && !g.players[e.owner].neutral && e.def.role !== 'fighter') { const d = X.hyp(e.x - u.x, e.y - u.y); if (d < bd) { bd = d; best = e; } }
    for (const b of g.bldgs) if (!b.dead && g.tm[b.owner] !== t && !g.players[b.owner].neutral) { const d = X.hyp(b.x - u.x, b.y - u.y) + 300; if (d < bd) { bd = d; best = b; } }
    if (best) { u.hold = false; u.o = { t: 'amove', x: best.x, y: best.y }; u.path = null; }
  }
}

for(const id of X.CAMP_ORDER){
 X.campLoad();assert(X.campUnlocked(id),id);
 const def=X.MISSIONS[id],level=2;
 const g=X.createGame(X.misOpts(id,level,{...X.CAMP.ch},def.f||'alliance'));
 const h=g.players[g.human],m=g.mis;
 if(id!=='a3m1')h.ai=X.aiInit(3);
 while(!g.over&&g.time<1500){
  X.stepGame(g);g.ev.length=0;
  if(m.ask)X.misChoose(g,g.human,m.ask.id,m.ask.o[0][0]);
  if(g.tick%30)continue;
  if(id==='a3m1'&&!h.ai){
   if(m.goals.find(o=>o.id==='wake').v>=5)h.ai=X.aiInit(3);
   else {
    for(const c of X.campWakeOrders(g))X.execCmd(g,{p:g.human,...c});
    continue;
   }
  }
  if(def.auto)def.auto(g,m);if(h.nob)autopilot(g);
  // Concentrate the surviving escorts on the last base after the initial push.
  if (id==='b1' && g.time>1000 && g.tick%90===0) {
    const free=g.ships.filter(s=>s.owner===0 && !s.dead && !s.derelict && s.def.role==='war' && s.def.wpn.length).map(s=>s.id);
    const target=g.bldgs.find(b=>b.owner===2 && b.role==='base' && !b.dead && X.canSee(g,0,b));
    if(free.length>0){
      if(target) X.execCmd(g,{p:0,t:'attack',u:free,e:target.id});
      else X.execCmd(g,{p:0,t:'move',am:1,x:3500,y:600,u:free});
    }
  }
  // Only order direct attacks once the base becomes visible.
  if (id==='bx2' && m.f.mat && g.tick%90===0) {
    const target=g.bldgs.find(b=>b.owner===1 && b.role==='base' && !b.dead && X.canSee(g,0,b));
    const fleet=g.ships.filter(s=>s.owner===0 && !s.dead && !s.derelict && s.def.role==='war' && s.def.wpn.length);
    if(target) {
      const ids=fleet.filter(s=>s.o.t!=='attack'||s.o.tid!==target.id).map(s=>s.id);
      if(ids.length) X.execCmd(g,{p:0,t:'attack',u:ids,e:target.id});
    } else {
      const us=fleet.filter(s=>s.o.t!=='amove'&&s.o.t!=='attack'&&s.o.t!=='move');
      if(us.length) X.execCmd(g,{p:0,t:'move',am:1,form:'roles',x:3350,y:650,u:us.map(s=>s.id)});
    }
  }
  // Build and maintain a screen around the cocoon before hatching.
  if(id==='bx2' && g.time<420) {
    const guardians=g.bldgs.filter(v=>!v.dead && v.owner===0 && v.role==='turret'&&X.hyp(v.x-950,v.y-1950)<550);
    if(guardians.length<4){
      const worker=g.ships.find(s=>!s.dead && s.owner===g.human && s.def.build && s.o.t!=='build');
      if(worker)for(const [x,y] of [[980,1750],[1110,1740],[1270,1840],[820,1750],[1200,1680],[1150,2100],[1410,1960]]){
       if(!X.execCmd(g,{p:0,t:'build',u:[worker.id],role:'turret',x,y}))break;
      }
    }
    for(const tower of guardians)if(tower.done && tower.lv<3&&h.ice>850) X.execCmd(g,{p:0,t:'upgrade',b:tower.id});
    if(g.tick%90===0) {
      const units=g.ships.filter(s=>s.owner===0 && !s.dead && !s.derelict && s.def.role==='war' && s.o.t!=='attack' && X.hyp(s.x-1000,s.y-1860)>270);
      if(units.length)X.execCmd(g,{t:'move',am:1,p:0,form:'roles',x:1000,y:1860,u:units.map(s=>s.id)});
    }
  }
  if(id==='a1m2' && g.tick%90===0){
    // Guard the sentries on the near side of the gate. Recall units drawn away.
    const gate=g.gates[0],x=gate.x-405,y=gate.y;
    const units=g.ships.filter(s=>s.owner===g.human && !s.dead && !s.derelict && !s.convoy && s.def.role==='war' && s.o.t!=='attack' && (X.hyp(s.x-x,s.y-y)>460 || (s.o.t==='idle'&&X.hyp(s.x-x,s.y-y)>200)));
    if(units.length)X.execCmd(g,{p:g.human,t:'move',am:1,form:'roles',x,y,u:units.map(s=>s.id)});
  }
 }
 console.log(id,level,Math.round(g.time),m.res,m.why||'',JSON.stringify(m.ch));
 assert.equal(m.res,1,id);X.campRecord(m);assert(profile.size>0);
}
console.log('OK campaign',Object.keys(X.CAMP.done).length, X.CAMP.ch);
