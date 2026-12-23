/* Real CSS/layout and concurrent public-history refreshes, with isolated data. */
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),os=require('node:os');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=process.cwd(),qa=process.env.CAM_HISTORY_QA_DIR||fs.mkdtempSync(path.join(os.tmpdir(),'cam-history-'));
fs.mkdirSync(qa,{recursive:true});
const server=http.createServer((req,res)=>{
 const pathname=new URL(req.url,'http://127.0.0.1').pathname;
 if(pathname==='/'){
  const html=fs.readFileSync('index.html','utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<link\b[^>]*https?:[^>]*>/gi,'').replace('</body>','<script src="assets/community-picks.js"></script><script src="assets/ae-picks-premium.js"></script></body>');
  res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(html);
 }
 const file=path.resolve(root,'.'+pathname);if(!file.startsWith(root+path.sep)){res.writeHead(403);return res.end();}
 try{res.setHeader('Content-Type',file.endsWith('.css')?'text/css':file.endsWith('.js')?'text/javascript':file.endsWith('.webp')?'image/webp':'application/octet-stream');res.end(fs.readFileSync(file));}catch{res.writeHead(404);res.end();}
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const launch={headless:true,args:['--no-sandbox','--disable-dev-shm-usage']};
 if(process.env.CAM_TEST_CHROMIUM_PACKAGE){const vendor=require(process.env.CAM_TEST_CHROMIUM_PACKAGE);const api=vendor.default||vendor;launch.executablePath=await api.executablePath();launch.args=[...api.args,'--disable-dev-shm-usage'];}
 const browser=await chromium.launch(launch);
 try{
 const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:1366,height:1000}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>route.request().url().startsWith('http://127.0.0.1')?route.continue():route.abort());
 await page.addInitScript(()=>{
  window.currentCategory='Picks';window.currentAdmin=null;
  const pick={id:'00000000-0000-0000-0000-000000000001',user_id:'reader',author:'eduardcarrera00',title:'Paris St-G v Barcelona',american_odds:240,event_date:new Date().toISOString().slice(0,10),created_at:new Date().toISOString(),settled_at:new Date().toISOString(),outcome:'won',moderation_status:'approved',result_points:2.4,legs:[{sport:'Fútbol',event:'Paris St-G v Barcelona',selection:'Barcelona gana',odds:240}]};
  const settled=Array.from({length:20},(_,i)=>({...pick,id:'00000000-0000-0000-0000-'+String(i+1).padStart(12,'0'),title:'Paris St-G v Barcelona #'+i,settled_at:new Date(Date.now()-i*3600000).toISOString(),outcome:i%2?'lost':'won',american_odds:i%2?-(100+i):200+i,decimal_odds:i%2?1+100/(100+i):3+i/100}));
  let requests=0;
  window.db={auth:{getUser:async()=>({data:{user:null}}),onAuthStateChange(){}},rpc:async()=>({data:[],error:null}),from(table){
   const filters={};
   const q={select(columns){filters.history=/decimal_odds|^id,event_date,outcome$/.test(columns||'');return q;},order(k,v){if(k==='decimal_odds')filters.direction=v.ascending?1:-1;return q;},limit(){return q;},range(){return q;},or(){return q;},eq(k,v){filters[k]=v;return q;},in(k,v){filters[k]=v;return q;},gte(k,v){if(k==='american_odds')filters.min=v;return q;},lte(){return q;},gt(){return q;},is(){return q;},lt(k,v){if(k==='decimal_odds')filters.max=v;return q;},
    async then(resolve,reject){
     const history=table==='ae_pick_feed'&&filters.history;
     if(history){
      await new Promise(r=>setTimeout(r,(++requests%4)*15));
      const data=settled.filter(p=>[filters.outcome].flat().includes(p.outcome)&&p.american_odds>=(filters.min??-Infinity)&&p.decimal_odds<(filters.max??Infinity));
      if(filters.direction)data.sort((a,b)=>filters.direction*(a.decimal_odds-b.decimal_odds));
      return resolve({data,error:null,count:data.length});
     }
     const data=table==='ae_pick_feed'?(filters.outcome==='pending'?[{...pick,id:'00000000-0000-0000-0000-000000000002',outcome:'pending',settled_at:null,result_points:0}]:[pick]):[];
     return Promise.resolve({data,error:null}).then(resolve,reject);
    }};return q;
  }};
 });
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});
 await page.addStyleTag({content:'*, *::before, *::after {animation:none !important; transition:none !important; scroll-behavior:auto !important;}'});
 await page.evaluate(()=>{
  document.getElementById('footballTakes').hidden=false;
  Object.assign(document.body.dataset,{camSection:'picks',camTabs:'picks',camTab:'historial'});
 });
 await page.waitForSelector('#cpSettleHistory .cam-hist-row');
 for(const admin of [false,true]){
  await page.evaluate(async admin=>{window.currentAdmin=admin?{id:'editor'}:null;await Promise.all(Array.from({length:12},()=>window.updateAePicksAdmin()));},admin);
  // Más claro (23 dic 2026): acertaron y fallaron por separado, tres de cada y «Ver los 10…».
  if(!admin){
   assert.equal(await page.locator('#cpSettleHistory .cam-hist-row').count(),6);
   assert.deepEqual(await page.locator('#cpSettleHistory .cam-hist-more').allInnerTexts(),['Ver los 10 aciertos','Ver los 10 fallos']);
   for(const i of [0,1])await page.locator('#cpSettleHistory .cam-hist-more').nth(i).click();
  }
  assert.equal(await page.locator('#cpSettleHistory .cam-hist-row').count(),20);
  assert.equal(await page.locator('#cpSettleHistory .cam-hist-day').count(),1);
  assert.equal(await page.locator('#cpSettleHistory .cam-hist-tally').innerText(),'Acertaron 10 de 20');
  for(const width of [360,390,640,768,910,911,1366])for(const dark of [false,true]){
   await page.setViewportSize({width,height:1000});await page.evaluate(dark=>document.documentElement.classList.toggle('dark',dark),dark);
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   const layout=await page.evaluate(()=>{
    const history=document.getElementById('cpSettleHistorySection'),rail=document.querySelector('#communityPicks > .ae-picks-rail'),chefs=document.querySelector('#communityPicks > .ae-chefs-dual-standings');
    const h=history.getBoundingClientRect(),tabs=history.querySelector('.cam-hist-views');
    return {separate:history.parentElement.id==='communityPicks',afterPlates:!!(rail.compareDocumentPosition(history)&Node.DOCUMENT_POSITION_FOLLOWING),beforeChefs:history.nextElementSibling===chefs,fits:h.left>=-1&&h.right<=innerWidth+1,noOverflow:history.scrollWidth<=history.clientWidth+1&&tabs.scrollWidth<=tabs.clientWidth+1};
   });
   assert.deepEqual(layout,{separate:true,afterPlates:true,beforeChefs:true,fits:true,noOverflow:true},JSON.stringify({width,dark,admin,layout}));
   const grid=await page.evaluate(()=>{
    const list=document.querySelector('#cpSettleHistory .cam-hist-groups'),rows=[...list.querySelectorAll('.cam-hist-row')];
    const boxes=rows.map(row=>row.getBoundingClientRect());
    const separate=boxes.every((a,i)=>boxes.every((b,j)=>j<=i||a.right<=b.left+1||b.right<=a.left+1||a.bottom<=b.top+1||b.bottom<=a.top+1));
    const controls=[...document.querySelectorAll('#cpSettleHistory button')].map(b=>b.getBoundingClientRect().height);
    return {columns:new Set(boxes.map(b=>Math.round(b.left))).size,ownScroll:list.scrollHeight>list.clientHeight+2,hasLinks:rows.every(row=>row.querySelector('a').href.includes('pick=')),hasOdds:rows.every(row=>{const i=Number(row.dataset.pickId.slice(-2))-1;return row.querySelector('.cam-hist-odds').textContent===(i%2?'−'+(100+i):'+'+(200+i));}),noOverflow:list.scrollWidth<=list.clientWidth+1,separate,touch:Math.min(...controls)>=44};
   });
   assert.deepEqual(grid,{columns:width<900?1:2,ownScroll:false,hasLinks:true,hasOdds:true,noOverflow:true,separate:true,touch:true},JSON.stringify({width,dark,admin,grid}));
   const record=await page.evaluate(()=>{
    const el=document.getElementById('aeHomePickHistoric'),r=el.getBoundingClientRect(),h=document.getElementById('cpSettleHistorySection').getBoundingClientRect();
    const record={inPicks:el.parentElement.id==='communityPicks',last:el===el.parentElement.lastElementChild,afterHistory:r.top>=h.bottom-1,visible:r.height>0,fits:r.left>=0&&r.right<=innerWidth+1,noOverflow:el.scrollWidth<=el.clientWidth+1,winner:!!el.querySelector('.ae-discovery-take')};
    document.body.dataset.camTab='picks';
    const card=document.querySelector('#cpFeed > .cp-card'),b=card.getBoundingClientRect(),noOverflow=card.scrollWidth<=card.clientWidth+1;
    document.body.dataset.camTab='historial';
    return {...record,feedFits:b.width>0&&b.left>=0&&b.right<=innerWidth+1,feedNoOverflow:noOverflow};
   });
   assert(Object.values(record).every(Boolean),JSON.stringify({width,dark,record}));
   if(!admin&&[390,1366].includes(width)){
    await page.locator('#aeHomePickHistoric').screenshot({path:path.join(qa,'record-'+width+'-'+(dark?'night':'day')+'.png')});
   }

   if(!admin&&[390,1366].includes(width))await page.locator('#cpSettleHistorySection').screenshot({path:path.join(qa,'history-'+width+'-'+(dark?'night':'day')+'.png')});
  }
 }
 await page.setViewportSize({width:360,height:800});
 for(const [label,outcome,first,last] of [['Grandes aciertos','won','+218','+200'],['Grandes fallos','lost','−119','−101']]){
  await page.getByRole('button',{name:label,exact:true}).click();
  await page.waitForSelector('#cpSettleHistory[aria-busy="false"] .cam-hist-chance');
  const entries=await page.locator('#cpSettleHistory .cam-hist-row').evaluateAll(rows=>rows.map(r=>[r.dataset.outcome,r.querySelector('.cam-hist-odds').firstChild.data]));
  assert.equal(entries.length,10);assert(entries.every(([status])=>status===outcome));
  assert.equal(entries[0][1],first);assert.equal(entries.at(-1)[1],last);
  assert(await page.locator('.cam-hist-views').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await page.locator('#cpSettleHistorySection').screenshot({path:path.join(qa,'history-'+outcome+'.png')});
 }
 assert.deepEqual(errors,[]);
 console.log('PASS: twenty deduplicated history rows, hits and misses apart, no inner scroll, 1–2 columns, linked Picks, 44px filters, no overflow at 360–1366px in day/night. QA: '+qa);
 }finally{await browser.close();server.close();}
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});
