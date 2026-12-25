'use strict';
const assert = require('node:assert/strict');
const X = require('./harness').loadSim(['save.js']), C=X.ctx;
const copy = d => JSON.parse(JSON.stringify(d));
for (const map of ['haven','ashfall','expanse']) {
  const g=X.createGame({map,seed:127,players:[{human:true,faction:'alliance',team:0},{ai:2,faction:'nexus',team:1}]});
  for(let i=0;i<90;i++) X.stepGame(g);
  const d=copy(C.saveGame(g)), before=JSON.stringify(d);
  const one=C.loadGame(d), two=C.loadGame(d);
  assert(one && two);
  assert.equal(JSON.stringify(d), before, 'Laden verändert den ursprünglichen Speicherstand');
  for(let i=0;i<90;i++){X.stepGame(one);X.stepGame(two);}
  assert.equal(X.stateHash(one),X.stateHash(two));
  for (const bad of [null, [], [1,-2], [Number.MAX_SAFE_INTEGER], [0.5, 0.5]]) {
    const corrupt=copy(d); corrupt.players[0].ex=bad;
    assert.equal(C.loadGame(corrupt),null);
  }
  console.log('OK '+map+' · zweifach geladen, weitergespielt, defekte Sichtdaten abgewiesen');
}
