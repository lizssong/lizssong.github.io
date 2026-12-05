/* ============================================================
   북플립 주니어 · 10초 애니메이션 (프롬왓 방식)
   - 시간 t(0~10초)를 받아 그 순간을 그리는 draw(t) + window.seek(t)
   - 외부 라이브러리 없이 내장 Canvas 2D만 사용 (CDN 실패 영향 0)
   - ▶/⏸ 버튼과 시간 슬라이더로 아이가 장면을 직접 탐구
   ============================================================ */
(function () {
  "use strict";

  const DUR = 10;                     // 전체 길이(초)
  const FONT = '"Pretendard","Apple SD Gothic Neo","Noto Sans KR",sans-serif';

  /* ---------- 작은 도구들 ---------- */
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, p) => a + (b - a) * p;
  const prog = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
  const easeOut = (p) => 1 - Math.pow(1 - p, 3);
  const easeInOut = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
  const easeBack = (p) => 1 + 2.2 * Math.pow(p - 1, 3) + 1.4 * Math.pow(p - 1, 2);

  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }
  function pill(ctx, x, y, w, h, fill, text, color, size, weight) {
    roundRect(ctx, x, y, w, h, h / 2);
    ctx.fillStyle = fill;
    ctx.fill();
    if (text) {
      ctx.fillStyle = color || "#4A3728";
      ctx.font = (weight || 800) + " " + (size || 11) + "px " + FONT;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, x + w / 2, y + h / 2 + 0.5);
    }
  }
  function spark(ctx, x, y, r, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = color || "#FFFFFF";
    ctx.lineWidth = Math.max(1, r * 0.22);
    ctx.lineCap = "round";
    for (let i = 0; i < 4; i++) {
      const a = (Math.PI / 2) * i;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.35, Math.sin(a) * r * 0.35);
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.stroke();
    }
    ctx.restore();
  }
  function phase(ctx, label, w, alpha) {
    if (!label) return;
    ctx.save();
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.font = "800 11px " + FONT;
    const tw = ctx.measureText(label).width;
    pill(ctx, 10, 10, twin(tw), 22, "rgba(255,255,255,.86)", label, "#4A3728", 11);
    ctx.restore();
    function twin(t) { return t + 22; }
  }

  /* ---------- 1일차 · 빛의 산란 ---------- */
  function sceneSky(ctx, w, h, t) {
    const scatter = easeOut(prog(t, 2.6, 6.5));
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, `rgb(${lerp(176, 84, scatter)},${lerp(214, 154, scatter)},${lerp(246, 226, scatter)})`);
    g.addColorStop(1, `rgb(${lerp(224, 196, scatter)},${lerp(240, 226, scatter)},${lerp(252, 248, scatter)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // 해
    const sx = w * 0.85, sy = h * 0.2, sr = h * 0.085;
    const pulse = 1 + Math.sin(t * 2.2) * 0.04;
    ctx.save();
    ctx.globalAlpha = 0.55;
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI / 4) * i + t * 0.25;
      ctx.beginPath();
      ctx.moveTo(sx + Math.cos(a) * sr * 1.35 * pulse, sy + Math.sin(a) * sr * 1.35 * pulse);
      ctx.lineTo(sx + Math.cos(a) * sr * 1.85 * pulse, sy + Math.sin(a) * sr * 1.85 * pulse);
      ctx.lineWidth = Math.max(2, h * 0.018);
      ctx.lineCap = "round";
      ctx.strokeStyle = "#FFD469";
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(sx, sy, sr * pulse, 0, Math.PI * 2);
    ctx.fillStyle = "#FFD469";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(sx - sr * 0.2, sy - sr * 0.2, sr * 0.55, 0, Math.PI * 2);
    ctx.fillStyle = "#FFE49A";
    ctx.fill();
    ctx.restore();

    // 공기 알갱이(충돌 지점)
    const hx = w * 0.42, hy = h * 0.54;
    const hit = prog(t, 2.3, 2.9);

    // 햇빛 줄기 (7색)
    const beam = easeOut(prog(t, 0.3, 2.4));
    if (beam > 0) {
      const ex = lerp(sx, hx, beam), ey = lerp(sy, hy, beam);
      const colors = ["#E8483C", "#F08A33", "#F2C744", "#4FAF5A", "#3B7DD8", "#4B4FB0", "#8E54B5"];
      colors.forEach((c, i) => {
        const off = (i - 3) * h * 0.012;
        ctx.beginPath();
        ctx.moveTo(sx + off * 0.4, sy + off * 0.4);
        ctx.lineTo(ex + off, ey + off);
        ctx.strokeStyle = c;
        ctx.globalAlpha = 0.75;
        ctx.lineWidth = Math.max(1.6, h * 0.009);
        ctx.lineCap = "round";
        ctx.stroke();
      });
      ctx.globalAlpha = 1;
    }

    // 알갱이
    ctx.save();
    ctx.beginPath();
    ctx.arc(hx, hy, h * 0.052, 0, Math.PI * 2);
    ctx.fillStyle = "#FFFFFF";
    ctx.globalAlpha = 0.92;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "#8FB6D8";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // 충돌 섬광
    if (hit > 0 && hit < 1) {
      ctx.save();
      ctx.globalAlpha = (1 - hit) * 0.9;
      ctx.beginPath();
      ctx.arc(hx, hy, h * 0.05 + easeOut(hit) * h * 0.16, 0, Math.PI * 2);
      ctx.strokeStyle = "#FFE27A";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }

    // 파란빛 산란
    const sOut = prog(t, 2.6, 6.2);
    if (sOut > 0) {
      const N = 16;
      for (let i = 0; i < N; i++) {
        const a = (Math.PI * 2 * i) / N + 0.18;
        const len = easeOut(clamp(sOut * 1.15 - i * 0.012, 0, 1)) * h * (0.3 + (i % 3) * 0.07);
        const drift = Math.sin(t * 1.4 + i) * h * 0.006 * sOut;
        const x1 = hx + Math.cos(a) * (h * 0.05), y1 = hy + Math.sin(a) * (h * 0.05);
        const x2 = hx + Math.cos(a) * (h * 0.05 + len), y2 = hy + Math.sin(a) * (h * 0.05 + len) + drift;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.strokeStyle = "#2E6FBE";
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = Math.max(1.4, h * 0.008);
        ctx.lineCap = "round";
        ctx.stroke();
        ctx.globalAlpha = 0.95;
        ctx.beginPath();
        ctx.arc(x2, y2, Math.max(1.6, h * 0.011), 0, Math.PI * 2);
        ctx.fillStyle = "#2E6FBE";
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // 풍경
    ctx.beginPath();
    ctx.moveTo(0, h * 0.86);
    ctx.quadraticCurveTo(w * 0.3, h * 0.78, w * 0.55, h * 0.85);
    ctx.quadraticCurveTo(w * 0.8, h * 0.92, w, h * 0.84);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fillStyle = "#8FC98F";
    ctx.fill();

    // 여우가 손을 흔들어요
    const wave = Math.sin(t * 6) * 0.5 + 0.5;
    const fx = w * 0.13, fy = h * 0.86;
    ctx.save();
    ctx.translate(fx, fy);
    ctx.fillStyle = "#F09550";
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.02, h * 0.05, h * 0.06, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -h * 0.1, h * 0.045, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FFF6E6";
    ctx.beginPath();
    ctx.arc(0, -h * 0.085, h * 0.026, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#4A3728";
    ctx.beginPath();
    ctx.arc(-h * 0.016, -h * 0.108, h * 0.006, 0, Math.PI * 2);
    ctx.arc(h * 0.016, -h * 0.108, h * 0.006, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#F09550";
    ctx.lineWidth = h * 0.015;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(h * 0.04, -h * 0.03);
    ctx.lineTo(h * 0.075, -h * (0.055 + wave * 0.03));
    ctx.stroke();
    ctx.restore();

    const label = t < 2.4 ? "① 햇빛이 내려와요" : t < 2.9 ? "② 알갱이와 부딪혀요!" : "③ 파란빛만 사방으로!";
    phase(ctx, label, w);
  }

  /* ---------- 2일차 · 피자 분수 ---------- */
  function scenePizza(ctx, w, h, t) {
    ctx.fillStyle = "#FFF0D8";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#E8C79B";
    ctx.fillRect(0, h * 0.84, w, h * 0.16);

    const pr = h * 0.27;
    const cx = w * 0.5, cy = h * 0.4;
    const cut = prog(t, 0.3, 1.6);
    const move = easeInOut(prog(t, 2.0, 5.0));
    const slots = [0.15, 0.38, 0.61, 0.84].map((f) => [w * f, h * 0.56]);

    // 큰 접시 (피자가 통째로 있을 때)
    if (move < 0.7) {
      ctx.save();
      ctx.globalAlpha = 1 - move * 1.3;
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.ellipse(cx, cy + pr * 0.66, pr * 1.04, pr * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // 조각마다 작은 접시
    if (move > 0.3) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (move - 0.3) * 3);
      ctx.fillStyle = "#FFFFFF";
      slots.forEach(([x, y]) => {
        ctx.beginPath();
        ctx.ellipse(x, y + 8, pr * 0.66, pr * 0.16, 0, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }

    for (let i = 0; i < 4; i++) {
      const a0 = lerp(-Math.PI / 2 + (Math.PI / 2) * i, -Math.PI * 0.75, move);
      const g = cut * 0.03;
      const [tx, ty] = slots[i];
      const x = lerp(cx, tx, move);
      const y = lerp(cy, ty, move) - Math.sin(move * Math.PI) * h * 0.16;
      const sc = lerp(1, 0.8, move);
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(sc, sc);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, pr, a0 + g, a0 + Math.PI / 2 - g);
      ctx.closePath();
      ctx.fillStyle = "#E8B368";
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, pr * 0.86, a0 + g, a0 + Math.PI / 2 - g);
      ctx.closePath();
      ctx.fillStyle = "#F6D98F";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, pr * 0.94, a0 + g, a0 + Math.PI / 2 - g);
      ctx.strokeStyle = "#D9A15B";
      ctx.lineWidth = pr * 0.1;
      ctx.stroke();
      const ca = a0 + Math.PI / 4;
      ctx.beginPath();
      ctx.arc(Math.cos(ca) * pr * 0.5, Math.sin(ca) * pr * 0.5, pr * 0.11, 0, Math.PI * 2);
      ctx.fillStyle = "#D9503F";
      ctx.fill();
      ctx.restore();
    }

    // 1/4 라벨
    const lab = prog(t, 5.1, 6.1);
    if (lab > 0) {
      ctx.save();
      ctx.globalAlpha = lab;
      slots.forEach(([x, y], i) => {
        const bob = Math.sin(t * 3 + i) * h * 0.01;
        pill(ctx, x - 25, y - pr * 0.95 + bob, 50, 21, "rgba(255,255,255,.96)", "1/4", "#EF7B45", 12);
      });
      ctx.restore();
    }

    const note = prog(t, 6.3, 7.4);
    if (note > 0) {
      ctx.save();
      ctx.globalAlpha = note;
      ctx.font = "800 12px " + FONT;
      ctx.textAlign = "center";
      ctx.fillStyle = "#8A5A2B";
      ctx.fillText("한 판 ÷ 4명 = 한 사람 1/4판", w * 0.5, h * 0.95);
      ctx.restore();
    }

    const label = t < 1.8 ? "① 피자를 네 조각으로" : t < 5.1 ? "② 넷이 똑같이 나눠요" : "③ 한 사람 몫은 1/4판!";
    phase(ctx, label, w);
  }

  /* ---------- 3일차 · AI는 어떻게 말을 배울까 ---------- */
  function sceneAI(ctx, w, h, t) {
    ctx.fillStyle = "#E7F5EF";
    ctx.fillRect(0, 0, w, h);
    // 배경 장식
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = "#9FC9BE";
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(w * (0.12 + i * 0.07), h * (0.2 + i * 0.22), 12 + i * 6, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // 로봇
    const bx = w * 0.7, by = h * 0.52, bw = w * 0.19, bh = h * 0.5;
    ctx.strokeStyle = "#B9CBDD";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(bx - bw / 2 + 4, by);
    ctx.lineTo(bx - bw * 0.74, by + Math.sin(t * 3) * h * 0.02);
    ctx.moveTo(bx + bw / 2 - 4, by);
    ctx.lineTo(bx + bw * 0.74, by - Math.sin(t * 3) * h * 0.02);
    ctx.stroke();
    roundRect(ctx, bx - bw / 2, by - bh / 2, bw, bh, bh * 0.2);
    ctx.fillStyle = "#FBFDFF";
    ctx.fill();
    ctx.strokeStyle = "#B9CBDD";
    ctx.lineWidth = 2;
    ctx.stroke();
    roundRect(ctx, bx - bw * 0.36, by - bh * 0.26, bw * 0.72, bh * 0.38, bh * 0.1);
    ctx.fillStyle = "#2F3E52";
    ctx.fill();
    const blink = Math.sin(t * 1.7) > 0.96 ? 0.12 : 1;
    ctx.fillStyle = "#8FE3C6";
    ctx.beginPath();
    ctx.ellipse(bx - bw * 0.15, by - bh * 0.1, bw * 0.055, bw * 0.055 * blink, 0, 0, Math.PI * 2);
    ctx.ellipse(bx + bw * 0.15, by - bh * 0.1, bw * 0.055, bw * 0.055 * blink, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#B9CBDD";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bx, by - bh / 2);
    ctx.lineTo(bx, by - bh / 2 - h * 0.055);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(bx, by - bh / 2 - h * 0.065, h * 0.02 + Math.sin(t * 4) * 1, 0, Math.PI * 2);
    ctx.fillStyle = "#FFD469";
    ctx.fill();

    // 낱말 상자
    ctx.save();
    for (let i = 0; i < 3; i++) {
      roundRect(ctx, w * 0.02 + i * 3, h * (0.14 - i * 0.015), w * 0.11, h * 0.16, 6);
      ctx.fillStyle = i === 2 ? "#FFFFFF" : "#EAF4F0";
      ctx.fill();
      ctx.strokeStyle = "#C7DCD6";
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    ctx.font = "800 9px " + FONT;
    ctx.fillStyle = "#7FA79C";
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillText("낱말", w * 0.08, h * 0.22);
    ctx.fillText("상자", w * 0.08, h * 0.28);
    ctx.restore();

    // 낱말 칩이 끊임없이 날아가요
    const words = ["안녕", "오늘", "날씨", "좋아", "친구", "또", "빛", "하늘"];
    for (let k = 0; k < 10; k++) {
      const local = ((t * 1.05 + k * 0.62) % 7.2);
      const p = local / 1.5;
      if (p < 0 || p > 1) continue;
      const i = k % words.length;
      const e = easeInOut(p);
      const x0 = w * 0.02, y0 = h * (0.16 + (i % 4) * 0.17);
      const x = lerp(x0, bx - bw * 0.55, e);
      const y = lerp(y0, by - bh * 0.08, e) - Math.sin(p * Math.PI) * h * 0.05;
      ctx.save();
      ctx.globalAlpha = Math.min(1, p * 3) * (1 - Math.max(0, p - 0.85) * 6.7);
      ctx.font = "800 11px " + FONT;
      const tw = ctx.measureText(words[i]).width;
      pill(ctx, x, y - 10, tw + 18, 20, "#FFFFFF", words[i], "#2C6A5F", 11);
      ctx.restore();
    }

    // 다음 말 후보 막대
    const bars = prog(t, 3.4, 4.6);
    if (bars > 0) {
      const cx = w * 0.08, cy = h * 0.62;
      const items = [["안녕", 0.62], ["오늘", 0.24], ["날씨", 0.14]];
      ctx.save();
      ctx.globalAlpha = Math.min(1, bars * 1.6);
      ctx.font = "800 10px " + FONT;
      ctx.fillStyle = "#3E6B62";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("다음에 올 말?", cx, cy - 24);
      items.forEach(([label, v], i) => {
        const y = cy - 8 + i * 20;
        const grow = easeOut(prog(t, 3.6 + i * 0.15, 4.9 + i * 0.15));
        roundRect(ctx, cx + 34, y, Math.max(2, w * 0.22 * v * grow), 12, 6);
        ctx.fillStyle = i === 0 ? "#2E6FBE" : "#A9C8C3";
        ctx.fill();
        ctx.fillStyle = "#3E6B62";
        ctx.fillText(label, cx, y + 10);
      });
      ctx.restore();
    }

    // 로봇이 말해요
    const say = prog(t, 6.4, 7.4);
    if (say > 0) {
      const s2 = easeBack(say);
      ctx.save();
      ctx.translate(bx - bw * 0.9, by - bh * 0.5);
      ctx.scale(s2, s2);
      ctx.font = "800 15px " + FONT;
      const tw = ctx.measureText("안녕!").width + 26;
      roundRect(ctx, -tw, -16, tw, 32, 14);
      ctx.fillStyle = "#1E4B46";
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(10, 4);
      ctx.lineTo(-4, 10);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#DFF3EA";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("안녕!", -tw / 2, 1);
      ctx.restore();
      if (t > 7.2) spark(ctx, bx + bw * 0.55, by - bh * 0.55, h * 0.05, "#E8B93F");
    }

    const label = t < 3.4 ? "① 낱말을 잔뜩 읽어요" : t < 6.4 ? "② 다음 말을 골라요" : "③ 짝이 맞는 말을 말해요!";
    phase(ctx, label, w);
  }

  /* ---------- 4일차 · 겨울잠 ---------- */
  function sceneWinter(ctx, w, h, t) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#BFD8F2");
    g.addColorStop(1, "#EDF5FC");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // 먼 산
    ctx.fillStyle = "#DCEAF8";
    ctx.beginPath();
    ctx.moveTo(0, h * 0.58);
    ctx.lineTo(w * 0.22, h * 0.34);
    ctx.lineTo(w * 0.4, h * 0.58);
    ctx.lineTo(w * 0.62, h * 0.38);
    ctx.lineTo(w * 0.9, h * 0.58);
    ctx.lineTo(w, h * 0.5);
    ctx.lineTo(w, h * 0.68);
    ctx.lineTo(0, h * 0.68);
    ctx.closePath();
    ctx.fill();

    // 구름
    ctx.fillStyle = "rgba(255,255,255,.85)";
    [[0.18, 0.16, 1], [0.5, 0.1, 0.8], [0.86, 0.18, 0.7]].forEach(([cx, cy, sc]) => {
      ctx.beginPath();
      ctx.ellipse(w * cx, h * cy, h * 0.07 * sc, h * 0.035 * sc, 0, 0, Math.PI * 2);
      ctx.ellipse(w * cx + h * 0.05 * sc, h * cy + h * 0.008 * sc, h * 0.05 * sc, h * 0.028 * sc, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    // 눈
    for (let i = 0; i < 30; i++) {
      const x = ((i * 97) % w);
      const y = ((t * (22 + (i % 5) * 8) + i * 53) % (h * 0.7));
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.arc(x, y, 1.4 + (i % 3) * 0.8, 0, Math.PI * 2);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 눈밭
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.moveTo(0, h * 0.66);
    ctx.quadraticCurveTo(w * 0.3, h * 0.6, w * 0.6, h * 0.66);
    ctx.quadraticCurveTo(w * 0.85, h * 0.7, w, h * 0.64);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // 나무
    [[0.07, 0.68], [0.95, 0.68]].forEach(([fx, fy]) => {
      ctx.fillStyle = "#2F6B5B";
      ctx.beginPath();
      ctx.moveTo(w * fx, h * (fy - 0.3));
      ctx.lineTo(w * fx - h * 0.1, h * fy);
      ctx.lineTo(w * fx + h * 0.1, h * fy);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.moveTo(w * fx, h * (fy - 0.3));
      ctx.lineTo(w * fx - h * 0.055, h * (fy - 0.16));
      ctx.lineTo(w * fx + h * 0.055, h * (fy - 0.16));
      ctx.closePath();
      ctx.fill();
    });

    // 굴 (반원 동굴)
    const bx = w * 0.64, by = h * 0.84, brw = w * 0.145, brh = h * 0.17;
    ctx.fillStyle = "#7B5334";
    ctx.beginPath();
    ctx.moveTo(bx - brw, by);
    ctx.arc(bx, by, brw, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#4A3020";
    ctx.beginPath();
    ctx.moveTo(bx - brw * 0.78, by);
    ctx.arc(bx, by, brw * 0.78, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    // 눈 더미
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.ellipse(bx, by - brh * 0.02, brw * 1.05, h * 0.03, 0, 0, Math.PI * 2);
    ctx.fill();

    // 동물들이 굴로 걸어가요
    const walk = easeInOut(prog(t, 0.5, 3.4));
    const sleep = prog(t, 3.8, 5.2);
    const animals = [
      { x0: 0.1, y0: 0.72, c: "#A57B55", r: 0.06, i: 0 },
      { x0: 0.22, y0: 0.68, c: "#C58B58", r: 0.042, i: 1 },
      { x0: 0.3, y0: 0.75, c: "#7FA86A", r: 0.036, i: 2 }
    ];
    animals.forEach((a) => {
      const tx = bx - brw * 0.34 + a.i * brw * 0.3;
      const ty = by - h * 0.02;
      const x = lerp(w * a.x0, tx, walk);
      const y = lerp(h * a.y0, ty, walk) + Math.abs(Math.sin(walk * Math.PI * 3 + a.i)) * h * 0.013 * (1 - walk);
      const rr = h * a.r * (1 - sleep * 0.22);
      ctx.save();
      ctx.translate(x, y);
      if (sleep > 0) ctx.rotate(sleep * 0.25 * (a.i % 2 ? -1 : 1));
      ctx.fillStyle = a.c;
      ctx.beginPath();
      ctx.ellipse(0, 0, rr * 1.35, rr, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(rr * 1.1, -rr * 0.4, rr * 0.62, 0, Math.PI * 2);
      ctx.fill();
      // 귀
      ctx.beginPath();
      ctx.arc(rr * 0.95, -rr * 0.95, rr * 0.22, 0, Math.PI * 2);
      ctx.arc(rr * 1.28, -rr * 0.95, rr * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#4A3728";
      ctx.lineWidth = 1.6;
      if (sleep > 0.4) {
        ctx.beginPath();
        ctx.arc(rr * 1.1, -rr * 0.4, rr * 0.2, 0.2, Math.PI - 0.2);
        ctx.stroke();
      } else {
        ctx.fillStyle = "#4A3728";
        ctx.beginPath();
        ctx.arc(rr * 1.2, -rr * 0.48, rr * 0.08, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });

    // zzz
    if (t > 4.6) {
      ctx.save();
      ctx.font = "800 14px " + FONT;
      ctx.fillStyle = "rgba(74,55,40,.8)";
      for (let i = 0; i < 3; i++) {
        const p = ((t - 4.6 + i * 0.6) % 2.4) / 2.4;
        ctx.globalAlpha = (1 - p) * 0.9;
        ctx.fillText("z", bx + brw * 0.3 + p * w * 0.05, by - h * 0.16 - p * h * 0.16);
      }
      ctx.restore();
    }

    // 눈사람
    ctx.save();
    ctx.translate(w * 0.2, h * 0.76);
    ctx.fillStyle = "#FFFFFF";
    ctx.strokeStyle = "#D8E6F2";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, h * 0.06, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -h * 0.1, h * 0.042, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -h * 0.158, h * 0.03, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#4A3728";
    ctx.beginPath();
    ctx.arc(-h * 0.012, -h * 0.165, h * 0.005, 0, Math.PI * 2);
    ctx.arc(h * 0.012, -h * 0.165, h * 0.005, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.158);
    ctx.lineTo(h * 0.028, -h * 0.152);
    ctx.lineTo(0, -h * 0.148);
    ctx.closePath();
    ctx.fillStyle = "#EF7B45";
    ctx.fill();
    ctx.restore();

    // 체온계
    const temp = lerp(1, 0.42, prog(t, 0.3, 3.2));
    ctx.save();
    ctx.translate(w * 0.035, h * 0.2);
    roundRect(ctx, 0, 0, 9, h * 0.3, 4.5);
    ctx.fillStyle = "rgba(255,255,255,.92)";
    ctx.fill();
    roundRect(ctx, 1.6, h * 0.3 * (1 - temp) + 1, 5.8, h * 0.3 * temp - 1, 2.9);
    ctx.fillStyle = "#E4572E";
    ctx.fill();
    ctx.restore();

    const label = t < 3.4 ? "① 겨울이 오면 몸이 차가워져요" : t < 4.6 ? "② 굴 속으로 들어가요" : "③ 잠을 자며 겨울을 나요";
    phase(ctx, label, w);
  }

  /* ---------- 5일차 · 편의점 진열 ---------- */
  function sceneStore(ctx, w, h, t) {
    ctx.fillStyle = "#FFF7E8";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#EBD6B6";
    ctx.fillRect(0, h * 0.86, w, h * 0.14);

    // 진열장
    const sx = w * 0.3, sy = h * 0.12, sw = w * 0.34, sh = h * 0.68;
    roundRect(ctx, sx, sy, sw, sh, 8);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = "#E2CDAB";
    ctx.lineWidth = 2;
    ctx.stroke();
    for (let r = 0; r < 3; r++) {
      const yy = sy + sh * (0.28 + r * 0.24);
      ctx.fillStyle = "#F5E7D0";
      ctx.fillRect(sx, yy, sw, 4);
      for (let i = 0; i < 6; i++) {
        const bw = sw * 0.1, bh = sh * 0.13;
        const x = sx + sw * 0.06 + i * sw * 0.15;
        ctx.fillStyle = ["#EF7B45", "#4E9B87", "#E8C24B", "#6E9AD6", "#D96A8A", "#8BC07A"][(i + r) % 6];
        roundRect(ctx, x, yy - bh - 2, bw, bh, 3);
        ctx.fill();
      }
    }

    // 냉장고
    const fx = w * 0.7, fy = h * 0.12, fw = w * 0.16, fh = h * 0.68;
    roundRect(ctx, fx, fy, fw, fh, 8);
    ctx.fillStyle = "#E4F1F7";
    ctx.fill();
    ctx.strokeStyle = "#BFD8E4";
    ctx.stroke();
    [[0.42, "#6E9AD6"], [0.64, "#EF7B45"]].forEach(([py, c]) => {
      roundRect(ctx, fx + fw * 0.24, fy + fh * py, fw * 0.22, fh * 0.15, 4);
      ctx.fillStyle = c;
      ctx.fill();
    });

    // 우유(안쪽 끝) + 눈높이 표시
    const milkX = sx + sw * 0.86, milkY = sy + sh * 0.34;
    roundRect(ctx, milkX - 6, milkY - 8, 12, 26, 3);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = "#C9D8E4";
    ctx.stroke();

    const eye = prog(t, 6.8, 7.8);
    if (eye > 0) {
      ctx.save();
      ctx.globalAlpha = 0.35 + Math.sin(t * 5) * 0.15;
      ctx.beginPath();
      ctx.arc(milkX, milkY + 4, h * 0.075, 0, Math.PI * 2);
      ctx.fillStyle = "#FFD469";
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = eye;
      ctx.setLineDash([4, 5]);
      ctx.strokeStyle = "#EF7B45";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(sx - 10, sy + sh * 0.34);
      ctx.lineTo(w * 0.99, sy + sh * 0.34);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = "800 10px " + FONT;
      ctx.fillStyle = "#C25A2E";
      ctx.textAlign = "right";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("손님 눈높이", w * 0.975, sy + sh * 0.34 - 7);
      ctx.restore();
    }

    // 손님 동선 (바닥을 따라)
    const path = easeInOut(prog(t, 0.9, 6.2));
    const pts = [[w * 0.04, h * 0.93], [w * 0.2, h * 0.93], [w * 0.42, h * 0.93], [w * 0.6, h * 0.93]];
    const segs = pts.length - 1;
    const total = path * segs;
    ctx.save();
    ctx.setLineDash([7, 7]);
    ctx.lineDashOffset = -t * 16;
    ctx.strokeStyle = "#2E6FBE";
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i <= segs; i++) {
      const p = clamp(total - (i - 1), 0, 1);
      if (p <= 0) break;
      ctx.lineTo(lerp(pts[i - 1][0], pts[i][0], p), lerp(pts[i - 1][1], pts[i][1], p));
    }
    ctx.stroke();
    ctx.restore();

    // 손님
    const si = Math.min(segs - 1, Math.floor(total));
    const sp = total - si;
    const cx = lerp(pts[si][0], pts[si + 1][0], sp);
    const cy = lerp(pts[si][1], pts[si + 1][1], sp);
    const step = Math.sin(t * 9) * (path < 0.99 ? 2.2 : 0);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = "#4E9B87";
    roundRect(ctx, -h * 0.028, -h * 0.1 + step * 0.2, h * 0.056, h * 0.075, h * 0.02);
    ctx.fill();
    ctx.strokeStyle = "#3C7E6C";
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-h * 0.012, -h * 0.03);
    ctx.lineTo(-h * 0.014, -h * 0.005 + step * 0.4);
    ctx.moveTo(h * 0.012, -h * 0.03);
    ctx.lineTo(h * 0.014, -h * 0.005 - step * 0.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -h * 0.118, h * 0.028, 0, Math.PI * 2);
    ctx.fillStyle = "#F6D2B0";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -h * 0.128, h * 0.029, Math.PI, Math.PI * 2);
    ctx.fillStyle = "#4A3728";
    ctx.fill();
    ctx.restore();

    // 우유로 손 뻗기
    const reach = prog(t, 6.2, 7.0);
    if (reach > 0) {
      ctx.save();
      ctx.globalAlpha = reach;
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = "#2E6FBE";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cx + h * 0.03, cy - h * 0.1);
      ctx.quadraticCurveTo(w * 0.68, h * 0.5, milkX - 8, milkY + 2);
      ctx.stroke();
      ctx.restore();
      const px = lerp(cx + h * 0.03, milkX - 10, easeOut(reach));
      const py = lerp(cy - h * 0.1, milkY + 2, easeOut(reach));
      ctx.beginPath();
      ctx.arc(px, py, 4, 0, Math.PI * 2);
      ctx.fillStyle = "#2E6FBE";
      ctx.fill();
    }

    const label = t < 0.9 ? "① 손님이 들어와요" : t < 6.2 ? "② 안쪽까지 걸어가요" : "③ 우유는 맨 안쪽, 눈높이 진열!";
    phase(ctx, label, w);
  }

  const SCENES = { 1: sceneSky, 2: scenePizza, 3: sceneAI, 4: sceneWinter, 5: sceneStore };
  const CAPTIONS = {
    1: "파란빛이 사방으로 흩어져 하늘이 파래요!",
    2: "한 판을 똑같이 나누면 한 사람 몫은 1/4판!",
    3: "AI는 앞말 다음에 자주 오는 말을 골라요!",
    4: "겨울이 오면 동물들은 잠을 자며 겨울을 나요!",
    5: "손님이 가는 길을 따라 물건을 놓아요!"
  };

  /* ---------- 플레이어 ---------- */
  const state = { day: null, canvas: null, ctx: null, t: 0, playing: false, raf: 0, last: 0, w: 360, h: 200 };
  let runToken = 0;   // 재생 체인이 하나만 돌도록 하는 토큰

  function sizeCanvas() {
    const c = state.canvas;
    if (!c) return;
    const rect = c.getBoundingClientRect();
    const w = Math.max(220, Math.round(rect.width || 360));
    const h = Math.max(120, Math.round(rect.height || w * (200 / 360)));
    const dpr = Math.min(2.5, window.devicePixelRatio || 1);
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
    }
    state.w = w;
    state.h = h;
    const ctx = c.getContext("2d");
    if (!ctx) { state.ctx = null; return; }
    state.ctx = ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function draw() {
    const ctx = state.ctx;
    if (!ctx) return;
    const w = state.w, h = state.h;
    ctx.clearRect(0, 0, w, h);
    const fn = SCENES[state.day] || SCENES[1];
    ctx.save();
    fn(ctx, w, h, state.t);
    ctx.restore();
  }

  function syncUI() {
    const range = document.querySelector(`[data-anim-range="${state.day}"]`);
    const label = document.querySelector(`[data-anim-time="${state.day}"]`);
    const btn = document.querySelector(`[data-anim-play="${state.day}"]`);
    if (range && Number(range.value) !== Number(state.t.toFixed(2))) range.value = String(state.t.toFixed(2));
    if (label) label.textContent = state.t.toFixed(1) + "초";
    if (btn) {
      btn.textContent = state.playing ? "⏸" : "▶";
      btn.setAttribute("aria-label", state.playing ? "멈춤" : "재생");
      btn.setAttribute("aria-pressed", String(state.playing));
    }
  }

  function play() {
    if (!state.ctx) return;
    if (state.playing) { syncUI(); return; }
    state.playing = true;
    state.last = 0;
    cancelAnimationFrame(state.raf);
    const token = ++runToken;
    const step = (now) => {
      if (!state.playing || token !== runToken) return;
      if (!state.last) state.last = now;
      const dt = Math.min(0.05, (now - state.last) / 1000);
      state.last = now;
      state.t += dt;
      if (state.t >= DUR) state.t = 0;
      draw();
      syncUI();
      state.raf = requestAnimationFrame(step);
    };
    state.raf = requestAnimationFrame(step);
    syncUI();
  }
  function pause() {
    state.playing = false;
    runToken++;
    cancelAnimationFrame(state.raf);
    syncUI();
  }
  function seek(t) {
    state.t = clamp(Number(t) || 0, 0, DUR);
    if (!state.ctx) return state.t;
    draw();
    syncUI();
    return state.t;
  }

  function mount(canvas) {
    const day = Number(canvas.getAttribute("data-anim-canvas")) || 1;
    state.day = day;
    state.canvas = canvas;
    state.t = 0;
    state.playing = false;
    sizeCanvas();
    draw();
    syncUI();
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduce) play();
    return state;
  }

  function canvasFor(day) {
    const sel = day ? `[data-anim-canvas="${day}"]` : "[data-anim-canvas]";
    return document.querySelector("#sheetRight " + sel)
      || document.querySelector("#sheetLeft " + sel)
      || document.querySelector("#sheetRight [data-anim-canvas]")
      || document.querySelector("#sheetLeft [data-anim-canvas]");
  }
  function ensure(day) {
    if (state.canvas && state.day === day) return true;
    const c = canvasFor(day);
    if (!c) return false;
    mount(c);
    return state.day === day && !!state.canvas;
  }

  function bind() {
    document.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-anim-play]");
      if (btn) {
        const day = Number(btn.getAttribute("data-anim-play"));
        if (!ensure(day)) return;
        if (state.playing) pause(); else play();
        return;
      }
    });
    document.addEventListener("input", (e) => {
      const range = e.target.closest("[data-anim-range]");
      if (!range) return;
      const day = Number(range.getAttribute("data-anim-range"));
      if (!ensure(day)) return;
      pause();
      seek(Number(range.value));
    });
    window.addEventListener("resize", () => {
      if (!state.canvas) return;
      sizeCanvas();
      draw();
    });
  }

  window.BF_ANIM = {
    DUR,
    mount,
    caption(day) { return CAPTIONS[day] || CAPTIONS[1]; },
    mountAll() {
      const canvas = canvasFor(null);
      if (!canvas) { state.canvas = null; state.playing = false; cancelAnimationFrame(state.raf); return; }
      mount(canvas);
    },
    seek,
    play,
    pause,
    /* 검수·미리보기용: 특정 캔버스에 특정 일차·시각을 그립니다 */
    drawAt(canvas, day, t) {
      const dpr = Math.min(2.5, window.devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(220, Math.round(rect.width || 360));
      const h = Math.max(120, Math.round(rect.height || 200));
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      (SCENES[Number(day)] || SCENES[1])(ctx, w, h, t);
    },
    get t() { return state.t; }
  };
  // 요청한 이름 그대로: window.seek(t) 로 0~10초 장면을 그립니다.
  window.seek = seek;

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind);
  else bind();
})();
