"""Zilla Slab con las cifras altas de serie (31 dic 2026).

De fábrica, sus números bajan de la línea («43.5», «2026») y cada título tendría que pedir `lining-nums`, que además
se pierde con cada `font:`. Aquí se cambia una vez, en la letra: los dígitos apuntan a los que ya trae para `lnum`.
La licencia (SIL OFL, sin nombre reservado) lo permite. Uso, con los archivos originales de @fontsource/zilla-slab:
  python3 scripts/zilla-cifras.py CARPETA_ORIGINAL assets/fonts      (hace falta: pip install fonttools brotli)
"""
import pathlib, sys
from fontTools.ttLib import TTFont

src, out = map(pathlib.Path, sys.argv[1:3])
for path in sorted(src.glob('zilla-slab-latin*-600-*.woff2')):
    font = TTFont(path); swap = {}
    if 'GSUB' in font:
        gsub = font['GSUB'].table
        for record in gsub.FeatureList.FeatureRecord:
            if record.FeatureTag != 'lnum': continue
            for index in record.Feature.LookupListIndex:
                for sub in gsub.LookupList.Lookup[index].SubTable:
                    swap.update(getattr(getattr(sub, 'ExtSubTable', sub), 'mapping', {}))
    done = 0
    for table in font['cmap'].tables:
        for code in range(0x30, 0x3A):
            if table.cmap.get(code) in swap: table.cmap[code] = swap[table.cmap[code]]; done += 1
    font.flavor = 'woff2'; font.save(out / path.name); print(path.name, f'{done} cifras')
