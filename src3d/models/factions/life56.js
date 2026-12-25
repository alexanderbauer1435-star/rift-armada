/* Schiffsdetails der Brood, des Nexus und der Wächter. Lokale Maße der
   Baupläne, Bug +Z. Alle Teile verwenden die vorhandenen Fraktionsmaterialien.
   Stufe 1 betont den Umriss, 2 ergänzt den Aufbau, 3 dessen Feinzeichnung. */
import * as THREE from 'three';
import { mesh, at } from '../kit.js';
import { X, Bag, horn, T, sphG, addColor } from './brood.js';
import { xm, tri, beam, ring, spinning, gem } from './nexus.js';
import { gm } from './guardian.js';

const sides = [-1, 1];
const unit = new THREE.Vector3(0, 0, 1);
const plain = new THREE.OctahedronGeometry(1);
const facets = addColor(plain.clone(), (x, y, z) => .93 + .23 * z + .13 * y);

// Gekeilte Schuppen, Prismen und Steinstreben mit zwei expliziten Ankerpunkten.
function edge(g, mat, a, b, w, h = w) {
  const d = new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
  const o = mesh(mat.vertexColors ? facets : plain, mat, !mat.isMeshBasicMaterial);
  o.position.set(...a).addScaledVector(d, .5);
  o.scale.set(w, h, d.length() * .5);
  o.quaternion.setFromUnitVectors(unit, d.normalize());
  g.add(o);
  return o;
}

function brood(id, g, M, level) {
  const x = X(M), b = new Bag(), high = level >= 2, ultra = level >= 3;
  const tusk = (pts, r, mat = x.bone, sym = true) => horn(b, M, pts, r, .03, {
    sym, mat, rad: ultra ? 6 : high ? 5 : 4, seg: ultra ? 7 : high ? 5 : 3
  });
  const organ = (pos, w, h, d, mat = x.drip) => b.add(sphG(6, 4), mat, T(...pos, w, h, d), true);
  // Höcker und Leuchtadern wachsen paarweise aus der Panzerung.
  const scale = (a, c, w, h, mat = x.chitin) => {
    for (const s of sides) edge(g, mat, [s*a[0], a[1], a[2]], [s*c[0], c[1], c[2]], w, h);
  };
  switch (id) {
    case 'larva':
      // Knospen an den ersten Kiemen der Larve.
      scale([1.7,1.8,4.7], [5.4,2.4,-1], 1.1,.78,x.bone);
      if (high) {
        scale([2,1.8,1.5], [5.8,2,-4.5], 1.3,1.1);
        organ([3.5,2.55,-1.7], .44,.38,1.15,x.glow);
      }
      if (ultra) tusk([[1.5,1.5,-5],[2.8,2.7,-6],[2.5,3.8,-8]],.45);
      break;
    case 'swarm':
      // Die sechs Schuppen sitzen an den Tieren, nicht im Bezugsrahmen des Schwarms.
      for (const slot of g.children) {
        const bug = slot.children[0]?.children[0];
        if (!bug) continue;
        edge(bug,x.drip,[0,.78,.9],[0,1.5,-3],.48,.46);
        if (high) for (const s of sides) {
          edge(bug, x.bone, [s*.6,.5,-1], [s*2.35,.8,-4.2],.39,.38);
          if (ultra) edge(bug,x.glow,[s*.5,.92,1.8],[s*1.35,1.5,3.9],.19,.16);
        }
      }
      break;
    case 'spitter':
      // Gespreizte Halskrause unterhalb des Speirohrs.
      tusk([[1,2.1,9.3],[4,4.6,7.7],[5.3,4.2,3.4]],.91);
      if (high) {
        scale([.7,2,9],[5.1,4,3.4],1.3,.97);
        scale([.9,1,7.3],[5.6,2.1,1.2],.82,.7,x.glow);
        organ([2.35,2.9,6.6],.86,.74,1.55);
      }
      if (ultra) tusk([[1.4,1.8,8.2],[4.4,1.7,6.2],[5.7,.3,4.4]],.56);
      break;
    case 'ravager':
      // Überkreuzende Schulterhaken mit gegenläufigen Widerhaken.
      tusk([[5.7,1.3,1],[9.2,4,3],[11.3,4.4,9],[9.3,3.1,14.7]],1.73);
      if (high) {
        scale([5.2,1.8,4],[12.2,4.3,-4.8],1.7,1.32);
        tusk([[8,3.1,2],[9.9,4.7,.3],[10.5,5.1,-3]],1.1);
        scale([8.3,4.5,3.4],[10.95,5.27,8.9],.45,.42,x.glow);
      }
      if (ultra) for (const z of [6,8.5,11]) scale([10.6,4.2,z-1],[9.2,4,z+1],.38,.36,x.bone);
      break;
    case 'leech':
      // Widerhaken am Saugrüssel und asymmetrischer, dem Leib folgender Rückenkamm.
      tusk([[2.2,1,11.8],[4.5,1.6,13],[4.1,.5,16.3]],.8);
      if (high) for (const [cx,y,z] of [[1.8,1.2,-9],[.1,2.1,-4],[-1.45,2,1],[-1.3,2,5],[-.4,2,9]]) {
        edge(g,x.bone,[cx,y,z],[cx,y+2.6,z-3.1],.46,.83);
        if (ultra) edge(g,x.drip,[cx,y+1,z-.3],[cx,y+2.6,z-3.2],.3,.35);
      }
      break;
    case 'sporer':
      // Seitliche Sporendüsen, dahinter einzelne Leuchtkeime.
      tusk([[4.3,1.7,-6],[7,4.3,-6.8],[9.5,4.7,-9.6]],1.64,x.chitin);
      if (high) {
        organ([7.7,4.5,-7.7],1,.94,1.52);
        for (const z of [-3,1.5,6]) scale([4.3,1.3,z],[11.3,5.1,z-2.6],1.13,1.31,x.bone);
        tusk([[3.5,1.6,10],[6.8,4.8,11],[7.8,6.1,14.4]],1.07);
      }
      if (ultra) for (const z of [-2,2]) organ([6.5,3,z-1],.46,.57,.53,x.glow);
      break;
    case 'grazer':
      // Ein nach außen gewölbter, gezahnter Schaufelrand an jeder Kieferhälfte.
      tusk([[4.8,1.1,5],[8.6,2.1,9],[8.7,.35,13.8],[6.4,-.7,16.4]],1.28);
      if (high) {
        scale([4.1,.8,4.6],[8.5,1.7,12.7],1.85,1.2);
        for (const z of [9.5,11.5,13.5]) scale([8.4,1.4,z-1.6],[7.6,1.6,z+1],.49,.62,x.bone);
      }
      if (ultra) organ([7.55,2.66,8.8],.5,.4,1.28,x.glow);
      break;
    case 'seeder':
      // Dreiteilige Samenkapseln zwischen den schützenden Flankenrippen.
      scale([2.3,1.3,-2.5],[5.7,3.4,-13.8],1.35,1.54);
      if (high) {
        tusk([[2.2,2.2,-1],[5,4.9,-6],[4.1,3.7,-12.6]],1.12);
        for (const z of [-4,-7,-10]) organ([4.9,3.5,z],.77,.75,1.12,x.glow);
      }
      if (ultra) tusk([[3.9,2.7,-6],[6.5,3,-8],[6.9,1,-11]],.71);
      break;
    case 'acidmaw':
      // Säure läuft aus den hinteren Drüsen in den Doppelzahn.
      tusk([[5,1,14],[8.1,3.3,18],[8,2.1,23],[6,-.35,26]],1.45);
      if (high) {
        organ([6.85,3.7,14],1.22,1.23,2.35);
        tusk([[6.1,3.9,14],[8.7,4.1,18],[8.3,2.4,23],[6,-.33,26]],.63,x.drip);
        scale([4.5,1,9],[10.4,4.5,15],2.42,1.7);
      }
      if (ultra) for (const z of [8,11]) organ([6.3,3.7,z],.69,.75,.9);
      break;
    case 'broodmother':
      tusk([[2.3,3.2,10],[6.9,6.2,10],[8.4,10.3,4],[7,12,-2.4]],1.31);
      if (high) {
        tusk([[2.4,3.5,11],[5.5,8,7.3],[4,11.1,5.5]],1.18,x.chitin);
        scale([4.4,6,9],[4,11.5,5.1],.48,.58,x.glow);
        organ([6.7,7.1,8.5],.94,1,1.09,x.glow);
      }
      if (ultra) tusk([[1.2,3.5,15.2],[2,7.6,15],[1.3,9.5,12]],.93);
      break;
    case 'plaguebearer':
      // Pestbeulen auf einem fächerförmigen Heckkranz.
      tusk([[3.9,2.6,-10],[8.8,6.3,-13],[11.5,7.1,-19]],1.78,x.chitin);
      if (high) for (const [z,w] of [[-8,1.2],[-12,1.47],[-16,1.1]]) {
        scale([3.6,2.6,z+3],[11.7,6.9,z-2],w,w,x.bone);
        organ([8.3,5.4,z],w,w,w*1.25);
        if (ultra) organ([9.2,6.3,z+1],.61,.6,.77,x.glow);
      }
      break;
    case 'behemoth':
      // Stufenförmig aufgerichtete Stoßplatten zwischen Hals und Kiemen.
      tusk([[11,6,19],[18,11,17],[24,18,8],[24,20,-1]],3.35);
      if (high) for (const z of [11,1,-9]) {
        scale([10,6,z+1],[21,17,z-12],4.6,3.5);
        scale([14.7,14.1,z-4],[21,17,z-12],1.1,.9,x.glow);
        if (ultra) tusk([[13.7,9,z-2],[19,12,z-7],[23.6,12,z-14]],1.43);
      }
      break;
    case 'boomer':
      // Kurze Gegenstützen und paarige Druckkammern unter dem Mörser.
      scale([5.3,2.7,2],[13.2,6.6,-6.4],1.86,2.03,x.bone);
      if (high) {
        tusk([[5,2,6],[9.5,5.6,2],[11,4,-4.8]],1.7,x.chitin);
        organ([8.8,5.34,.74],1.03,1.45,2.53);
        scale([6,1,-7],[12.5,4.8,-9.6],1.2,1.6,x.bone);
      }
      if (ultra) tusk([[5.6,3,-8],[8,5,-4],[8.85,6,.45]],.55,x.drip);
      break;
    default: return;
  }
  b.flush(g);
}

function nexus(id, g, M, level) {
  const x = xm(M), high = level >= 2, ultra = level >= 3;
  // Im lokalen Radialrahmen bilden drei Facetten ein Motiv. Die leuchtenden
  // Stege sind deckend, auch in den beweglichen Gruppen des Kodex.
  const link = (parent,a,b,r,mat = x.vein) => parent.add(beam(x,a,b,r,mat));
  const prism = (parent, mat, y, z, l, w, tilt) => {
    const m = gem(l,w,mat,{n:4, sx:.64, tf:.41, tb:.31, tw:0});
    m.position.set(0,y,z); m.rotation.x = tilt; parent.add(m);
    return m;
  };
  const arc = (z, r, w, speed, count = 6) => g.add(spinning(ring(r,w,x.vein,count,3),'z',speed,z));
  switch (id) {
    case 'shard':
      // Drei beschleunigende Flügel laufen im Antriebsring zusammen.
      tri(g, () => {
        const f = new THREE.Group();
        edge(f,x.cryS,[0,1.35,3.8],[0,4.7,-6.7],.81,.96);
        if (high) edge(f,x.veinHot,[0,2.4,2.4],[0,4.86,-6.9],.19,.25);
        if (ultra) link(f,[0,4.7,-6.7],[0,2.5,-6.6],.14);
        return f;
      });
      break;
    case 'prism':
      // Die drei Nebenprismen tragen eine gemeinsame, rotierende Fassung.
      tri(g, () => {
        const q = new THREE.Group();
        edge(q,x.dark,[0,7.6,4],[0,3.1,17.4],1.3,1.53);
        if (high) {
          link(q,[0,7.6,4],[0,1.4,21.5],.26,x.veinHot);
          edge(q,x.cryS,[0,3,14],[0,8.2,17.5],.92,1.02);
        }
        return q;
      });
      if (ultra) arc(16.6,5.1,.29,.8,3);
      break;
    case 'colossus':
      // Ein äußerer Dreizack fasst die lange Speerspitze.
      tri(g, () => {
        const f = new THREE.Group();
        edge(f,x.cryS,[0,13,16],[0,17.8,46],4.6,3.9);
        if (high) {
          prism(f,x.dark,14.4,37.4,30,3.7,.34);
          link(f,[0,20.1,30],[0,10,51.4],.67,x.veinHot);
          edge(f,x.cryS,[0,17.7,30],[0,25.8,20],2.42,2.62);
          link(f,[0,10,51.4],[0,2.4,49],.38);
        }
        if (ultra) for (const z of [-20,-7,6]) {
          edge(f,x.dark,[0,17,z+7],[0,27,z-8],3.4,2.8);
          link(f,[0,24,z-6],[0,27,z-8],.77,x.veinHot);
        }
        return f;
      });
      if (ultra) arc(46,8,.52,-.4);
      break;
    case 'seed':
      // Werkzeugblätter um den Saatkanal.
      tri(g, () => {
        const q = new THREE.Group();
        edge(q,x.dark,[0,4.8,1],[0,2.3,13.4],1.12,1.4);
        if (high) {
          edge(q,x.dark,[0,4.8,4],[0,8,7.4],1.4,1.09);
          link(q,[0,7.9,7.4],[0,2.3,13.4],.19,x.veinHot);
        }
        return q;
      });
      if (ultra) arc(10,4.6,.21,1.1,3);
      break;
    case 'harvester':
      // Zwei große Speicherkammern liegen seitlich am Sammeltrichter.
      for (const s of sides) {
        edge(g,x.dark,[s*2.7,.1,-11],[s*5.7,0,4.8],1.82,2.35);
        if (high) {
          edge(g,x.dark,[s*4.4,.75,-10.7],[s*6.8,1.3,4],1.68,1.4);
          edge(g,x.veinHot,[s*4.1,1.86,-9],[s*6.9,2.47,3],.29,.34);
          link(g,[s*5.8,0,4],[s*4.7,0,9.2],.32);
        }
        if (ultra) for (const z of [-6.6,-4,-1.4]) {
          const r = 5.3+.16*(z+6.6);
          link(g,[s*r,2.3,z],[s*(r+1.3),.2,z],.22,x.veinHot);
        }
      }
      break;
    case 'binder':
      // Die Schienen am Griff halten den Strahlengang in der Mitte frei.
      for (const s of sides) {
        edge(g,x.cryS,[s*1.6,0,-1.4],[s*6.8,0,13.2],1.52,1.42);
        if (high) {
          edge(g,x.dark,[s*6.8,0,9.2],[s*2.1,0,18.6],1.2,1.4);
          link(g,[s*5.9,1.2,9],[s*2.1,0,18.6],.24,x.veinHot);
        }
        if (ultra) link(g,[s*4.3,0,16],[0,0,15.5],.14);
      }
      break;
    case 'conduit':
      // Stromschienen verbinden die drei Ringe. Knoten kreisen gemeinsam um Z.
      tri(g, () => {
        const f = new THREE.Group();
        edge(f,x.cryS,[0,6.8,-13],[0,5.8,7],1.4,1.3);
        if (high) {
          edge(f,x.dark,[0,6.8,-3],[0,10.45,3.9],1.15,1.21);
          link(f,[0,6.8,-13],[0,7.9,-4],.31,x.veinHot);
          link(f,[0,7.9,-4],[0,10.45,3.9],.21,x.veinHot);
        }
        return f;
      });
      if (ultra) {
        const q = new THREE.Group();
        tri(q, () => at(mesh(facets,x.veinHot),0,8.3,0));
        g.add(spinning(q,'z',.85,-7));
      }
      break;
    case 'mirror':
      // Besatz direkt auf den schwingenden Spiegelflächen, damit nichts abhebt.
      for (const holder of g.children.slice(0,3)) {
        const p = holder.children[0];
        if (!p?.userData.sway) continue;
        edge(p,x.dark,[0,2.4,6],[0,1,25],1.45,1.43);
        if (high) for (const s of sides) {
          edge(p,x.mirror,[s*6.8,.12,10.8],[s*.38,.7,24.4],1.33,.89);
          link(p,[s*6.8,.54,10.8],[s*.38,1.6,24.4],.24,x.veinHot);
        }
        if (ultra) {
          const lens = at(ring(2.15,.22,x.vein,6,3),0,3.8,11.1);
          lens.rotation.x = Math.PI/2; p.add(lens);
        }
      }
      break;
    case 'lattice': {
      // Das gesamte Äquatorgitter rotiert, einschließlich der neuen Antennen.
      const fr = g.children[0].children[0];
      tri(fr, () => {
        const p = new THREE.Group();
        edge(p,x.cryS,[0,4,7],[0,9.8,-1.5],1.4,1.32);
        if (high) {
          edge(p,x.cryS,[0,4,-8.5],[0,9.8,-1.5],1.21,1.12);
          link(p,[0,9.8,-1.5],[0,12.5,-1.5],.21);
          edge(p,x.veinHot,[0,11,-1.5],[0,13,-1.5],.66,.52);
        }
        return p;
      });
      if (ultra) arc(-1.5,10.1,.16,-.63);
      break;
    }
    case 'spire':
      // Der aufrechte Relaismast hat zwei seitliche Parabolstreben.
      for (const s of sides) {
        edge(g,x.cryS,[s*2.8,2.4,-5],[s*6.5,13.55,-5],1.35,1.4);
        if (high) {
          edge(g,x.cryS,[s*5.6,8.7,-5],[s*2.7,16.3,-5],1.09,1.54);
          link(g,[s*6.5,13.55,-5],[0,15.8,-5],.24,x.veinHot);
          edge(g,x.cryS,[s*3,0,4],[s*5.65,-1.45,12],1.1,1.5);
        }
      }
      if (ultra) arc(17,2.68,.22,.59,3);
      break;
    case 'lodestar': {
      // Mit dem nach oben geneigten Beschleuniger bewegen sich auch die Rippen.
      const sl = g.children.find(o => o.isGroup && Math.abs(o.rotation.x + .14) < 1e-5);
      if (!sl) return;
      for (const s of sides) {
        edge(sl,x.dark,[s*5.2,0,-8],[s*7.9,0,18],1.8,2.35);
        if (high) {
          edge(sl,x.cryS,[s*6.7,1.4,4],[s*8.15,2.2,24],1.26,1.6);
          link(sl,[s*7.65,2.88,6],[s*8.15,2.2,24],.28,x.veinHot);
          link(sl,[s*8.15,2.2,24],[s*4.8,0,25.6],.23);
        }
        if (ultra) for (const z of [1,8,15]) edge(sl,x.cryS,[s*6.4,0,z],[s*10.8,0,z-4.1],.82,1.67);
      }
      break;
    }
  }
}

function guardian(id, g, M, level) {
  const G = gm(M), high = level >= 2, ultra = level >= 3;
  const seam = (a,b,w) => g.add(beam(G,a,b,w,G.line));
  if (id === 'drone') {
    // Zweigeteilte Augenblende und glühende Steinfugen.
    for (const s of sides) {
      edge(g,G.deep,[s*2,3.8,5],[s*8.8,1.2,2],1.27,1.19);
      if (high) {
        edge(g,G.stoneLite,[s*4.3,3.1,4],[s*9.6,2.7,-3.6],1.3,1);
        seam([s*2,4.12,5],[s*8.8,1.6,2],.19);
      }
      if (ultra) seam([s*5.75,3.9,2.2],[s*9.55,2.7,-3.6],.13);
    }
  } else if (id === 'sentinel') {
    // Zwei Stimmgabeln flankieren das Zentrum der Lanze.
    for (const s of sides) {
      edge(g,G.stoneDark,[s*5,1.5,10],[s*11.8,2.8,28.7],2.72,2.58);
      if (high) {
        edge(g,G.stoneBig,[s*10.2,2.7,20.4],[s*5.7,1.4,33.2],1.9,2.1);
        seam([s*9.5,5,21],[s*5.7,1.4,33.2],.39);
        edge(g,G.iris,[s*5.9,1.42,32],[s*5.7,1.4,35.6],.89,.89);
      }
    }
    if (ultra) g.add(spinning(ring(6.1,.27,G.line,12,3),'z',.28,27));
  } else if (id === 'warden') {
    // Schulterpanzer aus drei gestaffelten Stelenpaaren mit verbundenen Glyphen.
    for (const s of sides) {
      edge(g,G.stoneDark,[s*14,9,23],[s*29,21,-24],5.4,5.5);
      if (high) {
        for (const [i,z] of [19,2,-15].entries()) {
          const end = [s*(35-i*2),24-i*2,z-16];
          edge(g,G.stoneBig,[s*13,8,z+2],end,5.3,4.8);
          edge(g,G.irisSoft,[s*23,20-i*2,z-5],end,1.33,1.31);
          if (ultra) seam([s*25,22-i*2,z-6],end,.49);
        }
        seam([s*23,20,14],[s*23,16,-20],.62);
      }
    }
    if (ultra) {
      const crown = new THREE.Group();
      crown.add(ring(12,.61,G.line,10,4));
      for (const s of sides) edge(crown,G.iris,[s*11.5,0,0],[s*16,0,0],1.36,1.4);
      g.add(spinning(crown,'z',-.25,-53));
    }
  }
}

export function life56(id, g, M, def, level) {
  if (def.f === 'brood') brood(id, g, M, level);
  else if (def.f === 'nexus') nexus(id, g, M, level);
  else if (def.f === 'guardian') guardian(id, g, M, level);
}
