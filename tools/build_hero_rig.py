"""把 lovart 主角分件（assets/lovart/v2/hero-*.png，1024×1536）按全分辨率打包成 assets/sprites/hero-rig.png。
data/hero-rig.js 里的归一化坐标（以身高为 1、脚底中心为原点）保持不变，只更新图集里的 sx/sy/w/h。
用法：python tools/build_hero_rig.py
"""
import json, os
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FOOT_X, FOOT_Y, H = 511.7, 1418.8, 1274.0   # 源图中脚底中心与身高（像素）
PAD = 3
js = os.path.join(ROOT, 'data', 'hero-rig.js')
s = open(js, encoding='utf-8').read()
head, data = s[:s.index('{')], json.loads(s[s.index('{'):s.rindex('}') + 1])
crops = []
for p in data['parts']:
    src = Image.open(os.path.join(ROOT, 'assets', 'lovart', 'v2', f"hero-{p['n']}.png")).convert('RGBA')
    x0, y0 = FOOT_X + p['x'] * H, FOOT_Y + p['y'] * H
    w, h = p['pw'] * H, p['ph'] * H
    box = tuple(int(round(v)) for v in (x0, y0, x0 + w, y0 + h))
    crops.append(src.crop(box))
W = sum(c.width + PAD * 2 for c in crops); Hh = max(c.height for c in crops) + PAD * 2
atlas = Image.new('RGBA', (W, Hh), (0, 0, 0, 0)); x = 0
for p, c in zip(data['parts'], crops):
    atlas.paste(c, (x + PAD, PAD)); p.update(sx=x + PAD, sy=PAD, w=c.width, h=c.height); x += c.width + PAD * 2
out = os.path.join(ROOT, 'assets', 'sprites', 'hero-rig.png')
atlas.save(out, optimize=True)
open(js, 'w', encoding='utf-8').write(head + json.dumps(data, ensure_ascii=False) + ';\n')
print('atlas', atlas.size, os.path.getsize(out))
