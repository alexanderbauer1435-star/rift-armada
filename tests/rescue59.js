'use strict';
// Autopilot keeps the two builders on rescue duty until the objective is complete.
const X=require('./harness').loadSim(),c=X.ctx;
const g=X.createGame(X.misOpts('a3m1',2,{},'legion')),m=g.mis,p=g.players[g.human];
let ai=false,progress=-1;
while(!g.over && g.time<1100){
 if(g.tick%30===0){
  const n=m.goals.find(o=>o.id==='wake').v
  if(progress!==n)console.log('rescued',progress=n,Math.round(g.time))
  if(n>=5&&!ai){p.ai=c.aiInit(3);ai=true}
  if(!ai){
   const tg=m.tag.dorm.map(id=>g.byId.get(id)).filter(w=>w&&!w.dead&&w.derelict&&!(m.f.awakened||[]).includes(w.id))
   let j=0;
   for(const u of g.ships.filter(u=>u.owner===g.human&&!u.dead&&!u.derelict&&u.type==='restorer')){
    tg.sort((a,b)=>Math.hypot(u.x-a.x,u.y-a.y)-Math.hypot(u.x-b.x,u.y-b.y));
    const t=tg.shift();if(t){u.o={t:'move',x:t.x+(j++%2?-20:20),y:t.y};u.path=null}
   }
   if(g.time>250)break;
  }else X.MISSIONS.a3m1.auto(g,m)
 }
 X.stepGame(g);g.ev.length=0;
}
console.log('result',m.res,g.time,m.goals.map(o=>[o.id,o.st,o.v]))
if(m.res!==1)process.exitCode=1;
