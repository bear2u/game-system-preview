# 사용법: python3 tools/sheet.py out.png scale ncols id1 id2 ... — 데모마다 ncols 프레임을 골라 한 줄로
import sys, glob
from PIL import Image, ImageDraw
out, scale, n, ids = sys.argv[1], float(sys.argv[2]), int(sys.argv[3]), sys.argv[4:]
rows = []
for id in ids:
    files = sorted(glob.glob(f'.frames/{id}/f*.png'))
    pick = [files[round((i + 0.5) * (len(files) - 1) / n)] for i in range(n)]
    ims = [Image.open(p).convert('RGB') for p in pick]
    w, h = ims[0].size
    sw, sh = int(w * scale), int(h * scale)
    row = Image.new('RGB', (sw * n, sh + 12), 'white')
    ImageDraw.Draw(row).text((2, 0), id, fill='black')
    for i, im in enumerate(ims): row.paste(im.resize((sw, sh), Image.LANCZOS), (i * sw, 12))
    rows.append(row)
W = max(r.width for r in rows)
sheet = Image.new('RGB', (W, sum(r.height for r in rows)), 'white')
y = 0
for r in rows: sheet.paste(r, (0, y)); y += r.height
sheet.save(out)
