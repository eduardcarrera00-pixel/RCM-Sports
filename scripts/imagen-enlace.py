#!/usr/bin/env python3
"""La imagen que sale al compartir la dirección de la web (WhatsApp, iMessage, X…).

    python3 scripts/imagen-enlace.py [salida.jpg]

Azul noche, el logotipo oficial y la greca del pie, como las fotos de las notas. Sin texto: sirve en
español y en inglés. El logotipo cabe en el cuadrado del centro, que es lo que enseña WhatsApp en pequeño.
Al cambiarla hay que subir el ?v= en index.html, en/index.html y assets/cam-article-seo.js.
"""
import base64
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
W, H = 1200, 630
NAVY, GOLD = '#021B43', '#FABC55'
LOGO = ROOT / 'assets/cam-sports-logo-completo.png'   # 1760 × 894; el dibujo va de 94,97 a 1666,846


def logo(cx, cy, width):
    s = width / (1666 - 94)
    data = base64.b64encode(LOGO.read_bytes()).decode()
    return (f'<image href="data:image/png;base64,{data}" x="{cx - 880 * s:.2f}" y="{cy - 471.5 * s:.2f}" '
            f'width="{1760 * s:.2f}" height="{894 * s:.2f}"/>')


def greca(y, h):
    """La misma greca de assets/cam-redaccion-portadas.js, de lado a lado."""
    n = round(W / (h * 1.2))
    step, s = W / n, h / 20
    q, d = step / 24, ''
    for i in range(n):
        a = i * step
        d += (f'M{a:.2f} {y + 18 * s:.2f}H{a + 20 * q:.2f}V{y + 2 * s:.2f}H{a + 6 * q:.2f}'
              f'V{y + 12 * s:.2f}H{a + 13 * q:.2f}V{y + 8 * s:.2f}')
    return f'<path d="{d}" fill="none" stroke="{GOLD}" stroke-width="{2.6 * s:.2f}"/>'


def svg():
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" style="display:block">'
            f'<rect width="{W}" height="{H}" fill="{NAVY}"/>{logo(W / 2, 290, 560)}{greca(576, 30)}</svg>')


def main():
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'assets/cam-sports-compartir.jpg'
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={'width': W, 'height': H})
        page.set_content(f'<body style="margin:0">{svg()}</body>')
        page.evaluate("Promise.all([...document.querySelectorAll('image')].map(i => { const m = new Image(); m.src = i.getAttribute('href'); return m.decode(); }))")
        page.screenshot(path=str(out), type='jpeg', quality=94)
        browser.close()
    print(out, out.stat().st_size // 1024, 'KB')


if __name__ == '__main__':
    main()
