"""Un Take abierto con el boleto de CAM Sports (23 dic 2026). assets/ae-take-replies.js,
cam-take-conversacion.css y, si está sellado, decorate() de cam-takes-vitrina.js.

Página completa en Chromium con tests/full-page.py y el Supabase falso (sin red), a 320, 390 y
1366 px, de día y de noche:

  · arriba, el deporte y la competición con su nombre («Liga MX», no «ligamx»); en la banda, quién y cuándo;
  · en el papel, los dos botones y la barra de votos; votar la mueve y repetir retira el voto;
  · el propio no se vota: enseña cómo va; sin votos, la barra vacía;
  · sellado: marcador en el boleto, cómo quedó la votación y la frase de quien votó, sin botones;
  · el escudo lleva la inicial de cada autor aunque la ventana se reutilice;
  · conversación con el lado de cada uno, respuestas que se pliegan y responder a alguien;
  · plano, solo Playfair Display e Inter, nada por debajo de 13 px, botones de 44 px, nada cortado;
  · «Publicar mi Take»: los mismos colores y letras.

Uso: python3 -B tests/take-conversacion.py [--shots DIR]
"""
import importlib.util, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)

FAKE = r"""
try { sessionStorage.setItem('cam_sports_home_welcome_seen_session_v1', '1'); } catch (e) {}
try { localStorage.setItem('cam_intro_seen_v1', JSON.stringify({bienvenida: '2026-12-18', nfl: '2026-12-18', futbol: '2026-12-18', picks: '2026-12-18'})); } catch (e) {}
(() => {
  const F = window.__fake; F.rpc = F.rpc || {}; F.tables = F.tables || {};
  const ME = '7d000000-0000-4000-8000-0000000000ff', at = h => new Date(Date.now() - h * 36e5).toISOString();
  const T = (n, author, sport, competition, title, body, up, down, mine) => ({ id: '7c000000-0000-4000-8000-' + String(n).padStart(12, '0'), author_id: author === 'yo' ? ME : '7d000000-0000-4000-8000-' + String(n).padStart(12, '0'),
    author, sport, competition, title, body, created_at: at(20 + n), upvotes: up, downvotes: down, my_vote: mine || 0 });
  const S = window.__takes = {
    cruz: T(1, 'tribuna_azteca', 'ligamx', 'ligamx', 'Cruz Azul logrará el tricampeonato en la Liga MX', 'Cruz Azul será capaz de ganar tres torneos consecutivos.', 2, 1),
    largo: T(2, 'the_kingdom_of_kansas_city_chiefs_87', 'nfl', 'nfl', 'Dallas ganará su división en la temporada 2027 y caerá en su debut de playoffs', 'NFL · NFC Este · Dallas Cowboys\n\nLa parte que más me cuesta comprar de Dallas es cómo se reparte la responsabilidad cuando el partido obliga a improvisar.\n\nHay un antecedente: Green Bay lo eliminó 48-32 en casa.', 0, 0),
    propio: T(3, 'yo', 'general', 'Fórmula 1', 'Colapinto subirá al podio en 2027', '', 3, 1),
    acierto: T(4, 'madridista_en_serie', 'champions', 'champions', 'Real Madrid ganará en casa del Arsenal el 9 de diciembre', 'Mi sorpresa del miércoles.', 3, 10, -1),
    fallo: T(5, 'sf_49ers', 'nfl', 'nfl', 'George Kittle recibirá un pase de touchdown', 'Kittle vuelve a estar sano.', 9, 2, 1)
  };
  F.tables.cam_football_teams = [
    { id: '359', name: 'Arsenal', short_name: 'Arsenal', abbreviation: 'ARS', logo: '' },
    { id: '86', name: 'Real Madrid', short_name: 'Real Madrid', abbreviation: 'RMA', logo: '' }];
  F.rpc.ae_public_take_feed = () => ({ data: Object.values(S), error: null });
  F.rpc.ae_public_take_verdicts = () => ({ data: [
    { take_id: S.acierto.id, outcome: 'hit', score: 'Arsenal 2–4 Real Madrid', decided_at: at(1), yes_votes: 0, no_votes: 0, my_verdict: null },
    { take_id: S.fallo.id, outcome: 'miss', score: '', decided_at: at(1), yes_votes: 0, no_votes: 0, my_verdict: null }], error: null });
  const U = n => '7e000000-0000-4000-8000-' + String(n).padStart(12, '0');
  F.rpc.ae_take_comment_thread = a => ({ data: a.p_take_id !== S.cruz.id ? [] : [
    { id: 'e1', parent_id: null, author_id: U(1), author: 'rayado_de_corazon', body: 'Tres seguidos en la Liga MX no los gana cualquiera.', created_at: at(12) },
    { id: 'e2', parent_id: 'e1', author_id: U(2), author: 'la_maquina_87', body: 'Por eso mismo: este equipo ya sabe jugarlas.', created_at: at(10) },
    { id: 'e3', parent_id: null, author_id: U(3), author: 'americanista', body: 'Ni de broma.', created_at: '2025-05-03T12:00:00Z' }], error: null });
  F.rpc.ae_take_comment_sides = a => ({ data: a.p_take_id !== S.cruz.id ? [] : [{ user_id: U(1), value: -1 }, { user_id: U(2), value: 1 }], error: null });
  F.rpc.ae_take_reply_vote_totals = a => ({ data: a.p_take_id !== S.cruz.id ? [] : [{ reply_id: 'e1', upvotes: 3, downvotes: 1, my_vote: 1, reply_count: 1 }], error: null });
  F.rpc.ae_public_take_reply_counts = () => ({ data: [], error: null });
  F.rpc.ae_vote_free_take = () => ({ data: null, error: null });
  F.rpc.ae_post_take_reply = () => ({ data: null, error: null });
  F.user = { id: ME, email: 'yo@example.com', user_metadata: { username: 'yo' } };
})();
"""

STATE = r"""() => { const d = document.getElementById('aeTakeDiscussion'), q = s => d.querySelector(s), box = n => n.getBoundingClientRect();
  const seen = n => n && n.getClientRects().length && getComputedStyle(n).visibility !== 'hidden', text = s => seen(q(s)) ? q(s).textContent.trim() : null;
  const nodes = [...d.querySelectorAll('*')].filter(seen), words = nodes.filter(n => !n.closest('.cam-tv-sr') && [...n.childNodes].some(c => c.nodeType === 3 && c.data.trim()));
  return { sport: text('#aeDiscussionSport'), league: text('#aeDiscussionContext'), author: text('#aeDiscussionAuthor'), date: text('#aeDiscussionDate'), title: text('#aeDiscussionSubject'), body: text('#aeDiscussionBody'),
    face: q('#aeDiscussionAvatar').textContent.trim(), ask: text('#camTvVerdictTitle'), choices: [...d.querySelectorAll('#aeDiscussionVotes button')].filter(seen).map(b => b.textContent + ':' + b.getAttribute('aria-pressed')),
    meter: [...d.querySelectorAll('.cam-tv-legend > span')].filter(seen).map(n => n.innerText.replace(/\s+/g, ' ').trim()), track: [...d.querySelectorAll('.cam-tv-track > i')].filter(seen).map(n => n.className),
    seal: [...d.querySelectorAll('.cam-tv-seal-state, .cam-tv-seal-kicker, .cam-tkv-score, .cam-tkv-team')].filter(seen).map(n => n.textContent), you: text('.cam-tv-seal-you'), focus: document.activeElement?.id,
    count: text('#aeDiscussionCount'), empty: text('.ae-discussion-empty'), who: [...d.querySelectorAll('.ae-discussion-meta')].filter(seen).map(n => [...n.children].map(c => c.textContent).join(' | ')), toggle: text('.cam-discussion-thread-toggle'),
    target: text('#aeDiscussionTargetName'), cancel: !!seen(q('#aeDiscussionCancel')),
    small: words.filter(n => parseFloat(getComputedStyle(n).fontSize) < 13 && !n.closest('svg')).map(n => n.className + ' ' + n.textContent.slice(0, 20)),
    fonts: [...new Set(words.filter(n => !n.closest('svg')).map(n => getComputedStyle(n).fontFamily.split(',')[0].replace(/"/g, '')))].sort(),
    shadow: nodes.filter(n => getComputedStyle(n).boxShadow !== 'none' || (/gradient/.test(getComputedStyle(n).backgroundImage) && !n.matches('.cam-tv-cut'))).map(n => n.className || n.id),
    low: nodes.filter(n => n.matches('button, textarea') && box(n).height < 43.5 && !n.matches('.ae-discussion-author-link')).map(n => (n.id || n.className) + ' ' + box(n).height),
    out: nodes.filter(n => !n.closest('svg, .cam-tv-sr') && (box(n).right > box(d).right + 1 || box(n).left < box(d).left - 1)).map(n => n.className || n.id),
    cut: words.filter(n => n.scrollWidth > n.clientWidth + 1 && getComputedStyle(n).overflow !== 'visible' && !n.matches('#aeDiscussionAuthor, #aeDiscussionTargetName, .cam-tv-sr, .ae-discussion-context')).map(n => n.className || n.id) }; }"""

failures = []
def check(ok, label):
    if not ok:
        failures.append(label); print('  FALLA:', label)

def show(page, name, options='{}'):
    page.evaluate("document.getElementById('aeTakeDiscussion')?.open && document.getElementById('aeTakeDiscussion').close()")
    page.evaluate(f"window.aeTakeReplies.open(window.__takes.{name}, {options})")
    page.wait_for_selector('#aeTakeDiscussion[open]'); page.wait_for_timeout(700)
    return page.evaluate(STATE)

def common(s, t):
    check(not s['small'], f'{t}: letra menor de 13 px {s["small"][:4]}')
    check(set(s['fonts']) <= {'Inter', 'Playfair Display'}, f'{t}: otras letras {s["fonts"]}')
    check(not s['shadow'], f'{t}: sombras o degradados {s["shadow"][:4]}')
    check(not s['low'], f'{t}: botones de menos de 44 px {s["low"][:4]}')
    check(not s['out'] and not s['cut'], f'{t}: algo cortado o fuera {s["out"][:4]} {s["cut"][:4]}')

def run(width, dark):
    tag = f'{width}-{"noche" if dark else "dia"}'; print(tag)
    with fp.full_page(fake_js=FAKE, dark=dark, width=width, height=844 if width < 761 else 900) as page:
        page.wait_for_timeout(500)
        shot = lambda name: SHOTS and page.screenshot(path=str(SHOTS / f'{name}-{tag}.png'))
        s = show(page, 'cruz'); t = tag + ' abierto'; common(s, t); shot('abierto')
        check([s['sport'], s['league'], s['author'], s['face']] == ['Fútbol', 'Liga MX', '@tribuna_azteca', 'T'] and s['date'], f'{t}: cabecera {s["sport"]} {s["league"]} {s["author"]} {s["face"]}')
        check(s['focus'] == 'aeTakeDiscussionTitle', f'{t}: el foco va a {s["focus"]}')
        check(s['ask'] == '¿Lo firmas o es una burrada?' and s['choices'] == ['Burrada:false', 'Lo firmo:false'] and s['meter'] == ['33 % 1 burrada', '67 % 2 firmas'], f'{t}: papel {s["ask"]} {s["choices"]} {s["meter"]}')
        check(s['count'] == '3 comentarios' and s['who'] == ['@rayado_de_corazon | votó «Burrada» | ' + s['who'][0].split(' | ')[-1], '@la_maquina_87 | lo firmó | ' + s['who'][1].split(' | ')[-1], '@americanista | 3 may 2025'], f'{t}: comentarios {s["who"]}')
        check(s['toggle'] == 'Ocultar 1 respuesta' and not s['cancel'], f'{t}: respuestas {s["toggle"]} {s["cancel"]}')
        page.evaluate("document.querySelector('.cam-tv-scroll').scrollTop = 9999"); page.wait_for_timeout(150); shot('abajo')
        page.evaluate("document.querySelector('.cam-discussion-thread-toggle').click()"); s = page.evaluate(STATE)
        check(s['toggle'] == 'Ver 1 respuesta' and len(s['who']) == 2, f'{t}: plegar {s["toggle"]} {len(s["who"])}')
        # votar, y repetir para quitarlo
        page.click('#aeDiscussionUp'); page.wait_for_timeout(300); s = page.evaluate(STATE)
        check(s['choices'] == ['Burrada:false', 'Lo firmo:true'] and any('75' in m and '3 firmas' in m for m in s['meter']), f'{t}: votar {s["choices"]} {s["meter"]}')
        page.click('#aeDiscussionUp'); page.wait_for_timeout(300); s = page.evaluate(STATE)
        check(s['choices'] == ['Burrada:false', 'Lo firmo:false'] and any('2 firmas' in m for m in s['meter']), f'{t}: quitar el voto {s["choices"]} {s["meter"]}')
        # responder a alguien y escribir
        page.evaluate("document.querySelector('.ae-discussion-reply').click()"); page.wait_for_timeout(400)
        page.fill('#aeDiscussionText', 'Una respuesta bastante larga para que el cuadro tenga que crecer y se siga leyendo entera, sin taparse con el botón de enviar.')
        s = page.evaluate(STATE); common(s, t + ' respondiendo'); shot('respondiendo')
        check(s['target'] == 'Respondiendo a @rayado_de_corazon' and s['cancel'], f'{t}: responder {s["target"]}')
        page.click('#aeDiscussionSubmit'); page.wait_for_timeout(500); s = page.evaluate(STATE)
        sent = page.evaluate("window.__fake.calls.filter(c => c.rpc === 'ae_post_take_reply').map(c => c.args.p_parent_id)")
        check(sent == ['e1'] and not s['cancel'] and page.input_value('#aeDiscussionText') == '', f'{t}: publicar {sent}')

        s = show(page, 'largo'); t = tag + ' largo'; common(s, t); shot('largo')
        check([s['sport'], s['league'], s['meter'], s['track']] == ['NFL', 'NFC Este · Dallas Cowboys', ['Sé el primero en votar'], []] and s['body'].startswith('La parte'), f'{t}: {s["sport"]} {s["league"]} {s["meter"]}')
        check(s['count'] == 'Conversación' and s['empty'].startswith('Todavía nadie'), f'{t}: vacío {s["empty"]}')

        s = show(page, 'propio'); t = tag + ' propio'; common(s, t); shot('propio')
        check([s['sport'], s['league'], s['face'], s['ask'], s['choices'], s['body']] == ['Fórmula 1', None, 'Y', 'Así va tu Take', [], None] and len(s['meter']) == 2, f'{t}: {s["sport"]} {s["league"]} {s["face"]} {s["ask"]} {s["choices"]}')

        s = show(page, 'acierto'); t = tag + ' se cumplió'; common(s, t); shot('se-cumplio')
        check(s['seal'][0] == '✓ Se cumplió' and s['seal'][1].startswith('Champions · ') and s['seal'][1].endswith(' 9 dic · Final') and s['seal'][2:] == ['Arsenal', '2–4', 'Real Madrid'], f'{t}: marcador {s["seal"]}')
        check(s['ask'] == 'Laurel · solo 3 de 13 lo firmaron' and s['you'] == 'Dijiste «Burrada»… y pasó. Te toca ser el burro.' and not s['choices'] and len(s['meter']) == 2 and s['face'] == 'M', f'{t}: papel {s["ask"]} {s["you"]} {s["choices"]} {s["face"]}')
        s = show(page, 'fallo'); t = tag + ' no se cumplió'; common(s, t); shot('no-se-cumplio')
        check(s['seal'] == ['✕ No se cumplió', 'NFL · Final'] and s['ask'] == 'Columna caída · 9 de 11 lo firmaron' and s['you'] == 'La firmaste tú, y era una burrada.', f'{t}: {s["seal"]} {s["ask"]} {s["you"]}')
        # la ventana se reutiliza: de un Take sellado a uno abierto no queda nada del anterior
        s = show(page, 'cruz'); check(not s['seal'] and not s['you'] and len(s['choices']) == 2 and s['ask'].startswith('¿Lo firmas'), f'{tag}: quedan restos del sellado {s["seal"]} {s["you"]} {s["ask"]}')
        page.click('#aeDiscussionClose'); check(not page.locator('#aeTakeDiscussion').is_visible(), f'{tag}: no se cierra')

        # «Publicar mi Take», con los mismos colores
        page.evaluate("window.aeOpenTakeComposer()"); page.wait_for_timeout(600)
        for paso in ('frase', 'remate'):
          if paso == 'remate':
            page.fill('#aeTakeTitle', 'El Betis acabará cuarto en LaLiga'); page.click('.cam-tc-next')
            page.evaluate("document.querySelector('#aeTakeComposerDialog input[value=football]').click()"); page.wait_for_timeout(200)
          form = page.evaluate(r"""() => { const d = document.getElementById('aeTakeComposerDialog'), on = [...d.querySelectorAll('*')].filter(n => n.getClientRects().length && !n.closest('svg')), css = n => getComputedStyle(n);
          const words = on.filter(n => n.matches('input:not([type=radio]), textarea') || [...n.childNodes].some(c => c.nodeType === 3 && c.data.trim()));
          return { bg: css(d).backgroundColor, paper: [css(d.querySelector('.cam-tc-title .cam-tc-box')).backgroundColor, css(d.querySelector('.cam-tc-body .cam-tc-box')).backgroundColor], cta: css(d.querySelector('.ae-take-composer-submit')).backgroundColor,
            fonts: [...new Set(words.map(n => css(n).fontFamily.split(',')[0].replace(/"/g, '')))].sort(), small: words.filter(n => parseFloat(css(n).fontSize) < 13 && !n.matches('i')).map(n => n.className + ' ' + n.textContent.slice(0, 20)),
            low: on.filter(n => n.matches('button, input:not([type=radio])') && n.getBoundingClientRect().height < 43.5 && !n.matches('.ae-draft-discard')).map(n => n.className + ' ' + n.getBoundingClientRect().height), wide: d.scrollWidth - d.clientWidth }; }""")
          shot('publicar-' + paso)
          want = {'bg': 'rgb(6, 20, 38)', 'paper': ['rgb(243, 235, 221)'] * 2, 'cta': 'rgb(250, 188, 85)'} if dark else {'bg': 'rgb(243, 235, 221)', 'paper': ['rgb(255, 251, 244)'] * 2, 'cta': 'rgb(15, 53, 102)'}
          check(all(form[k] == v for k, v in want.items()), f'{tag} publicar {paso}: colores {form["bg"]} {form["paper"]} {form["cta"]}')
          check(set(form['fonts']) <= {'Inter', 'Playfair Display'} and not form['small'] and not form['low'] and form['wide'] <= 0, f'{tag} publicar {paso}: {form["fonts"]} {form["small"][:3]} {form["low"][:3]} {form["wide"]}')
        check(not page.errors, f'{tag}: errores {page.errors[:3]}')

for w in (390, 320, 1366):
    for night in (True, False): run(w, night)
print('\n' + (f'{len(failures)} FALLOS' if failures else 'OK: el Take abierto y «Publicar mi Take» van con el boleto de CAM Sports'))
sys.exit(1 if failures else 0)
