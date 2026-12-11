"""分件角色的补底（under.png）与画卷对色：消除补画区与原画之间的色差。

under.png 是角色身后补好的背景（羽化边），画在画卷上面。lovart 补画的部分偶有偏色，
放大看会出现一块「补丁」。这里把它与 4x 画卷瓦片逐像素比较：在角色以外、前景以外的环带上
估出低频的逐通道增益场，向内平滑外推到整个补底，再乘回去。

用法：python tools/match_actor_color.py [名字 ...] [--report]
"""
import json
import os
import sys

import cv2
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
V3 = os.path.join(ROOT, 'assets', 'lovart', 'v3')
RECTS = {  # 与 js/actors.js 的 rect 一致（世界坐标左上角）
    'lion': (66, 112), 'zhuma': (200, 312), 'dawa': (312, 172), 'gong': (738, 466), 'jianzi': (1105, 468),
    'whip': (1318, 338), 'diao': (1945, 292), 'boat': (2922, 298), 'kite': (1132, 266), 'hidevase': (622, 203),
}


def painting():
    pdir = os.path.join(ROOT, 'assets', 'painting')
    return np.hstack([np.array(Image.open(os.path.join(pdir, f'L4_{i}.jpg')).convert('RGB')) for i in range(14)])


def norm_blur(v, w, s):
    num = cv2.GaussianBlur(v * w[..., None], (0, 0), s)
    den = cv2.GaussianBlur(w, (0, 0), s)[..., None]
    return num / np.maximum(den, 1e-4), den[..., 0]


def run(name, P, report):
    d = os.path.join(V3, name)
    rig = json.load(open(os.path.join(d, 'rig.json'), encoding='utf-8'))
    und = np.array(Image.open(os.path.join(d, 'under.png'))).astype(np.float32)
    bg, ua = und[..., :3], und[..., 3] / 255
    h, w = ua.shape
    x0, y0 = [v * 4 for v in RECTS[name]]
    ref = P[y0:y0 + h, x0:x0 + w].astype(np.float32)
    if ref.shape[:2] != (h, w):
        print(name, '超出画卷，跳过'); return
    kid = np.zeros((h, w), np.float32)
    for p in rig['parts'].values():
        kid = np.maximum(kid, np.array(Image.open(os.path.join(d, p['file'])))[..., 3] / 255)
    if rig.get('front'):
        kid = np.maximum(kid, np.array(Image.open(os.path.join(d, rig['front'])))[..., 3] / 255)
    kidd = cv2.dilate((kid > 0.05).astype(np.uint8), np.ones((25, 25), np.uint8))
    # 可比区：补底不透明、且不在角色/前景附近（那里补底本就该与原画不同）
    wgt = ((ua > 0.5) & (kidd == 0)).astype(np.float32)
    lb = cv2.GaussianBlur(bg, (0, 0), 6) + 1
    lr = cv2.GaussianBlur(ref, (0, 0), 6) + 1
    gain = lr / lb
    # 剔除画面内容不同造成的离群（比如原画里那里有人）
    lum = gain.mean(2)
    wgt *= ((lum > 0.75) & (lum < 1.33)).astype(np.float32)
    S = 28
    gs, den = norm_blur(np.log(gain), wgt, S)
    # 外推：可比像素太少处退回整体均值
    glob = (np.log(gain) * wgt[..., None]).sum((0, 1)) / max(wgt.sum(), 1)
    conf = np.clip(den / 0.15, 0, 1)[..., None]
    gs = gs * conf + glob * (1 - conf)
    G = np.exp(np.clip(gs, -0.35, 0.35))
    diff_before = np.abs(bg - ref).mean(2)[wgt > 0].mean() if wgt.sum() else 0
    new = np.clip(bg * G, 0, 255)
    diff_after = np.abs(new - ref).mean(2)[wgt > 0].mean() if wgt.sum() else 0
    gm = np.abs(G - 1).max(2)
    print(f'{name:9s} 环带平均差 {diff_before:5.1f} → {diff_after:5.1f}   增益偏离 中位 {np.median(gm[ua > 0.5]):.3f} 最大 {gm[ua > 0.5].max():.3f}')
    if report:
        return
    out = np.dstack([new, und[..., 3]]).astype(np.uint8)
    Image.fromarray(out).save(os.path.join(d, 'under.png'), optimize=True)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    report = '--report' in sys.argv
    P = painting()
    for n in (args or list(RECTS)):
        run(n, P, report)


if __name__ == '__main__':
    main()
