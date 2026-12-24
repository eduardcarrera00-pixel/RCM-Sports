"""Las fotos de una nota que se publica desde el chat, iguales a las de la Redacción (24 dic 2026).

nota.json: {"kind": "noticia" | "opinion", "title": "…", "summary": "…", "kicker": "…", "author": "…",
  "sport": "futbol" | "nfl" | "colegial" | "tenis" | "ciclismo" | "basquet", "body": [{"texto": "…"}],
  "puntos": ["…"], "pregunta": "…", "portada": {"escena": "…", "heroe": "…", "otros": ["…"]}}
«portada» es opcional: manda la escena y los nombres que se pongan ahí.

Uso: python3 scripts/fotos-nota.py nota.json assets/notas/<nombre>
Deja nota.jpg (la web), compartir.jpg (X y el enlace), ig-1… (4:5) y tt-1… (9:16).
"""
import base64, http.server, json, pathlib, sys, threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent


class Quiet(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=str(ROOT), **k)
    def log_message(self, *a): pass


def teams():
    out = []
    for name in ('equipos-nfl.txt', 'clubes-champions.txt'):
        for pair in (ROOT / 'tests/redaccion-real' / name).read_text(encoding='utf8').replace('\n', ';').split(';'):
            if '=' in pair:
                key, value = pair.split('=', 1)
                out.append({'id': key.strip(), 'name': value.strip()})
    return out


JS = """async ([pkg, equipos]) => {
  const S = window.CamRedaccionSlides, P = window.CamRedaccionPortadas, mine = pkg.portada || {};
  await Promise.all([S.prepare(pkg), P.cargar(pkg.sport)]);
  const d = {...P.leer(pkg, equipos), deporte: pkg.sport};
  for (const k of ['escena', 'heroe', 'otros', 'cifra', 'premio']) if (mine[k]) d[k] = mine[k];
  const art = {escena: d}, out = {'nota.jpg': S.cover(pkg, art), 'compartir.jpg': S.share(pkg, art)};
  S.carousel(pkg, 'post', art).forEach((cv, i) => { out['ig-' + (i + 1) + '.jpg'] = cv; });
  S.carousel(pkg, 'tiktok', art).forEach((cv, i) => { out['tt-' + (i + 1) + '.jpg'] = cv; });
  return [d, Object.fromEntries(Object.entries(out).map(([k, cv]) => [k, cv.toDataURL('image/jpeg', .95).split(',')[1]]))];
}"""


def main(source, target):
    pkg = {'kind': 'noticia', 'sport': 'futbol', **json.loads(pathlib.Path(source).read_text(encoding='utf8'))}
    folder = pathlib.Path(target); folder.mkdir(parents=True, exist_ok=True)
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Quiet)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{server.server_port}/'
    with sync_playwright() as p:
        browser = p.chromium.launch(); page = browser.new_page()
        page.goto(base + 'robots.txt')
        page.set_content(f'''<meta charset="utf-8"><base href="{base}redaccion/"><link rel="stylesheet" href="../assets/cam-redaccion.css">
          <script charset="utf-8" src="../assets/cam-redaccion-slides.js"></script><script charset="utf-8" src="../assets/cam-redaccion-portadas.js"></script>''', wait_until='load')
        read, photos = page.evaluate(JS, [pkg, teams()])
        browser.close()
    server.shutdown()
    for name, data in photos.items():
        (folder / name).write_bytes(base64.b64decode(data))
    print(read['escena'], '·', read['heroe'], '·', len(photos), 'fotos en', folder)


if __name__ == '__main__':
    if len(sys.argv) != 3: sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
