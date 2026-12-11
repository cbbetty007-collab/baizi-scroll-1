"""剪辑宣传片：片头 → 录屏分段（交叉淡化、字幕）→ 片尾；配乐；输出 mp4"""
import json
import os
import subprocess
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

FPS = 30
W, H = 1920, 1080
XF = 0.45  # 交叉淡化
HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, 'raw')
FFMPEG = 'E:/DevTools/FFmpeg/bin/ffmpeg.exe'
KAI = 'C:/Windows/Fonts/simkai.ttf'
HEI = 'C:/Windows/Fonts/msyh.ttc'
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'promo.mp4')
L4 = os.path.join(os.path.dirname(HERE), 'L4full.jpg')

font = lambda f, s: ImageFont.truetype(f, s)


class Seg:
    """一段录屏：from/to 为录屏内的起止秒；crop 随时间推近（可选）"""
    def __init__(self, name, a=0, b=None, cap=None, sub=None, seal=None, crop=None, speed=1.0):
        self.name, self.cap, self.sub, self.seal, self.crop, self.speed = name, cap, sub, seal, crop, speed
        fr = json.load(open(os.path.join(RAW, name, 'frames.json')))
        t0 = fr[0]['t']
        self.ts = np.array([f['t'] - t0 for f in fr]); self.files = [f['f'] for f in fr]
        self.a = a; self.b = b if b is not None else self.ts[-1]
        self.dur = (self.b - self.a) / speed
        self._cache = (None, None)

    def frame(self, t):
        st = self.a + t * self.speed
        i = int(np.clip(np.searchsorted(self.ts, st, 'right') - 1, 0, len(self.files) - 1))
        if self._cache[0] != i:
            self._cache = (i, Image.open(os.path.join(RAW, self.name, self.files[i])).convert('RGB'))
        im = self._cache[1]
        if self.crop:
            (t1, t2, box) = self.crop
            u = np.clip((t - t1) / max(1e-3, t2 - t1), 0, 1); u = u * u * (3 - 2 * u)
            x0, y0, x1, y1 = [s0 + (bb - s0) * u for s0, bb in zip((0, 0, W, H), box)]
            if u > 0: im = im.crop((int(x0), int(y0), int(x1), int(y1))).resize((W, H), Image.LANCZOS)
        return im


class Card:
    """片头 / 片尾：长卷缓缓平移 + 题字"""
    def __init__(self, dur, kind):
        self.dur, self.kind, self.cap = dur, kind, None
        big = Image.open(L4); s = H / big.height
        self.pan = big.resize((int(big.width * s), H), Image.LANCZOS)
        self.x0 = 200 if kind == 'title' else 2700
        self.x1 = 1000 if kind == 'title' else 3480
        self.x0 = min(self.x0, self.pan.width - W); self.x1 = min(self.x1, self.pan.width - W)

    def frame(self, t):
        u = t / self.dur
        x = int(self.x0 + (self.x1 - self.x0) * u)
        im = self.pan.crop((x, 0, x + W, H))
        dark = Image.new('RGB', (W, H), (24, 16, 8))
        im = Image.blend(im, dark, 0.52)
        d = ImageDraw.Draw(im, 'RGBA')
        a = min(1, max(0, (t - 0.4) / 0.9))
        gold = (255, 226, 168, int(255 * a)); pale = (243, 231, 203, int(220 * a))
        if self.kind == 'title':
            title = '百 子 图'
            f = font(KAI, 170); w = d.textlength(title, font=f)
            d.text(((W - w) / 2, 330), title, font=f, fill=gold)
            f2 = font(KAI, 50); s2 = '可交互长卷 · 七个小游戏'; w2 = d.textlength(s2, font=f2)
            d.text(((W - w2) / 2, 560), s2, font=f2, fill=pale)
            f3 = font(KAI, 34); s3 = '仿清 冷枚《百子图》'; w3 = d.textlength(s3, font=f3)
            d.text(((W - w3) / 2, 645), s3, font=f3, fill=(243, 231, 203, int(170 * a)))
            seal(im, '百子', W / 2 + w / 2 + 70, 400, 96, a)
        else:
            f = font(KAI, 120); s1 = '百子闹元宵'; w = d.textlength(s1, font=f)
            d.text(((W - w) / 2, 300), s1, font=f, fill=gold)
            f2 = font(KAI, 48)
            for i, s2 in enumerate(['在画里走一走，陪孩子们玩一天', '浏览器打开即玩 · 手机横屏亦可']):
                w2 = d.textlength(s2, font=f2); d.text(((W - w2) / 2, 500 + i * 80), s2, font=f2, fill=pale)
            f3 = font(HEI, 26); s3 = '底图：清 冷枚《百子图》（据公开预览图修复）'; w3 = d.textlength(s3, font=f3)
            d.text(((W - w3) / 2, 900), s3, font=f3, fill=(243, 231, 203, int(130 * a)))
            seal(im, '百子', W / 2 + w / 2 + 60, 360, 90, a)
        return im


def seal(im, text, cx, cy, s, a=1.0):
    lay = Image.new('RGBA', (int(s * 1.6), int(s * 1.6)), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    o = s * 0.3
    d.rounded_rectangle((o, o, o + s, o + s), radius=s * 0.08, fill=(179, 38, 30, int(235 * a)))
    ch = list(text)
    if len(ch) == 1:
        f = font(KAI, int(s * 0.7)); w = d.textlength(ch[0], font=f); d.text((o + (s - w) / 2, o + s * 0.1), ch[0], font=f, fill=(246, 230, 204, int(255 * a)))
    else:
        f = font(KAI, int(s * 0.42))
        for i, c in enumerate(ch[:2]):
            w = d.textlength(c, font=f); d.text((o + (s - w) / 2, o + s * 0.04 + i * s * 0.46), c, font=f, fill=(246, 230, 204, int(255 * a)))
    lay = lay.rotate(-4, resample=Image.BICUBIC)
    im.paste(lay, (int(cx - lay.width / 2), int(cy - lay.height / 2)), lay)


def caption(im, cap, sub, sl, a):
    if a <= 0: return im
    base = im.convert('RGBA'); lay = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    f1 = font(KAI, 58); f2 = font(KAI, 32)
    w1 = d.textlength(cap, font=f1); w2 = d.textlength(sub, font=f2) if sub else 0
    bw = max(w1, w2) + (150 if sl else 90); bh = 150 if sub else 104
    x0 = (W - bw) / 2; y0 = H - 140 - bh
    d.rounded_rectangle((x0, y0, x0 + bw, y0 + bh), radius=14, fill=(22, 14, 6, int(175 * a)), outline=(232, 201, 138, int(90 * a)), width=2)
    tx = x0 + (110 if sl else 45)
    d.text((tx, y0 + 18), cap, font=f1, fill=(255, 226, 168, int(255 * a)))
    if sub: d.text((tx + 2, y0 + 96), sub, font=f2, fill=(243, 231, 203, int(225 * a)))
    out = Image.alpha_composite(base, lay)
    if sl: seal(out, sl, x0 + 62, y0 + bh / 2, 70, a)
    return out.convert('RGB')


# ---------------- 分镜
T = []
def add(clip, cap=None, sub=None, sl=None):
    clip.cap, clip.sub, clip.sl = cap, sub, sl; T.append(clip)

add(Card(5.0, 'title'))
add(Seg('01-intro', 0.2, 5.8), '展卷', '走进三百年前的庭院')
add(Seg('02-walk', 0.3, 7.6), '一卷长画，一路漫步', '方向键或点地面行走，镜头随行')
for n, c, s, sl in [('lion', '舞狮', '锣鼓一响，狮子跟着节拍颠', '狮'), ('gong', '敲锣', '槌起锣鸣，波纹一圈圈荡开', '锣'),
                    ('jianzi', '踢毽子', '毽子从脚背飞起', '毽'), ('kite', '放风筝', '檐下的纸鸢随风摆', '鸢'),
                    ('hidevase', '捉迷藏', '扒着瓷墩，一探一缩', '藏'), ('diao', '栏边垂钓', '浮漂一动就提竿', '钓'), ('boat', '采莲船', '小船摇呀摇', '莲')]:
    add(Seg('03-' + n, 0.5, 3.15), '画中百子，点一点就会动' if n == 'lion' else c, s if n != 'lion' else '舞狮 · 锣鼓一响，狮子跟着节拍颠', sl)
add(Seg('04-find', 0.4, 3.5), '寻遍一百零一个孩子', '点到谁，谁就收进图鉴', '寻')
for n, c, s, sl in [('spring', '春 · 晨', '杨柳儿活，抽陀螺', '春'), ('summer', '夏 · 暮', '江南可采莲', '夏'), ('autumn', '秋 · 午', '杨柳儿死，踢毽子', '秋'), ('winter', '冬 · 夜', '东风夜放花千树', '冬')]:
    add(Seg('05-' + n, 0.2, 3.15), c, s, sl)
for n, c, s, sl, a, b in [('lion', '小游戏 · 舞狮锣鼓', '跟着鼓点敲，狮子采青', '狮', 0.3, 5.6),
                          ('jianzi', '小游戏 · 踢毽子', '看准时机起脚，花样连踢', '毽', 0.6, 5.6),
                          ('kite', '小游戏 · 放风筝', '收放风筝线，避开柳枝与飞鸟', '鸢', 0.3, 5.3),
                          ('top', '小游戏 · 抽陀螺', '踩准节奏环，一鞭一个「妙」', '螺', 0.3, 5.3),
                          ('fish', '小游戏 · 栏边钓鱼', '蓄力抛竿，浮漂一沉就提', '钓', 0.4, 8.6),
                          ('lotus', '小游戏 · 泛舟采莲', '换水道采莲蓬，躲开木桩白鹭', '莲', 0.3, 5.3),
                          ('hide', '小游戏 · 捉迷藏', '在整幅长卷里找出藏起来的孩子', '藏', 0.2, 9.4)]:
    add(Seg('06-' + n, a, b), c, s, sl)
add(Seg('07-finale', 0.2, 9.4, crop=(6.2, 8.4, (330, 190, 1590, 899))), '一日行程，收成一卷元宵', '辰时舞狮 … 亥时赏灯，烟花满天', '宵')
add(Seg('08-image', 0.3, 4.5, crop=(0.0, 1.2, (300, 170, 1620, 912))), '一键保存长卷', '分享给朋友', '印')
add(Card(5.5, 'end'))

starts = []; t = 0
for i, c in enumerate(T):
    starts.append(t); t += c.dur - (XF if i < len(T) - 1 else 0)
TOTAL = t
print('总长', round(TOTAL, 1), '秒，片段', len(T))
games_from = starts[[i for i, c in enumerate(T) if getattr(c, 'name', '') == '06-lion'][0]]
games_to = starts[[i for i, c in enumerate(T) if getattr(c, 'name', '') == '06-hide'][0]]
finale_t = starts[[i for i, c in enumerate(T) if getattr(c, 'name', '') == '07-finale'][0]]
subprocess.run([sys.executable, os.path.join(HERE, 'music.py'), str(TOTAL + 0.5), str(games_from), str(games_to), str(finale_t + 0.4), str(TOTAL - 5.0)], cwd=HERE, check=True)

# 字幕：同一行字幕跨段时不重复淡入（如「小游戏」系列各自不同，照常淡入淡出）
def render(tt):
    act = [(i, c) for i, c in enumerate(T) if starts[i] <= tt < starts[i] + c.dur]
    frames = []
    for i, c in act:
        lt = tt - starts[i]
        im = c.frame(lt)
        if c.cap:
            a = min(1, max(0, (lt - 0.35) / 0.35), max(0, (c.dur - lt - 0.2) / 0.3))
            im = caption(im, c.cap, c.sub, c.sl, a)
        fa = 1.0
        if i > 0 and lt < XF: fa = lt / XF
        frames.append((im, fa))
    if not frames: return Image.new('RGB', (W, H))
    im = frames[0][0]
    for f, a in frames[1:]: im = Image.blend(im, f, a)
    # 片头淡入、片尾淡出
    k = min(1, tt / 0.6, (TOTAL - tt) / 1.2)
    if k < 1: im = Image.blend(Image.new('RGB', (W, H)), im, max(0, k))
    return im

cmd = [FFMPEG, '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
       '-i', os.path.join(HERE, 'music.wav'), '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p',
       '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', OUT]
p = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.DEVNULL)
N = int(TOTAL * FPS)
for n in range(N):
    p.stdin.write(render(n / FPS).tobytes())
    if n % 300 == 0: print('frame', n, '/', N, flush=True)
p.stdin.close(); p.wait()
print('done', OUT, p.returncode)
