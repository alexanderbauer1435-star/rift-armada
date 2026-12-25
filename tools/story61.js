'use strict';
// Smoke test for the two checkpoint slots and the new map, offline in Chromium.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--disable-gpu']});
 try{
 for(const touch of [true,false]){
 const p=await b.newPage({viewport:touch?{width:872,height:412}:{width:1280,height:840},hasTouch:touch,isMobile:touch,offline:true,locale:'de-AT'});
 const err=[];p.on('pageerror',e=>err.push(e.message));p.setDefaultTimeout(13000);
 await p.addInitScript(()=>{window.__RA_TEST=true;localStorage.setItem('ra.prefs',JSON.stringify({set:{gfx:'2d',lang:'de',vol:0,mus:0,gfxUser:true,hints:false,qual:'auto',hold:true},menu:{}}));let raf=requestAnimationFrame;window.requestAnimationFrame=f=>f.name==='frame'?0:raf(f)});
 await p.goto(pathToFileURL(process.argv[2]||'build/rift-armada.html').href);await p.waitForFunction(()=>typeof beginGame==='function');
 await p.evaluate(()=>{menuPage('camp');openBrief('p1')});
 const hit=async(sel)=>touch?p.tap(sel):p.click(sel);
 await hit('#briefCarry button');assert.equal(await p.textContent('#briefName'),'Flugschule');
 await p.evaluate(()=>{CAMP.ch={save:'both',voss:'spare',node:'live'};openBrief('a5m1');});
 assert.equal(await p.locator('#campRoute svg text').count(),3);
 await p.locator('#campRoute').scrollIntoViewIfNeeded();
 if(process.env.STORY_SHOTS)await p.locator('#campRoute').screenshot({path:process.env.STORY_SHOTS+'/route-'+(touch?'phone':'large')+'.png'});
 await p.evaluate(()=>{closeBrief();CAMP.all=true;beginGame(misOpts('a1m2',2,{}),'mis');const g=UI.g;g.time=g.mis.t.next-20;campPointTick(g);g.tick++;misAsk(g,'save','?',[[ 'gate','A' ],[ 'convoy','B' ]]);campPointTick(g);toCampaign();});
 assert.equal(await p.locator('#campPoints button').count(),2);
 await hit('#campPoints button:first-child');
 await p.waitForFunction(()=>UI.kind==='mis'&&UI.askOpen&&UI.g.mis.ask.id==='save');
 assert.equal(await p.locator('#askOpts button').count(),2);
 const flight=await p.evaluate(()=>{
   beginGame(misOpts('flight',2,{}),'mis');
   const g=UI.g,log=[],ui=(x,y)=>{const a=R.w2s(x,y);tap(a.x,a.y);};
   function center(x){R.cam.z=.75;R.center(x,760);R.frame(1,.033)}
   function box(kinds) {
     const group=kinds.flatMap(k=>g.mis.tag[k].map(id=>g.byId.get(id)));
     const a=R.w2s(Math.min(...group.map(q=>q.x))-15,Math.min(...group.map(q=>q.y))-15);
     const z=R.w2s(Math.max(...group.map(q=>q.x))+15,Math.max(...group.map(q=>q.y))+15);
     UI.box={x0:a.x,y0:a.y,x1:z.x,y1:z.y};finishBox(false);
   }
   function next(){const n=g.mis.f.phase;for(let i=0;i<850&&!g.over&&g.mis.f.phase===n;i++){stepGame(g);g.ev.length=0}log.push(g.mis.f.phase)}
   center(660);box(['front']);ui(775,760);next();
   center(770);box(['front','med']);startAmove();ui(1175,760);next();
   R.cam.z=.5;R.center(1080,760);R.frame(1,.033);box(['scout']);ui(1650,760);next();
   center(1530);box(['front']);ui(1940,760);next();
   return [log,g.mis.res];
 });
 assert.deepEqual(flight,[[1,2,3,4],1]);console.log('OK',touch?'touch':'desktop','HUD selection, wedge, advance, scout, attack');
 assert.deepEqual(err,[]);
 console.log('OK',touch?'touch':'desktop','prologue, route, checkpoint menu, restored decision');await p.close();
 }
 }finally{await b.close()}
})()
