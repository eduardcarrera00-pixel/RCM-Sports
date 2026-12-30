"""¿Quién será campeón? de Fútbol y NFL (Chromium + Supabase falso).

23 dic 2026, pedido de Eduard: se elige en Hoy y, una vez elegido, solo sale en el perfil, no en la quiniela.
30 dic 2026, pedido de Eduard: en Fútbol, quien no ha elegido también lo encuentra al final de Takes.
Uso: python3 -B tests/season-predictions.py
"""
import importlib.util, json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)

LALIGA = ['FC Barcelona', 3, 'Real Madrid', 6, 'Atlético de Madrid', 9, 'Sevilla', 15, 'Elche', 20, 'Otro club', 20]
PREMIER = ['Arsenal', 5, 'Manchester City', 5, 'Liverpool', 9, 'Tottenham', 20]
NFL = ['San Francisco 49ers', 4, 'Kansas City Chiefs', 5, 'Buffalo Bills', 6, 'Dallas Cowboys', 20]


def fake(user=None, admin=False, predictions=()):
    def opts(qid, pairs):
        return [{'id': f'{qid}-{i}', 'question_id': qid, 'label': pairs[i], 'points': pairs[i + 1]} for i in range(0, len(pairs), 2)]
    tables = {
        'ae_take_questions': [
            {'id': 'qL', 'competition': 'laliga', 'period': 'season', 'prompt': '¿Quién será campeón de LaLiga 2026/27?', 'closes_at': '2099-10-30T23:59:00Z', 'points': 25, 'status': 'open', 'correct_option_id': None, 'settled_at': None},
            {'id': 'qP', 'competition': 'premier', 'period': 'season', 'prompt': '¿Quién será campeón de la Premier League 2026/27?', 'closes_at': '2099-10-30T23:59:00Z', 'points': 25, 'status': 'open', 'correct_option_id': None, 'settled_at': None},
            {'id': 'qN', 'competition': 'nfl', 'period': 'season', 'prompt': '¿Quién será campeón de la NFL 2026/27?', 'closes_at': '2099-10-30T23:59:00Z', 'points': 20, 'status': 'open', 'correct_option_id': None, 'settled_at': None},
            {'id': 'qW', 'competition': 'premier', 'period': 'weekly', 'prompt': '¿Cómo terminará Everton vs Chelsea (90 minutos)?', 'closes_at': '2026-10-17T11:25:00Z', 'points': 5, 'status': 'open', 'correct_option_id': None, 'settled_at': None},
        ],
        'ae_take_options': opts('qL', LALIGA) + opts('qP', PREMIER) + opts('qN', NFL) + [
            {'id': 'qW-0', 'question_id': 'qW', 'label': 'Gana Everton', 'points': None},
            {'id': 'qW-1', 'question_id': 'qW', 'label': 'Empate', 'points': None}],
        'ae_take_predictions': [dict(p, user_id=user['id']) for p in predictions] if user else [],
        'nfl_teams': [
            {'name': 'San Francisco 49ers', 'logo': 'https://a.espncdn.com/i/teamlogos/nfl/500/sf.png'},
            {'name': 'Kansas City Chiefs', 'logo': 'https://a.espncdn.com/i/teamlogos/nfl/500/kc.png'},
            {'name': 'Buffalo Bills', 'logo': 'https://a.espncdn.com/i/teamlogos/nfl/500/buf.png'},
            {'name': 'Dallas Cowboys', 'logo': 'https://a.espncdn.com/i/teamlogos/nfl/500/dal.png'}],
    }
    return ("try{sessionStorage.setItem('cam_sports_home_welcome_seen_session_v1','1')}catch(e){};"
            'window.__fake.tables=' + json.dumps(tables) + ';'
            'window.__fake.user=' + json.dumps(user) + ';'
            + ('window.__fake.tables.editors=[{user_id:' + json.dumps(user['id']) + '}];'
               # Los admins ven una vez la vista previa de la bienvenida; aquí ya se vio.
               "try{localStorage.setItem('cam_sports_admin_welcome_preview_'+" + json.dumps(user['id']) + ",'1')}catch(e){}" if admin else '')
            + """window.__fake.rpc=window.__fake.rpc||{};window.__fake.calls=window.__fake.calls||[];
                 window.__fake.rpc.ae_submit_take=a=>{window.__fake.tables.ae_take_predictions.push({question_id:a.p_question_id,option_id:a.p_option_id,awarded_points:0,user_id:window.__fake.user.id});return {data:true,error:null};};
                 window.__fake.rpc.ae_settle_take=a=>({data:1,error:null});
                 """)


BOX = '#aeSeasonPredictions'
USER = {'id': '99999999-0000-4000-8000-0000000000a1', 'email': 'pepe@example.com', 'is_anonymous': False, 'user_metadata': {'username': 'pepe'}}


def open_sport(page, sport='Fútbol', tab='hoy'):
    page.evaluate('sport => filterByCategory(sport)', sport)
    page.evaluate('tab => window.camSectionTabs?.select(tab)', tab)
    page.wait_for_timeout(1000)


def teams(page):
    return page.locator('.cam-camp-option').evaluate_all('ns => ns.map(n => n.dataset.team)')


def choose(page, club):
    """Tocar un club solo lo lleva a la copa; se guarda al confirmar."""
    before = len(submitted(page))
    page.locator(f'.cam-camp-option[data-team="{club}"]').click(); page.wait_for_timeout(150)
    assert len(submitted(page)) == before and page.locator('.cam-camp-option[aria-pressed="true"]').get_attribute('data-team') == club, 'aún no se guarda'
    page.locator('.cam-camp-go').click(); page.wait_for_timeout(400)


leagues = lambda page: page.locator('#aeSeasonTabs .cam-camp-cup-name').all_text_contents()


def submitted(page):
    return [c['args'] for c in page.evaluate('window.__fake.calls') if c.get('rpc') == 'ae_submit_take']


def check_clean(page, where):
    bad = page.evaluate("""() => { const root = document.getElementById('aeSeasonPredictions'), css = (n, p) => getComputedStyle(n)[p];
      const lum = c => { const v = c.match(/[\\d.]+/g).slice(0, 3).map(x => (x /= 255) <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
      const behind = n => { for (; n; n = n.parentElement) if (css(n, 'backgroundColor') !== 'rgba(0, 0, 0, 0)') return css(n, 'backgroundColor'); return 'rgb(255, 255, 255)'; };
      const texts = [...root.querySelectorAll('*')].filter(n => n.getClientRects().length && [...n.childNodes].some(c => c.nodeType === 3 && c.textContent.trim()));
      return [...texts.filter(n => { const a = lum(css(n, 'color')), b = lum(behind(n)); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05) < 4.5; }).map(n => 'contraste: ' + n.textContent),
        ...[...root.querySelectorAll('button')].filter(n => n.getClientRects().length && n.getBoundingClientRect().height < 43.5).map(n => 'bajo: ' + n.textContent),
        ...texts.filter(n => n.scrollWidth > n.clientWidth + 1 && css(n, 'display') !== 'inline').map(n => 'cortado: ' + n.textContent),
        ...(document.documentElement.scrollWidth > innerWidth ? ['se sale de ancho'] : [])]; }""")
    assert not bad, f'{where}: {bad}'


def run():
    # 1) Visitante: se elige en Hoy, debajo de ¿Quién gana?, y al final de Takes; no sale en Quiniela. Elegir pide cuenta.
    for width, dark in ((390, True), (390, False), (320, True)):
        with fp.full_page(fake_js=fake(), dark=dark, width=width, touch=True) as page:
            where = f'{width} {"noche" if dark else "día"}'
            open_sport(page)
            assert page.locator(BOX).is_visible(), where
            assert page.evaluate("() => [...document.querySelectorAll('#freeTakes > *')].filter(n => n.getClientRects().length).map(n => n.id)") == ['camFootballSemana', 'aeSeasonPredictions'], where
            assert leagues(page) == ['LaLiga', 'Premier'], where
            assert page.locator('.cam-camp-band').inner_text().split('\n') == ['LaLiga 2026/27', 'Cierra el 30 oct'], where
            assert teams(page) == ['FC Barcelona', 'Real Madrid', 'Atlético de Madrid', 'Sevilla', 'Elche', 'Otro club'], f'{where}: {teams(page)}'
            assert page.locator('.cam-camp-points').all_inner_texts()[:2] == ['+3 pts', '+6 pts'], where
            # Sin red los escudos de ESPN fallan y se quitan; se comprueba que cada club tiene escudo asignado.
            assert page.evaluate("['FC Barcelona','Real Madrid','Atlético de Madrid','Sevilla','Elche'].every(t=>window.aeSeasonPredictions.crest('laliga',t))"), 'deben verse escudos'
            check_clean(page, where)
            page.locator('#aeSeasonTabs button', has_text='Premier').click()
            assert page.locator('.cam-camp-ticket').count() == 1 and 'Everton' not in page.locator('#aeSeasonList').inner_text(), 'la semanal cerrada no se muestra al público'
            page.evaluate('window.__opened=0; window.openUserAuthModal=()=>{window.__opened++;}; 0')
            # Tocar un club lo pone en la copa; tocar otro lo cambia; repetirlo la vacía. La cuenta se pide al confirmar.
            page.locator('.cam-camp-option').nth(1).click(); page.locator('.cam-camp-option').first.click(); page.wait_for_timeout(700)
            assert page.locator('#aeSeasonTabs .has-club').count() == 1 and page.locator('#aeSeasonTabs .cam-camp-crest').count() == 1 and page.locator('.is-flying,.is-landing').count() == 0, where
            assert page.locator('.cam-camp-confirm-copy').inner_text().split('\n') == ['Arsenal', '+5 puntos si es campeón. Después no se cambia.'] and page.evaluate('window.__opened') == 0, where
            check_clean(page, where + ' sin confirmar')
            page.locator('.cam-camp-option').first.click(); assert page.locator('.cam-camp-confirm').count() == 0 and page.locator('#aeSeasonTabs .has-club').count() == 0, where
            page.locator('.cam-camp-option').first.click(); page.locator('.cam-camp-go').click(); page.wait_for_timeout(150)
            assert page.evaluate('window.__opened') == 1 and not submitted(page), where
            assert page.locator('#aeAuthPublishHint').text_content() == 'Para guardar a Arsenal, crea tu cuenta o inicia sesión. Se guarda al entrar.', where
            page.evaluate("camSectionTabs.select('semana')"); page.wait_for_timeout(300)
            assert page.locator(BOX).is_hidden(), f'{where}: sale en la quiniela'
            page.evaluate("camSectionTabs.select('takes')"); page.wait_for_timeout(500)
            assert page.locator(BOX).is_visible() and page.evaluate("() => [...document.querySelectorAll('#freeTakes > *')].filter(n => n.getClientRects().length).at(-1).id") == 'aeSeasonPredictions', f'{where}: cierra Takes'
            check_clean(page, where + ' Takes')
            page.evaluate(f"() => document.querySelector('{BOX}').scrollIntoView()"); page.wait_for_timeout(300)
            assert page.evaluate('() => document.body.dataset.camTab') == 'takes', f'{where}: un enlace interno no saca de Takes'
            page.evaluate("camSectionTabs.select('semana')"); page.wait_for_timeout(300)
            # Un enlace interno al bloque abre Hoy, no la quiniela.
            page.evaluate(f"() => document.querySelector('{BOX}').scrollIntoView()"); page.wait_for_timeout(300)
            assert page.evaluate('() => document.body.dataset.camTab') == 'hoy' and page.locator(BOX).is_visible(), where
            assert not page.errors, page.errors

    # 1b) Desde Takes, sin cuenta: se confirma un club, se entra y se guarda ese mismo; el recibo sale ahí y se va al cambiar de pestaña.
    with fp.full_page(fake_js=fake(), dark=True, touch=True) as page:
        open_sport(page, tab='takes')
        page.evaluate('window.openUserAuthModal=()=>{}; 0')
        choose(page, 'Sevilla')
        page.evaluate('u => { window.__fake.user = u; aeResumePendingPublication(); }', USER); page.wait_for_timeout(700)
        assert submitted(page) == [{'p_question_id': 'qL', 'p_option_id': 'qL-6'}], submitted(page)
        assert page.locator('#aeSeasonTabs .is-won').count() == 1 and 'Elegiste Sevilla' in page.locator('#aeSeasonList').inner_text() and page.evaluate('() => document.body.dataset.camTab') == 'takes'
        page.evaluate("camSectionTabs.select('hoy')"); page.wait_for_timeout(300)
        assert 'Sevilla' not in page.locator(BOX).inner_text() and teams(page)[0] == 'Arsenal', 'el recibo se va y sigue la liga que falta'
        assert not page.errors, page.errors
    # 1c) Si esa cuenta ya había elegido en esa liga, se dice y no se cambia. En NFL, Takes no lo lleva.
    with fp.full_page(fake_js=fake(), touch=True) as page:
        open_sport(page, tab='takes'); page.evaluate('window.openUserAuthModal=()=>{}; 0')
        choose(page, 'Sevilla')
        page.evaluate("u => { window.__fake.user = u; window.__fake.tables.ae_take_predictions.push({question_id: 'qL', option_id: 'qL-0', awarded_points: 0, user_id: u.id}); aeResumePendingPublication(); }", USER); page.wait_for_timeout(700)
        assert not submitted(page) and 'ya habías elegido' in page.locator('#aeSeasonStatus').inner_text() and teams(page)[0] == 'Arsenal'
        open_sport(page, 'NFL', 'takes'); assert page.locator(BOX).is_hidden() and not page.errors, page.errors

    # 2) Usuario: elige, ve dónde queda y, al salir de Hoy, ya no se le pregunta. Cada liga por separado.
    with fp.full_page(fake_js=fake(user=USER), dark=True, touch=True, admin_view=False) as page:
        open_sport(page)
        choose(page, 'Elche')
        assert submitted(page) == [{'p_question_id': 'qL', 'p_option_id': 'qL-8'}], submitted(page)
        text = page.locator('#aeSeasonList').inner_text()
        assert 'Elegiste Elche' in text and '+20 puntos si es campeón. Lo tienes en tu perfil.' in text and not teams(page), text
        assert page.evaluate('() => document.activeElement.textContent') == 'Elegiste Elche', 'el foco va a lo guardado'
        assert page.locator('.cam-camp-action').all_inner_texts() == ['Elegir Premier', 'Ver en mi perfil']
        check_clean(page, 'recibo')
        page.locator('.cam-camp-action').first.click()
        # La copa de LaLiga sigue encendida mientras no se cambie de pestaña, y al tocarla se vuelve a ver lo elegido.
        assert teams(page)[0] == 'Arsenal' and leagues(page) == ['LaLiga', 'Premier'] and page.locator('#aeSeasonTabs .is-won').get_attribute('aria-label') == 'LaLiga, elegiste Elche'
        page.locator('#aeSeasonTabs .is-won').click(); assert 'Elegiste Elche' in page.locator('#aeSeasonList').inner_text(); page.locator('.cam-camp-action').first.click()
        choose(page, 'Arsenal')
        assert page.locator('.cam-camp-action').all_inner_texts() == ['Ver en mi perfil']
        page.evaluate("() => camSectionTabs.select('semana')"); page.wait_for_timeout(300)
        assert page.locator(BOX).is_hidden(), 'lo elegido no sale en la quiniela'
        page.evaluate("() => camSectionTabs.select('hoy')"); page.wait_for_timeout(300)
        assert page.locator(BOX).is_hidden(), 'con todo elegido, Hoy ya no pregunta'
        page.evaluate('() => window.aeSeasonPredictions.refresh()'); page.wait_for_timeout(500)
        assert page.locator(BOX).is_hidden(), 'tampoco al volver a leer'
        # Otra cuenta en el mismo teléfono no ve lo de la anterior.
        page.evaluate("() => { window.__fake.user = {...window.__fake.user, id: '99999999-0000-4000-8000-0000000000b2'}; return window.aeSeasonPredictions.refresh(); }"); page.wait_for_timeout(500)
        assert page.locator(BOX).is_visible() and len(teams(page)) == 6 and 'Elche' not in page.locator('.cam-camp-band').inner_text()
        assert not page.errors, page.errors

    # 3) «Ver en mi perfil» abre el perfil con Campeones elegidos a la vista; en la lista, quién fue campeón si se falló.
    mine = """window.__fake.rpc.ae_user_champion_picks=()=>({data:[
        {competition:'laliga',season:'2026/27',team:'Elche',points:20,state:'open',awarded_points:0,winner:null},
        {competition:'ligamx',season:'Apertura 2026',team:'Chivas',points:7,state:'lost',awarded_points:0,winner:'Cruz Azul'}],error:null});
        window.__fake.rpc.cam_profile_overview=()=>({data:{user_id:window.__fake.user.id,username:'pepe'},error:null});"""
    with fp.full_page(fake_js=fake(user=USER) + mine, dark=True, touch=True, admin_view=False) as page:
        open_sport(page)
        choose(page, 'Elche')
        page.locator('.cam-camp-action', has_text='Ver en mi perfil').click(); page.wait_for_timeout(2200)
        card = page.locator('#camProfileOverview [data-kind="champions"]')
        assert card.get_attribute('open') is not None and 'Elche' in card.inner_text() and 'Campeón: Cruz Azul' in card.inner_text(), card.inner_text()
        box = card.locator('.cam-ov-champ').first.bounding_box()
        assert 0 < box['y'] < 900 - box['height'], f'no queda a la vista: {box}'
        assert 'Elche' not in page.locator(BOX).inner_text(), 'al abrir el perfil, el recibo se va'
        assert not page.errors, page.errors

    # 4) Con lo ya elegido y el resultado confirmado (la captura de Eduard), nada en Hoy ni en Quiniela.
    settled = """for(const q of window.__fake.tables.ae_take_questions){if(q.id==='qL'){q.status='settled';q.correct_option_id='qL-0';q.settled_at=new Date().toISOString();q.closes_at='2026-10-30T23:59:00Z';}else q.closes_at='2026-10-30T23:59:00Z';}"""
    with fp.full_page(fake_js=fake(user=USER, predictions=[{'question_id': 'qL', 'option_id': 'qL-2', 'awarded_points': 0}]) + settled, touch=True, admin_view=False) as page:
        for sport in ('Fútbol', 'NFL'):
            for tab in ('hoy', 'semana', 'takes'):
                open_sport(page, sport, tab)
                assert page.locator(BOX).is_hidden(), f'{sport} {tab}'
        assert not page.errors, page.errors

    # 5) Si no se guarda, lo dice y se puede repetir.
    with fp.full_page(fake_js=fake(user=USER) + "window.__fake.rpc.ae_submit_take=()=>({data:null,error:{message:'No se pudo guardar.'}});", touch=True, admin_view=False) as page:
        open_sport(page)
        choose(page, 'FC Barcelona')
        assert page.locator('.cam-camp-go').inner_text() == 'Confirmar' and page.locator('#aeSeasonStatus').inner_text() == 'No se pudo guardar.' and len(teams(page)) == 6
        assert page.locator('.cam-camp-option:disabled').count() == 0
        assert not page.errors, page.errors

    # 6) Vista de admin: además, las cerradas a las que les falta el resultado.
    with fp.full_page(fake_js=fake(user=USER, admin=True, predictions=[{'question_id': 'qL', 'option_id': 'qL-0', 'awarded_points': 0}])) as page:
        open_sport(page)
        assert leagues(page) == ['Premier'], 'LaLiga ya está elegida'
        weekly = page.locator('.cam-camp-ticket', has_text='Everton')
        assert weekly.count() == 1 and 'Falta el resultado' in weekly.locator('.cam-camp-band').inner_text()
        check_clean(page, 'admin')
        page.evaluate('window.confirm = () => true; 0')   # solo el admin usa la ventana del navegador
        weekly.locator('select').select_option('qW-1')
        weekly.locator('button', has_text='Validar resultado').click()
        page.wait_for_function("window.__fake.calls.some(c=>c.rpc==='ae_settle_take')")
        call = [c for c in page.evaluate('window.__fake.calls') if c.get('rpc') == 'ae_settle_take'][0]
        assert call['args'] == {'p_question_id': 'qW', 'p_option_id': 'qW-1'}, call
        assert not page.errors, page.errors

    # 7) NFL: el mismo bloque, con apodos y sin mezclar competiciones.
    with fp.full_page(fake_js=fake(), touch=True) as page:
        open_sport(page, 'NFL')
        assert 'NFL 2026/27' in page.locator('.cam-camp-band').inner_text() and leagues(page) == ['NFL'] and page.locator('#aeSeasonTabs button').is_disabled()
        assert page.locator('.cam-camp-name').all_inner_texts() == ['49ers', 'Chiefs', 'Bills', 'Cowboys']
        assert page.evaluate("['San Francisco 49ers','Dallas Cowboys'].every(t=>window.aeSeasonPredictions.crest('nfl',t))")
        # Con muchos equipos, seis favoritos y «Ver los N».
        page.evaluate("""() => { for (let i = 0; i < 12; i++) window.__fake.tables.ae_take_options.push({id: 'x' + i, question_id: 'qN', label: 'Equipo Número' + i, points: 20}); return window.aeSeasonPredictions.refresh(); }"""); page.wait_for_timeout(400)
        assert len(teams(page)) == 6
        page.locator('.cam-camp-all', has_text='Ver los 16').click()
        assert len(teams(page)) == 16 and page.evaluate('() => document.activeElement.dataset.team') == teams(page)[6]
        page.evaluate("filterByCategory('Picks')")
        assert page.locator(BOX).is_hidden()
        assert not page.errors, page.errors

    # 8) Ordenador (24 dic 2026): en Hoy, debajo de «¿Quién gana?», como en el teléfono, y se va al elegir.
    with fp.full_page(fake_js=fake(user=USER), width=1366, admin_view=False) as page:
        page.evaluate("filterByCategory('Fútbol')"); page.wait_for_timeout(1500)
        assert page.locator(BOX).is_visible() and page.evaluate("document.body.dataset.camTab") == 'hoy' and page.locator(BOX).evaluate("n => n.getBoundingClientRect().top >= document.querySelector('#camFootballSemana').getBoundingClientRect().bottom")
        check_clean(page, 'escritorio')
        choose(page, 'Elche')
        page.locator('.cam-camp-action').first.click(); choose(page, 'Arsenal')
        page.evaluate("filterByCategory('NFL')"); page.wait_for_timeout(700)
        assert page.locator('.cam-camp-band').text_content().startswith('NFL')
        page.evaluate("filterByCategory('Fútbol')"); page.wait_for_timeout(700)
        assert page.locator(BOX).is_hidden(), 'todo elegido'
        page.evaluate("filterByCategory('Todos')"); page.wait_for_timeout(500)
        assert page.locator(BOX).is_hidden()
        assert not page.errors, page.errors
    print('PASS: ¿Quién será campeón? en Hoy (visitante, usuario, perfil, resultado, admin, NFL y escritorio).')


if __name__ == '__main__':
    try:
        run()
    except AssertionError as e:
        import traceback; traceback.print_exc(); sys.exit(1)
