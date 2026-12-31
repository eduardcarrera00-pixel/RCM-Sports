"""La quiniela de los admins, sola, los jueves a las 6 p. m. de Toronto.

La corre .github/workflows/cam-quiniela-jueves.yml. Pide a la función Edge
cam-quiniela-jueves lo que toca, dibuja las mismas fotos que la Redacción
(assets/cam-standings-share.js) y las deja en la cola de redes para las 18:00; la del
grupo, a las 18:05. Si alguien cambia una elección antes de esa hora, las vuelve a
dibujar. Si a un admin le faltan elecciones, espera hasta que termine (como mucho hasta
el primer partido).

Prueba sin red ni publicar: python3 -B scripts/quiniela-jueves.py --prueba datos.json --salida DIR
Solo dibujar con los datos reales: python3 scripts/quiniela-jueves.py --solo-dibujar --salida DIR
"""
import argparse, base64, functools, http.server, json, os, pathlib, sys, threading, time, urllib.error, urllib.parse, urllib.request
from datetime import datetime, timezone

ROOT = pathlib.Path(__file__).resolve().parent.parent
API = 'https://zahuhmvmqvxaunqebqaa.supabase.co/functions/v1/cam-quiniela-jueves'
AUDIENCE = 'cam-quiniela-jueves'
SITE = 'camsports.github.io'
# Con más de una hora por delante no se queda esperando: ya vendrá la siguiente ejecución.
ESPERA_MAX = 75 * 60
RONDAS = {19: 'Wild Card', 20: 'ronda divisional', 21: 'finales de conferencia', 22: 'Super Bowl'}


def log(*a): print(datetime.now(timezone.utc).strftime('%H:%M:%S'), *a, flush=True)


def pase():
    """El pase de GitHub (OIDC): dura unos minutos, así que se pide uno en cada llamada."""
    url = os.environ['ACTIONS_ID_TOKEN_REQUEST_URL'] + '&audience=' + urllib.parse.quote(AUDIENCE)
    req = urllib.request.Request(url, headers={'Authorization': 'bearer ' + os.environ['ACTIONS_ID_TOKEN_REQUEST_TOKEN']})
    with urllib.request.urlopen(req, timeout=30) as r: return json.load(r)['value']


def llamar(cuerpo, intentos=4):
    for i in range(intentos):
        try:
            req = urllib.request.Request(API, data=json.dumps(cuerpo).encode(), method='POST',
                                         headers={'Authorization': 'Bearer ' + pase(), 'Content-Type': 'application/json'})
            with urllib.request.urlopen(req, timeout=120) as r: return json.load(r)
        except urllib.error.HTTPError as e:
            texto = e.read().decode('utf8', 'replace')[:400]
            log('La función respondió', e.code, texto)
            if e.code in (400, 401) or i == intentos - 1: raise SystemExit(1)
        except (urllib.error.URLError, TimeoutError) as e:
            log('Sin respuesta:', e)
            if i == intentos - 1: raise SystemExit(1)
        time.sleep(10 * (i + 1))


# El hashtag de cada equipo, como en la Redacción (NFL_TAGS de assets/cam-redaccion.js).
EQUIPO = {'ARI': 'AZCardinals', 'ATL': 'Falcons', 'BAL': 'Ravens', 'BUF': 'BuffaloBills', 'CAR': 'Panthers', 'CHI': 'ChicagoBears', 'CIN': 'Bengals', 'CLE': 'Browns',
          'DAL': 'Cowboys', 'DEN': 'Broncos', 'DET': 'DetroitLions', 'GB': 'Packers', 'HOU': 'Texans', 'IND': 'Colts', 'JAX': 'Jaguars', 'KC': 'Chiefs', 'LAC': 'Chargers',
          'LAR': 'LARams', 'LV': 'Raiders', 'MIA': 'MiamiDolphins', 'MIN': 'Vikings', 'NE': 'Patriots', 'NO': 'Saints', 'NYG': 'NYGiants', 'NYJ': 'NYJets', 'PHI': 'Eagles',
          'PIT': 'Steelers', 'SEA': 'Seahawks', 'SF': '49ers', 'TB': 'Buccaneers', 'TEN': 'Titans', 'WAS': 'Commanders'}


def etiquetas(semana, partidos=()):
    """Cinco hashtags como mucho (el tope de Instagram y TikTok): la liga, la quiniela y los equipos que abren la jornada."""
    abre = min((g for g in partidos if g['status'] == 'scheduled' and g['home_id'] in EQUIPO and g['away_id'] in EQUIPO), key=lambda g: g['kickoff'], default=None)
    ronda = ['SuperBowl'] if semana >= 22 else ['NFLPlayoffs'] if semana >= 19 else []
    lista = ['NFL', *ronda, 'QuinielaNFL', *([EQUIPO[abre['away_id']], EQUIPO[abre['home_id']]] if abre else []), 'NFLMexico', 'FutbolAmericano']
    return ' '.join('#' + t for t in lista[:5])


def textos(semana, partidos=()):
    """Los mismos textos que pone la Redacción (assets/cam-redaccion.js); tests/quiniela-jueves.py lo comprueba."""
    ronda = RONDAS.get(semana)
    pron = 'Pronósticos ' + (ronda or f'jornada {semana}')
    en = {19: 'en la ronda de Wild Card', 20: 'en la ronda divisional', 21: 'en las finales de conferencia', 22: 'en el Super Bowl'}.get(semana, f'en la jornada {semana}')
    tags = etiquetas(semana, partidos)
    desliza = 'Desliza para ver si les ganas a los admins'
    return {
        'pill': pron, 'groupPill': 'Quiniela NFL · ' + (ronda[0].upper() + ronda[1:] if ronda else f'Jornada {semana}'),
        'quiniela': {'titulo': 'Quiniela NFL · ' + pron, 'textos': {
            'instagram': f'Quiniela NFL · {pron} 🏈\n\nAsí vamos los admins esta semana. ¿Con quién vas tú?\n\nParticipa con tus amigos para competir contra los Admins en {SITE}\n\n{tags}',
            'tiktok': f'🏈 ¿Con quién vas? Compite contra los Admins en {SITE} {tags}',
            'twitter': f'Quiniela NFL · {pron} 🏈 ¿Con quién vas? Compite contra los Admins:\n\n{{enlace}}'}},
        'grupo': {'titulo': '¿Ya creaste tu grupo? Quiniela NFL · ' + (ronda[0].upper() + ronda[1:] if ronda else f'Jornada {semana}'), 'textos': {
            'instagram': f'¿Ya creaste tu grupo y estás participando con tus amigos? 🏈\n\n{desliza} {en}.\n\n¿Todavía no tienes grupo? Entra a tu perfil en {SITE}, abre Grupo, ponle nombre e invita a los tuyos.\n\n{tags}',
            'tiktok': f'¿Y ya estás participando con tus amigos? 🏈 {desliza}. Arma tu grupo en {SITE} {tags}',
            'twitter': f'¿Ya creaste tu grupo y estás participando con tus amigos? 🏈 Mira si les ganas a los admins {en}:\n\n{{enlace}}'}},
    }


PAGINA = '<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="assets/cam-redaccion.css"><script src="assets/cam-standings-share.js"></script>'
DIBUJAR = """async src => {
  const Share = window.CamStandingsShare;
  await Share._test.prepareFonts();
  for (const f of ['600 80px "Playfair Display"', 'italic 600 80px "Playfair Display"', '400 32px "Libre Baskerville"', '700 32px "Libre Baskerville"'])
    if (!document.fonts.check(f)) throw Error('No cargó la letra ' + f);
  const logos = await Promise.all(src.teams.filter(t => src.games.some(g => g.home_id === t.id || g.away_id === t.id)).map(async t => [t.id, !!await Share._test.loadCrest(t.logo)]));
  const jpg = cv => cv.toDataURL('image/jpeg', .95).split(',')[1];
  const fotos = {'quiniela-post.jpg': jpg(await Share.adminWeek(src, 'post')), 'quiniela-tiktok.jpg': jpg(await Share.adminWeek(src, 'tiktok'))};
  for (const [size, name] of [['post', 'grupo-ig-'], ['tiktok', 'grupo-tt-']])
    (await Share.adminGroup(src, size)).forEach((cv, i) => { fotos[name + (i + 1) + '.jpg'] = jpg(cv); });
  return {fotos, sinEscudo: logos.filter(([, ok]) => !ok).map(([id]) => id)};
}"""


class Archivos(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

    def do_GET(self):
        if self.path == '/':
            datos = PAGINA.encode()
            self.send_response(200); self.send_header('Content-Type', 'text/html; charset=utf-8'); self.send_header('Content-Length', str(len(datos))); self.end_headers()
            self.wfile.write(datos)
        else: super().do_GET()


def dibujar(d, exigir_escudos=True):
    from playwright.sync_api import sync_playwright
    t = textos(d['week'], d['games'])
    rec = lambda r: f"{r['won']}-{r['lost']}"
    src = {'week': d['week'], 'games': d['games'], 'teams': d['teams'], 'pill': t['pill'], 'groupPill': t['groupPill'],
           'admins': [{'label': a['label'], 'picks': a['picks']} for a in d['admins']],
           'boxes': [{'label': ['RÉCORD', 'SEMANA PREVIA'], 'values': [rec(a['prev']) for a in d['admins']]},
                     {'label': ['RÉCORD', 'TOTAL'], 'values': [rec(a['total_before']) for a in d['admins']]}]}
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Archivos, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(channel='chrome', args=['--no-sandbox'])
            page = b.new_page()
            page.goto(f'http://127.0.0.1:{srv.server_port}/')
            r = page.evaluate(DIBUJAR, src)
            b.close()
    finally: srv.shutdown()
    if r['sinEscudo']:
        log('Sin escudo:', ', '.join(r['sinEscudo']))
        if exigir_escudos: raise SystemExit('Faltan escudos: no se publica una imagen incompleta.')
    return r['fotos'], t


def guardar(fotos, carpeta):
    if not carpeta: return
    pathlib.Path(carpeta).mkdir(parents=True, exist_ok=True)
    for n, b in fotos.items(): (pathlib.Path(carpeta) / n).write_bytes(base64.b64decode(b))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--prueba'); ap.add_argument('--solo-dibujar', action='store_true'); ap.add_argument('--salida')
    a = ap.parse_args()
    if a.prueba:
        fotos, _ = dibujar(json.loads(pathlib.Path(a.prueba).read_text(encoding='utf8')), exigir_escudos=False)
        guardar(fotos, a.salida); log('Dibujadas', len(fotos), 'fotos'); return
    limite = time.time() + 5 * 3600
    while True:
        d = llamar({'accion': 'datos'})
        estado = d['estado']
        log('Estado:', estado, '· jornada', d.get('week'), '· faltan', d.get('faltan') or 'ninguna')
        if a.solo_dibujar:
            if 'games' not in d: return
            fotos, _ = dibujar(d); guardar(fotos, a.salida); log('Dibujadas', len(fotos), 'fotos'); return
        if estado in ('lista', 'programada') and d.get('huella_programada') != d['huella']:
            fotos, t = dibujar(d); guardar(fotos, a.salida)
            r = llamar({'accion': 'programar', 'huella': d['huella'], 'fotos': fotos, 'quiniela': t['quiniela'], 'grupo': t['grupo']})
            log('Programar:', json.dumps(r, ensure_ascii=False))
            if r['estado'] == 'cambio': continue
        elif estado not in ('programada', 'faltan'):
            return  # no_es_jueves, sin_jornada, publicada_a_mano, cancelada, salio o cerrada
        falta = datetime.fromisoformat(d['sale']).timestamp() - time.time()
        if falta > ESPERA_MAX or time.time() > limite: return
        # Una última mirada un minuto antes de las 6, por si alguien cambió algo.
        time.sleep(max(20, min(300, falta - 60)) if falta > 80 else 90)


if __name__ == '__main__': main()
