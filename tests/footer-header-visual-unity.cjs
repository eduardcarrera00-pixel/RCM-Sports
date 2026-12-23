/* CAM Sports · pie de dos columnas con los estilos y la barra inferior reales, sin red. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright');
const read = file => fs.readFileSync(file, 'utf8');
const html = read('index.html');
const footer = html.slice(html.indexOf('<footer id="camFooter"'), html.indexOf('<dialog id="aeNewsArchiveDialog"'));
assert.ok(footer.includes('id="camFooterDialog"'));
assert.doesNotMatch(footer, /Todas las noticias|Categorías|ae-footer-all-news|Periodismo deportivo de alto nivel/);
assert.match(footer, /mailto:camsports56@gmail\.com/);
assert.match(footer, /instagram\.com\/cam_sports_club/);
assert.match(footer, /x\.com\/CAM_SPORTS__/);
assert.match(footer, /tiktok\.com\/@cam\.sports\.club/);
const styles = [...html.matchAll(/<style\b[^>]*>[\s\S]*?<\/style>|<link rel="stylesheet" href="(assets\/[^"?]+)(?:[^"]*)">/g)]
  .map(([tag,file]) => file ? '<style>'+read(file)+'</style>' : tag).join('\n');
const header = html.match(/<header class="sticky[^>]*>[\s\S]*?<\/header>/)[0];
const community = read('assets/community.js');
const session = community.slice(community.indexOf('function renderSessionHeader()'), community.indexOf('function updateArticleEditorButton('));
const fixture = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
  <base href="https://cam.test/">${styles}</head><body class="ae-is-home min-h-screen flex flex-col">
  ${header}<main style="min-height:85vh"></main>${footer}
  <script>let currentUser=null, currentAdmin=null;
  const actions=[];
  function updateArticleEditorButton(){}
  function filterByCategory(c){actions.push(c)}
  function openUserAuthModal(){actions.push('auth')}
  function setAuthMode(mode){actions.push(mode)}
  function openLoginModal(){actions.push('admin')}
  ${session}
  ${read('assets/cam-mobile-bottom-nav.js')}
  </script></body></html>`;
(async()=>{
  const browser = await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH || undefined});
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', route => {
      const pathname = new URL(route.request().url()).pathname;
      if (pathname === '/assets/cam-sports-logo-completo.webp') return route.fulfill({path:'.'+pathname, contentType:'image/webp'});
      return route.abort();
    });
    await page.setContent(fixture);
    const foot = page.locator('#camFooter');
    const dialog = page.locator('#camFooterDialog');
    const groups = foot.locator('[role="group"]');
    assert.equal(await foot.locator('a[aria-label*="CAM Sports en"]').count(),3);
    assert.deepEqual(await foot.locator('h2').allTextContents(),['CAM Sports','Ayuda']);
    assert.deepEqual(await groups.first().locator('button').allTextContents(),['Quiénes somos','Colaboraciones','Privacidad','Términos de uso']);
    assert.deepEqual(await groups.last().locator('button').allTextContents(),['Cómo jugar','Preguntas frecuentes','Recuperar mi cuenta','Reportar un error']);
    for (const width of [320,360,390,768,1024,1366]) {
      await page.setViewportSize({width,height:800});
      for (const dark of [false,true]) {
        await page.evaluate(mode => {
          document.documentElement.classList.toggle('dark',mode);
          window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'});
        }, dark);
        await foot.locator('img').evaluate(img=>img.decode());
        const box = await foot.evaluate(el=>{
          const nav = document.querySelector('body > nav.cam-mobile-bottom-nav');
          const columns = Array.from(el.querySelectorAll('[role="group"]'),g=>g.getBoundingClientRect());
          return {
            base:getComputedStyle(el).backgroundColor,
            overflow:el.scrollWidth-el.clientWidth,
            split:columns[0].right<=columns[1].left && columns[0].top===columns[1].top,
            bottom:el.querySelector('.cam-foot-admin').getBoundingClientRect().bottom,
            dock:nav?.getBoundingClientRect().top ?? innerHeight,
            clipped:Array.from(el.querySelectorAll('a,button')).filter(n=>n.scrollWidth>n.clientWidth+1 || n.clientHeight<40).map(n=>n.textContent.trim())
          };
        });
        assert.equal(box.base,'rgb(8, 25, 44)');
        assert.ok(box.overflow<=1 && box.split && box.bottom<=box.dock+1,JSON.stringify({width,dark,box}));
        assert.deepEqual(box.clipped,[],width+'px');
        if(process.env.CAM_FOOT_SHOTS && dark)await page.screenshot({path:process.env.CAM_FOOT_SHOTS+'/'+width+'.png'});
      }
      await foot.locator('.cam-foot-contact').click();
      assert.equal(await dialog.locator('section:visible').count(),1);
      assert.match(await dialog.locator('a.cam-foot-contact:visible').getAttribute('href'),/^mailto:camsports56@gmail\.com\?/);
      await dialog.locator('[data-foot-page="error"]:visible').click();
      assert.equal(await dialog.locator('h2').innerText(),'Reportar un error');
      await dialog.locator('[data-foot-back]').click();
      assert.equal(await dialog.locator('h2').innerText(),'Contáctanos');
      await page.keyboard.press('Escape');
      assert.equal(await dialog.isVisible(),false);
    }
    for(const link of await foot.locator('[data-foot-page]').all()){
      await link.click();
      assert.equal(await dialog.locator('h2').innerText(),(await link.textContent()).trim());
      assert.equal(await dialog.locator('section:visible').count(),1);
      await dialog.locator('[data-foot-close]').click();
    }
    await foot.locator('a.cam-brand').click();
    await foot.locator('.cam-foot-admin').click();
    await foot.locator('#accountRecoveryButton').click();
    await page.evaluate(()=>{ currentUser={username:'demo'};renderSessionHeader(); });
    await foot.getByText('Renovar mi código').click();
    assert.deepEqual(await page.evaluate(()=>actions),['Todos','admin','auth','recover','auth','code']);
    assert.deepEqual(errors,[]);
    console.log('PASS: CAM footer columns, branding, controls, help and recovery in both themes at six widths.');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
