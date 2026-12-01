/* Fassung 38: Raumstaub. Feine, schwach leuchtende Teilchen in einem Würfel um die Kamera (Kantenlänge SIZE, im
   Shader per mod an die Kamera gekoppelt, treiben langsam). Liegen sie zwischen Kamera und Spielebene, ziehen sie beim
   Verschieben und Zoomen schneller vorbei als der Sternenhintergrund – das gibt Tiefe. Nah an der Kamera und weit weg
   blenden sie aus; weit herausgezoomt sind sie unsichtbar. Zwei Lagen (3000 und 2200 Punkte, je eine sichtbar, beim Zoomen überblendet); sichtbar sind davon nur einige Dutzend. Einstellung »Raumstaub«. */
import * as THREE from 'three';
import { S } from './scene.js';
import { CAM } from './camera.js';
/* zwei Lagen: kleiner Würfel für nahe Ansichten, großer für weite (je nach Kameraabstand überblendet) */
const D = { L: [] };
const LAYERS = [{ size: 620, n: 3000, a: [0, 0, 650, 1050] }, { size: 1900, n: 2200, a: [600, 1000, 4200, 6000] }];
function initLayer(SIZE, N, seed) {
  const pos = new Float32Array(N * 3), rnd = new Float32Array(N);
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < N; i++) { pos[i * 3] = r() * SIZE; pos[i * 3 + 1] = r() * SIZE; pos[i * 3 + 2] = r() * SIZE; rnd[i] = r(); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aR', new THREE.BufferAttribute(rnd, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uCam: { value: new THREE.Vector3() }, uSize: { value: SIZE }, uT: { value: 0 }, uDist: { value: 800 }, uPx: { value: 1 }, uA: { value: 0.7 } },
    vertexShader: `attribute float aR; uniform vec3 uCam; uniform float uSize, uT, uDist, uPx; varying float vA;
      void main() {
        vec3 p = position + vec3(uT * (2.0 + aR * 3.0) + sin(uT * 0.05 + aR * 40.0) * 18.0, sin(uT * 0.07 + aR * 23.0) * 6.0, uT * 1.2 + cos(uT * 0.04 + aR * 31.0) * 18.0);
        vec3 w = uCam + mod(p - uCam, uSize) - uSize * 0.5;
        vec4 mv = modelViewMatrix * vec4(w, 1.0);
        float d = -mv.z;
        vA = smoothstep(uDist * 0.05, uDist * 0.16, d) * (1.0 - smoothstep(uDist * 0.42, uDist * 0.75, d)) * smoothstep(2.0, 12.0, w.y);
        gl_PointSize = min(uPx, 2.0) * (0.75 + aR * 0.6) * clamp(uSize * 0.55 / max(d, 1.0), 0.9, 1.9);   /* Fassung 45: Staubkorn statt Schneeflocke – höchstens gut 2 CSS-Pixel, auch auf dichten Bildschirmen */
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float uA; varying float vA;
      void main() { vec2 c = gl_PointCoord - 0.5; float r = dot(c, c); if (r > 0.25 || vA < 0.003) discard; gl_FragColor = vec4(vec3(0.72, 0.84, 1.0), vA * uA * pow(1.0 - r * 4.0, 1.6)); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 40; pts.name = 'dust';
  S.scene.add(pts); return pts;
}
const ramp = (x, a) => x <= a[0] || x >= a[3] ? 0 : x < a[1] ? (x - a[0]) / (a[1] - a[0]) : x > a[2] ? (a[3] - x) / (a[3] - a[2]) : 1;
export function updateDust(time, on) {
  if (!D.L.length) { if (!on || !S.scene) return; LAYERS.forEach((l, i) => D.L.push(initLayer(l.size, l.n, 7 + i * 101))); }
  const c = S.camera, px = S.renderer ? S.renderer.getPixelRatio() : 1;
  D.L.forEach((pts, i) => { const k = on ? ramp(CAM.dist, LAYERS[i].a) : 0; pts.visible = k > 0.01; if (!pts.visible) return; const U = pts.material.uniforms;
    U.uCam.value.copy(c.position); U.uT.value = time; U.uDist.value = CAM.dist; U.uPx.value = px; U.uA.value = 0.6 * k; });
}
export function disposeDust() { for (const pts of D.L) { if (pts.parent) pts.parent.remove(pts); pts.geometry.dispose(); pts.material.dispose(); } D.L.length = 0; }
