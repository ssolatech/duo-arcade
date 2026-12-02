'use strict';
// [대결] 풍선 터뜨리기: 각자 등 뒤에 풍선 3개. 상대 뒤로 돌아가 대시로 풍선을 터뜨리기!
// 풍선은 바라보는 반대쪽(등 뒤)에 있어서, 상대 쪽을 보고 있으면 지킬 수 있다. 60초 지나면 풍선 많은 사람 승리.
(() => {
  const U = Duo.U;
  const TIME = 60, MAXB = 3, BACK = 24, HIT = 27, BODY = 26;
  const BCOL = ['#7dd3fc', '#fda4af'];

  // 풍선 묶음 위치 = 몸 중심에서 바라보는 반대 방향으로 BACK만큼
  const bpos = (c) => ({ x: c.x - c.fx * BACK, y: c.y - c.fy * BACK });

  Duo.register({
    id: 'balloon',
    name: '풍선 터뜨리기',
    icon: '🎈',
    type: 'vs',
    desc: '등 뒤 풍선을 지키며 상대 뒤로 돌아가 대시로 펑! 앞에서 박으면 상대가 비틀. 풍선 3개 먼저 다 터뜨리면 승리',
    ctl: 'stick',
    btn: '대시',

    init() {
      return {
        time: TIME, b: [MAXB, MAXB], c: [U.newChar(0, 180, 380), U.newChar(1, 180, 100)],
        gift: null, giftT: 12, pops: [],
      };
    },

    update(st, inp, dt) {
      st.time -= dt;
      for (const p of [0, 1]) U.stepChar(st, st.c[p], inp[p], dt, 135, U.edge(st, inp, p, 'ac'));
      const [a, b] = st.c;
      // 풍선 터뜨리기: 대시 중인 몸이 상대 풍선에 닿으면 하나 펑
      for (const [x, y] of [[a, b], [b, a]]) {
        if (x.dash > 0 && y.inv <= 0 && st.b[y.p] > 0 && U.d2(x, bpos(y)) < HIT * HIT) {
          st.b[y.p]--;
          y.inv = 1.0;                  // 잠깐 무적 (연속으로 다 터지지 않게)
          x.dash = 0;
          const bp = bpos(y);
          st.pops.push({ x: bp.x, y: bp.y, p: y.p, t: 0.4 });
          U.fx(st, 'smash');
        }
      }
      // 몸끼리는 겹치지 않게 밀어냄 (앞에서 박으면 몸에 막혀 풍선까지 못 감)
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01;
      if (d < BODY) {
        const nx = dx / d, ny = dy / d, ov = (BODY - d) / 2;
        a.x = U.clamp(a.x - nx * ov, 14, Duo.W - 14); a.y = U.clamp(a.y - ny * ov, 14, Duo.H - 14);
        b.x = U.clamp(b.x + nx * ov, 14, Duo.W - 14); b.y = U.clamp(b.y + ny * ov, 14, Duo.H - 14);
        // 대시로 몸통을 박으면: 맞은 쪽은 0.6초 비틀(방향 고정), 박은 쪽은 대시 빨리 충전 → 뒤로 돌아갈 틈.
        // 둘 다 대시 중이면 서로 튕기기만.
        for (const [x, y] of [[a, b], [b, a]]) {
          if (x.dash > 0 && y.dash <= 0 && y.stun <= 0) {
            y.stun = 0.6; x.cd = Math.min(x.cd, 0.35);
            const kx = (y.x - x.x) / d, ky = (y.y - x.y) / d;
            y.x = U.clamp(y.x + kx * 18, 14, Duo.W - 14); y.y = U.clamp(y.y + ky * 18, 14, Duo.H - 14);
            U.fx(st, 'stun');
          }
        }
        if (a.dash > 0 || b.dash > 0) { a.dash = 0; b.dash = 0; U.fx(st, 'hit'); }
      }
      // 가끔 풍선 선물 (+1, 최대 3개)
      st.giftT -= dt;
      if (!st.gift && st.giftT <= 0) st.gift = { x: U.rand(40, Duo.W - 40), y: U.rand(150, Duo.H - 150), life: 7 };
      if (st.gift) {
        st.gift.life -= dt;
        if (st.gift.life <= 0) { st.gift = null; st.giftT = U.rand(10, 14); }
        else {
          for (const c of st.c) {
            if (st.b[c.p] < MAXB && U.d2(c, st.gift) < 22 * 22) {
              st.b[c.p]++; st.gift = null; st.giftT = U.rand(10, 14); U.fx(st, 'coin');
              break;
            }
          }
        }
      }
      st.pops = st.pops.filter((q) => (q.t -= dt) > 0);
      if (st.b[0] <= 0 || st.b[1] <= 0) { st.over = { w: st.b[0] <= 0 ? 1 : 0 }; return; }
      if (st.time <= 0) st.over = { w: st.b[0] === st.b[1] ? -1 : st.b[0] > st.b[1] ? 0 : 1 };
    },

    pack(st) {
      st.c.forEach(U.packChar);
      st.time = U.r1(st.time);
      if (st.gift) st.gift.life = U.r1(st.gift.life);
    },

    render(ctx, st, t) {
      U.floor(ctx, '#1b2440', '#1f2a4a');
      U.timeBar(ctx, st.time / TIME, '#f9a8d4');
      if (st.gift && !(st.gift.life < 2 && Math.floor(t * 8) % 2)) {
        const g = st.gift, bob = Math.sin(t * 4) * 3;
        ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(g.x, g.y + bob + 10); ctx.lineTo(g.x, g.y + 22); ctx.stroke();
        ctx.fillStyle = '#facc15';
        ctx.beginPath(); ctx.ellipse(g.x, g.y + bob, 9, 11, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.fillRect(g.x - 1.5, g.y + bob - 5, 3, 10); ctx.fillRect(g.x - 5, g.y + bob - 1.5, 10, 3);
      }
      for (const c of st.c) {
        const n = st.b[c.p];
        const bp = bpos(c);
        // 풍선 (등 뒤) — 무적 중엔 깜빡
        if (!(c.inv > 0 && Math.floor(t * 12) % 2)) {
          for (let i = 0; i < n; i++) {
            const spread = (i - (n - 1) / 2) * 0.9;
            // 묶음 방향에 수직으로 펼친다
            const px = -c.fy, py = c.fx;
            const x = bp.x + px * spread * 11 + Math.sin(t * 3 + i) * 1.5;
            const y = bp.y + py * spread * 11 + Math.cos(t * 3 + i) * 1.5;
            ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(x, y); ctx.stroke();
            ctx.fillStyle = BCOL[c.p];
            ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,.55)';
            ctx.beginPath(); ctx.arc(x - 3, y - 3, 2.5, 0, Math.PI * 2); ctx.fill();
          }
        }
        U.drawChar(ctx, c, t);
      }
      for (const q of st.pops) {
        const k = 1 - q.t / 0.4;
        ctx.strokeStyle = BCOL[q.p]; ctx.lineWidth = 3;
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4, r1 = 6 + k * 16, r2 = 10 + k * 24;
          ctx.beginPath(); ctx.moveTo(q.x + Math.cos(a) * r1, q.y + Math.sin(a) * r1); ctx.lineTo(q.x + Math.cos(a) * r2, q.y + Math.sin(a) * r2); ctx.stroke();
        }
      }
      U.pips(ctx, Duo.W / 2, 22, st.b[1], MAXB, BCOL[1]);
      U.pips(ctx, Duo.W / 2, Duo.H - 22, st.b[0], MAXB, BCOL[0]);
    },

    hud: (st, p) => `🎈 ${st.b[p]}개`,
    status(st, p) {
      const s = Math.ceil(Math.max(0, st.time));
      if (st.c[p].inv > 0) return '펑! 풍선이 터졌어요';
      if (st.c[p].stun > 0) return '비틀비틀… 뒤를 조심!';
      if (st.c[1 - p].stun > 0) return '지금! 뒤로 돌아가 대시!';
      if (st.b[p] === 1) return `${s}초 · 마지막 풍선! 상대를 보고 지켜요`;
      return `${s}초 · 상대 뒤로 돌아가 대시!`;
    },
  });
})();
