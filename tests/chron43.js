'use strict';
/* Chroniken (Fassung 43): jede der fünf Missionen mit Befehlen wie vom Finger durchspielen – jeder Schritt muss
   erreichbar sein und die Mission auf allen drei Stufen zu gewinnen. node tests/chron43.js [cA,cM,...] */
const { loadSim } = require('./harness');
const X = loadSim(), C = X.ctx;
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; };
const only = (process.argv[2] || 'cA,cM,cL,cN,cB').split(',');
for (const id of only) for (const lvl of [1, 2, 3]) {
  const g = X.createGame(X.misOpts(id, lvl, {}, undefined));
  const pi = g.human, M = g.mis, errs = [];
  const own = t => g.ships.filter(u => !u.dead && !u.derelict && u.owner === pi && (!t || u.type === t));
  const war = () => own().filter(u => u.def.role === 'war' || u.def.role === 'carrier');
  const cmd = c => { c.p = pi; const r = X.execCmd(g, c); if (r) errs.push(c.t + (c.id ? ':' + c.id : '') + ' → ' + r); return r; };
  const run = s => { for (let i = 0; i < s * 30 && !g.over; i++) X.stepGame(g); for (const ev of g.ev) if (ev.t === 'goal' && ev.st === 1) seen.push(ev.id);
    g.ev.length = 0; };
  const foes = () => g.ships.filter(u => !u.dead && !u.derelict && u.owner !== pi && u.def.role !== 'fighter');
  const charge = () => { const f = foes()[0]; if (f) cmd({ t: 'move', u: war().map(u => u.id), x: f.x, y: f.y, am: true }); };
  const ab = (type, aid, e) => { const u = own(type).find(u => !(u.abcd[aid] > 0)); if (u) cmd({ t: 'ab', u: [u.id], id: aid, e }); };
  const seen = []; let guard = 0, logged = '';
  while (!g.over && g.time < 1500 && guard++ < 700) {
    run(2);
    const cur = M.goals.find(q => q.st === 1);
    if (!cur || M.t.next) continue;
    if (logged !== cur.id) { logged = cur.id; if (process.env.DBG) console.log('   ', cur.id, Math.round(g.time), 'eigene', own().map(u => u.type + ':' + Math.round(u.hull / u.hullMax * 100)).join(' '), '| Feind', foes().map(u => u.type + ':' + Math.round(u.hull / u.hullMax * 100)).join(' ')); }
    const s = cur.id;
    if (s === 'dome') ab('aegis', 'dome');
    else if (s === 'form') ab('archipelago', 'fcHold');
    else if (s === 'exo') { const us = war(), far = us.filter(u => Math.hypot(u.x - 400, u.y - 1100) > 260); if (far.length) cmd({ t: 'move', u: us.map(u => u.id), x: 420, y: 1100 }); else cmd({ t: 'super', x: M.f.out[0] - 80, y: M.f.out[1] }); }
    else if (s === 'pierce') { ab('spear', 'pierce'); charge(); }
    else if (s === 'flak') { ab('hedgehog', 'flak'); charge(); }
    else if (s === 'broad') { charge(); ab(own('hammer').length ? 'hammer' : 'olympus', 'broadside'); }
    else if (s === 'salvo') { ab('olympus', 'fcBroad'); charge(); }
    else if (s === 'lance') { ab('paladin', 'overload'); charge(); }
    else if (s === 'wake') { const u = g.byId.get(M.f.pal), r = own('restorer')[0]; if (u && r) cmd({ t: 'move', u: [r.id], x: u.x + 30, y: u.y + 20 }); }
    else if (s === 'holy') { ab('sovereign', 'fcLance'); charge(); }
    else if (s === 'merge') { const all = own('shard'), a0 = all[0], sh = a0 ? all.slice().sort((p, q) => Math.hypot(p.x - a0.x, p.y - a0.y) - Math.hypot(q.x - a0.x, q.y - a0.y)).slice(0, 3) : []; if (sh.length === 3) cmd({ t: 'merge', u: sh.map(u => u.id) }); }
    else if (s === 'bind') { const t = g.byId.get(M.f.prey), b = own('binder')[0]; if (t && b) { if (Math.hypot(b.x - t.x, b.y - t.y) > 110) cmd({ t: 'move', u: [b.id], x: t.x - 70, y: t.y }); else cmd({ t: 'ab', u: [b.id], id: 'bind', e: t.id }); } }
    else if (s === 'sync') { ab('facet', 'fcSync'); charge(); }
    else if (s === 'res') cmd({ t: 'super', x: 2500, y: 1100 });
    else if (s === 'mut') { const l = own('larva')[0]; if (l && !l.cocoon) cmd({ t: 'ab', u: [l.id], id: 'mutRav' }); }
    else if (s === 'eat') { const gz = own('grazer')[0]; if (gz && gz.o.t !== 'eat') cmd({ t: 'eat', u: [gz.id], id: M.f.wr }); }
    else if (s === 'call') ab('matriarch', 'callswarm');
    else if (s === 'blood') { ab('matriarch', 'fcBlood'); charge(); }
    else charge();
  }
  const want = M.goals.map(q => q.id);
  ok(g.over && M.res === 1, id + ' Stufe ' + lvl + ': gewonnen nach ' + Math.round(g.time) + ' s, Schritte ' + seen.join(' ') + (M.res !== 1 ? ' | Ende: ' + (M.why || 'offen') + ' | Fehler: ' + [...new Set(errs)].slice(0, 4).join('; ') : '') + ' | eigene Schiffe ' + own().length);
  ok(seen.join() === want.join(), id + ' Stufe ' + lvl + ': alle Schritte in Reihenfolge');
}
console.log(fails ? 'FAILS ' + fails : 'ALL OK'); process.exit(fails ? 1 : 0);
