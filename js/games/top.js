// 抽陀螺：看准节奏圈抽鞭，让陀螺一直转、别出圈
(function () {
  const BZ = window.BZ, A = BZ.art;
  const TAU = Math.PI * 2;
  const DURATION = 60, SQ = 0.46, RING_T = 1.1;

  BZ.games.register('top', {
    title: '抽陀螺', glyph: '螺', sub: '执鞭的孩子说：「看我抽一鞭，它就不倒！」',
    rules: '陀螺会越转越慢、越转越晃。陀螺外面有一圈<b>节奏环</b>在收缩，<b>环正好贴住陀螺边</b>时抽鞭最妙。<br>' +
      '<b>点击</b>陀螺旁边：鞭子从点击处抽过去，陀螺会被往<b>反方向</b>推开（点得太远抽不到，点在正中会抽歪）。<br>' +
      '<kbd>空格</kbd>：从外侧抽一鞭，把陀螺往圈中心赶。<br>' +
      '别让陀螺转出粉笔圈，转速见底它就倒了。转满 60 息有奖励，<b>380</b> 分得「乙」，<b>650</b> 分得「甲」。',
    bestText: (b) => `${b.score} 分`,
    create(api) {
      const g = {
        t: 0, spin: 0.85, phase: 0, x: 0, y: 0, vx: 0, vy: 0, wob: 0, wobA: 0, ring: 0,
        score: 0, perfect: 0, whips: 0, out: 0, cd: 0, over: false, fall: 0,
        lash: null, pops: [], parts: [], dust: [], cheer: 0,
      };
      const bg = api.region([1180, 330, 520, 359], 1.8);
      const fans = BZ.ASSETS.kids.filter((k) => k.g === 'cao' || k.g === 'yuan').slice(0, 5).map((k) => k.id);
      // 围着粉笔圈看热闹的孩子（抠图）：角度、相位
      // 后排从左到右、最后一位在前排右侧；字符串为 lovart 分件角色
      const ring = [BZ.FANS[1], 'dawa', BZ.FANS[0], 'gong', BZ.FANS[2], 'whip', 'jianzi'].map((id, i) => ({
        id, ang: [-168, -138, -108, -78, -48, -18, 14][i] * Math.PI / 180, ph: Math.random() * TAU, sp: 0.8 + Math.random() * 0.4,
      }));
      function drawFan(cx, f, c) {
        const sn = Math.sin(f.ang), back = sn < 0;
        const x = c.x + Math.cos(f.ang) * c.R * 1.12, y = c.y + sn * c.R * SQ * 1.12 + (back ? -6 : 30);
        const h = (back ? 178 : 225) * (1 + sn * 0.1) * Math.min(1, api.H / 720 + 0.15);
        const t = api.time * f.sp + f.ph;
        const hop = g.cheer > 0.05 ? Math.abs(Math.sin(api.time * 9 + f.ph)) * g.cheer * 16 : 0;
        if (typeof f.id === 'string') {
          if (BZ.actors) BZ.actors.drawFan(cx, f.id, x, y, h, api.time + f.ph, { hop, ex: Math.min(1, g.cheer * 2), rot: Math.sin(t * 1.3) * 0.02 });
          return;
        }
        A.drawKidCut(cx, f.id, x, y, h, { dy: -hop, rot: Math.sin(t * 1.3) * 0.03, head: Math.sin(t * 0.9) * 0.08 + (g.cheer > 0.05 ? Math.sin(api.time * 12 + f.ph) * 0.08 : 0) });
      }
      const C = () => ({ x: api.W / 2, y: api.H * 0.6, R: Math.min(api.W * 0.34, api.H * 0.62) });
      const TOPR = 34;
      const toScreen = (x, y) => { const c = C(); return { x: c.x + x, y: c.y + y * SQ }; };

      function whip(px, py, fromKey) {
        if (g.cd > 0 || g.over) return;
        g.cd = 0.28;
        const t = toScreen(g.x, g.y);
        // 节奏环质量
        const rr = ringRadius();
        const ringQ = BZ.clamp(1 - Math.abs(rr - TOPR) / 40, 0, 1);
        let dx, dy, d;
        if (fromKey) { const len = Math.hypot(g.x, g.y) || 1; dx = g.x / len; dy = g.y / len; d = 36; px = t.x + dx * 60; py = t.y + dy * 60 * SQ; }
        else { dx = (px - t.x); dy = (py - t.y) / SQ; d = Math.hypot(dx, dy); dx /= d || 1; dy /= d || 1; }
        const hh = A.heroHand(120, api.H - 40, 230, { facing: 1, arm: -2.3, tilt: -0.05 });
        g.lash = { x0: BZ.images.heroRig ? hh.x : 150, y0: BZ.images.heroRig ? hh.y : api.H - 210, x1: px, y1: py, t: 0 };
        BZ.sound.crack(0.9);
        if (d > 95) { g.pops.push({ x: px, y: py - 20, text: '没抽着', c: '#e8d5b0', t: 0 }); return; }
        g.whips++;
        let q = ringQ;
        if (d < 14) q *= 0.3; // 抽在正中，歪了
        const perfect = q > 0.7;
        g.spin = Math.min(1, g.spin + 0.12 + q * 0.33);
        const push = 70 + (1 - q) * 120;
        g.vx -= dx * push; g.vy -= dy * push;
        if (d < 14) { g.vx += BZ.rand(-120, 120); g.vy += BZ.rand(-120, 120); }
        g.wob = Math.max(0, g.wob - q * 0.5);
        g.cheer = q;
        if (perfect) { g.perfect++; g.score += 15; g.pops.push({ x: t.x, y: t.y - 60, text: '妙鞭！', c: '#ffe7a8', t: 0 }); BZ.sound.pluck(7, 0.5); }
        else g.pops.push({ x: t.x, y: t.y - 60, text: d < 14 ? '抽歪了' : '好', c: '#f0dcb4', t: 0 });
        for (let i = 0; i < 8; i++) { const a = Math.random() * TAU; g.parts.push({ x: t.x, y: t.y, vx: Math.cos(a) * 140, vy: Math.sin(a) * 70 - 40, t: 0, life: 0.5 }); }
      }
      function ringRadius() { const u = (g.t % RING_T) / RING_T; return TOPR + (1 - u) * 110 - 10; }
      function end(fell) {
        g.over = true;
        if (!fell) g.score += 120;
        const sc = Math.round(g.score);
        const grade = BZ.games.gradeOf(sc, [650, 380, 150]);
        api.finish({
          score: sc, grade, delay: fell ? 1200 : 600,
          title: fell ? '陀螺倒了' : '回旋不息！',
          lines: [`转了 <b>${Math.round(g.t)}</b> 息　得分 <b>${sc}</b>`, `抽鞭 <b>${g.whips}</b> 次，其中妙鞭 <b>${g.perfect}</b>`, `出圈 <b>${g.out}</b> 次${fell ? '' : '　（转满奖励 +120）'}`],
        });
      }

      return {
        start() { g.vx = BZ.rand(-40, 40); g.vy = BZ.rand(-40, 40); },
        key(type, code) { if (type === 'down' && (code === 'Space' || code === 'Enter' || code === 'KeyJ')) whip(0, 0, true); },
        pointer(type, x, y) { if (type === 'down') whip(x, y, false); },
        update(dt) {
          if (g.over) { g.fall = Math.min(1, g.fall + dt * 2); return; }
          g.t += dt; g.cd = Math.max(0, g.cd - dt);
          const c = C();
          // 转速衰减
          g.spin -= dt * (0.055 + (1 - g.spin) * 0.06 + Math.min(0.05, g.t / 1500));
          g.phase += dt * (6 + g.spin * 38);
          g.wob = BZ.clamp(g.wob + dt * (0.18 - g.spin * 0.2), 0, 1);
          const wobble = Math.pow(1 - g.spin, 2) * 0.9 + g.wob * 0.5;
          g.wobA += dt * (3 + wobble * 4);
          // 晃动产生游走
          g.vx += Math.cos(g.wobA * 0.7) * wobble * 260 * dt + BZ.rand(-1, 1) * wobble * 120 * dt;
          g.vy += Math.sin(g.wobA * 0.9) * wobble * 260 * dt + BZ.rand(-1, 1) * wobble * 120 * dt;
          g.vx *= 1 - Math.min(1, dt * 0.9); g.vy *= 1 - Math.min(1, dt * 0.9);
          g.x += g.vx * dt; g.y += g.vy * dt;
          // 出圈
          const d = Math.hypot(g.x, g.y);
          if (d > c.R - TOPR * 0.6) {
            const nx = g.x / d, ny = g.y / d;
            g.x = nx * (c.R - TOPR * 0.6 - 2); g.y = ny * (c.R - TOPR * 0.6 - 2);
            const vn = g.vx * nx + g.vy * ny;
            if (vn > 0) { g.vx -= 1.8 * vn * nx; g.vy -= 1.8 * vn * ny; }
            if (vn > 40) {
              g.out++; g.spin -= 0.12; g.score = Math.max(0, g.score - 25);
              const s = toScreen(g.x, g.y); g.pops.push({ x: s.x, y: s.y - 50, text: '出圈！-25', c: '#ffb9a8', t: 0 }); BZ.sound.pop(0.5);
            }
          }
          if (Math.random() < g.spin * dt * 20) g.dust.push({ x: g.x + BZ.rand(-6, 6), y: g.y + BZ.rand(-6, 6), t: 0 });
          g.dust.forEach((p) => (p.t += dt)); g.dust = g.dust.filter((p) => p.t < 0.6);
          g.score += dt * 10 * (0.5 + g.spin);
          g.cheer = Math.max(0, g.cheer - dt);
          if (g.lash) { g.lash.t += dt; if (g.lash.t > 0.25) g.lash = null; }
          g.pops.forEach((p) => (p.t += dt)); g.pops = g.pops.filter((p) => p.t < 0.8);
          g.parts.forEach((p) => { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 200 * dt; }); g.parts = g.parts.filter((p) => p.t < p.life);
          if (g.spin <= 0.06) { g.spin = 0; BZ.sound.plop(0.8); return end(true); }
          if (g.t >= DURATION) return end(false);
          if (g.spin < 0.25 && Math.floor(g.t * 4) !== g.lastWarn) { g.lastWarn = Math.floor(g.t * 4); if (g.lastWarn % 2 === 0) BZ.sound.tick(0.6); }
          api.setStats(`得分<b>${Math.round(g.score)}</b>　转速<b>${Math.round(g.spin * 100)}</b>　妙鞭<b>${g.perfect}</b>　余<b>${Math.max(0, Math.ceil(DURATION - g.t))}</b>息`);
        },
        draw(cx) {
          const W = api.W, H = api.H, c = C();
          const court = BZ.images.lvCourt, b = court || bg;
          const s = Math.max(W / b.width, H / b.height);
          cx.drawImage(b, (W - b.width * s) / 2, (H - b.height * s) / 2, b.width * s, b.height * s);
          cx.fillStyle = court ? 'rgba(214,186,128,.25)' : 'rgba(214,186,128,.7)'; cx.fillRect(0, 0, W, H);
          // 看客
          const cut = !!A.kidCut(ring[0].id);
          if (cut) ring.filter((f) => Math.sin(f.ang) < 0).forEach((f) => drawFan(cx, f, c));
          else fans.forEach((id, i) => {
            const img = A.kidCanvas(id); const fx = W * (0.12 + i * 0.19); const fy = H * 0.12;
            const b = Math.abs(Math.sin(api.time * 7 + i)) * g.cheer * 12;
            cx.globalAlpha = 0.95; cx.drawImage(img, fx - 50, fy - b, 100, 140); cx.globalAlpha = 1;
          });
          // 粉笔圈
          cx.save(); cx.beginPath(); cx.ellipse(c.x, c.y, c.R, c.R * SQ, 0, 0, TAU);
          cx.fillStyle = 'rgba(150,115,60,.25)'; cx.fill();
          cx.setLineDash([14, 9]); cx.lineWidth = 4; cx.strokeStyle = 'rgba(255,250,235,.75)'; cx.stroke(); cx.restore();
          // 尘
          g.dust.forEach((p) => { const sp = toScreen(p.x, p.y); cx.beginPath(); cx.arc(sp.x, sp.y + 26, 3 + p.t * 10, 0, TAU); cx.fillStyle = `rgba(120,90,50,${0.25 * (1 - p.t / 0.6)})`; cx.fill(); });
          // 陀螺
          const t = toScreen(g.x, g.y);
          const wob = Math.pow(1 - g.spin, 2) * 0.5 + g.wob * 0.25 + g.fall * 1.2;
          if (!g.over) {
            const rr = ringRadius(), good = Math.abs(rr - TOPR) < 12;
            cx.beginPath(); cx.ellipse(t.x, t.y + 6, rr, rr * SQ * 1.1, 0, 0, TAU);
            cx.strokeStyle = good ? 'rgba(255,215,120,.95)' : 'rgba(179,38,30,.55)'; cx.lineWidth = good ? 4 : 2.5; cx.stroke();
          }
          A.top(cx, t.x, t.y, TOPR, g.phase, wob, g.wobA, g.spin);
          if (cut) ring.filter((f) => Math.sin(f.ang) >= 0).forEach((f) => drawFan(cx, f, c));
          // 鞭
          if (g.lash) {
            const L = g.lash, u = L.t / 0.25;
            cx.beginPath(); cx.moveTo(L.x0, L.y0);
            cx.quadraticCurveTo((L.x0 + L.x1) / 2, Math.min(L.y0, L.y1) - 120 * (1 - u), L.x1, L.y1);
            cx.strokeStyle = `rgba(60,35,15,${1 - u})`; cx.lineWidth = 3; cx.stroke();
            cx.beginPath(); cx.arc(L.x1, L.y1, 6, 0, TAU); cx.fillStyle = `rgba(179,38,30,${1 - u})`; cx.fill();
          }
          // 抽鞭的童子
          const lu = g.lash ? Math.min(1, g.lash.t / 0.25) : 1;
          A.heroPose(cx, 120, H - 40, 230, BZ.images.heroRig
            ? { facing: 1, legL: 0.22, legR: -0.18, arm: g.lash ? -2.3 + lu * 1.6 : -0.5 + Math.sin(api.time * 2) * 0.05, armB: 0.25, tilt: g.lash ? -0.05 + lu * 0.1 : 0 }
            : { facing: 1, legL: 0.15, legR: -0.15, lift: g.lash ? 0.5 : 0 });
          g.parts.forEach((p) => A.sparkle(cx, p.x, p.y, 6, 1 - p.t / p.life));
          g.pops.forEach((p) => A.text(cx, p.text, p.x, p.y - p.t * 40, 26, p.c, 'center', { stroke: 'rgba(40,20,10,.85)', strokeW: 5, alpha: 1 - p.t / 0.8 }));
          // 转速条
          const bw = Math.min(360, W * 0.4), bx = W / 2 - bw / 2, by = H - 34;
          cx.fillStyle = 'rgba(40,28,16,.6)'; cx.fillRect(bx, by, bw, 14);
          cx.fillStyle = g.spin < 0.25 ? '#e5484d' : g.spin < 0.5 ? '#e9a23a' : '#7aa060'; cx.fillRect(bx, by, bw * g.spin, 14);
          A.text(cx, '转速', bx - 30, by + 7, 18, '#2a1f15');
        },
      };
    },
  });
})();
