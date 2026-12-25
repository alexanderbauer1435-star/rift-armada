'use strict';
const assert = require('node:assert/strict');
const X = require('./harness').loadSim(['campaign.js','save.js']), C = X.ctx;
const game = (lvl,node,voss='spare',save='convoy') => X.createGame(X.misOpts('a5m1',lvl,{node,voss,save},'alliance'));
function at(g,t) { g.time=t; g.ev.length=0; C.misStep(g); }
function mark(g) { return g.mis.marks.find(m=>m.key==='k7aim'); }
for (const lvl of [1,2,3]) {
  const g=game(lvl,'live'), h=game(lvl,'kill');
  const t=g.mis.t.wave;
  at(g,t-16); assert(!mark(g));
  at(g,t-15); assert(mark(g)); assert.equal(g.mis.f.k7Target,2);
  assert(g.ev.some(e=>e.t==='radio'&&e.who==='node'&&e.k[1]==='Kessler'));
  at(g,t-11); assert(!g.ev.some(e=>e.t==='radio'&&e.who==='node'));
  at(h,t-15); assert(!mark(h)); assert.equal(h.mis.f.k7Target,undefined);
  const loaded=C.loadGame(JSON.parse(JSON.stringify(C.saveGame(g))));
  assert.equal(loaded.mis.f.k7Target,2); assert(mark(loaded));
  for (const q of [g,h,loaded]) {
    at(q,t);
    assert.equal(q.mis.f.w,1); assert(!mark(q)); assert.equal(q.mis.f.k7Target,undefined);
    assert(C.misLive(q,q.mis.tag.brood).every(u=>u.o.x===q.players[2].start.x && u.o.y===q.players[2].start.y));
    assert.equal(q.mis.f.k7Warnings || 0, q===h ? 0 : 1);
  }
  at(g,g.mis.t.wave-15); assert.equal(g.mis.f.k7Target,3);
  g.players[3].alive=false;
  at(g,g.mis.t.wave-10); assert.equal(g.mis.f.k7Target,0); assert.equal(mark(g).x,g.players[0].start.x);
  C.misSet(g,'mat',2); at(g,g.time+1); assert(!mark(g));
  const other=game(lvl,'kill','kill','gate');
  assert(!other.players.some(p=>p.name==='Voss'));
  assert.equal(g.players[0].ice-other.players[0].ice,1500);
  assert.equal(g.players[0].ore-other.players[0].ore,800);
  console.log('OK K-7, Voss, Konvoi, Laden und Zielwechsel · '+lvl);
}
let raw=JSON.stringify({done:{a2m1:3},ch:{save:'gate'}});
C.localStorage={getItem:()=>raw,setItem:(key,s)=>{assert.equal(key,'ra.camp');raw=s;}};
C.campLoad();
assert.equal(C.campBestText('a2m1'),'');
const result=(lvl,a,b)=>C.campRecord({id:'a2m1',res:1,lvl,ch:{},goals:[{id:'salv',st:a},{id:'board',st:b}]});
result(1,2,3); result(2,3,2);
C.campLoad(); assert.deepEqual(JSON.parse(raw).sideBest.a2m1,{n:1,lvl:2});
result(1,2,2); result(3,3,3);
C.campLoad(); assert.deepEqual(JSON.parse(raw).sideBest.a2m1,{n:2,lvl:1});
assert.equal(JSON.parse(raw).done.a2m1,3);
assert.equal(JSON.parse(raw).ch.save,'gate');
for (const lang of ['de','en','fr','it','pl','es','pt']) {
  X.I18N.lang=lang;
  assert.match(C.campBestText('a2m1'),/2\/2/);
  const effects=C.campEffects('a5m1',{node:'live',save:'convoy',voss:'spare'}, {f:{k7Warnings:7}});
  assert.equal(effects.length,4); assert.match(effects[3],/7/);
  assert.match(effects[2],/15/);
  if(lang!=='de') assert(!effects.join('').includes('markiert'));
}
console.log('OK Nebenziele, Altdaten, getrennte Sterne und Konsequenzen in 7 Sprachen.');
