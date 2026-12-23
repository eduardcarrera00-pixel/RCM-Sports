"""Publicar un Pick: el botón apagado dice qué falta de verdad (23 dic 2026).

Antes, un favorito (−310), un partido ya jugado o una fecha mal leída dejaban «Publicar Pick»
apagado con «Elige la fecha del partido», aunque la fecha ya estuviera. Página completa con el
Supabase falso y el lector simulado:
  · momio menor a +100: lo dice, con el momio leído;
  · partido ya jugado: lo dice, con su fecha;
  · «10/01/2027» en español es 10 de enero y se puede publicar;
  · sin fecha en la captura: el botón es «Elegir la fecha», lleva al campo y después publica.

Uso: python3 -B tests/pick-publicar-avisa.py
"""
import datetime, importlib.util, io, json, pathlib
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
_buf = io.BytesIO(); Image.new('RGB', (600, 1300), 'white').save(_buf, 'PNG'); PNG = _buf.getvalue()
TODAY = datetime.date.today()
SOON, PAST = TODAY + datetime.timedelta(days=2), TODAY - datetime.timedelta(days=3)
es = lambda d: d.strftime('%d/%m/%Y')
FAKE = """
window.__fake.user={id:'11111111-1111-4111-8111-111111111111',email:'chef@example.test',is_anonymous:false,user_metadata:{username:'chef'}};
window.__fake.tables=window.__fake.tables||{};window.__fake.tables.ae_community_picks=[{id:'22222222-2222-4222-8222-222222222222'}];
const word=(text,i)=>({text,confidence:95,bbox:{x0:i*90,x1:i*90+80,y0:0,y1:20}});
window.Tesseract={createWorker:async()=>({setParameters:async()=>{},terminate:async()=>{},recognize:async()=>({data:{confidence:95,text:window.__ticket.join('\\n'),
 blocks:[{paragraphs:[{lines:window.__ticket.map((text,n)=>({text,confidence:95,bbox:{x0:0,x1:600,y0:n*40,y1:n*40+30},words:text.split(' ').map(word)}))}]}]}})})};
window.aeRequestPublication=(kind,fn)=>fn();
"""

def ticket(day, pick):
    return [x for x in ['Mi apuesta', 'Fútbol', 'Barcelona vs Real Madrid', day, 'Ganador del partido', pick, 'Importe 10,00', 'Ganancias potenciales 23,50'] if x]

def read(page, lines):
    page.evaluate('lines=>{window.__ticket=lines}', lines)
    page.set_input_files('#cpCaptureFile', files=[{'name': 'boleto.png', 'mimeType': 'image/png', 'buffer': PNG}])
    page.wait_for_function("document.querySelector('.cp-capture').dataset.state==='matched'", timeout=20000)
    page.wait_for_timeout(2300)

for dark in (True, False):
    with fp.full_page(fake_js=FAKE, dark=dark) as page:
        page.evaluate('window.aeOpenPickComposer()'); page.wait_for_timeout(700)
        submit, hint, day = page.locator('#cpForm button[type=submit]'), page.locator('#cpPublishHint'), page.locator('#cpForm [name=event_date]')
        read(page, ticket(es(SOON), 'Barcelona 1.32'))
        assert submit.is_disabled() and '+100 o más' in hint.inner_text() and '-312' in hint.inner_text(), hint.inner_text()
        read(page, ticket(es(PAST), 'Barcelona 2.35'))
        assert submit.is_disabled() and 'ya pasó' in hint.inner_text(), hint.inner_text()
        read(page, ticket(es(SOON), 'Barcelona 2.35'))
        assert day.input_value() == SOON.isoformat() and submit.inner_text() == 'Publicar Pick' and not submit.is_disabled(), (day.input_value(), hint.inner_text())
        read(page, ticket('', 'Barcelona 2.35'))
        assert submit.inner_text() == 'Elegir la fecha' and not submit.is_disabled()
        submit.click(); page.wait_for_timeout(400)
        assert page.evaluate('document.activeElement.name') == 'event_date', 'Lleva a elegir la fecha'
        assert not page.evaluate("window.__fake.calls.some(c=>c.table==='ae_community_picks'&&c.op==='insert')"), 'Sin fecha no se publica'
        day.fill(SOON.isoformat()); page.wait_for_timeout(200)
        assert submit.inner_text() == 'Publicar Pick'
        submit.click(); page.wait_for_timeout(1500)
        sent = page.evaluate("window.__fake.calls.filter(c=>c.table==='ae_community_picks'&&c.op==='insert').map(c=>c.payload)")
        assert len(sent) == 1 and sent[0]['event_date'] == SOON.isoformat() and sent[0]['legs'][0]['odds'] == 135, sent
        assert not page.evaluate("document.getElementById('cpComposePanel').open")
        assert not page.errors, page.errors
print('PASS: el botón de publicar un Pick dice qué falta, la fecha día/mes vale y sin fecha lleva a elegirla (claro y oscuro).')
