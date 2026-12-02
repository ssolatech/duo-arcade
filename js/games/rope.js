'use strict';
// [협동] 밧줄 탈출: 둘이 밧줄로 묶여 있다 (너무 멀어지면 서로 끌려감).
// 열쇠를 모두 모으면 문이 열리고, 둘 다 문 안에 들어가면 클리어.
// 톱날이 사람이나 밧줄에 닿으면 하트 -1. 하트가 다 떨어지거나 시간이 끝나면 실패.
(() => {
  const U = Duo.U;
  const ROPE = 110, HEARTS = 3, SAW_R = 13, DOOR_R = 30;

  function segDist2(p, a, b) {
    const vx = b.x - a.x, vy = b.y - a.y, l2 = vx * vx + vy * vy || 1;
    const k = U.clamp(((p.x - a.x) * vx + (p.y - a.y) * vy) / l2, 0, 1);
    const x = a.x + vx * k - p.x, y = a.y + vy * k - p.y;
    return x * x + y * y;
  }

  function build(stage) {
    // 문은 위쪽 또는 아래쪽 구석 (마주 앉은 둘 중 누구 쪽인지 판마다 번갈아)
    const top = stage % 2 === 0;
    const door = { x: U.rand(60, Duo.W - 60), y: top ? 48 : Duo.H - 48 };
    const saws = [];
    const n = Math.min(8, 2 + stage);
    for (let i = 0; i < n; i++) {
      const sp = 55 + Math.min(stage, 10) * 7;
      if (i % 2 === 0) {
        // 가로로 왕복 (가운데 시작 지점 줄은 피한다)
        let y; do { y = U.rand(90, Duo.H - 90); } while (Math.abs(y - Duo.H / 2) < 45);
        saws.push({ x: U.rand(30, Duo.W - 30), y, a: 30, b: Duo.W - 30, ax: 'x', v: sp * (Math.random() < 0.5 ? 1 : -1) });
      } else {
        let x; do { x = U.rand(40, Duo.W - 40); } while (Math.abs(x - Duo.W / 2) < 50);
        saws.push({ x, y: U.rand(80, Duo.H - 80), a: 80, b: Duo.H - 80, ax: 'y', v: sp * (Math.random() < 0.5 ? 1 : -1) });
      }
    }
    const keys = [];
    const nk = Math.min(6, 3 + Math.floor(stage / 3));
    for (let i = 0; i < nk; i++) {
      let k, tries = 0;
      do {
        k = { x: U.rand(30, Duo.W - 30), y: U.rand(40, Duo.H - 40) };
        tries++;
      } while (tries < 50 && (U.d2(k, door) < 80 * 80 || U.d2(k, { x: Duo.W / 2, y: Duo.H / 2 }) < 60 * 60 || keys.some((o) => U.d2(o, k) < 95 * 95)));
      keys.push(k);
    }
    return { door, saws, keys, nk };
  }

  Duo.register({
    id: 'rope',
    name: '밧줄 탈출',
    icon: '🔗',
    type: 'coop',
    desc: '둘이 밧줄로 묶여 있어요! 열쇠를 다 모아 문으로 같이 탈출. 톱날은 밧줄에 닿아도 아파요',
    ctl: 'stick',
    btn: '대시',

    init(opts) {
      const stage = opts.stage || 1;
      const lv = build(stage);
      const c = [U.newChar(0, 160, 255), U.newChar(1, 200, 225)];
      c[0].inv = c[1].inv = 2;            // 시작하자마자 맞지 않게
      const time = 18 + lv.nk * 6;
      return { stage, c, ...lv, got: 0, hearts: HEARTS, time, max: time, hitT: 0, tight: 0, inDoor: [0, 0] };
    },

    update(st, inp, dt) {
      st.time -= dt;
      st.hitT = Math.max(0, st.hitT - dt);
      for (const p of [0, 1]) U.stepChar(st, st.c[p], inp[p], dt, 130, U.edge(st, inp, p, 'ac'));
      // 밧줄: 최대 길이를 넘으면 넘친 만큼 서로 반씩 끌어당긴다 → 한 명이 가면 다른 한 명이 끌려옴
      const [a, b] = st.c;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01;
      st.tight = d > ROPE * 0.92 ? 1 : 0;
      if (d > ROPE) {
        const ex = (d - ROPE) / 2, nx = dx / d, ny = dy / d;
        a.x = U.clamp(a.x + nx * ex, 14, Duo.W - 14); a.y = U.clamp(a.y + ny * ex, 14, Duo.H - 14);
        b.x = U.clamp(b.x - nx * ex, 14, Duo.W - 14); b.y = U.clamp(b.y - ny * ex, 14, Duo.H - 14);
      }
      // 톱날 이동
      for (const s of st.saws) {
        s[s.ax] += s.v * dt;
        if (s[s.ax] < s.a) { s[s.ax] = s.a; s.v = Math.abs(s.v); }
        if (s[s.ax] > s.b) { s[s.ax] = s.b; s.v = -Math.abs(s.v); }
      }
      // 맞았는지 (사람 또는 밧줄). 맞으면 둘 다 잠깐 무적
      if (a.inv <= 0 && b.inv <= 0) {
        for (const s of st.saws) {
          const body = st.c.some((c) => U.d2(c, s) < (SAW_R + 11) ** 2);
          const rope = segDist2(s, a, b) < (SAW_R + 2) ** 2;
          if (body || rope) {
            st.hearts--;
            st.hitT = 0.5;
            a.inv = b.inv = 1.6;
            U.fx(st, rope && !body ? 'bad' : 'stun');
            break;
          }
        }
      }
      if (st.hearts <= 0) { st.over = { clear: false }; return; }
      // 열쇠
      for (let i = st.keys.length - 1; i >= 0; i--) {
        if (st.c.some((c) => U.d2(c, st.keys[i]) < 22 * 22)) {
          st.keys.splice(i, 1); st.got++;
          U.fx(st, st.keys.length ? 'coin' : 'big');
        }
      }
      // 문: 열쇠를 다 모았으면 열림. 둘 다 안에 있으면 탈출!
      st.inDoor = st.c.map((c) => (U.d2(c, st.door) < DOOR_R * DOOR_R ? 1 : 0));
      if (!st.keys.length && st.inDoor[0] && st.inDoor[1]) { st.over = { clear: true }; return; }
      if (st.time <= 0) st.over = { clear: false };
    },

    pack(st) {
      st.c.forEach(U.packChar);
      st.saws.forEach((s) => { s.x = U.r1(s.x); s.y = U.r1(s.y); });
      st.time = U.r1(st.time);
    },

    render(ctx, st, t) {
      U.floor(ctx, '#20251c', '#252b20');
      U.timeBar(ctx, st.time / st.max, '#a3e635');
      if (st.hitT > 0) { ctx.fillStyle = `rgba(239,68,68,${st.hitT * 0.4})`; ctx.fillRect(0, 0, Duo.W, Duo.H); }
      // 문
      const open = !st.keys.length;
      const dr = st.door;
      ctx.fillStyle = open ? 'rgba(74,222,128,.18)' : 'rgba(0,0,0,.25)';
      ctx.beginPath(); ctx.arc(dr.x, dr.y, DOOR_R + (open ? Math.sin(t * 5) * 3 : 0), 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = open ? '#4ade80' : '#6b7280'; ctx.lineWidth = 4;
      ctx.setLineDash(open ? [] : [6, 6]);
      ctx.beginPath(); ctx.arc(dr.x, dr.y, DOOR_R, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      if (!open) {
        // 자물쇠 (참가자 화면에서도 똑바로 보이게)
        ctx.save(); ctx.translate(dr.x, dr.y); if (Duo.flipped) ctx.rotate(Math.PI);
        ctx.strokeStyle = '#9ca3af'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, -4, 6, Math.PI, 0); ctx.stroke();
        ctx.fillStyle = '#9ca3af'; ctx.fillRect(-8, -4, 16, 12);
        ctx.restore();
      } else {
        for (let i = 0; i < 2; i++) U.drawStar(ctx, dr.x + Math.cos(t * 2 + i * Math.PI) * 18, dr.y + Math.sin(t * 2 + i * Math.PI) * 18, 4, '#bbf7d0', t * 3);
      }
      // 열쇠
      for (const k of st.keys) {
        const y = k.y + Math.sin(t * 4 + k.x) * 2;
        ctx.save(); ctx.translate(k.x, y); ctx.rotate(Math.sin(t * 2 + k.y) * 0.3);
        ctx.strokeStyle = '#facc15'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(-5, 0, 5, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#facc15';
        ctx.fillRect(0, -1.5, 12, 3); ctx.fillRect(8, 1, 2.5, 4); ctx.fillRect(4, 1, 2.5, 3);
        ctx.restore();
      }
      // 톱날 (이동 경로는 희미하게)
      for (const s of st.saws) {
        ctx.strokeStyle = 'rgba(255,255,255,.06)'; ctx.lineWidth = 2;
        ctx.beginPath();
        if (s.ax === 'x') { ctx.moveTo(s.a, s.y); ctx.lineTo(s.b, s.y); } else { ctx.moveTo(s.x, s.a); ctx.lineTo(s.x, s.b); }
        ctx.stroke();
        ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(t * 10 * Math.sign(s.v || 1));
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        for (let i = 0; i < 16; i++) { const r = i % 2 ? SAW_R * 0.72 : SAW_R; const a = (i * Math.PI) / 8; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#475569'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      // 밧줄: 느슨하면 아래로 처지고, 팽팽하면 곧게 + 빨갛게
      const [a, b] = st.c;
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      const sag = Math.max(0, ROPE - d) * 0.35;
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 + sag * (Duo.flipped ? -1 : 1);
      ctx.strokeStyle = st.tight ? '#fca5a5' : '#c8a165'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(mx, my, b.x, b.y); ctx.stroke();
      for (const c of st.c) U.drawChar(ctx, c, t);
      // 하트 (양쪽 가장자리에 같은 표시)
      U.pips(ctx, Duo.W / 2, 22, st.hearts, HEARTS, '#f43f5e');
      U.pips(ctx, Duo.W / 2, Duo.H - 22, st.hearts, HEARTS, '#f43f5e');
    },

    hud: (st) => `${st.stage}판 · 🔑 ${st.got}/${st.nk} · ❤️ ${st.hearts}`,
    status(st, p) {
      const s = Math.ceil(Math.max(0, st.time));
      if (st.keys.length) return `${s}초 · 열쇠 ${st.keys.length}개 남았어요`;
      if (st.inDoor[p] && !st.inDoor[1 - p]) return `${s}초 · 친구도 문으로!`;
      return `${s}초 · 문이 열렸어요! 둘 다 들어가기`;
    },
  });
})();
