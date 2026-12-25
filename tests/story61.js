'use strict';
const assert=require('node:assert/strict');
const X=require('./harness').loadSim(['save.js','campaign.js']), C=X.ctx;
const db=new Map([['ra.save','normal'],['ra.slot1','slot']]);
C.localStorage={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)};
C.esc=String;
const game=(id,level=2,carry={},fac)=>X.createGame(X.misOpts(id,level,carry,fac));
const load=g=>C.loadGame(JSON.parse(JSON.stringify(C.saveGame(g))));
function tick(g,n){ for(let i=0;i<n&&!g.over;i++) {X.stepGame(g);g.ev.length=0;} }
for(const lvl of [1,2,3]){
 let g=game('flight',lvl);
 const tag=k=>g.mis.tag[k], cmd=(o)=>assert.equal(X.execCmd(g,{p:0,t:'move',form:'wedge',y:760,...o}),null);
 const wait=n=>{for(let i=0;i<850&&!g.over&&g.mis.f.phase<n;i++)tick(g,1);assert.equal(g.mis.f.phase,n);};
 cmd({x:775,u:tag('front').slice(0,1)}); tick(g,80);
 cmd({x:775,u:tag('front'),form:'line'});tick(g,120);assert.equal(g.mis.f.phase,0);
 cmd({x:775,u:tag('front')});wait(1);
 cmd({x:1175,u:tag('front'),am:1});tick(g,30);assert.equal(g.mis.f.phase,1);
 cmd({x:1175,u:[...tag('front'),...tag('med')],am:1});wait(2);
 assert(g.byId.get(tag('med')[0]).heals.includes(tag('front')[0]));
 g=load(g);
 cmd({x:1650,u:tag('scout')});wait(3);
 assert(C.canSee(g,0,g.byId.get(tag('foe')[0])));
 cmd({t:'attack',u:tag('front'),e:tag('foe')[0]});wait(4);assert.equal(g.mis.res,1);
 assert.equal(Object.keys(g.mis.f.skipped).length,0);
 g=game('flight',lvl); for(const id of ['wedge','medic','sight','range']) {cmd({t:'flightSkip',id});tick(g,20)}
 assert.equal(g.mis.res,1);assert.equal(Object.keys(g.mis.f.skipped).length,4);
 console.log('OK Flight school',lvl,'all commands, wrong orders, reload, skip');
}
{
 const g=game('a2m1'),home=g.bldgs.find(b=>b.owner===0&&b.role==='base');
 home.hull-=1; tick(g,20);assert(g.mis.f.guardHome&&g.mis.marks.some(m=>m.key==='guardHome'));
 const h=game('a3m1');X.addShip(h,'restorer',0,780,1350,0);
 const orders=C.campWakeOrders(h);assert(orders.length>=2);
 assert.equal(new Set(orders.map(o=>o.x+':'+o.y)).size,orders.length);
 for (const o of orders) assert.equal(X.execCmd(h,{p:0,...o}),null);
 tick(h,1200);assert(C.misGoal(h,'wake').v>=1);
 console.log('OK Ankunft warning and distinct Restorer assignments');
}
{
 const h=game('a1m2');h.time=h.mis.t.next-25;assert(!C.campPointDue(h));h.time+=2;
 assert(C.campPointWrite(h,'wave',[1,2,1]));
 C.misAsk(h,'save','?',[[ 'gate','A' ],[ 'convoy','B' ]]);
 assert(C.campPointWrite(h,'ask',[1,3,1]));
 assert(!C.campPointWrite(h,'wave',[1,2,1]));
 for(const v of ['gate','convoy']){
 const g=C.loadGame(C.campPointRead('ask').game);assert.equal(g.mis.ask.id,'save');assert.equal(X.misChoose(g,0,'save',v),null);assert.equal(g.mis.ch.save,v);
 }
 assert(!C.loadGame(C.campPointRead('wave').game).mis.ask);assert.equal(db.get('ra.slot1'),'slot');assert.equal(db.get('ra.save'),'normal');
 db.set('ra.camp.ask','!');assert(!C.campPointRead('ask'));assert(C.campPointRead('wave'));
 console.log('OK separate checkpoints, both choices, corrupt save, manual slots preserved');
}
for(const f of ['alliance','mars','legion','nexus']){
 for(const voss of ['kill','spare']) for(const node of ['live','lost','kill']) for(const save of ['both','convoy','gate']){
  const carry={save,voss,node},g=load(game('a5m1',2,carry,f)),svg=C.campRoute61('a5m1',carry,f);
  assert.equal((svg.match(/<text /g)||[]).length,voss==='spare'?3:2);assert(!svg.includes('The Brood'));
  assert.equal(g.players[0].faction,f); assert.equal(g.players.some(p=>p.name==='Voss'),voss==='spare');
 }
 console.log('OK briefing/restore',f,'18 decision paths');
}
