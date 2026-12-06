/* ============================================================
   북플립 주니어 · 효과음 (2026-12 개편 6)
   - 외부 mp3 없이 Web Audio API 신스로 만드는 부드러운 '딩동' 소리
   - 아이폰 사파리: 첫 탭·클릭에서 AudioContext를 만들어 resume()로 잠금 해제
   - 성우 낭독(audio)이나 TTS가 나오는 동안은 볼륨을 낮춰 겹치지 않게
   - 헤더의 🔊 / 🔇 토글 상태는 localStorage('bookflip_sfx_muted')에 저장
   - 소리는 '조금 살짝': 짧은 2음(정답), 4음 상승(별·도장), 아주 작은 톡(카드 뒤집기)
   ============================================================ */
(function () {
  "use strict";

  const KEY = "bookflip_sfx_muted";
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null;
  let bus = null;
  let muted = false;
  try { muted = localStorage.getItem(KEY) === "1"; } catch (e) { /* 저장소가 없어도 동작 */ }

  /* ---------- 오디오 엔진 ---------- */
  function build() {
    if (!AC) return null;
    if (ctx) return ctx;
    try {
      ctx = new AC();
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 5400;   // 날카로운 고음을 부드럽게 깎기
      lp.Q.value = 0.0001;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -20;
      comp.knee.value = 20;
      comp.ratio.value = 2.2;
      comp.attack.value = 0.006;
      comp.release.value = 0.25;
      bus = ctx.createGain();
      bus.gain.value = 0.9;
      bus.connect(lp);
      lp.connect(comp);
      comp.connect(ctx.destination);
    } catch (e) {
      ctx = null; bus = null;
    }
    return ctx;
  }

  function unlock() {
    const c = build();
    if (!c) return;
    if (c.state === "suspended" && typeof c.resume === "function") {
      c.resume().catch(function () { /* 사용자가 다시 누르면 재시도 */ });
    }
  }

  /* 아이폰 사파리는 사용자 제스처 안에서만 소리를 열 수 있습니다. */
  ["pointerdown", "touchstart", "keydown"].forEach(function (ev) {
    document.addEventListener(ev, unlock, { passive: true });
  });
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) unlock();
  });

  /* 읽어주기 오디오·TTS가 나오는 중인가? */
  function audioBusy() {
    const els = document.querySelectorAll("audio");
    for (let i = 0; i < els.length; i++) {
      const a = els[i];
      if (!a.paused && !a.ended && a.currentTime > 0) return true;
    }
    return typeof window.speechSynthesis !== "undefined" && !!window.speechSynthesis.speaking;
  }

  function ready() {
    if (muted) return false;
    const c = build();
    if (!c) return false;
    if (c.state === "suspended") unlock();
    return c.state !== "closed";
  }

  /* ---------- 소리 한 음 ----------
     사인파 + 2배 배음(아주 작게) = 마림바·실로폰처럼 맑고 둥근 소리
     어택 14ms, 지수 감쇠로 '딩~' 하고 부드럽게 사라집니다. */
  function tone(freq, delay, dur, gain) {
    const t0 = ctx.currentTime + delay;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(freq, t0);
    o.frequency.exponentialRampToValueAtTime(freq * 0.9986, t0 + dur);
    o.connect(g);
    g.connect(bus);
    o.start(t0);
    o.stop(t0 + dur + 0.03);

    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.0001, t0);
    g2.gain.exponentialRampToValueAtTime(gain * 0.16, t0 + 0.012);
    g2.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * 0.7);
    const o2 = ctx.createOscillator();
    o2.type = "sine";
    o2.frequency.setValueAtTime(freq * 2, t0);
    o2.connect(g2);
    g2.connect(bus);
    o2.start(t0);
    o2.stop(t0 + dur);
  }

  /* 카드 뒤집기·작은 손맛: 아주 짧은 종이 '톡' (밴드패스 노이즈) */
  function tick(gain) {
    const dur = 0.055;
    const n = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < n; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 2000;
    bp.Q.value = 0.9;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(bp);
    bp.connect(g);
    g.connect(bus);
    src.start();
  }

  const PENTA = { C5: 523.25, E5: 659.25, G5: 783.99, C6: 1046.5 };
  let lastChime = 0;

  /* 정답 소리 직후에 별 소리가 겹치지 않도록 아주 짧게 쉬었다가 시작합니다. */
  function starLead() {
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    const gap = now - lastChime;
    lastChime = now;
    return gap < 320 ? 0.26 : 0.03;
  }

  /* ---------- 공개 API ---------- */
  const SFX = {
    isMuted: function () { return muted; },

    setMuted: function (v) {
      muted = !!v;
      try { localStorage.setItem(KEY, muted ? "1" : "0"); } catch (e) {}
      if (!muted) unlock();
      return muted;
    },

    toggle: function () { return SFX.setMuted(!muted); },

    unlock: unlock,

    /* 정답: 짧고 맑은 2음 '딩동~' (C5 → E5) */
    correct: function () {
      if (!ready()) return;
      lastChime = typeof performance !== "undefined" ? performance.now() : Date.now();
      const f = audioBusy() ? 0.42 : 1;   // 읽어주기 중에는 작게
      tone(PENTA.C5, 0, 0.32, 0.105 * f);
      tone(PENTA.E5, 0.095, 0.5, 0.09 * f);
    },

    /* 별·도장: 조금 더 반짝이는 4음 상승 (도-미-솔-도) */
    star: function () {
      if (!ready()) return;
      const lead = starLead();
      const f = audioBusy() ? 0.42 : 1;
      tone(PENTA.C5, lead, 0.4, 0.085 * f);
      tone(PENTA.E5, lead + 0.085, 0.4, 0.078 * f);
      tone(PENTA.G5, lead + 0.17, 0.46, 0.072 * f);
      tone(PENTA.C6, lead + 0.28, 0.62, 0.062 * f);
    },

    /* 카드 뒤집기: 아주 작은 톡 */
    flip: function () {
      if (!ready()) return;
      tick(audioBusy() ? 0.02 : 0.045);
    },

    /* 완료 알림(30초 요약 등): 한 음만 부드럽게 */
    soft: function () {
      if (!ready()) return;
      const f = audioBusy() ? 0.42 : 1;
      tone(PENTA.G5, 0, 0.42, 0.075 * f);
    }
  };

  window.BF_SFX = SFX;
})();
