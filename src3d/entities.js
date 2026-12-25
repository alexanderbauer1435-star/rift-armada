/* =====================================================================
   Rift Armada 3D – Schiffe, Stationen, Wracks, Bauvorschau.
   Schiffe werden INSTANZIERT: je (Typ, Spielerfarbe) ein gebackenes Vorlagenmodell (bake, Sprites liegend);
   jedes sichtbare Mesh der Vorlage bekommt ein InstancedMesh je Variante (normal | wreck für Wracks/Derelicts),
   dessen Instanzmatrizen jeden Frame aus Schiffslage × Knotenlage der Vorlage entstehen. animate() läuft einmal
   je Vorlage (alle Schiffe eines Typs drehen Antennen im Gleichtakt – unauffällig), Triebwerksflammen skalieren
   je Instanz mit v / speed, Positionslichter blinken über die Sichtbarkeit des Vorlagenknotens. Hunderte Jäger
   kosten so dieselben Draw-Calls wie ein einzelner. Je Instanz eine Farbe (instanceColor): Treffer blitzen auf,
   Ionennebel flackert violett, Säure grünlich, Ruhende golden, Wracks verblassen ins Dunkel.
   Stationen sind Einzelmodelle (gebacken, Sprites zur Kamera), neu gebaut bei Stufe/Rolle/Farbe/Bauzustand.
   Bau: Variante »ghost« (halbdurchsichtig, Teamfarbe), Y-Skalierung mit prog, Ring am Boden. Geschützköpfe
   (userData.aim) folgen aimA, Superwaffe über setCharge, Werft zeigt das entstehende Schiff im Bauplatz (berth)
   mit Deckkraft 0,15 + 0,6·qp. Andockplätze bleiben leer (die Frachter stehen als echte Schiffe daneben).
   Zustände (Spec): derelict dunkel ohne Flammen, dormant golden, invuln goldener Ring, dome Schildkuppel
   (Ellipsoid, Fresnel), marked/truce/para/boarding als Marker aus overlay.js. Rauch ab 60 % Schaden und Funken
   ab 30 % kommen über effects.spawn (falls vorhanden). Das Spiel wird nie beschrieben.
   ===================================================================== */
import * as THREE from 'three';
import { BUILD, BUILDB, mats, animate, bake, keepFor, flameTime, applyAim, applyCharge, farGeometry, farMaterial, cloneMat, cloneStation, decimateGeometry } from './models/kit.js';
import { aperture61,tools61 } from './models/profile61.js';
import SDATA from './models/stations.json';
import SHIPJ from './models/ships.json';
import { S, CAM_DIR, FOV, releaseTree, warmPrograms } from './scene.js';
import { inView, CAM } from './camera.js';
import { ring, disc, line } from './overlay.js';

/* Fernmodelle (ein Mesh mit Vertexfarben + Flammen) unterhalb dieser Zoomstufen, je Detailstufe */
const FAR_SHIP = [1.6, 1.05, 0.8], FAR_STATION = [1.2, 0.85, 0.7];
const TAU = Math.PI * 2;
const PT = { x: 0, y: 0 }, GL = [0, 0, 0];
const E = { born: new Map(), now: 0, tpl: new Map(), sets: new Map(), stations: new Map(), prev: new Map(), domes: [], domeN: 0, domeMat: null, ghost: new Map(), ghostCur: [], gin: [], gout: new Map(), lch: new Map(), land: [], yd: new Map(), jolt: new Map(), wdie: new Map(), ruins: new Map(), fx: null, pcol: null, root: null };
const M4 = new THREE.Matrix4(), M4b = new THREE.Matrix4(), POS = new THREE.Vector3(), SCL = new THREE.Vector3(1, 1, 1), EUL = new THREE.Euler(0, 0, 0, 'YZX'), QUAT = new THREE.Quaternion(), COL = new THREE.Color();
const WHITE = new THREE.Color(1, 1, 1), TINT = { ion: new THREE.Color(), acid: new THREE.Color(0.75, 1.05, 0.6), gold: new THREE.Color(1.15, 1.0, 0.7) };
export function setEffects(fx) { E.fx = fx; }
const FP = [0, 0, 1];
/* Fassung 24: Verkehr in der Basis – kleine Pendelshuttles fliegen in flachen Bögen zwischen fertigen eigenen Stationen
   (je Spieler bis zu 6, Zahl wächst mit der Basis). Rein optisch, zwei Instanz-Meshes (Rumpf in Teamfarbe, Leuchtpunkt). */
const TR = { body: null, glow: null, list: [], cap: 64, M: new THREE.Matrix4(), Q: new THREE.Quaternion(), P: new THREE.Vector3(), S: new THREE.Vector3(1, 1, 1), C: new THREE.Color(), up: new THREE.Vector3(0, 1, 0), e: new THREE.Euler() };
function trafficInit() {
  const g = new THREE.BoxGeometry(2.4, 1.3, 5.2); g.translate(0, 0, 0.4); const nose = new THREE.ConeGeometry(1.0, 2.2, 6).rotateX(Math.PI / 2).translate(0, 0, 3.9);
  const geo = mergeTwo(g, nose);
  TR.body = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: '#c9d2dc', metalness: 0.5, roughness: 0.45, emissive: '#223344', emissiveIntensity: 0.4 }), TR.cap);
  TR.glow = new THREE.InstancedMesh(new THREE.SphereGeometry(0.9, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), TR.cap);
  for (const m of [TR.body, TR.glow]) { m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, TR.C.set('#ffffff')); E.root.add(m); }
}
function mergeTwo(a, b) {
  const ga = a.toNonIndexed(), gb = b.toNonIndexed(), out = new THREE.BufferGeometry();
  for (const k of ['position', 'normal']) { const A = ga.attributes[k].array, B = gb.attributes[k].array, C = new Float32Array(A.length + B.length); C.set(A); C.set(B, A.length); out.setAttribute(k, new THREE.BufferAttribute(C, 3)); }
  return out;
}
function traffic(g, dt, seen, pcol) {
  if (!TR.body) trafficInit();
  if (!TR.body.parent) { E.root.add(TR.body); E.root.add(TR.glow); }
  /* fertige Stationen je Spieler */
  const by = new Map();
  for (const b of g.bldgs) { if (b.dead || !b.done || !seen(b.x,b.y) || b.role === 'wall' || b.role === 'turret' || b.owner < 0) continue; let a = by.get(b.owner); if (!a) by.set(b.owner, a = []); a.push(b); }
  for (const [o, arr] of by) {
    if (arr.length < 2) continue;
    const want = Math.min(6, Math.floor(arr.length / 2)), have = TR.list.reduce((n, s) => n + (s.o === o ? 1 : 0), 0);
    if (have < want && TR.list.length < TR.cap && Math.random() < dt * 0.8) {
      const a = arr[Math.random() * arr.length | 0]; let b = arr[Math.random() * arr.length | 0];
      if (a !== b && Math.hypot(a.x - b.x, a.y - b.y) < 1300) { const d = Math.hypot(a.x - b.x, a.y - b.y); TR.list.push({ o, a: a.id, b: b.id, ax: a.x, ay: a.y, bx: b.x, by: b.y, ra: a.def.r * 0.7, rb: b.def.r * 0.7, t: 0, dur: Math.max(4, d / 42), side: Math.random() < 0.5 ? -1 : 1 }); }
    }
  }
  let n = 0;
  for (let i = TR.list.length - 1; i >= 0; i--) {
    const s = TR.list[i]; s.t += dt;
    const A = g.byId && g.byId.get(s.a), B = g.byId && g.byId.get(s.b);
    if (s.t >= s.dur || !A || !B || A.dead || B.dead || !seen(A.x,A.y) || !seen(B.x,B.y)) { TR.list.splice(i, 1); continue; }
    const k = s.t / s.dur, e = k * k * (3 - 2 * k), dx = s.bx - s.ax, dy = s.by - s.ay, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
    const x0 = s.ax + ux * s.ra, y0 = s.ay + uy * s.ra, x1 = s.bx - ux * s.rb, y1 = s.by - uy * s.rb, bow = Math.sin(Math.PI * e) * L * 0.18 * s.side;
    const x = x0 + (x1 - x0) * e - uy * bow, y = y0 + (y1 - y0) * e + ux * bow, h = 10 + Math.sin(Math.PI * e) * 22;
    if (!seen(x, y) || !inView(x, y, 10, 5)) continue;
    const de = 0.01, e2 = Math.min(1, e + de), bow2 = Math.sin(Math.PI * e2) * L * 0.18 * s.side, nx = x0 + (x1 - x0) * e2 - uy * bow2 - x, ny = y0 + (y1 - y0) * e2 + ux * bow2 - y;
    TR.e.set(0, Math.atan2(nx, ny), 0); TR.Q.setFromEuler(TR.e); TR.P.set(x, h, y); TR.S.setScalar(Math.min(1, k * 8, (1 - k) * 8) * 0.9 + 0.1);
    TR.M.compose(TR.P, TR.Q, TR.S); TR.body.setMatrixAt(n, TR.M); TR.C.set(pcol(s.o)).lerp(WHITE, 0.55); TR.body.setColorAt(n, TR.C);
    TR.P.set(x - Math.sin(TR.e.y) * 2.8, h, y - Math.cos(TR.e.y) * 2.8); TR.S.setScalar(0.8 + 0.3 * Math.random()); TR.M.compose(TR.P, TR.Q, TR.S); TR.glow.setMatrixAt(n, TR.M); TR.C.set(pcol(s.o)).multiplyScalar(2.2); TR.glow.setColorAt(n, TR.C);
    n++;
  }
  for (const m of [TR.body, TR.glow]) { m.count = n; m.visible = n > 0; if (n) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } }
}
/* Fassung 24: Ereignisse für die Modelle (Einsprung frisch gebauter Schiffe) */
export function shipEvent(e, g) {
  // Den Bruch bereits beim Abschuss starten. Ein späterer Kameraschwenk
  // darf den Untergang nicht erneut von vorne abspielen.
  if (e.t === 'die' && e.big && !e.quiet && e.id !== undefined) E.wdie.set(e.id,E.now);
  if (e.t === 'shot' && e.sid !== undefined && (e.kind==='rail' || (e.kind==='kin' && e.big))) {
    const pv=E.prev.get(e.sid);
    if(pv && Number.isFinite(e.ang)) {
      // Mehrere Rohre einer Salve erzeugen zusammen einen begrenzten Impuls.
      if (pv.kickAt===undefined || E.now-pv.kickAt>.085 || (e.kind==='rail' && !pv.heavyKick)) {
        pv.kickAt=E.now; pv.kickA=e.ang; pv.heavyKick=e.kind==='rail';
      }
    }
    return;
  }
  /* Fassung 38: Trefferwucht – schwere Treffer stoßen das Schiff kurz in Schussrichtung und lassen es rollen */
  if (e.t === 'hit') {
    if (e.tid !== undefined && (e.kind === 'rail' || e.kind === 'torp' || e.kind === 'kin')) { const k = (e.kind === 'rail' ? 1 : e.kind === 'torp' ? 0.85 : 0.3) * (e.sh ? 0.5 : 1), j = E.jolt.get(e.tid); if (!j || E.now - j.t0 > 0.12 || k > j.k) E.jolt.set(e.tid, { t0: E.now, ax: Math.cos(e.ang || 0), ay: Math.sin(e.ang || 0), k }); }
    return;
  }
  if (e.id === undefined) return;
  if (e.t === 'ready') {
    /* Fassung 38: aus der Werft – das Schiff gleitet aus dem Bauplatz (Lage, Richtung und Größe des Modells im Dock) */
    const st = e.yard !== undefined ? E.stations.get(e.yard) : null, def = shipDef(e.type);
    if (st && st.berth && st.m && st.m.visible && st.berthM && def) {
      st.berthM.updateMatrixWorld(true); st.berthM.getWorldPosition(V3); const bx = V3.x, bh = V3.y, by = V3.z;
      V3.set(0, 0, 1).transformDirection(st.berthM.matrixWorld);
      E.yd.set(e.id, { t0: E.now, bx, by, bh, ba: Math.atan2(V3.z, V3.x), k: Math.min(1, (st.berthLen || def.len) / def.len) });
    } else E.born.set(e.id, E.now);
    return;
  }

  /* Fassung 37: Jäger starten aus dem Hangar (klein und hell aus dem Heck) und landen (fliegen hinein und schrumpfen) */
  if (e.t === 'launch') { E.lch.set(e.id, g ? g.time : 0); return; }
  if (e.t === 'land') { if (E.land.length < 30) E.land.push({ type: e.type, owner: e.owner, x: e.x, y: e.y, ang: e.ang || 0, bx: e.bx, by: e.by, par: e.par, t0: g ? g.time : 0 }); return; }
  /* Fassung 36: Tordurchflug. Eintritt: ein Abbild fliegt am alten Ort weiter und taucht Bug voran durch die Torebene ein
     (der Teil hinter der Ebene wird verworfen, die Kante glüht in der Torfarbe). Austritt: das Schiff schiebt sich Bug voran
     aus der Ebene des Gegentors und läuft auf seinen Platz aus. Die Triebwerksspur beginnt neu. Zeit = Spielzeit (Pause
     und Zeitraffer gelten auch hier). */
  if (e.t === 'jump' && e.gate) {
    const pv = E.prev.get(e.id), gt = g ? g.time : 0; if (pv && pv.tr) pv.tr.n = 0;
    if (e.from) { if (E.gin.length < 40) E.gin.push({ id: e.id, x: e.x, y: e.y, ang: e.ang || 0, v: e.v || 0, gx: e.gx, gy: e.gy, mode: e.mode, t0: gt }); }
    else E.gout.set(e.id, { t0: gt, gx: e.gx, gy: e.gy, ang: e.ang || 0, mode: e.mode });
  }
}
/* Fassung 37: Steuerdüsen mittlerer und großer Schiffe. Ändert sich die Drehrate (Drehung einleiten oder abfangen),
   stoßen Bug und Heck kurz Gas zu entgegengesetzten Seiten aus; beim Bremsen arbeiten die Bugdüsen nach vorn.
   Farbe je Volk, die Brood (Lebewesen) hat keine. Takt aus der Spielzeit der Simulation (u.av, u.v je Runde). */
const RCS_COL = { alliance: '#e6f6ff', mars: '#fff0dc', legion: '#fff6dc', nexus: '#ead6ff', guardian: '#dcfff0' };
function rcsStep(pv, u, def, t, dt, va, hy) {
  const hex = RCS_COL[def.f]; if (!hex) return;
  const av = u.av || 0, dAv = av - (pv.avL === undefined ? av : pv.avL); pv.avL = av;
  if (Math.abs(dAv) > 0.012) { if (!pv.rcsA) pv.rcsA = { s: 0, until: 0 }; pv.rcsA.s = Math.sign(dAv); pv.rcsA.until = t + 0.22; }   /* Drehrate hat sich in dieser Runde spürbar geändert */
  const dv = u.v - (pv.vL === undefined ? u.v : pv.vL); pv.vL = u.v;
  if (dv < -def.accel * 0.02) {
    pv.rcsB = t + .22;
    pv.brake = Math.max(pv.brake || 0, Math.min(1,-dv/Math.max(.01,def.accel*.07)));
  }
  pv.brake = Math.max(0,(pv.brake || 0)-dt*2.1);
  if (!dt) return;
  if (t - (pv.rcsT || 0) < 0.075) return;
  const fx = Math.cos(va), fy = Math.sin(va), px = -fy, py = fx, L = def.len, w = Math.max(def.r * 0.42, L * 0.12), s = 1.8 + L * 0.04, ve = 26 + L * 0.25, ux = fx * u.v, uy = fy * u.v;
  let did = false;
  if (pv.rcsA && t < pv.rcsA.until) {
    const sg = pv.rcsA.s, bx = u.x + fx * L * 0.4, by = u.y + fy * L * 0.4, sx = u.x - fx * L * 0.38, sy = u.y - fy * L * 0.38;
    E.fx.rcs(bx - px * sg * w, hy + 0.6, by - py * sg * w, ux - px * sg * ve, uy - py * sg * ve, s, hex);   /* Bug: Ausstoß gegen die Drehrichtung */
    E.fx.rcs(sx + px * sg * w, hy + 0.6, sy + py * sg * w, ux + px * sg * ve, uy + py * sg * ve, s, hex);   /* Heck: zur anderen Seite */
    did = true;
  }
  if (pv.rcsB && t < pv.rcsB) {
    for (const k of [-1, 1]) { const bx = u.x + fx * L * 0.44 + px * k * w * 0.6, by = u.y + fy * L * 0.44 + py * k * w * 0.6; E.fx.rcs(bx, hy + 0.4, by, ux + (fx * 0.85 + px * k * 0.35) * ve, uy + (fy * 0.85 + py * k * 0.35) * ve, s * (.9 + pv.brake*.85), hex); }
    did = true;
  }
  if (did) pv.rcsT = t;
}
const CHG = { rail: [0.75, 0.9, 1.3], torp: [1.3, 0.75, 0.35], art: [1.3, 0.75, 0.35], kin: [1.25, 0.95, 0.55] };   /* Farben fürs Aufladen */
const GATE_CUT = { bridge: 2, lock: 3, lance: 4 }, GV = { k: 1, x: 0, y: 0, owner: 0, abT: null, ion: 0 };
/* Schräglage je Klasse: [Stärke je rad/s Drehung, Höchstwert, Nachführung je s] */
const RK_L = [0.32, 0.2, 2.2], RK_M = [0.26, 0.3, 3.5], RK_F = [0.12, 0.4, 6], RK_S = [0.22, 0.4, 6];

export function initEntities() {
  E.root = new THREE.Group(); E.root.name = 'entities'; S.scene.add(E.root);
  E.domeMat = new THREE.ShaderMaterial({
    uniforms: { uCol: { value: new THREE.Color('#8fe3ff') }, uT: { value: 0 } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 uCol; uniform float uT; varying vec3 vN; varying vec3 vV; void main() { float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.5); float a = 0.05 + 0.55 * f + 0.06 * sin(uT * 6.0); gl_FragColor = vec4(uCol * (0.6 + 0.8 * f), a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
  });
}

/* ------------------------------------------------------------ Materialvarianten (zwischengespeichert je Material) */
const VAR = new WeakMap();
function variant(m, kind, tint) {
  const key = kind + (tint ? '|' + tint : ''); let byKind = VAR.get(m); if (!byKind) VAR.set(m, byKind = {});
  if (byKind[key]) return byKind[key];
  const c = cloneMat(m);
  /* 'inst': eigener Klon für InstancedMesh – teilen sich Instanz- und Einzel-Meshes ein Material, prüft three.js bei
     jedem Wechsel das Shaderprogramm neu (getParameters/getProgram je Bild) */
  if (kind === 'inst') { if (!(c.userData && c.userData.isFlame)) dmgPatch(c); byKind[key] = c; return c; }
  if (kind === 'wreck') {
    if (c.color) c.color.multiplyScalar(c.isMeshBasicMaterial ? 0.12 : 0.4);
    if (c.emissiveIntensity !== undefined) c.emissiveIntensity *= 0.08;
    if (c.vertexColors && c.isMeshBasicMaterial) c.color.setScalar(0.12);
    c.metalness = c.metalness !== undefined ? Math.min(c.metalness, 0.5) : undefined; if (c.roughness !== undefined) c.roughness = Math.max(c.roughness, 0.7);
  } else if (kind === 'ghost') {
    c.transparent = true; c.opacity = 0.5; c.depthWrite = false;
    if (tint && c.color) { COL.set(tint); c.color.lerp(COL, 0.55); }
    if (c.emissive && tint) { c.emissive.set(tint); c.emissiveIntensity = 0.3; }
  }
  byKind[key] = c; return c;
}
/* Fassung 24: Schadensbild je Instanz (iDmg 0…1 = Stufe/4) und Zerbrechen (iCut = Seite, Mitte x/z, Kurs).
   Rauchschwarze Flecken wachsen mit der Stufe (Rauschen im Teilraum, wandert also mit dem Schiff), ab Stufe 2 glühende
   Risse an den Fleckrändern, ab Stufe 3 flackern die Lichter; iCut ≠ 0 verwirft die andere Schiffshälfte mit gezackter,
   glühender Bruchkante. Kein zusätzlicher Zeichenaufruf: nur Instanzattribute. */
const DMG_T = { value: 0 }, PROTO_OBC = THREE.Material.prototype.onBeforeCompile;
const DMG_GLSL = 'uniform float uT; varying float vDmg; varying vec4 vCut; varying vec3 vDP; varying vec2 vWP;\n' +
  'float dHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }\n' +
  'float dNoise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(dHash(i), dHash(i + vec3(1.0, 0.0, 0.0)), f.x), mix(dHash(i + vec3(0.0, 1.0, 0.0)), dHash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y), mix(mix(dHash(i + vec3(0.0, 0.0, 1.0)), dHash(i + vec3(1.0, 0.0, 1.0)), f.x), mix(dHash(i + vec3(0.0, 1.0, 1.0)), dHash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z); }\n';
function dmgPatch(c) {
  const prev = c.onBeforeCompile, base = prev !== PROTO_OBC && c.customProgramCacheKey ? c.customProgramCacheKey() : '', std = !!c.isMeshStandardMaterial;
  /* Positionslichter (rot/grün, MeshBasic): blinken je Schiff versetzt (Phase aus der Instanznummer) */
  const k = c.color, nav = !std && k && ((k.r > 2.5 && k.g < 1.2 && k.b < 1.2) || (k.g > 2.5 && k.r < 1.2 && k.b < 1.8));
  c.onBeforeCompile = function (sh, r) {
    if (prev !== PROTO_OBC) prev.call(this, sh, r);
    sh.uniforms.uT = DMG_T;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vDmg; varying vec4 vCut; varying vec3 vDP; varying vec2 vWP; varying float vPh;\n#ifdef USE_INSTANCING\nattribute float iDmg; attribute vec4 iCut; attribute vec4 tAim; attribute vec3 iAim; attribute vec3 iWav;\nfloat tAimA() { if (iAim.z < 0.001 || tAim.x < 0.5) return 0.0; return (mod(iAim.x - tAim.w + 3.14159265, 6.2831853) - 3.14159265) * iAim.z; }\n#endif')
      /* Fassung 37: Geschütztürme je Instanz zum Ziel drehen (um die senkrechte Achse durch ihren Drehpunkt), Rückstoß entlang des Rohrs */
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n#ifdef USE_INSTANCING\n{ float tA = tAimA(); if (tA != 0.0) { float c = cos(tA), s = sin(tA); objectNormal = vec3(c * objectNormal.x + s * objectNormal.z, objectNormal.y, -s * objectNormal.x + c * objectNormal.z); } }\n#endif')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\nif (tAim.x > 0.5 && iAim.z > 0.001) { float tA = tAimA(), c = cos(tA), s = sin(tA); vec2 d = transformed.xz - tAim.yz; transformed.xz = tAim.yz + vec2(c * d.x + s * d.y, -s * d.x + c * d.y); float ry = tAim.w + tA; transformed.xz -= vec2(sin(ry), cos(ry)) * iAim.y; }\nif (iWav.x > 0.0) { float wz = transformed.z * iWav.y, ws = clamp(0.5 - wz, 0.0, 1.0); transformed.x += sin(iWav.z - wz * 7.0) * iWav.x * (0.12 + ws * ws * 1.6); }\n#endif')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvDP = position; vDmg = 0.0; vCut = vec4(0.0); vWP = vec2(0.0); vPh = fract(float(gl_InstanceID) * 0.618034);\n#ifdef USE_INSTANCING\nvDmg = iDmg; vCut = iCut; vWP = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xz;\n#endif');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vPh;\n' + DMG_GLSL)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nfloat dCutE = 0.0; vec3 dCutC = vec3(1.3, 0.38, 0.08);\nif (vCut.x != 0.0) { float cm = abs(vCut.x), pm = step(1.5, cm); float dd = dot(vWP - vCut.yz, vec2(cos(vCut.w), sin(vCut.w))) * sign(vCut.x) + (dNoise(vDP * mix(0.22, 0.45, pm)) - 0.5) * mix(9.0, 2.5, pm); if (dd < 0.0) discard; dCutE = (1.0 - smoothstep(0.0, mix(3.5, 7.0, pm), dd)) * mix(1.0, 1.6, pm); if (pm > 0.5) dCutC = cm < 2.5 ? vec3(0.55, 1.15, 1.6) : cm < 3.5 ? vec3(1.5, 0.95, 0.35) : vec3(1.6, 0.45, 0.35); }')
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat dMask = 0.0, dCrack = 0.0;\nif (vDmg > 0.01) { float dN = dNoise(vDP * 0.06) * 0.7 + dNoise(vDP * 0.19) * 0.3; float th = 1.0 - vDmg * 0.72; dMask = smoothstep(th, th + 0.07, dN); diffuseColor.rgb *= 1.0 - dMask * 0.74; dCrack = (1.0 - smoothstep(0.0, 0.022, abs(dN - th - 0.012))) * smoothstep(0.4, 0.5, vDmg) * (0.65 + 0.35 * sin(uT * 4.0 + vDP.x * 0.4 + vDP.z * 0.3)); }' +
        (nav ? '\ndiffuseColor.rgb *= 0.12 + 0.88 * step(0.62, fract(uT * 0.85 + vPh));' : '') + (std ? '' : '\ndiffuseColor.rgb *= mix(1.0, step(0.32, fract(sin(floor(uT * 11.0) + vDP.x * 0.13 + vDP.z * 0.07) * 43758.5)) * 0.9 + 0.1, smoothstep(0.7, 0.95, vDmg));\ndiffuseColor.rgb += vec3(1.3, 0.38, 0.08) * dCrack * vDmg + dCutC * dCutE * 0.9;'));
    if (std) sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.3, 0.05) * (dCrack * vDmg * 2.0 + dMask * smoothstep(0.7, 1.0, vDmg) * 0.12 * (0.6 + 0.4 * sin(uT * 2.3 + vDP.y))) + dCutC * dCutE * 1.1;');
  };
  c.customProgramCacheKey = () => 'dmg|' + (std ? 1 : 0) + (nav ? 'n' : '') + '|' + base;
}
/* Fassung 24: Zusammenbau. Stationen im Bau füllen sich von der Mitte nach außen (radial), Schiffe im Werftdock vom Heck
   zum Bug (entlang uBA); an der Front glüht eine Schweißkante. Darüber ein Gerüst (Drahtgitter derselben Geometrie),
   das nur dort steht, wo noch nicht gebaut ist (uInv = 1). Eigene Materialklone je Station/Dock (Uniforms je Bau). */
function buildUniforms() { return { uBP: { value: 0 }, uBC: { value: new THREE.Vector3() }, uBA: { value: new THREE.Vector3() }, uBR: { value: 50 } }; }
function buildPatch(c, U, inv) {
  const prev = c.onBeforeCompile, base = prev !== PROTO_OBC && c.customProgramCacheKey ? c.customProgramCacheKey() : '', std = !!c.isMeshStandardMaterial;
  c.onBeforeCompile = function (sh, r) {
    if (prev !== PROTO_OBC) prev.call(this, sh, r);
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 bw = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nbw = instanceMatrix * bw;\n#endif\nvBW = (modelMatrix * bw).xyz; }');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uBP; uniform vec3 uBC; uniform vec3 uBA; uniform float uBR; varying vec3 vBW;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nbool bLin = dot(uBA, uBA) > 0.5; vec3 bq = vBW - uBC; float bd = bLin ? dot(bq, uBA) : length(bq.xz);\nfloat bE = bLin ? (-uBR + 2.0 * uBR * uBP) : (uBR * 1.12 * uBP);\nbE += (fract(sin(dot(floor(vBW * 0.35), vec3(12.9898, 78.233, 37.719))) * 43758.5453) - 0.5) * (uBR * 0.07 + 1.0);\n' +
        (inv ? 'if (bd < bE) discard;\n' : 'if (bd > bE) discard;\n') + 'float bG = 1.0 - smoothstep(0.0, uBR * 0.05 + 1.5, abs(bE - bd));');
    if (inv) return;
    if (std) sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.72, 0.38) * bG * 2.6;');
    else sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb += vec3(1.0, 0.72, 0.38) * bG * 1.6;');
  };
  c.customProgramCacheKey = () => 'build|' + (inv ? 1 : 0) + '|' + (std ? 1 : 0) + '|' + base;
  return c;
}
/* Modell auf Zusammenbau umstellen: eigene Klone, Flammen aus, Gerüst darüber; gibt die Uniforms zurück */
function toBuild(root, color) {
  const U = buildUniforms(), wire = buildPatch(new THREE.MeshBasicMaterial({ color: new THREE.Color(color || '#9fd0ff').lerp(new THREE.Color('#ffffff'), 0.4), wireframe: true, transparent: true, opacity: 0.28, depthWrite: false }), U, true), meshes = [];
  root.traverse(o => { if (o.isMesh) meshes.push(o); else if (o.isSprite || o.isPoints) o.visible = false; });
  for (const o of meshes) {
    if (o.material && o.material.userData && o.material.userData.isFlame) { o.visible = false; continue; }
    o.material = buildPatch(cloneMat(o.material), U, false); o.castShadow = false;
    const w = new THREE.Mesh(o.geometry, wire); w.renderOrder = 3; w.userData.scaffold = 1; o.add(w);
  }
  return U;
}
/* alle Materialien eines Baums ersetzen (eigene Klone, wenn own = true, für Deckkraft je Objekt) */
function remat(root, kind, tint, own) { const mine = []; root.traverse(o => { if (o.material) { let m = variant(o.material, kind, tint); if (own) { m = m.clone(); mine.push(m); } o.material = m; } }); return mine; }

/* ------------------------------------------------------------ Schiffe: Vorlagen und Instanzmengen */
function buildShip(def, color) {
  const fn = BUILD[def.id], M = mats(def.f, color);
  let g;
  if (fn) g = fn(M, def);
  else { g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(def.len * 0.3, def.len * 0.15, def.len), M.hull2)); }
  g.traverse(o => { if (o.isMesh && o.castShadow === undefined) o.castShadow = true; });
  return g;
}
function tplOf(def, color) {
  const key = def.id + '|' + (color || '');
  let t = E.tpl.get(key); if (t) return t;
  const root = bake(buildShip(def, color), { face: 'up', keep: keepFor('ship', S.detail), flames: true, shipAim: true });   /* Fassung 37: Türme drehbar */
  const parts = [];
  root.traverse(o => {
    if (o.isMesh && !o.isInstancedMesh) parts.push({ node: o, geo: o.geometry, mat: o.material, flame: !!(o.material.userData && o.material.userData.isFlame), shadow: o.castShadow !== false && !o.material.transparent, order: o.renderOrder, tur: !!o.geometry.attributes.tAim });
    else if (o.isSprite || o.isPoints || o.isLine || o.isInstancedMesh) o.visible = false;
  });
  root.updateMatrixWorld(true);
  t = { key, root, parts, def, color, t: -1, farParts: null, tur: parts.some(p => p.tur), turs: root.userData.turs || null }; E.tpl.set(key, t); return t;
}
/* Fassung 25: Triebwerkslage je Vorlage (Mitte und Spannweite der Flammen im Vorlagenraum) für Lichthof und Band */
const ENG_COL = { alliance: '#7fd8ff', mars: '#ffb060', legion: '#ffd98a', nexus: '#d9b8ff', brood: '#b4ff3c', guardian: '#b8ffd8' };
const V3 = new THREE.Vector3();
function engOf(t) {
  if (t.eng !== undefined) return t.eng;
  const fl = t.parts.filter(p => p.flame); if (!fl.length) return (t.eng = null);
  let x = 0, y = 0, z = 0, n = 0; const pts = [];
  for (const p of fl) { if (!p.geo.boundingSphere) p.geo.computeBoundingSphere(); V3.copy(p.geo.boundingSphere.center).applyMatrix4(p.node.matrixWorld); pts.push(V3.clone()); x += V3.x; y += V3.y; z += V3.z; n++; }
  x /= n; y /= n; z /= n; let sp = 0; for (const q of pts) sp = Math.max(sp, Math.hypot(q.x - x, q.z - z));
  return (t.eng = { x, y, z, sp, n });
}
const TR_N = 20, TR_DT = 0.06;
/* Band hinter dem Schiff: Verlauf der Triebwerksmitte, Segmente werden zum Ende schmaler und blasser */
function ribbonStep(pv, u, def, t, k, c) {
  const fx = E.fx; let tr = pv.tr;
  if (!tr) tr = pv.tr = { p: new Float32Array(TR_N * 3), t: new Float32Array(TR_N), n: 0, h: 0, last: -1 };
  if (t - tr.last >= TR_DT || tr.n === 0) { tr.h = (tr.h + 1) % TR_N; tr.p[tr.h * 3] = V3.x; tr.p[tr.h * 3 + 1] = V3.y; tr.p[tr.h * 3 + 2] = V3.z; tr.t[tr.h] = t; tr.n = Math.min(TR_N, tr.n + 1); tr.last = t; }
  else { tr.p[tr.h * 3] = V3.x; tr.p[tr.h * 3 + 1] = V3.y; tr.p[tr.h * 3 + 2] = V3.z; }
  const life = 0.8 + Math.min(0.6, def.len / 250), w0 = Math.max(def.len * 0.09, (pv.tp.eng ? pv.tp.eng.sp : 0) * 1.8 + 3), a0 = 0.5 * Math.min(1, k * 1.3);
  if (a0 < 0.02) return;
  let i = tr.h;
  for (let j = 0; j < tr.n - 1; j++) {
    const i2 = (i - 1 + TR_N) % TR_N, age = t - tr.t[i2]; if (age > life) break;
    const f = 1 - age / life;
    fx.ribbon(tr.p[i * 3], tr.p[i * 3 + 1], tr.p[i * 3 + 2], tr.p[i2 * 3], tr.p[i2 * 3 + 1], tr.p[i2 * 3 + 2], w0 * (0.35 + 0.65 * f), c, a0 * f * f);
    i = i2;
  }
}

/* Fassung 25: drei Detailstufen je Schiffstyp – 0 voll, 1 ≈ 40 %, 2 ≈ 15 % der Dreiecke. Stufe 1 und 2 entstehen bei
   Bedarf aus einem frischen, ungebackenen Aufbau (farGeometry: kleine Teile fallen weg, eine Geometrie, Farben je
   Ecke) und werden per Rasterbündelung vereinfacht. Flammen bleiben als eigene Teile erhalten. */
const LOD_K = [1, 0.5, 0.2];   /* Fassung 25b: weniger grob – kleine Schiffe sollen nicht schwammig wirken */
function trisOf(geo) { return (geo.index ? geo.index.count : geo.attributes.position.count) / 3; }
function lodGeo(t, lvl) {
  if (!t.lodBase) { t.lodBase = farGeometry(buildShip(t.def, t.color), Math.max(1.2, t.def.len * 0.03)); t.fullTris = 0; for (const p of t.parts) if (!p.flame) t.fullTris += trisOf(p.geo); }
  t.lodGeo = t.lodGeo || [];
  if (!t.lodGeo[lvl]) { const want = Math.max(lvl === 2 ? 60 : 160, t.fullTris * LOD_K[lvl]); t.lodGeo[lvl] = decimateGeometry(lvl === 2 && t.lodGeo[1] ? t.lodGeo[1] : t.lodBase, want); }
  return t.lodGeo[lvl];
}
const SC = new THREE.Vector3();
// Mittlere Entfernung. Kleine Dreiecke materialweise zusammenfassen. Die Attribute für Geschütztürme,
// Farben, UVs und Beschädigung bleiben auf den Originalpunkten. Keine Arbeit pro Bild.
function midHull60(geo, len) {
  const pos=geo.attributes.position, ix=geo.index;
  if (!pos || geo.groups.length) return geo;
  const n=ix?ix.count:pos.count;
  if (n<210) return geo;
  const cells=new Map(), id=new Uint32Array(pos.count), inv=1/Math.max(.22,len*.009);
  for (let i=0;i<pos.count;i++) {
    const x=Math.round(pos.getX(i)*inv),y=Math.round(pos.getY(i)*inv),z=Math.round(pos.getZ(i)*inv);
    const key=x + 4096*y + 16777216*z;
    let v=cells.get(key);
    if(v===undefined){v=i;cells.set(key,i)}
    id[i]=v;
  }
  const ids=[], a=ix?ix.array:null;
  for(let i=0;i<n;i+=3) {
    const x=a?a[i]:i,y=a?a[i+1]:i+1,z=a?a[i+2]:i+2;
    if(id[x]!==id[y]&&id[y]!==id[z]&&id[z]!==id[x]) ids.push(x,y,z);
  }
  if(ids.length===n || ids.length<9) return geo;
  const out=new THREE.BufferGeometry(), copy=pos.clone();
  for(let i=0;i<id.length;i++) if(id[i]!==i) copy.copyAt(i,pos,id[i]);
  for(const a in geo.attributes)out.setAttribute(a,a==='position'?copy:geo.attributes[a]);
  out.setIndex(ids);
  out.boundingSphere=geo.boundingSphere;
  return out;
}
function smallCut(t) {
  const min = Math.max(1.2, t.def.len * 0.055);
  return t.parts.filter(p => { if (p.flame) return true; if (!p.geo.boundingSphere) p.geo.computeBoundingSphere(); SC.setFromMatrixScale(p.node.matrixWorld); return p.geo.boundingSphere.radius * Math.max(SC.x, SC.y, SC.z) >= min; }).map(p => p.flame ? p : { ...p, geo:midHull60(p.geo,t.def.len) });
}
function lodPartsOf(t, lvl) {
  t.lodParts = t.lodParts || [];
  /* Fassung 25b: Stufe 1 behält die echten Materialien (Platten, Fenster, Lichter) und lässt nur Kleinteile weg –
     die flache Farbversion wirkte auf mittlerer Größe schwammig. Stufe 2 (sehr klein) bleibt die vereinfachte Hülle. */
  if (!t.lodParts[lvl]) t.lodParts[lvl] = lvl === 1 ? smallCut(t) : [{ node: t.root, geo: lodGeo(t, lvl), mat: null, flame: false, shadow: true, order: 0, far: true }].concat(t.parts.filter(p => p.flame));
  return t.lodParts[lvl];
}
function setOf(tpl, kind, lvl) {
  lvl = lvl === true ? 1 : (lvl | 0);
  const key = tpl.key + '|' + kind + (lvl ? '|l' + lvl : '');
  let s = E.sets.get(key); if (s) return s;
  s = { tpl, kind, far: lvl > 0, lvl, parts: lvl ? lodPartsOf(tpl, lvl) : tpl.parts, n: 0, cap: 0, ims: [], last: 0 };
  grow(s, 16); E.sets.set(key, s); return s;
}
/* Stufe aus der Größe auf dem Bildschirm (Länge in CSS-Pixeln), mit Rückstellbereich gegen Flackern */
const LOD_T = { px: 0 };
function lodPrep(galaxy) {
  const g = S.gfx || {}, bias = g.lod === 'lo' ? 2.2 : g.lod === 'mid' ? 1.5 : g.lod === 'max' ? 0.45 : 1;
  LOD_T.k = S.cssH / (2 * Math.tan(FOV * Math.PI / 360));
  // Only react to ships actually visible last frame. Keep explicit LOD and quality locks.
  const n = E.fleetScene === galaxy.ships ? E.visibleCount : 0;
  E.fleetScene = galaxy.ships; E.visibleCount = 0;
  const crowd = !g.hold && (!g.lod || g.lod === 'auto')
    ? Math.max(0, Math.min(1, (n - 80) / 200)) : 0;
  const m = g.lod === 'full' ? 0 : (S.ultra ? 0.6 : S.detail < 2 ? 1.4 : 1) * bias * (1 + crowd * (S.ultra ? .24 : S.detail < 2 ? .72 : .5)); LOD_T.t0 = 110 * m; LOD_T.t1 = 30 * m;
  LOD_T.cam = S.camera.position;
}
function lodPick(x, y, z, len, prev) {
  const c = LOD_T.cam, d = Math.max(1, Math.hypot(c.x - x, c.y - y, c.z - z)), px = len * LOD_T.k / d;
  const up = prev === undefined ? 1 : 1.12, dn = prev === undefined ? 1 : 0.9;
  if (prev === 0) return px < LOD_T.t0 * dn ? (px < LOD_T.t1 * dn ? 2 : 1) : 0;
  if (prev === 2) return px > LOD_T.t1 * up ? (px > LOD_T.t0 * up ? 0 : 1) : 2;
  if (prev === 1) return px > LOD_T.t0 * up ? 0 : px < LOD_T.t1 * dn ? 2 : 1;
  return px >= LOD_T.t0 ? 0 : px >= LOD_T.t1 ? 1 : 2;
}
export function lodStats() { let n = [0, 0, 0]; for (const s of E.sets.values()) if (s.kind === 'normal') n[s.lvl] += s.last || 0; return n; }
function grow(s, cap) {
  const old = s.ims, keep = Math.min(s.n, s.cap);
  s.ims = []; s.cap = cap;
  s.parts.forEach((p, j) => {
    const mat = variant(p.far ? farMaterial(s.kind) : s.kind === 'wreck' ? variant(p.mat, 'wreck') : p.mat, 'inst');
    /* Flammen: eigene Geometrie je Menge mit Streckfaktor je Instanz (iFlame) */
    /* eigene Hülle je Menge: Ecken und Index geteilt, dazu Instanzattribute (Flammenfaktor, Schaden, Bruch) */
    const geo = new THREE.BufferGeometry(); geo.setIndex(p.geo.index); for (const k in p.geo.attributes) geo.setAttribute(k, p.geo.attributes[k]);
    for (const gr of p.geo.groups) geo.addGroup(gr.start, gr.count, gr.materialIndex); geo.boundingSphere = p.geo.boundingSphere; geo.boundingBox = p.geo.boundingBox; geo.userData.shared = Object.keys(p.geo.attributes);
    if (p.flame) geo.setAttribute('iFlame', new THREE.InstancedBufferAttribute(new Float32Array(cap), 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('iDmg', new THREE.InstancedBufferAttribute(new Float32Array(cap), 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('iCut', new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage));
    /* Fassung 37: Zielwinkel, Rückstoß, Anteil – für jede Menge (der Shader liest es immer; ohne Turm bleibt es 0) */
    geo.setAttribute('iAim', new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(p.tur ? THREE.DynamicDrawUsage : THREE.StaticDrawUsage));
    geo.setAttribute('iWav', new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage));   /* Fassung 38: Schwimmwelle (Brood) */
    const im = new THREE.InstancedMesh(geo, mat, cap); im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false; im.renderOrder = p.order; im.count = 0;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.setColorAt(0, WHITE); im.instanceColor.setUsage(THREE.DynamicDrawUsage);
    /* schon in diesem Frame gesetzte Instanzen übernehmen */
    if (old[j] && keep) { im.instanceMatrix.array.set(old[j].instanceMatrix.array.subarray(0, keep * 16)); if (old[j].instanceColor) im.instanceColor.array.set(old[j].instanceColor.array.subarray(0, keep * 3)); if (p.flame) geo.attributes.iFlame.array.set(old[j].geometry.attributes.iFlame.array.subarray(0, keep)); geo.attributes.iDmg.array.set(old[j].geometry.attributes.iDmg.array.subarray(0, keep)); geo.attributes.iCut.array.set(old[j].geometry.attributes.iCut.array.subarray(0, keep * 4)); geo.attributes.iWav.array.set(old[j].geometry.attributes.iWav.array.subarray(0, keep * 3)); if (p.tur) geo.attributes.iAim.array.set(old[j].geometry.attributes.iAim.array.subarray(0, keep * 3)); }
    im.visible = false; im.name = 'ships:' + s.kind; im.userData.tur = !!p.tur; E.root.add(im);
    s.ims.push(im);
  });
  for (const im of old) { E.root.remove(im); dropGeo(im.geometry); im.dispose(); }
}
/* Hülle freigeben, ohne die geteilten Ecken der Vorlage mitzulöschen */
function dropGeo(geo) {
  if (geo.userData.shared) { for (const k of geo.userData.shared) geo.deleteAttribute(k); geo.setIndex(null); }
  geo.dispose();
}
/* eine Instanz (Schiff oder Wrack) anfügen: Lage M4, Farbe COL, Flammenfaktor k (−1 = keine Flammen) */
function push(s, k, tint, dmg = 0, cut = 0, cx = 0, cz = 0, ca = 0, aim = 0, rec = 0, aon = 0, w0 = 0, w1 = 0, w2 = 0) {
  if (s.n >= s.cap) grow(s, s.cap * 2);
  const i = s.n++, parts = s.parts;
  for (let j = 0; j < parts.length; j++) {
    const p = parts[j], im = s.ims[j];
    if (!p.node.visible) { M4b.makeScale(0, 0, 0); im.setMatrixAt(i, M4b); continue; }
    M4b.multiplyMatrices(M4, p.node.matrixWorld);
    if (p.flame) im.geometry.attributes.iFlame.setX(i, k < 0 ? 0 : 0.2 + k);
    const ga = im.geometry.attributes; ga.iDmg.array[i] = dmg; const cu = ga.iCut.array; cu[i * 4] = cut; cu[i * 4 + 1] = cx; cu[i * 4 + 2] = cz; cu[i * 4 + 3] = ca;
    if (p.tur) { const ai = ga.iAim.array; ai[i * 3] = aim; ai[i * 3 + 1] = rec; ai[i * 3 + 2] = aon; }
    { const wv = ga.iWav.array; wv[i * 3] = w0; wv[i * 3 + 1] = w1; wv[i * 3 + 2] = w2; }
    im.setMatrixAt(i, M4b); im.setColorAt(i, tint);
  }
}
function finish() {
  for (const s of E.sets.values()) {
    const n = s.n; s.last = n;
    for (const im of s.ims) { im.count = n; im.visible = n > 0; if (n) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; const ga = im.geometry.attributes; if (ga.iFlame) ga.iFlame.needsUpdate = true; ga.iDmg.needsUpdate = true; ga.iCut.needsUpdate = true; if (im.userData.tur) ga.iAim.needsUpdate = true; ga.iWav.needsUpdate = true; } }
    s.n = 0;
  }
}
/* Schiffsdefinition außerhalb von g.ships: Spieldaten (global SHIPS), sonst ships.json */
function shipDef(id) { if (typeof SHIPS !== 'undefined' && SHIPS[id]) return SHIPS[id]; const d = SHIPJ.ships.find(s => s.id === id); return d || null; }
function angDiff(a, b) { let d = a - b; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; }

/* ------------------------------------------------------------ Stationen */
const FACS = ['alliance', 'mars', 'legion', 'nexus', 'brood', 'guardian'];
function bdefOf(f, role) { return SDATA.bldgs.find(d => d.f === f && d.id === role) || SDATA.bldgs.find(d => d.id === role); }
/* Stationsvorlage je (Fraktion, Rolle, Stufe, Farbe): einmal gebaut und gebacken, je Station nur geklont
   (cloneStation: Geometrien geteilt, eigene Uniforms für Zielwinkel und Ladung). Vorher wurde jede Station – und
   bei Fertigstellung und Ausbau erneut – komplett neu gebaut (15–450 ms je Station). */
const STPL = new Map();
function stationTpl(f, def, lv, color, spec) {
  const key = f + '|' + (def.id || def.role) + (spec ? ':' + spec : '') + '|' + lv + '|' + color;
  let T = STPL.get(key); if (T) return T;
  /* Fassung 22: Turmzweige haben eigene Modelle (f:turret:flak …) */
  const fn = (spec && BUILDB[f + ':' + (def.id || def.role) + ':' + spec]) || BUILDB[f + ':' + def.id] || BUILDB[f + ':' + def.role], M = mats(f, color);
  if (fn) T = fn(M, def, lv);
  else { T = new THREE.Group(); T.add(new THREE.Mesh(new THREE.CylinderGeometry(def.r, def.r, def.r * 0.3, 24, 1), M.hull2)); }
  // Segmented docking lights at the edge of human shipyards and bases.
  if (S.detail>=2 && (f==='alliance'||f==='mars') && ['yard','base'].includes(def.id||def.role) && def.r>0) {
    const r=def.r;
    for(let i=0;i<4;i++){
      const arm=new THREE.Group();arm.rotation.y=i*Math.PI/2;
      const rail=new THREE.Mesh(new THREE.BoxGeometry(r*.55,r*.06,r*.09),M.hull2);
      rail.position.set(r*.63,r*.075,0);arm.add(rail);
      for(const side of [-1,1]){
        const lamp=new THREE.Mesh(new THREE.BoxGeometry(r*.048,r*.045,r*.07),side===1?M.glowSoft:M.trim);
        lamp.position.set(r*(.8+side*.065),r*.122,0);arm.add(lamp);
      }
      T.add(arm);
    }
  }
  if ((def.id||def.role)==='turret') aperture61(T);
  bake(T, { face: 'cam', faceDir: CAM_DIR, keep: keepFor('station', S.detail), flames: true, station: true });
  T.traverse(o => { if (o.isMesh && o.castShadow === undefined) o.castShadow = true; if (o.isMesh && o.material.transparent) o.castShadow = false; });
  STPL.set(key, T); return T;
}
function buildStation(f, def, lv, color, spec) { return cloneStation(stationTpl(f, def, lv, color, spec)); }
// Die Quarantänelinie hat immer ein Wächtermodell, auch mit einem menschlichen Besitzer.
function stationFaction(b) { return b.role === 'seal' ? 'guardian' : b.def.f || b.f; }
function stationKey(b, color) { return stationFaction(b) + '|' + b.role + (b.spec ? ':' + b.spec : '') + '|' + b.lv + '|' + color + '|' + (b.done ? 1 : 0); }
/* Eintrag je Station; Voll- und Fernmodell entstehen erst, wenn sie gebraucht werden */
function stationEntry(b, color) { return { m: null, far: null, key: stationKey(b, color), f: stationFaction(b), def: b.def, lv: b.lv, spec: b.spec || '', color, done: b.done, berth: null, berthType: '', berthMats: null, berthM: null, charge: -1, aimA: undefined }; }
function fullStation(e) {
  if (e.m) return e.m;
  const m = buildStation(e.f, e.def, e.lv, e.color, e.spec);
  if (!e.done) { e.bU = toBuild(m, e.color); const bb = new THREE.Box3().setFromObject(m); e.bR = Math.max(8, bb.max.x, -bb.min.x, bb.max.z, -bb.min.z); }
  m.traverse(o => { if (o.userData.berth && !e.berth) e.berth = o; if (o.isMesh) o.castShadow = false; });
  m.visible = false; E.root.add(m); e.m = m; e.charge = -1; e.aimA = undefined;
  return m;
}
const FARST = new Map();
function farStation(e) {
  if (e.far) return e.far;
  const key = e.f + '|' + e.def.id + (e.spec ? ':' + e.spec : '') + '|' + e.lv + '|' + e.color;
  let geo = FARST.get(key);
  if (!geo) { const fn = (e.spec && BUILDB[e.f + ':' + e.def.id + ':' + e.spec]) || BUILDB[e.f + ':' + e.def.id], M = mats(e.f, e.color); const raw = fn ? fn(M, e.def, e.lv) : new THREE.Mesh(new THREE.CylinderGeometry(e.def.r, e.def.r, e.def.r * 0.3, 12), M.hull2); geo = farGeometry(raw, Math.max(1.5, e.def.r * 0.03)); FARST.set(key, geo); }
  const m = new THREE.Mesh(geo, farMaterial('normal')); m.castShadow = false; m.receiveShadow = true; m.visible = false; E.root.add(m); e.far = m;
  return m;
}
function dropStation(e) { if (e.m) E.root.remove(e.m); if (e.far) E.root.remove(e.far); }
/* Schiff im Bauplatz der Werft (eigene halbdurchsichtige Materialien je Werft) */
function berthShip(e, type, def, color) {
  if (e.berthType === type) return;
  if (e.berthM) { e.berth.remove(e.berthM); e.berthM = null; e.berthMats = null; e.berthU = null; }
  e.berthType = type;
  if (!type || !e.berth || !def) return;
  const m = tplOf(def, color).root.clone(true);
  m.traverse(o => { if (o.isSprite || o.isPoints || (o.material && o.material.userData.isFlame)) o.visible = false; o.castShadow = false; });
  /* Fassung 24: Schiff entsteht im Dock – Gerüst, dann Platte für Platte vom Heck zum Bug */
  e.berthU = toBuild(m, color); e.berthMats = null;
  const max = (e.berth.userData.berth && e.berth.userData.berth.len) || 60, k = Math.min(1, max / def.len);
  m.scale.setScalar(k); e.berth.add(m); e.berthM = m; e.berthLen = def.len * k;
}

/* ------------------------------------------------------------ Vorbauen im Leerlauf
   Nach setGame kommen alle Schiffstypen der beteiligten Fraktionen (in Spielerfarbe) und ihre Stationen (Stufe 1)
   in eine Warteschlange; prebuild() baut im Leerlauf (requestIdleCallback, index.js) jeweils eine Vorlage, solange
   Zeit bleibt. So entsteht der Ruck beim ersten Auftauchen eines Typs nicht mitten im Gefecht. */
const PRE = [], LATER = [];
export function queuePrebuild(g) {
  const pcol = id => { const p = g.players[id]; return p && (typeof pcolor === 'function' ? pcolor(p) : (p.color || (p.F && p.F.team))) || '#d8d0bd'; };
  PRE.length = 0;
  const seen = new Set();
  for (const p of g.players) {
    if (!p || p.neutral) continue;
    const f = p.faction, col = pcol(p.id); if (seen.has(f + col)) continue; seen.add(f + col);
    const list = typeof SHIPS !== 'undefined' ? Object.values(SHIPS).filter(d => d.f === f) : SHIPJ.ships.filter(d => d.f === f);
    for (const d of list) if (d.id && BUILD[d.id]) PRE.push(() => { const t = tplOf(d, col); const ims = []; for (const l of [0, 1, 2]) { ims.push(...setOf(t, 'normal', l).ims); if (d.role !== 'fighter') ims.push(...setOf(t, 'wreck', l).ims); } warm(ims); });   /* Fassung 25: alle drei Detailstufen samt Shadern */
    for (const d of SDATA.bldgs) if (d.f === f && BUILDB[f + ':' + d.id]) PRE.push(() => { const T = stationTpl(f, d, 1, col), G = cloneStation(T); toBuild(G, col); warm([T, G]); });
    LATER.push([f, col]);
  }
  /* zuletzt die Stufen 2 und 3 (Ausbau kommt erst im Lauf der Partie; der Ladebildschirm wartet nicht auf sie) */
  const n0 = PRE.length;
  for (const [f, col] of LATER) for (const lv of [2, 3]) for (const d of SDATA.bldgs) if (d.f === f && BUILDB[f + ':' + d.id]) PRE.push(() => warm([stationTpl(f, d, lv, col)]));
  LATER.length = 0; PRE_LATE.n = PRE.length - n0;
}
/* Shader der Objekte im Hintergrund übersetzen (compileAsync nutzt KHR_parallel_shader_compile, falls vorhanden):
   sonst übersetzt three.js beim ersten Zeichnen synchron – unter Windows/ANGLE oft 50–200 ms je Programm */
/* Fassung 24: Ladebildschirm – offene Übersetzungen sammeln, preload() wartet auf sie */
const WP = [], PRE_LATE = { n: 0 };
export function pending() { return Math.max(0, PRE.length - PRE_LATE.n); }
export function warmWait(ms) { const all = Promise.all(WP.splice(0)); return Promise.race([all, new Promise(r => setTimeout(r, ms))]); }
export function warm(list) {
  const r = S.renderer; if (!r || !r.compile) return;
  for (const o of list) {
    /* compile() geht nur über sichtbare Objekte: alles kurz sichtbar machen */
    const hid = []; o.traverse(c => { if (!c.visible) { hid.push(c); c.visible = true; } });
    try { WP.push(warmPrograms(r, o, S.camera, S.scene).catch(() => {})); } catch (e) { /* ältere Fassung */ }
    for (const c of hid) c.visible = false;
  }
}
export function prebuild(deadline,limit=Infinity) { let n = 0; while (PRE.length && n<limit && (n === 0 || deadline() > 12)) { const fn = PRE.shift(); try { fn(); } catch (e) { /* Modell fehlt */ } n++; } return PRE.length; }

/* ------------------------------------------------------------ Bauvorschau */
/* Bauvorschau nach dem Rendern wieder ausblenden (ghost() wird vor frame() aufgerufen) */
/* Fassung 22: mehrere Vorschauen je Frame (Reihe): slot = Nummer des Platzes */
export function hideGhost() { for (const m of E.ghostCur) m.visible = false; E.ghostCur.length = 0; }
export function ghost(f, role, lv, x, y, ok, color, slot) {
  const key = f + '|' + role + '|' + (lv || 1) + '|' + (ok ? 1 : 0) + '|' + (slot | 0);
  let m = E.ghost.get(key);
  if (!m) {
    const def = bdefOf(f, role); if (!def) return;
    m = buildStation(f, def, lv || 1, color); remat(m, 'ghost', ok ? '#7dff9a' : '#ff5b47', false);
    m.traverse(o => { o.castShadow = false; if (o.material && o.material.userData.isFlame) o.visible = false; }); m.visible = false; E.root.add(m); E.ghost.set(key, m);
  }
  m.position.set(x, 0.5, y); m.visible = true; E.ghostCur.push(m);
}

/* ------------------------------------------------------------ Fassung 22: Ruinen zerstörter Stationen
   Klon der Station in der Wrack-Variante (dunkel, ohne Leuchten), gekippt und gestaucht, sinkt beim Bergen und Verfallen
   ab; Glut als kleine Scheiben aus overlay.js. */
function ruinStep(w, g, color, t) {
  let m = E.ruins.get(w.id);
  if (!m) {
    const def = bdefOf(w.f, w.role); if (!def) return;
    m = buildStation(w.f, def, w.lv || 1, color); remat(m, 'wreck', '', false);
    m.traverse(o => { if (o.isSprite || o.isPoints || (o.material && o.material.userData && o.material.userData.isFlame)) o.visible = false; });
    const k = (w.id % 5) / 5;
    m.rotation.set(0.12 + 0.1 * k, w.ang || 0, -0.1 + 0.15 * k); m.scale.set(1, 0.55, 1);
    E.root.add(m); E.ruins.set(w.id, m);
  }
  const fade = Math.max(0, Math.min(1, (w.until - g.time) / 20)) * Math.max(0.35, Math.min(1, w.sal0 ? w.sal / w.sal0 : 1));
  const phase=Math.min(1,Math.max(0,((typeof RUIN_T==='number'?RUIN_T:480)-w.until+g.time)/1.2));
  const sink=phase*phase*(3-2*phase),k=(w.id%5)*.2;
  m.rotation.set((.12+.1*k)*sink,-(w.ang||0)*.14*sink,(-.1+.15*k)*sink);
  m.scale.set(1,1-.45*sink,1);
  m.visible=true;m.position.set(w.x,-(1-fade)*w.r*.8-2*sink,w.y);
  if (fade > 0.3) for (let i = 0; i < 3; i++) { const a = w.id * 1.7 + i * 2.1, d = w.r * (0.25 + 0.2 * i); disc(w.x + Math.cos(a) * d, w.y + Math.sin(a) * d, 2.5 + Math.sin(t * 3 + i + w.id) * 0.8, '#ff8a3a', 0.35 + 0.25 * Math.sin(t * 2.3 + i * 1.9)); }
}

/* ------------------------------------------------------------ Schildkuppeln */
function dome(x, y, r, t) {
  let d = E.domes[E.domeN];
  if (!d) { d = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), E.domeMat); d.renderOrder = 6; E.root.add(d); E.domes.push(d); }
  d.visible = true; d.position.set(x, 0, y); d.scale.set(r, r * 0.6, r); E.domeMat.uniforms.uT.value = t; E.domeN++;
}

/* ------------------------------------------------------------ Fassung 22: Schildwälle
   Senkrechte, additive Fläche je stehendem Wall zwischen den Feldenden (wx1,wy1)→(wx2,wy2): Fresnel-artiger Saum oben
   und unten, wandernde Waben, Stärke nach Feldenergie, Treffer blitzen kurz auf. Pool aus Meshes (eigene Uniforms). */
const WALLH = 26, WALLS = { list: [], n: 0, geo: null };
const WALL_COL = { alliance: '#8fe3ff', mars: '#ffb070', legion: '#ffd27a', nexus: '#eadcff', brood: '#b4ff3c' };
function wallMat() {
  return new THREE.ShaderMaterial({
    uniforms: { uCol: { value: new THREE.Color('#8fe3ff') }, uTeam: { value: new THREE.Color('#ffffff') }, uT: { value: 0 }, uK: { value: 1 }, uHit: { value: 0 }, uL: { value: 100 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uCol; uniform vec3 uTeam; uniform float uT; uniform float uK; uniform float uHit; uniform float uL; varying vec2 vUv;\n' +
      'void main() { float x = vUv.x * uL / 9.0, y = vUv.y * ' + WALLH + '.0 / 9.0; vec2 h = vec2(x - uT * 0.6, y + 0.5 * mod(floor(x - uT * 0.6), 2.0)); vec2 f = abs(fract(h) - 0.5); float hex = smoothstep(0.42, 0.5, max(f.x, f.y));\n' +
      'float edge = smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.75, vUv.y); float rim = smoothstep(0.85, 1.0, vUv.y) + smoothstep(0.1, 0.0, vUv.y) * 0.6; float ends = smoothstep(0.0, 0.03, vUv.x) * smoothstep(1.0, 0.97, vUv.x);\n' +
      'float a = (0.10 + 0.22 * uK + hex * (0.25 + 0.35 * uK)) * edge * ends + rim * 0.5 * ends + uHit * 0.45 * edge; vec3 c = mix(uCol, uTeam, rim * 0.5) * (1.0 + hex * 0.8 + uHit * 1.5);\n' +
      'gl_FragColor = vec4(c * a, a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
  });
}
function wallField(b, col, gtime, t) {
  if (!WALLS.geo) { WALLS.geo = new THREE.PlaneGeometry(1, 1); WALLS.geo.translate(0.5, 0.5, 0); }
  let m = WALLS.list[WALLS.n];
  if (!m) { m = new THREE.Mesh(WALLS.geo, wallMat()); m.renderOrder = 7; m.frustumCulled = false; E.root.add(m); WALLS.list.push(m); }
  WALLS.n++;
  const dx = b.wx2 - b.wx1, dy = b.wy2 - b.wy1, L = Math.hypot(dx, dy), u = m.material.uniforms;
  m.visible = true; m.position.set(b.wx1, 0.5, b.wy1); m.rotation.set(0, -Math.atan2(dy, dx), 0); m.scale.set(L, WALLH, 1);
  /* Bodenband, damit das Feld auch aus Blickrichtung längs der Wand gut zu sehen ist */
  const fc = WALL_COL[b.def.f] || '#8fe3ff', k = b.fhpMax ? Math.max(0, Math.min(1, b.fhp / b.fhpMax)) : 1;
  line(b.wx1, b.wy1, b.wx2, b.wy2, fc, 12, { alpha: 0.18 + 0.2 * k }); line(b.wx1, b.wy1, b.wx2, b.wy2, '#ffffff', 2.5, { alpha: 0.55 + 0.3 * k }); line(b.wx1, b.wy1, b.wx2, b.wy2, col, 6, { alpha: 0.3, dash: 8, march: true });
  u.uCol.value.set(fc); u.uTeam.value.set(col); u.uT.value = t; u.uL.value = L; u.uK.value = b.fhpMax ? Math.max(0, Math.min(1, b.fhp / b.fhpMax)) : 1; u.uHit.value = Math.max(0, 1 - (gtime - (b.fhitT || -9)) / 0.25);
}

/* ------------------------------------------------------------ je Frame */
export function updateEntities(g, dt, t, view) {
  const fx = E.fx && typeof E.fx.spawn === 'object' ? E.fx.spawn : null, det = S.detail;
  const pcol = view.pcol, vis = view.visible, seen = view.vp < 0 ? () => true : view.seen, vp = view.vp, farSt = CAM.zoom < (S.ultra ? 0.45 : FAR_STATION[S.detail]);
  lodPrep(g);
  E.domeN = 0; flameTime(t); DMG_T.value = t; E.now = t; E.frame = (E.frame || 0) + 1;
  // Animation erst nach Sicht- und Bildausschnittprüfung. Reservierte Modelle überspringen.
  /* Schiffe */
  for (const u of g.ships) {
    if (u.dead || !vis(u)) continue;
    const def = u.def, R = Math.max(def.len * 0.7, def.r * 1.6);
    if (!inView(u.x, u.y, R, 10)) continue;
    /* je Schiff gemerkt: Farbe, Vorlage, Instanzmengen (keine Schlüssel-Zeichenketten je Bild), Kurs und Rollen */
    const col = pcol(u.owner);
    let pv = E.prev.get(u.id);
    if (!pv || pv.col !== col || pv.def !== def) { pv = { ang: u.ang, roll: pv ? pv.roll : 0, col, def, tp: tplOf(def, col), sets: [null, null, null, null, null, null], lvl: undefined, v: u.v, surge: 0, dv: -1 }; E.prev.set(u.id, pv); }
    const tp = pv.tp;
    if (tp.t !== t) { animate(tp.root, t, dt); tp.root.updateMatrixWorld(true); tp.t = t; }
    E.visibleCount++;
    pv.lvl = lodPick(u.x, 0, u.y, def.len, pv.lvl);
    const si = (u.derelict ? 1 : 0) + pv.lvl * 2, set = pv.sets[si] || (pv.sets[si] = setOf(pv.tp, u.derelict ? 'wreck' : 'normal', pv.lvl));
    /* Lage: schweben, rollen in Kurven (aus der Kursänderung) */
    /* Fassung 36: mittlere und große Schiffe – Kurs im Bild weich nachgeführt (kein Ruck bei Stößen), Schräglage in Kurven
       langsamer und flacher, beim Beschleunigen hebt sich der Bug ein wenig, beim Bremsen senkt er sich */
    const hv = def.role === 'fighter' || def.swarm ? 0 : def.cls === 'l' ? 2 : def.cls === 'm' ? 1 : 0;
    let va = u.ang;
    if (hv) { if (pv.va === undefined || Math.abs(angDiff(u.ang, pv.va)) > 1.2) pv.va = u.ang; else pv.va += angDiff(u.ang, pv.va) * Math.min(1, dt * (hv === 2 ? 7 : 10)); va = pv.va; }
    const da = dt > 0 ? angDiff(va, pv.ang) / dt : 0; pv.ang = va;
    const rk = hv === 2 ? RK_L : hv === 1 ? RK_M : def.role === 'fighter' || def.swarm ? RK_F : RK_S;
    pv.roll += (Math.max(-rk[1], Math.min(rk[1], -da * rk[0])) - pv.roll) * Math.min(1, dt * rk[2]);
    if (hv && !u.derelict) { const ac = dt > 0 ? (u.v - pv.v) / dt / Math.max(1, def.accel) : 0; pv.pitch = (pv.pitch || 0) + (Math.max(-0.045, Math.min(0.045, -ac * 0.035)) - (pv.pitch || 0)) * Math.min(1, dt * 2.5); } else pv.pitch = 0;
    const hover = u.derelict || u.crip ? -1.5 : Math.sin(t * 1.1 + u.id * 0.7) * (def.len < 40 ? 0.5 : 0.9);
    const yOff = (def.id === 'warden' && u.asleep) ? 20 : 0;
    /* Fassung 24: Einsprung frisch gebauter Schiffe – kommt von hinten heran, wächst mit leichtem Überschwingen */
    let jx = 0, jy = 0, js = 1; const born = E.born.get(u.id);
    if (born !== undefined) { const a = (t - born) / 0.55; if (a >= 1 || a < 0) E.born.delete(u.id); else { const e = 1 - Math.pow(1 - a, 3); js = 0.15 + 0.85 * e + Math.sin(a * Math.PI) * 0.12; const back = (1 - e) * Math.max(60, def.len * 1.5); jx = -Math.cos(u.ang) * back; jy = -Math.sin(u.ang) * back; } }
    const lc = E.lch.get(u.id);
    if (lc !== undefined) { const a = (g.time - lc) / 0.45; if (a >= 1 || a < 0) E.lch.delete(u.id); else { const e = 1 - Math.pow(1 - a, 2); js *= 0.52 + 0.48 * e; } }
    let vy = va, yh = lc!==undefined ? 8 * Math.max(0,1-(g.time-lc)/0.45) : 0, ydk = 0; const yd = E.yd.get(u.id);
    if (yd) { const dur = 1.1 + def.len * 0.004, a = (t - yd.t0) / dur;
      if (a >= 1 || a < 0) E.yd.delete(u.id);
      else { const e = a * a * (3 - 2 * a); jx = (yd.bx - u.x) * (1 - e); jy = (yd.by - u.y) * (1 - e); yh = (yd.bh - hover - yOff) * (1 - e); js *= yd.k + (1 - yd.k) * e; const pa = Math.atan2(u.y - yd.by, u.x - yd.bx); vy = a < 0.15 ? yd.ba + angDiff(pa, yd.ba) * (a / 0.15) : a < 0.75 ? pa : pa + angDiff(va, pa) * ((a - 0.75) / 0.25); ydk = 1 - a; } }   /* aus dem Dock drehen, vorwärts hinaus, dann auf Kurs */
    /* Fassung 36: Austritt aus dem Sprungtor – Bug voran aus der Torebene, schnell heraus, läuft auf Reisefahrt aus */
    let cut = 0, ccx = 0, ccz = 0, cca = 0, gk = 0, sz = 1, noFl = false; const go = E.gout.get(u.id);
    if (go) { const a = (g.time - go.t0) / (0.55 + def.len * 0.0075);
      if (a >= 1 || a < 0) E.gout.delete(u.id);
      else { const e = 1 - Math.pow(1 - a, 3), dx = Math.cos(go.ang), dy = Math.sin(go.ang), back = def.len * 0.5 + 4, sx = go.gx - dx * back, sy = go.gy - dy * back;
        jx = (sx - u.x) * (1 - e); jy = (sy - u.y) * (1 - e); cut = GATE_CUT[go.mode] || 2; ccx = go.gx; ccz = go.gy; cca = go.ang; gk = 1 - a; sz = 1 + 0.3 * (1 - e) * (1 - e);
        noFl = ((u.x + jx - go.gx) * dx + (u.y + jy - go.gy) * dy) < def.len * 0.5; } }
    if (def.f === 'brood' || E.fx && E.fx.pose) { if (E.fx && E.fx.pose && E.fx.pose(u, t, FP)) { jx += FP[0]; jy += FP[1]; js *= FP[2]; } }   /* Fassung 31: Fressen und Gepacktsein */
    /* Fassung 45: Bewegung im Gefecht – nur im Bild, die Simulation bleibt unberührt. Wer feuert oder getroffen wird und
       dabei kaum Fahrt macht, steht nicht mehr starr: kleine Schiffe weichen seitlich aus und legen sich in die Kurve,
       mittlere pendeln ruhiger, große drehen langsam die Breitseite zu. Kosten: ein paar Sinuswerte je Schiff. */
    let cyaw = 0, croll = 0;
    if (!u.derelict && !u.dormant && !u.crip && !def.swarm && def.role !== 'fighter' && def.wpn && def.wpn.length && !go && !yd && born === undefined) {
      const hot = (g.time - (u.fireT === undefined ? -99 : u.fireT) < 2.2 || g.time - (u.hitT || -99) < 1.6) && u.v < def.speed * 0.25;
      pv.cb = (pv.cb || 0) + ((hot ? 1 : 0) - (pv.cb || 0)) * Math.min(1, dt * (hot ? 1.1 : 0.7));
      if (pv.cb > 0.01) {
        const c = pv.cb, cl = def.cls === 'l' ? 2 : def.cls === 'm' ? 1 : 0, A = def.r * [0.85, 0.42, 0.12][cl] * c, w = [1.35, 0.8, 0.35][cl], ph = u.id * 1.37;
        const lat = Math.sin(t * w + ph) * A, fwd = Math.sin(t * w * 0.61 + ph * 1.9) * A * 0.55, ca = Math.cos(va), sa = Math.sin(va);
        jx += ca * fwd - sa * lat; jy += sa * fwd + ca * lat;
        croll = -Math.cos(t * w + ph) * [0.3, 0.14, 0.03][cl] * c;
        cyaw = cl === 2 ? ((u.id & 1) ? 1 : -1) * 0.3 * c + Math.sin(t * 0.23 + ph) * 0.05 * c : Math.cos(t * w + ph) * [0.2, 0.1][cl] * c;
      }
    } else if (pv.cb) pv.cb = 0;
    let jr = 0; const jo = E.jolt.get(u.id);
    if (jo) { const a = (t - jo.t0) / 0.42; if (a >= 1 || a < 0) E.jolt.delete(u.id); else {
      const f = Math.sin(a * Math.PI) * (1 - a), m = def.cls === 'l' ? 1.1 : def.cls === 'm' ? 2 : 3.2, side = Math.cos(va) * jo.ay - Math.sin(va) * jo.ax;
      jx += jo.ax * jo.k * m * f; jy += jo.ay * jo.k * m * f; jr = side * jo.k * (def.cls === 'l' ? 0.07 : def.cls === 'm' ? 0.13 : 0.24) * f; } }
    // Rückstoß mit raschem Auslenken und gedämpfter Rückkehr. Nur die
    // visuelle Pose wird geändert, die Simulationsposition bleibt gleich.
    let kickPitch=0;
    if (pv.kickAt!==undefined && !u.derelict && !go && !yd) {
      const age=t-pv.kickAt, duration=pv.heavyKick ? .42 : .29;
      if(age<0 || age>=duration) pv.kickAt=undefined;
      else {
        const a=age/duration, k=a*Math.exp(1-5*a)*5*(1-a*a);
        const recoil=k*(pv.heavyKick ? 1.75 : .88)*(hv===2 ? .82 : 1);
        jx-=Math.cos(pv.kickA)*recoil; jy-=Math.sin(pv.kickA)*recoil;
        jr-=Math.sin(pv.kickA-va)*recoil*.031;
        kickPitch=-Math.cos(pv.kickA-va)*recoil*.018;
      }
    }
    /* Fassung 38: Brood – Atmen (Größe pulsiert) und Schwimmen (Welle läuft im Shader vom Kopf zum Schwanz) */
    let w0 = 0, w1 = 0, w2 = 0;
    if (def.f === 'brood' && !u.derelict) { const sp = Math.min(1, u.v / Math.max(1, def.speed)); pv.wph = (pv.wph || u.id) + dt * (2.4 + 5 * sp); w0 = def.len * (0.012 + 0.035 * sp); w1 = 1 / Math.max(4, def.len); w2 = pv.wph; js *= 1 + 0.025 * Math.sin(t * 2.1 + u.id) * (1 - sp * 0.6); }
    POS.set(u.x + jx, hover + yOff + yh, u.y + jy); EUL.set(pv.pitch+kickPitch, Math.PI / 2 - vy - cyaw, (u.derelict ? Math.sin(u.id) * 0.25 : u.crip ? Math.sin(t * 0.7 + u.id) * 0.35 : pv.roll) + jr + croll); QUAT.setFromEuler(EUL); SCL.set(js, js, js * sz);
    M4.compose(POS, QUAT, SCL);
    /* Flammen: Fahrt, G-Rausch, Sprint; keine bei Wracks und Ruhenden */
    let k = -1;
    /* Schadensstufe 0…4 (unter 20 %, 45 %, 70 %, 88 % Schaden), weich überblendet */
    const dmgR = u.derelict || def.swarm || def.role === 'fighter' ? 0 : 1 - u.hull / u.hullMax;
    const stage = dmgR < 0.2 ? 0 : dmgR < 0.45 ? 1 : dmgR < 0.7 ? 2 : dmgR < 0.88 ? 3 : 4;
    if (pv.dv < 0) pv.dv = stage / 4; else pv.dv += (stage / 4 - pv.dv) * Math.min(1, dt * 2.5);
    if (!u.derelict && !u.dormant && !u.crip) {
      const boost = u.abT && u.abT.grush > 0 ? 1.8 : u.sprint > 0 ? 1.4 : 1;
      /* Fassung 24: Schub folgt der Beschleunigung (Stoß beim Anfahren), Stand = kleine Restflamme, Stufe 4 stottert */
      const acc = dt > 0 ? (u.v - pv.v) / dt / Math.max(1, hv ? def.accel * 1.4 : def.speed) : 0;   /* Fassung 37: schwere Schiffe gemessen an ihrem eigenen Schub */
      pv.surge += (Math.max(0, Math.min(1, acc * 1.6)) - pv.surge) * Math.min(1, dt * (acc > 0 ? 8 : 3));
      k = Math.min(1.6, u.v / Math.max(1, def.speed)) * boost + pv.surge * 0.9;
      if (stage === 4 && Math.sin(t * 17 + u.id) + Math.sin(t * 5.3 + u.id * 2) > 1.1) k *= 0.15;
      if (noFl || ydk > 0.75) k = -1;   /* Heck noch hinter der Torebene / noch im Dock */
      if (hv && E.fx && E.fx.rcs && pv.lvl !== 2 && !go) {
        rcsStep(pv, u, def, t, dt, va, POS.y);
        if(k>0 && pv.brake) k *= 1 - pv.brake*.72;
      }
    }
    pv.v = u.v;
    /* Farbe je Instanz */
    COL.copy(WHITE);
    const hitAgo = g.time - (u.hitT || -9); if (hitAgo >= 0 && hitAgo < 0.12 && !u.derelict) COL.setScalar(1 + 1.2 * (1 - hitAgo / 0.12));
    if (u.ion) { const f = 0.75 + 0.25 * Math.sin(t * 23 + u.id); COL.multiply(TINT.ion.setRGB(0.8 * f + 0.2, 0.7 * f + 0.2, 1.1)); }
    if (u.acid) COL.multiply(TINT.acid);
    if (u.dormant) COL.multiply(TINT.gold);
    /* Fassung 24 »Ultra«: Gefechtslicht als Aufhellung der Instanzfarbe */
    if (S.ultra && E.fx && E.fx.glowAt) { GL[0] = GL[1] = GL[2] = 0; if (E.fx.glowAt(u.x, u.y, GL)) { COL.r += GL[0]; COL.g += GL[1]; COL.b += GL[2]; } }
    if (u.cloak || (u.abT && u.abT.cloak > 0)) { const f = 0.3 + 0.12 * Math.sin(t * 7 + u.id); COL.multiply(TINT.ion.setRGB(f * 0.8, f * 1.1, f * 1.6)); }
    if (gk > 0) COL.multiplyScalar(1 + 1.1 * gk * gk);
    if (lc !== undefined && g.time - lc < 0.45) COL.multiplyScalar(1 + 1.6 * (1 - (g.time - lc) / 0.45));
    /* Fassung 37: Geschütztürme folgen dem Ziel (zuletzt beschossen, sonst Angriffsziel) mit begrenzter Schwenkrate je
       Klasse; ohne Ziel schwenken sie in Ruhelage zurück. Rückstoß 0,25 s nach jedem Schuss. Winkel im Modellraum. */
    let aim = 0, rec = 0, aon = 0;
    if (pv.tp.tur && pv.lvl !== 2 && !u.derelict) {
      let tg = u.aimId && g.time - (u.fireT || -99) < 3 ? g.byId.get(u.aimId) : null; if (!tg && u.tgt) tg = g.byId.get(u.tgt);
      const has = !!(tg && !tg.dead), want = has ? va + cyaw - Math.atan2(tg.y - u.y, tg.x - u.x) : 0;
      if (has) { if (pv.ta === undefined || pv.ton < 0.02) pv.ta = want; else { const st = (def.cls === 'l' ? 1.3 : def.cls === 'm' ? 2.1 : 3.4) * dt, d = angDiff(want, pv.ta); pv.ta += Math.abs(d) <= st ? d : Math.sign(d) * st; } }
      pv.ton = (pv.ton || 0) + ((has ? 1 : 0) - (pv.ton || 0)) * Math.min(1, dt * (has ? 2.6 : 0.9));
      aim = pv.ta || 0; aon = pv.ton < 0.005 ? 0 : pv.ton;
      const fa = g.time - (u.fireT === undefined ? -99 : u.fireT); if (fa >= 0 && fa < 0.25) rec = (1 - fa / 0.25) * (0.3 + def.len * 0.005);
    }
    /* Fassung 38: Rohrmündungen der Türme in Weltlage (für Strahlen, Mündungsfeuer, Geschossstart und Aufladen) */
    const TU = pv.tp.turs;
    if (TU && E.fx && E.fx.MUZ && pv.lvl !== 2 && !u.derelict && !go && !yd) {
      let mz = E.fx.MUZ.get(u.id); if (!mz || mz.p.length < TU.length * 3) { mz = { p: new Float32Array(TU.length * 3), n: TU.length, f: 0, k: 0 }; E.fx.MUZ.set(u.id, mz); }
      for (let i = 0; i < TU.length; i++) { const q = TU[i], ph = q.rest + (((aim - q.rest + Math.PI) % TAU + TAU) % TAU - Math.PI) * aon; V3.set(q.x + Math.sin(ph) * q.len, q.y, q.z + Math.cos(ph) * q.len).applyMatrix4(M4); mz.p[i * 3] = V3.x; mz.p[i * 3 + 1] = V3.y; mz.p[i * 3 + 2] = V3.z; }
      mz.n = TU.length; mz.f = t;   /* Bildzeit: effects prüft mz.f === now */
    }
    /* Fassung 38: Aufladen vor schweren Schüssen (Railgun, Torpedo, Artillerie, schwere Kanone) – die letzte halbe Sekunde
       vor dem nächsten Schuss glüht die Mündung auf; nur im Gefecht (kurz zuvor gefeuert) */
    if (E.fx && E.fx.engineHalo && u.wcd && pv.lvl !== 2 && !u.derelict && g.time - (u.fireT === undefined ? -99 : u.fireT) < 6) {
      const W = def.wpn;
      for (let i = 0; i < W.length; i++) { const w = W[i], cd = u.wcd[i], hk = w.kind === 'rail' ? CHG.rail : w.kind === 'torp' ? CHG.torp : w.art ? CHG.art : w.kind === 'kin' && w.dmg >= 40 ? CHG.kin : null;
        if (!hk || !(cd > 0 && cd < 0.5)) continue;
        const f = 1 - cd / 0.5, mz = TU && E.fx.MUZ ? E.fx.MUZ.get(u.id) : null;
        let x, h, y; if (mz && mz.f === t) { const j = i % mz.n; x = mz.p[j * 3]; h = mz.p[j * 3 + 1]; y = mz.p[j * 3 + 2]; } else { const tg = u.aimId ? g.byId.get(u.aimId) : null, a = tg ? Math.atan2(tg.y - u.y, tg.x - u.x) : va; x = u.x + Math.cos(a) * def.r * 0.8; y = u.y + Math.sin(a) * def.r * 0.8; h = POS.y + 2; }
        E.fx.engineHalo(x, h, y, (3 + def.r * 0.35) * (0.4 + f), hk, 0.25 + 0.7 * f * f);
      }
    }
    push(set, k, COL, u.derelict ? 0.55 : pv.dv, cut, ccx, ccz, cca, aim, rec, aon, w0, w1, w2);
    /* Fassung 25: Lichthof am Triebwerk und Triebwerksband */
    if (E.fx && E.fx.engineHalo && k > 0.05 && !go) {
      const en = engOf(pv.tp);
      if (en) {
        V3.set(en.x, en.y, en.z).applyMatrix4(M4); const c = E.fx.rgb(ENG_COL[def.f] || '#8fe3ff');
        if (def.role !== 'fighter' || pv.lvl === 0) E.fx.engineHalo(V3.x, V3.y, V3.z, (def.len * 0.22 + en.sp * 1.5) * (0.55 + 0.45 * Math.min(1.4, k)), c, 0.4 * Math.min(1, k + 0.2));
        if (def.role !== 'fighter' && !def.swarm && E.fx.trailsOn()) ribbonStep(pv, u, def, t, k, c);
      }
    } else if (pv.tr) pv.tr.n = 0;
    if (def.role === 'fighter') continue;
    /* Fassung 24: Schadensstufen auch als Partikel – 1 Funken, 2 Funken + Qualm, 3 Rauchfahne + Brände, 4 Feuer und kleine Explosionen */
    if (fx && det > 0 && stage > 0 && !u.derelict) {
      const q = (det === 2 ? 1 : 0.5) * Math.min(60, dt * 60), pt = () => { const a = Math.random() * TAU, d = Math.random() * def.r * 0.6; PT.x = u.x + Math.cos(a) * d; PT.y = u.y + Math.sin(a) * d; return PT; };
      if (Math.random() < [0, 0.015, 0.04, 0.05, 0.06][stage] * q && fx.spark) { const p = pt(); fx.spark(p.x, p.y, 2 + stage, 40 + stage * 10, '#ffd27a'); }
      if (stage >= 2 && Math.random() < [0, 0, 0.025, 0.08, 0.13][stage] * q && fx.smoke) { const p = pt(); fx.smoke(p.x, p.y, def.r * (0.2 + stage * 0.07), 1); }
      if (stage >= 3 && Math.random() < (stage === 4 ? 0.07 : 0.03) * q && fx.fire) { const p = pt(); fx.fire(p.x, p.y, def.r * 0.18); }
      if (stage === 4 && Math.random() < 0.012 * q && fx.burst) { const p = pt(); fx.burst(p.x, p.y, def.r * 0.35); }
    }
    if (u.crip && fx && fx.spark && Math.random() < 4.8*dt) fx.spark(u.x + (Math.random() - 0.5) * def.r, u.y + (Math.random() - 0.5) * def.r, 3, 40, Math.random() < 0.5 ? '#ffd27a' : '#8fe8ff');
    if (u.derelict && fx && fx.spark && det > 1 && Math.random() < 1.8*dt) fx.spark(u.x + (Math.random() - 0.5) * def.r, u.y + (Math.random() - 0.5) * def.r, 2, 30, '#ffd27a');
    /* Zustände */
    if(u.type==='haven'&&u.hangar&&!u.derelict){
      const h=u.hangar,until=(h.lt||0)-g.time;
      if(h.dock>0&&until>0&&until<.32){
        const p=1-until/.32,y=-(h.side||1)*10,c=Math.cos(va),s=Math.sin(va);
        for(let i=0;i<(det>0?4:1);i++){
          const x=-15+36*p-5*i;
          disc(u.x+x*c-y*s,u.y+x*s+y*c,1.8-i*.18,'#c7ffff',.86);
        }
      }
    }
    if(u.fr!=null&&g.time-u.fr<.24&&det>0){
      const offset=def.len*.24;
      const phase=(u.sub&&u.sub.drive<.98)?-1:Math.sin(u.id*2.7);
      const x=u.x+Math.cos(va)*offset*phase,y=u.y+Math.sin(va)*offset*phase;
      disc(x,y,3.8,'#75ffc2',.64);
      ring(x,y,3+6*(g.time-u.fr)/.24,'#96ffd7',1.2,{alpha:.78});
    }
    if(u.sub&&u.sub.drive<.45&&!u.derelict&&det>0)disc(u.x-Math.cos(va)*def.len*.43,u.y-Math.sin(va)*def.len*.43,3.8,'#ff8154',.54);
    if (u.dormant) disc(u.x, u.y, def.r * 1.8, '#ffd27a', 0.14 + 0.08 * Math.sin(t * 2 + u.id));
    if (u.dome > 0) dome(u.x, u.y, def.r * 1.5 + 6, t);
    if (u.abT && u.abT.invuln > 0) { ring(u.x, u.y, def.r * 1.4 + 4, '#ffe6a0', 2.5, { alpha: 0.6 + 0.3 * Math.sin(t * 10) }); disc(u.x, u.y, def.r * 2.2, '#ffd27a', 0.12); }
    if (u.crip) { ring(u.x, u.y, def.r + 14, '#ffb347', 2, { dash: 5, alpha: 0.45 + 0.3 * Math.sin(t * 4 + u.id) }); const k = Math.max(0, (u.crip - g.time) / 75); ring(u.x, u.y, def.r + 19, '#ffb347', 2.5, { a0: -Math.PI / 2, a1: -Math.PI / 2 + TAU * k, alpha: 0.8 }); }   /* Fassung 23: manövrierunfähig, Bogen = Zeit bis flott */
    if (u.limp) ring(u.x, u.y, def.r + 12, '#7df9a0', 1.4, { dash: 4, alpha: 0.5 });
    if (u.truce > 0) ring(u.x, u.y, def.r + 4, '#ffffff', 1, { dash: 3, alpha: 0.5 });
    if (u.jamT > g.time) { const a0 = -t * 4 + u.id; for (let i = 0; i < 3; i++) ring(u.x, u.y, def.r + 5, '#c9a0ff', 1.5, { a0: a0 + i * TAU / 3, a1: a0 + i * TAU / 3 + 0.9, alpha: 0.7 }); }   /* Fassung 22: gestört */
    if (u.marked > g.time) { const r = def.r + 9, a0 = t * 2; for (let i = 0; i < 4; i++) ring(u.x, u.y, r, '#ffb86b', 2, { a0: a0 + i * Math.PI / 2, a1: a0 + i * Math.PI / 2 + 0.8 }); }
    if (u.para) { const n = Math.min(4, u.para.n); for (let i = 0; i < n; i++) { const a = t * 2 + i * TAU / n; ring(u.x, u.y, def.r * 0.8, '#ff9ad6', 3, { a0: a - 0.12, a1: a + 0.12 }); } }
    if (u.boarding > 0) { const n = Math.min(8, Math.ceil(u.boarding / 12)), c = pcol(u.boardBy); for (let i = 0; i < n; i++) { const a = t * 3 + i * TAU / n; ring(u.x, u.y, def.r * 0.7, c, 2.5, { a0: a - 0.1, a1: a + 0.1 }); } }
    if (u.cocoon) { const kk = 1 - u.cocoon.t / u.cocoon.t0, r = def.r * 1.3 + 4; disc(u.x, u.y, r * 1.1, '#6f4d85', 0.6); ring(u.x, u.y, r * 0.7, '#d6ff6a', 2, { a0: -Math.PI / 2, a1: -Math.PI / 2 + TAU * kk }); }
  }
  /* Fassung 37: Landung – Abbild fliegt in 0,35 s in den Hangar (Heck des Trägers, folgt ihm) und schrumpft */
  for (let i = E.land.length - 1; i >= 0; i--) {
    const q = E.land[i], age = g.time - q.t0, a = age / 0.35, def = shipDef(q.type); if (!def || a >= 1 || a < 0) { E.land.splice(i, 1); continue; }
    const par = g.byId.get(q.par); if(!par||par.dead||par.owner!==q.owner){E.land.splice(i,1);continue} let bx = q.bx, by = q.by; if (par && !par.dead) { const pa = par.ang + Math.PI, d = par.type === 'haven' ? 36 : par.def.r * 0.55; bx = par.x + Math.cos(pa) * d; by = par.y + Math.sin(pa) * d; }
    GV.x = bx; GV.y = by; GV.owner = q.owner; GV.abT = null; GV.ion = 0; if (!vis(GV) || !inView(bx, by, 80, 10)) continue;
    const e = a * (2 - a), x = q.x + (bx - q.x) * e, y = q.y + (by - q.y) * e, set = setOf(tplOf(def, pcol(q.owner)), 'normal', lodPick(x, 0, y, def.len));
    POS.set(x, (par && par.type === 'haven' ? 10.5 - 4.5*a : 1.2 - a * 1.5), y); EUL.set(0, Math.PI / 2 - q.ang - angDiff(par.ang,q.ang)*a, 0); QUAT.setFromEuler(EUL); SCL.setScalar(1 - 0.75 * a); M4.compose(POS, QUAT, SCL);
    COL.setScalar(1 + 1.4 * a); push(set, 0.5 * (1 - a), COL, 0);
  }
  /* Fassung 36: Eintritt ins Sprungtor – Abbild fliegt weiter und verschwindet Bug voran in der Torebene */
  for (let i = E.gin.length - 1; i >= 0; i--) {
    const q = E.gin[i], u = g.byId.get(q.id), def = u && !u.dead ? u.def : null; if (!def) { E.gin.splice(i, 1); continue; }
    const dx = Math.cos(q.ang), dy = Math.sin(q.ang), p0 = (q.x - q.gx) * dx + (q.y - q.gy) * dy, dist = def.len * 0.5 + 8 - p0;
    const v = Math.max(q.v, dist / 1.3, 30), age = g.time - q.t0, sd = v * age;
    if (sd >= dist || age < 0 || dist <= 0) { E.gin.splice(i, 1); continue; }
    GV.x = q.x; GV.y = q.y; GV.owner = u.owner; GV.abT = u.abT; GV.ion = u.ion; if (!vis(GV) || !inView(q.gx, q.gy, def.len + 80, 10)) continue;   /* sichtbar wie das Schiff am Tor */
    const f = sd / dist, x = q.x + dx * sd, y = q.y + dy * sd, set = setOf(tplOf(def, pcol(u.owner)), 'normal', lodPick(x, 0, y, def.len));
    POS.set(x, Math.sin(t * 1.1 + u.id * 0.7) * (def.len < 40 ? 0.5 : 0.9), y); EUL.set(0, Math.PI / 2 - q.ang, 0); QUAT.setFromEuler(EUL); SCL.set(1, 1, 1 + 0.35 * f * f); M4.compose(POS, QUAT, SCL);
    COL.setScalar(1 + 1.3 * f * f); push(set, f > 0.85 ? -1 : 1 - f * 0.6, COL, 0, -(GATE_CUT[q.mode] || 2), q.gx, q.gy, q.ang);
  }
  if ((E.sweep = (E.sweep || 0) + 1) % 30 === 0) { for (const id of E.prev.keys()) { const u = g.byId.get(id); if (!u || u.dead) E.prev.delete(id); } for (const [id, q] of E.gout) if (g.time - q.t0 > 3 || g.time < q.t0) E.gout.delete(id); for (const [id, t0] of E.lch) if (g.time - t0 > 3 || g.time < t0) E.lch.delete(id); for (const [id, q] of E.yd) if (t - q.t0 > 4 || t < q.t0) E.yd.delete(id); for (const [id, q] of E.jolt) if (t - q.t0 > 2 || t < q.t0) E.jolt.delete(id); for (const [id, t0] of E.wdie) if (t - t0 > 30 || t < t0) E.wdie.delete(id); if (E.fx && E.fx.MUZ) for (const id of E.fx.MUZ.keys()) { const u = g.byId.get(id); if (!u || u.dead) E.fx.MUZ.delete(id); } }
  /* Wracks */
  const ruinLive = new Set();
  for (const w of g.wrecks) {
    if (w.ruin) { if (seen(w.x, w.y) && inView(w.x, w.y, w.r * 1.4, w.r * 0.6)) { ruinLive.add(w.id); ruinStep(w, g, pcol(w.owner), t); } continue; } /* Fassung 22 */
    if (!seen(w.x, w.y) || !inView(w.x, w.y, 60, 5)) continue;
    const u = g.byId.get(w.id), def = (u && u.def) || (typeof SHIPS !== 'undefined' && SHIPS[w.type]); if (!def) continue;
    const wl = lodPick(w.x, 0, w.y, def.len), set = setOf(tplOf(def, pcol(w.owner)), 'wreck', wl), left = w.until - g.time, kf = Math.max(0.05, Math.min(1, left / 20));
    /* Fassung 38: Todeskampf – frische Wracks großer Schiffe bleiben erst ganz, kippen, sacken ab und brennen (Bildzeit,
       passend zu den Kettenexplosionen in effects); danach brechen sie wie bisher */
    let ageH = Math.max(0, 120 - left);
    if ((def.cls === 'm' || def.cls === 'l') && !def.swarm && E.fx && E.fx.dieDelay) {
      const DT = E.fx.dieDelay(def.r); let w0 = E.wdie.get(w.id);
      if (w0 === undefined && ageH < DT) { w0 = t-ageH; E.wdie.set(w.id, w0); }
      if (w0 !== undefined) {
        const aR = t - w0;
        if (aR < DT) {
          const f = aR / DT, side = Math.sin(w.id * 1.7) >= 0 ? 1 : -1, jit = (1 - f) * 0.5;
          const dset = setOf(tplOf(def, pcol(w.owner)), 'normal', wl);
          const ph = w.id * 11.7 + t * 76;
          POS.set(w.x + .5*Math.sin(ph)*jit, -1.6*f*f + .5*Math.sin(1.7*ph)*jit, w.y + .5*Math.cos(1.3*ph)*jit);
          EUL.set(0.08 * f, Math.PI / 2 - w.ang, side * 0.42 * f * f); QUAT.setFromEuler(EUL); SCL.set(1, 1, 1); M4.compose(POS, QUAT, SCL);
          COL.setScalar(1.02 + .23*Math.max(0,Math.sin(t*23+w.id)));
          push(dset, Math.sin(ph)>0 && f<.74 ? (.46+.16*Math.cos(ph*1.6))*(1-f) : -1, COL, .55+.45*f);
          continue;
        }
        ageH = aR - DT;
      }
    }
    /* Fassung 24: Kreuzer und Schlachtschiffe brechen in zwei Hälften, die auseinandertreiben und an der Bruchkante glühen */
    if ((def.cls === 'm' || def.cls === 'l') && !def.swarm && (wl===0||(wl===1&&ageH<8))) {
      // Am Bruchpunkt Lage und Rotation des intakten Rumpfs übernehmen.
      // Beide Hälften driften auseinander und taumeln mit gegenläufigem Drall.
      const k = Math.min(1,ageH/5), e=1-Math.pow(1-k,3);
      const spin=Math.sin(w.id*1.7)>=0 ? 1 : -1;
      const glowK = Math.max(0,1-ageH/18);
      for (const side of [1,-1]) {
        const a=w.ang+e*(.11*Math.sin(w.id)+side*spin*(.24+.09*Math.sin(w.id*3)));
        const sep=side*e*Math.max(8,def.len*(def.cls==='l'?.24:.31));
        const cx=w.x+Math.cos(w.ang)*sep, cz=w.y+Math.sin(w.ang)*sep;
        const roll=spin*.42*(1-e)+side*e*.59;
        POS.set(cx,-1.6-e*2+side*e*def.r*.12,cz);
        EUL.set(.08*(1-e)+side*e*.16,Math.PI/2-a,roll);
        QUAT.setFromEuler(EUL); SCL.set(1,1,1); M4.compose(POS,QUAT,SCL);
        COL.setScalar(kf); push(set, -1, COL, 0.35 + 0.65 * glowK, side, cx, cz, a);
        if (fx && det > 0 && glowK > 0 && Math.random() < 3*dt * glowK * (det === 2 ? 1 : 0.5)) { if (fx.fire && Math.random() < 0.5) fx.fire(cx, cz, def.r * 0.15); else if (fx.smoke) fx.smoke(cx, cz, def.r * 0.25, 1); }
      }
      continue;
    }
    POS.set(w.x, -2, w.y); EUL.set(Math.cos(w.id) * 0.12, Math.PI / 2 - (w.ang + Math.sin(w.id) * 0.3), Math.sin(w.id) * 0.3); QUAT.setFromEuler(EUL); SCL.set(1, 1, 1); M4.compose(POS, QUAT, SCL);
    COL.setScalar(kf); push(set, -1, COL, 0.4);
  }
  finish();
  for (const [id, m] of E.ruins) if (!ruinLive.has(id)) { if (g.wrecks.some(w => w.id === id && w.ruin)) m.visible = false; else { E.root.remove(m); E.ruins.delete(id); } }
  for (let i = E.domeN; i < E.domes.length; i++) E.domes[i].visible = false;
  /* Stationen */
  const live = new Set();
  for (const b of g.bldgs) {
    if (b.dead) continue;
    live.add(b.id);
    const col = pcol(b.owner), key = stationKey(b, col);
    let e = E.stations.get(b.id);
    if (!e || e.key !== key) { if (e) dropStation(e); e = stationEntry(b, col); E.stations.set(b.id, e); }
    const sh = vis(b) && inView(b.x, b.y, b.def.r * 1.4, b.def.r * 0.6);
    if (!sh) { if (e.m) e.m.visible = false; if (e.far) e.far.visible = false; continue; }
    /* fern und fertig: Fernmodell (ein Draw-Call), sonst Vollmodell */
    const useFar = farSt && b.done && !(b.role==='turret'&&b.tgt), m = useFar ? farStation(e) : fullStation(e);
    if (useFar) { if (e.m) e.m.visible = false; } else if (e.far) e.far.visible = false;
    m.visible = true; m.position.set(b.x, 0, b.y);
    const v = vis(b);
    if (useFar) {
      if (b.upg) ring(b.x, b.y, b.def.r + 6, '#ffffff', 2, { dash: 4, a0: -Math.PI / 2, a1: -Math.PI / 2 + TAU * (b.upg.prog || 0) });
      if (b.role === 'super' && v) ring(b.x, b.y, b.def.r + 4, '#ffb86b', 3, { alpha: 0.55, a0: -Math.PI / 2, a1: -Math.PI / 2 + TAU * Math.min(1, b.charge || 0) });
      continue;
    }
    if (!b.done) {
      /* Fassung 24: Zusammenbau von der Mitte nach außen, Schweißfunken an der Front */
      if (e.bU) { e.bU.uBP.value = Math.max(0.03, b.prog); e.bU.uBC.value.set(b.x, 0, b.y); e.bU.uBR.value = e.bR || b.def.r; m.scale.set(1, 1, 1); } else m.scale.set(1, 0.08 + 0.92 * b.prog, 1);
      if (e.bU && b.bld && v && fx && fx.spark && det > 0 && Math.random() < 30*dt) { const a = Math.random() * TAU, rr = (e.bR || b.def.r) * 1.12 * Math.max(0.03, b.prog); fx.spark(b.x + Math.cos(a) * rr, b.y + Math.sin(a) * rr, 2, 40, '#ffe2a0'); }
      ring(b.x, b.y, b.def.r, '#c8dcff', 1.5, { dash: 6, alpha: 0.5 });
      ring(b.x, b.y, b.def.r, col, 3, { a0: -Math.PI / 2, a1: -Math.PI / 2 + TAU * b.prog });
      if (b.bld && v && fx && fx.spark && det > 0 && Math.random() < 15*dt) fx.spark(b.x + (Math.random() - 0.5) * b.def.r, b.y + (Math.random() - 0.5) * b.def.r, 1, 30, '#ffe9a0');
      animate(m, t, dt);
      continue;
    }
    m.scale.set(1, 1, 1);
    /* Geschütze, Ladung, Werft */
    if (b.aimA !== undefined && b.aimA !== e.aimA) { e.aimA = b.aimA; applyAim(m, b.aimA); }
    if(b.role==='turret'&&Number.isFinite(b.aimA)){
      const ca=Math.cos(b.aimA),sa=Math.sin(b.aimA),tip=m.userData.tip61;
      const back=typeof recoil61==='function'?recoil61(b):0;
      if(m.userData.u?.uKick61)m.userData.u.uKick61.value.set(ca*back,sa*back);
      if(tip&&E.fx?.MUZ){
        const mz=e.tip61||(e.tip61={n:1,k:0,p:new Float32Array(3)});
        mz.p[0]=b.x+tip.x+ca*(tip.r-back);mz.p[1]=tip.y;mz.p[2]=b.y+tip.z+sa*(tip.r-back);mz.f=t;
        E.fx.MUZ.set(b.id,mz);
      }
    }
    if(b.role==='yard'||b.role==='dock'){
      const active=det>0&&!b.off&&(b.role==='yard'?b.q?.length>0:b.work60!=null&&g.time-b.work60<.24);
      if(active&&!e.tools61)e.tools61=tools61(m,b.role,mats(e.f,e.color),b.def.r);
      if(e.tools61){
        e.tools61.visible=!!active;
        if(active)e.tools61.position.z=b.def.r*.38*Math.sin(t*2.7+b.id);
      }
    }
    if (b.role === 'super' && Math.abs((b.charge || 0) - e.charge) > 0.004) { e.charge = b.charge || 0; applyCharge(m, Math.min(1, e.charge)); }
    if (b.role === 'yard' && e.berth) {
      const q0 = b.q && b.q.length ? b.q[0].id : '';
      let def = null; if (q0) { const any = g.ships.find(u => u.type === q0); def = any ? any.def : shipDef(q0); }
      berthShip(e, def ? q0 : '', def, col);
      if (e.berthMats) { const op = 0.15 + 0.6 * (b.qp || 0); for (const mm of e.berthMats) mm.opacity = op; }
      if (e.berthU && e.berthM) {
        const U = e.berthU, bm = e.berthM; bm.updateMatrixWorld(true); bm.getWorldPosition(U.uBC.value); U.uBA.value.set(0, 0, 1).transformDirection(bm.matrixWorld); U.uBA.value.y = 0; U.uBA.value.normalize();
        U.uBR.value = (e.berthLen || 40) * 0.55; U.uBP.value = Math.max(0.02, Math.min(1, b.qp || 0));
        if (v && !b.off && fx && fx.spark && det > 0 && Math.random() < 21*dt) { const d = -U.uBR.value + 2 * U.uBR.value * U.uBP.value, c = U.uBC.value, a = U.uBA.value, sx = (Math.random() - 0.5) * U.uBR.value * 0.4; fx.spark(c.x + a.x * d - a.z * sx, c.z + a.z * d + a.x * sx, 2, 35, '#ffe2a0'); }
      }
    }
    if (b.upg) ring(b.x, b.y, b.def.r + 6, '#ffffff', 2, { dash: 4, a0: -Math.PI / 2, a1: -Math.PI / 2 + TAU * (b.upg.prog || 0) });
    if (b.role === 'super' && v) { const full = b.charge >= 1; ring(b.x, b.y, b.def.r + 4, '#ffb86b', 3, { alpha: full ? 0.6 + 0.3 * Math.sin(t * 5) : 0.55, a0: -Math.PI / 2, a1: -Math.PI / 2 + TAU * Math.min(1, b.charge || 0) }); if (full && b.owner === vp) disc(b.x, b.y, b.def.r * 1.6, '#ffb070', 0.14 + 0.08 * Math.sin(t * 4)); }
    if (b.give > 0 && v) ring(b.x, b.y, b.def.r * 1.15, '#8fe3ff', 2, { alpha: 0.18 });
    if (b.role === 'spore' && v) { const lv = b.def.lv[b.lv - 1], r = lv && lv.aura; if (r) { disc(b.x, b.y, r, '#b4ff3c', 0.13); ring(b.x, b.y, r, '#b4ff3c', 1, { dash: 5, alpha: 0.3 }); } }
    if (b.boarding > 0 && v) { const n = Math.min(10, Math.ceil(b.boarding / 12)), c = pcol(b.boardBy); for (let i = 0; i < n; i++) { const a = t * 2.5 + i * TAU / n; ring(b.x, b.y, b.def.r * 0.6, c, 3, { a0: a - 0.08, a1: a + 0.08 }); } }
    if (v && fx && det > 1 && b.hull < b.hullMax * 0.5 && Math.random() < 7.2*dt) { if (fx.smoke) fx.smoke(b.x + (Math.random() - 0.5) * b.def.r, b.y + (Math.random() - 0.5) * b.def.r, 14, 1); if (fx.spark && Math.random() < 0.3) fx.spark(b.x, b.y, 2, 50, '#ffd27a'); }
    if(!b.off && (b.role!=='yard'||b.q?.length))animate(m,t,dt);
  }
  for (const [id, e] of E.stations) if (!live.has(id)) { dropStation(e); E.stations.delete(id); }
  if (det > 0) traffic(g, dt, view.visAt || seen, pcol); else if (TR.body) { TR.body.visible = false; TR.glow.visible = false; }
  /* Fassung 22: Schildwälle (stehend: Feld; eigener ohne Feld: gestrichelte Linie) */
  WALLS.n = 0;
  for (const b of g.bldgs) {
    if (b.dead || b.role !== 'wall' || !b.done || !vis(b)) continue;
    const a = b.link ? g.byId.get(b.link) : null; if (!a || a.dead) continue;
    const mx = (b.x + a.x) / 2, my = (b.y + a.y) / 2;
    if (!seen(mx, my) || !inView(mx, my, Math.hypot(a.x - b.x, a.y - b.y) / 2 + 40, 30)) continue;
    if (b.up) wallField(b, pcol(b.owner), g.time, t);
    else if (b.owner === vp) line(b.x, b.y, a.x, a.y, '#ffffff', 1.5, { dash: 1, alpha: 0.3 });
  }
  for (let i = WALLS.n; i < WALLS.list.length; i++) WALLS.list[i].visible = false;
  void FACS;
}
export function clearEntities() {
  if (!E.root) return;
  /* Beim Kartenwechsel werden auch die Stationsgeometrien und die letzte
     Referenz auf die gemeinsamen Schiffspuffer frei. Für grow() bleibt dropGeo
     unverändert, denn dort übernimmt ein neues Mesh die alten Puffer. */
  S.scene.remove(E.root);
  releaseTree(E.root, S.scene);
  E.fleetScene = null; E.visibleCount = 0;
  E.root.clear();
  S.scene.add(E.root);
  E.sets.clear(); E.tpl.clear(); E.prev.clear(); E.born.clear(); E.gin.length = 0; E.gout.clear();
  E.lch.clear(); E.land.length = 0; E.yd.clear(); E.jolt.clear(); E.wdie.clear();
  if (E.fx && E.fx.MUZ) E.fx.MUZ.clear();
  TR.list.length = 0; TR.body = TR.glow = null;
  FARST.clear(); STPL.clear(); PRE.length = 0; WP.length = 0;
  E.stations.clear(); E.ghost.clear(); E.ghostCur.length = 0; E.ruins.clear();
  E.domes.length = E.domeN = 0;
  WALLS.list.length = 0; WALLS.n = 0;
}
export function disposeEntities() {
  clearEntities();
  if (E.root) { S.scene.remove(E.root); E.root = null; }
  E.domeMat?.dispose(); E.domeMat = null;
}
export const _E = E;
export function entityStats() { let sets = 0, inst = 0; for (const s of E.sets.values()) { sets++; inst += s.ims.length; } return { tpl: E.tpl.size, sets, ims: inst, stations: E.stations.size, pre: PRE.length, lod: lodStats() }; }
