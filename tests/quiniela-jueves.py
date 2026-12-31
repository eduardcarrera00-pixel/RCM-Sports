"""La quiniela de los jueves (scripts/quiniela-jueves.py): los textos son los mismos que pone
la Redacción y salen las ocho fotos, también en playoffs. Sin red ni publicar nada.

Uso: python3 -B tests/quiniela-jueves.py
"""
import base64, importlib.util, io, pathlib, re, struct, subprocess, json

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('qj', ROOT / 'scripts/quiniela-jueves.py')
qj = importlib.util.module_from_spec(spec); spec.loader.exec_module(qj)


def textos_redaccion(semana, partidos):
    """Saca de cam-redaccion.js las funciones que escriben los textos y las corre en Node."""
    js = (ROOT / 'assets/cam-redaccion.js').read_text(encoding='utf8')
    trozo = lambda ini, fin: js[js.index(ini):js.index(fin, js.index(ini))]
    codigo = (re.search(r"^const SITE = .*$", js, re.M).group(0) + '\n' + trozo('const TAGS_MAX', '/* ---------- fin de los hashtags') + trozo('function quinielaMode', '/* La publicación del grupo')
              + trozo('const groupTitle', 'async function showQuinielaSection')
              + f"\nconst d = {{week: {semana}, games: {json.dumps(partidos)}}};console.log(JSON.stringify([quinielaTexts(d), groupTitle(d), groupTexts(d)]));")
    return json.loads(subprocess.run(['node', '-e', codigo], check=True, capture_output=True, text=True).stdout)


def tam(jpg):
    b, i = jpg, 2
    while i < len(b):
        largo = struct.unpack('>H', b[i + 2:i + 4])[0]
        if b[i + 1] in (0xC0, 0xC2): return struct.unpack('>HH', b[i + 5:i + 9])[::-1]
        i += 2 + largo


JUEVES = [dict(status='scheduled', kickoff='2027-01-03T18:00:00+00:00', home_id='TB', away_id='LAR'), dict(status='scheduled', kickoff='2027-01-01T01:15:00+00:00', home_id='CIN', away_id='BAL')]
assert qj.etiquetas(17, JUEVES) == '#NFL #QuinielaNFL #Ravens #Bengals #NFLMexico', qj.etiquetas(17, JUEVES)
for semana, partidos in ((16, [dict(status='scheduled')]), (17, JUEVES)):
    t = qj.textos(semana, [g for g in partidos if 'home_id' in g]); quiniela, titulo, grupo = textos_redaccion(semana, partidos)
    assert t['quiniela']['textos'] == quiniela, (t['quiniela']['textos'], quiniela)
    assert t['grupo']['titulo'] == titulo and t['grupo']['textos'] == grupo, (t['grupo'], titulo, grupo)
for semana in range(1, 23):
    t = qj.textos(semana, JUEVES)
    for parte in ('quiniela', 'grupo'):
        assert len(t[parte]['textos']['twitter'].replace('{enlace}', 'x' * 23)) <= 280
        for red in ('instagram', 'tiktok'):
            etiquetas = re.findall(r'#\w+', t[parte]['textos'][red])
            assert len(etiquetas) == len(set(etiquetas)) == 5 and '#CAMSports' not in etiquetas, etiquetas
    assert ('jornada' in t['pill']) == (semana < 19), t['pill']

IDS = ['PHI', 'HOU', 'DAL', 'WAS', 'KC', 'DEN', 'SF', 'CHI']
games = [dict(id=str(i), home_id=IDS[i], away_id=IDS[(i + 3) % 8], kickoff='2026-12-25T01:15:00Z', status='scheduled', winner_id=None) for i in range(8)]
admins = [dict(label=n, picks={g['id']: g['home_id'] for g in games}, prev=dict(won=8, lost=7), total_before=dict(won=91, lost=39)) for n in ('Eduard', 'Adrián', 'Marco')]
for semana in (16, 19):
    fotos, _ = qj.dibujar(dict(week=semana, games=games, teams=[], admins=admins))
    assert len(fotos) == 8, list(fotos)
    for n, b in fotos.items():
        assert tam(base64.b64decode(b)) == ((1080, 1920) if 'tiktok' in n or '-tt-' in n else (1080, 1350)), n
print('quiniela-jueves: bien')
