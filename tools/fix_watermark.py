"""二次去水印：清掉第一次修补后残留的字形轮廓（放大后可见的浅色/深色描边）。

预览图上的水印「远方书画网-www.yfshuhua.com」是不透明的细黑字，字下原画已无信息，只能补。
第一次修补的蒙版没盖住 AI 放大带来的振铃晕边，于是留下了字的轮廓。
这里用两张放大预览图（assets/lovart/hd/preview_{0,1}_up.jpg，两半水印位置、字形相同）
精确提取 4 倍分辨率的字形，外扩 5 像素盖住晕边，在现有 4x 瓦片上重新修补并借附近绢纹，
然后只改写水印所在的 4x / 2x / 1x 瓦片。

用法：python tools/fix_watermark.py [--preview out_dir]
"""
import argparse
import os
import sys

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
import build_assets as B  # noqa: E402

ROOT = B.ROOT
S = 4
X0, X1, Y0, Y1 = 116, 248, 46, 648          # 世界坐标，含边距
CORE = (130, 232, 60, 632)                    # 原水印范围
STRIP = 1024
RAIL = (1846, 250)                            # lovart 补画块左上角（世界坐标，504×1160 @4x）
GROW = 6                                      # 字形外扩（4x 像素）
COL = (140, 350)                              # 字所在竖列（裁切内 4x 像素）


def load_halves():
    paths = [os.path.join(ROOT, 'assets', 'lovart', 'hd', f'preview_{i}_up.jpg') for i in (0, 1)]
    parts = [cv2.rotate(B.imread(p), cv2.ROTATE_90_COUNTERCLOCKWISE) for p in paths]
    H, half = B.WORLD_H * S, B.HALF * S
    parts = [cv2.resize(pt, (half, H), interpolation=cv2.INTER_AREA if pt.shape[0] > H else cv2.INTER_CUBIC) for pt in parts]
    return [pt[Y0 * S:Y1 * S, X0 * S:X1 * S] for pt in parts]


def glyph_mask(o0, o1):
    """水印是近乎纯黑的细字：两半在同一位置都很黑的像素即字形；只取字所在的那一竖列。"""
    g = np.maximum(cv2.cvtColor(o0, cv2.COLOR_BGR2GRAY), cv2.cvtColor(o1, cv2.COLOR_BGR2GRAY))
    core = (g < 58).astype(np.uint8)
    lim = np.zeros_like(core)
    cy0, cy1 = (CORE[2] - Y0) * S, (CORE[3] - Y0) * S
    lim[cy0:cy1, COL[0]:COL[1]] = 1
    core &= lim
    n, lab, st, _ = cv2.connectedComponentsWithStats(core, connectivity=8)
    core = np.isin(lab, [i for i in range(1, n) if st[i, cv2.CC_STAT_AREA] >= 6]).astype(np.uint8)
    return cv2.dilate(core, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * GROW + 1, 2 * GROW + 1)))


def repair(cur, m):
    inp = cv2.inpaint(cur, m * 255, 7, cv2.INPAINT_TELEA).astype(np.float32)
    src = cur.astype(np.float32)
    hp = src - cv2.GaussianBlur(src, (0, 0), 1.6)
    tex = None
    for dy, dx in ((0, 14), (0, -14), (14, 0), (-14, 0)):   # 从附近（避开字形）借绢纹
        mm = np.roll(np.roll(m, dy, 0), dx, 1)
        cand = np.roll(np.roll(hp, dy, 0), dx, 1) * (1 - mm)[..., None]
        tex = cand if tex is None else np.where((tex == 0) & (cand != 0), cand, tex)
    res = inp + tex * 0.9
    w = np.clip(cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.2) * 1.4, 0, 1)[..., None]
    return np.clip(src * (1 - w) + res * w, 0, 255).astype(np.uint8)


def load_tiles():
    pdir = os.path.join(ROOT, 'assets', 'painting')
    return np.hstack([B.imread(os.path.join(pdir, f'L4_{i}.jpg')) for i in range(14)])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--preview', help='只输出修补前后对比到该目录，不改写瓦片')
    args = ap.parse_args()
    m = glyph_mask(*load_halves())
    full = load_tiles()
    for k in (0, 1):
        x0 = (X0 + k * B.HALF) * S
        sl = (slice(Y0 * S, Y1 * S), slice(x0, x0 + m.shape[1]))
        before = full[sl].copy()
        full[sl] = repair(before, m)
        if args.preview:
            os.makedirs(args.preview, exist_ok=True)
            cv2.imwrite(os.path.join(args.preview, f'wm{k}.jpg'), np.hstack([before, full[sl]]))
    # lovart 补画（栏杆与推车孩子的脸，字下已无原画信息）：有则贴回
    fx = os.path.join(ROOT, 'assets', 'lovart', 'v3', 'src', 'wm_rail_fixed.jpg')
    if os.path.exists(fx):
        x0, y0 = RAIL[0] * S, RAIL[1] * S
        patch = B.imread(fx)
        full[y0:y0 + patch.shape[0], x0:x0 + patch.shape[1]] = patch
        print('[wm] 贴回 lovart 补画', fx)
    if args.preview:
        return
    pdir = os.path.join(ROOT, 'assets', 'painting')
    xs = [(X0 + k * B.HALF, X1 + k * B.HALF) for k in (0, 1)]
    for lv in (4, 2, 1):
        cur = full if lv == 4 else cv2.resize(full, (B.WORLD_W * lv, B.WORLD_H * lv), interpolation=cv2.INTER_AREA)
        for i, x in enumerate(range(0, cur.shape[1], STRIP)):
            if any(a0 < (x + STRIP) / lv and a1 > x / lv for a0, a1 in xs):
                B.imwrite(os.path.join(pdir, f'L{lv}_{i}.jpg'), cur[:, x:x + STRIP], [cv2.IMWRITE_JPEG_QUALITY, 90])
                print(f'[wm] 改写 L{lv}_{i}.jpg')


if __name__ == '__main__':
    main()
