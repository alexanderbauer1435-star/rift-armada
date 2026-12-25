'use strict';
// Zwei Seiten je Begegnung, gleiche Karte und Saat. Ein Lauf ist ein Funktionstest, keine Siegstatistik.
// node tests/pairs52.js 600 [Paarindex 0–4] [Pfad zur Vergleichsfassung]
const path = require('node:path');
const root = process.argv[4] ? path.resolve(process.argv[4]) : path.resolve(__dirname, '..');
const {loadSim, runGame} = require(path.join(root, 'tests/harness.js'));
const X = loadSim();
const names = ['alliance','mars','legion','nexus','brood'];
const seconds = Number(process.argv[2] || 600);
for (let i=0; i<names.length; i++) {
  if (process.argv[3] && process.argv[3] !== 'all' && i!==Number(process.argv[3])) continue;
  const pair=[names[i], names[(i+1)%names.length]];
  for(const swapped of [false,true]) {
    const players=(swapped ? pair.slice().reverse() : pair).map(faction=>({faction,ai:2}));
    const seed=42+i, map='haven';
    const scan=[0,0], first=[null,null], ships=[0,0];
    const R=runGame(X,{map,seed,players},seconds,g=>{
      for (let j=0;j<2;j++) {
        const a=g.players[j].ai;
        if (a.nextScout===g.tick+30) scan[j]++;
        if (a.atk && first[j]===null) first[j]=Math.round(g.time);
      }
      for(const e of g.ev) if(e.t==='ready' && e.owner<2 && ['war','carrier'].includes(X.SHIPS[e.type].role)) ships[e.owner]++;
    });
    const data=players.map((p,j)=>({f:p.faction,scan:scan[j],first:first[j],war:ships[j],earned:Math.round(R.players[j].stats.earned),kills:R.players[j].stats.kills}));
    if (data.some(d=>!Number.isFinite(d.earned)||!d.scan)) throw Error('missing data: '+JSON.stringify(data));
    console.log(JSON.stringify({map,seed,swapped,seconds:Math.round(R.time),winner:R.winner,data}));
  }
}
