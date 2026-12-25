'use strict';
/* node tests/economy60.js · isolierte Regressionstests für Produktion, Netz und Wiederaufbau */
const assert = require('node:assert/strict');
const X = require('./harness').loadSim(['save.js']), C = X.ctx;
const sides = ['alliance','mars','legion','nexus','brood'];
function start(f, other='mars', ai=0, ally=false) {
  const players = [{ faction:f, ai, team:0 },{ faction:other, ai:0, team:1 }];
  if (ally) players.push({faction:'alliance',team:0,ai:0});
  const g = X.createGame({map:'expanse',seed:22,players});
  g.players[0].ice = g.players[0].ore = 8000;
  return g;
}
function step(g, n=1) { for (let i=0;i<n&&!g.over;i++) { g.ev.length=0; X.stepGame(g); } }
function reload(g) { const g2=C.loadGame(JSON.parse(JSON.stringify(C.saveGame(g)))); assert(g2); return g2; }
function building(g,role,d=180) { const p=g.players[0]; return X.addBldg(g,role,0,p.start.x,p.start.y+d,true); }
function strip(g) {
  for (const b of g.bldgs) if (b.owner===0) C.removeBldg(g,b);
  for (const u of g.ships) if (u.owner===0&&!u.def.build) X.removeShip(g,u);
  return g.ships.find(u=>u.owner===0&&!u.dead&&u.def.build);
}
for (const f of sides) {
  let g=start(f),p=g.players[0],lab=building(g,'lab'),t=X.TECH[f][0];
  assert.equal(C.cmdResearch(g,0,t.id),null);
  step(g,150);
  const old=p.research.prog;
  assert(Math.abs(old-.125)<1e-8);
  C.removeBldg(g,lab);step(g,4);
  assert.equal(p.research.lab,0); assert.equal(p.research.prog,old);
  g=reload(g);p=g.players[0];
  lab=building(g,'lab');const spare=building(g,'lab',-180);
  step(g);
  assert.equal(p.research.lab,lab.id);
  assert(Math.abs(p.research.prog-old-X.STEP/t.time)<1e-8);
  X.captureEntity(g,lab,0,1);step(g);
  assert.equal(p.research.lab,spare.id);
  p.research.prog=.9998;step(g);
  assert(p.tech[t.id]);assert.equal(p.research,null);
  assert.equal(g.ev.filter(e=>e.t==='research'&&e.id===t.id).length,1);
  console.log('OK',f,'Laborverlust, Laden, Ersatz, Übernahme, einmaliger Abschluss');
}
{
  const g=start('mars'),p=g.players[0];
  const weak=building(g,'lab'), lab=building(g,'lab',-180);lab.lv=2;
  const tech=X.TECH.mars.find(t=>t.lv===2),money=p.ice;
  assert.equal(C.cmdResearch(g,0,tech.id),null);step(g,20);
  lab.off=true;step(g);assert.equal(p.research.lab,0);
  const v=p.research.prog;step(g,20);assert.equal(p.research.prog,v);
  weak.lv=2;step(g);assert.equal(p.research.lab,weak.id);
  const refund=Math.floor(tech.cost.ice*(1-p.research.prog*.5));
  assert.equal(C.cmdCancelResearch(g,0),null);
  assert.equal(p.ice,money-tech.cost.ice+refund);
  assert(C.cmdCancelResearch(g,0));
  console.log('OK Laborstufe, Netzverlust und anteilige Erstattung');
}
{
  let g=start('brood'),p=g.players[0],ids=[];const yard=building(g,'yard');
  for(let i=0;i<25;i++) ids.push(X.addShip(g,'larva',0,p.start.x+40*(i%5),p.start.y+40*Math.floor(i/5)+200,0).id);
  C.recalcCp(g,0);assert.equal(p.cpUse,29);assert.equal(p.cpMax,30);
  const n=()=>ids.filter(id=>g.byId.get(id)?.cocoon&&!g.byId.get(id).dead).length;
  const money=p.ice;
  assert.equal(X.cmdAbility(g,0,ids,'mutSpit'),null);assert.equal(n(),1);assert.equal(p.queued,1);
  assert(C.cmdTrain(g,0,yard.id,'larva'));assert(X.cmdAbility(g,0,ids,'mutSpit'));
  assert.equal(X.execCmd(g,{p:0,t:'cancelMutation',u:ids}),null);
  assert.equal(p.ice,money);assert.equal(n(),0);assert.equal(p.queued,0);
  assert.equal(C.cmdTrain(g,0,yard.id,'larva'),null);assert(X.cmdAbility(g,0,ids,'mutSpit'));
  C.cmdCancel(g,0,yard.id,0);X.cmdAbility(g,0,ids,'mutSpit');
  step(g,45);g=reload(g);p=g.players[0];assert.equal(n(),1);assert.equal(p.queued,1);
  X.removeShip(g,g.byId.get(ids[0]));assert.equal(p.queued,0);assert.equal(p.cpUse,28);
  assert.equal(X.cmdAbility(g,0,ids.slice(1),'mutSpit'),null);assert.equal(n(),2);
  step(g,270);assert.equal(n(),0);assert.equal(p.cpUse,30);assert.equal(p.queued,0);
  console.log('OK 25 Larven bei 29/30, Auftrag, Abbruch, Werft, Laden, Verlust und Schlupf');
}
{
  const g=start('brood'),p=g.players[0],gun=building(g,'super');gun.charge=1;
  const cp=p.cpUse;
  assert.equal(X.cmdSuper(g,0,2200,2200),null);C.recalcCp(g,0);
  assert.equal(p.cpUse,cp);assert.equal(p.shipCount,cp);
  const called=g.ships.filter(u=>u.nocp);assert.equal(called.length,8);
  const cp1=g.players[1].cpUse;
  X.captureEntity(g,called[0],0,1);assert.equal(p.cpUse,cp);assert.equal(g.players[1].cpUse,cp1);
  g.time+=61;C.updateDots(g,.15);assert(called.every(u=>u.dead));assert.equal(p.cpUse,cp);assert.equal(p.shipCount,cp);
  console.log('OK Brutsturm bei Aktivierung, Übernahme und Ablauf ohne Kommandopunkte');
}
const effects={alliance:'exodus',mars:'strike',legion:'sunbreak',nexus:'resonance',brood:'broodstorm'};
let count=0;
for(const f of sides) for(const original of sides) for(const level of [1,2,3]) {
  let g=start(f,original),p=g.players[0];const x=p.start.x,y=p.start.y+160;
  for(const u of g.ships.slice()) X.removeShip(g,u);
  const fixed=building(g,'super',-130);fixed.charge=1;
  const id=X.addBldg(g,'super',1,x,y,true).id;
  let b=g.byId.get(id);b.lv=level;b.charge=.65;
  X.captureEntity(g,b,1,0);assert.equal(b.charge,.65);
  if(level===2){g=reload(g);b=g.byId.get(id)}
  const tx=x+(x>g.map.w/2?-1000:1000),ty=y;
  const u=X.addShip(g,'wren',0,x+60,y,0),t=X.addShip(g,'needle',1,tx+70,ty,0);
  C.rebuildGrid(g);C.updateVision(g);g.ev.length=0;
  assert.equal(b.def.f,original);assert.equal(b.lv,level);
  assert(X.cmdSuper(g,0,tx,ty,id));b.charge=1;
  assert(X.cmdSuper(g,1,tx,ty,id));assert(X.cmdSuper(g,0,NaN,ty,id));assert(X.cmdSuper(g,0,tx,ty,0));
  assert.equal(b.charge,1);
  const reason=X.execCmd(g,{p:0,t:'super',b:id,x:tx,y:ty});
  assert.equal(reason,null,[f,original,level,reason].join(' '));
  assert.equal(g.byId.get(fixed.id).charge,1);assert.equal(b.charge,0);
  const event=g.ev.find(v=>v.t==='superfire');
  assert.equal(event.id,b.id);assert.equal(event.kind,effects[original]);
  const lv=X.BLDG[original].super.lv[level-1];
  if(original==='alliance')assert(Math.hypot(u.x-tx,u.y-ty)<60);
  if(original==='nexus')assert.equal(t.owner,0);
  if(original==='brood')assert.equal(g.ships.filter(z=>z.nocp).length,lv.packs);
  if(original==='legion'||original==='mars'){
    const a=original==='mars'?g.strikes[0]:g.flares[0];
    assert.equal(a.dmg,lv.dmg);assert.equal(a.r,lv.sr);assert(Number.isFinite(a.t));
    for(let i=0;i<320;i++) {if(g.strikes.length) C.updateStrikes(g,X.STEP);if(g.flares.length) C.updateFlares(g,X.STEP);}
    assert.equal(g.strikes.length+g.flares.length,0);assert(Number.isFinite(t.hull)&&t.hull<t.hullMax);
  }
  count++;
}
console.log('OK',count,'Kombinationen aus Besitzer, Anlagenherkunft und Stufe mit zweiter Anlage, Ladeprüfung und ungültigen Zielen');
{
  let g=start('nexus'),p=g.players[0],yard=building(g,'yard'),gun=building(g,'super',-160);
  const node=C.hasBldg(g,0,'base',true);
  assert.equal(C.cmdTrain(g,0,yard.id,'shard'),null);step(g,45);
  const progress=yard.qp;
  C.removeBldg(g,node);assert(yard.off&&gun.off);
  gun.charge=1;assert.equal(X.cmdSuper(g,0,1800,1500,gun.id),'Kein Netz');assert.equal(gun.charge,1);
  assert.equal(C.cmdTrain(g,0,yard.id,'shard'),'Kein Netz');
  assert.equal(C.cmdTrain(g,0,yard.id,'seed'),null);
  step(g,45);assert.equal(yard.q[0].id,'seed');assert(yard.qp>0);
  g=reload(g);yard=g.byId.get(yard.id);gun=g.byId.get(gun.id);
  step(g,1200);assert.equal(yard.q.length,1);assert.equal(yard.q[0].id,'shard');assert.equal(yard.qp,progress);
  building(g,'base',0);C.updateNet(g,g.players[0]);step(g,2);
  assert(!gun.off&&!yard.off);assert(yard.qp>progress);
  console.log('OK Nexus-Notbetrieb, Seed, Speichern, Wiederanschluss und Erhalt der bezahlten Schlange');
}
for (const f of sides) {
  const g=start(f,'mars',2);strip(g);C.aiThink(g,0);
  assert(C.hasBldg(g,0,'base',false));
  console.log('OK',f,'KI setzt Basis beim ersten Planungsschritt');
}
{
  const g=start('alliance'),u=strip(g);C.makeDerelict(g,u);C.checkElim(g);assert(!g.players[0].alive);
  const g2=start('mars');strip(g2);g2.sites.length=0;g2.players[0].ice=g2.players[0].ore=0;C.checkElim(g2);assert(!g2.players[0].alive);
  const g3=start('mars','alliance',0,true);strip(g3);g3.sites.length=0;g3.players[0].ice=g3.players[0].ore=0;C.checkElim(g3);assert(g3.players[0].alive);
  const g4=start('mars');const u4=strip(g4);C.makeDerelict(g4,u4);building(g4,'yard');C.checkElim(g4);assert(g4.players[0].alive);
  console.log('OK Letztes Wrack, mittelloser Einzelspieler, Verbündeter und verbliebene Werft');
}
