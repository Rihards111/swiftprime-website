#!/usr/bin/env python3
"""3-point mini-audit picture (30 Dec 2026).

Their label photo + 3 numbered marks: what the eye catches 1st, 2nd, 3rd.
The marks only point – the 3 short lines go in the email text, never on the picture.

Usage:
  python3 tools/mini_audit.py label.jpg marks.json audit-<leadId>.jpg
marks.json: [{"x":0.42,"y":0.30}, {"x":0.55,"y":0.62}, {"x":0.20,"y":0.80}]
  x/y = position on the photo from 0 to 1 (left/top = 0), in the order 1, 2, 3.
Output: JPG, 900 px wide, under 200 KB – ready for exampleImgSave (name audit-<leadId>).
"""
import json, sys
from PIL import Image, ImageDraw, ImageFont, ImageOps

INK = (34, 48, 74)        # Swiftprime ink blue
GOLD = (224, 160, 48)     # Swiftprime gold
FONT = ['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/Library/Fonts/Arial Bold.ttf', '/System/Library/Fonts/Supplemental/Arial Bold.ttf']

def font(size):
    for f in FONT:
        try: return ImageFont.truetype(f, size)
        except OSError: pass
    return ImageFont.load_default()

def make(photo, marks, out, width=900):
    im = ImageOps.exif_transpose(Image.open(photo)).convert('RGB')
    im = im.resize((width, int(im.height * width / im.width)), Image.LANCZOS)
    d = ImageDraw.Draw(im)
    r = max(18, width // 30); f = font(int(r * 1.15))
    if len(marks) != 3: raise SystemExit('exactly 3 marks')
    for n, m in enumerate(marks, 1):
        x, y = float(m['x']) * im.width, float(m['y']) * im.height
        d.ellipse((x - r - 4, y - r - 4, x + r + 4, y + r + 4), fill=(255, 255, 255))   # white ring keeps it readable on any label
        d.ellipse((x - r, y - r, x + r, y + r), fill=INK, outline=GOLD, width=3)
        d.text((x, y), str(n), fill=(255, 255, 255), font=f, anchor='mm')
    q = 85
    while True:
        im.save(out, quality=q, optimize=True)
        import os
        if os.path.getsize(out) < 200_000 or q <= 50: break
        q -= 7
    return out

if __name__ == '__main__':
    if len(sys.argv) != 4: raise SystemExit(__doc__)
    print(make(sys.argv[1], json.load(open(sys.argv[2])), sys.argv[3]))
