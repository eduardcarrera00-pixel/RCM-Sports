"""Redacción · paquetes REALES de la escritura gratis pasados por la página (13 dic 2026).

tests/redaccion-real/resultados.json trae lo que devolvió de verdad Cloudflare (Mistral
Small 3.1) a los casos de casos.json, ya con la limpieza de la función. Aquí cada paquete
se le da a la página redaccion/ (función simulada con esa respuesta, Supabase falso con
los 32 equipos NFL y los 36 clubes reales) y se comprueba, en el teléfono (390 px):
  · que llega a la vista previa o, si faltan puestos del ranking, que pregunta solo eso;
  · portada y carrusel dibujados (6 fotos en rankings, 4–6 en notas) sin errores;
  · que «Publicar» manda el título, el cuerpo y, en rankings, los 10 ids en orden;
  · que el texto de X lleva {enlace} y el de Instagram/TikTok el enlace y hasta cinco hashtags, sin el de la marca.
Uso: python3 -B tests/redaccion-real/pagina.py [--shots DIR]
"""
import json, pathlib, re, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))
import redaccion as R  # noqa: E402  (las utilidades de tests/redaccion.py)

AQUI = pathlib.Path(__file__).resolve().parent
NFL32 = [l.split(' = ') for l in (AQUI / 'equipos-nfl.txt').read_text(encoding='utf8').strip().split('; ')]
CLUBS36 = [l.split(' = ') for l in (AQUI / 'clubes-champions.txt').read_text(encoding='utf8').strip().split('; ')]
CASOS = {c['id']: c for c in json.loads((AQUI / 'casos.json').read_text(encoding='utf8'))['casos']}
RES = json.loads((AQUI / 'resultados.json').read_text(encoding='utf8'))


def setup_real():
    R.NFL[:] = [(i, n) for i, n in NFL32]
    R.CLUBS[:] = [(i, n) for i, n in CLUBS36]
    js = R.setup(cloudflare=True)
    # Ranking vigente real (Week 12) y Champions real, como en producción.
    js += "F.estado.nfl.team_ids = ['SF','CHI','DEN','BUF','DET','KC','JAX','CIN','MIN','PIT']; F.estado.nfl.edition = 'Week 12';"
    js += "F.estado.champions.team_ids = ['52747','50080','50051','79946','50138','52280','52919','7889','50037','52265'];"
    # Los clubes reales llevan temporada y «participating» (la página filtra por eso).
    js += "F.tables.champions_clubs = F.tables.champions_clubs.map(c => ({...c, season: '2026/27', participating: true}));"
    return js


def probar(r):
    caso = CASOS[r['id']]
    paquete = r['paquete']
    def fn(body):
        if body.get('accion') == 'preparar':
            return 200, {'ok': True, 'modelo': r['modelo'], 'paquete': paquete}
        if body.get('accion') == 'ilustrar':
            return 200, {'ok': True, 'modelo': 'x', 'escena': 'x', 'estilo': 'icono', 'fondo': '#021B43', 'icono': R.ART, 'wide': R.ART, 'tall': R.ART}
        return 400, {'ok': False, 'error': '?'}
    nombre = f"{r['id']}-{r.get('vuelta', 1)}"
    with R.page_for(setup_real(), width=390, function=fn) as page:
        page.wait_for_selector('#rdText')
        if caso['modo'] == 'literal':
            page.check('input[name=rdModo][value=literal]')
        page.fill('#rdText', caso['texto'])
        page.click('text=Preparar publicación')
        ranking = paquete['kind'] == 'power_rankings'
        page.wait_for_function("document.querySelector('.rd-question') || document.querySelectorAll('#rdStrip img').length >= 4", timeout=20000)
        if page.query_selector('.rd-question'):
            texto = page.inner_text('.rd-question')
            assert ranking and len(paquete['teams']) < 10, f'{nombre}: pregunta sin motivo: {texto}'
            assert 'Faltan los puestos' in texto or '?' in texto, f'{nombre}: {texto}'
            R.shot(page, f'real-{nombre}-pregunta')
            assert not page.errors, page.errors
            return f'pregunta lo que falta ({len(paquete["teams"])} puestos)'
        fotos = page.evaluate("document.querySelectorAll('#rdStrip img').length")
        assert (fotos == 6) if ranking else (4 <= fotos <= 6), f'{nombre}: {fotos} fotos'
        assert page.input_value('#rdTextX').rstrip().endswith('{enlace}'), nombre
        for sel in ('#rdTextIg', '#rdTextTt'):
            v = page.input_value(sel)
            assert '#CAMSports' not in v and 1 <= v.count('#') <= 5 and 'camsports.github.io' in v, f'{nombre} {sel}: {v}'
        R.no_overflow(page, nombre)
        R.shot(page, f'real-{nombre}')
        page.click('.rd-bar >> text=Publicar')
        page.wait_for_selector('.rd-done', timeout=25000)
        p = page.evaluate('window.__fake.published')
        assert p['title'] and len(p['title']) <= 110, nombre
        if ranking:
            ids = [str(t) for t in p['ranking']['team_ids']]
            assert ids == [t['id'] for t in paquete['teams']], f'{nombre}: {ids}'
        else:
            assert p['body'] and len(p['body']) > 20, nombre
            if caso['modo'] == 'literal':
                assert 'Para mí el problema es la directiva' in p['body'], p['body']
        assert not page.errors, page.errors
        return f'publicado · {fotos} fotos'


if __name__ == '__main__':
    fallos = 0
    for r in RES['resultados']:
        if not r.get('ok'):
            print('FALLA', r['id'], r.get('error')); fallos += 1; continue
        try:
            print('ok', f"{r['id']}#{r.get('vuelta', 1)}", '·', probar(r))
        except AssertionError as e:
            print('FALLA', r['id'], e); fallos += 1
    sys.exit(1 if fallos else 0)
