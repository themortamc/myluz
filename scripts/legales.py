#!/usr/bin/env python3
"""Genera lib/legales.ts con los textos legales de prototipo/public/legales/*.

Toma de cada página el título y el cuerpo (sin encabezado, migas, formulario
de demo ni navegación). Los marcadores [COMPLETAR: ...] quedan en el texto y
la tienda los reemplaza con los datos de store_settings (el repo es público:
los datos del negocio no van acá). Correr después de editar los legales:
  python3 scripts/legales.py
"""
import json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
out = {}
for f in sorted((ROOT / "prototipo/public/legales").glob("*/index.html")):
    html = f.read_text()
    titulo = re.search(r"<h1>(.*?)</h1>", html, re.S).group(1).strip()
    cuerpo = html.split("</h1>", 1)[1].split('<nav class="legal-nav"', 1)[0]
    cuerpo = re.sub(r'<form class="dlg tarjeta legal-form">.*?</form>', "<!--FORM-->", cuerpo, flags=re.S)
    cuerpo = re.sub(r'<p class="demo">.*?</p>', "", cuerpo, flags=re.S)
    cuerpo = re.sub(r'href="\.\./([a-z-]+)/"', r'href="/legales/\1"', cuerpo)
    cuerpo = re.sub(r'href="\.\./\.\./"', 'href="/"', cuerpo)
    out[f.parent.name] = {"titulo": titulo, "html": cuerpo.strip()}

ts = (
    "// GENERADO por scripts/legales.py desde prototipo/public/legales. No editar a mano.\n"
    "// Los [COMPLETAR: ...] se reemplazan en la página con los datos de store_settings.\n"
    f"export const LEGALES: Record<string, {{ titulo: string; html: string }}> = {json.dumps(out, ensure_ascii=False, indent=2)};\n"
)
(ROOT / "lib/legales.ts").write_text(ts)
print(", ".join(out))
