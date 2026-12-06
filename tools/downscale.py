# 승인된 마스터(master_rgba.png)를 알파 경계까지 잘라 높이 h로 줄인다 (premultiplied LANCZOS).
# 사용법: python3 tools/downscale.py <master_rgba.png> <out.png> <height>
import sys
from PIL import Image
src, out, h = sys.argv[1], sys.argv[2], int(sys.argv[3])
im = Image.open(src).convert('RGBA')
im = im.crop(im.getbbox())
w = max(1, round(im.width * h / im.height))
pm = im.convert('RGBa').resize((w, h), Image.LANCZOS).convert('RGBA')
pm.save(out)
print(out, pm.size)
