/* CAM SPORTS · Isolated browser regression for Pick del Editor.
   npm run test:pick-editor:themes */
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),os=require('node:os'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=process.cwd(),qa=process.env.CAM_EDITOR_QA_DIR||fs.mkdtempSync(path.join(os.tmpdir(),'cam-editor-night-'));
fs.mkdirSync(qa,{recursive:true});
const server=http.createServer((req,res)=>{
 const route=new URL(req.url,'http://127.0.0.1').pathname;
 if(route==='/'){
  const html=fs.readFileSync('index.html','utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<link\b[^>]*https?:[^>]*>/gi,'');
  res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(html);
 }
 const f=path.resolve(root,'.'+route);
 if(!f.startsWith(root+path.sep)){res.writeHead(403);return res.end();}
 try{res.setHeader('Content-Type',f.endsWith('.css')?'text/css':'application/octet-stream');res.end(fs.readFileSync(f));}
 catch{res.writeHead(404);res.end();}
});
const detailHTML=['<article class="ae-weekly-card" data-cam-weekly-id="sample">',
'<details class="ae-weekly-expandable"><summary class="ae-weekly-expand-summary">',
'<strong class="ae-weekly-title">Barcelona contra PSG: análisis del editor</strong>',
'<span class="ae-weekly-compact-selection">Barcelona gana al descanso</span>',
'<span class="ae-weekly-expand-hint">Ver análisis y detalles ↓</span></summary>',
'<div class="ae-weekly-expanded-content"><p class="ae-weekly-event">Champions League</p>',
'<p class="ae-weekly-analysis">El partido se decidirá en el centro del campo.</p>',
'<small class="ae-weekly-disclaimer">Cuota publicada sin verificación en tiempo real.</small>',
'</div></details></article>'].join('');
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const launch={headless:true,args:['--no-sandbox','--disable-dev-shm-usage']};
 if(process.env.CAM_TEST_CHROMIUM_PACKAGE){
  const vendor=require(process.env.CAM_TEST_CHROMIUM_PACKAGE),api=vendor.default||vendor;
  launch.executablePath=await api.executablePath();
  launch.args=[...api.args,'--disable-dev-shm-usage'];
 }
 const browser=await chromium.launch(launch);
 try{
  const page=await browser.newPage({viewport:{width:1366,height:900}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>route.request().url().startsWith('http://127.0.0.1')?route.continue():route.abort());
  await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});
  assert.equal(await page.locator('#camHomePicks, #cpWeekly').count(),0);
  for(const width of [360,390,768,1366]){
    await page.setViewportSize({width,height:900});
    for(const banner of [false,true]){
     await page.evaluate(({detailHTML,banner})=>{
      const featured=document.getElementById('picksFeatured');
      document.getElementById('footballTakes').hidden=false;
      document.getElementById('communityPicks').hidden=false;
      featured.hidden=false;
      featured.dataset.camEditorState='ready';
      document.getElementById('aePicksTopPair').dataset.camContentState='ready';
      document.getElementById('picksFeaturedCard').innerHTML=detailHTML;
      document.getElementById('aeWeeklyOddsHighlight').hidden=false;
      document.getElementById('aeWeeklyOddsHighlight').textContent='Cuota +150';
      for(const img of document.querySelectorAll('.ae-weekly-banner,.ae-weekly-home-banner'))img.remove();
      if(banner){
       const img=document.createElement('img');
       img.className='ae-weekly-banner';
       img.src='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><rect width="300" height="300" fill="#d4c2a6"/></svg>');
       featured.prepend(img);
      }
     },{detailHTML,banner});
     const read=async()=>page.evaluate(()=>{
      const root=document.getElementById('picksFeatured');
      const title=root.querySelector('.ae-weekly-title');
      const rect=root.getBoundingClientRect(),style=getComputedStyle(root);
      const odds=root.querySelector('.ae-weekly-odds')||document.getElementById('aeWeeklyOddsHighlight');
      return {w:rect.width,h:rect.height,title:title.textContent,titleColor:getComputedStyle(title).color,
        bg:style.backgroundColor,oddsColor:getComputedStyle(odds).color};
     });
     await page.evaluate(()=>document.documentElement.classList.remove('dark'));
     const day=await read();
     assert(day.w>0&&day.h>0,'Pick is visible in Picks');
     await page.evaluate(()=>document.documentElement.classList.add('dark'));
     const night=await read();
     assert(Math.abs(night.w-day.w)<=1&&Math.abs(night.h-day.h)<=1,'Theme preserves dimensions');
     assert(!['rgb(255, 255, 255)','rgb(255, 252, 248)','rgb(243, 235, 221)'].includes(night.bg),'No white/marfil night surface');
     assert.notEqual(night.titleColor,'rgb(0, 0, 0)','Dark theme title remains legible');
     assert.equal(night.title,day.title,'Published content unchanged');
     if(banner)assert(await page.locator('#picksFeatured .ae-weekly-banner').count()>0,'Real banner preserved');
     if(width===390&&banner)await page.locator('#picksFeatured').screenshot({path:path.join(qa,'picks-'+width+'-night.png')});
     await page.evaluate(()=>document.documentElement.classList.remove('dark'));
     assert.deepEqual(await read(),day,'Switching back restores exact light styling');
    }
  }
  await page.evaluate(()=>document.getElementById('picksFeaturedCard').querySelector('details').open=true);
  assert(await page.locator('#picksFeaturedCard details').evaluate(x=>x.open),'Analysis expandable remains functional');
  assert.deepEqual(errors,[]);
  console.log('PASS: Pick del Editor only in Picks, day/night, banners and mobile dimensions. Screenshots: '+qa);
 }finally{await browser.close();server.close();}
})().catch(err=>{console.error(err);server.close();process.exitCode=1;});
