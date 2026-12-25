'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 try{
 for(const [w,h,mode] of [[360,760,'2d'],[844,412,'2d'],[844,412,'3d']]){
 const p=await b.newPage({viewport:{width:w,height:h},hasTouch:true,isMobile:true,offline:true,locale:'de-AT'});
 const err=[];p.on('pageerror',e=>err.push(e.message));p.on('console',m=>{if(m.type()==='warning'&&m.text().includes('RA3D: effects'))err.push(m.text())});
 await p.addInitScript(()=>{window.__RA_TEST=true;localStorage.setItem('ra.prefs',JSON.stringify({set:{gfx:'2d',lang:'de',vol:0,mus:0,gfxUser:true,hints:false,qual:'auto',hold:true},menu:{}}));let raf=requestAnimationFrame;window.requestAnimationFrame=f=>f.name==='frame'?0:raf(f)});
 await p.goto(pathToFileURL(process.argv[2]||'build/rift-armada.html').href);
 await p.waitForFunction(()=>typeof beginGame==='function',null,{timeout:8500});
 await p.evaluate(()=>beginGame({map:'test',seed:42,players:[{faction:'alliance',team:0,human:true},{faction:'mars',team:1,ai:0}]},'skirmish'));
 await p.waitForFunction(()=>UI.g&&!UI.loading);
 const initial=await p.evaluate(mode=>{
    const g=UI.g;for(const u of g.ships.slice())removeShip(g,u);
    for(const p of g.players)p.nob=true;
    SET.gfx=mode;applySet();R.cam.z=.59;R.center(1600,1550);
    const own=(k,x,y)=>addShip(g,k,0,x,y,0);
    const us=[own('lancer',1190,1510),own('haven',1210,1710),own('mender',1100,1610),own('bulwark',1200,1610)];
    const hauler=own('hauler',1300,1840),builder=own('pathfinder',1160,1820);us[0].hull*=.55;
    const enemy=addShip(g,'hammer',1,1800,1450,Math.PI);
    const wreck={x:1480,y:1800,t:0,owner:1,sal:175,until:g.time+80,ang:0,type:'hammer',id:g.nextId++};g.wrecks.push(wreck);
    const dock={id:g.nextId++,k:4,x:1780,y:1850,r:50,owner:0,name:'Reparaturwerft',kind:'drydock',prog:0};
    const relay={...dock,id:g.nextId++,kind:'relayst',name:'Relaisstation',x:2000,y:1640};
    g.sites.push(dock,relay);
    const gate={id:g.nextId++,k:5,x:1620,y:1280,r:90,owner:0,mode:'bridge',state:'active',charge:0,overload:0};
    const peer={...gate,id:g.nextId++,x:2690,y:2410,pair:gate.id};gate.pair=peer.id;
    g.gates.push(gate,peer);for(const q of [gate,peer,dock,relay])g.byId.set(q.id,q);
    const m={x:1430,y:1530,id:g.nextId++,t:119,arm:0,owner:1,hp:3};
    g.mines.push(m,{...m,owner:0,x:1640,y:1750,id:g.nextId++,arm:1.9});
    g.reveals.push({owner:0,x:1530,y:1510,r:740,until:990});rebuildGrid(g);updateVision(g);
    UI.form='range';setSel(us);UI.orient={us:ids(us),x:1610,y:1540,ang:0,am:1};
    const slots=formSlots(us,1610,1540,'range',0);const v=g.players[0].visN,prev=v.slice();v.fill(0);
    const hidden=routeMine61(g,0,us,slots);v.set(prev);const visible=routeMine61(g,0,us,slots)===m;
    const fog=g.players[0].explored;fog[Math.floor(peer.y/VIS)*g.vw+Math.floor(peer.x/VIS)]=0;
    const a=navOptions61(g,0,[hauler,us[0],builder]).map(k=>k.action);
    const unknown=gatePeer61(g,0,gate)===null;
    R.frame(1,.033);
    window.test61={us,hauler,builder,gate,peer,m,wreck};
    return {hidden:!!hidden,visible,a,unknown,slots,mode:R.mode3d};
 },mode);
 console.log('Vorschau',w,mode,JSON.stringify(initial));assert(!initial.hidden&&initial.visible&&initial.unknown);
 for(const a of ['build','repair','salvage','jump'])assert(initial.a.includes(a),a);
 assert(initial.slots[2].x<initial.slots[1].x&&initial.slots[1].x<initial.slots[0].x);
 assert.equal(initial.mode,mode==='3d');
 if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/route-'+w+mode+'.png'});
 const result=await p.evaluate(()=>{
   const {us,gate,hauler,m,peer,wreck}=test61,g=UI.g;
   UI.orient=null;const q=R.w2s(gate.x,gate.y);tap(q.x,q.y);
   const dest=us[0].o;
   const safe=navOptions61(g,0,[hauler]).find(a=>a.action==='salvage');
   setSel([hauler]);previewRoute61(g,0,safe);document.querySelectorAll('#nav61 button')[1].click();
   const salv=hauler.o.t;wreck.until=g.time+.001;
   const unreachable=!!salvage61(g,0,[hauler]);wreck.until=g.time+90;
   setSel(us);hudCmds(true);UI.form='range';R.frame(1,.033);
   return {dest:dest.t,salv,unreachable,wing:dest.wing,info:document.getElementById('info').textContent};
 });
 console.log('Order',JSON.stringify(result));assert.equal(result.dest,'move');assert.equal(result.salv,'salvage');assert(!result.unreachable);
 const btn=p.locator('[data-k="cmd:Distanz"]');await btn.dispatchEvent('pointerdown',{button:0,pointerId:9});await p.waitForTimeout(510);
 assert.equal(await p.locator('#nav61 button').count(),5);
 await p.locator('#nav61 button').nth(3).click();
 assert.equal(await p.evaluate(()=>UI.form),'line');
 assert.deepEqual(err,[]);await p.close();
 }
 console.log('OK · Navigation, Nebel, Minen, Torklick, Langdruck, Bergung, 2D und 3D');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
