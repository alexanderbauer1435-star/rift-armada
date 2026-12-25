'use strict';
// Befehlsweg, Position und tatsächliche Heilung mit der echten Simulation.
const assert=require('node:assert/strict');
const X=require('./harness').loadSim(['save.js']),c=X.ctx;
function setup(f='alliance'){
 const g=X.createGame({map:'test',seed:42,players:[{faction:f,team:0,human:true},{faction:'mars',team:1,ai:0}]});
 g.players.forEach(p=>p.nob=true);
 for(const u of g.ships.slice()) X.removeShip(g,u);
 return g;
}
function ship(g,id,x,y,pi=0){
 const u=X.addShip(g,id,pi,x,y,pi?Math.PI:0);
 u.auto=false;return u;
}
function cmd(g,t,us,o={}){assert.equal(X.execCmd(g,{p:0,t,u:us.map(s=>s.id),...o}),null)}
function step(g,n){for(let i=0;i<n;i++){X.stepGame(g);g.ev.length=0}}
const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
for(const [f,id,hull,tank] of [['alliance','mender','bulwark','hauler'],['mars','anvil','spear','icehauler'],['legion','hospitaller','bastion','gleaner'],['nexus','lumen','prism','harvester'],['brood','nurse','spitter','grazer']]){
 const g=setup(f),a=ship(g,hull,1350,1500),b=ship(g,hull,1350,1580),h=ship(g,id,1220,1520),t=ship(g,tank,1230,1400),line=[a,b,h];
 const foe=ship(g,'hammer',1980,1500,1);
 foe.o={t:'hold'};foe.hold=true;foe.stance=2;foe.hullMax=foe.hull=1e6;
 g.reveals.push({owner:0,x:1600,y:1500,r:1400,until:1000});
 c.rebuildGrid(g);c.updateVision(g);
 assert.deepEqual(line.concat(t).filter(c.fleetMember),line);
 cmd(g,'group',line,{n:1});cmd(g,'group',[a],{n:1});assert.equal(b.grp,0);assert.equal(h.grp,0);
 cmd(g,'group',line,{n:1});g.players[0].grally=1;
 const fresh=ship(g,id,1180,1540);assert(c.grallyJoin(g,g.players[0],fresh));assert.equal(fresh.grp,1);assert.equal(fresh.o.t,'escort');
 X.removeShip(g,fresh);
 cmd(g,'attack',line,{e:foe.id});assert.equal(h.o.t,'escort');assert.notEqual(h.o.tid,foe.id);
 cmd(g,'move',line,{am:true,x:2600,y:1520,form:'roles'});
 a.hull*=0.57;b.hull*=0.57;let healed=false,minGap=1e5,maxSep=0;
 for(let i=0;i<600;i++){
   step(g,1);
   if (h.heals?.length)healed=true;
   minGap=Math.min(minGap,Math.max(a.x,b.x)-h.x);
   maxSep=Math.max(maxSep,Math.min(d(a,h),d(b,h)));
 }
 assert(!h.dead && minGap>0 && healed && maxSep<=h.def.heal.r,JSON.stringify({id,healed,minGap,maxSep}));
 const first=g.byId.get(h.o.tid);X.removeShip(g,first);step(g,2);
 assert.equal(h.o.tid,first===a?b.id:a.id);
 cmd(g,'stop',[h]);step(g,1);assert.equal(h.o.t,'idle');
 console.log('OK',f,'heals, reassignment, replacement, rally, min rear gap',Math.round(minGap),'max distance',Math.round(maxSep));
}
function voyage(){
 const g=setup(),a=ship(g,'haven',950,1430),b=ship(g,'bulwark',950,1550),h=ship(g,'mender',820,1500);
 a.sub.drive=.35;
 cmd(g,'group',[a,b],{n:2});cmd(g,'group',[b,h],{n:2});
 cmd(g,'move',[a,b,h],{form:'line',x:2410,y:1490,am:false});
 return g;
}
{
 const a=voyage(),b=voyage();step(a,210);step(b,210);
 const saved=c.loadGame(JSON.parse(JSON.stringify(c.saveGame(a))));
 for(const g of [a,b,saved]){
   const us=g.ships.filter(u=>u.owner===0 && !u.dead);
   assert.equal(us.length,3);assert.equal(us[0].grp,0);assert.equal(us[1].grp,2);
   assert(us[2].x<us[0].x);
   cmd(g,'move',us,{x:1180,y:2600,form:'roles',am:true});step(g,390);
 }
 assert.equal(X.stateHash(a),X.stateHash(b));assert.equal(X.stateHash(a),X.stateHash(saved));
 console.log('OK course change + 35% drive, 600 ticks replay/load',X.stateHash(a));
}
for(const n of [2,12,48]){
 const g=setup(),us=Array.from({length:n},(_,i)=>ship(g,i%3?'wren':'lancer',920-48*(i%6),1400+48*(i/6|0)));
 const nudge=()=>{ for(const q of us)assert(Number.isFinite(q.x+q.y+q.v)) };
 cmd(g,'move',us,{form:'wedge',x:2090,y:1580});step(g,190);nudge();
 cmd(g,'move',us,{form:'roles',x:1450,y:2460});
 const goals=us.map(q=>q.o);
 step(g,820);nudge();
 const near=us.filter((q,i)=>d(q,goals[i])<60).length;
 console.log('Course',n,'near',near,'max error',Math.round(Math.max(...us.map((q,i)=>d(q,goals[i])))));
 assert(near>=n*.9);
}
{
 const g=setup(),gt=g.gates[0],pair=g.byId.get(gt.pair);
 for(const gate of [gt,pair])Object.assign(gate,{state:'active',mode:'bridge',owner:0});
 const us=['haven','lancer','bulwark','mender'].map((id,i)=>ship(g,id,gt.x-310-(i%2)*90,gt.y-55+(i>>1)*100));
 cmd(g,'move',us,{x:gt.x,y:gt.y,form:'roles'});
 const goals=us.map(q=>q.o.after);assert(goals.every(Boolean));
 step(g,840);
 for(let i=0;i<us.length;i++)assert(d(us[i],goals[i])<60,'gate '+us[i].type+' '+JSON.stringify([us[i].x,us[i].y,goals[i].x,goals[i].y,us[i].o]));
 console.log('OK gate traversal and reassembly',us.length);
}
