/* ===== chron.js ===== */
'use strict';
/* =====================================================================
   Fassung 43: CHRONIKEN – je Volk eine kurze, geführte Mission (zehn Minuten), die seine Geschichte aus dem Film
   nachspielt und dabei seine Eigenheiten beibringt: Allianz (Schildkuppel, Flottenbefehl, Exodus-Tor), Mars (Panzerung,
   Durchschlag, Sperrfeuer, Breitseite), Legion (Lanzen, ruhende Helden wecken), Nexus (Verschmelzen, Übernahme,
   Resonanz), Brood (Mutation, Säure, Wracks fressen, Schwarmruf). Stehen im Akt »Ausbildung« neben der Grundausbildung,
   sind von Anfang an frei und zählen nicht zur Reihenfolge der Kampagne.
   Ablauf wie in der Grundausbildung: eine Liste von Schritten (chronRun); jeder Schritt hat einen Funkspruch, einen
   Tipp, einen Aufbau (on) und eine Bedingung (done). Ohne Basis: verloren ist, wer kein Schiff mehr hat.
   ===================================================================== */
Object.assign(CHARS, {
  aurelian: { name: 'Aurelian', role: 'Seele der Last Sovereign', f: 'legion' },
  hive: { name: 'Der Schwarm', role: 'Viele Stimmen', f: 'brood' },
  adm: { name: 'Der Admiral', role: 'Flotte der Republik', f: 'mars' },
  nex: { name: 'Der Nexus', role: 'Das Netz der Tore', f: 'nexus' }
});
CAMPAIGN[0].ms = ['tut', 'flight', 'cA', 'cM', 'cL', 'cN', 'cB'];
const CHRON_IDS = ['cA', 'cM', 'cL', 'cN', 'cB'];
const CH_W = 3600, CH_H = 2200, CH_Y = 1100;
function chronMap(extra) {
  return { w: CH_W, h: CH_H, starts: [{ x: 520, y: CH_Y, ang: 0 }, { x: 3250, y: CH_Y, ang: Math.PI }],
    build(m, rng) { field(m, 1800, 380, 190, rng, 0.7); field(m, 2300, 1850, 170, rng, 0.6); iceMoon(m, 1250, 1800, rng); if (extra) extra(m, rng); misScatter(m, rng, 12); } };
}
/* eigene Schiffe mit laufender Abklingzeit einer Fähigkeit: sie wurde eingesetzt */
function chUsed(g, id) { for (const u of g.ships) if (!u.dead && u.owner === g.human && u.abcd && u.abcd[id] > 0) return true; return false; }
function chOwn(g, t) { return g.ships.filter(u => !u.dead && !u.derelict && u.owner === g.human && (!t || u.type === t)); }
/* Gegnerwelle: erscheint rechts und greift an (hold: wartet an Ort und Stelle) */
function chWave(g, M, tag, list, x, y, hold) { const w = misSpawn(g, 1, list, x, y === undefined ? CH_Y : y, Math.PI, hold ? { hold: true, gap: 70 } : { gap: 60 }); misTag(g, tag, w); if (!hold) misHunt(g, M.tag[tag]); return w; }
function chDead(g, M, tag) { return !misCount(g, M.tag[tag]); }
function chFleet(g, list, x, y) { const f = misSpawn(g, g.human, list, x || 700, y || CH_Y, 0, { gap: 64 }); for (const u of f) u.auto = false; return f; }
/* Schrittfolge: M.f.k = laufender Schritt, M.t.next = Zeitpunkt des nächsten */
function chronRun(g, M, S, who) {
  if (M.t.next && g.time >= M.t.next) {
    M.t.next = 0; M.f.k++;
    const st = S[M.f.k];
    misSet(g, st.id, 1); M.S.hl = st.hl || ''; M.t.k0 = g.time; M.f.hint = 0;
    ev(g, 'radio', { k: st.say[0], who: st.who || who, flush: 1 });
    if (st.vo) ev(g, 'vo', { k: st.vo });
    if (st.on) st.on(g, M);
    return;
  }
  const k = M.f.k;
  if (k < 0 || M.t.next) return;
  const st = S[k];
  if (st.say[1] && g.time - M.t.k0 > 45 + M.f.hint * 45) { M.f.hint++; misSay(g, ['Tipp: {0}', st.say[1]], 'hq'); }
  if (g.tick % 90 === 5) for (const t in M.tag) if (t.charAt(0) === 'w') misHunt(g, M.tag[t]);
  if (st.tick) st.tick(g, M);
  if (!st.done(g, M)) return;
  misSet(g, st.id, 2); M.S.hl = '';
  if (k === S.length - 1) { misWin(g); return; }
  if (st.ok) misSay(g, st.ok, st.who || who);
  if (st.vok) ev(g, 'vo', { k: st.vok });
  M.t.next = g.time + (st.wait || 2.5);
}
/* Bedienung: Satz aus dem Volksfilm abspielen (src/vox/x/film_*.mp3; Einstellung »Sprachmeldungen«) */
function chronVo(k) { try { if (SET.voice === false || !SND.on) return; const b = VOX.rec('film', 'x', k); if (b) VOX.play(b, 6, 'film:' + k); } catch (e) { /* Zierde */ } }
const chGoals = S => S.map((s, i) => ({ id: s.id, t: s.goal, later: i ? 1 : undefined }));
const chSetup = (g, M) => { M.f.k = -1; M.t.next = 2; };

/* ------------------------------------------------------------------ Allianz: Die Linie halten */
const CH_A = [
  { id: 'dome', vok: 'a_vo9', goal: 'Zünde die Schildkuppel der Aegis', hl: 'ab', say: ['Kommandant, hier Voss. Raider der Republik im Anflug. Wähle die Aegis und zünde die Schildkuppel – alle Schiffe darunter nehmen nur halben Schaden.', 'Aegis antippen (das breite Schiff mit dem Ring), dann unten die Taste »Kuppel«.'],
    on(g, M) { chWave(g, M, 'w1', ['needle', 'needle', 'needle', 'hedgehog', 'hedgehog'], 2100); misCam(g, 1100, CH_Y, 0.8, 2); },
    done: g => chUsed(g, 'dome'), ok: 'Schilde oben.' },
  { id: 'hold', vo: 'a_vo4', vok: 'a_vo10', goal: 'Wehre die Raider ab', say: ['Bleibt eng beisammen. Die Bulwarks teilen jeden Treffer mit ihren Nachbarn: Jedes Schiff schützt das nächste.', 'Alle Schiffe wählen und mit »Vorstoß« auf die Raider schicken.'],
    done: (g, M) => chDead(g, M, 'w1'), ok: 'Linie gehalten.' },
  { id: 'form', vok: 'a_vo11', goal: 'Gib den Flottenbefehl »Formation halten«', hl: 'ab', say: ['Die nächste Welle ist schwerer. Wähle das Flaggschiff Archipelago und gib den Flottenbefehl »Formation halten«: Schilde laden doppelt so schnell.', 'Archipelago antippen (das größte Schiff), dann die Taste »Formation«.'],
    on(g, M) { chWave(g, M, 'w2', ['spear', 'spear', 'hedgehog', 'hedgehog', 'needle', 'needle'].slice(0, lv(g, 4, 5, 6)), 2300); },
    done: g => chUsed(g, 'fcHold'), ok: 'Niemand kämpft allein.' },
  { id: 'hold2', goal: 'Schlage die zweite Welle zurück', say: ['Haltet die Linie!'], done: (g, M) => chDead(g, M, 'w2'), ok: 'Gut gemacht. Aber das war die Ablenkung.' },
  { id: 'exo', goal: 'Springe mit dem Exodus-Tor zum Außenposten', say: ['Außenposten Calder Reach wird angegriffen – zu weit zum Fliegen. Sammle die Flotte am Exodus-Tor hinter dir, dann löse die Superwaffe aus und tippe auf den Außenposten.', 'Flotte zum Tor (Markierung links) fliegen, dann die Taste der Superwaffe und den Außenposten rechts als Ziel antippen.'],
    on(g, M) { const o = M.f.out; chWave(g, M, 'w3', ['hammer', 'needle', 'needle', 'hedgehog', 'needle'].slice(0, lv(g, 3, 4, 5)), 3350); for (const u of misLive(g, M.tag.w3)) { u.o = { t: 'amove', x: o[0] + 60, y: o[1] }; u.path = null; }
      misMark(g, 'g', 400, CH_Y, 200, 'Exodus-Tor'); misMark(g, 'o', o[0], o[1], 240, 'Außenposten'); misReveal(g, o[0], o[1], 600, 600); misCam(g, o[0], o[1], 0.8, 2.5); },
    done(g, M) { const o = M.f.out; return misNear(g, g.human, o[0], o[1], 520) >= 2; }, ok: 'Sprung geglückt. Jetzt drauf!' },
  { id: 'save', vo: 'a_vo12', goal: 'Rette den Außenposten', say: ['Wir sind da. Schützt den Außenposten!'], on(g) { misUnmark(g, 'g'); },
    done: (g, M) => chDead(g, M, 'w3') }
];
MISSIONS.cA = {
  act: 't', name: 'Chronik der Allianz: Die Linie halten', f: 'alliance', who: 'voss', seed: 431, quiet: 1, chron: 1,
  brief: ['Als die Tore schwiegen, blieben zwölf Kolonien allein im Dunkeln – und überlebten, weil sie alles teilten. Du führst einen Verband der Charta unter Admiralin Ilya Voss.',
    'Du lernst, wie die Allianz kämpft: Schildkuppel, Schildverbund, der Flottenbefehl des Flaggschiffs und der Sprung durch das Exodus-Tor.'],
  hints: ['Allianz-Schiffe sind zusammen am stärksten.', 'Das Exodus-Tor versetzt alle Schiffe in seiner Nähe an jeden Punkt der Karte.'],
  goals: chGoals(CH_A), map: chronMap(), sides: [{ f: 'alliance', base: false }, { f: 'mars', name: 'Raider der Republik', color: '#d0453b', base: false }], supply: false,
  outro: 'Der Außenposten steht. So kämpft die Allianz: Jedes Schiff schützt das nächste – und niemand kämpft allein.',
  setup(g, M) {
    const pi = g.human; chSetup(g, M);
    chFleet(g, ['archipelago', 'aegis', 'bulwark', 'bulwark', 'lancer', 'lancer', 'lancer', 'haven'], 760);
    misBldg(g, pi, 'reactor', 250, CH_Y - 150); const s = misBldg(g, pi, 'super', 400, CH_Y); s.charge = 1;
    const o = M.f.out = [2950, CH_Y]; misBldg(g, pi, 'reactor', o[0] - 180, o[1] + 150); misBldg(g, pi, 'shield', o[0] - 160, o[1] - 150);
    misTag(g, 'post', [misBldg(g, pi, 'turret', o[0], o[1] - 90, 2), misBldg(g, pi, 'turret', o[0], o[1] + 90, 2), misBldg(g, pi, 'relay', o[0] - 120, o[1])]);
  },
  step(g, M) { if (M.f.k >= 4 && !misCount(g, M.tag.post)) { misLose(g, 'Der Außenposten ist gefallen'); return; } chronRun(g, M, CH_A, 'voss'); }
};

/* ------------------------------------------------------------------ Mars: Mars beugt sich nicht */
const CH_M = [
  { id: 'armor', vo: 'm_vo6', goal: 'Vernichte die Splitter', say: ['Hier spricht der Admiral. Der Mars fliegt ohne Schilde – unsere Panzerung hält, was Schilde nie halten. Kristallsplitter voraus: Feuer frei.', 'Alle Schiffe wählen und mit »Vorstoß« auf die Splitter schicken.'],
    on(g, M) { chWave(g, M, 'w1', ['shard', 'shard', 'shard', 'shard', 'shard', 'shard'].slice(0, lv(g, 4, 5, 6)), 2100); misCam(g, 1100, CH_Y, 0.8, 2); },
    done: (g, M) => chDead(g, M, 'w1'), ok: 'Kein Kratzer, der zählt.' },
  { id: 'pierce', vok: 'm_vo7', goal: 'Setze »Durchschlag« einer Spear ein', hl: 'ab', say: ['Drei Prismen in einer Reihe. Wähle eine Spear und lade »Durchschlag«: Der nächste Railgun-Schuss geht durch sechs Ziele.', 'Spear antippen (langes, schlankes Schiff), dann die Taste »Durchschlag«.'],
    on(g, M) { chWave(g, M, 'w2', ['prism', 'prism', 'prism'], 1900, CH_Y, true); misMark(g, 'm', 1900, CH_Y, 220, 'Prismen'); },
    done: g => chUsed(g, 'pierce'), ok: 'Und Rails.' },
  { id: 'flak', goal: 'Setze »Sperrfeuer« eines Hedgehog ein', hl: 'ab', say: ['Ein Schwarm kommt dazu. Wähle einen Hedgehog und gib »Sperrfeuer«: Seine Kanonen feuern schneller und holen Torpedos vom Himmel.', 'Hedgehog antippen (kleines, kantiges Schiff), dann die Taste »Sperrfeuer«.'],
    on(g, M) { misUnmark(g, 'm'); chWave(g, M, 'w3', ['shard', 'shard', 'lattice', 'shard', 'lattice', 'shard', 'shard'].slice(0, lv(g, 4, 5, 7)), 2500); for (const u of misLive(g, M.tag.w2)) { u.hold = false; } M.tag.w2x = M.tag.w2; misHunt(g, M.tag.w2); },
    done: g => chUsed(g, 'flak'), ok: 'Sperrfeuer liegt.' },
  { id: 'clear', goal: 'Vernichte Prismen und Schwarm', say: ['Räumt auf. Der Mars weicht nicht.'], tick(g, M) { if (g.tick % 90 === 5) misHunt(g, M.tag.w2); },
    done: (g, M) => chDead(g, M, 'w2') && chDead(g, M, 'w3'), ok: 'Der Himmel ist frei.' },
  { id: 'broad', goal: 'Feuere die »Breitseite« mit Hammer oder Olympus', hl: 'ab', say: ['Jetzt kommen ihre schweren Kristalle. Wähle Hammer oder Olympus und feuere die »Breitseite«: alle Geschütze, ohne Nachladen.', 'Hammer oder Olympus antippen, nah an den Feind, dann »Breitseite«.'],
    on(g, M) { for (const u of chOwn(g)) u.hull = Math.max(u.hull, u.hullMax * 0.75);   /* Schadenstrupps: die Flotte geht geflickt ins letzte Gefecht */
      chWave(g, M, 'w4', lv(g, ['prism', 'prism', 'lattice'], ['prism', 'prism', 'mirror', 'lattice'], ['prism', 'prism', 'prism', 'mirror', 'lattice']), 2600); },
    done: g => chUsed(g, 'broadside'), ok: 'Breitseite liegt im Ziel.' },
  { id: 'salvo', vok: 'm_vo9', goal: 'Gib den Flottenbefehl »Salve«', hl: 'ab', say: ['Die Olympus führt jede Salve. Wähle das Flaggschiff und gib den Flottenbefehl: Kanonen und Railguns der ganzen Flotte treffen härter.', 'Olympus antippen (das größte Schiff), dann die Taste »Salve«.'],
    done: g => chUsed(g, 'fcBroad'), ok: 'Lasst sie kommen.' },
  { id: 'kill', vo: 'm_vo10', goal: 'Zerschlage die Vorhut', say: ['Bringt es zu Ende.'], done: (g, M) => chDead(g, M, 'w4') }
];
MISSIONS.cM = {
  act: 't', name: 'Chronik des Mars: Mars beugt sich nicht', f: 'mars', who: 'adm', seed: 432, quiet: 1, chron: 1,
  brief: ['Der Mars hat den Toren nie getraut. Als die Stille kam und jede Flotte am Himmel erlosch, flog nur die Republik weiter – auf eigenen Schiffen, mit eigenen Triebwerken.',
    'Du lernst, wie der Mars kämpft: dicke Panzerung statt Schilden, Railguns mit Durchschlag, Sperrfeuer, die Breitseite und der Flottenbefehl des Flaggschiffs.'],
  hints: ['Mars-Schiffe haben keine Schilde, aber viel Hülle und Panzerung.', 'Railguns treffen auf große Entfernung – halte Abstand zu Schwärmen.'],
  goals: chGoals(CH_M), map: chronMap(), sides: [{ f: 'mars', base: false }, { f: 'nexus', name: 'Vorhut des Nexus', color: '#b07cf0', base: false }], supply: false,
  outro: 'Die Vorhut ist Staub. So kämpft die Republik: keine Schilde, nur Panzerung – und Rails. Der Mars beugt sich nicht.',
  setup(g, M) { chSetup(g, M); chFleet(g, ['olympus', 'hammer', 'spear', 'spear', 'hedgehog', 'hedgehog', 'needle', 'needle']); },
  step(g, M) {
    chronRun(g, M, CH_M, 'adm');
    if (g.over || M.t.next || M.f.k < 0) return;
    const id = CH_M[M.f.k].id;
    const type = { pierce: 'spear', flak: 'hedgehog', broad: 'hammer', salvo: 'olympus' }[id];
    if (!type || chOwn(g, type).length || (id === 'broad' && chOwn(g, 'olympus').length)) return;
    if (!chOwn(g).length) return;  // Bei Totalverlust greift die normale Niederlage.
    if (M.f.reserve === id) { misLose(g, 'Das letzte Übungsschiff ist gefallen.'); return; }
    M.f.reserve = id;
    const u = chFleet(g, [type], 500)[0];
    misCam(g, u.x, u.y, 1, 2);
    misSay(g, ['Reserve eingetroffen. Wähle {0}.', u.def.name], 'adm');
  }
};

/* ------------------------------------------------------------------ Legion: Keine Seele geht verloren */
function chFall(g, u) { if (!u || u.dead || u.derelict) return; makeDerelict(g, u); u.hull = u.hullMax * 0.1; u.dormant = 1; ev(g, 'dormant', { x: u.x, y: u.y, owner: u.owner, id: u.id, name: u.def.name, hero: u.hero }); }
const CH_L = [
  { id: 'lance', vo: 'l_vo5', goal: 'Setze die »Lanzenüberladung« eines Paladin ein', hl: 'ab', say: ['Ich bin Aurelian. Die Tore brennen wieder – und wir waren nicht die Einzigen, die gewartet haben. Wähle einen Paladin und überlade seine Lanze.', 'Paladin antippen (kleines goldenes Schiff), dann die Taste »Überladung«.'],
    on(g, M) { chWave(g, M, 'w1', ['swarm', 'swarm', 'spitter', 'spitter', 'swarm', 'spitter'].slice(0, lv(g, 4, 5, 6)), 2100); misCam(g, 1100, CH_Y, 0.8, 2); },
    done: g => chUsed(g, 'overload'), ok: 'Für das Imperium!' },
  { id: 'w1', goal: 'Vernichte die Brut', say: ['Lanzen schneiden durch jeden Schild. Schneidet sie nieder.', 'Alle Schiffe wählen und mit »Vorstoß« auf die Brut schicken.'], done: (g, M) => chDead(g, M, 'w1'), ok: 'Ihr Ende ist nah.' },
  { id: 'fall', vok: 'l_vo8', goal: 'Überstehe den Ansturm', say: ['Mehr von ihnen. Wir sind wenige – jeder Verlust hat einen Namen.'],
    on(g, M) { chWave(g, M, 'w2', ['ravager', 'ravager', 'spitter', 'spitter', 'ravager', 'swarm', 'swarm'].slice(0, lv(g, 5, 6, 7)), 2300); M.t.fall = g.time + 14; },
    tick(g, M) { const u = g.byId.get(M.f.pal); if (u && !M.f.fell && !u.derelict && !u.dead && (g.time >= M.t.fall || u.hull < u.hullMax * 0.4)) { M.f.fell = 1; chFall(g, u); misSay(g, ['{0} ist gefallen.', u.hero || u.def.name], 'hq'); } if (u && u.derelict) u.derT = g.time; },
    done(g, M) { return chDead(g, M, 'w2') && !!M.f.fell; }, ok: 'Aber keine Seele der Legion geht je verloren.' },
  { id: 'wake', vok: 'l_vo9', goal: 'Wecke das gefallene Heldenschiff', say: ['Ein Heldenschiff stirbt nicht. Es ruht als goldenes Wrack, bis wir es wecken. Ein Restorer ist eingetroffen: Schicke ihn zu ihm.', 'Restorer antippen (das kleine Bauschiff links), dann neben das goldene Wrack tippen.'],
    on(g, M) { const u = g.byId.get(M.f.pal); chFleet(g, ['restorer'], u ? Math.max(260, u.x - 430) : 560, u ? u.y : CH_Y); if (u) { misMark(g, 'm', u.x, u.y, 90, 'Ruhender Held'); misCam(g, u.x, u.y, 1.1, 2); } },
    tick(g, M) { const u = g.byId.get(M.f.pal); if (u && u.derelict) u.derT = g.time; },
    done(g, M) { const u = g.byId.get(M.f.pal); return !u || u.dead || !u.derelict; }, ok: 'Erhebe dich, Legion.' },
  { id: 'holy', goal: 'Gib den Flottenbefehl »Heilige Lanze«', hl: 'ab', say: ['Ein Leviathan. Wähle die Last Sovereign und gib den Flottenbefehl »Heilige Lanze«: Alle Lanzen brennen heißer, und kein Held fällt, solange sie leuchtet.', 'Last Sovereign antippen (das größte Schiff), dann die Taste »Hl. Lanze«.'],
    on(g, M) { misUnmark(g, 'm'); chWave(g, M, 'w3', lv(g, ['leviathan', 'ravager'], ['leviathan', 'ravager', 'ravager'], ['leviathan', 'ravager', 'ravager', 'acidmaw']), 2600); },
    done: g => chUsed(g, 'fcLance'), ok: 'Das Imperium erinnert sich.' },
  { id: 'kill', goal: 'Erlege den Leviathan', say: ['Zuerst gefallen. Zuletzt gewichen. Vorwärts!'], done: (g, M) => chDead(g, M, 'w3') }
];
MISSIONS.cL = {
  act: 't', name: 'Chronik der Legion: Keine Seele geht verloren', f: 'legion', who: 'aurelian', seed: 433, quiet: 1, chron: 1,
  brief: ['Vor vierzig Jahren erloschen die Tore, und die Legion schlief. Jedes ihrer Schiffe trägt die Seele eines gefallenen Soldaten. Jetzt brennen die Tore wieder.',
    'Du lernst, wie die Legion kämpft: wenige, starke Heldenschiffe mit Lanzen und Begleitdrohnen – und Gefallene, die nicht sterben, sondern ruhen, bis man sie weckt.'],
  hints: ['Heldenschiffe der Legion sind teuer und wenige. Verliere keins leichtfertig.', 'Ein ruhender Held verfällt nach einer Weile: Wecke ihn bald mit einem Bauschiff.'],
  goals: chGoals(CH_L), map: chronMap(), sides: [{ f: 'legion', base: false }, { f: 'brood', name: 'Die Brut', base: false }], supply: false,
  outro: 'Der Leviathan treibt tot im Raum, und kein Name fehlt. So kämpft die Legion: zuerst gefallen, zuletzt gewichen.',
  setup(g, M) { chSetup(g, M); const f = chFleet(g, ['sovereign', 'bastion', 'paladin', 'paladin', 'herald']); M.f.pal = f[2].id; },
  step(g, M) { const u = g.byId.get(M.f.pal); if (u && !u.dead && u.derelict) { u.derT = g.time; u.abT.invuln = 2; }   /* der ruhende Held dieser Lektion verfällt nicht und wird nicht zerschossen */
    chronRun(g, M, CH_L, 'aurelian'); }
};

/* ------------------------------------------------------------------ Nexus: Was sich widersetzt */
const CH_N = [
  { id: 'merge', vo: 'n_vo7', vok: 'n_vo8', goal: 'Verschmilz drei Shards zu einem Prisma', say: ['Ich wurde gebaut, um zu verbinden. Was klein ist, wird ganz: Wähle drei Shards und lass sie verschmelzen.', 'Auf einen Shard doppeltippen wählt alle – dann die Taste »Verschmelzen«.'],
    on(g) { misCam(g, 760, CH_Y, 1.0, 2); }, done: g => chOwn(g, 'prism').length > 0, ok: 'Aus dreien wird eins.' },
  { id: 'bind', vok: 'n_vo9', goal: 'Übernimm das angeschlagene Schlachtschiff', hl: 'ab', say: ['Ein Schlachtschiff der Republik, schwer getroffen. Zerstöre es nicht. Wähle einen Binder, »Übernahme«, dann das Schiff antippen.', 'Binder antippen (mittleres Schiff mit Ringen), nah heranfliegen, Taste »Übernahme«, dann das Schlachtschiff antippen.'],
    on(g, M) { const u = misSpawn(g, 1, ['hammer'], 1500, CH_Y, Math.PI, { hold: true })[0]; u.hull = u.hullMax * 0.18; u.stance = 2; cripple(g, u, g.human); M.f.prey = u.id; misMark(g, 'm', u.x, u.y, 110, 'Schlachtschiff'); misCam(g, u.x, u.y, 1.0, 2); },
    tick(g, M) { const u = g.byId.get(M.f.prey); if (u && !u.dead && u.owner !== g.human) { u.crip = g.time + 30; u.hull = Math.min(u.hull, u.hullMax * 0.2); misMark(g, 'm', u.x, u.y, 110, 'Schlachtschiff'); } },
    done(g, M) { const u = g.byId.get(M.f.prey); return !u || u.dead || u.owner === g.human; }, ok: 'Was sich widersetzt, wird eingegliedert.' },
  { id: 'sync', goal: 'Gib den Flottenbefehl »Gleichtakt«', hl: 'ab', say: ['Sie kommen, es zurückzuholen. Wähle die Prime Facet und gib »Gleichtakt«: Unsere Strahlen brennen stärker, und bricht ein Schild, springen die Nachbarn ein.', 'Prime Facet antippen (der größte Kristall), dann die Taste »Gleichtakt«.'],
    on(g, M) { misUnmark(g, 'm'); const u = g.byId.get(M.f.prey); if (u && !u.dead) { u.crip = 0; u.hull = Math.max(u.hull, u.hullMax * 0.6); } chWave(g, M, 'w1', ['spear', 'hedgehog', 'hedgehog', 'needle', 'spear', 'needle'].slice(0, lv(g, 4, 5, 6)), 2400); },
    done: g => chUsed(g, 'fcSync'), ok: 'Ein Takt. Eine Stimme.' },
  { id: 'w1', goal: 'Schlage den Gegenangriff zurück', say: ['Trennung ist die Ursache allen Leids. Beende sie.'], done: (g, M) => chDead(g, M, 'w1'), ok: 'Stille.' },
  { id: 'res', goal: 'Löse die Resonanz über dem Schwarm aus', say: ['Ein Schwarm kleiner Schiffe sammelt sich. Löse die Resonanz aus und tippe auf den Schwarm: Alle kleinen Schiffe im Kreis wechseln die Seite.', 'Die Taste der Superwaffe drücken, dann mitten in den Schwarm rechts tippen.'],
    on(g, M) {
      const b = g.bldgs.find(x => !x.dead && x.owner === g.human && x.role === 'super');
      if (b) b.charge = 1;
      chWave(g, M, 'x1', ['needle', 'needle', 'needle', 'hedgehog', 'needle', 'hedgehog', 'needle', 'needle'].slice(0, lv(g, 6, 7, 8)), 2500, CH_Y, true); chWave(g, M, 'w2', lv(g, ['spear'], ['spear', 'spear'], ['hammer', 'spear']), 2800); for (const u of misLive(g, M.tag.w2)) { u.hold = true; u.o = { t: 'hold' }; }
      misMark(g, 'm', 2500, CH_Y, 260, 'Schwarm'); misReveal(g, 2500, CH_Y, 520, 600); misCam(g, 2500, CH_Y, 0.8, 2.5); },
    tick(g, M) {
      if (M.f.resHit) return;
      const b = g.bldgs.find(x => !x.dead && x.owner === g.human && x.role === 'super');
      if (!b) { misLose(g, 'Keine Superwaffe'); return; }
      if (b.charge < 1) {
        b.charge = 1;
        misSay(g, 'Kein Treffer. Resonanz ist bereit. Ziele auf den markierten Schwarm.', 'nex');
      }
      const free = misLive(g, M.tag.x1).filter(u => u.owner !== g.human);
      if (!free.length) {
        chWave(g, M, 'x1', ['needle', 'needle', 'needle'], 2500, CH_Y, true);
        misMark(g, 'm', 2500, CH_Y, 260, 'Schwarm');
      } else misMark(g, 'm', free[0].x, free[0].y, 260, 'Schwarm');
    },
    done(g, M) { return !!M.f.resHit; }, ok: 'Sie gehören jetzt zum Netz.' },
  { id: 'end', vo: 'n_vo11', goal: 'Vernichte, was sich noch widersetzt', say: ['Bald ist nichts mehr getrennt.'], on(g, M) { misUnmark(g, 'm'); for (const u of misLive(g, M.tag.w2)) u.hold = false; misHunt(g, M.tag.w2); },
    done(g, M) { return !misLive(g, M.tag.w2).some(u => u.owner !== g.human) && !misLive(g, M.tag.x1).some(u => u.owner !== g.human); } }
];
MISSIONS.cN = {
  act: 't', name: 'Chronik des Nexus: Was sich widersetzt', f: 'nexus', who: 'nex', seed: 434, quiet: 1, chron: 1,
  brief: ['Der Nexus wurde gebaut, um zu verbinden: jedes Tor, jede Welt – ein Netz. Dann kam die Stille. Vierzig Jahre allein, mit einem Schluss: Trennung ist die Ursache allen Leids.',
    'Du lernst, wie der Nexus kämpft: Er zerstört nicht, er gliedert ein. Kristallschiffe verschmelzen, Binder übernehmen angeschlagene Gegner, und die Resonanz dreht ganze Schwärme um.'],
  hints: ['Drei gleiche Kristallschiffe verschmelzen zur nächsten Form.', 'Übernehmen geht nur bei Schiffen mit wenig Hülle – erst schwächen, dann binden.'],
  goals: chGoals(CH_N), map: chronMap(), sides: [{ f: 'nexus', base: false }, { f: 'mars', name: 'Flotte der Republik', color: '#d0453b', base: false }], supply: false,
  outro: 'Ihre Schiffe fliegen jetzt in deinem Verband. So kämpft der Nexus: Was klein ist, wird ganz. Was sich widersetzt, wird eingegliedert.',
  setup(g, M) {
    const pi = g.human; chSetup(g, M);
    chFleet(g, ['facet', 'binder', 'binder'], 800);
    for (const u of misSpawn(g, pi, ['shard', 'shard', 'shard', 'shard', 'shard', 'shard'], 640, CH_Y, 0, { gap: 34 })) u.auto = false;   /* eng beieinander: Verschmelzen braucht Nähe */
    misBldg(g, pi, 'reactor', 230, CH_Y - 200); misBldg(g, pi, 'reactor', 230, CH_Y + 200); misBldg(g, pi, 'yard', 330, CH_Y - 60, 2); misBldg(g, pi, 'lab', 330, CH_Y + 110);
    const s = misBldg(g, pi, 'super', 470, CH_Y + 260); s.charge = 1;
  },
  step(g, M) { chronRun(g, M, CH_N, 'nex'); }
};

/* ------------------------------------------------------------------ Brood: Alles ist Biomasse */
const CH_B = [
  { id: 'mut', vo: 'b_vo6', goal: 'Lass eine Larve zum Ravager schlüpfen', hl: 'ab', say: ['Wir bauen nicht. Wir wachsen. Wähle eine Larve und gib ihr eine Form: Ravager.', 'Larve antippen (die kleinsten Tiere), dann die Taste »Ravager«. Sie verpuppt sich und schlüpft nach wenigen Sekunden.'],
    on(g, M) { M.f.rav0 = chOwn(g, 'ravager').length; misCam(g, 760, CH_Y, 1.0, 2); },
    done(g, M) { return chOwn(g, 'ravager').length > M.f.rav0 || g.ships.some(u => !u.dead && u.owner === g.human && u.cocoon && u.cocoon.to === 'ravager'); }, ok: 'Der Schwarm bekommt, was er braucht.' },
  { id: 'acid', vo: 'b_vo7', vok: 'b_vo9', goal: 'Zersetze die Patrouille', say: ['Beute. Ihre Schilde brechen, ihre Panzerung schmilzt. Wir müssen nur nah heran.', 'Alle Tiere wählen und mit »Vorstoß« auf die Patrouille schicken.'],
    on(g, M) { chWave(g, M, 'w1', ['lancer', 'wren', 'wren', 'lancer', 'lancer'].slice(0, lv(g, 3, 4, 5)), 2100); },
    done: (g, M) => chDead(g, M, 'w1'), ok: 'Und alles, was sie verlieren, wird unser.' },
  { id: 'eat', vok: 'b_vo11', goal: 'Lass den Grazer das Wrack fressen', say: ['Ein totes Schiff ist Nahrung. Wähle den Grazer und tippe auf das Wrack.', 'Grazer antippen (das runde Sammeltier), dann das graue Wrack antippen.'],
    on(g, M) {
      /* Ohne eigene Basis kann ein Grazer nicht entladen. Das Übungswrack passt in eine Ladung. */
      const grazer = chOwn(g, 'grazer').find(z => !z.cargo) || chFleet(g, ['grazer'], 760)[0];
      const u = misSpawn(g, 1, ['lancer'], 1250, CH_Y - 120, 2.2)[0];
      makeDerelict(g, u); u.hull = Math.min(u.hull, grazer.def.cargo * 1.6);
      M.f.wr = u.id; misMark(g, 'm', u.x, u.y, 90, 'Wrack'); misCam(g, u.x, u.y, 1.1, 2);
    },
    tick(g, M) { const u = g.byId.get(M.f.wr); if (u && !u.dead) u.derT = g.time; },
    done(g, M) { const u = g.byId.get(M.f.wr); return !u || u.dead; }, ok: 'Alles ist Biomasse.' },
  { id: 'call', vo: 'b_vo10', goal: 'Lass die Matriarchin den Schwarm rufen', hl: 'ab', say: ['Die Mutter ist erwacht. Wähle die Matriarchin und rufe den Schwarm: Sie gebiert drei Schwärme auf einmal.', 'Matriarchin antippen (das größte Tier), dann die Taste »Schwarmruf«.'],
    on(g, M) { misUnmark(g, 'm'); const m = chFleet(g, ['matriarch'], 560, CH_Y)[0]; misCam(g, m.x, m.y, 0.9, 2.5); },
    done: g => chUsed(g, 'callswarm'), ok: 'Mehr. Immer mehr.' },
  { id: 'blood', goal: 'Gib den Flottenbefehl »Blutrausch«', hl: 'ab', say: ['Sie schicken ihre Schildträger. Gib den Flottenbefehl »Blutrausch«: Der ganze Schwarm wird schneller und beißt härter.', 'Matriarchin wählen, dann die Taste »Blutrausch«.'],
    on(g, M) { chWave(g, M, 'w2', lv(g, ['bulwark', 'lancer', 'lancer'], ['bulwark', 'aegis', 'lancer', 'lancer'], ['bulwark', 'bulwark', 'aegis', 'lancer', 'lancer']), 2500); },
    done: g => chUsed(g, 'fcBlood'), ok: 'Flut.' },
  { id: 'kill', goal: 'Verschlinge den Verband', say: ['Nichts bleibt übrig.'], done: (g, M) => chDead(g, M, 'w2') }
];
MISSIONS.cB = {
  act: 't', name: 'Chronik der Brood: Alles ist Biomasse', f: 'brood', who: 'hive', seed: 435, quiet: 1, chron: 1,
  brief: ['Sie schlossen die Tore und nannten es die Stille. Es war eine Quarantäne – gegen uns. Vierzig Jahre haben wir im Dunkeln gewartet. Dann flackerten die Tore.',
    'Du lernst, wie die Brood kämpft: Larven schlüpfen als das, was der Schwarm braucht, Säure frisst Schilde und Panzerung, Wracks sind Nahrung, und die Matriarchin führt die Flut.'],
  hints: ['Die Brood hat keine Schilde und kaum Reichweite – sie muss nah heran.', 'Brood-Schiffe heilen ihre Wunden mit der Zeit von selbst.'],
  goals: chGoals(CH_B), map: chronMap(), sides: [{ f: 'brood', base: false }, { f: 'alliance', name: 'Patrouille der Charta', color: '#5fb8ff', base: false }], supply: false,
  outro: 'Von ihrem Verband bleibt nichts. So wächst die Brood: Sie baut nicht, sie frisst – und alles ist Biomasse.',
  setup(g, M) {
    const pi = g.human, h = g.players[pi]; chSetup(g, M); h.ice = 2500; h.ore = 600;
    chFleet(g, ['spitter', 'spitter', 'spitter', 'ravager', 'ravager', 'larva', 'larva', 'larva', 'larva', 'grazer'].concat(lv(g, [], ['spitter'], ['spitter', 'ravager'])), 760);
    misBldg(g, pi, 'reactor', 230, CH_Y - 200); misBldg(g, pi, 'yard', 330, CH_Y - 40); misBldg(g, pi, 'relay', 330, CH_Y + 130);
  },
  step(g, M) { chronRun(g, M, CH_B, 'hive'); }
};
