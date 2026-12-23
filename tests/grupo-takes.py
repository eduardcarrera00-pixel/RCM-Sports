"""Takes de grupo (23 dic 2026): los publican, votan y comentan solo los miembros.

Página completa en Chromium con el Supabase falso de tests/parties.py (mismas reglas que
tests/party-takes.sql, que prueba los permisos de verdad). A 320, 390 y 1366 px, de día y
de noche:

  · desde la sección Takes: «Takes de tu grupo» → lista de grupos → la pestaña Takes;
  · un grupo de Quiniela tiene Clasificación · Takes · Actividad; uno de Takes, solo sus Takes;
  · escribir: un Take corto avisa, un error no pierde lo escrito, y al publicar sale arriba;
  · votar, cambiar y retirar el voto; el propio no se vota;
  · la conversación: comentar, ver de qué lado va cada uno, borrar lo propio; el borrador
    se guarda al salir y volver; Volver deja la lista donde estaba;
  · un aviso nuevo pone al día la conversación abierta, y leerla marca su aviso;
  · Perfil › Grupo: un grupo de Takes enseña los dos últimos;
  · quien no es miembro (tampoco un administrador que modera) no los ve;
  · crear un grupo de Takes no pide deporte y ofrece invitar;
  · nada cortado, nada por debajo de 13 px, botones de 44 px, sin errores.

Uso: python3 -B tests/grupo-takes.py [--shots DIR] [--only 390-noche]
"""
import pathlib, re, sys

SOURCE = (pathlib.Path(__file__).resolve().parent / 'parties.py').read_text(encoding='utf8')
exec(compile(SOURCE.split('\ndef scenario_create_and_ranking')[0], 'parties.py', 'exec'))
GROUP = 'f5000000-0000-4000-8000-000000000005'
TAKES = 'f2000000-0000-4000-8000-000000000002'
BUFFALO = 'aa000000-0000-4000-8000-000000000001'
FIT = r"""() => {
  const root = document.querySelector('#camParty[open]'), vis = n => n.getClientRects().length, name = n => (n.getAttribute('aria-label') || n.textContent).trim().slice(0, 40);
  if (!root) return ['sin ventana'];
  const own = [...root.querySelectorAll('[class*="cam-gt-"]')].filter(vis), out = [];
  for (const n of own) {
    if ([...n.childNodes].some(c => c.nodeType === 3 && c.data.trim()) && parseFloat(getComputedStyle(n).fontSize) < 13) out.push('letra < 13: ' + name(n));
    if (!n.matches('button,textarea')) continue;
    const r = n.getBoundingClientRect(), after = getComputedStyle(n, '::after'), extra = after.position === 'absolute' ? -(parseFloat(after.top) || 0) * 2 : 0;
    if (r.height + extra < 43.5) out.push('botón ' + Math.round(r.height + extra) + ' px: ' + name(n));
  }
  const s = root.querySelector('.cam-party-scroll');
  if (s && s.scrollWidth > s.clientWidth + 1) out.push('se sale ' + s.scrollWidth + ' > ' + s.clientWidth);
  return out;
}"""


def clean(page, where):
    check_clean(page, where)
    bad = page.evaluate(FIT)
    assert not bad, (where, bad)


def texts(page, sel):
    return page.eval_on_selector_all(sel, r"ns => ns.map(n => n.innerText.replace(/\s+/g, ' ').trim())")


def scenario_section_and_talk(dark, width, tag):
    page = open_page("window.__fake.start='ana';", dark, width)
    try:
        page.evaluate("filterByCategory('Takes')")
        page.wait_for_selector('#camTakesGrupo', state='visible', timeout=8000)
        page.wait_for_timeout(400)
        page.evaluate("document.getElementById('camTakesGrupo').scrollIntoView({block:'center'})")
        page.wait_for_timeout(200)
        shot(page, f'{tag}-1-acceso')
        page.click('#camTakesGrupo')
        page.wait_for_selector('#camParty .cam-party-card')
        assert page.inner_text('#camPartyTitle') == 'Takes de tu grupo'
        assert len(texts(page, '#camParty .cam-party-card')) == 3 and len(calls(page, 'cam_party_mine')) == 1
        clean(page, tag + ' lista'); shot(page, f'{tag}-2-grupos')
        page.click('#camParty .cam-party-card >> text=Takes de la oficina')
        page.wait_for_selector('#camPartyTakes .cam-gt-ticket')
        assert page.locator('#camParty .cam-party-tab').count() == 0, 'un grupo de Takes no lleva pestañas'
        got = texts(page, '#camPartyTakes .cam-gt-ticket')
        assert len(got) == 2 and '@beto_crack hace 3 h Buffalo ganará el Super Bowl' in got[0] and '3 comentarios' in got[0], got
        assert '@ana El año pasado perdieron' in got[0] and '✓' not in got[0], got
        assert 'Messi es mejor que Maradona' in got[1] and '1 burrada 0 firmas' in got[1] and 'Nadie ha comentado' in got[1], got
        assert page.locator('.cam-gt-ticket >> nth=1 >> .cam-gt-choice').count() == 0, 'el propio no se vota'
        clean(page, tag + ' Takes'); shot(page, f'{tag}-3-takes')

        # Votar: cambiar de lado y retirarlo, sin volver a pedir la lista.
        lists = len(calls(page, 'cam_party_takes'))
        first = '#camPartyTakes .cam-gt-ticket >> nth=0 >> '
        assert page.locator(first + '[data-vote="-1"]').get_attribute('aria-pressed') == 'true'
        page.click(first + '[data-vote="1"]')
        page.wait_for_selector(first + '[data-vote="1"][aria-pressed=true]')
        assert texts(page, '#camPartyTakes .cam-gt-ticket:first-child .cam-gt-choice') == ['Burrada 0', 'Lo firmo 1']
        page.click(first + '[data-vote="1"]')
        page.wait_for_selector(first + '[data-vote="1"][aria-pressed=false]')
        page.click(first + '[data-vote="-1"]')
        page.wait_for_selector(first + '[data-vote="-1"][aria-pressed=true]')
        assert len(calls(page, 'cam_party_takes')) == lists, 'votar no repide la lista'

        # Escribir: corto avisa; un error conserva lo escrito; publicado sale arriba.
        page.click('#camGrupoTakeWrite')
        assert page.evaluate("document.activeElement.id") == 'camGrupoTakeTitle'
        page.fill('#camGrupoTakeTitle', 'abc')
        page.click('#camPartyTakes button[type=submit]')
        assert 'entre 5 y 160' in page.inner_text('.cam-gt-form .cam-gt-note')
        page.fill('#camGrupoTakeTitle', 'El Barça ganará LaLiga con diez puntos de ventaja')
        page.press('#camGrupoTakeTitle', 'Enter')
        assert page.evaluate("document.activeElement.id") == 'camGrupoTakeBody'
        page.fill('#camGrupoTakeBody', 'El Madrid no llega a marzo con once sanos.')
        clean(page, tag + ' escribir'); shot(page, f'{tag}-4-escribir')
        page.evaluate("window.__fake.gtFail = 'Llevas 20 Takes de grupo en 24 horas. Vuelve mañana.'")
        page.click('#camPartyTakes button[type=submit]')
        page.wait_for_function("document.querySelector('.cam-gt-form .cam-gt-note')?.textContent.includes('Vuelve mañana')")
        assert page.input_value('#camGrupoTakeTitle').startswith('El Barça'), 'un error no pierde el Take'
        page.evaluate("window.__fake.gtFail = ''")
        page.click('#camPartyTakes button[type=submit]')
        page.wait_for_function("document.querySelectorAll('#camPartyTakes .cam-gt-ticket').length === 3")
        got = texts(page, '#camPartyTakes .cam-gt-ticket')
        assert '@ana ahora El Barça ganará LaLiga' in got[0] and page.locator('#camGrupoTakeWrite').is_visible(), got

        # La conversación.
        page.click('#camPartyTakes .cam-gt-title-btn >> text=Buffalo ganará')
        page.wait_for_selector('.cam-gt-reply')
        assert page.inner_text('#camPartyTitle') == 'Takes de la oficina'
        replies = texts(page, '.cam-gt-reply')
        assert len(replies) == 3 and '@ana votó «Burrada» hace 2 h Ni de broma' in replies[0] and '@beto_crack Autor' in replies[1], replies
        assert 'Borrar' in replies[0] and 'Borrar' not in replies[1], replies
        assert page.locator('#camGrupoTakeMenu').count() == 0, 'quien no lo escribió ni administra no lo borra'
        assert page.locator('.cam-gt-reply-send').is_disabled()
        clean(page, tag + ' conversación'); shot(page, f'{tag}-5-conversacion')
        # El borrador sobrevive a salir y volver.
        page.fill('#camGrupoTakeReply', 'Apunto la fecha: 14 de febrero.')
        page.click('#camParty button[aria-label=Volver]')
        page.wait_for_selector('#camPartyTakes .cam-gt-ticket')
        page.click('#camPartyTakes [data-take="%s"] .cam-gt-talk' % BUFFALO)
        page.wait_for_selector('.cam-gt-reply')
        assert page.input_value('#camGrupoTakeReply') == 'Apunto la fecha: 14 de febrero.'
        assert page.evaluate("document.activeElement.id") == 'camGrupoTakeReply', 'Comentar deja el cursor en el cuadro'
        page.click('.cam-gt-reply-send')
        page.wait_for_function("document.querySelectorAll('.cam-gt-reply').length === 4")
        assert page.input_value('#camGrupoTakeReply') == '' and '4 comentarios' in page.inner_text('.cam-gt-thread-title')
        room = page.evaluate("(() => { const l = [...document.querySelectorAll('.cam-gt-reply')].pop().getBoundingClientRect(), f = document.querySelector('.cam-party-foot').getBoundingClientRect(); return [l.bottom, f.top]; })()")
        assert room[0] <= room[1] + 1, ('el comentario nuevo queda a la vista', room)
        clean(page, tag + ' comentado'); shot(page, f'{tag}-6-comentado')
        # Cambiar mi voto cambia mi lado en mis comentarios.
        page.click('#camGrupoTakeRoom [data-vote="1"]')
        page.wait_for_function("document.querySelector('.cam-gt-reply .cam-gt-side').textContent === 'lo firmó'")
        # Borrar el mío pide confirmación.
        page.click('.cam-gt-reply >> nth=3 >> text=Borrar')
        page.click('#camParty .cam-party-sheet .is-danger >> text="Borrar"')
        page.wait_for_function("document.querySelectorAll('.cam-gt-reply').length === 3")
        # Un aviso nuevo del grupo pone al día la conversación abierta, sin perder lo que escribo.
        page.fill('#camGrupoTakeReply', 'Yo iba a decir')
        page.evaluate("""() => { const F = window.__fake, t = F.gt[0]; t.replies.push({id: 'bb000000-0000-4000-8000-000000000999', user: 'beto', body: 'Llegó en directo.', created_at: new Date().toISOString()});
          document.dispatchEvent(new CustomEvent('cam:grupo-avisos', {detail: {takes: [t.id]}})); }""")
        page.wait_for_function("document.querySelectorAll('.cam-gt-reply').length === 4")
        assert page.input_value('#camGrupoTakeReply') == 'Yo iba a decir'
        # Volver: el Take que publiqué se puede borrar.
        page.click('#camParty button[aria-label=Volver]')
        page.click('#camPartyTakes .cam-gt-title-btn >> text=El Barça ganará')
        page.wait_for_selector('#camGrupoTakeMenu')
        page.wait_for_function("document.querySelector('.cam-gt-thread')?.textContent.includes('te avisamos')")
        page.click('#camGrupoTakeMenu'); page.click('#camParty .cam-party-sheet >> text=Borrar Take')
        page.click('#camParty .cam-party-sheet .is-danger >> text="Borrar"')
        page.wait_for_function("document.querySelectorAll('#camPartyTakes .cam-gt-ticket').length === 2")
        assert not page.errors, page.errors
    finally:
        close(page)


def scenario_quiniela_group(dark, width, tag):
    page = open_page("window.__fake.start='beto';", dark, width)
    try:
        # Un grupo de Quiniela: tres pestañas; en la clasificación nada cambia.
        page.evaluate(f"window.camParties.openParty('{GROUP}')")
        page.wait_for_selector('#camPartyBoard .cam-party-row')
        assert texts(page, '#camParty .cam-party-tab') == ['Clasificación', 'Takes', 'Actividad']
        assert len(calls(page, 'cam_party_takes')) == 0, 'no se piden hasta abrir la pestaña'
        page.press('#camPartyTabRanking', 'ArrowRight')
        page.wait_for_selector('#camPartyTakes .cam-gt-ticket')
        assert page.locator('#camPartyTabTakes').get_attribute('aria-selected') == 'true' and not visible(page, '#camPartyBoard')
        clean(page, tag + ' quiniela con Takes'); page.evaluate('document.activeElement.blur()'); shot(page, f'{tag}-7-quiniela')
        page.click('#camPartyTabActivity'); page.wait_for_selector('#camPartyFeed .cam-party-item')
        # Beto no administra: salir le dice que lo escrito se queda.
        page.click('#camPartyMenu'); page.click('#camParty .cam-party-sheet >> text=Salir del grupo')
        assert 'se quedan en el grupo' in page.inner_text('#camParty .cam-party-sheet')
        page.click('#camParty .cam-party-sheet >> text=Cancelar')
        # Perfil › Grupo: el de Takes enseña los dos últimos y «Escribir un Take» abre su cuadro.
        page.evaluate("document.getElementById('camParty').close(); openAeProfile('party')")
        page.wait_for_selector(f'[data-group="{TAKES}"] .cam-gr-line.is-take', timeout=8000); page.wait_for_timeout(400)
        got = page.inner_text(f'[data-group="{TAKES}"]')
        assert '2 Takes que solo ven ustedes.' in got and 'Buffalo ganará el Super Bowl' in got and '@beto_crack · 3 comentarios' in got and 'pts' not in got, got
        assert '1 Take del grupo ›' in page.inner_text(f'[data-group="{GROUP}"]')
        page.evaluate(f"document.querySelector('[data-group=\"{TAKES}\"]').scrollIntoView({{block:'start'}})"); page.wait_for_timeout(250)
        check_clean(page, tag + ' perfil'); shot(page, f'{tag}-8-perfil')
        page.click(f'[data-group="{TAKES}"] >> text=Escribir un Take')
        page.wait_for_selector('#camGrupoTakeTitle')
        assert page.evaluate("document.activeElement.id") == 'camGrupoTakeTitle'
        page.evaluate("document.getElementById('camParty').close()")
        page.click(f'[data-group="{GROUP}"] >> text=1 Take del grupo')
        page.wait_for_selector('#camPartyTakes .cam-gt-ticket')
        assert not page.errors, page.errors
    finally:
        close(page)


def scenario_new_group(dark, width, tag):
    page = open_page("window.__fake.start='carla';", dark, width)
    try:
        # Sin grupos: el acceso lleva a crear uno de Takes, sin pedir deporte.
        page.evaluate("filterByCategory('Takes')")
        page.wait_for_selector('#camTakesGrupo', state='visible', timeout=8000)
        page.click('#camTakesGrupo')
        page.wait_for_selector('#camPartyName')
        assert page.locator('#camParty [data-value="takes"]').get_attribute('aria-pressed') == 'true' and not visible(page, '#camParty [data-value="nfl"]')
        assert 'Nadie más los ve' in page.inner_text('#camParty')
        clean(page, tag + ' crear'); shot(page, f'{tag}-9-crear')
        page.fill('#camPartyName', 'Los del jueves'); page.click('#camParty button[type=submit]')
        page.wait_for_selector('#camParty .cam-party-code', state='visible')
        assert calls(page, 'cam_party_create')[-1]['args'] == {'p_name': 'Los del jueves', 'p_kind': 'takes', 'p_sport': 'all'}
        page.click('#camParty .cam-party-sheet button[aria-label=Cerrar]')
        assert 'Aquí se discute entre ustedes' in page.inner_text('#camPartyTakes') and visible(page, '#camPartyTakes >> text=Invitar a los tuyos')
        clean(page, tag + ' vacío'); shot(page, f'{tag}-10-vacio')
        # No es miembro de este otro grupo: ni la lista ni la conversación.
        page.evaluate(f"document.getElementById('camParty').close(); window.camGrupoTakes.openTake('{BUFFALO}')")
        page.wait_for_function("document.getElementById('camPartyTitle')?.textContent === 'Take no disponible'")
        assert 'Buffalo' not in page.inner_text('#camParty') and 'ya no está disponible' in page.inner_text('#camParty')
        assert not page.errors, page.errors
    finally:
        close(page)


def scenario_admin_and_alerts(dark, width, tag):
    # Un administrador que no es miembro modera el grupo, pero no lee sus Takes.
    page = open_page("window.__fake.start='ana'; window.__fake.admin=true;", dark, width)
    try:
        page.evaluate("window.__fake.parties[1].members = window.__fake.parties[1].members.filter(m => m.user_id !== window.__fake.U.ana)")
        page.evaluate(f"window.camParties.openParty('{TAKES}', 'admin')")
        page.wait_for_function("document.getElementById('camPartyTitle')?.textContent === 'Takes de la oficina'")
        assert 'solo los leen sus miembros' in page.inner_text('#camParty') and 'Buffalo' not in page.inner_text('#camParty')
        assert len(calls(page, 'cam_party_takes')) == 0
        assert not page.errors, page.errors
    finally:
        close(page)
    # Los avisos: un Take nuevo y una respuesta; tocar uno abre la conversación.
    alerts = r"""window.__fake.start='beto'; (() => { const F = window.__fake, now = Date.now(); F.applyUpdates = true; F.tables = {ae_notifications: [
      {id: 'n1', recipient_id: 'a0000000-0000-4000-8000-000000000002', event_key: 'group_reply', target_kind: 'group_take', target_id: '%s', source_id: 'bb000000-0000-4000-8000-000000000102', actor_name: 'ana', context_title: 'Buffalo ganará el Super Bowl', vote_value: null, created_at: new Date(now - 7e5).toISOString(), read_at: null},
      {id: 'n2', recipient_id: 'a0000000-0000-4000-8000-000000000002', event_key: 'group_take', target_kind: 'group_take', target_id: 'aa000000-0000-4000-8000-000000000003', source_id: 'aa000000-0000-4000-8000-000000000003', actor_name: 'ana', context_title: 'Los Chiefs se quedarán fuera de los playoffs', vote_value: null, created_at: new Date(now - 18e6).toISOString(), read_at: null}],
      cam_party_take_replies: [{id: 'bb000000-0000-4000-8000-000000000102', body: 'El año pasado perdieron en la final de conferencia, te recuerdo.'}]}; })();""" % BUFFALO
    page = open_page(alerts, dark, width)
    try:
        page.evaluate("openAeProfile()"); page.wait_for_timeout(700)
        page.click('#aeNotificationsButton')
        page.wait_for_function("document.querySelectorAll('.cam-av-reply').length === 2"); page.wait_for_timeout(500)
        got = page.inner_text('.cam-av-col.is-replies')
        assert 'Take de grupo' in got and 'final de conferencia' in got and 'Publicó este Take en tu grupo.' in got, got
        shot(page, f'{tag}-11-avisos')
        page.click('.cam-av-reply >> nth=0')
        page.wait_for_selector('.cam-gt-reply')
        assert 'Buffalo ganará el Super Bowl' in page.inner_text('.cam-gt-ticket') and not visible(page, '#aeProfileDialog')
        # Volver desde un aviso deja en el grupo.
        page.click('#camParty button[aria-label=Volver]')
        page.wait_for_selector('#camPartyTakes .cam-gt-ticket')
        assert not page.errors, page.errors
    finally:
        close(page)


for width, dark, tag in [(390, True, '390-noche'), (390, False, '390-dia'), (320, True, '320-noche'), (1366, False, '1366-dia'), (1366, True, '1366-noche')]:
    if ONLY and ONLY != tag:
        continue
    for scenario in (scenario_section_and_talk, scenario_quiniela_group, scenario_new_group, scenario_admin_and_alerts):
        scenario(dark, width, tag)
        print('ok', tag, scenario.__name__)
print('grupo-takes: todo OK')
