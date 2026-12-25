/* node tools/release54.js build/Rift-Armada-54.html
   3D-Rauchtest in einem frischen Kontext mit lokaler HTML-Datei. */
'use strict';
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,
    args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    const p=await browser.newPage({viewport:{width:915,height:412},hasTouch:true,isMobile:true});
    const errors=[];
    p.on('pageerror',err=>errors.push(err.message));
    p.on('console',m=>{if(m.type()==='error'||/RA3D:/.test(m.text())) errors.push(m.text().slice(0,320));});
    p.setDefaultTimeout(140000);
    await p.addInitScript(()=>{
      window.__RA_TEST=true;
      localStorage.setItem('ra.prefs',JSON.stringify({set:{gfx:'3d',gfxUser:true,lang:'de',vol:0,mus:0,hints:false},menu:{}}));
      const raf=requestAnimationFrame;
      window.requestAnimationFrame=f=>f.name==='frame'?0:raf(f);
    });
    await p.goto(pathToFileURL(process.argv[2]||'build/rift-armada.html').href);
    await p.waitForFunction(()=>typeof beginGame==='function' && typeof RA3D==='object');
    await p.evaluate(()=>{beginGame({map:'expanse',seed:7,pace:'tactical',players:[
      {faction:'alliance',human:true,team:0},{faction:'mars',ai:0,team:1}]},'skirmish');});
    await p.waitForFunction(()=>UI.g&&!UI.loading);
    const out=await p.evaluate(()=>{
      if (!R.mode3d) throw Error('Kein 3D-Kontext');
      const g=UI.g,{S,CAM,effects}=RA3D._, start=g.players[0].start;
      for(let i=0;i<5;i++){stepGame(g);g.ev.length=0;}
      R.cam.z=1.22;R.center(start.x,start.y);
      const yard=addBldg(g,'yard',0,start.x+120,start.y,true);
      yard.hull=yard.hullMax*.24;
      const site=addBldg(g,'yard',0,start.x-115,start.y,false); site.bld=1; site.prog=.49;
      updateVision(g);
      R.frame(1,.03);
      const render=S.renderer.render;
      let emitted=0;
      const orig={...effects.spawn};
      for(const k of ['spark','smoke','fire','burst']) effects.spawn[k]=()=>{emitted++;};
      // Die Rechenpfade der Szene einzeln prüfen, nur die GPU-Ausgabe auslassen.
      S.renderer.render=()=>{};
      const draw=dt=>RA3D.frame(g,dt,R.time,S.view);
      let moves=0;
      try {
        CAM.shakeK=8; CAM.shakeT=.45;
        draw(.01);
        const before=[CAM.sx,CAM.sy,CAM.sz,CAM.shakeT].join();
        emitted=0;
        for(let i=0;i<300;i++){
          draw(0);
          if(before!==[CAM.sx,CAM.sy,CAM.sz,CAM.shakeT].join()) moves++;
        }
        const paused=emitted;
        for(let i=0;i<90;i++) draw(.03);
        return {paused,moves,active:emitted-paused,version:RA_VERSION};
      } finally {
        S.renderer.render=render;
        Object.assign(effects.spawn,orig);
        R.frame(1,.02);
      }
    });
    console.log('Pause',out);
    assert.equal(out.paused,0); assert.equal(out.moves,0); assert(out.active>0);
    const mem=[];
    for(let i=0;i<6;i++) mem.push(await p.evaluate(()=>{
      RA3D.setGame(UI.g,R.vp); R.frame(1,0); // Derselbe Zeitpunkt ohne zufällige neue Partikel.
      return {...RA3D._.S.renderer.info.memory,callbacks:RA3D.quality().scaleListeners};
    }));
    console.log('Szenen',mem);
    for(const a of mem.slice(1)) assert.deepEqual(a,mem[0]);
    await p.waitForTimeout(500);
    assert.deepEqual(errors,[]);
    console.log('OK 300 Pausenbilder, Partikel bei laufender Zeit, sechs Szenen und Browserkonsole');
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
