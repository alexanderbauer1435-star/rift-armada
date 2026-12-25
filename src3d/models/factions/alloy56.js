/* 1.0.56 – fraktions- und rollenabhängige Anbauten in den Einheiten des
   jeweiligen Schiffsbauers. Sie werden VOR Instanzbildung und LOD gebacken.
   x = Steuerbord, y = oben, z = Bug. Die zweite Seite teilt die Geometrie. */
import * as THREE from 'three';
import { mm as marsMetals } from './mars.js';

// Eine konische Strebe zwischen zwei Anschlusspunkten. Nur zwölf Dreiecke.
// Breite liegt quer zur Verbindungslinie, Stärke in der lokalen Hochachse.
function strut(root, mat, from, to, width, height, end = 1) {
  const [x, y, z] = from, dx = to[0] - x, dy = to[1] - y, dz = to[2] - z;
  const length = Math.hypot(dx, dy, dz);
  const geom = new THREE.BoxGeometry(width, height, length);
  if (end !== 1) {
    const p = geom.attributes.position;
    for (let i = 0; i < p.count; i++) {
      if (p.getZ(i) > 0) p.setXY(i, p.getX(i) * end, p.getY(i) * end);
    }
    geom.computeVertexNormals();
  }
  const m = new THREE.Mesh(geom, mat);
  m.position.set(x + dx * .5, y + dy * .5, z + dz * .5);
  m.rotation.set(-Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(dx, dz), 0, 'YXZ');
  m.castShadow = m.receiveShadow = !mat.isMeshBasicMaterial;
  root.add(m);
}

// Detail 1 zeigt die Silhouette, Detail 2 die mechanischen Teile,
// Detail 3 auch einzelne Kühlrippen, Leitungen, Positions- und Lauflichter.
export function alloy56(id, g, M, def, level) {
  const hi = level >= 2, ultra = level >= 3;
  let arm;
  const bar = (...args) => strut(arm || (arm = new THREE.Group()), ...args);
  const pin = (mat, x, y, z, w, h, d) => bar(mat, [x, y, z - d/2], [x, y, z + d/2], w, h);
  // Dieselben Werkstoffe wie am Grundmodell verwenden, damit die Teile
  // bei der Instanzbildung mit dessen Materialgruppen verschmelzen.
  if (def.f === 'mars') M = marsMetals(M);
  const { glow, glowSoft, light, gold } = M;
  const trim = id === 'prospector' || id === 'boarder' ? oxide : M.trim;
  const hull = M._halo?.hull || M.hull, dark = M._halo?.dark || M.dark;
  const plate = M._halo?.armor || M.hull2;
  const amber = M._halo?.amber || glow;

  // Das rote Email der Legion wird wie die anderen untexturierten Farbfelder
  // zu Vertexfarben gebündelt. Es braucht keinen transparenten Renderpass.
  const enamel = garnet;
  const rib = (mat, x, y, z, w, h, n, gap, d) => {
    for (let j = 0; j < n; j++) pin(mat, x, y, z + j * gap, w, h, d);
  };
  switch (id) {
    // Allianz – Panzersegmente, Startschienen, blaue Leitkanten.
    case 'lancer':   // Ölkühler zu beiden Seiten der Bugwaffe
      bar(plate, [2, .5, 1], [3.8, 1, 13], 3.2, 2.4, .44);
      if (hi) {
        bar(trim, [2.8, 1.55, 2], [3.9, 1.51, 13], 1.45, .34, .6);
        bar(hull, [3.9, 1, 12], [2, .1, 17], 1.5, 1.25, .48);
        bar(glowSoft, [4.23, .95, 6], [4.47, 1, 12], .22, .45);
      }
      if (ultra) rib(dark, 3.2, 1.76, 4.5, 1.36, .12, 4, .76, .28);
      break;
    case 'wren':     // Rückwärts gepfeilte Antennengabel
      bar(trim, [1.7, .85, -7], [8.9, 2.2, -13.6], 2.55, .8, .25);
      if (hi) {
        bar(plate, [3, 1.2, -8], [8.9, 2.15, -12.7], 1.8, .57, .16);
        bar(M._v2.gun, [8, 2, -12.4], [8.7, 3.9, -15], .74, .82, .3);
        pin(glow, 8.67, 3.88, -15, .41, .32, .8);
      }
      if (ultra) bar(glowSoft, [2, 1.58, -7.3], [7, 2.22, -11.9], .16, .15);
      break;
    case 'pathfinder': // Ausfahrbare Schweißköpfe oberhalb der Kanzel
      bar(plate, [2, 1, 5], [5.1, 3.9, 8], 1.5, 1.5, .82);
      if (hi) {
        bar(trim, [5.1, 3.9, 8], [5.1, 2.75, 15], 1.6, 1.46, .66);
        bar(dark, [5.1, 2.75, 14.6], [4.2, 1.75, 17.4], .75, .81, .77);
        pin(amber, 4.2, 1.75, 17.5, .62, .68, .69);
      }
      if (ultra) rib(light, 5.1, 4.57, 7.7, 1.17, .18, 3, .46, .17);
      break;
    case 'hauler':   // Lastbügel mit getrennten Klammern je Container
      pin(trim, 3.88, 1.21, -4.7, .83, 1.65, 20.5);
      if (hi) {
        for (const z of [-11.7, -6.6, -.8, 4.3]) {
          bar(plate, [4.3, .35, z], [3.25, 2.54, z], 1.3, 1.14);
          bar(hull, [3.25, 2.54, z], [.05, 2.54, z], 1.27, .73);
        }
        pin(amber, 4.24, 1.25, 1.7, .22, .47, 2.9);
      }
      if (ultra) for (const z of [-11.7, -6.6, -.8, 4.3]) pin(plate, 3.08, 2.86, z, 1.05, .2, .8);
      break;
    case 'haven':    // Seitendecks mit abgesenkten Landerampen
      bar(plate, [14, 3.7, -7], [21, 3.05, -11], 27, 2.3, .61);
      if (hi) {
        bar(trim, [20.4, 3.85, -19.3], [20.4, 3.85, -4.1], 2.9, 1.4);
        bar(hull, [20.4, 3.85, -4.4], [15.5, 4.25, 4.8], 2.9, 1.4, .65);
        bar(dark, [17.9, 4.45, -19], [17.9, 4.45, -4], 2.25, .36);
        rib(glow, 18, 4.69, -17.8, 1.72, .19, 5, 3.2, 1.22);
      }
      if (ultra) rib(light, 21.76, 4.35, -18.3, .42, .48, 8, 1.88, .61);
      break;
    case 'fighter':  // V-Leitwerk
      bar(trim, [1.2, .32, -3.2], [3.2, 2.38, -5.7], 1.32, .45, .47);
      if (hi) bar(plate, [1.2, .58, 1.85], [5.7, .52, -2.71], 1, .38, .56);
      if (ultra) pin(glow, 3.2, 2.38, -5.7, .32, .24, .69);
      break;
    case 'aegis':    // Zusätzliche Schildprojektoren am Außenrand
      bar(plate, [9.4, 1.3, -3], [15.3, 2.1, -3], 8.5, 2.55, .62);
      if (hi) {
        for (const side of [-1, 1]) {
          bar(trim, [14.2, 2.8, -3], [12.4, 4.4, -3 + side * 7.3], 2.45, 1.95, .7);
          bar(glowSoft, [14.4, 3.72, -3], [12.57, 5.08, -3 + side * 7.25], .64, .48, .7);
        }
      }
      if (ultra) for (const side of [-1, 1]) pin(light, 12.35, 4.58, -3 + side * 7.3, 1.29, .75, .59);
      break;
    case 'beacon':   // Hintere Doppelpeiler, unabhängig von der Frontschüssel
      bar(trim, [1.5, 1, -7.9], [6.8, 2.3, -11.9], 2.6, 1.1, .6);
      if (hi) {
        bar(plate, [6.2, 2.3, -11.5], [6.9, 4.6, -11.8], 1.45, 1.6, .7);
        pin(hull, 6.9, 4.6, -11.8, 1.37, 1.26, 7.1);
        pin(glowSoft, 6.9, 5.18, -11.8, .44, .29, 6.6);
      }
      if (ultra) rib(trim, 6.9, 4.6, -14.9, 1.7, 1.35, 4, 2.1, .26);
      break;
    case 'reckoning': // Schräg abgesetzte Speicherspulen der Lanze
      bar(plate, [4.5, .1, -6], [7.6, 1.5, 9.5], 5.4, 4.3, .6);
      if (hi) {
        bar(M._halo.red, [7.65, 1.5, 8.8], [3.1, .1, 21.5], 3.2, 2.75, .38);
        bar(plate, [3.1, .1, 21.5], [1.22, -4.6, 25.8], 1.57, 1.4, .88);
        bar(M._halo?.lance || glowSoft, [7.7, 2.9, 9], [3.1, .83, 21.5], .79, .37, .4);
        rib(hull, 7.27, 2.93, 1.95, 2, .78, 4, 2, .95);
      }
      if (ultra) rib(dark, 7.3, 3.36, 1.95, 1.48, .13, 4, 2, .37);
      break;
    case 'catapult':  // Hydraulische Stützen und Seitenführungen
      bar(trim, [3.9, .92, -6], [8.15, .91, 4.4], 2.9, 2.4, .58);
      if (hi) {
        bar(plate, [8.15, .91, 4.4], [2.1, 4.9, 6.05], 1.45, 1.85, .58);
        bar(hull, [8.05, 1.44, 4.36], [4.55, 3.65, 5.39], 1.1, 1.27);
        bar(trim, [1.58, 5.82, 1], [1.63, 6.9, 24], .76, .81, .7);
        bar(glowSoft, [1.99, 5.91, 4], [1.94, 6.76, 23], .22, .26);
      }
      if (ultra) rib(dark, 8, 1.91, 2.81, 1.23, .36, 3, .52, .23);
      break;
    case 'tripwire': // Offene Ausstoßführungen mit Lauflichtern
      bar(plate, [9, .8, 4], [11.4, 2.3, 5], 2, 1.6);
      if (hi) {
        bar(trim, [11.3, 2.3, 5], [11.3, 2.65, -18], 1.52, 1.55, .72);
        for (const z of [-7, -16]) bar(plate, [9, .35, z], [11.3, 2.45, z], 1.6, 1.2);
        rib(amber, 11.35, 3.21, -15.4, 1, .31, 5, 4.9, 1.65);
      }
      if (ultra) rib(hull, 11.35, 2.41, -17.32, 1.88, 1.76, 5, 4.9, .45);
      break;
    // Mars – Schubvektoren, Kühlstreben, gerippte Rohstoff- und Truppenschotts.
    case 'needle':   // Gegabelte Kühlflächen am Fackelantrieb
      bar(trim, [1.85, .72, -4.5], [6.8, 1.15, -13.1], 3.05, 1.04, .23);
      if (hi) {
        bar(plate, [2.4, .94, -4], [6.2, 1.31, -10.8], 1.82, .72, .4);
        bar(glowSoft, [2.5, 1.32, -4.35], [6.01, 1.55, -10.65], .33, .18, .64);
      }
      if (ultra) bar(dark, [4.1, 1.37, -8], [5.15, 2.67, -11.2], .47, .79, .29);
      break;
    case 'wasp':  // Schubschalen zum Schutz der vorderen Torpedos
      bar(trim, [2.29, .1, 4], [4.65, .21, 12.25], 2.75, 1.91, .36);
      if (hi) {
        bar(plate, [2.35, .89, 4.1], [3.58, 1.12, 12.35], 1.98, 1.03, .41);
        bar(glowSoft, [2.53, 1.44, 4.4], [3.59, 1.35, 12], .29, .23, .6);
        pin(trim, 4.63, .22, 12.5, .76, .77, 3.9);
      }
      if (ultra) pin(light, 4.63, .22, 14.43, .48, .48, .31);
      break;
    case 'hedgehog': // Dreigeteilter Splitterschutz zwischen den PDC-Kragen
      bar(trim, [3, 1.62, .5], [6.5, 3.86, .5], 8.7, 2.3, .77);
      if (hi) {
        pin(plate, 6.22, 4.51, .5, 2.6, 1.24, 8.28);
        for (const z of [-2.4, .5, 3.4]) {
          bar(trim, [5.9, 4.41, z], [8.52, 6.84, z - 1.1], 2.8, 1.65, .32);
          pin(glowSoft, 8.49, 6.81, z - 1.1, .61, .57, .81);
        }
      }
      if (ultra) rib(dark, 6.44, 4.95, -2.57, 2.36, .86, 5, 1.54, .38);
      break;
    case 'longshot': // Seitliche Rücklaufzylinder der Railgun
      bar(trim, [1.43, .2, -6.5], [3.66, 1.4, 3.37], 2.65, 2.68, .54);
      if (hi) {
        bar(plate, [3.64, 1.36, 3.32], [1.1, .4, 12.3], 1.51, 1.46, .43);
        bar(glowSoft, [3.69, 2.09, 3.35], [1.17, .71, 12.19], .39, .24, .69);
        bar(trim, [1.2, .28, 12.19], [1.2, .22, 17], .75, .67, .59);
      }
      if (ultra) rib(hull, 3.44, 1.39, .3, 1.73, 1.74, 3, 1.37, .42);
      break;
    case 'spear': // Wärmetauscher für den Durchschuss
      bar(trim, [2, .5, 11], [7, 1.12, -2.9], 4.2, 3.24, .59);
      if (hi) {
        bar(plate, [6.55, 1.1, -2.75], [6.55, 1.75, 14], 2.8, 2.75, .61);
        bar(trim, [6.55, 1.75, 14], [1.3, .3, 24.7], 2.5, 2.1, .41);
        rib(glowSoft, 6.57, 2.62, .14, 1.56, .39, 6, 2.22, .82);
        bar(glowSoft, [6.55, 2.8, 14], [1.34, .79, 24.63], .34, .27, .61);
      }
      if (ultra) rib(hull, 6.55, 1.42, 1.25, 2.9, 2.52, 5, 2.22, .38);
      break;
    case 'prospector': // Zwei Greifer zum Abtransport von Gestein
      bar(trim, [2.6, .06, -6], [6.92, .4, -2], 3.24, 2.23, .8);
      if (hi) {
        bar(plate, [6.9, .4, -2], [7.6, 1, 6.97], 2.65, 1.8, .57);
        bar(trim, [7.6, 1, 6.97], [6.75, 2.22, 13.95], 1.54, 1.46, .7);
        bar(hull, [6.75, 2.22, 13.95], [5.13, 1.12, 15.15], 1.14, 1.1, .28);
        pin(amber, 7.59, 1.6, 6.98, 1.34, .6, 1.76);
      }
      if (ultra) rib(dark, 7.33, 1.55, .54, 1.47, .48, 4, .91, .42);
      break;
    case 'icehauler': // Rote Ladungskäfige schützen die offenen Eisblöcke
      pin(trim, 4.36, .21, -.76, 1.1, 1.73, 19.9);
      if (hi) {
        for (const z of [-8.84, -2.76, 3.36, 8.41]) {
          bar(plate, [4.4, .21, z], [4.15, 4.3, z], 1.35, 1.21, .92);
          bar(trim, [4.15, 4.3, z], [.25, 4.3, z], 1.13, .86);
        }
        pin(glowSoft, 4.86, .49, -.48, .27, .54, 17.1);
      }
      if (ultra) rib(hull, 4.17, 4.61, -8.84, 1.45, .57, 3, 6.1, .87);
      break;
    case 'boarder': // Zwei verzahnte Enternasen schließen um die Luftschleuse
      bar(trim, [2.4, .11, 5], [5.76, .85, 10.83], 3, 3.4, .64);
      if (hi) {
        bar(plate, [5.76, .85, 10.82], [5.32, 1.2, 17.67], 2.14, 2.21, .74);
        bar(hull, [5.32, 1.2, 17.67], [3.5, 1.18, 19.53], 1.97, 1.83, .25);
        bar(glowSoft, [5.8, 1.95, 10.94], [5.34, 2, 17.6], .55, .31, .75);
      }
      if (ultra) rib(trim, 5.57, 1.11, 12.34, 2.29, 2.33, 3, 1.51, .38);
      break;
    case 'dropship': // Dachbögen über den Enterkapseln mit Startfreigabelichtern
      bar(trim, [3.6, 2.94, -14.1], [13.1, 6.62, -14.1], 3.76, 2.47, .68);
      if (hi) {
        bar(trim, [3.6, 2.38, 9.84], [13.1, 6.62, 9.84], 3.42, 2.33, .74);
        pin(plate, 13.06, 6.54, -2.06, 2.12, 1.78, 25.3);
        rib(glowSoft, 13, 7.36, -10.5, 1.31, .39, 4, 6, 2.72);
      }
      if (ultra) rib(trim, 13.07, 6.64, -13.5, 2.34, 1.99, 5, 6, .9);
      break;
    case 'mortar': // Ausfahrbare Dämpfer beidseits der Lafette
      bar(trim, [4.7, 1.5, -12], [8.89, 2.71, -3.2], 4.5, 2.81, .84);
      if (hi) {
        bar(plate, [8.9, 2.71, -3.2], [4.73, 1.21, 8.4], 3.78, 2.77, .59);
        bar(trim, [8.78, 3.6, -3.37], [4.18, 7.86, -3.37], 3.81, 2.47, .52);
        pin(glowSoft, 8.71, 3.61, -3.1, 2.4, 1.31, 2.41);
      }
      if (ultra) for (const s of [-1, 1]) bar(hull, [7.94, 2.58, -4 + 3*s], [5.56, 1.84, -4 + 8.3*s], 1.35, 2.3);
      break;
    // Goldene Legion – gegliederte Elfenbein-Flügel mit Granatemail,
    // goldene Streben und Lichtspitzen.
    case 'cherub': // Geteilte Schwanzfeder
      bar(enamel, [.42, .38, -1.32], [1.73, 1, -6.42], 1.55, .4, .12);
      if (hi) bar(gold, [.72, .57, -1.75], [1.68, 1.1, -5.97], .27, .16, .43);
      if (ultra) bar(glowSoft, [.34, .1, -1.44], [.48, -.6, -5.68], .41, .21, .19);
      break;
    case 'herald': // Zwei nach vorn gezogene Schwingen
      bar(gold, [1.1, 1.11, 1.7], [5.43, 2.92, 3.53], 3.81, 1.11, .65);
      if (hi) {
        bar(enamel, [5.41, 2.93, 3.48], [5.26, 4.65, 10.36], 2.62, .83, .11);
        bar(hull, [3.66, 2.55, 3.1], [3.12, 4.05, 8.66], 1.9, .88, .16);
        bar(gold, [5.42, 3.37, 3.54], [5.26, 4.77, 10.46], .39, .23, .46);
      }
      if (ultra) bar(glowSoft, [2.83, 2.23, 3.12], [1.45, 2.57, 8.61], .35, .29, .45);
      break;
    case 'paladin': // Gestufte Schulterpanzer vor den Zwillingstürmen
      bar(gold, [2.66, 1.93, -2.57], [8.74, 3.82, -4.25], 7.8, 1.9, .61);
      if (hi) {
        bar(enamel, [3.31, 3.35, -1.98], [10.33, 5.34, -9.85], 5.71, 1.09, .12);
        bar(hull, [6.9, 3.71, -2.73], [9.47, 4.21, 4.41], 2.64, 1.73, .15);
        bar(gold, [4.1, 4.03, -2.37], [10.35, 5.51, -9.98], .72, .56, .28);
      }
      if (ultra) for (const z of [-5, -2, 1]) pin(glowSoft, 6.93, 4.21, z, .81, .64, .48);
      break;
    case 'inquisitor': // Klammern um die Linse des Verhörstrahls
      bar(gold, [2.54, 2.13, 9.2], [6.47, 6.41, 18.4], 3.46, 2, .79);
      if (hi) {
        bar(enamel, [6.47, 6.41, 18.4], [4.75, 8.4, 28.95], 3.28, 1.76, .13);
        bar(hull, [2.21, 1.32, 13.11], [6.09, 3.09, 21.81], 2.44, 1.87, .62);
        bar(gold, [6.09, 3.09, 21.81], [3.81, 4.6, 28.65], 1.56, 1.3, .24);
        bar(glowSoft, [6.43, 7.29, 18.52], [4.76, 8.55, 28.97], .46, .42, .42);
      }
      if (ultra) bar(trim, [6.37, 6.41, 18.41], [5.88, 3.07, 21.95], .51, .57);
      break;
    case 'reliquary': // Seitliche Schreine mit vergoldeten Votivspitzen
      bar(gold, [4, 2.4, -2.1], [8.53, 5.57, -2.1], 13.4, 1.66, .72);
      if (hi) {
        pin(enamel, 8.2, 6.14, -2.13, 1.93, 1.36, 10.26);
        for (const z of [-5.64, -2.1, 1.44]) {
          bar(gold, [8.17, 6.38, z], [8.56, z === -2.1 ? 12.6 : 10.2, z], 1.46, 1.51, .11);
          pin(glowSoft, 8.54, z === -2.1 ? 12.36 : 10, z, .45, .68, .47);
        }
      }
      if (ultra) rib(light, 9.16, 6.12, -6.6, .24, .69, 6, 1.76, .44);
      break;
    case 'basilica': // Spitzgiebel über den Seitenschiffen
      bar(enamel, [8.85, 1.02, -28], [9.88, 1.23, 15.26], 5.03, 1.6, .89);
      if (hi) {
        for (const z of [-24.3, -13.1, -1.9, 9.3]) {
          bar(hull, [10, 1.23, z], [14.86, 5.93, z], 5.72, 2.95, .63);
          bar(gold, [14.86, 5.93, z], [12.42, 12.78, z], 3.65, 2.07, .14);
          bar(enamel, [14.61, 5.54, z], [7, 7.14, z], 2.91, 1.13, .57);
          pin(glowSoft, 12.51, 12.49, z, .62, 1.17, .72);
        }
        bar(gold, [14.84, 5.75, -24.35], [14.84, 5.75, 9.35], .94, 1.21);
      }
      if (ultra) rib(light, 15.28, 5.72, -22.1, .41, .56, 9, 3.67, 1.13);
      break;
    case 'sanctum': // Goldgerahmte Werkbühnen
      bar(gold, [4.24, 1.3, -3], [9.96, 2.1, -3], 24.9, 2.04, .74);
      if (hi) {
        pin(enamel, 8.28, 3, -3.2, 3.36, .86, 18);
        pin(light, 8.24, 3.52, -3.48, .71, .22, 8.37);
        pin(light, 8.24, 3.5, -3.48, 3.05, .22, 1.28);
        for (const z of [-11, 4.6]) {
          bar(hull, [9.66, 2.09, z], [11.63, 7.11, z], 2.6, 1.78, .68);
          bar(gold, [11.63, 7.11, z], [5.67, 8.31, z], .82, .81, .82);
        }
      }
      if (ultra) rib(glowSoft, 9.87, 2.64, -9.62, .59, .54, 6, 2.65, .88);
      break;
    case 'zealot': // Zweiteilige Rammschneiden
      bar(gold, [2, .35, 1.4], [5.46, .94, 7.4], 2.74, 2.85, .86);
      if (hi) {
        bar(enamel, [5.46, .94, 7.4], [2.52, .31, 16.7], 2.16, 2.66, .15);
        bar(gold, [5.46, 2.23, 7.4], [2.39, .55, 16.92], .84, .76, .14);
        bar(glowSoft, [5.64, .88, 7.58], [2.56, .32, 16.77], .34, .47, .28);
      }
      if (ultra) bar(hull, [2.7, 1.33, 1.78], [5.35, 2.18, 7.4], 1.31, .75, .41);
      break;
    case 'oracle': // Sternarme mit sechs unterschiedlich hohen Strahlen
      bar(gold, [2.18, .52, .45], [9.83, 3.37, -1.28], 3.62, 1.12, .51);
      if (hi) {
        for (const j of [-1, 0, 1]) {
          const y = j ? 6.59 : 8.82;
          bar(j ? hull : enamel, [8.72, 3, -1.28], [11.97, y, -1.28 + j * 4], 1.79, 1.35, .14);
          pin(glowSoft, 11.97, y, -1.28 + j * 4, .5, .61, .48);
        }
      }
      if (ultra) bar(glowSoft, [9.01, 3.36, -1.24], [11.98, 8.8, -1.26], .41, .31, .25);
      break;
    case 'restorer': // Seitliche Baldachine mit Arbeitsleuchten
      bar(enamel, [3.1, 1.74, -6], [7.77, 3.29, -7.88], 8.43, 1.56, .74);
      if (hi) {
        bar(gold, [7.69, 3.75, -7.86], [6.6, 3.28, 5.33], 1.97, 1.38, .77);
        bar(hull, [6.55, 3.24, 5.25], [4.79, 4.5, 9.3], 1.53, 1.26, .47);
        pin(light, 4.8, 4.56, 9.32, .82, .64, .77);
        bar(gold, [3.49, 2.77, -5.84], [7.7, 4.14, -7.7], .74, .55);
      }
      if (ultra) rib(enamel, 7.02, 3.97, -4.27, 1.06, .48, 4, 1.79, .58);
      break;
    case 'gleaner': // Kornspeicher mit zwei roten Schaufeln
      bar(gold, [2.61, .82, 2.1], [5.54, 3.83, 6.26], 2.91, 2, .69);
      if (hi) {
        bar(enamel, [5.55, 3.83, 6.26], [3.22, 1.96, 13.92], 2.68, 1.83, .14);
        bar(gold, [5.51, 4.69, 6.34], [3.2, 2.1, 13.93], .49, .43, .43);
        bar(hull, [3.17, 1.42, 1.12], [4.34, 3.54, 8.56], 1.91, 1.17, .24);
      }
      if (ultra) pin(glowSoft, 5.42, 4.4, 6.99, .84, .71, .78);
      break;
    case 'ballista': // Zweiteilige Spannarme unter dem eigentlichen Bogen
      bar(gold, [3.19, 1.05, -5.1], [9.96, 2.76, -.4], 2.72, 1.86, .91);
      if (hi) {
        bar(enamel, [9.93, 2.72, -.4], [15.07, 5.97, 8.46], 2.72, 1.69, .29);
        bar(gold, [9.96, 3.51, -.4], [15.07, 6.22, 8.46], .61, .56, .49);
        bar(hull, [6.18, 1.89, -2.91], [4.14, 3, -13.62], 2.23, 1.72, .13);
        bar(glowSoft, [9.88, 2.2, -.34], [3.38, 1.79, -10.6], .22, .21, .68);
      }
      if (ultra) bar(trim, [3.47, 1.8, -5.23], [9.96, 3.69, -.4], .7, .49);
      break;
    default: return;
  }
  const port = arm.clone();
  port.scale.x = -1;
  g.add(arm, port);
}

const oxide = new THREE.MeshBasicMaterial({ color: '#b8452a' });
const garnet = new THREE.MeshBasicMaterial({ color: '#82192b' });
