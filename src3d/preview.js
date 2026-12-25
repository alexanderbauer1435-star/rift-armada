/* Fassung 40: Einzelansicht eines Schiffs für den Flottenkodex. Eigener kleiner Renderer auf einer eigenen Leinwand
   (unabhängig vom Spielbild, auch in 2D und im Menü), Licht wie im Spiel (Führungslicht, kühles Gegenlicht, warmes
   Aufhelllicht, Raumumfeld), das Modell aus demselben Baukasten wie im Gefecht, in Volksfarbe. Dreht sich langsam,
   lässt sich mit dem Finger drehen (yaw/pitch von außen). RA3D.preview(canvas) → { show(type, color), draw(t, yaw,
   pitch), size(w, h, dpr), dispose() } oder null ohne WebGL. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mats, BUILD, animate } from './models/kit.js';
export function preview(canvas) {
  let r;
  try { r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: !!window.__RA_TEST }); } catch (e) { return null; }
  r.setClearColor(0x000000, 0); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 1, 5000);
  const pm = new THREE.PMREMGenerator(r);
  try { scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.35; } catch (e) { /* ohne Umfeld */ }
  const key = new THREE.DirectionalLight('#fff1dc', 2.7); key.position.set(120, 160, 90); scene.add(key);
  const rim = new THREE.DirectionalLight('#6fa8ff', 1.8); rim.position.set(-140, 60, -160); scene.add(rim);
  const fill = new THREE.DirectionalLight('#ffb070', 0.5); fill.position.set(-60, -40, 120); scene.add(fill);
  scene.add(new THREE.HemisphereLight('#3a4a7a', '#120a18', 0.6));
  const pivot = new THREE.Group(); scene.add(pivot);
  let model = null, rad = 30, own = [], previous = null;
  const clear = () => { if (model) { pivot.remove(model); model.traverse(o => { if (o.geometry) o.geometry.dispose(); }); } for (const m of own) m.dispose(); own = []; model = null; };
  return {
    show(type, f, color, def, level) {
      clear(); previous = null;
      const fn = BUILD[type]; if (!fn) return false;
      const M = mats(f, color); let g;
      try { g = fn(M, def, level); } catch (e) { return false; }
      g.traverse(o => { if (o.isSprite || o.isPoints) o.visible = false; });
      const box = new THREE.Box3().setFromObject(g), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
      g.position.sub(c); model = new THREE.Group(); model.add(g); pivot.add(model);
      rad = Math.max(s.x, s.y, s.z) * 0.62 + 2;
      return true;
    },
    draw(t, yaw, pitch) {
      if (!model) return;
      if (r.getContext().isContextLost()) return false;
      const dt = previous === null ? 0 : Math.max(0, Math.min(.12, t - previous));
      previous = t;
      animate(model, t, dt);
      pivot.rotation.set(0, yaw, 0); model.rotation.set(0, 0, 0);
      // Hochformat berücksichtigt die kürzere Leinwandseite.
      const d = rad / Math.tan(THREE.MathUtils.degToRad(15)) * 1.05 / Math.min(1,cam.aspect), p = pitch;
      cam.position.set(0, Math.sin(p) * d, Math.cos(p) * d); cam.lookAt(0, 0, 0);
      model.traverse(o => { const u = o.material && o.material.uniforms; if (u && u.uTime) u.uTime.value = t; });
      r.render(scene, cam); return true;
    },
    size(w, h, dpr) { r.setPixelRatio(Math.min(2, dpr || 1)); r.setSize(w, h, false); cam.aspect = w / Math.max(1, h); cam.updateProjectionMatrix(); },
    dispose() { clear(); try { pm.dispose(); if (scene.environment) scene.environment.dispose(); r.dispose(); r.forceContextLoss(); } catch (e) { /* egal */ } }
  };
}
