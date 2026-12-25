'use strict';
// Gefechts-KI, Angriffsmarsch, Seitenwechsel und Entdeckungsgrenzen.
const assert=require('node:assert/strict');
const X=require('./harness').loadSim(['save.js']),C=X.ctx;
function arena(map='test',seed=7) {
 const g=X.createGame({map,seed,players:[{faction:'mars',ai:3,team:0},{faction:'nexus',team:1}]});
 for(const u of g.ships.slice()) X.removeShip(g,u);
 const p=g.players[0]; p.vis.fill(0); p.visN.fill(0);
 g.tick=1800;g.time=60;
 return g;
}
function see(g,pi,u){g.players[pi].vis[Math.floor(u.y/64)*g.vw+Math.floor(u.x/64)]=g.visStamp}
function tick(g,seconds){g.time+=seconds;g.tick+=30*seconds}
function flank(visible, threat){
 const g=arena(), p=g.players[0],A=p.ai;
 const units=Array.from({length:6},(_,i)=>X.addShip(g,'needle',0,1200,1500+(i-2.5)*30,0));
 const goal=X.addBldg(g,'refinery',1,2350,1500,true);see(g,0,goal);
 const en=threat&&X.addShip(g,'shard',1,1820,970,0);if(visible)see(g,0,en);
 C.aiObserve(g,0);A.atk={ids:units.map(u=>u.id),t0:0,cp:6};
 C.cmdMove(g,units,goal.x,goal.y,true,'roles');
 for(let i=0;i<3;i++){C.aiObserve(g,0);C.aiAdvance61(g,0,units);tick(g,15)}
 assert.equal(A.atk.probes,1);assert.equal(units.filter(u=>u.o.t==='move').length,2);
 assert.equal(units.filter(u=>u.o.t==='amove').length,4);
 assert.equal(C.loadGame(JSON.parse(JSON.stringify(C.saveGame(g)))).players[0].ai.atk.side,A.atk.side);
 return A.atk.side;
}
assert.equal(flank(false,true),flank(false,false));
assert.notEqual(flank(false,true),flank(true,true));
console.log('OK stationary group selects unguarded flank, hidden threat ignored, 2 scouts, 4 covering, save and reload');
{
 const g=arena(),p=g.players[0],A=p.ai;
 g.players[1].start={x:2000,y:1600};
 const y=X.addBldg(g,'yard',1,1660,1600,true),b=X.addBldg(g,'refinery',1,1820,1600,true);
 see(g,0,y);see(g,0,b);C.aiObserve(g,0); A.atk={route:{dry:0}};
 assert.equal(C.aiTarget(g,0,1200,1600).id,y.id); A.atk.route.dry=1;
 assert.equal(C.aiTarget(g,0,1200,1600).id,b.id);
 const turret=X.addBldg(g,'turret',1,1840,1720,true);see(g,0,turret); C.aiObserve(g,0);
 assert.equal(C.aiTarget(g,0,1200,1600).id,y.id);
 console.log('OK exposed supply preferred only after stall, known tower counted');
}
for(const map of ['test','expanse','bastions']){
 const g=arena(map),u=X.addShip(g,'needle',0,1400,1400,0),e=X.addShip(g,'shard',1,1400,1670,0);
 C.cmdMove(g,[u],2600,1400,true,'roles');
 const back=u.o;
 C.joinContact61(u,back,e); e.hull=e.hullMax*0.25;
 u.y=1800;e.y=1990;
 assert.equal(C.leaveContact61(g,u,u.o,e),false);
 e.y=2420; assert.equal(C.leaveContact61(g,u,u.o,e),true);
 assert.equal(u.o,back);assert.equal(C.marchContact61(g,u,back,e),false);tick(g,13);
 assert.equal(C.marchContact61(g,u,back,e),true);
 C.cmdAttack(g,[u],e);assert.equal(C.leaveContact61(g,u,u.o,e),false);
 C.joinContact61(u,back,e);u.y=back.y;u.x=2050;e.x=2670;e.y=u.y;
 assert.equal(C.leaveContact61(g,u,u.o,e),false);
 g.players[0].vis.fill(0);C.updateShip(g,u,X.STEP);
 assert.equal(u.o,back);assert.equal(u.tgt,0);
 console.log('OK',map,'pursuit limit for wounded bait, cooldown, explicit order, forward pursuit, fog');
}
{
 const g=arena(), u=X.addShip(g,'needle',0,1200,1500,0), e=X.addShip(g,'monolith',1,1640,1500,0);
 C.cmdMove(g,[u],2000,1500,true,'roles');const back=u.o;
 C.aiFocus(g,0,[u]);assert.equal(u.o,back);see(g,0,e);tick(g,7);
 C.aiFocus(g,0,[u]);assert.equal(u.o.tid,e.id);assert.equal(u.o.back,back);assert.equal(u.o.sub,'wpn');
 g.players[0].vis.fill(0);C.updateShip(g,u,X.STEP);assert.equal(u.o,back);
 console.log('OK focus orders return to route when sight is lost');
}
{
 const g=arena(),u=X.addShip(g,'needle',0,1200,1450,0),e=X.addShip(g,'mirror',1,2100,1450,Math.PI);
 g.players[0].ai=null;g.players.forEach(p=>p.nob=true);
 e.hull=e.hullMax=1e7;e.stance=2;e.hold=true;e.o={t:'hold'};
 u.auto=e.auto=false;g.reveals.push({owner:0,x:1600,y:1450,r:1800,until:500});
 C.updateVision(g);C.cmdAttack(g,[u],e);let shots=0,torps=0;
 for(let i=0;i<900;i++){X.stepGame(g);for(const q of g.ev)if(q.t==='shot'&&q.owner===0){shots+=+(q.kind==='kin');torps+=+(q.kind==='torp')}g.ev.length=0}
 assert.ok(shots>10 && torps>1);assert.ok(C.tdist(u,e)>380 && C.tdist(u,e)<=420);
 assert.equal(X.SHIPS.spear.wpn[1].range,290);
 console.log('OK Needle stays in torpedo band and fires cannon',shots,torps,Math.round(C.tdist(u,e)));
}
