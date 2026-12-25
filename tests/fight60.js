'use strict';
/* Szenarien aus den Kampfproben 1.0.59. Ohne UI, Netzwerk oder echten Zeitgeber. */
const assert = require('node:assert/strict');
const X = require('./harness').loadSim(['save.js']), C = X.ctx;
let groups = 0;
const ok = s => { console.log('OK   ' + s); groups++; };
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
function step(g, seconds, each) {
  for (let i = 0; i < seconds * 30; i++) { X.stepGame(g); if (each) each(); g.ev.length = 0; }
}
function doc(g, name) {
  g.bldgs.find(b => b.owner === 0 && b.role === 'base').lv = 2;
  assert.equal(X.cmdDoctrine(g, 0, name), null);
}
const near = (a,b) => assert.ok(Math.abs(a-b) < 1e-6, a + ' ≠ ' + b);
const all = Object.keys(X.SHIPS);
let n = 0;
for (const id of all.filter(k => X.SHIPS[k].marines)) {
  const g = arena(X.SHIPS[id].f, 'brood'), s = add(g, id, 0, 1300), m = s.marines;
  for (const type of all.filter(k => X.SHIPS[k].f === 'brood')) {
    const target = add(g, type, 1, 1360);
    for (const t of ['ab', 'board']) assert.ok(X.execCmd(g, { t, p:0, u:[s.id], id:'board', e:target.id }), id + ' → ' + type);
    assert.equal(C.boardTransfer(g,s,target), false);
    assert.equal(s.marines,m); assert.equal(target.owner,1); assert.equal(target.boarding,0);
    X.removeShip(g, target); n++;
  }
}
assert.equal(n,126);
ok('126 Brood-Paarungen, zwei Kommandowege und Kontaktprüfung');
{
  const g=arena('mars','alliance'), s=add(g,'boarder',0,1300), t=add(g,'wren',1,1560);
  g.reveals.length=0; C.updateVision(g);
  assert.equal(X.cmdAbility(g,0,[s.id],'board',t.id), null);
  assert.equal(X.cmdAbility(g,1,[t.id],'cloak'), null);
  t.y+=150; C.rebuildGrid(g); C.updateVision(g); C.updateShip(g,s,1/30);
  assert.equal(s.o.t,'move'); assert.equal(s.o.y,1600);
  assert.ok(X.execCmd(g,{t:'board',p:0,u:[s.id],e:t.id}));
  assert.equal(s.marines,s.def.marines);
}
{
  const g=arena('mars','mars'), s=add(g,'needle',0,1300), t=add(g,'hammer',1,1420);
  C.fireWeapon(g,s,0,s.def.wpn[0],t); assert.equal(g.proj.length,1);
  X.captureEntity(g,t,1,0); const hp=t.hull;
  for(let i=0;i<30;i++) C.updateProj(g,1/30);
  assert.equal(g.proj.length,0); assert.equal(t.hull,hp);
  assert.ok(g.ev.some(e=>e.kind==='torpdie'));
}
ok('Tarnung stoppt Nachführung, Seitenwechsel neutralisiert den Torpedo');
for(const [id,d,guard] of [['bulwark',140,false],['archipelago',200,false],['bastion',160,false],['bulwark',210,true]]){
  const g=arena(X.SHIPS[id].f);
  if(guard) doc(g,'charter');
  const source=add(g,id,0,1800-d), t=add(g,'lancer',0,1800), enemy=add(g,'needle',1,1950);
  function hit(){const old=t.shield; X.damage(g,t,100,'beam',enemy,1,enemy.x,enemy.y); return old-t.shield;}
  near(hit(),guard?35:42); assert.ok(g.ev.some(e=>e.t==='shieldLink'));
  source.x--; C.rebuildGrid(g); near(hit(),70);
  source.x++; source.shield=0; near(hit(),70);
  source.shield=source.shieldMax; source.derelict=true; near(hit(),70);
}
ok('Schildgeber, Charter, Radiusgrenze, entladene und verlassene Schiffe');
{
  const g=arena('mars','mars',2), s=add(g,'olympus',0,1300);
  for (const x of [1400,1500]) { const t=add(g,'needle',1,x); C.fireWeapon(g,t,0,t.def.wpn[0],s); }
  C.fireAll(g,s,1/30);
  const pd=g.ev.filter(e=>e.t==='pd');assert.equal(pd.length,2);
  assert.equal(pd[0].kill,true);assert.notEqual(pd[0].tx,pd[1].tx);
  assert.equal(g.ev.filter(e=>e.kind==='torpdie').length,g.proj.filter(p=>p.kind==='torp'&&p.dead).length);
}
for (const type of ['swarm','fighter','cherub','wren']){
  const g=arena('mars',X.SHIPS[type].f),s=add(g,'hedgehog',0,1300);
  add(g,type,1,1400);assert.equal(C.firePd(g,s,s.def.wpn[0],0),type!=='wren');
}
ok('Punktverteidigung priorisiert lebende Torpedos, Jäger und Schwärme');
for (const type of ['catapult','mortar','ballista','lodestar','boomer']){
  const g=arena(X.SHIPS[type].f),s=add(g,type,0,1100),r=s.def.wpn[0].range;
  const b=X.addBldg(g,'reactor',1,s.x+r*.93+20,1600,true); C.updateVision(g);
  s.jamT=100; s.jamR=.8;
  near(C.effectiveRange(g,s),r*.8);
  for (const o of [{t:'artpos',x:b.x,y:b.y},{t:'attack',tid:b.id}]){
    s.o=o; s.wcd[0]=0; C.fireAll(g,s,1/30); assert.ok(s.wcd[0]<=0,type);
  }
  s.jamT=0; C.fireAll(g,s,1/30); assert.ok(s.wcd[0]>0,type);
}
ok('Fünf Artillerietypen, Störung gegen Station und Koordinaten');
for(const behind of [false,true]){
  const g=arena('nexus','alliance'),s=add(g,'prism',0,1200),a=add(g,'lancer',1,1300),b=add(g,'lancer',1,1500);
  const wall=X.addBldg(g,'wall',1,1400,1450,true);
  Object.assign(wall,{wx1:1400,wx2:1400,wy1:1450,wy2:1750,ax:1400,ay:1750,ar:18,up:1,fhp:1000});g.wallL=[wall];
  s.tgt=behind?b.id:a.id;C.fireAll(g,s,1/30);
  assert.equal(b.shield,b.shieldMax);assert.ok(a.shield<a.shieldMax);assert.ok(wall.fhp<1000);
}
ok('Prism prüft Haupt- und Nebenstrahl unabhängig gegen Schildwälle');
for(const [id,plague,phase] of [['spitter',false,false],['spitter',true,false],['spitter',false,true],['leech',false,true]]){
  const g=arena('brood','alliance');
  if(plague) doc(g,'plague');
  const s=add(g,id,0,1200),t=add(g,'archipelago',1,1300);
  if(phase){g.players[1].etech='phase';X.recalcTech(g,g.players[1]);t.phaseN=4;}
  const old=t.hull+t.shield;
  C.fireWeapon(g,s,0,s.def.wpn[0],t);
  for(let i=0;i<30;i++) C.updateProj(g,1/30);
  if(phase){assert.ok(g.ev.some(e=>e.t==='phase'));assert.ok(!t.acid&&!t.para);near(old,t.hull+t.shield);}
  else {near(t.acid.d,plague?5.85:3.9);near(t.acid.t,4);}
}
ok('Plague einmalig +50 %, Ausweichen ohne Säure oder Parasit');
for(const [type,threshold] of [['binder',35],['conduit',35],['facet',50]]){
  for(const bonus of [0,5,20]) for(const delta of [-1,0,1]){
    const g=arena('nexus');doc(g,'unity');
    if(bonus)g.players[0].tech.bind=1;
    if(bonus===20)g.players[0].mfx={bindAt:.15};
    X.recalcTech(g,g.players[0]);
    const s=add(g,type,0,1200),t=add(g,'hammer',1,1300);t.hull=t.hullMax*(threshold+bonus+delta)/100;
    X.cmdAbility(g,0,[s.id],type==='facet'?'massbind':'bind',t.id);
    assert.equal(t.owner,delta>0?1:0,[type,threshold,bonus,delta].join('/'));
  }
}
{
  const g=arena('nexus'),u=add(g,'binder',0,1200),s=add(g,'shard',0,1200,1640),t=add(g,'hammer',1,1300);
  t.hull=.25*t.hullMax; u.auto=true; s.o={t:'escort',tid:u.id};s.tgt=t.id;
  assert.ok(C.reservedForBinding(g,s,t));C.fireAll(g,s,1/30);near(t.hull,.25*t.hullMax);
  C.abilityAuto(g,u);assert.equal(t.owner,0);
}
ok('27 Unity-Grenzen mit Forschung und Missionsbonus, Eskorte schont Ziel');
for(const offset of [415,420,425,460,900]) for (const target of ['anvil','reactor']){
  const g=arena(),s=add(g,'haven',0,1000),t=target==='reactor'?X.addBldg(g,target,1,1000+offset,1600,true):add(g,target,1,1000+offset);
  t.stance=2;t.hold=true;t.o={t:'hold'};t.auto=false;
  C.updateVision(g);
  X.execCmd(g,{t:'attack',p:0,u:[s.id],e:t.id});
  const hp=t.hull+t.shield;let launches=0;
  step(g,24,()=>{launches+=g.ev.filter(e=>e.t==='launch').length;});
  assert.ok(launches>0 && hp>t.hull+t.shield, 'Haven '+target+' bei '+offset);
  assert.ok(C.tdist(s,t)>400 && C.tdist(s,t)<=460,C.tdist(s,t));
}
ok('Haven trifft Schiffe und Gebäude bei 415, 420, 425, 460 und 900 Startabstand');
for(const id of ['lancer','bulwark','needle','spear','olympus','basilica','boomer']){
  for(const d of [185,900]){
    const g=arena(X.SHIPS[id].f),s=add(g,id,0,1300),t=add(g,'anvil',1,1300+d);
    t.hull=t.hullMax=1e7;t.stance=2;t.hold=true;t.o={t:'hold'};
    X.execCmd(g,{t:'attack',p:0,u:[s.id],e:t.id});
    step(g,40);
    const last=C.tdist(s,t),r=C.effectiveRange(g,s);
    assert.ok(last>=r*.90-1&&last<=r*.97+1,[id,d,last,r].join('/'));
    assert.ok(t.hull<t.hullMax,id+' darf am Ziel nicht verstummen');
    step(g,20);assert.ok(Math.abs(last-C.tdist(s,t))<1,id+' pendelt');
  }
}
ok('Sieben Waffentypen von nah und fern, stationäre Feuerpositionen');
{
  const g=arena('alliance'),s=add(g,'catapult',0,1300);
  s.o={t:'artpos',x:1900,y:1600};
  C.artMove(g,s,{x:1900,y:1600,k:0,def:{r:0}},1/30);
  assert.ok(s.x<1300);
  C.fireAll(g,s,1/30);assert.ok(s.wcd[0]<=0,'Kein Schuss unter Gegenschub');
}
{
  const g=arena('alliance'),s=add(g,'haven',0,1200),t=add(g,'anvil',1,1630);
  t.auto=false;t.stance=2;t.hull=t.hullMax=1e7;
  X.execCmd(g,{t:'attack',p:0,u:[s.id],e:t.id});
  step(g,11);
  assert.ok(s.hangar.n>0);
  X.execCmd(g,{t:'move',p:0,u:[s.id],x:600,y:1600});
  step(g,28);
  assert.equal(s.hangar.n,0); assert.ok(s.hangar.dock>0);
}
{
  const g=arena('legion'),s=add(g,'basilica',0,1100),t=add(g,'anvil',1,1530);
  t.stance=2; const f=add(g,'cherub',0,1070);
  f.par=s.id; s.hangar.ids.push(f.id);s.tgt=t.id;g.tick=6-(f.id%6);
  C.fighterStep(g,f,1/30);assert.equal(f.tgt,t.id);
}
ok('Kein Artilleriefeuer im Rückwärtsflug, Jägerrückruf und Cherubim');
console.log('ALL OK · '+groups+' Gruppen');
