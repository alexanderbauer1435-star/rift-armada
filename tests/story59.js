'use strict';
// A single campaign profile. No unlocking, funds or damage overrides.
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const files=['core.js', 'data.js', 'i18n.js', 'i18n_en.js', 'i18n_more.js', 'map.js', 'terrain.js', 'mapview.js', 'sim.js', 'combat.js', 'ai.js', 'waves.js', 'mission.js', 'missions.js', 'chron.js', 'sorties.js', 'conquest.js'];
const source=[...files,'campaign.js'].map(file=>fs.readFileSync(path.join(__dirname,'../src',file),'utf8')).join('\n');
const profile=new Map(),storage={getItem:k=>profile.get(k),setItem:(k,v)=>profile.set(k,v)};
const X=Function('localStorage',source+'\nreturn {CAMP,CAMP_ORDER,MISSIONS,misOpts,createGame,aiInit,stepGame,misChoose,hyp,campRecord,campUnlocked,campLoad}')(storage);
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
 const def=X.MISSIONS[id],level=id==='a2m1'?1:2;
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
    const tg=m.tag.dorm.map(i=>g.byId.get(i)).filter(u=>u&&!u.dead&&u.derelict&&!(m.f.awakened||[]).includes(u.id));let j=0;
    for(const u of g.ships.filter(u=>u.owner===g.human&&!u.dead&&!u.derelict&&u.type==='restorer')){
     tg.sort((a,b)=>Math.hypot(u.x-a.x,u.y-a.y)-Math.hypot(u.x-b.x,u.y-b.y));
     const t=tg.shift();if(t){u.o={t:'move',x:t.x+(j++%2?-20:20),y:t.y};u.path=null}
    }
    continue;
   }
  }
  if(def.auto)def.auto(g,m);if(h.nob)autopilot(g);
 }
 console.log(id,level,Math.round(g.time),m.res,m.why||'',JSON.stringify(m.ch));
 assert.equal(m.res,1,id);X.campRecord(m);assert(profile.size>0);
}
console.log('OK campaign',Object.keys(X.CAMP.done).length, X.CAMP.ch);
