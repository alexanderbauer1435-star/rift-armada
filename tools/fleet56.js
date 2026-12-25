/* node tools/fleet56.js build/Rift-Armada-56.html
   Lokaler Test mit laufender Partie und unverändertem Simulationszustand. */
'use strict';
const {chromium} = require('playwright');
const {pathToFileURL} = require('node:url');
const assert = require('node:assert/strict');

(async () => {
  const b = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    const p = await b.newPage({viewport:{width:816,height:440}, hasTouch:true, isMobile:true});
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    p.on('console', m => { if (m.type()==='error' || m.text().startsWith('RA3D:')) errors.push(m.text().slice(0,160)); });
    p.setDefaultTimeout(155000);
    await p.addInitScript(() => {
      window.__RA_TEST = true;
      localStorage.setItem('ra.prefs', JSON.stringify({set:{gfx:'2d',qual:'auto',gfxUser:true,hints:false,hold:true,lang:'de',vol:0,mus:0,shake:false},menu:{}}));
      const raf=requestAnimationFrame;
      window.requestAnimationFrame = fn => fn.name==='frame' ? 0 : raf(fn);
    });
    await p.goto(pathToFileURL(process.argv[2] || 'build/rift-armada.html').href);
    await p.waitForFunction(()=>typeof beginGame==='function');
    await p.evaluate(()=>{beginGame({map:'expanse',seed:7,pace:'tactical',players:[
      {faction:'alliance',human:true,team:0},{faction:'brood',ai:0,team:1}]},'skirmish');});
    await p.waitForFunction(()=>UI.g && !UI.loading);
    const tick = await p.evaluate(()=>{
      UI.clean=true;
      document.body.classList.add('photo');
      document.querySelectorAll('#boot,#toasts,#hintCard,#hud,#mini,#subtitles').forEach(e=>e.style.display='none');
      const g=UI.g;
      for(let i=0;i<30;i++){stepGame(g);g.ev.length=0;}
      const a=addShip(g,'haven',0,2196,2216,-.15), t=addShip(g,'behemoth',1,2400,2184,2.985);
      g.reveals.push({owner:0,x:2300,y:2200,r:800,until:1000}); updateVision(g);
      R.cam.z=2.2; R.center(2300,2200);
      a.beams=[{tid:t.id}];
      g.proj.push({kind:'torp',owner:0,tid:t.id,sid:a.id,x:2260,y:2240,ang:-.15,turn:2,dmg:35,sp:221});
      if(Object.keys(SHIPS).some(id=>!RA3D._.BUILD[id]))throw Error('Modell fehlt');
      window.fleetGame=g;
      return g.tick;
    });
    for (const [mode,q] of [['2d','low'],['2d','auto'],['2d','ultra'],['3d','auto'],['3d','ultra'],['3d','low'],['3d','auto'],['2d','low']]) {
      const result=await p.evaluate(([mode,q])=>{
        SET.gfx=mode;SET.qual=q;SET.halos=SET.trails=SET.booms=true;
        applySet();
        const g=UI.g, target=mode==='3d', tier={low:1,auto:2,ultra:3}[q];
        if (R.mode3d!==target || R.detail!==tier || g!==window.fleetGame)throw Error('Modus');
        if(target && RA3D._.S.want!==tier)throw Error('3D-Stufe');
        for (const id of ['sDust','sLod','sBloom']) if ($(id).closest('.row').hidden===target) throw Error(id);
        R.frame(1,.033);
        R.consume([{t:'mineboom',x:2312,y:2180,r:28,owner:0}]);
        for(let i=0;i<4;i++){g.proj[0].x=2260+i*10; R.frame(1,.033);}
        const count=()=>target?RA3D._.effects.stats().particles:FX.list.length;
        const before=count(), start=R.time;
        for(let i=0;i<3;i++) R.frame(.0001,0);
        if (count()!==before || R.time!==start)throw Error('Pause');
        if (target && RA3D.stats().tris<=0)throw Error('3D leer');
        return {mode,q,tick:g.tick,particles:count(),draw:target?RA3D.stats().calls:null};
      },[mode,q]);
      console.log(JSON.stringify(result));
      assert.equal(result.tick,tick);
      if (process.env.SHOTS56) await p.screenshot({path:process.env.SHOTS56+'/'+mode+'-'+q+'.jpg',quality:94});
      const toggled=await p.evaluate(()=>{
        const g=UI.g, target=R.mode3d;
        const count=()=>target?RA3D._.effects.stats().particles:FX.list.length;
        const before=count();
        SET.halos=SET.trails=SET.booms=false;applySet();
        const after=count();
        if (target && (RA3D._.S.gfx.halos||RA3D._.S.gfx.trails||RA3D._.S.gfx.booms))throw Error('Effektoptionen');
        if (!target) {
          FX.list.length=0;
          R.consume([{t:'die',type:'haven',big:true,r:28,ang:.2,x:2300,y:2200,owner:0,id:999}]);
          R.frame(1,.032);
          if(FX.list.some(e=>e.k==='hulk'||e.k==='trail')||FX_LATER.length)throw Error('Reduzierte Effekte');
        } else R.frame(1,.032);
        return [before,after,g===UI.g];
      });
      assert.equal(toggled[0],toggled[1]);assert(toggled[2]);
      if(q==='auto'){
        await p.evaluate(()=>cxOpen('alliance','mender'));
        await p.waitForFunction(()=>CX.last>0);
        const codex=await p.evaluate(()=>[CX.ok3,!$('cxView').hidden,!$('cxView2').hidden]);
        assert.deepEqual(codex,[mode==='3d',mode==='3d',mode==='2d']);
        await p.evaluate(()=>cxClose());
      }
    }
    assert(await p.evaluate(()=>{ UI.g.proj.length=0;stepGame(UI.g);R.frame(1,.03);return saveNow(); }));
    assert.deepEqual(errors,[]);
    console.log('OK 8 mode selections, pause, effect switches, Codex, save');
  } finally {await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
