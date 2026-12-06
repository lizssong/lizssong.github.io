/* ============================================================
   북플립 주니어 · 10초 애니메이션 (2026-12 개편 4)
   - 코드로 그린 도형 대신, 새로 그린 일러스트 위에 모션을 얹습니다.
   - 켄번즈(줌·팬) + 빛·눈·입자 이펙트 + 단계별 자막 카드
   - 시간 t(0~10초)를 받아 그 순간을 그리는 draw(t) + window.seek(t)
   - 외부 라이브러리 없이 내장 Canvas 2D만 사용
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
  /* 고정 난수(장면이 매번 같게 보이도록) */
  const rnd = (i, seed) => {
    const x = Math.sin(i * 12.9898 + (seed || 1) * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };

  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  /* ---------- 일러스트 로딩 ---------- */
  const IMGS = {};
  function getImg(src) {
    if (!IMGS[src]) {
      const im = new Image();
      im.decoding = "async";
      im.src = src;
      im.addEventListener("load", () => { if (state.playing || state.canvas) draw(); });
      IMGS[src] = im;
    }
    return IMGS[src];
  }

  /* ---------- 장면 정의 ---------- */
  const SCENES = {
    1: {
      src: "assets/img/day1.webp",
      accent: "#2E6FBE", deep: "#1B4A87",
      ken: { x0: 0.58, y0: 0.10, x1: 0.16, y1: 0.62, z0: 1.04, z1: 1.16 },
      fx: "rays",
      stages: [
        { t: 0.0, text: "낮에는 하늘이 파랗고, 밤에는 별이 반짝여요" },
        { t: 3.3, text: "햇빛 속 여러 색이 공기와 부딪히면 길이 달라져요" },
        { t: 6.6, text: "파란빛만 사방으로 퍼져서 하늘이 파래요" }
      ]
    },
    2: {
      src: "assets/img/day2.webp",
      accent: "#D3901F", deep: "#9A6410",
      ken: { x0: 0.30, y0: 0.44, x1: 0.52, y1: 0.56, z0: 1.16, z1: 1.02 },
      fx: "coins",
      stages: [
        { t: 0.0, text: "갖고 싶은 것은 둘, 가진 용돈은 하나예요" },
        { t: 3.3, text: "하나를 고르면 다른 하나는 포기해야 해요" },
        { t: 6.6, text: "포기한 것 중 가장 아까운 것이 ‘기회비용’이에요" }
      ]
    },
    3: {
      src: "assets/img/day3.webp",
      accent: "#2F8E9E", deep: "#1E6B78",
      ken: { x0: 0.24, y0: 0.46, x1: 0.64, y1: 0.54, z0: 1.02, z1: 1.14 },
      fx: "hello",
      stages: [
        { t: 0.0, text: "나라마다 인사법이 달라요" },
        { t: 3.3, text: "식사 도구도 젓가락, 포크, 손으로 달라요" },
        { t: 6.6, text: "다른 것은 틀린 것이 아니에요" }
      ]
    },
    4: {
      src: "assets/img/day4.webp",
      accent: "#2F9C7E", deep: "#1E7560",
      ken: { x0: 0.62, y0: 0.54, x1: 0.22, y1: 0.46, z0: 1.14, z1: 1.02 },
      fx: "bubbles",
      stages: [
        { t: 0.0, text: "문어는 몸 색을 바꿔 바위처럼 숨죠" },
        { t: 3.3, text: "북극여우는 계절마다 털 색을 바꿔요" },
        { t: 6.6, text: "흰동가리와 말미잘은 서로 도우며 살아요" }
      ]
    },
    5: {
      src: "assets/img/day5.webp",
      accent: "#C2557E", deep: "#9E2B52",
      ken: { x0: 0.30, y0: 0.54, x1: 0.58, y1: 0.38, z0: 1.04, z1: 1.14 },
      fx: "idea",
      stages: [
        { t: 0.0, text: "털에 붙은 도꼬마리 씨앗을 가만히 보았어요" },
        { t: 3.3, text: "갈고리와 고리를 만들자 ‘찍’ 하고 붙었죠" },
        { t: 6.6, text: "작은 관찰이 생활을 바꾸는 발명이 돼요" }
      ]
    }
  };

  const CAPTIONS = {
    1: "파란빛이 사방으로 흩어져 하늘이 파래요!",
    2: "하나를 고르면 하나를 포기해요 — 기회비용!",
    3: "나라마다 인사와 식사 문화가 달라요!",
    4: "숨고, 돕고 — 동물들의 살아남는 지혜!",
    5: "작은 관찰이 큰 발명이 돼요!"
  };

  /* ---------- 그림 그리기 ---------- */
  function drawPhoto(ctx, w, h, sc, t) {
    const im = getImg(sc.src);
    const e = easeInOut(clamp(t / DUR, 0, 1));
    if (!im.naturalWidth) {                       // 로딩 전: 따뜻한 종이 바탕
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, "#F4FAFF"); g.addColorStop(1, "#E7F1FA");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      return;
    }
    const z = lerp(sc.ken.z0, sc.ken.z1, e);
    const fx = lerp(sc.ken.x0, sc.ken.x1, e);
    const fy = lerp(sc.ken.y0, sc.ken.y1, e);
    const base = Math.max(w / im.naturalWidth, h / im.naturalHeight);
    const s = base * z;
    const dw = im.naturalWidth * s, dh = im.naturalHeight * s;
    let dx = fx * (w - dw), dy = fy * (h - dh);
    dx = clamp(dx, w - dw, 0); dy = clamp(dy, h - dh, 0);
    ctx.save();
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(im, dx, dy, dw, dh);
    ctx.restore();
  }

  function vignette(ctx, w, h) {
    ctx.save();
    const g = ctx.createRadialGradient(w * 0.5, h * 0.45, Math.min(w, h) * 0.25, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
    g.addColorStop(0, "rgba(255,246,226,0)");
    g.addColorStop(0.72, "rgba(40,60,85,.05)");
    g.addColorStop(1, "rgba(28,45,65,.16)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  /* --- 이펙트: 빛줄기 + 먼지 --- */
  function fxRays(ctx, w, h, t) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const ox = w * 0.78, oy = -h * 0.12;
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI * 0.62 + i * 0.15 + Math.sin(t * 0.35 + i) * 0.02;
      const len = Math.max(w, h) * 1.25;
      const spread = 0.052 + i * 0.004;
      const g = ctx.createLinearGradient(ox, oy, ox + Math.cos(a) * len, oy + Math.sin(a) * len);
      g.addColorStop(0, "rgba(255,240,190,.34)");
      g.addColorStop(0.55, "rgba(255,232,160,.12)");
      g.addColorStop(1, "rgba(255,232,160,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox + Math.cos(a - spread) * len, oy + Math.sin(a - spread) * len);
      ctx.lineTo(ox + Math.cos(a + spread) * len, oy + Math.sin(a + spread) * len);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 파란 빛 알갱이
    const out = easeOut(prog(t, 2.2, 6.0));
    if (out <= 0) return;
    ctx.save();
    for (let i = 0; i < 26; i++) {
      const a = rnd(i, 3) * Math.PI * 2 + t * (0.15 + rnd(i, 7) * 0.2);
      const r0 = h * (0.10 + rnd(i, 5) * 0.34);
      const r = r0 + out * h * (0.10 + rnd(i, 9) * 0.22);
      const x = w * 0.52 + Math.cos(a) * r * 1.25;
      const y = h * 0.54 + Math.sin(a) * r * 0.7;
      const al = out * (0.35 + rnd(i, 11) * 0.5);
      ctx.globalAlpha = al;
      ctx.fillStyle = i % 4 === 0 ? "#7FB4EE" : "#2E6FBE";
      ctx.beginPath();
      ctx.arc(x, y, Math.max(1.2, h * (0.006 + rnd(i, 13) * 0.008)), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /* --- 이펙트: 분수 조각 다이어그램 --- */
  function fxFrac(ctx, w, h, t) {
    const a = prog(t, 5.4, 6.4);
    if (a <= 0) return;
    const pop = easeBack(prog(t, 5.4, 6.2));
    const R = Math.min(h * 0.15, w * 0.085);
    const cx = w - R - Math.max(12, w * 0.03);
    const cy = Math.max(R + h * 0.20, h * 0.34);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(cx, cy);
    ctx.scale(pop, pop);
    ctx.rotate(-0.12 + Math.sin(t * 0.8) * 0.02);

    // 그림자 판
    ctx.shadowColor = "rgba(80,45,10,.28)";
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 4;
    ctx.beginPath();
    ctx.arc(0, 0, R * 1.18, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,.95)";
    ctx.fill();
    ctx.shadowColor = "transparent";

    // 네 조각
    for (let i = 0; i < 4; i++) {
      const start = -Math.PI / 2 + (Math.PI / 2) * i;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, R, start, start + Math.PI / 2);
      ctx.closePath();
      ctx.fillStyle = i === 0 ? "#EF7B45" : "#FBE3CC";
      ctx.fill();
      ctx.strokeStyle = "rgba(180,84,42,.55)";
      ctx.lineWidth = Math.max(1, R * 0.045);
      ctx.stroke();
    }
    // 가운데 점 + 라벨
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.12, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(180,84,42,.35)";
    ctx.fill();

    const fs = Math.max(10, R * 0.62);
    ctx.font = "800 " + fs + "px " + FONT;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const lw = fs * 2.7, lh = fs * 1.7, ly = R * 1.16;
    roundRect(ctx, -lw / 2, ly - lh / 2, lw, lh, lh / 2);
    ctx.fillStyle = "rgba(255,255,255,.96)";
    ctx.fill();
    ctx.strokeStyle = "rgba(180,84,42,.35)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "#B4542A";
    ctx.fillText("1/4", 0, ly + 0.5);
    ctx.restore();
  }

  /* --- 이펙트: 낱말 칩이 로봇에게 --- */
  function fxWords(ctx, w, h, t) {
    const words = ["안녕", "오늘", "날씨", "좋아", "친구", "또"];
    const fs = Math.max(10.5, h * 0.062);
    ctx.save();
    ctx.font = "800 " + fs + "px " + FONT;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let k = 0; k < 12; k++) {
      const local = (t * 0.62 + k * 0.71) % 5.2;
      const p = local / 2.6;
      if (p < 0 || p > 1) continue;
      const e = easeInOut(p);
      const i = k % words.length;
      const x0 = w * (0.06 + rnd(k, 2) * 0.10);
      const y0 = h * (0.22 + (i % 4) * 0.2);
      const x1 = w * (0.70 + rnd(k, 4) * 0.06);
      const y1 = h * (0.34 + rnd(k, 6) * 0.22);
      const x = lerp(x0, x1, e);
      const y = lerp(y0, y1, e) - Math.sin(p * Math.PI) * h * 0.10;
      const word = words[i];
      const tw = ctx.measureText(word).width + fs * 2.1;
      ctx.globalAlpha = Math.min(1, p * 3) * (1 - Math.max(0, p - 0.82) * 5.2) * 0.96;
      roundRect(ctx, x - tw / 2, y - fs * 0.95, tw, fs * 1.9, fs * 0.95);
      ctx.fillStyle = "rgba(255,255,255,.95)";
      ctx.fill();
      ctx.strokeStyle = "rgba(44,106,95,.16)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = "#22564D";
      ctx.fillText(word, x, y + 1);
    }
    ctx.restore();
  }

  /* --- 이펙트: 눈 --- */
  function fxSnow(ctx, w, h, t) {
    ctx.save();
    for (let i = 0; i < 42; i++) {
      const sp = 0.08 + rnd(i, 2) * 0.12;
      const x = ((rnd(i, 3) * w + Math.sin(t * 0.7 + i) * 14) % (w + 20)) - 10;
      const y = ((t * sp * h + rnd(i, 5) * h) % (h + 20)) - 10;
      const r = Math.max(1, h * (0.004 + rnd(i, 7) * 0.009));
      ctx.globalAlpha = 0.45 + rnd(i, 9) * 0.45;
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /* --- 이펙트: 손님 동선 --- */
  function fxPath(ctx, w, h, t) {
    const p = easeInOut(prog(t, 0.6, 6.4));
    if (p <= 0) return;
    const y = h * 0.965;
    ctx.save();
    ctx.globalAlpha = 0.75;
    ctx.setLineDash([6, 9]);
    ctx.lineDashOffset = -t * 16;
    ctx.strokeStyle = "rgba(255,255,255,.92)";
    ctx.lineWidth = Math.max(2, h * 0.012);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(w * 0.03, y);
    ctx.lineTo(lerp(w * 0.03, w * 0.56, p), y);
    ctx.stroke();
    ctx.restore();

    const a = prog(t, 5.4, 6.2);
    if (a > 0) {
      ctx.save();
      ctx.globalAlpha = a;
      const x = w * 0.80, yy = h * 0.18;
      const g = ctx.createRadialGradient(x, yy, 1, x, yy, h * 0.22);
      g.addColorStop(0, "rgba(255,236,170,.65)");
      g.addColorStop(1, "rgba(255,236,170,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, yy, h * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  /* --- 이펙트: 동전이 동동 (경제·용돈) --- */
  function fxCoins(ctx, w, h, t) {
    ctx.save();
    const n = 9;
    for (let i = 0; i < n; i++) {
      const p = ((t * (0.18 + rnd(i, 2) * 0.10)) + rnd(i, 3)) % 1;
      const x = w * (0.10 + rnd(i, 5) * 0.80) + Math.sin(t * 0.9 + i) * h * 0.02;
      const y = h * (1.02 - p * 1.06);
      const r = Math.max(4, h * (0.022 + rnd(i, 7) * 0.012));
      const a = Math.min(1, Math.sin(p * Math.PI) * 1.6);
      if (a <= 0.02) continue;
      ctx.globalAlpha = a * 0.9;
      const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.15, x, y, r);
      g.addColorStop(0, "#FFF3C4");
      g.addColorStop(0.6, "#F0C24B");
      g.addColorStop(1, "#C98C1E");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * (0.72 + 0.28 * Math.abs(Math.sin(t * 1.6 + i))), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = a * 0.5;
      ctx.strokeStyle = "#9A6410";
      ctx.lineWidth = Math.max(0.8, r * 0.10);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* --- 이펙트: 인사 말풍선 (세계·문화) --- */
  function fxHello(ctx, w, h, t) {
    const hellos = ["안녕", "Hello", "Bonjour", "Namaste", "Hola"];
    const fs = Math.max(10, h * 0.055);
    ctx.save();
    ctx.font = "800 " + fs + "px " + FONT;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let i = 0; i < hellos.length; i++) {
      const t0 = 0.5 + i * 1.05;
      const p = prog(t, t0, t0 + 1.1);
      if (p <= 0) continue;
      const fade = 1 - Math.max(0, t - (t0 + 4.0)) / 1.2;
      const a = Math.min(1, p * 2.2) * Math.max(0, Math.min(1, fade));
      if (a <= 0.02) continue;
      const pop = easeBack(Math.min(1, p * 2));
      const word = hellos[i];
      const tw = ctx.measureText(word).width + fs * 1.9;
      const th = fs * 1.9;
      const x = w * (0.18 + ((i * 0.41) % 0.62)) + Math.sin(t * 0.8 + i) * 5;
      const y = h * (0.30 - Math.min(0.16, (t - t0) * 0.045)) + (i % 2) * h * 0.06;
      ctx.globalAlpha = a;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(pop, pop);
      roundRect(ctx, -tw / 2, -th / 2, tw, th, th * 0.48);
      ctx.fillStyle = "rgba(255,255,255,.96)";
      ctx.fill();
      ctx.strokeStyle = "rgba(47,142,158,.35)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-th * 0.16, th * 0.42);
      ctx.lineTo(0, th * 0.66);
      ctx.lineTo(th * 0.16, th * 0.42);
      ctx.closePath();
      ctx.fillStyle = "rgba(255,255,255,.96)";
      ctx.fill();
      ctx.fillStyle = "#1E6B78";
      ctx.fillText(word, 0, 1);
      ctx.restore();
    }
    ctx.restore();
  }

  /* --- 이펙트: 물방울 (자연·동물) --- */
  function fxBubbles(ctx, w, h, t) {
    ctx.save();
    for (let i = 0; i < 26; i++) {
      const sp = 0.10 + rnd(i, 2) * 0.16;
      const p = ((t * sp) + rnd(i, 4)) % 1;
      const x = w * (0.06 + rnd(i, 6) * 0.88) + Math.sin(t * 1.1 + i) * h * 0.02;
      const y = h * (1.04 - p * 1.10);
      const r = Math.max(1.5, h * (0.004 + rnd(i, 8) * 0.010));
      ctx.globalAlpha = 0.20 + 0.45 * Math.sin(p * Math.PI);
      ctx.strokeStyle = "rgba(255,255,255,.95)";
      ctx.lineWidth = Math.max(0.8, r * 0.28);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* --- 이펙트: 아이디어 전구 빛 (과학·발명) --- */
  function fxIdea(ctx, w, h, t) {
    const a = prog(t, 4.6, 5.4);
    ctx.save();
    for (let i = 0; i < 16; i++) {
      const ang = rnd(i, 3) * Math.PI * 2;
      const p = ((t * 0.5) + rnd(i, 5)) % 1;
      const r0 = h * 0.06 + p * h * 0.20;
      const x = w * 0.62 + Math.cos(ang) * r0;
      const y = h * 0.30 + Math.sin(ang) * r0 * 0.85;
      ctx.globalAlpha = (1 - p) * 0.8;
      ctx.fillStyle = i % 3 === 0 ? "#FFF2C0" : "#F6C34F";
      ctx.beginPath();
      ctx.arc(x, y, Math.max(1, h * 0.006), 0, Math.PI * 2);
      ctx.fill();
    }
    if (a > 0) {
      ctx.globalAlpha = a * (0.55 + 0.25 * Math.sin(t * 4));
      const x = w * 0.62, y = h * 0.30;
      const g = ctx.createRadialGradient(x, y, 1, x, y, h * 0.26);
      g.addColorStop(0, "rgba(255,240,170,.95)");
      g.addColorStop(1, "rgba(255,240,170,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, h * 0.26, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  const FX = { rays: fxRays, fraction: fxFrac, words: fxWords, snow: fxSnow, path: fxPath, coins: fxCoins, hello: fxHello, bubbles: fxBubbles, idea: fxIdea };

  /* --- 단계 자막 카드 --- */
  function wrapText(ctx, text, maxW) {
    const words = String(text).split(" ");
    const lines = [];
    let line = "";
    for (const w of words) {
      const next = line ? line + " " + w : w;
      if (ctx.measureText(next).width > maxW && line) {
        lines.push(line);
        line = w;
      } else {
        line = next;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  function drawCaption(ctx, w, h, sc, t) {
    const stages = sc.stages;
    let idx = 0;
    for (let i = 0; i < stages.length; i++) if (t >= stages[i].t - 0.001) idx = i;
    const st = stages[idx];
    const local = t - st.t;
    const a = easeOut(clamp(local / 0.42, 0, 1));
    if (a <= 0.001) return;

    const fs = Math.max(12.5, Math.min(17, w * 0.028));
    const padX = fs * 0.95, padY = fs * 0.72;
    const maxTextW = Math.min(w - fs * 3.4, w * 0.82);
    ctx.save();
    ctx.font = "800 " + fs + "px " + FONT;
    const lines = wrapText(ctx, st.text, maxTextW);
    const lh = fs * 1.42;
    const cardW = Math.max(...lines.map((l) => ctx.measureText(l).width)) + padX * 2 + fs * 0.55;
    const cardH = lines.length * lh + padY * 2 - (lh - fs);
    const x = Math.max(fs * 0.7, Math.min(w - cardW - fs * 0.7, w * 0.5 - cardW / 2));
    const y = h - cardH - Math.max(10, h * 0.055) + (1 - a) * 14;

    ctx.globalAlpha = a;
    ctx.shadowColor = "rgba(50,32,10,.30)";
    ctx.shadowBlur = Math.max(8, h * 0.06);
    ctx.shadowOffsetY = Math.max(2, h * 0.014);
    roundRect(ctx, x, y, cardW, cardH, Math.min(16, cardH / 2));
    ctx.fillStyle = "rgba(255,255,255,.96)";
    ctx.fill();
    ctx.shadowColor = "transparent";

    // 왼쪽 포인트 바
    roundRect(ctx, x + fs * 0.5, y + padY * 0.75, Math.max(3, fs * 0.22), cardH - padY * 1.5, fs * 0.11);
    ctx.fillStyle = sc.accent;
    ctx.fill();

    ctx.fillStyle = "#1F2124";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    const tx = x + padX + fs * 0.35;
    lines.forEach((l, i) => {
      ctx.fillText(l, tx, y + padY + fs * 0.5 + i * lh);
    });
    ctx.restore();
  }

  /* --- 단계 점 --- */
  function drawDots(ctx, w, h, t) {
    const n = 3, r = Math.max(2.5, h * 0.016), gap = r * 3.4;
    const x0 = w - 14 - (n - 1) * gap, y = 14;
    ctx.save();
    for (let i = 0; i < n; i++) {
      const on = t >= [0, 3.3, 6.6][i] - 0.001;
      ctx.beginPath();
      ctx.arc(x0 + i * gap, y, on ? r * 1.15 : r * 0.8, 0, Math.PI * 2);
      ctx.fillStyle = on ? "rgba(255,255,255,.96)" : "rgba(255,255,255,.5)";
      ctx.fill();
    }
    ctx.restore();
  }

  /* ---------- 플레이어 ---------- */
  const state = { day: null, canvas: null, ctx: null, t: 0, playing: false, raf: 0, last: 0, w: 360, h: 200 };
  let runToken = 0;

  function sizeCanvas() {
    const c = state.canvas;
    if (!c) return;
    const rect = c.getBoundingClientRect();
    const w = Math.max(220, Math.round(rect.width || 360));
    const h = Math.max(120, Math.round(rect.height || w / 2.25));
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
    const sc = SCENES[state.day] || SCENES[1];
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    drawPhoto(ctx, w, h, sc, state.t);
    if (FX[sc.fx]) FX[sc.fx](ctx, w, h, state.t);
    vignette(ctx, w, h);
    drawDots(ctx, w, h, state.t);
    drawCaption(ctx, w, h, sc, state.t);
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
    getImg((SCENES[day] || SCENES[1]).src);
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
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => { if (state.canvas) { sizeCanvas(); draw(); } });
    }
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
      const sc = SCENES[Number(day)] || SCENES[1];
      getImg(sc.src);
      drawPhoto(ctx, w, h, sc, t);
      if (FX[sc.fx]) FX[sc.fx](ctx, w, h, t);
      vignette(ctx, w, h);
      drawDots(ctx, w, h, t);
      drawCaption(ctx, w, h, sc, t);
    },
    get t() { return state.t; }
  };
  // 요청한 이름 그대로: window.seek(t) 로 0~10초 장면을 그립니다.
  window.seek = seek;

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind);
  else bind();
})();
