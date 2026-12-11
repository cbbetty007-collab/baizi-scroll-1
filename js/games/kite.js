// 放风筝：按住收线让沙燕爬升、松手放线；风越大线越紧，拉太猛会断线
(function () {
  const BZ = window.BZ, A = BZ.art;
  const TAU = Math.PI * 2;
  const DURATION = 60;

  BZ.games.register('kite', {
    title: '放风筝', glyph: '鸢', sub: '檐下挂着一只小风筝，等风来了就放上天',
    rules: '<b>按住</b> <kbd>空格</kbd> / 鼠标 / 手指＝<b>收线</b>，沙燕往上爬；<b>松开</b>＝放线，风筝慢慢往下飘。<br>' +
      '风越大，收线时线绷得越紧——右下角的<b>线劲</b>满了线就会断！一收一放才稳当。<br>' +
      '躲开垂下的柳枝、下面的松树和燕群，碰到会缠线；风筝落地或断线都会少一只（共三只）。<br>' +
      '吃到<b>福钱</b>加分，飞得越高加分越多。放满 60 息，<b>300</b> 分得「乙」，<b>550</b> 分得「甲」。',
    bestText: (b) => `${b.score} 分`,
    create(api) {
      const g = {
        t: 0, left: DURATION, score: 0, coins: 0, lives: 3, pull: false, windBase: 1,
        k: { x: 0, y: 0, vy: 0, ang: 0, inv: 0, gone: 0 }, T: 0.2, wind: 1, windT: 0, windTarget: 1, gust: 0,
        obs: [], coinsArr: [], parts: [], pops: [], spawnT: 1.4, coinT: 0.8, clouds: [], streaks: [], highT: 0,
      };
      const willow = api.region([0, 0, 330, 210], 1.6, { feather: 18 });
      const pines = api.region([120, 470, 520, 219], 1.4, { feather: 16 });
      const ground = () => api.H - 40;
      const heroOpts = () => ({ facing: 1, legL: 0.2, legR: -0.12, arm: g.pull ? -1.95 : -1.45, armB: g.pull ? -0.9 : -0.35, tilt: g.pull ? -0.09 : 0.02, head: -0.08 });
      const hand = () => (BZ.images.heroRig ? A.heroHand(120, ground(), 230, heroOpts()) : { x: 150, y: ground() - 200 });
      g.k.x = api.W * 0.5; g.k.y = api.H * 0.45;
      for (let i = 0; i < 5; i++) g.clouds.push({ x: Math.random() * api.W, y: BZ.rand(60, api.H * 0.45), s: BZ.rand(0.8, 1.6), v: BZ.rand(12, 30) });

      function loseLife(reason) {
        if (g.k.inv > 0) return;
        g.lives--; g.k.inv = 2; g.T = 0.25;
        g.pops.push({ x: g.k.x, y: g.k.y - 40, text: reason, c: '#ffb9a8', t: 0 });
        BZ.sound.snap();
        for (let i = 0; i < 14; i++) { const a = Math.random() * TAU; g.parts.push({ x: g.k.x, y: g.k.y, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160, t: 0, life: 0.7, c: BZ.pick(['#f2e6cc', '#b3261e', '#2a1f15']) }); }
        if (g.lives <= 0) return end();
        g.k.y = api.H * 0.4; g.k.vy = 0;
      }
      function end() {
        g.over = true;
        const grade = BZ.games.gradeOf(g.score, [550, 300, 120]);
        api.finish({
          score: Math.round(g.score), grade, delay: 900,
          title: g.lives > 0 ? (grade === '甲' ? '纸鸢凌云！' : '风筝飞了一整场') : '风筝都飞走了',
          lines: [`得分 <b>${Math.round(g.score)}</b>`, `福钱 <b>${g.coins}</b> 枚　剩下风筝 <b>${Math.max(0, g.lives)}</b> 只`, `高空飞行 <b>${Math.round(g.highT)}</b> 息`],
        });
      }
      function spawnObstacle() {
        const W = api.W, H = api.H, r = Math.random();
        if (r < 0.4) g.obs.push({ type: 'willow', x: W + 120, y0: 0, y1: BZ.rand(H * 0.2, H * 0.42), w: 120 });
        else if (r < 0.75) g.obs.push({ type: 'pine', x: W + 140, y0: BZ.rand(H * 0.58, H * 0.72), y1: H, w: 170 });
        else {
          const y = BZ.rand(H * 0.22, H * 0.6), n = BZ.randi(3, 5);
          for (let i = 0; i < n; i++) g.obs.push({ type: 'bird', x: W + 60 + i * 34, y: y + BZ.rand(-30, 30), vx: -BZ.rand(90, 140), ph: Math.random() * TAU });
        }
      }

      return {
        start() {},
        key(type, code) { if (['Space', 'ArrowUp', 'KeyW'].includes(code)) g.pull = type === 'down'; },
        pointer(type) { if (type === 'down') g.pull = true; if (type === 'up') g.pull = false; },
        onPause() { g.pull = false; },
        update(dt) {
          if (g.over) return;
          const W = api.W, H = api.H, k = g.k;
          g.t += dt; g.left -= dt;
          if (g.left <= 0) return end();
          // 风
          g.windT -= dt;
          if (g.windT <= 0) { g.windT = BZ.rand(2.5, 5); g.windTarget = BZ.rand(0.55, 1.15 + Math.min(0.6, g.t / 60)); if (Math.random() < 0.3) g.gust = 1; }
          g.gust = Math.max(0, g.gust - dt * 0.45);
          g.windBase = BZ.lerp(g.windBase, g.windTarget, Math.min(1, dt * 0.8));
          const w = g.wind = g.windBase + g.gust * 0.6;
          if (Math.random() < w * dt * 3) g.streaks.push({ x: -80, y: BZ.rand(40, H * 0.75), t: 0, v: 300 + w * 300 });
          g.streaks.forEach((s) => { s.t += dt; s.x += s.v * dt; }); g.streaks = g.streaks.filter((s) => s.x < W + 100);
          // 风筝
          const acc = g.pull ? -480 * (0.55 + w * 0.6) : 230 - w * 60;
          k.vy += acc * dt; k.vy *= 1 - Math.min(1, dt * 1.9); k.vy = BZ.clamp(k.vy, -320, 260);
          k.y += k.vy * dt;
          const tx = BZ.clamp(W * 0.52 + (w - 1) * W * 0.18 + Math.sin(g.t * 0.7) * 30, W * 0.35, W * 0.78);
          k.x += (tx - k.x) * Math.min(1, dt * 1.2);
          if (k.y < 50) { k.y = 50; k.vy = Math.max(0, k.vy); }
          k.ang = BZ.clamp(k.vy / 900, -0.35, 0.35) + Math.sin(g.t * 3) * 0.06 * w;
          k.inv = Math.max(0, k.inv - dt);
          // 线劲
          g.T += dt * (g.pull ? (w * 0.55 + g.gust * 0.5 - 0.22) : -0.85);
          g.T = BZ.clamp(g.T, 0, 1.05);
          if (g.pull && Math.random() < dt * 6) BZ.sound.reel(0.6);
          if (g.T >= 1) loseLife('断线！');
          if (k.y > ground() - 70) loseLife('落地了！');
          // 高度得分
          const high = k.y < H * 0.35;
          if (high) { g.highT += dt; g.score += dt * 6; } else g.score += dt * 2;
          // 障碍与福钱
          const speed = 150 + g.t * 1.6;
          g.spawnT -= dt; if (g.spawnT <= 0) { spawnObstacle(); g.spawnT = BZ.rand(1.5, 2.4) - Math.min(0.6, g.t / 100); }
          g.coinT -= dt; if (g.coinT <= 0) { g.coinsArr.push({ x: W + 40, y: BZ.rand(H * 0.12, H * 0.6), sp: Math.random() * TAU }); g.coinT = BZ.rand(0.9, 1.6); }
          g.obs.forEach((o) => { o.x -= (speed + (o.vx ? -o.vx : 0)) * dt; if (o.ph != null) o.ph += dt * 12; });
          g.obs = g.obs.filter((o) => o.x > -260);
          g.coinsArr.forEach((c) => { c.x -= speed * dt; c.sp += dt * 4; });
          for (const o of g.obs) {
            if (o.type === 'bird') { if (Math.hypot(o.x - k.x, o.y - k.y) < 36) loseLife('撞上燕子！'); }
            else if (Math.abs(o.x - k.x) < o.w / 2 + 20 && k.y > o.y0 - 10 && k.y < o.y1 + 10) loseLife(o.type === 'willow' ? '缠上柳枝！' : '挂在树上！');
          }
          g.coinsArr = g.coinsArr.filter((c) => {
            if (Math.hypot(c.x - k.x, c.y - k.y) < 42) {
              g.coins++; g.score += 20 + (c.y < H * 0.3 ? 10 : 0);
              g.pops.push({ x: c.x, y: c.y - 20, text: '+福', c: '#ffe7a8', t: 0 }); BZ.sound.pluck(5 + (g.coins % 5), 0.6); return false;
            }
            return c.x > -40;
          });
          g.clouds.forEach((c) => { c.x -= (c.v + w * 10) * dt; if (c.x < -120) { c.x = W + 120; c.y = BZ.rand(60, H * 0.45); } });
          g.pops.forEach((p) => (p.t += dt)); g.pops = g.pops.filter((p) => p.t < 0.9);
          g.parts.forEach((p) => { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 200 * dt; }); g.parts = g.parts.filter((p) => p.t < p.life);
          api.setStats(`得分<b>${Math.round(g.score)}</b>　福钱<b>${g.coins}</b>　风筝<b>${'鸢'.repeat(Math.max(0, g.lives))}</b>　余<b>${Math.ceil(g.left)}</b>息`);
        },
        draw(c) {
          const W = api.W, H = api.H, k = g.k, gy = ground();
          // 天空
          const skyImg = BZ.images.lvSky, trees = BZ.images.lvTrees;
          if (skyImg) {
            const s = Math.max(W / skyImg.width, H / skyImg.height);
            c.drawImage(skyImg, (W - skyImg.width * s) / 2, H - skyImg.height * s, skyImg.width * s, skyImg.height * s);
          } else {
            const sky = c.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#d8c79c'); sky.addColorStop(1, '#b8955a');
            c.fillStyle = sky; c.fillRect(0, 0, W, H);
            if (BZ.images.silk) { c.globalAlpha = 0.35; A.silkFill(c, W, H, BZ.images.silk, 0); c.globalAlpha = 1; }
          }
          g.clouds.forEach((cl) => A.cloud(c, cl.x, cl.y, cl.s, 0.75));
          g.streaks.forEach((s) => { c.beginPath(); c.moveTo(s.x, s.y); c.quadraticCurveTo(s.x + 50, s.y - 6, s.x + 110, s.y); c.strokeStyle = `rgba(255,250,235,${0.4 * (1 - s.t / 3)})`; c.lineWidth = 2; c.stroke(); });
          // 远处的画中景物
          if (trees) {
            // 无缝松柳带，随风缓缓后移
            const th = Math.min(H * 0.34, 300), tw = trees.width * (th / trees.height);
            const off = -((g.t * 18) % tw);
            for (let x = off; x < W; x += tw) c.drawImage(trees, x, gy + 26 - th, tw + 1, th);
          } else {
            c.globalAlpha = 0.9;
            const ps = (W * 0.6) / pines.width;
            c.drawImage(pines, -40, gy - pines.height * ps + 30, pines.width * ps, pines.height * ps);
            c.drawImage(pines, W - pines.width * ps * 0.8, gy - pines.height * ps * 0.8 + 30, pines.width * ps * 0.8, pines.height * ps * 0.8);
            c.globalAlpha = 1;
          }
          c.fillStyle = 'rgba(110,80,40,.35)'; c.fillRect(0, gy, W, H - gy);
          // 障碍
          for (const o of g.obs) {
            if (o.type === 'willow' && trees) {
              // 工笔垂柳：从画面上缘垂下的柳丝
              const h = o.y1 - o.y0;
              c.save();
              for (let i = 0; i < 11; i++) {
                const xx = o.x - 70 + i * 14, sw = Math.sin(api.time * 1.8 + i * 0.7) * 12, hh = h * (0.75 + ((i * 37) % 10) / 40);
                c.beginPath(); c.moveTo(xx, -4); c.quadraticCurveTo(xx + sw * 0.5, hh * 0.55, xx + sw, hh);
                A.inkStroke(c, 1.3, 'rgba(60,70,35,.85)');
                for (let j = 1; j < 9; j++) {
                  const u = j / 9, lx = xx + sw * u * u, ly = hh * u;
                  c.beginPath(); c.ellipse(lx + (j % 2 ? 4 : -4), ly, 2.2, 7, (j % 2 ? -0.5 : 0.5) + sw * 0.01, 0, TAU);
                  c.fillStyle = j % 3 ? 'rgba(98,120,62,.85)' : 'rgba(130,150,80,.85)'; c.fill();
                }
              }
              c.beginPath(); c.ellipse(o.x, 0, 95, 26, 0, 0, TAU); c.fillStyle = 'rgba(80,98,52,.9)'; c.fill(); A.inkStroke(c, 1.2, 'rgba(40,45,25,.8)');
              c.restore();
            } else if (o.type === 'willow') {
              const h = o.y1 - o.y0; c.drawImage(willow, o.x - 110, o.y0 - 20, 220, h + 30);
              for (let i = 0; i < 7; i++) { const xx = o.x - 50 + i * 16; c.beginPath(); c.moveTo(xx, 0); c.quadraticCurveTo(xx + Math.sin(api.time * 2 + i) * 10, h * 0.6, xx + Math.sin(api.time * 2 + i) * 16, h); A.inkStroke(c, 2, 'rgba(70,90,40,.75)'); }
            } else if (o.type === 'pine' && trees) {
              // 取松柳带里那棵大松
              const sx = 20, sw = 410, th = gy + 26 - (o.y0 - 30), tw = sw * th / trees.height;
              c.drawImage(trees, sx, 0, sw, trees.height, o.x - tw / 2, o.y0 - 30, tw, th);
            } else if (o.type === 'pine') {
              const h = o.y1 - o.y0; c.drawImage(pines, o.x - o.w * 0.75, o.y0 - 10, o.w * 1.5, h + 10);
            } else A.swallow(c, o.x, o.y, 1.4, o.ph, -0.1);
          }
          g.coinsArr.forEach((cn) => A.coin(c, cn.x, cn.y, 17, cn.sp));
          // 童子与线
          const hd = hand();
          A.heroPose(c, 120, gy, 230, BZ.images.heroRig ? heroOpts() : { facing: 1, legL: 0.12, legR: -0.12, lift: g.pull ? 0.6 : 0 });
          const sag = (1 - BZ.clamp(g.T, 0, 1)) * 90 + 10;
          c.beginPath(); c.moveTo(hd.x, hd.y); c.quadraticCurveTo((hd.x + k.x) / 2, (hd.y + k.y) / 2 + sag, k.x - 4, k.y + 18);
          c.strokeStyle = g.T > 0.8 ? 'rgba(179,38,30,.9)' : 'rgba(40,30,20,.75)'; c.lineWidth = g.T > 0.8 ? 1.8 : 1.2; c.stroke();
          // 线轴
          c.beginPath(); c.arc(hd.x, hd.y, 9, 0, TAU); c.fillStyle = '#8a5a2a'; c.fill(); A.inkStroke(c, 1.2);
          c.beginPath(); c.moveTo(hd.x - 9, hd.y); c.lineTo(hd.x + 9, hd.y); c.moveTo(hd.x, hd.y - 9); c.lineTo(hd.x, hd.y + 9); A.inkStroke(c, 1, '#d9b15a');
          // 风筝
          if (!(k.inv > 0 && Math.floor(api.time * 10) % 2)) A.kite(c, k.x, k.y, k.ang, 1.25, api.time * 6);
          g.parts.forEach((p) => { c.fillStyle = p.c; c.globalAlpha = 1 - p.t / p.life; c.fillRect(p.x, p.y, 5, 3); c.globalAlpha = 1; });
          g.pops.forEach((p) => A.text(c, p.text, p.x, p.y - p.t * 40, 26, p.c, 'center', { stroke: 'rgba(40,20,10,.85)', strokeW: 5, alpha: 1 - p.t / 0.9 }));
          // 线劲表与风力
          const mx = W - 70, my = H - 230, mh = 160;
          c.fillStyle = 'rgba(40,28,16,.6)'; c.fillRect(mx - 14, my, 28, mh);
          const tt = BZ.clamp(g.T, 0, 1);
          const col = tt > 0.8 ? '#e5484d' : tt > 0.55 ? '#e9a23a' : '#7aa060';
          c.fillStyle = col; c.fillRect(mx - 10, my + mh * (1 - tt), 20, mh * tt);
          c.strokeStyle = 'rgba(255,240,210,.6)'; c.strokeRect(mx - 14, my, 28, mh);
          c.beginPath(); c.moveTo(mx - 18, my + mh * 0.2); c.lineTo(mx + 18, my + mh * 0.2); c.strokeStyle = '#e5484d'; c.lineWidth = 2; c.stroke();
          A.text(c, '线劲', mx, my + mh + 20, 18, '#fff3df', 'center', { stroke: '#3a1a0a', strokeW: 4 });
          A.text(c, '风' + '〰'.repeat(BZ.clamp(Math.round(g.wind * 2.5), 1, 5)), mx - 10, my - 22, 18, '#fff3df', 'center', { stroke: '#3a1a0a', strokeW: 4 });
          if (g.t < 4) A.text(c, '按住收线　松开放线', W / 2, H * 0.16, 30, '#fff3df', 'center', { stroke: 'rgba(40,20,10,.8)', strokeW: 6, alpha: 1 - g.t / 4 });
        },
      };
    },
  });
})();
