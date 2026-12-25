'use strict';
const X=require('./harness').loadSim(),assert=require('node:assert/strict');
const g=X.createGame(X.misOpts('a3m1',2,{},'legion')),m=g.mis,def=X.MISSIONS.a3m1;
const heroes=m.tag.dorm.map(id=>g.byId.get(id)),goal=m.goals.find(o=>o.id==='wake');
for (const [i,u] of heroes.entries()){
 X.ctx.recrewShip(g,u,.5);def.step(g,m);assert.equal(goal.v,i+1);
 if(i===0){X.ctx.makeDerelict(g,u);def.step(g,m);X.ctx.recrewShip(g,u,.5);def.step(g,m);assert.equal(goal.v,1)}
 if(i!==4)X.ctx.makeDerelict(g,u);
}
assert.equal(goal.st,2);assert.equal(m.goals.find(o=>o.id==='core').st,1);
console.log('OK 5 distinct heroes, repeat, dormancy, core');
