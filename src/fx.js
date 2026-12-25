/* ===== fx.js ===== */
'use strict';
/* =====================================================================
   EFFEKTE – Funken, Trümmer, Explosionen, Schildblasen, Torpedospuren, Abwehrfeuer. Ein Vorrat aus wiederverwendeten
   Objekten, damit keine Ruckler durch Speicherbereinigung entstehen. Nur Darstellung, nie Teil der Simulation.
   ===================================================================== */
const FX = { list: [], pool: [], max: 600, time: 0 };
function fxTier56(tier) {
  const limit=tier<=1?300:tier===2?520:600;
  const pixels=typeof R!=='undefined'&&R.cssW&&R.cssH?R.cssW*R.cssH:700000;
  // Nur Dekorationen bei kleiner Anzeige reduzieren. Projektilzustand und Treffer bleiben unverändert.
  FX.max=Math.max(210,Math.round(limit*Math.min(1,Math.sqrt(pixels/560000))));
  if (tier<=1 || SET.booms===false) FX_LATER.length=0;
  if (FX.list.length > FX.max) {
    // Beim Reduzieren zuerst alte Partikel entfernen, Meldungen behalten.
    let drop=FX.list.length-FX.max, w=0;
    for (const o of FX.list) {
      if (drop>0 && importance61(o)<2) { FX.pool.push(o); drop--; }
      else FX.list[w++]=o;
    }
    FX.list.length=w;
    if(drop>0)FX.pool.push(...FX.list.splice(0,drop));
  }
}
function importance61(o) {
  switch(o.k){
    case 'spark':case 'smoke':case 'debris':case 'fire':return 0;
    case 'text':case 'hulk':case 'landing61':case 'line':case 'relay':return 2;
    default:return 1;
  }
}
function fxGet() { return FX.pool.pop() || {}; }
function fxAdd(o) {
  /* 3D-Darstellung: Partikel zeichnet der 3D-Renderer, hier bleiben nur Texte */
  if (FX.mute && o.k !== 'text') { FX.pool.push(o); return o; }
  // Die letzten Plätze bleiben für Treffer, Heilkontakt, Rümpfe und Meldungen frei.
  const rank=importance61(o);
  if(rank===0 && R.g && R.cssW && !R.inView(o.x,o.y,220)){FX.pool.push(o);return o}
  if(rank===0 && FX.list.length>=FX.max-Math.max(18,FX.max>>3)){FX.pool.push(o);return o}
  if (FX.list.length >= FX.max) {
    let i=FX.list.findIndex(q=>importance61(q)<rank);
    if(i<0){if(rank<2){FX.pool.push(o);return o}i=0}
    FX.pool.push(FX.list[i]);FX.list[i]=FX.list[FX.list.length-1];FX.list.pop();
  }
  o.t = 0; FX.list.push(o); return o;
}
function fxSpark(x, y, n, sp, col, life) {
  for (let i = 0; i < n; i++) { const o = fxGet(), a = Math.random() * TAU, v = sp * (0.3 + Math.random() * 0.7); o.k = 'spark'; o.x = x; o.y = y; o.vx = Math.cos(a) * v; o.vy = Math.sin(a) * v; o.life = (life || 0.5) * (0.6 + Math.random() * 0.6); o.col = col; o.r = 1 + Math.random() * 1.5; fxAdd(o); }
}
function fxDebris(x, y, n, sp, col) {
  for (let i = 0; i < n; i++) { const o = fxGet(), a = Math.random() * TAU, v = sp * (0.2 + Math.random() * 0.8); o.k = 'debris'; o.x = x; o.y = y; o.vx = Math.cos(a) * v; o.vy = Math.sin(a) * v; o.life = 1.2 + Math.random() * 1.6; o.col = col; o.w = 1.5 + Math.random() * 4; o.h = 1 + Math.random() * 2; o.ang = Math.random() * TAU; o.rot = (Math.random() - 0.5) * 6; fxAdd(o); }
}
function fxRing(x, y, r, life, col, w) { const o = fxGet(); o.k = 'ring'; o.x = x; o.y = y; o.r = r; o.life = life; o.col = col; o.w = w || 2; fxAdd(o); }
function fxFlash(x, y, r, life, col) { const o = fxGet(); o.k = 'flash'; o.x = x; o.y = y; o.r = r; o.life = life; o.col = col; fxAdd(o); }
function fxSmoke(x, y, n, r, life) {
  for (let i = 0; i < n; i++) { const o = fxGet(), a = Math.random() * TAU, v = 10 + Math.random() * 25; o.k = 'smoke'; o.x = x + (Math.random() - 0.5) * r; o.y = y + (Math.random() - 0.5) * r; o.vx = Math.cos(a) * v; o.vy = Math.sin(a) * v; o.life = (life || 1.2) * (0.6 + Math.random() * 0.8); o.r = r * (0.3 + Math.random() * 0.5); fxAdd(o); }
}
function fxRelay56(x,y,x1,y1,life,col,w) {
  if (R.mode3d || !(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(x1) && Number.isFinite(y1))) return;
  const o=fxGet();o.k='relay';o.x=x;o.y=y;o.x1=x1;o.y1=y1;o.life=life;o.col=col;o.w=w;fxAdd(o);
}
function fxFan56(x,y,ang,col,life,r) {
  const o=fxGet();
  o.k='fan';o.x=x;o.y=y;o.ang=ang;o.life=life;o.r=r;o.col=col;
  fxAdd(o);
}
function fxShield(x, y, r, ang, col) { const o = fxGet(); o.k = 'shield'; o.x = x; o.y = y; o.r = r; o.ang = ang; o.life = 0.3; o.col = col; fxAdd(o); }
function fxLine(x0, y0, x1, y1, life, col, w) { const o = fxGet(); o.k = 'line'; o.x = x0; o.y = y0; o.x1 = x1; o.y1 = y1; o.life = life; o.col = col; o.w = w || 1; fxAdd(o); }
function fxText(x, y, txt, col) { const o = fxGet(); o.k = 'text'; o.x = x; o.y = y; o.txt = txt; o.col = col; o.life = 1.4; fxAdd(o); }
/* Wrackhälften eines großen Schiffs: treiben auseinander, glühen an der Bruchkante, verblassen */
function fxHulk(x, y, ang, sprite, w, vx, vy, id, wait=0) {
  for (let h = 0; h < 2; h++) {
    const o = fxGet(), s = h ? 1 : -1, sp = 14 + Math.random() * 10;
    o.k = 'hulk'; o.wreckId=id;o.wait61=wait; o.x = x + Math.cos(ang) * s * w * 0.017; o.y = y + Math.sin(ang) * s * w * 0.017; o.ang = ang; o.sp = sprite; o.w = w; o.h = h;
    o.vx = (vx || 0) * 0.4 + Math.cos(ang) * s * sp + (Math.random() - 0.5) * 8; o.vy = (vy || 0) * 0.4 + Math.sin(ang) * s * sp + (Math.random() - 0.5) * 8; o.rot = s * (0.25 + Math.random() * 0.35); o.life = 3.2;
    fxAdd(o);
  }
}
/* verzögerte Nachexplosionen (Stationen brechen in mehreren Schüben auseinander) */
const FX_LATER = [];
function fxLater(x, y, r, delay, big) { FX_LATER.push({ x, y, r, at: FX.time + delay, big }); }
function fxTrail(x, y, col, r) { const o = fxGet(); o.k = 'trail'; o.x = x; o.y = y; o.life = 0.45; o.col = col; o.r = r || 2.2; fxAdd(o); }
/* Vorgezeichnete weiche Flecken: Feuerball (weiß → gelb → orange → rot), Rauchwolke, Lichtpunkt */
const FX_SPR = {};
function fxSprite(kind) {
  if (FX_SPR[kind]) return FX_SPR[kind];
  const c = document.createElement('canvas'); c.width = c.height = 96;
  const x = c.getContext('2d'), g = x.createRadialGradient(48, 48, 0, 48, 48, 48);
  if (kind === 'fire') { g.addColorStop(0, 'rgba(255,255,240,1)'); g.addColorStop(0.18, 'rgba(255,230,150,0.95)'); g.addColorStop(0.42, 'rgba(255,140,60,0.7)'); g.addColorStop(0.7, 'rgba(200,60,30,0.3)'); g.addColorStop(1, 'rgba(120,20,10,0)'); }
  else if (kind === 'smoke') { g.addColorStop(0, 'rgba(70,62,60,0.55)'); g.addColorStop(0.5, 'rgba(60,52,50,0.3)'); g.addColorStop(1, 'rgba(40,35,34,0)'); }
  else { g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); }
  x.fillStyle = g; x.fillRect(0, 0, 96, 96);
  FX_SPR[kind] = c;
  return c;
}
function fxFire(x, y, r, life, n) {
  for (let i = 0; i < (n || 1); i++) { const o = fxGet(), a = Math.random() * TAU, d = i ? Math.random() * r * 0.6 : 0; o.k = 'fire'; o.x = x + Math.cos(a) * d; o.y = y + Math.sin(a) * d; o.vx = (Math.random() - 0.5) * 30; o.vy = (Math.random() - 0.5) * 30; o.r = r * (i ? 0.5 + Math.random() * 0.5 : 1); o.life = life * (0.7 + Math.random() * 0.5); fxAdd(o); }
}
/* Explosion nach Größe: Blitz, Feuerbälle, Druckwelle, glühende Funken mit Schweif, Trümmer, Rauch */
function fxExplode(x, y, r, big, col) {
  if (FX.mute) return;
  if (SET.booms===false || R.detail<2) {
    fxFlash(x,y,r*(big?2.3:1.4),.23,'#ffedb7');
    fxRing(x,y,r*(big?2.8:1.6),.48,col||'#ffa854',2);
    fxSpark(x,y,big?8:4,125,'#ffd27a',.46);
    return;
  }
  fxFlash(x, y, r * (big ? 3 : 2.2), big ? 0.35 : 0.22, '#fff2d0');
  fxFire(x, y, r * (big ? 2.6 : 1.9), big ? 0.9 : 0.55, big ? 7 : 4);
  fxRing(x, y, r * (big ? 3.6 : 2.4), big ? 0.8 : 0.5, col || '#ffb060', big ? 3 : 2);
  if (big) fxRing(x, y, r * 5.5, 1.1, 'rgba(255,200,140,0.5)', 6);
  fxSpark(x, y, big ? 44 : 18, big ? 260 : 150, '#ffd27a', big ? 1 : 0.65);
  fxDebris(x, y, big ? 24 : 9, big ? 160 : 95, '#8a8f99');
  fxSmoke(x, y, big ? 12 : 5, r * 1.6, big ? 2.4 : 1.4);
}
function fxStep(dt) {
  if (!(dt > 0)) return;
  FX.time += dt;
  for (let i = FX_LATER.length - 1; i >= 0; i--) { const q = FX_LATER[i]; if (FX.time >= q.at) { FX_LATER.splice(i, 1); fxExplode(q.x, q.y, q.r, q.big, '#ffb060'); } }
  const L = FX.list;
  let w = 0;
  for (let i = 0; i < L.length; i++) {
    const o = L[i];
    o.t += dt;
    if (o.t >= o.life) { FX.pool.push(o); continue; }
    if (o.k === 'hulk' && o.t > o.wait61) { o.x += o.vx * dt; o.y += o.vy * dt; o.ang += o.rot * dt; const fade = Math.pow(.99, dt*60); o.vx *= fade; o.vy *= fade; }
    if (o.vx !== undefined && (o.k === 'spark' || o.k === 'debris' || o.k === 'smoke' || o.k === 'fire')) { o.x += o.vx * dt; o.y += o.vy * dt; if (o.k === 'spark') { const fade = Math.pow(.96, dt*60); o.vx *= fade; o.vy *= fade; } if (o.k === 'debris') { o.ang += o.rot * dt; const fade = Math.pow(.995, dt*60); o.vx *= fade; o.vy *= fade; } }
    L[w++] = o;
  }
  L.length = w;
}
/* zeichnen in Weltkoordinaten (der Kontext ist schon auf die Kamera gesetzt). Leuchtendes additiv, Rauch und
   Trümmer deckend. */
function fxDraw(ctx, zoom) {
  const L = FX.list, lw = 1 / Math.max(0.6, zoom);
  /* erst das Deckende (Rauch, Trümmer, Text), dann das Leuchtende additiv darüber */
  for (let pass = 0; pass < 2; pass++) {
    ctx.globalCompositeOperation = pass ? 'lighter' : 'source-over';
    for (let i = 0; i < L.length; i++) {
      const o = L[i], k = o.t / o.life, a = 1 - k;
      switch (o.k) {
        case 'landing61': if(pass===0){
          const p=R.g.byId.get(o.pid);
          if(!p||p.dead||p.owner!==o.owner||!R.visible(p))break;
          const bx=p.x-36*Math.cos(p.ang),by=p.y-36*Math.sin(p.ang),k=clamp((R.g.time-o.sim61)/.35,0,1),e=k*(2-k);
          const sc=sprScale(),d=shipSprite('fighter','alliance',pcol(o.owner),sc),len=(1-.77*k)*d.width/sc;
          ctx.save();ctx.translate(o.x+(bx-o.x)*e,o.y+(by-o.y)*e);
          ctx.rotate(o.ang+angDiff(p.ang,o.ang)*k);ctx.globalAlpha=1-k*k;
          ctx.drawImage(d,-len/2,-len/2,len,len);ctx.restore();
        } break;
        case 'hulk': if (pass) break; {
          const w = o.w, half = w / 2;
          ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.ang); ctx.globalAlpha = Math.min(1, a * 2.2);
          // Beide Teile folgen derselben gebrochenen Schnittlinie.
          const side=o.h ? half : -half;
          ctx.beginPath(); ctx.moveTo(side,-half);
          for (let j=-5;j<=5;j++) ctx.lineTo(Math.sin(j*2.7)*w*.027,j*w*.1);
          ctx.lineTo(side,half);ctx.closePath();ctx.clip();
          ctx.drawImage(o.sp, -half, -half, w, w);
          const glow = Math.max(0,1-Math.max(0,o.t-o.wait61)*.71)*(o.t<o.wait61 ? .2:1);
          if (glow > 0) { ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle='#ff9954';ctx.lineWidth=1.4*lw;ctx.globalAlpha=glow;
            ctx.beginPath(); for(let j=-2;j<=2;j++)ctx.lineTo(Math.sin(j*2.7)*w*.027,j*w*.1);
            ctx.stroke(); const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.16); gr.addColorStop(0, 'rgba(255,200,120,' + (0.9 * glow) + ')'); gr.addColorStop(0.5, 'rgba(255,110,40,' + (0.5 * glow) + ')'); gr.addColorStop(1, 'rgba(255,60,20,0)'); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, w * 0.16, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
          ctx.restore();
        } break;
        case 'smoke': if (pass) break; { const r = o.r * (0.7 + k * 1.3), sp = fxSprite('smoke'); ctx.globalAlpha = a * 0.9; ctx.drawImage(sp, o.x - r, o.y - r, r * 2, r * 2); } break;
        case 'debris': if (pass) break; ctx.globalAlpha = Math.min(1, a * 2); ctx.fillStyle = o.t < 0.35 ? '#ffb070' : o.t < 0.8 ? '#a0786a' : o.col; ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.ang); ctx.fillRect(-o.w / 2, -o.h / 2, o.w, o.h); ctx.restore(); break;
        case 'text': if (pass) break; ctx.globalAlpha = a; ctx.fillStyle = o.col; ctx.font = 'bold ' + (13 * lw) + 'px ' + FONT; ctx.textAlign = 'center'; ctx.fillText(o.txt, o.x, o.y - k * 30); break;
        case 'spark': if (!pass) break; { const l = Math.min(1, Math.hypot(o.vx, o.vy) / 90); ctx.globalAlpha = a; ctx.strokeStyle = o.col; ctx.lineWidth = o.r * 1.4 * lw; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(o.x - o.vx * 0.06 * l, o.y - o.vy * 0.06 * l); ctx.lineTo(o.x, o.y); ctx.stroke(); ctx.lineCap = 'butt'; } break;
        case 'fire': if (!pass) break; { const r = o.r * (0.4 + k * 0.9), sp = fxSprite('fire'); ctx.globalAlpha = a * a * 0.95; ctx.drawImage(sp, o.x - r, o.y - r, r * 2, r * 2); } break;
        case 'ring': if (!pass) break; ctx.globalAlpha = a * 0.9; ctx.strokeStyle = o.col; ctx.lineWidth = o.w * (1 - k * 0.6) * lw; ctx.beginPath(); ctx.arc(o.x, o.y, o.r * (0.15 + k * 0.85), 0, TAU); ctx.stroke(); break;
        case 'flash': if (!pass) break; { const r = o.r * (0.6 + k * 0.6), sp = fxSprite('dot'); ctx.globalAlpha = a * 0.9; ctx.drawImage(sp, o.x - r, o.y - r, r * 2, r * 2); } break;
        case 'relay':
          if(pass && (R.vp<0 || (visAt(R.g,R.vp,o.x,o.y) && visAt(R.g,R.vp,o.x1,o.y1))))
            flux56(ctx,o.x,o.y,o.x1,o.y1,o.col,k,o.w*a);
          break;
        case 'fan': if (!pass) break; {
          const len=o.r*(.1+.9*Math.sqrt(k)), n=R.detail>2?7:4;
          ctx.save();ctx.translate(o.x,o.y);ctx.rotate(o.ang);
          ctx.globalAlpha=a;ctx.strokeStyle=o.col;ctx.lineWidth=1.4*lw;
          ctx.beginPath();
          for(let j=0;j<n;j++){
            const angle=(j/(n-1)-.5)*1.9, dx=Math.cos(angle)*len,dy=Math.sin(angle)*len,b=(j%3)*.13;
            ctx.moveTo(dx*(k*.55+b),dy*(k*.55+b));ctx.lineTo(dx*(1-b),dy*(1-b));
          }
          ctx.stroke();ctx.restore();
        } break;
        case 'shield': if (!pass) break; {
          const arc=.21+.93*Math.sqrt(k), r=o.r*(1+.07*k);
          ctx.save(); ctx.translate(o.x,o.y);ctx.rotate(o.ang);
          const f=ctx.createRadialGradient(r,0,0,r,0,.92*r);
          f.addColorStop(0,'#e1fcff');f.addColorStop(.21,o.col);f.addColorStop(1,'rgba(30,84,220,0)');
          ctx.fillStyle=f;ctx.globalAlpha=.52*a;ctx.beginPath();ctx.arc(0,0,r,-arc,arc);ctx.arc(0,0,r*.54,arc,-arc,true);ctx.fill();
          ctx.strokeStyle=o.col;ctx.lineCap='round';
          for(let j=0;j<3;j++){
            ctx.globalAlpha=a*(j===0 ? .95 : .33);ctx.lineWidth=lw*(j?1.15:2.6);
            ctx.beginPath();ctx.arc(0,0,r*(1+j*.052),-arc*(1-.18*j),arc*(1-.18*j));ctx.stroke();
          }
          ctx.globalAlpha=a*a;ctx.drawImage(fxSprite('dot'),.74*r,-.26*r,.52*r,.52*r);ctx.restore();
        } break;
        case 'line': if (!pass) break; ctx.globalAlpha = a; ctx.strokeStyle = o.col; ctx.lineWidth = o.w * lw; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(o.x1, o.y1); ctx.stroke(); ctx.lineCap = 'butt'; break;
        case 'trail': if (!pass) break; { const r = o.r * (0.6 + a * 0.8), sp = fxSprite('dot'); ctx.globalAlpha = a * 0.5; ctx.fillStyle = o.col; ctx.beginPath(); ctx.arc(o.x, o.y, r, 0, TAU); ctx.fill(); ctx.globalAlpha = a * 0.25; ctx.drawImage(sp, o.x - r * 2.5, o.y - r * 2.5, r * 5, r * 5); } break;
      }
    }
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}
