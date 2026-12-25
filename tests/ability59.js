'use strict';
// Isolated activation with prepared allies, targets and technology. No unlock bypass in gameplay.
const X=require('./harness').loadSim(),c=X.ctx, assert=require('node:assert/strict');
const extra={invuln:'sovereign',barrage:'olympus',massboard:'olympus',sprint:'archipelago',revive:'sovereign',crusade:'sovereign',timejump:'facet',netpulse:'facet',singularity:'facet',frenzy:'matriarch',plague:'matriarch',molt:'matriarch',merge:'shard'};
for (const id of Object.keys(X.ABIL)){
 const type=extra[id]||Object.keys(X.SHIPS).find(k=>{const d=X.SHIPS[k];return [d.ab,...(d.abs||[]),...(d.ab2||[])].includes(id)});
 const faction=X.SHIPS[type].f;
 const g=X.createGame({map:'expanse',seed:7,players:[{human:true,faction,team:0},{ai:1,faction:'mars',team:1}]});
 const p=g.players[0];p.ice=p.ore=10000;p.cpMax=999;
 for(const role of ['yard','lab'])c.addBldg(g,role,0,1800,1900,true).lv=3;
 const us=[0,1,2].map(j=>c.addShip(g,type,0,2200+j*30,2200,0)),u=us[0];
 const e=c.addShip(g,'spear',1,2200,2260,0);e.hull=1;e.shield=0;
 u.hull*=.5;u.snapH=u.hullMax;
 if(u.hangar)u.hangar.n=0;
 if(id==='revive')us[1].derelict=true;
 c.rebuildGrid(g);c.updateVision(g);g.ev.length=0;
 const ok=id==='merge'?(c.cmdMerge(g,0,us.map(x=>x.id)),g.ev.some(a=>a.t==='merge')):c.abilityUse(g,u,id,e);
 console.log(ok?'OK':'FAIL',id,type,g.ev.map(a=>a.t).join(','));
 if(!ok)process.exitCode=1;
 for(let i=0;i<6;i++)X.stepGame(g);
 assert(g.ships.every(s=>Number.isFinite(s.hull+s.x+s.y)));
}
