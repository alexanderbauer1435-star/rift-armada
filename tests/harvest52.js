'use strict';
// Automatischer Frachter wechselt nach dem Abliefern. Ein expliziter
// Abbaubefehl bleibt gültig, solange das Vorkommen ergiebig ist.
const assert=require('node:assert/strict');
const X=require('./harness.js').loadSim();
for(const auto of [false,true]) {
  const g=X.createGame({seed:43,map:'haven',players:[{faction:'mars'},{faction:'legion'}]});
  const p=g.players[1], u=g.ships.find(u=>u.owner===1 && u.def.cargo);
  const old=g.byId.get(u.o.nid);
  assert.equal(old.kind,'ice');
  p.ice=6500; p.ore=100;
  if (!auto) X.execCmd(g,{t:'harvest',u:[u.id],p:1,e:old.id});
  let delivered=false;
  for(let i=0;i<2000;i++){
    X.stepGame(g);
    if(u.o.t==='return') assert.equal(!!u.o.auto,auto);
    if(u.o.t==='harvest' && u.ckind && !u.cargo) {
      delivered=true;
      const next=g.byId.get(u.o.nid);
      assert.equal(next.kind,auto?'ore':'ice');
      if(!auto) assert.equal(next.id,old.id);
      break;
    }
  }
  assert.ok(delivered);
  console.log('OK',auto?'auto switches to ore':'manual stays on ice');
}
