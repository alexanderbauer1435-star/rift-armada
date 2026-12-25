'use strict';
// Separater Offline-Lauf mit mobiler Ansicht. CHROMIUM_PATH ist optional.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--disable-gpu']});
 try{
 const p=await b.newPage({viewport:{width:872,height:412},hasTouch:true,isMobile:true,offline:true,locale:'de-AT'});
 const err=[];p.on('pageerror',e=>err.push(e.message));
 await p.addInitScript(()=>{window.__RA_TEST=true;localStorage.setItem('ra.prefs',JSON.stringify({set:{gfx:'2d',lang:'de',vol:0,mus:0,gfxUser:true,hints:false,qual:'auto',hold:true},menu:{}}));let raf=requestAnimationFrame;window.requestAnimationFrame=f=>f.name==='frame'?0:raf(f)});
 await p.goto(pathToFileURL(process.argv[2]||'build/rift-armada.html').href);await p.waitForFunction(()=>typeof beginGame==='function');
 await p.evaluate(()=>beginGame({map:'test',seed:42,players:[{faction:'alliance',team:0,human:true},{faction:'mars',team:1,ai:0}]},'skirmish'));
 await p.waitForFunction(()=>UI.g&&!UI.loading);
 for (const [front,healer,tank] of [['bulwark','mender','hauler'],['spear','anvil','icehauler'],['bastion','hospitaller','gleaner'],['prism','lumen','harvester'],['ravager','nurse','grazer']]){
 const result=await p.evaluate(([front,healer,tank])=>{
  const g=UI.g;
  for(const u of g.ships.slice())removeShip(g,u);
  for(const p of g.players)p.nob=true;
  const a=addShip(g,front,0,1510,1500,0),b=addShip(g,front,0,1510,1590,0),h=addShip(g,healer,0,1410,1540,0),hauler=addShip(g,tank,0,1420,1620,0),enemy=addShip(g,'hammer',1,1770,1540,Math.PI);
  enemy.o={t:'hold'};enemy.hold=true;enemy.stance=2;
  g.reveals.push({owner:0,x:1600,y:1500,r:900,until:1000});rebuildGrid(g);updateVision(g);
  R.cam.z=0.9;R.center(1570,1550);R.frame(1,.033);
  const a0=R.w2s(1360,1460),b0=R.w2s(1560,1660);
  UI.box={x0:a0.x,y0:a0.y,x1:b0.x,y1:b0.y};finishBox(false);
  const picked=selShips().map(o=>o.type);grpAssign(2);UI.sel.clear();grpSelect(2);
  const recalled=selShips().map(q=>q.type);const e0=R.w2s(enemy.x,enemy.y);tap(e0.x,e0.y);
  const attack=[a.o.t,b.o.t,h.o.t,h.o.tid===a.id||h.o.tid===b.id,hauler.o.t];
  for(let i=0;i<5;i++){stepGame(g);R.frame(1,.033)}
  return {picked,recalled,attack};
 },[front,healer,tank]);
 console.log(healer,JSON.stringify(result));assert.deepEqual(result.picked,[front,front,healer]);assert.deepEqual(result.recalled,result.picked);assert.deepEqual(result.attack.slice(0,4),['attack','attack','escort',true]);
 }
 assert.deepEqual(err,[]);console.log('OK · touch HUD, 5 factions, selection, recall, command');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
