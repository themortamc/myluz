#!/usr/bin/env python3
"""Genera app/(tienda)/tienda.css a partir de prototipo/public/styles.css.

La tienda real tiene que verse IGUAL que el prototipo aprobado, así que el CSS
no se reescribe: se copia y se encierra bajo la clase .ml (el contenedor de la
tienda) para que no afecte al panel (Tailwind). Correr después de cambiar el
CSS del prototipo:  python3 scripts/css-tienda.py
"""
import pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
src = (ROOT / "prototipo/public/styles.css").read_text()
extra = (ROOT / "scripts/tienda-extra.css").read_text()

def scope_selector(sel: str) -> str:
    sel = sel.strip()
    if sel in (":root", "body", "html"):
        return ".ml"
    if sel == "[hidden]":
        return "[hidden]"
    if sel.startswith("html"):
        return ".ml" + sel[4:]
    if sel.startswith("body"):
        return ".ml" + sel[4:]
    if sel.startswith(":root"):
        return ".ml" + sel[5:]
    return ".ml " + sel

def scope_rules(css: str) -> str:
    out, i = [], 0
    while i < len(css):
        if css[i].isspace():
            out.append(css[i]); i += 1; continue
        if css.startswith("/*", i):
            j = css.index("*/", i) + 2
            out.append(css[i:j]); i = j; continue
        if css[i] == "@":
            head_end = css.index("{", i)
            head = css[i:head_end]
            depth, j = 1, head_end + 1
            while depth:
                depth += {"{": 1, "}": -1}.get(css[j], 0); j += 1
            body = css[head_end + 1 : j - 1]
            inner = scope_rules(body) if head.strip().startswith("@media") else body
            out.append(f"{head}{{{inner}}}"); i = j; continue
        k = css.find("{", i)
        if k < 0:
            out.append(css[i:]); break
        sels = css[i:k]
        if not sels.strip():
            out.append(sels); i = k; continue
        end = css.index("}", k)
        scoped = ",".join(scope_selector(s) for s in sels.split(","))
        lead = re.match(r"\s*", sels).group(0)
        out.append(lead + scoped + css[k : end + 1]); i = end + 1
    return "".join(out)

header = "/* GENERADO por scripts/css-tienda.py desde prototipo/public/styles.css (+ scripts/tienda-extra.css). No editar a mano. */\n"
(ROOT / "app/(tienda)/tienda.css").write_text(header + scope_rules(src) + "\n" + scope_rules(extra))
print("ok")
