#!/usr/bin/env python3
"""Retrato redondo de ventilador (Demo Ventiladores, 128×128) para un consejero: anillo dorado, fondo azul noche,
cabeza y hombros del recorte de la cabecera y cartela con nombre + «cargo · GENERACIÓN».
Uso: python3 tools/ventilador-retrato.py RECORTE.webp SALIDA.png "Carlos Silva" "Presidente · COETÁNEOS"
(Carlos, 10-dic-2026: Carlos Silva en el ventilador de Coetáneos, igual que en el de Leyendas.)"""
import sys
from PIL import Image, ImageDraw, ImageFont
S = 4; N = 128 * S
src, out, nombre, rol = sys.argv[1:5]
img = Image.new('RGBA', (N, N), (13, 15, 28, 255))
rec = Image.open(src).convert('RGBA')
w = int(N * 0.98); h = int(rec.height * w / rec.width)
rec = rec.resize((w, h), Image.LANCZOS)
img.alpha_composite(rec, ((N - w) // 2, int(N * 0.08)))
band = Image.new('RGBA', (N, N), (0, 0, 0, 0)); d = ImageDraw.Draw(band)
d.rectangle((0, int(N * 0.745), N, N), fill=(0, 0, 0, 150))
img.alpha_composite(band)
d = ImageDraw.Draw(img)
fb = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', int(N * 0.078))
fr = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', int(N * 0.040))
d.text((N / 2, N * 0.80), nombre, font=fb, fill=(240, 236, 228, 255), anchor='mm')
d.text((N / 2, N * 0.885), rol, font=fr, fill=(210, 164, 50, 255), anchor='mm')
mask = Image.new('L', (N, N), 0); ImageDraw.Draw(mask).ellipse((0, 0, N - 1, N - 1), fill=255)
res = Image.new('RGBA', (N, N), (0, 0, 0, 255)); res.paste(img, (0, 0), mask)
ImageDraw.Draw(res).ellipse((S, S, N - 1 - S, N - 1 - S), outline=(230, 185, 50, 255), width=int(S * 1.6))
res.convert('RGB').resize((128, 128), Image.LANCZOS).save(out, optimize=True)
