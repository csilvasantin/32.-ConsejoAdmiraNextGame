#!/usr/bin/env python3
"""Empaqueta windows95/extension/admira-netscape/ en windows95/extension/admira-netscape.zip.
Determinista (fechas y permisos fijos): el test comprueba que el zip publicado == las fuentes."""
import sys, zipfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SRC = RAIZ / "windows95" / "extension" / "admira-netscape"
DST = RAIZ / "windows95" / "extension" / "admira-netscape.zip"

def main():
    ficheros = sorted(p for p in SRC.rglob("*") if p.is_file() and "_metadata" not in p.parts)
    with zipfile.ZipFile(DST, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for p in ficheros:
            zi = zipfile.ZipInfo("admira-netscape/" + p.relative_to(SRC).as_posix(), date_time=(2026, 11, 28, 0, 0, 0))
            zi.compress_type = zipfile.ZIP_DEFLATED
            zi.external_attr = 0o644 << 16
            z.writestr(zi, p.read_bytes())
    print(f"✓ {DST.relative_to(RAIZ)} · {len(ficheros)} ficheros · {DST.stat().st_size} bytes")

if __name__ == "__main__":
    sys.exit(main())
