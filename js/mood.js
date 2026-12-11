/* 时令与时辰：四季色调 + 应季游戏 + 晨午暮夜；以及「百子闹元宵」一日行程。
 * 叠加层画在画卷之上（世界坐标），不改动原画像素；“原画”档可完全关闭。
 */
(function () {
  'use strict';
  const BZ = window.BZ;
  const $ = (id) => document.getElementById(id);
  const TAU = Math.PI * 2;

  // ------------------------------------------------ 四季
  const SEASONS = [
    { id: 'orig', name: '原画', games: [] },
    { id: 'spring', name: '春', games: ['kite', 'top'], verse: '「杨柳儿活，抽陀螺；杨柳儿青，放空钟。」', src: '明·刘侗《帝京景物略》', note: '早春抽陀螺，清明前后放纸鸢' },
    { id: 'summer', name: '夏', games: ['lotus', 'fish'], verse: '「江南可采莲，莲叶何田田。」', src: '汉乐府《江南》', note: '荷塘泛舟、栏边垂钓正当时' },
    { id: 'autumn', name: '秋', games: ['jianzi', 'hide'], verse: '「杨柳儿死，踢毽子。」', src: '明·刘侗《帝京景物略》', note: '柳叶落尽，孩子们踢毽、捉迷藏' },
    { id: 'winter', name: '冬', games: ['lion', 'jianzi'], verse: '「东风夜放花千树，更吹落、星如雨。」', src: '宋·辛弃疾《青玉案·元夕》', note: '岁末年初，舞狮闹元宵' },
  ];
  const TODS = [
    { id: 'dawn', name: '晨' }, { id: 'noon', name: '午' }, { id: 'dusk', name: '暮' }, { id: 'night', name: '夜' },
  ];
  const monthSeason = () => { const m = new Date().getMonth() + 1; return m >= 3 && m <= 5 ? 'spring' : m <= 8 && m >= 6 ? 'summer' : m >= 9 && m <= 11 ? 'autumn' : 'winter'; };

  // 灯笼挂点（世界坐标：檐下、柱旁、亭角、船篷）
  const LANTERNS = [
    [512, 112], [716, 108], [1131, 112], [1458, 104], [1655, 104], [1800, 205],
    [2348, 252], [2440, 338], [2622, 330], [2805, 332], [2888, 292], [3030, 332], [3255, 322],
  ];

  const st = () => { const s = BZ.store.get(); if (!s.mood) s.mood = { season: monthSeason(), tod: 'noon' }; return s.mood; };
  const M = {
    SEASONS, TODS,
    get season() { return st().season; },
    get tod() { return st().tod; },
    parts: [], fireworks: [], fwUntil: 0, t: 0, view: null,
  };
  const seasonOf = (id) => SEASONS.find((s) => s.id === id) || SEASONS[0];
  M.inSeason = (gameId) => seasonOf(st().season).games.includes(gameId);

  M.setSeason = (id, quiet) => {
    st().season = id; BZ.store.save(); M.parts = []; M.syncButtons();
    const s = seasonOf(id);
    if (!quiet && BZ.ui && BZ.ui.toast) {
      if (s.id === 'orig') BZ.ui.toast('<span>回到原画本色</span>', 2.2);
      else BZ.ui.toast(`<span><b>${s.name}</b>　${s.verse}<small style="opacity:.75">——${s.src}</small><br><small>${s.note} · 应季：${s.games.map((g) => BZ.STATIONS.find((x) => x.id === g).name).join('、')}</small></span>`, 4.2);
    }
  };
  M.setTod = (id, quiet) => {
    st().tod = id; BZ.store.save(); M.syncButtons();
    if (!quiet && BZ.ui && BZ.ui.toast) BZ.ui.toast(`<span>${{ dawn: '晨光熹微', noon: '日正当午', dusk: '夕照满园', night: '月上柳梢，灯火初上' }[id]}</span>`, 2);
  };
  M.cycleSeason = () => { const i = SEASONS.findIndex((s) => s.id === st().season); M.setSeason(SEASONS[(i + 1) % SEASONS.length].id); };
  M.cycleTod = () => { const i = TODS.findIndex((s) => s.id === st().tod); M.setTod(TODS[(i + 1) % TODS.length].id); };
  M.syncButtons = () => {
    const sb = $('seasonBtn'), tb = $('todBtn');
    if (sb) sb.textContent = seasonOf(st().season).name;
    if (tb) tb.textContent = (TODS.find((t) => t.id === st().tod) || TODS[1]).name;
  };

  // ------------------------------------------------ 粒子
  function spawn(kind) {
    const p = { kind, u: Math.random(), v: Math.random() * 1.1 - 0.1, r: Math.random() * TAU, vr: (Math.random() - 0.5) * 2, ph: Math.random() * TAU, s: 0.6 + Math.random() * 0.8 };
    if (kind === 'snow') { p.vu = (Math.random() - 0.5) * 0.004; p.vv = 0.035 + Math.random() * 0.04; }
    else if (kind === 'petal') { p.vu = 0.01 + Math.random() * 0.012; p.vv = 0.025 + Math.random() * 0.02; }
    else if (kind === 'leaf') { p.vu = 0.004 + Math.random() * 0.01; p.vv = 0.03 + Math.random() * 0.025; }
    else if (kind === 'firefly') { p.v = 0.35 + Math.random() * 0.6; p.vu = 0; p.vv = 0; }
    return p;
  }
  function particleKind() {
    const s = st().season, n = st().tod === 'night';
    if (s === 'winter') return ['snow', 70];
    if (s === 'spring') return ['petal', 26];
    if (s === 'autumn') return ['leaf', 24];
    if (s === 'summer' && n) return ['firefly', 30];
    return [null, 0];
  }

  M.update = (dt) => {
    M.t += dt;
    const [kind, n] = particleKind();
    if (!kind) M.parts.length = 0;
    else {
      M.parts = M.parts.filter((p) => p.kind === kind);
      while (M.parts.length < n) M.parts.push(spawn(kind));
      for (const p of M.parts) {
        p.u += (p.vu + Math.sin(M.t * 0.9 + p.ph) * (kind === 'snow' ? 0.002 : 0.004)) * dt;
        p.v += p.vv * dt; p.r += p.vr * dt;
        if (kind === 'firefly') { p.u += Math.sin(M.t * 0.7 + p.ph) * 0.006 * dt; p.v += Math.cos(M.t * 0.9 + p.ph * 2) * 0.006 * dt; }
        if (p.v > 1.05 || p.u > 1.05 || p.u < -0.05) { Object.assign(p, spawn(kind)); p.v = -0.05; if (kind !== 'snow') p.u = Math.random() * 0.9 - 0.1; }
      }
    }
    // 烟花
    if (M.fwUntil > M.t && Math.random() < dt * 2.2) launch();
    M.fireworks = M.fireworks.filter((f) => M.t - f.t0 < f.life);
  };
  function launch() {
    const cols = ['#ffd27a', '#ff8a6a', '#ffe7a8', '#f5a3c0', '#a8e0ff'];
    M.fireworks.push({ u: 0.15 + Math.random() * 0.7, v: 0.12 + Math.random() * 0.25, t0: M.t, life: 1.9, c: cols[Math.floor(Math.random() * cols.length)], n: 26 + Math.floor(Math.random() * 14) });
    if (BZ.sound && BZ.sound.pop) try { BZ.sound.pop(0.4); } catch (e) { /* 可选 */ }
  }
  M.fireworksFor = (sec) => { M.fwUntil = M.t + sec; };

  // ------------------------------------------------ 绘制（世界坐标）
  function lantern(ctx, x, y, t, k, i) {
    const sw = Math.sin(t * 1.3 + i) * 0.06;
    ctx.save(); ctx.translate(x, y); ctx.rotate(sw);
    ctx.strokeStyle = 'rgba(60,30,10,.8)'; ctx.lineWidth = 0.6;
    ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(0, 0); ctx.stroke();
    const g = ctx.createRadialGradient(0, 6, 1, 0, 6, 8);
    g.addColorStop(0, `rgba(255,${200 + 30 * k | 0},120,1)`); g.addColorStop(1, 'rgba(178,34,20,1)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 6, 5.2, 6.4, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#6b3a12'; ctx.fillRect(-2.6, -0.6, 5.2, 1.4); ctx.fillRect(-2.6, 11.6, 5.2, 1.4);
    ctx.strokeStyle = 'rgba(230,180,60,.9)'; ctx.beginPath(); ctx.moveTo(-1, 13); ctx.lineTo(-1, 18); ctx.moveTo(1, 13); ctx.lineTo(1, 18); ctx.stroke();
    ctx.restore();
  }

  // x0..y1：当前视野；heroPos：主角（夜里手提小灯）
  M.drawWorld = (ctx, x0, y0, x1, y1, heroPos) => {
    const s = st(), w = x1 - x0, h = y1 - y0;
    const tod = s.tod, season = s.season;
    ctx.save();
    // 季节色调
    if (season === 'spring') { ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = 'rgba(175,215,160,.24)'; ctx.fillRect(x0, y0, w, h); }
    else if (season === 'summer') { ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = 'rgba(120,190,140,.26)'; ctx.fillRect(x0, y0, w, h); }
    else if (season === 'autumn') { ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = 'rgba(255,210,160,.28)'; ctx.fillRect(x0, y0, w, h); }
    else if (season === 'winter') {
      ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = 'rgba(128,128,128,.16)'; ctx.fillRect(x0, y0, w, h);
      ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = 'rgba(190,205,225,.08)'; ctx.fillRect(x0, y0, w, h);
    }
    // 时辰
    if (tod === 'dawn') { ctx.globalCompositeOperation = 'soft-light'; const g = ctx.createLinearGradient(x0, y0, x0, y1); g.addColorStop(0, 'rgba(255,228,180,.42)'); g.addColorStop(1, 'rgba(255,240,210,.1)'); ctx.fillStyle = g; ctx.fillRect(x0, y0, w, h); }
    else if (tod === 'dusk') { ctx.globalCompositeOperation = 'multiply'; const g = ctx.createLinearGradient(x0, y0, x0, y1); g.addColorStop(0, 'rgba(255,175,125,.42)'); g.addColorStop(1, 'rgba(235,160,125,.24)'); ctx.fillStyle = g; ctx.fillRect(x0, y0, w, h); }
    else if (tod === 'night') {
      ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = 'rgb(122,130,180)'; ctx.fillRect(x0, y0, w, h);
      // 灯火照亮
      ctx.globalCompositeOperation = 'lighter';
      const flick = (i) => 0.85 + Math.sin(M.t * 7 + i * 3.1) * 0.06 + Math.sin(M.t * 13 + i) * 0.04;
      LANTERNS.forEach(([lx, ly], i) => {
        if (lx < x0 - 80 || lx > x1 + 80) return;
        const r = 70 * flick(i), g = ctx.createRadialGradient(lx, ly + 6, 2, lx, ly + 6, r);
        g.addColorStop(0, 'rgba(255,170,80,.42)'); g.addColorStop(0.4, 'rgba(200,110,40,.16)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.fillRect(lx - r, ly + 6 - r, r * 2, r * 2);
      });
      if (heroPos) {
        const r = 70 * flick(99), g = ctx.createRadialGradient(heroPos.x, heroPos.y - 45, 4, heroPos.x, heroPos.y - 45, r);
        g.addColorStop(0, 'rgba(255,190,110,.16)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.fillRect(heroPos.x - r, heroPos.y - 40 - r, r * 2, r * 2);
      }
      ctx.globalCompositeOperation = 'source-over';
      LANTERNS.forEach(([lx, ly], i) => { if (lx > x0 - 20 && lx < x1 + 20) lantern(ctx, lx, ly, M.t, flick(i), i); });
    }
    ctx.globalCompositeOperation = 'source-over';
    // 季节粒子
    for (const p of M.parts) {
      const x = x0 + p.u * w, y = y0 + p.v * h;
      if (p.kind === 'snow') { ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(x, y, 0.7 + p.s * 0.9, 0, TAU); ctx.fill(); }
      else if (p.kind === 'petal') BZ.art.petal(ctx, x, y, 0.8 * p.s, p.r, 'rgba(240,170,185,.85)');
      else if (p.kind === 'leaf') BZ.art.petal(ctx, x, y, 1.1 * p.s, p.r, p.s > 1 ? 'rgba(200,120,40,.85)' : 'rgba(215,165,60,.85)');
      else if (p.kind === 'firefly') {
        const a = 0.4 + 0.6 * Math.max(0, Math.sin(M.t * 2.4 + p.ph));
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(x, y, 0, x, y, 4); g.addColorStop(0, `rgba(230,255,150,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.fillRect(x - 4, y - 4, 8, 8); ctx.globalCompositeOperation = 'source-over';
      }
    }
    // 烟花
    if (M.fireworks.length) {
      ctx.globalCompositeOperation = 'lighter';
      for (const f of M.fireworks) {
        const a = (M.t - f.t0) / f.life, cx = x0 + f.u * w, cy = y0 + f.v * h;
        const R = 18 + 42 * Math.sqrt(a), fall = a * a * 14;
        ctx.fillStyle = f.c; ctx.globalAlpha = Math.max(0, 1 - a) * 0.95;
        for (let i = 0; i < f.n; i++) {
          const ang = (i / f.n) * TAU; ctx.beginPath(); ctx.arc(cx + Math.cos(ang) * R, cy + Math.sin(ang) * R + fall, 1.1, 0, TAU); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
  };
  // 屏幕坐标：夜里的月亮
  M.drawScreen = (ctx, W, H, dpr) => {
    if (st().tod !== 'night') return;
    const x = W - 150 * dpr, y = 96 * dpr, r = 22 * dpr;
    ctx.save();
    const g = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 3.2);
    g.addColorStop(0, 'rgba(255,245,210,.35)'); g.addColorStop(1, 'rgba(255,245,210,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r * 3.2, y - r * 3.2, r * 6.4, r * 6.4);
    ctx.fillStyle = '#fbf1cf'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.restore();
  };

  BZ.mood = M;

  // ================================================ 「百子闹元宵」一日行程
  const STEPS = [
    { hour: '辰时', game: 'lion', title: '舞狮开场', tod: 'dawn', text: '一早锣鼓响起，孩子们舞起狮子，元宵这一天开场了。' },
    { hour: '巳时', game: 'hide', title: '戏瓶捉迷藏', tod: 'dawn', text: '廊下大瓷瓶后头，正好藏人。' },
    { hour: '午时', game: 'jianzi', title: '庭院踢毽', tod: 'noon', text: '日头正好，庭院里毽子翻飞。' },
    { hour: '未时', game: 'kite', title: '放纸鸢', tod: 'noon', text: '东风起，纸鸢上青天。' },
    { hour: '申时', game: 'top', title: '抽陀螺', tod: 'dusk', text: '空场上鞭子一甩，陀螺转个不停。' },
    { hour: '酉时', game: 'fish', title: '栏边垂钓', tod: 'dusk', text: '夕阳斜照水榭，倚栏垂钓。' },
    { hour: '戌时', game: 'lotus', title: '泛舟采莲', tod: 'night', text: '月上荷塘，划着小船去采莲。' },
    { hour: '亥时', game: null, title: '赏灯', tod: 'night', text: '满园灯火，烟花满天，收起这一日的长卷。' },
  ];
  const sst = () => { const s = BZ.store.get(); if (!s.story) s.story = { step: 0, on: true, days: 0 }; return s.story; };
  const Story = { STEPS };
  Story.current = () => STEPS[Math.min(sst().step, STEPS.length - 1)];
  Story.stationOf = (step) => step.game && BZ.STATIONS.find((x) => x.id === step.game);

  Story.render = () => {
    const bar = $('storyBar'); if (!bar) return;
    const s = sst(), cur = Story.current();
    bar.hidden = !s.on || !!(BZ.games && BZ.games.active);
    bar.querySelector('.sb-hour').textContent = cur.hour;
    bar.querySelector('.sb-title').textContent = cur.title;
    bar.querySelector('.sb-dots').innerHTML = STEPS.map((x, i) => `<i class="${i < s.step ? 'done' : i === s.step ? 'cur' : ''}"></i>`).join('');
    $('storyGo').textContent = cur.game ? '前往' : '赏灯';
    const list = $('storyList');
    if (list) list.innerHTML = STEPS.map((x, i) => `<li class="${i < s.step ? 'done' : i === s.step ? 'cur' : ''}"><b>${x.hour}</b><span class="sl-t">${x.title}</span><span class="sl-d">${x.text}</span>${i < s.step ? '<em>已完成</em>' : ''}</li>`).join('');
  };
  Story.go = () => {
    const cur = Story.current();
    const d = $('storyDlg'); if (d && d.open) d.close();
    if (BZ.mood.tod !== cur.tod) BZ.mood.setTod(cur.tod, true);
    if (!cur.game) { Story.finale(); return; }
    BZ.scene.goStation(Story.stationOf(cur));
  };
  Story.onFinish = (gameId) => {
    const s = sst(), cur = Story.current();
    if (!s.on || cur.game !== gameId) return;
    s.step++; BZ.store.save();
    const nx = Story.current();
    BZ.mood.setTod(nx.tod, true);
    setTimeout(() => {
      BZ.ui.toast(`<span>${cur.hour}「${cur.title}」完成！<br><small>下一站 · ${nx.hour}「${nx.title}」${nx.game ? '' : '——天黑了，回画卷赏灯吧'}</small></span>`, 3.8);
    }, 400);
    Story.render();
  };
  Story.finale = () => {
    BZ.mood.setTod('night', true); BZ.mood.fireworksFor(7);
    if (BZ.scene.celebrate) BZ.scene.celebrate();
    setTimeout(Story.openScroll, 3600);
  };
  Story.openScroll = () => {
    const d = $('finaleDlg'); if (!d) return;
    const S = BZ.store.get(), W = BZ.painting.W;
    const stamps = BZ.STATIONS.map((x, i) => {
      const got = !!S.seals[x.id];
      return `<span class="fs-stamp ${got ? 'got' : ''}" style="left:${(x.x / W * 100).toFixed(1)}%;top:${18 + (i % 3) * 22}%;--r:${(i % 2 ? 6 : -8)}deg">${x.glyph}</span>`;
    }).join('');
    d.querySelector('.fs-scroll').innerHTML = `<img src="assets/painting/mini.jpg" alt="百子图长卷">${stamps}<span class="fs-title">百子闹元宵</span>`;
    const nSeal = Object.keys(S.seals).length;
    d.querySelector('.fs-stats').innerHTML = `寻得 <b>${S.found.length}</b> / 101 子 · 集印 <b>${nSeal}</b> / ${BZ.STATIONS.length} 枚${sst().days ? ` · 第 <b>${sst().days + 1}</b> 个元宵` : ''}`;
    d.showModal();
  };
  // 把元宵长卷画成一张图（手卷装裱：轴头、包首、画心夜景 + 灯火 + 集得的印）
  Story.scrollCanvas = (img) => {
    const withImages = !!img;
    const S = BZ.store.get(), PW = BZ.painting.W, PH = BZ.painting.H || 689;
    const W = 2400, H = 940, px = 150, py = 210, pw = W - px * 2, sc = pw / PW, ph = Math.round(PH * sc);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    // 底：深色绫子
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#2b2018'); bg.addColorStop(1, '#1a130d');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.save(); g.globalAlpha = 0.07; g.strokeStyle = '#e8c98a'; g.lineWidth = 1;
    for (let x = -H; x < W; x += 18) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + H, H); g.stroke(); }
    g.restore();
    // 手卷：隔水（绢色）+ 画心
    const mx = 60, my = py - 40, mw = W - mx * 2, mh = ph + 80;
    g.fillStyle = '#d9c39a'; g.fillRect(mx, my, mw, mh);
    g.save(); g.globalAlpha = 0.08; g.fillStyle = '#6b4a2a'; for (let y = my; y < my + mh; y += 3) g.fillRect(mx, y, mw, 1); g.restore();
    g.fillStyle = '#7a2b1e'; g.fillRect(mx, my, 54, mh); g.fillRect(mx + mw - 54, my, 54, mh); // 包首锦
    g.strokeStyle = 'rgba(232,201,138,.5)'; g.lineWidth = 2;
    [[mx + 8, my + 8, 38, mh - 16], [mx + mw - 46, my + 8, 38, mh - 16]].forEach((r) => g.strokeRect(...r));
    // 轴头
    [mx - 22, mx + mw].forEach((x) => {
      const gr = g.createLinearGradient(x, 0, x + 22, 0); gr.addColorStop(0, '#3a2414'); gr.addColorStop(0.5, '#8a5a30'); gr.addColorStop(1, '#3a2414');
      g.fillStyle = gr; g.fillRect(x, my - 26, 22, mh + 52);
      g.fillStyle = '#c9a25a'; g.fillRect(x - 2, my - 34, 26, 10); g.fillRect(x - 2, my + mh + 24, 26, 10);
    });
    // 画心
    g.save(); g.translate(px, py);
    if (withImages) {
      g.drawImage(img, 0, 0, pw, ph);
      // 元宵之夜：借用场景的夜色与灯火
      const s = st(), keep = s.tod; s.tod = 'night';
      const parts = M.parts; M.parts = [];
      g.save(); g.globalAlpha = 0.78; g.scale(sc, sc); g.beginPath(); g.rect(0, 0, PW, PH); g.clip();
      M.drawWorld(g, 0, 0, PW, PH, null);
      g.restore(); s.tod = keep; M.parts = parts;
    } else {
      // 直接打开本地文件时浏览器不让导出画卷像素：以水墨线描代替
      g.fillStyle = '#28231f'; g.fillRect(0, 0, pw, ph);
      g.strokeStyle = 'rgba(232,201,138,.25)'; g.lineWidth = 2;
      for (let i = 0; i < 5; i++) { g.beginPath(); for (let x = 0; x <= pw; x += 20) g.lineTo(x, ph * (0.25 + i * 0.14) + Math.sin(x / 160 + i * 2) * 18); g.stroke(); }
      LANTERNS.forEach(([lx, ly], i) => lantern(g, lx * sc, ly * sc, 1, 0.9, i));
    }
    g.strokeStyle = 'rgba(40,25,10,.8)'; g.lineWidth = 3; g.strokeRect(0, 0, pw, ph);
    // 集印：盖在各站位置
    BZ.STATIONS.forEach((x, i) => {
      const got = !!S.seals[x.id];
      g.globalAlpha = got ? 1 : 0.28;
      BZ.art.seal(g, x.glyph, x.x * sc, Math.max(40, x.y * sc - 30), 58, { style: got ? 'bai' : '', rot: (i % 2 ? 0.1 : -0.12), color: got ? '#b3261e' : '#f3e7cb' });
      g.globalAlpha = 1;
    });
    g.restore();
    // 题签与落款
    BZ.art.text(g, '百 子 闹 元 宵', W / 2, 80, 66, '#ffe2a8', 'center', { stroke: 'rgba(0,0,0,.5)', strokeW: 6 });
    BZ.art.text(g, '仿清 冷枚《百子图》· 元宵长卷', W / 2, 138, 24, 'rgba(243,231,203,.7)');
    const nSeal = Object.keys(S.seals).length, days = sst().days || 0, d = new Date();
    const by = py + ph + 110;
    BZ.art.text(g, `寻得 ${S.found.length} / 101 子　·　集印 ${nSeal} / ${BZ.STATIONS.length} 枚${days ? `　·　第 ${days + 1} 个元宵` : ''}`, W / 2, by, 34, '#f3e7cb');
    BZ.art.text(g, '「东风夜放花千树，更吹落、星如雨。」——辛弃疾《青玉案·元夕》', W / 2, by + 56, 24, 'rgba(243,231,203,.6)');
    BZ.art.text(g, `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`, W - 200, by + 56, 20, 'rgba(243,231,203,.45)', 'right');
    BZ.art.seal(g, '百子', W - 140, by + 30, 70, { style: 'bai', rot: 0.04 });
    return c;
  };
  Story.saveScroll = () => {
    const d = new Date(), name = `百子闹元宵-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.jpg`;
    const done = (img) => {
      let url, full = !!img;
      try { url = Story.scrollCanvas(img).toDataURL('image/jpeg', 0.9); } catch (e) { full = false; url = Story.scrollCanvas(null).toDataURL('image/jpeg', 0.9); }
      Story.download(url, name, full);
    };
    // 画卷小图内嵌在 data/scroll-img.js（data: 地址不会「污染」画布，直接打开本地文件也能导出）
    const fromData = () => { const im = new Image(); im.onload = () => done(im); im.onerror = () => done(null); im.src = BZ.SCROLL_IMG; };
    if (BZ.SCROLL_IMG) fromData();
    else { const s = document.createElement('script'); s.src = 'data/scroll-img.js'; s.onload = fromData; s.onerror = () => done(null); document.head.appendChild(s); }
  };
  Story.download = (url, name, full) => {
    BZ.ui.saveImage(url, name, full ? '<span>元宵长卷已保存成图片</span>' : '<span>已保存简版长卷</span>');
  };
  Story.newDay = () => {
    const s = sst(); s.step = 0; s.days = (s.days || 0) + 1; s.on = true; BZ.store.save();
    BZ.mood.setTod('dawn', true); Story.render();
    const d = $('finaleDlg'); if (d && d.open) d.close();
    BZ.ui.toast('<span>新的一天，辰时 · 锣鼓又响起来了</span>', 2.6);
  };
  Story.toggle = (on) => { sst().on = on; BZ.store.save(); Story.render(); };

  Story.init = () => {
    M.syncButtons();
    const on = (id, f) => { const el = $(id); if (el) el.addEventListener('click', f); };
    on('seasonBtn', () => M.cycleSeason());
    on('todBtn', () => M.cycleTod());
    on('storyGo', () => Story.go());
    on('storyOpen', () => { Story.render(); $('storyDlg').showModal(); });
    on('storyHide', () => Story.toggle(false));
    on('storyBtn', () => { if (!sst().on) Story.toggle(true); Story.render(); $('storyDlg').showModal(); });
    on('storyDlgGo', () => Story.go());
    on('finaleNew', () => Story.newDay());
    on('finaleSave', () => Story.saveScroll());
    // 竖屏：一次性提示横屏；小游戏遮罩可选择继续竖屏
    const S = BZ.store.get(), mq = window.matchMedia('(orientation: portrait) and (max-width: 720px)');
    const tip = $('rotateTip');
    const syncTip = () => { if (tip) tip.hidden = !(mq.matches && !S.rotateTipSeen); };
    syncTip(); if (mq.addEventListener) mq.addEventListener('change', syncTip);
    on('rotateTipX', () => { S.rotateTipSeen = true; BZ.store.save(); syncTip(); });
    on('rotateGameX', () => document.body.classList.add('portrait-ok'));
    Story.render();
  };

  BZ.story = Story;
})();
