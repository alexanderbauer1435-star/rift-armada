/* Eigene Startseite nur im isolierten Messaufbau, kein Spielstand, kein Ton. */
(function diagnostic(){
  document.getElementById('boot')?.remove();
  for(const node of document.querySelectorAll('#app > *'))if(!['view','view3d','mini'].includes(node.id))node.hidden=true;
  R.init($('view'),$('mini'),$('view3d'));R.bench61=true;
  Object.assign(SET,{gfx:'2d',vol:0,mus:0,lang:'de',hints:false,gfxUser:true,voice:false,hold:false,qual:'auto'});
  setLang('de');UI.attract=false;UI.me=0;
  const panel=document.createElement('section');panel.id='bench61';document.body.append(panel);
  panel.innerHTML=`<style>
  #bench61{position:fixed;z-index:99999;left:50%;top:50%;transform:translate(-50%,-50%);box-sizing:border-box;width:min(760px,94vw);max-height:92dvh;background:#0b1829f7;color:#e1f4ff;border:1px solid #375675;border-radius:16px;padding:22px;overflow:auto;touch-action:pan-y;font:15px/1.45 system-ui;text-align:left}
  #bench61 *{font:inherit;letter-spacing:normal;text-transform:none}#bench61 h1{font-size:clamp(20px,4vw,31px);font-weight:bold;line-height:1.13;margin:6px 0 15px}
  #bench61 label{display:block;color:#9be0f7;margin-bottom:6px}#bench61 p{color:#b4cbe0;margin:7px 0 15px;white-space:normal}#bench61 button,#bench61 select,#bench61 input{background:#122c44;color:white;min-height:42px;width:auto;padding:7px 11px;margin:2px;border:1px solid #30526c;border-radius:7px;cursor:pointer}
  #bench61 #run61{background:#84e8dc;color:#0d2525;font-weight:bold}#bench61 table{width:100%;margin-top:8px;font-size:13px;border-collapse:collapse;font-variant-numeric:tabular-nums}#bench61 td,#bench61 th{padding:5px 2px;text-align:right;border-bottom:1px solid #294156}#bench61 td:first-child{text-align:left}
  #bench61.running{top:8px;transform:translate(-50%,0);display:flex;justify-content:space-between;align-items:center;padding:5px 10px;font-size:13px}
  #bench61.running .setup,#bench61:not(.running) #halt61{display:none}#bench61 [hidden]{display:none!important}
  </style><div class="setup"><label>RIFT ARMADA &nbsp; / &nbsp; 1.0.61</label><h1>Flottentest auf diesem Gerät</h1>
  <p>Synthetischer Grafiktest ohne Spielmenüs, mit einem Simulationsschritt je Bild und 30 gleichzeitigen Schiffsverlusten. Die Bildrate einer echten Partie kann abweichen. Für vergleichbare Läufe Bildschirmhelligkeit und Ausrichtung beibehalten, andere Apps schließen und auf dem Bildschirm bleiben.</p>
  <select id="type61"><option value="short">Kurztest · 18 Szenen</option><option value="full">Dauertest · 3 Durchgänge vor und nach 20 Minuten Last</option><option value="single">Einzeltest · 3 Durchgänge</option></select>
  <select id="gfx61"><option value="2d">2D</option><option value="3d" selected>3D</option></select><select id="quality61"><option value="low">Sparsam</option><option value="auto" selected>Hoch / Auto</option><option value="ultra">Ultra</option></select>
  <select id="size61"><option>100</option><option>200</option><option selected>300</option></select>
  <p>Die drei unteren Felder wählen das Szenario für den Einzeltest und die 20-minütige Lastphase. Ein Dauertest beansprucht Akku und Gerät. Abbruch ist jederzeit möglich.</p>
  <label>Temperatur vor / nach dem Test, falls extern gemessen</label>
  <input id="before61" placeholder="vorher °C" style="width:118px" type="number" step=".1"><input id="after61" placeholder="nachher °C" style="width:118px" type="number" step=".1"><br>
  <button id="run61">Starten</button><button id="export61" disabled>Messdaten als JSON</button>
  <div id="rows61"></div>
  <p>Alle Zeiten in ms. P95 bezeichnet den Wert, den 95 % der gemessenen Bildabstände einhalten. Bei 60 FPS stehen 16,7 ms pro Bild zur Verfügung. Ein längeres Einzelbild kann trotz guter mittlerer Bildrate auffallen. Simulation und Zeichnen messen CPU-Zeit im Browser. GPU und JS-Speicher werden nur bei verfügbarer Schnittstelle erfasst. Die Temperatur wird nicht automatisch ausgelesen.</p></div><b id="info61"></b><button id="halt61">Abbrechen</button>`;
  let stop=false,running=false,rows=[],profile=null,lost=false;
  R.cv3.addEventListener('webglcontextlost',()=>{lost=true});
  R.cv3.addEventListener('webglcontextrestored',()=>{lost=false});
  const title=$('info61'),raf=()=>new Promise(resolve=>requestAnimationFrame(resolve)),mem=()=>performance.memory?Math.round(performance.memory.usedJSHeapSize/1048576):null;
  const num=n=>Math.round(n*100)/100;
  const avg=arr=>arr.length?num(arr.reduce((a,b)=>a+b,0)/arr.length):null;
  function stats(arr){if(!arr.length)return null;const xs=arr.slice().sort((a,b)=>a-b),p=k=>num(xs[Math.ceil(xs.length*k)-1]);return {n:xs.length,mean:avg(arr),p50:p(.5),p95:p(.95),p99:p(.99),max:p(1)}}
  function setup(mode,qual,n){
    const g=createGame({map:'test',seed:61,pace:'tactical',players:[{faction:'alliance',team:0,human:true},{faction:'mars',team:1,ai:0}]});
    for(const u of g.ships.slice())removeShip(g,u);
    g.ships.length=0;g.ev.length=0;
    for(const p of g.players){p.nob=true;g.reveals.push({owner:p.id,x:1600,y:1600,r:2200,until:3000})}
    g.sites.length=g.gates.length=0;
    const actors=[];
    for(let i=0;i<n;i++){
      const side=i%2,j=i>>1,col=j%10,row=(j/10)|0;
      const type=(side?['needle','wasp','hedgehog','anvil','hammer']:['lancer','wren','bulwark','mender','lancer'])[j%5];
      const u=addShip(g,type,side,1600+(side?1:-1)*(110+col*50),1600+(row-(Math.ceil(n/20)-1)/2)*52,side?Math.PI:0);
      u.hullMax*=8;u.hull=u.hullMax*(j%3===0?.75:1);u.auto=false;u.hold=true;u.o={t:'hold'};actors.push(u);
    }
    rebuildGrid(g);updateVision(g);
    UI.g=g;UI.P=g.players[0];UI.clean=true;
    SET.qual=qual;SET.gfx=mode;R.g=null;applySet();
    if(mode==='3d'&&!R.mode3d)throw Error('WebGL 2 ist nicht verfügbar');
    R.setGame(g,0);
    if(mode==='3d'&&!R.mode3d)throw Error('WebGL 2 ist nicht verfügbar');
    R.cam.z=Math.min(R.cssW/1420,R.cssH/965);R.center(1600,1600);
    R.frame(1,1/30);
    return {g,actors};
  }
  function gpuTimer(){
    if(!R.mode3d)return null;
    const gl=RA3D._.S.renderer.getContext(),ex=gl.getExtension('EXT_disjoint_timer_query_webgl2');
    if(!ex)return null;
    const q=[],ns=[];let current=null;
    return {begin(){
      const bad=gl.getParameter(ex.GPU_DISJOINT_EXT);
      while(q.length&&(bad||gl.getQueryParameter(q[0],gl.QUERY_RESULT_AVAILABLE))){
        const a=q.shift();if(!bad)ns.push(gl.getQueryParameter(a,gl.QUERY_RESULT)/1e6);gl.deleteQuery(a)
      }
      if(q.length<6&&!gl.getQuery(ex.TIME_ELAPSED_EXT,gl.CURRENT_QUERY)){current=gl.createQuery();gl.beginQuery(ex.TIME_ELAPSED_EXT,current)}
    },end(){if(current){gl.endQuery(ex.TIME_ELAPSED_EXT);q.push(current);current=null}},finish(){q.forEach(a=>gl.deleteQuery(a));return stats(ns)}};
  }
  async function trial(mode,qual,n,steps,phase,rep){
    const t0=performance.now(),{g,actors}=setup(mode,qual,n),load=num(performance.now()-t0);
    let auto=0,cost=0;
    const frames=[],sim=[],draw=[],fx=[],cons=[],before=[],after=[],gpu=gpuTimer(),startMB=mem();
    let t=await raf(),hash,impact=0;
    const split=Math.floor(steps/3);
    try{
      for(let i=0;i<steps;i++){
        if(stop||document.hidden)throw Error('Messung unterbrochen');
        const t1=performance.now();
        if(i===split)for(let k=0;k<30;k++){const a=actors[k];if(!a.dead){kill(g,a,null,1-a.owner);impact++}}
        stepGame(g);sim.push(performance.now()-t1);
        const t2=performance.now();if(g.ev.length){R.consume(g.ev);g.ev.length=0}
        cons.push(performance.now()-t2);gpu?.begin();
        const t3=performance.now();R.frame(1,1/30);draw.push(performance.now()-t3);gpu?.end();
        fx.push(R.mode3d?RA3D.prof.effects:R.fxMs61||0);
        const next=await raf();
        if(lost||mode==='3d'&&!R.mode3d)throw Error('3D-Anzeige ausgefallen. Bitte neu laden.');
        if(stop||document.hidden)throw Error('Messung unterbrochen');
        if(mode==='2d'&&qual==='auto'){
          auto++;cost+=Math.min(100,next-t);
          if(auto>=90||(auto>=12&&cost>1500)){
            if(cost/auto>26){if(R.detail>1){R.detail=1;fxTier56(1)}else if(R.qScale>.55){R.qScale=Math.max(.5,R.qScale-.17);R.resize()}}
            cost=auto=0;
          }
        }
        frames.push(next-t);(i<split?before:after).push(next-t);t=next;
      }
      hash=stateHash(g);
    }finally{if(gpu)profile.lastGPU=gpu.finish()}
    return {phase,rep,mode,qual,n,steps,impact,loadMs:load,ms:stats(frames),before:stats(before),after:stats(after),fps:num(1000/avg(frames)),simMs:stats(sim),eventsMs:stats(cons),drawMs:stats(draw),fxMs:stats(fx),gpuMs:gpu?profile.lastGPU:null,startMB,endMB:mem(),hash,quality:R.mode3d?RA3D.quality():{scale:R.qScale,detail:R.detail},renderer:R.mode3d?RA3D.stats():null};
  }
  function show(){
    $('export61').disabled=!rows.length;
    $('rows61').innerHTML='<div style="overflow:auto"><table><tr><th>Szene</th><th>Anzahl</th><th>FPS</th><th>P50</th><th>P95</th><th>P99</th></tr>'+rows.map(r=>'<tr><td>'+r.mode.toUpperCase()+' · '+r.qual+' · '+r.phase+'</td><td>'+r.n+'</td>'+(r.error?'<td colspan="4">Übersprungen</td>':[r.fps,r.ms.p50,r.ms.p95,r.ms.p99].map(x=>'<td>'+x+'</td>').join(''))+'</tr>').join('')+'</table></div>'
  }
  async function start(shortSteps){
    if(running)return;running=true;stop=false;rows=[];let lock;
    const type=$('type61').value,custom=[$('gfx61').value,$('quality61').value,+$('size61').value],matrix=[];
    profile={version:'1.0.61',width:innerWidth,height:innerHeight,dpr:devicePixelRatio,type,minutes:20,rows,thermal:[],seed:61};
    if(type==='single')matrix.push(custom);
    else for(const mode of ['2d','3d'])for(const q of ['low','auto','ultra'])for(const n of [100,200,300])matrix.push([mode,q,n]);
    const rounds=type==='short'?1:3,steps=shortSteps||(type==='short'?65:120);
    const pass=async phase=>{
      for(let k=0;k<rounds;k++)for(const scene of matrix){
        if(stop)throw Error('Abgebrochen');
        title.textContent=phase+' · '+(k+1)+'/'+rounds+' · '+scene.join(' / ')+' · '+rows.length;
        await raf();
        try{rows.push(await trial(...scene,steps,phase,k+1))}
        catch(e){if(stop||!e.message.includes('WebGL 2'))throw e;rows.push({mode:scene[0],qual:scene[1],n:scene[2],phase,error:e.message})}
      }
    };
    panel.classList.add('running');
    try{
      try{lock=await navigator.wakeLock?.request('screen')}catch{}
      await pass('Start');
      if(type==='full'){
        if(custom[0]==='3d'&&!rows.some(r=>r.mode==='3d'&&!r.error))throw Error('WebGL 2 fehlt. Für den Dauertest bitte 2D wählen.');
        const t=performance.now();let next=0;
        while(performance.now()-t<1200000&&!stop){
          const elapsed=performance.now()-t;
          title.textContent='Lastphase · '+Math.floor(elapsed/1000)+' / 1200 s';
          const r=await trial(...custom,120,'Last',0);
          if(elapsed>=next){profile.thermal.push({atSeconds:num(elapsed/1000),...r});next=elapsed+30000}
        }
        await pass('Warm');
      }
      title.textContent='Abgeschlossen · '+rows.filter(r=>!r.error).length+' Messungen'+(rows.some(r=>r.error)?' · 3D ohne WebGL 2 übersprungen':'');
    }catch(e){title.textContent=e.message;profile.error=e.message}
    finally{running=false;lock?.release();panel.classList.remove('running');show()}
    return profile;
  }
  $('run61').onclick=()=>start();$('halt61').onclick=()=>{stop=true};
  addEventListener('resize',()=>{if(running)stop=true});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop=true});
  $('export61').onclick=()=>{
    profile.temperatureC=[$('before61').value,$('after61').value].map(x=>x===''?null:Number(x));
    const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(profile,null,2)],{type:'application/json'}));
    a.href=url;a.download='Armada_1061_Messung.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),4000);
  };
  window.fleetBench61={start,trial,setup,get data(){return profile}};
})();
