'use strict';
// Exercise object retirement and reinforcements without rendering.
const X=require('./harness').loadSim(),c=X.ctx,assert=require('node:assert/strict');
const g=X.createGame({map:'expanse',seed:7,players:[{faction:'alliance',human:true,team:0},{faction:'mars',ai:0,team:1}]});
let deaths=0,shots=0,added=0;
for(let period=1;period<=10;period++){
 const active=g.ships.filter(s=>!s.dead).length;
 for(let i=active;i<300;i++){
 const j=added++%2;
 c.addShip(g,j?'hammer':'bulwark',j,2300+(j?1:-1)*(45+Math.floor(i/30)*48),2200+((i>>1)%15-7)*39,j?Math.PI:0)
 }
 const t=performance.now();
 for(let i=0;i<180;i++){
  X.stepGame(g);for(const e of g.ev){if(e.t==='die')deaths++;if(e.t==='shot')shots++}g.ev.length=0
 }
 const ms=performance.now()-t;
 assert(g.ships.every(s=>Number.isFinite(s.hull+s.x+s.y)));assert(!g.over);global.gc?.();
 console.log(JSON.stringify({tick:g.tick,time:Math.round(g.time),added,ships:g.ships.length,shots,deaths,heapMB:Math.round(process.memoryUsage().heapUsed/1e5)/10,ms:Math.round(ms)}))
}
