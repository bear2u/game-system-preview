# 사용법: python3 tools/contact.py <id> <out.png> [n]  — 프레임을 고르게 골라 한 장으로 묶는다
import sys, glob
from PIL import Image, ImageDraw
id, out = sys.argv[1], sys.argv[2]
n = int(sys.argv[3]) if len(sys.argv) > 3 else 6
files = sorted(glob.glob(f'.frames/{id}/f*.png'))
pick = [files[round(i * (len(files) - 1) / (n - 1))] for i in range(n)]
ims = [Image.open(p) for p in pick]
w, h = ims[0].size
sheet = Image.new('RGB', (w, h * n + 14 * n), 'white')
d = ImageDraw.Draw(sheet)
for i, (p, im) in enumerate(zip(pick, ims)):
    d.text((4, i * (h + 14)), p.split('/')[-1], fill='black')
    sheet.paste(im, (0, i * (h + 14) + 14))
sheet.save(out)
