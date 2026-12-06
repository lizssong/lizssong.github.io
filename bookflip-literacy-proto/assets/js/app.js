/* ============================================================
   북플립 주니어 · 생각이 자라는 5일
   프로토타입 앱 로직 (의존성 없음)
   2026-12 개편 3: 학원식 5단계(예측·정독·구조화·생각 나누기·표현)를 더한 11쪽 구조
   ============================================================ */
(function () {
  "use strict";
  const D = window.BF_DATA;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = (v) =>
    String(v == null ? "" : v)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");

  const STORE_KEY = "bookflip_junior_v2";
  const LEGACY_KEY = "bookflip_junior_v1";

  /* 효과음 (assets/js/sfx.js). 없으면 조용히 넘어갑니다. */
  const SFX = window.BF_SFX || {
    isMuted: () => true, setMuted: () => true,
    correct() {}, star() {}, flip() {}, soft() {}
  };

  /* ---------------- 상태 ---------------- */
  const state = {
    grade: "g2",
    interest: null,
    unlocked: false,
    mark: {}, guess: {}, words: {}, q: {}, evidence: {}, selfq: {},
    keys: {}, org: {}, summary: {},
    write: {}, writeCheck: {}, script: {}, checks: {},
    speechDone: {}, speech30: {}, fluency: {}, readAloud: {},
    pen: {}, tool: "pen", flip: {}, chip: {}, stamp: {}, qStep: {},
    predict: {}, know: {}, bgq: {}, core: {}, ox: {}, side: {}, think: {}, thinkReply: {}, wonder: {}, outline: {}, anim: {}
  };

  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY) || localStorage.getItem(LEGACY_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        Object.keys(state).forEach((k) => {
          if (saved[k] !== undefined && typeof state[k] === typeof saved[k]) state[k] = saved[k];
          else if (saved[k] !== undefined && typeof state[k] === "object" && saved[k] && typeof saved[k] === "object") state[k] = saved[k];
        });
        if (saved.grade) state.grade = saved.grade;
        if (saved.unlocked) state.unlocked = !!saved.unlocked;
      }
    } catch (e) { /* 저장소를 쓸 수 없어도 앱은 동작 */ }
  }
  let saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {}
    }, 180);
  }

  /* ---------------- 페이지 목록 ---------------- */
  // 0 표지 / 1 이 책에 대하여 / 2 맞춤 설정 / 3 목차 / 4 근거
  // 5~15 1일차 … 61~71 5일차 / 칭찬 카드 / 부모님 리포트 / 요금제 / 안내
  // 2026-12 개편 3: 학원 수업 구조(읽기 전 → 정독 → 구조화 → 생각 나누기 → 표현)를 반영해 11쪽으로 확장
  const DAY_PAGE_TYPES = ["opener", "before", "read", "fluency", "words", "questions", "organize", "think", "write", "speech", "parent"];
  const DAY_PAGES = DAY_PAGE_TYPES.length; // 11
  const FRONT_PAGES = 5;
  const pages = [];
  pages.push({ type: "cover" }, { type: "colophon" }, { type: "onboard" }, { type: "toc" }, { type: "research" });
  D.days.forEach((d) => {
    DAY_PAGE_TYPES.forEach((t) => pages.push({ type: t, day: d.n }));
  });
  pages.push({ type: "praise" }, { type: "report" }, { type: "plans" }, { type: "guide" });

  const OPENER = (d) => FRONT_PAGES + (d - 1) * DAY_PAGES;
  const PRAISE_PAGE = FRONT_PAGES + D.days.length * DAY_PAGES;
  const REPORT_PAGE = PRAISE_PAGE + 1;
  const TOTAL_PAGES = pages.length;
  const MAX_SPREAD = Math.floor((TOTAL_PAGES - 1) / 2);

  /* ---------------- 별 계산 ---------------- */
  const STAR_KINDS = ["예측", "읽기", "낭독", "단어", "독해", "정리", "생각", "작문", "발표"];
  const MAX_STARS = STAR_KINDS.length * D.days.length; // 45

  const eojeolCount = (t) => String(t || "").trim().split(/\s+/).filter(Boolean).length;
  function fluStats(day, att) {
    const words = eojeolCount(day.fluency.text);
    const wpm = att && att.sec > 0 ? Math.round((words / att.sec) * 60) : 0;
    const acc = words > 0 && att ? Math.max(0, Math.round(((words - att.errors) / words) * 100)) : 0;
    return { words, wpm, acc };
  }

  function dayStats(d) {
    const day = D.days[d - 1];
    const marked = (state.mark[d] || []).length;
    const circled = (state.pen[d] || []).length;
    const flu = state.fluency[d] || [];
    const guesses = day.words.filter((_, i) => (state.guess[`${d}-w${i}`] || "").trim().length > 0).length;
    const wordsOk = day.words.filter((_, i) => (state.words[`${d}-w${i}`] || "").trim()).length;
    const qsOk = day.questions.filter((_, i) => (state.q[`${d}-q${i}`] || "").trim().length > 3).length;
    const evOk = day.questions.filter((_, i) => state.evidence[`${d}-q${i}`] === day.questions[i].evidence.correct).length;
    const keys = state.keys[d] || [];
    const orgOk = day.organizer.rows.filter((_, i) => (state.org[`${d}-o${i}`] || "").trim()).length;
    const sumLen = (state.summary[d] || "").trim().length;
    const winRows = day.write.rows.filter((_, i) => (state.write[`${d}-r${i}`] || "").trim()).length;
    const sChip = day.words.filter((w, i) => (state.chip[`${d}-${i}`] || "") === w.word).length;
    /* 학원식 단계(개편 3) 집계 */
    const knowCnt = (state.know[d] || []).length;
    const predictOk = state.predict[d] != null;
    const bgOk = !!(day.before && state.bgq[d] === day.before.bg.correct);
    const core = day.core || [];
    const coreOk = core.filter((c, i) => state.core[`${d}-c${i}`] === c.key).length;
    const ox = day.ox || [];
    const oxOk = ox.filter((o, i) => state.ox[`${d}-o${i}`] === (o.ok ? 1 : 0)).length;
    const sideOk = state.side[d] != null;
    const thinkLen = (state.think[d] || "").trim().length;
    const outRows = (day.write.outline || []).filter((_, i) => (state.outline[`${d}-u${i}`] || "").trim().length > 1).length;
    const flags = [
      predictOk && (knowCnt >= 2 || bgOk),
      (marked > 0 || circled > 0) && coreOk === core.length,
      !!state.readAloud[d] || flu.length >= 3,
      sChip === day.words.length,
      qsOk === 3 && evOk === 3,
      keys.length === 3 && orgOk === day.organizer.rows.length && sumLen >= 10 && oxOk === ox.length,
      sideOk && thinkLen > 2,
      winRows === 3 && outRows >= 2,
      !!state.speechDone[d]
    ];
    return {
      marked, circled, flipped: day.words.filter((_, i) => state.flip[`${d}-${i}`]).length, chipsOk: sChip,
      flu: flu.length, wordsOk, guesses, qsOk, evOk, keys: keys.length, orgOk, sumLen, winRows,
      knowCnt, predictOk, bgOk, coreOk, coreAll: core.length, oxOk, oxAll: ox.length, sideOk, thinkLen, outRows,
      speech: !!state.speechDone[d], speech30: !!state.speech30[d],
      flags, stars: flags.filter(Boolean).length
    };
  }
  function totalStars() {
    return D.days.reduce((a, d) => a + dayStats(d.n).stars, 0);
  }

  /* ---------------- 타이머 (발표) ---------------- */
  const timer = { iv: null, end: 0, remain: 60, total: 60, running: false, day: null, root: null };
  function timerPaint() {
    if (!timer.root) return;
    const ring = $("[data-timer]", timer.root);
    const label = $("[data-timer-time]", timer.root);
    const modeLbl = $("[data-timer-mode-label]", timer.root);
    if (!ring || !label) return;
    const pct = (timer.remain / timer.total) * 100;
    ring.style.setProperty("--p", String(pct));
    const m = Math.floor(Math.ceil(timer.remain) / 60);
    const s = Math.ceil(timer.remain) % 60;
    label.textContent = `${m}:${String(s).padStart(2, "0")}`;
    ring.classList.toggle("done", timer.remain <= 0);
    if (modeLbl) modeLbl.textContent = timer.total <= 30 ? "30초 요약" : "60초 발표";
  }
  function timerClear() {
    if (timer.iv) clearInterval(timer.iv);
    timer.iv = null;
  }
  function timerStop() {
    timerClear(); timer.running = false;
  }
  function timerStart() {
    if (!timer.root) return;
    if (timer.remain <= 0) timer.remain = timer.total;
    timer.running = true;
    timer.end = Date.now() + timer.remain * 1000;
    timerClear();
    timer.iv = setInterval(() => {
      timer.remain = Math.max(0, (timer.end - Date.now()) / 1000);
      timerPaint();
      if (timer.remain <= 0) {
        timerStop();
        completeSpeech();
      }
    }, 120);
    paintTimerButtons();
  }
  function timerPause() {
    if (!timer.running) return;
    timer.remain = Math.max(0, (timer.end - Date.now()) / 1000);
    timerStop(); paintTimerButtons();
  }
  function timerReset() {
    timerStop(); timer.remain = timer.total; timerPaint(); paintTimerButtons();
    if (timer.root) {
      const ring = $("[data-timer]", timer.root);
      if (ring) ring.classList.remove("done");
    }
  }
  function setTimerMode(total) {
    timer.total = total;
    timerReset();
    if (timer.root) {
      $$("[data-timer-mode]", timer.root).forEach((b) => {
        b.setAttribute("aria-pressed", String(Number(b.getAttribute("data-timer-mode")) === total));
      });
    }
  }
  function paintTimerButtons() {
    if (!timer.root) return;
    const s = $('[data-timer-action="start"]', timer.root);
    const p = $('[data-timer-action="pause"]', timer.root);
    if (s) s.textContent = timer.running ? "진행 중" : (timer.remain < timer.total && timer.remain > 0 ? "이어서" : "시작");
    if (s) s.disabled = timer.running;
    if (p) p.disabled = !timer.running;
  }
  function completeSpeech() {
    const d = timer.day;
    if (!d) return;
    timer.remain = 0; timerPaint();
    if (timer.total <= 30) {
      if (!state.speech30[d]) {
        state.speech30[d] = true; save();
        SFX.soft();
        toast("30초 요약 완료! 이제 60초 발표에 도전해요");
      }
      paintTimerButtons();
      return;
    }
    const stamp = timer.root && $("[data-stamp]", timer.root);
    if (stamp) { stamp.classList.add("on", "pop"); setTimeout(() => stamp.classList.remove("pop"), 700); }
    const lbl = timer.root && $(".timer-lbl", timer.root);
    if (lbl) lbl.textContent = "완료 ★";
    if (!state.speechDone[d]) {
      state.speechDone[d] = true; save();
      burstConfetti();
      toast("60초 발표 완료! 별을 하나 받았어요 ★");
      cheer("우와, 1분을 꽉 채웠어! 진짜 발표했네.");
      stampOnce(d, "발표", "멋진 발표였어!");
    }
    refreshStars();
    paintTimerButtons();
  }

  /* ---------------- TTS (시범 읽기) ---------------- */
  function canSpeak() {
    return typeof window.speechSynthesis !== "undefined" && typeof window.SpeechSynthesisUtterance !== "undefined";
  }
  function speak(text, slow) {
    if (!canSpeak()) { toast("이 브라우저에서는 듣기를 지원하지 않아요. 부모님이 먼저 읽어 주세요."); return; }
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "ko-KR";
      u.rate = slow ? 0.72 : 0.92;
      u.pitch = 1;
      u.onerror = () => {};
      window.speechSynthesis.speak(u);
      toast(slow ? "천천히 읽어 줄게요" : "따라 읽어 보세요");
    } catch (e) {
      toast("듣기를 시작하지 못했어요. 부모님이 먼저 읽어 주세요.");
    }
  }

  /* ---------------- 소리 내어 읽기: 성우 낭독 재생 ---------------- */
  /* 오디오는 하루치 '전체 낭독' mp3 한 개를 기본으로 쓰고(이어 듣기·밀어 듣기·아이폰 자동재생에 안전),
     한 줄 듣기는 그 줄만 잘라 둔 mp3 를 씁니다. 길이는 audio_manifest.js 에서 가져옵니다. */
  const RA = {
    day: null, set: null, speed: "1", audio: null,
    mode: null, idx: -1, playing: false, paused: false, finished: false,
    rec: null, stream: null, recChunks: [], recTimer: null, recStartAt: 0, recUrl: null
  };

  function raStatusMsg(msg, warn) {
    const el = $("[data-ra-status]");
    if (!el) return;
    el.textContent = msg;
    el.classList.toggle("warn", !!warn);
  }
  function raDurOf(clip) {
    const v = RA.speed === "slow" ? clip.durSlow : clip.dur;
    return Number(v) || 0;
  }
  function raTotal() {
    if (!RA.set) return 0;
    const k = RA.speed === "slow" ? "totalSlow" : "total";
    if (RA.set[k]) return RA.set[k];
    return RA.set.clips.reduce((a, c) => a + raDurOf(c), 0);
  }
  function raStarts() {
    const out = []; let acc = 0;
    (RA.set ? RA.set.clips : []).forEach((c) => { out.push(acc); acc += raDurOf(c); });
    return out;
  }
  function raIndexAt(t) {
    const starts = raStarts();
    let found = 0;
    for (let i = 0; i < starts.length; i++) if (t >= starts[i] - 0.12) found = i;
    return found;
  }
  function raFmt(sec) {
    sec = Math.max(0, Math.round(sec || 0));
    return Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0");
  }
  function raEl() {
    if (RA.audio) return RA.audio;
    const a = new Audio();
    a.preload = "auto";
    // 효과음 엔진이 '낭독 중'을 알아채 볼륨을 낮출 수 있도록 DOM에 숨겨 둡니다.
    a.setAttribute("data-ra-audio", "");
    a.style.display = "none";
    document.body.appendChild(a);
    a.addEventListener("timeupdate", raTick);
    a.addEventListener("ended", raEnded);
    a.addEventListener("error", () => { if (a.currentSrc || a.src) raFallback(); });
    RA.audio = a;
    return a;
  }
  function raPaintPlay() {
    const b = $('[data-ra="play"]');
    if (!b) return;
    b.textContent = RA.playing ? "❚❚" : "▶";
    b.setAttribute("aria-label", RA.playing ? "잠깐 멈추기" : "처음부터 끝까지 듣기");
  }
  function raPaintTime() {
    const a = RA.audio;
    let elapsed = 0;
    if (RA.set && RA.mode === "full" && a) elapsed = a.currentTime || 0;
    else if (RA.set && RA.mode === "single" && a) elapsed = (raStarts()[RA.idx] || 0) + (a.currentTime || 0);
    const total = raTotal() || 0;
    const t = $("[data-ra-time]");
    if (t) t.textContent = `${raFmt(elapsed)} / ${total ? raFmt(total) : "-"}`;
    const pct = total ? Math.max(0, Math.min(100, (elapsed / total) * 100)) : 0;
    const bar = $("[data-ra-bar]");
    if (bar) bar.style.width = pct.toFixed(1) + "%";
    const track = $("[data-ra-track]");
    if (track) track.setAttribute("aria-valuenow", String(Math.round(pct)));
  }
  function raTick() {
    if (RA.mode === "full" && RA.set && RA.audio) raHighlight(raIndexAt(RA.audio.currentTime || 0));
    raPaintTime();
  }
  function raHighlight(i) {
    if (i === RA.idx) return;
    RA.idx = i;
    $$("[data-ra-line]").forEach((row) => {
      const on = Number(row.getAttribute("data-ra-line")) === i;
      row.classList.toggle("on", on);
      if (on && row.scrollIntoView) {
        const r = row.getBoundingClientRect();
        if (r.top < 60 || r.bottom > window.innerHeight - 40) row.scrollIntoView({ block: "center", behavior: "smooth" });
      }
    });
  }
  function raStopAudio() {
    const a = RA.audio;
    if (a) { try { a.pause(); a.removeAttribute("src"); a.removeAttribute("data-src"); a.load(); } catch (e) { /* 무시 */ } }
    RA.playing = false; RA.paused = false; RA.finished = false; RA.mode = null; RA.idx = -1;
    if (canSpeak()) { try { window.speechSynthesis.cancel(); } catch (e) { /* 무시 */ } }
    $$("[data-ra-line].on").forEach((row) => row.classList.remove("on"));
    const bar = $("[data-ra-bar]");
    if (bar) bar.style.width = "0%";
    const t = $("[data-ra-time]");
    if (t && RA.set) t.textContent = `0:00 / ${raFmt(raTotal())}`;
    raPaintPlay();
  }
  function raFallback() {
    const set = RA.set;
    const day = D.days[(RA.day || 1) - 1];
    if (!set) return;
    const slow = RA.speed === "slow";
    RA.playing = false; raPaintPlay();
    if (!canSpeak()) {
      raStatusMsg("녹음 음성을 재생하지 못했어요. 부모님이 먼저 읽어 주세요.", true);
      return;
    }
    raStatusMsg("녹음 음성을 불러오지 못해 기기 음성으로 읽어 드려요.", true);
    const text = RA.mode === "single" && RA.idx >= 0
      ? String(set.clips[RA.idx].text).replace(/\s*\/\s*/g, " ")
      : day.fluency.text;
    speak(text, slow);
  }
  function raSetTitle(txt) {
    const t = $("[data-ra-title]");
    if (t) t.textContent = txt;
  }
  function raPlayFull(from) {
    const a = raEl();
    const src = RA.speed === "slow" ? (RA.set.fullSlow || RA.set.full) : RA.set.full;
    if (!src) { RA.mode = "full"; raFallback(); return; }
    RA.mode = "full"; RA.finished = false; RA.paused = false; RA.idx = -1;
    if (a.getAttribute("data-src") !== src) {
      a.src = src;
      a.setAttribute("data-src", src);
      try { a.load(); } catch (e) { /* 무시 */ }
    }
    try { a.currentTime = Math.max(0, from || 0); } catch (e) { /* 무시 */ }
    RA.playing = true;
    raPaintPlay();
    raSetTitle("처음부터 끝까지 듣기");
    raStatusMsg("성우가 읽는 소리를 들으며 손가락으로 따라가 보세요.");
    const p = a.play();
    if (p && p.catch) p.catch(() => raFallback());
    raPaintTime();
  }
  function raPlayClip(i) {
    if (!RA.set) { RA.mode = "single"; raFallback(); return; }
    if (i < 0 || i >= RA.set.clips.length) return;
    const clip = RA.set.clips[i];
    const a = raEl();
    const src = RA.speed === "slow" ? (clip.slow || clip.src) : clip.src;
    RA.mode = "single"; RA.finished = false; RA.paused = false;
    RA.idx = -1; raHighlight(i);
    a.src = src;
    a.setAttribute("data-src", src);
    try { a.currentTime = 0; } catch (e) { /* 무시 */ }
    RA.playing = true;
    raPaintPlay();
    raSetTitle(`${i + 1}번째 줄 듣기`);
    raStatusMsg("이 줄을 다시 듣고, 같이 읽어 보세요.");
    const p = a.play();
    if (p && p.catch) p.catch(() => raFallback());
    raPaintTime();
  }
  function raEnded() {
    if (!RA.set) return;
    if (RA.mode === "single") {
      RA.playing = false; RA.finished = true;
      raPaintPlay();
      raStatusMsg("잘 들었어요. 같은 줄을 소리 내어 읽어 보세요.");
      raPaintTime();
      return;
    }
    RA.playing = false; RA.finished = true; RA.paused = false;
    RA.idx = -1;
    $$("[data-ra-line].on").forEach((row) => row.classList.remove("on"));
    raPaintPlay();
    const bar = $("[data-ra-bar]");
    if (bar) bar.style.width = "100%";
    const t = $("[data-ra-time]");
    if (t) t.textContent = `${raFmt(raTotal())} / ${raFmt(raTotal())}`;
    raStatusMsg("끝까지 들었어요. 이제 내 차례, 소리 내어 읽어 보세요!");
    cheer("귀로 한 번 들었으니, 이제 입으로 읽어 볼까?");
  }
  function raToggle() {
    if (!RA.set) { RA.mode = "full"; raFallback(); return; }
    const a = RA.audio;
    if (RA.playing && a) {
      try { a.pause(); } catch (e) { /* 무시 */ }
      RA.playing = false; RA.paused = true; raPaintPlay();
      raStatusMsg("잠깐 멈췄어요. 다시 누르면 이어서 들려줘요.");
      return;
    }
    if (RA.paused && a && a.getAttribute("data-src")) {
      RA.playing = true; RA.paused = false; raPaintPlay();
      const p = a.play(); if (p && p.catch) p.catch(() => raFallback());
      raStatusMsg("이어서 들려줄게요.");
      return;
    }
    raPlayFull(0);
  }
  function raSetSpeed(sp) {
    const keep = RA.playing, mode = RA.mode, idx = RA.idx;
    const at = RA.audio ? (RA.audio.currentTime || 0) : 0;
    RA.speed = sp;
    $$("[data-ra-speed]").forEach((b) => {
      const on = b.getAttribute("data-ra-speed") === sp;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", String(on));
    });
    if (RA.set && keep) {
      if (mode === "full") raPlayFull(at);
      else if (mode === "single" && idx >= 0) raPlayClip(idx);
    } else if (RA.set) {
      const t = $("[data-ra-time]");
      if (t) t.textContent = `0:00 / ${raFmt(raTotal())}`;
    }
    raPaintTime();
    raStatusMsg(sp === "slow" ? "0.85배로 천천히 읽어 드려요." : "보통 속도로 읽어 드려요.");
  }
  function raCanSeek() {
    const a = RA.audio;
    try {
      if (!a || !a.seekable || !a.seekable.length) return false;
      return a.seekable.end(a.seekable.length - 1) > 0.5;
    } catch (e) { return false; }
  }
  function raSeek(frac) {
    if (!RA.set) return;
    const total = raTotal() || 0;
    const target = Math.max(0, Math.min(0.995, frac)) * total;
    if (!raCanSeek()) {
      raStatusMsg("아직 소리를 불러오는 중이라 그 지점으로 바로 갈 수 없어요. 조금 뒤에 다시 누르거나 문장 버튼으로 들어 보세요.", true);
      return;
    }
    if (RA.mode === "full" && RA.audio) {
      try { RA.audio.currentTime = target; } catch (e) { /* 무시 */ }
      if (!RA.playing) raPlayFull(target);
      raPaintTime();
      return;
    }
    raPlayFull(target);
  }

  /* ---------------- 소리 내어 읽기: 내 목소리 녹음 ---------------- */
  function recMsg(text, warn) {
    const el = $("[data-rec-msg]");
    if (!el) return;
    el.textContent = text || "";
    el.hidden = !text;
    el.style.color = warn ? "#8A4B12" : "var(--ink-2)";
    el.style.background = warn ? "#FCF1E2" : "#F3F6F1";
    el.style.borderColor = warn ? "#EBD6B8" : "#D8E4D8";
  }
  function recSupported() {
    return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
  }
  function recPaint(stateName, sec) {
    const box = $(".rec-box");
    if (box) box.setAttribute("data-rec-state", stateName);
    const t = $("[data-rec-timer]");
    if (t) t.textContent = String(Math.floor((sec || 0) / 60)).padStart(2, "0") + ":" + String(Math.floor((sec || 0) % 60)).padStart(2, "0");
    const s = $('[data-rec="start"]'), p = $('[data-rec="stop"]');
    if (s) s.disabled = stateName === "recording" || stateName === "asking";
    if (p) p.disabled = stateName !== "recording";
  }
  function recRelease() {
    if (RA.recTimer) { clearInterval(RA.recTimer); RA.recTimer = null; }
    if (RA.stream) { RA.stream.getTracks().forEach((t) => t.stop()); RA.stream = null; }
    RA.rec = null;
  }
  function recStop(silent) {
    if (RA.recTimer) { clearInterval(RA.recTimer); RA.recTimer = null; }
    if (RA.rec && RA.rec.state === "recording") { try { RA.rec.stop(); } catch (e) { /* 무시 */ } }
    else recRelease();
    if (silent) recMsg("2분이 지나서 자동으로 멈췄어요. 내 목소리를 들어 보세요.");
  }
  function recReset() {
    recRelease();
    if (RA.recUrl) { try { URL.revokeObjectURL(RA.recUrl); } catch (e) { /* 무시 */ } RA.recUrl = null; }
    const audio = $("[data-rec-audio]");
    if (audio) { try { audio.pause(); } catch (e) { /* 무시 */ } audio.removeAttribute("src"); }
    const box = $("[data-rec-result]");
    if (box) box.hidden = true;
    recMsg("");
    if ($(".rec-box")) recPaint("idle", 0);
  }
  function recStart() {
    if (!recSupported()) {
      recMsg("이 브라우저에서는 녹음을 할 수 없어요. 아이폰은 사파리, 안드로이드는 크롬에서 열면 돼요. 듣고 따라 읽기만 해도 충분해요.", true);
      return;
    }
    if (location.protocol === "file:") {
      recMsg("이렇게 파일로 열었을 때는 마이크를 쓸 수 없어요. 웹 주소(https)로 열면 녹음이 돼요.", true);
      return;
    }
    recMsg("");
    recPaint("asking", 0);
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }).then((stream) => {
      RA.stream = stream;
      const types = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg", ""];
      let mime = "";
      for (const t of types) {
        try { if (!t || (window.MediaRecorder.isTypeSupported && window.MediaRecorder.isTypeSupported(t))) { mime = t; break; } } catch (e) { /* 무시 */ }
      }
      let rec;
      try { rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream); }
      catch (e) { recRelease(); recPaint("idle", 0); recMsg("이 브라우저에서는 녹음 형식을 지원하지 않아요. 듣고 따라 읽기로 연습해도 좋아요.", true); return; }
      RA.rec = rec; RA.recChunks = [];
      rec.ondataavailable = (ev) => { if (ev.data && ev.data.size) RA.recChunks.push(ev.data); };
      rec.onstop = () => {
        const blob = new Blob(RA.recChunks, { type: rec.mimeType || "audio/webm" });
        recRelease();
        if (!blob.size) { recPaint("idle", 0); recMsg("녹음이 비어 있어요. 마이크에 조금 더 가까이서 다시 해 볼까요?", true); return; }
        if (RA.recUrl) { try { URL.revokeObjectURL(RA.recUrl); } catch (e) { /* 무시 */ } }
        RA.recUrl = URL.createObjectURL(blob);
        const audio = $("[data-rec-audio]");
        if (audio) {
          audio.src = RA.recUrl;
          /* MediaRecorder 로 만든 webm 은 길이(duration)가 Infinity 로 나옵니다.
             끝까지 감았다가 0으로 되돌리면 브라우저가 실제 길이를 계산합니다. */
          audio.onloadedmetadata = () => {
            if (!isFinite(audio.duration)) {
              audio.currentTime = 1e101;
              audio.ontimeupdate = () => { audio.ontimeupdate = null; audio.currentTime = 0; };
            }
          };
        }
        const box = $("[data-rec-result]");
        if (box) box.hidden = false;
        recPaint("done", RA.recSeconds || 0);
        recMsg("내 목소리를 들어 보세요. 잘 들린 곳과 조금 더 또박또박 읽고 싶은 곳을 찾아보면 좋아요.");
        cheer("내 목소리, 어땠어? 스스로 듣는 게 제일 큰 공부야.");
      };
      rec.start(200);
      RA.recStartAt = Date.now(); RA.recSeconds = 0;
      recPaint("recording", 0);
      RA.recTimer = setInterval(() => {
        RA.recSeconds = (Date.now() - RA.recStartAt) / 1000;
        recPaint("recording", RA.recSeconds);
        if (RA.recSeconds >= 120) recStop(true);
      }, 200);
      recMsg("녹음 중이에요. 또박또박 읽어 보세요.");
    }).catch((e) => {
      recRelease(); recPaint("idle", 0);
      const name = e && e.name;
      if (name === "NotAllowedError" || name === "SecurityError") {
        recMsg("마이크 사용을 허용하지 않아서 녹음할 수 없어요. 주소창 옆 자물쇠(또는 Safari의 ‘AA’)에서 마이크를 ‘허용’으로 바꾸면 다시 할 수 있어요. 듣고 따라 읽기만 해도 충분해요.", true);
      } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        recMsg("마이크를 찾지 못했어요. 이어폰 마이크를 꽂거나, 듣고 따라 읽기로 연습해도 아주 좋아요.", true);
      } else if (name === "NotReadableError") {
        recMsg("다른 앱이 마이크를 쓰고 있는 것 같아요. 통화·녹음 앱을 닫고 다시 해 보세요.", true);
      } else {
        recMsg("녹음을 시작하지 못했어요. 잠시 뒤에 다시 해 보세요.", true);
      }
    });
  }
  function raAward(d) {
    if (state.readAloud[d]) {
      toast("오늘 별은 이미 받았어요. 한 번 더 읽어도 좋아요!");
      return;
    }
    state.readAloud[d] = true; save();
    const btn = $("[data-ra-done]");
    if (btn) { btn.classList.add("on"); btn.disabled = true; btn.setAttribute("aria-disabled", "true"); btn.textContent = "★ " + raDoneLabel(d); }
    const r = btn ? btn.getBoundingClientRect() : null;
    if (r) sparkleAt(r.left + r.width / 2, r.top + r.height / 2, 12);
    stampOnce(d, "낭독", "오늘도 또박또박 잘 읽었어요!");
    toast("오늘도 또박또박 잘 읽었어요! 별을 하나 받았어요 ★");
    updateCounts(d);
    refreshStars();
  }
  function attachRa() {
    RA.day = null; RA.set = null;
    const player = $("[data-ra-player]");
    const status = $("[data-ra-status]");
    if (!player) { raStopAudio(); recRelease(); return; }
    RA.day = Number(player.getAttribute("data-ra-player")) || 1;
    RA.set = raAudio(RA.day);
    RA.speed = "1"; RA.mode = null; RA.idx = 0; RA.playing = false; RA.paused = false; RA.finished = false;
    if (RA.audio) { try { RA.audio.pause(); RA.audio.removeAttribute("src"); RA.audio.load(); } catch (e) { /* 무시 */ } }
    raPaintPlay(); raPaintTime();
    if (status) { status.textContent = RA.set ? "성우가 읽어 주는 소리를 들으며 손가락으로 따라가 보세요." : "낭독 음성을 불러오지 못했어요. 기기 음성으로 읽어 드릴게요."; status.classList.remove("warn"); }
    recReset();
  }

  /* ---------------- 렌더: 공통 조각 ---------------- */
  function foot(idx, label) {
    return `<div class="page-foot">
      <span>${esc(label)}</span>
      <span class="pagenum">${String(idx + 1).padStart(2, "0")} <span style="opacity:.45">/ ${TOTAL_PAGES}</span></span>
    </div>`;
  }
  function starRow(d) {
    const st = dayStats(d);
    return `<div class="star-row">` + STAR_KINDS.map((k, i) =>
      `<span class="star-item ${st.flags[i] ? "on" : ""}" data-star="${d}-${i}"><span class="s">${st.flags[i] ? "★" : "☆"}</span>${k}</span>`
    ).join("") + `</div>`;
  }
  function evById(id) { return D.evidence.find((e) => e.id === id); }
  function evChips(ids) {
    if (!ids || !ids.length) return "";
    return `<div class="ev-chips">` + ids.map((id) => {
      const e = evById(id);
      if (!e) return "";
      return `<button class="ev-chip" type="button" data-ev-open="${e.id}" title="연구 근거 보기">
        <span class="ev-ico">🔎</span><span class="ev-label">${esc(e.label)}</span><b>${esc(e.stat)}</b>
      </button>`;
    }).join("") + `</div>`;
  }
  function chunkHTML(s) {
    return String(s).split("/").map((part, i) =>
      i ? `<span class="slash">/</span>${esc(part)}` : esc(part)
    ).join("");
  }

  /* ---------------- 마스코트 · 도장 · 손맛 ---------------- */
  const MASCOT_LINES = {
    opener: "오늘 주제, 재미있겠다!",
    read: "낱말을 콕! 파란 동그라미를 그려 봐.",
    fluency: "천천히, 뜻을 생각하며 읽어 보자!",
    words: "카드를 톡 뒤집으면 뜻이 짠!",
    questions: "근거 문장을 먼저 찾아봐.",
    organize: "핵심 문장 3개만 골라 봐.",
    write: "네 이야기로 세 문장, 천천히.",
    speech: "1분 동안, 크게 말해 봐!"
  };
  const CHEERS = [
    "한 장 더 넘겨 볼까?",
    "틀려도 괜찮아. 다시 하면 돼!",
    "네 생각을 들려줘.",
    "여기까지 온 것만으로도 잘했어.",
    "손으로 하면 더 오래 기억해."
  ];
  let mascotTimer = null;
  function cheer(msg, ms) {
    const b = $("#mascotBubble");
    if (!b) return;
    b.textContent = msg;
    b.classList.add("show");
    clearTimeout(mascotTimer);
    // 좁은 화면에서는 말풍선이 지문을 오래 가리지 않도록 조금 짧게
    let dur = ms || 4400;
    if (typeof window.matchMedia === "function" && window.matchMedia("(max-width: 899px)").matches) dur = Math.min(dur, 3000);
    mascotTimer = setTimeout(() => b.classList.remove("show"), dur);
  }
  function paintMascot(pageObj) {
    const box = $("#mascot");
    if (!box) return;
    const line = pageObj && MASCOT_LINES[pageObj.type];
    box.classList.toggle("on", !!line);
    // 좁은 화면의 읽기 페이지에서는 말풍선이 지문을 가리지 않도록 띄우지 않습니다.
    const narrow = typeof window.matchMedia === "function" && window.matchMedia("(max-width: 899px)").matches;
    if (line && !(narrow && (pageObj.type === "read" || pageObj.type === "fluency"))) cheer(line, 3600);
  }
  function sparkleAt(x, y, n) {
    for (let i = 0; i < (n || 10); i++) {
      const s = document.createElement("span");
      s.className = "spark";
      const a = Math.random() * Math.PI * 2, r = 16 + Math.random() * 34;
      s.style.left = x + "px";
      s.style.top = y + "px";
      s.style.setProperty("--dx", Math.cos(a) * r + "px");
      s.style.setProperty("--dy", Math.sin(a) * r + "px");
      s.style.animationDelay = Math.random() * 0.1 + "s";
      document.body.appendChild(s);
      setTimeout(() => s.remove(), 950);
    }
  }
  function stampOnce(d, kind, msg) {
    const key = `${d}-${kind}`;
    if (state.stamp[key]) return false;
    state.stamp[key] = true; save();
    const target = $("#sheetRight .page") || $("#sheetLeft .page");
    if (target) {
      const el = document.createElement("div");
      el.className = "page-stamp pop";
      el.innerHTML = `<span class="ps-star">★</span><b>참 잘했어요</b><i>${esc(kind)}</i>`;
      target.appendChild(el);
      setTimeout(() => el.classList.remove("pop"), 820);
      setTimeout(() => el.remove(), 4200);
    }
    burstConfetti();
    SFX.star();
    if (msg) cheer(msg, 4600);
    refreshStars();
    return true;
  }
  function setTool(tool) {
    state.tool = tool; save();
    $$(".ptool").forEach((b) => {
      const on = b.getAttribute("data-tool") === tool;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", String(on));
    });
    $$("[data-passage]").forEach((p) => p.setAttribute("data-tool", tool));
    const hint = $("[data-tool-hint]");
    if (hint) hint.textContent = TOOL_HINT[tool];
  }
  function togglePen(el, d) {
    const key = el.getAttribute("data-w").split(":")[1];
    const arr = state.pen[d] || (state.pen[d] = []);
    const at = arr.indexOf(key);
    const tap = el.querySelector(".tap-hint");
    if (tap) tap.remove();
    $$(".tap-hint").forEach((x) => x.remove());
    if (at >= 0) {
      arr.splice(at, 1);
      el.classList.remove("circl");
      const s = el.querySelector(".pen-ring");
      if (s) s.remove();
      cheer("지웠어요. 다른 낱말에도 그려 볼까요?");
    } else {
      arr.push(key);
      el.classList.add("circl");
      el.insertAdjacentHTML("beforeend", BF_ILL.penRing());
      if (arr.length === 1) cheer("쓱! 파란 동그라미가 그려졌어요.");
    }
    save();
    updateCounts(d);
    if (arr.length >= 3) stampOnce(d, "읽기", "파란 낱말을 세 개나 찾았어!");
  }
  function toggleFlip(btn) {
    const parts = btn.getAttribute("data-flip").split(":").map(Number);
    const key = `${parts[0]}-${parts[1]}`;
    const on = !state.flip[key];
    state.flip[key] = on; save();
    btn.classList.toggle("flipped", on);
    const f = btn.querySelector(".fc-front"), b2 = btn.querySelector(".fc-back");
    if (f) f.setAttribute("aria-hidden", String(on));
    if (b2) b2.setAttribute("aria-hidden", String(!on));
    if (on) {
      const b = btn.getBoundingClientRect();
      sparkleAt(b.left + b.width / 2, b.top + b.height / 2, 6);
      SFX.flip();
      cheer("뜻이 짠! 하고 나타났지?");
    }
    updateCounts(parts[0]);
  }
  function putChip(btn) {
    const parts = btn.getAttribute("data-put").split(":").map(Number);
    const d = parts[0], i = parts[1];
    const word = btn.getAttribute("data-word");
    const day = D.days[d - 1];
    const target = day.words[i];
    const blank = document.querySelector(`[data-blank="${d}:${i}"]`);
    if (!blank || !target) return;
    const fb = document.querySelector(`[data-chip-fb="${d}:${i}"]`);
    if (word !== target.word) {
      btn.classList.add("wrong");
      setTimeout(() => btn.classList.remove("wrong"), 520);
      if (fb) { fb.textContent = "음, 다시 볼까요? 단서를 한 번 더 읽어 봐요."; fb.className = "chip-fb bad"; }
      cheer("아니야, 괜찮아! 단서를 다시 읽어 보자.");
      return;
    }
    const a = btn.getBoundingClientRect(), b = blank.getBoundingClientRect();
    const ghost = btn.cloneNode(true);
    ghost.className = "wchip ghost";
    ghost.style.cssText = `position:fixed;left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px;margin:0;z-index:9999;pointer-events:none;display:grid;place-items:center`;
    document.body.appendChild(ghost);
    requestAnimationFrame(() => {
      ghost.style.transition = "transform .42s cubic-bezier(.34,1.3,.64,1), opacity .42s";
      ghost.style.transform = `translate(${b.left + b.width / 2 - (a.left + a.width / 2)}px, ${b.top + b.height / 2 - (a.top + a.height / 2)}px) scale(.72)`;
    });
    btn.classList.add("used");
    setTimeout(() => {
      ghost.remove();
      blank.textContent = word;
      blank.classList.add("solved");
      state.chip[`${d}-${i}`] = word; save();
      if (fb) { fb.textContent = "딱 맞았어요! 문장이 완성됐어요 ✨"; fb.className = "chip-fb good"; }
      blank.classList.remove("drop");
      void blank.offsetWidth;
      blank.classList.add("drop");
      const r = blank.getBoundingClientRect();
      sparkleAt(r.left + r.width / 2, r.top + r.height / 2, 9);
      SFX.correct();
      updateCounts(d);
      const all = day.words.every((w, k) => (state.chip[`${d}-${k}`] || "") === w.word);
      if (all) stampOnce(d, "낱말", "낱말 두 개를 다 끼워 넣었어!");
      else cheer("딱! 맞았어. 이제 이 낱말은 내 거야.");
    }, 430);
  }

  /* ---------------- 7대 테마 책장 ---------------- */
  function themeById(id) { return (D.themes || []).find((t) => t.id === id); }
  function dayTheme(d) {
    const day = D.days[d - 1];
    if (!day) return null;
    return (D.themes || []).find((t) => t.day === d) || { name: day.theme || day.tag, emoji: day.art || "📚" };
  }
  /* 표지용: 아주 작은 테마 칩 한 줄 */
  function coverThemeStrip() {
    const th = D.themes || [];
    if (!th.length) return "";
    return `<div class="cover-themes" aria-label="7대 테마 책장 미리보기">
      <span class="ct-label">7대 테마 책장</span>
      ${th.map((t) => `<span class="ct-chip${t.day ? " in" : ""}">${t.emoji} ${esc(t.name)}</span>`).join("")}
    </div>`;
  }
  /* 목차용: 테마 카드 책장 */
  function themeShelf() {
    const th = D.themes || [];
    if (!th.length) return "";
    return `<div class="themeshelf" aria-label="7대 테마 책장">
      <div class="ts-head">
        <b>7대 테마 책장</b>
        <span>구독하면 매주 다른 분야의 글을 만나요</span>
      </div>
      <div class="ts-grid">
        ${th.map((t) => {
          const day = t.day ? D.days[t.day - 1] : null;
          return `<div class="ts-card${t.day ? " in" : " soon"}">
            <span class="ts-emoji" aria-hidden="true">${t.emoji}</span>
            <span class="ts-body">
              <span class="ts-name">${esc(t.name)}</span>
              <span class="ts-line">${esc(t.line)}</span>
            </span>
            ${day ? `<span class="ts-badge">체험판 ${t.day}일차</span>` : `<span class="ts-badge ghost">다음 코스</span>`}
          </div>`;
        }).join("")}
      </div>
      <p class="ts-foot">이번 5일 체험판은 <b>${th.filter((t) => t.day).map((t) => esc(t.name)).join(" · ")}</b> 다섯 가지로 구성했어요.</p>
    </div>`;
  }

  /* ---------------- 표지 ---------------- */
  function renderCover(idx) {
    return `<article class="page page-cover" style="min-height:100%">
      <div class="cover">
        <div class="cover-top">
          <div class="cover-brand">${D.brand.en}</div>
          <div class="cover-badge">5일 체험판</div>
        </div>
        ${BF_ILL.scene("cover", "illo-cover")}
        <div class="cover-mid">
          <div class="cover-day">5 DAYS · 하루 25분 · 7대 테마</div>
          <h1>한 장씩 넘기면<br><span>생각이 자라요</span></h1>
          <p>동그라미를 쓱 그리고, 카드를 톡 뒤집고,<br>낱말을 콕 끼워 넣어요. 아기 토끼 <b>솜이</b>와 함께요.</p>
          ${coverThemeStrip()}
        </div>
        <div class="cover-bottom">
          <div class="cover-cta-wrap">
            <button class="cover-cta" data-goto="2">1일차 무료로 시작 <span>→</span></button>
            <button class="cover-mission" type="button" data-mission-open>🎯 오늘의 미션 · 도장판</button>
          </div>
          <div class="cover-free">카드 등록 없이<br>1일차 전체를 볼 수 있어요</div>
        </div>
      </div>
    </article>`;
  }

  /* ---------------- 이 책에 대하여 ---------------- */
  function renderColophon(idx) {
    return `<article class="page">
      <div class="kicker"><span class="dot" style="--accent:#1E4B46"></span>이 책에 대하여</div>
      <h1 class="page-title">한 장씩 넘기는<br>25분 문해력 루틴</h1>
      <p class="page-sub">종이 학습지처럼 넘기고, 디지털처럼 바로 채점합니다. 아이가 혼자 끝낼 수 있게 설계했어요.</p>
      <div class="note" style="margin-bottom:10px">
        <b>이렇게 써요 · 9단계</b><br>
        ${D.routine.map((r, i) => `${i + 1}) ${esc(r.step)} — ${esc(r.desc)}`).join("<br>")}
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px">
        <div class="mini-step" style="text-align:left;padding:10px"><b>아이 화면</b>큰 버튼, 짧은 문장, 바로 칭찬</div>
        <div class="mini-step" style="text-align:left;padding:10px"><b>부모님 페이지</b>정답 예시, 채점 포인트, 근거 배지</div>
      </div>
      <div class="ev-chips" style="margin-bottom:10px">
        <button class="ev-chip" type="button" data-goto="4"><span class="ev-ico">📚</span><span class="ev-label">이 워크북의 연구 근거 보기</span><b>8가지</b></button>
      </div>
      <p class="fine" style="margin-top:auto">
        이 앱은 상용 서비스 프로토타입입니다. 아이가 입력한 내용은 <b>이 브라우저 안에만</b> 저장되며 서버로 전송되지 않습니다.
        개인정보(이름·학교·연락처)는 수집하지 않습니다.
      </p>
      ${foot(idx, "북플립 주니어 · 프로토타입")}
    </article>`;
  }

  /* ---------------- 맞춤 설정 ---------------- */
  function renderOnboard(idx) {
    const g = D.grades.find((x) => x.id === state.grade) || D.grades.find((x) => x.id === "g2");
    const it = D.interests.find((x) => x.id === state.interest);
    return `<article class="page">
      <div class="kicker"><span class="dot"></span>맞춤 설정 · 30초</div>
      <h1 class="page-title">우리 아이에게 맞는<br>코스를 골라 주세요</h1>
      <p class="page-sub">학년과 관심 분야를 고르면, 읽기 난이도와 예시 문장이 그에 맞게 준비됩니다.</p>

      <p class="step-label">1. 학년</p>
      <div class="opt-grid cols-4" role="group" aria-label="학년 선택">
        ${D.grades.map((x) => `
          <button class="opt" data-grade="${x.id}" aria-pressed="${state.grade === x.id}">
            <span class="t">${esc(x.label)}</span><span class="s">${esc(x.note)}</span>
          </button>`).join("")}
      </div>

      <p class="step-label">2. 요즘 관심 분야</p>
      <div class="opt-grid cols-2" role="group" aria-label="관심 분야 선택">
        ${D.interests.map((x) => `
          <button class="opt" data-interest="${x.id}" aria-pressed="${state.interest === x.id}">
            <span class="t">${x.emoji} ${esc(x.label)}</span><span class="s">${x.id === "science" ? "이번 코스" : "준비 중"}</span>
          </button>`).join("")}
      </div>

      <div style="display:flex;gap:8px;margin:0 0 12px">
        <button class="btn" data-goto="3" ${state.interest ? "" : "disabled"}>5일 코스 보기 →</button>
        <button class="btn ghost" data-goto="5">바로 1일차</button>
      </div>

      <div class="summary" data-summary>
        ${it
          ? `<b>${esc(g.label)} · ${esc(it.label)}</b> 코스를 준비했어요. 이번 샘플은 <b>초2 · 탐구형</b> 5일 내용으로 열립니다.`
          : `<b>${esc(g.label)}</b> 선택됨. 관심 분야를 고르면 코스가 완성돼요.`}
        <div style="margin-top:6px;color:var(--ink-3);font-size:11px">샘플 콘텐츠는 '초2 · 탐구형'으로 고정되어 있습니다. 예비초·초1용은 지문을 2~3문장으로 줄이고 받아쓰기 대신 소리 내어 읽기만 하도록 조정합니다.</div>
      </div>
      ${foot(idx, "맞춤 설정")}
    </article>`;
  }

  /* ---------------- 목차 ---------------- */
  function renderTOC(idx) {
    const total = totalStars();
    return `<article class="page">
      <div class="kicker"><span class="dot"></span>목차 · 5일 코스</div>
      <h1 class="page-title">무엇을 배우나요?</h1>
      <p class="page-sub">하루에 한 주제, 11쪽. 다섯 가지 테마로 구성했고, 1일차는 무료로 전체가 열려 있어요.</p>
      ${themeShelf()}
      <div class="toc-mission">
        <button class="btn small accent" type="button" data-mission-open>🎯 오늘의 미션 · 도장판 열기</button>
        <span class="toc-mission-n">미션 3개 → 도장 1개 · 5개 모으면 쿠폰</span>
      </div>
      <ul class="toc">
        ${D.days.map((d) => {
          const st = dayStats(d.n);
          const locked = d.n > 1 && !state.unlocked;
          const tm = dayTheme(d.n);
          return `<li>
            <button class="toc-item ${locked ? "locked" : ""}" data-goto="${OPENER(d.n)}">
              <span class="toc-thumb" aria-hidden="true"><img src="assets/img/day${d.n}.webp" alt="" width="1200" height="800" loading="lazy" decoding="async" /></span>
              <span class="toc-n" style="color:${d.accent}">${String(d.n).padStart(2, "0")}</span>
              <span class="toc-body">
                <span class="toc-t">${esc(d.topic)}</span>
                <span class="toc-s">${esc(d.tag)} · 25분</span>
              </span>
              <span class="toc-stars">${"★".repeat(st.stars)}${"☆".repeat(STAR_KINDS.length - st.stars)}</span>
              <span class="toc-lock">${locked ? "🔒" : "›"}</span>
            </button>
          </li>`;
        }).join("")}
      </ul>
      <div class="toc-foot">
        <span>하루 25분 · 9단계</span>
        <span>모은 별 <b>${total}</b> / ${MAX_STARS}</span>
      </div>
      ${foot(idx, "목차")}
    </article>`;
  }

  /* ---------------- 연구 근거 ---------------- */
  function renderResearch(idx) {
    return `<article class="page research">
      <div class="kicker"><span class="dot" style="--accent:#1E4B46"></span>이 워크북의 근거</div>
      <h1 class="page-title">왜 이렇게<br>만들었나요?</h1>
      <p class="page-sub" style="margin-bottom:10px">9단계 활동마다 실제 실험·메타분석에서 확인된 방법을 하나씩 붙였습니다. 수치는 원문에서 확인한 값입니다.</p>
      ${D.academySteps ? `<div class="ac-steps">
        <p class="step-label" style="color:#1E4B46">국어·독서논술 학원 수업 구조를 옮겼어요</p>
        ${D.academySteps.map((s) => `<div class="acs"><b>${esc(s.n)} ${esc(s.name)}</b><span>${esc(s.desc)}</span><i>${esc(s.from)}</i></div>`).join("")}
        <p class="fine">한우리독서토론논술·문해원·대교 솔루니·리딩엠의 공개 자료와 수업 후기를 교차 확인해 공통 단계만 뽑았습니다.</p>
      </div>` : ""}
      <div class="ev-cards">
        ${D.evidence.map((e) => `
          <button class="ev-card" type="button" data-ev-open="${e.id}">
            <div class="ev-card-top"><span class="ev-label">${esc(e.label)}</span><b>${esc(e.stat)}</b></div>
            <div class="ev-card-src">${esc(e.source)}</div>
            <div class="ev-card-apply">→ ${esc(e.apply)}</div>
          </button>`).join("")}
      </div>
      <p class="fine" style="margin-top:auto">효과크기는 연구자가 만든 검사에서 크게, 표준화 검사에서 작게 나오는 경향이 있습니다. 이 앱은 점수 향상을 약속하지 않고, 매일 같은 순서로 직접 해 보는 횟수를 늘리는 데 초점을 둡니다.</p>
      ${foot(idx, "연구 근거")}
    </article>`;
  }

  /* ---------------- 1일차 표지 ---------------- */
  const KID_ICO = { opener: "✨", before: "🧠", read: "📖", fluency: "🎤", words: "🔤", questions: "🔎", organize: "🧩", think: "💬", write: "✏️", speech: "🎉", parent: "👩‍👦" };

  function starDots(d) {
    const st = dayStats(d);
    return `<div class="star-dots" aria-label="별 ${st.stars}개 / ${STAR_KINDS.length}개">` +
      STAR_KINDS.map((k, i) => `<span class="sdot${st.flags[i] ? " on" : ""}" data-sdot="${d}-${i}" title="${k}">${st.flags[i] ? "★" : "☆"}</span>`).join("") +
      `</div>`;
  }

  function renderOpener(idx, d) {
    const day = D.days[d - 1];
    const locked = d > 1 && !state.unlocked;
    const tm = dayTheme(d) || {};
    const norm = (s) => String(s || "").replace(/[\s·ㆍ]/g, "");
    const showTheme = tm.name && norm(tm.name) !== norm(day.tag);
    return `<article class="page page-opener" style="--accent:${day.accent};--accent-soft:${day.accentSoft}">
      ${BF_ILL.scene(d, "illo-hero")}
      <div class="kicker"><span class="k-ico">${KID_ICO.opener}</span>${d}일차 · ${esc(day.tag)}
        ${showTheme ? `<span class="k-theme">${tm.emoji || ""} ${esc(tm.name)}</span>` : ""}</div>
      <h1 class="opener-title">${esc(day.topic)}</h1>
      <p class="opener-lead">${esc(day.lead || day.goal)}</p>
      ${starDots(d)}
      <button class="big-start" type="button" style="background:${day.accent}" data-goto="${idx + 1}">
        ${locked ? "미리보기로 열기" : "시작하기"} <span>→</span>
      </button>
      <div class="opener-foot">
        <span class="of-left">11쪽 · 25분</span>
        ${d < 5 ? `<button class="link-next" type="button" data-goto="${OPENER(d + 1)}">${d + 1}일차 ›</button>` : `<button class="link-next" type="button" data-goto="${PRAISE_PAGE}">칭찬 카드 ›</button>`}
      </div>
      ${foot(idx, `${d}일차 표지`)}
    </article>`;
  }

  /* ---------------- 읽기 전 · 호기심 열기 (한우리 '생각열기' / 솔루니 '독서 전') ---------------- */
  function renderBefore(idx, d) {
    const day = D.days[d - 1];
    const b = day.before;
    if (!b) return renderOpener(idx, d);
    const pick = state.predict[d];
    const correctIdx = b.predict.options.findIndex((o) => o.ok);
    const knows = state.know[d] || [];
    const bgPick = state.bgq[d];
    return `<article class="page page-before" style="--accent:${day.accent};--accent-soft:${day.accentSoft}">
      <div class="kicker"><span class="k-ico">${KID_ICO.before}</span>${d}일차 · 읽기 전</div>
      <h1 class="page-title sm">읽기 전에<br>먼저 맞혀 봐요</h1>
      <p class="page-sub">정답을 몰라도 괜찮아요. 짐작하고 나서 읽으면 머리에 더 오래 남아요.</p>

      <div class="ac-card">
        <p class="step-label">1. 제목 보고 맞히기</p>
        <p class="ac-q">${esc(b.predict.q)}</p>
        <div class="predict-grid">
          ${b.predict.options.map((o, i) => {
            const on = pick === i;
            const cls = pick == null ? "" : (o.ok ? " right" : (on ? " wrong" : " dim"));
            return `<button class="predict-opt${cls}" type="button" data-predict="${d}-${i}" aria-pressed="${on}">
              <span class="po-num">${i + 1}</span><span class="po-txt">${esc(o.t)}</span>${pick != null && o.ok ? `<span class="po-ok">✓</span>` : ""}
            </button>`;
          }).join("")}
        </div>
        <p class="ac-fb" data-predict-fb>${pick == null ? "" : (b.predict.options[pick].ok
          ? "맞혔어요! 이 글의 주제예요. 읽으면서 어떻게 설명하는지 봐요."
          : `아쉬워요. 이 글은 ‘${esc(b.predict.options[correctIdx].t)}’에 대한 글이에요.`)}</p>
      </div>

      <div class="ac-card">
        <p class="step-label">2. 내가 아는 것 톡톡 <span class="step-sub">${knows.length}/3</span></p>
        <div class="know-chips">
          ${b.knows.map((k, i) => `<button class="know-chip${knows.includes(i) ? " on" : ""}" type="button" data-know="${d}-${i}" aria-pressed="${knows.includes(i)}">
            <span class="kc-box">${knows.includes(i) ? "✓" : ""}</span><span>${esc(k)}</span>
          </button>`).join("")}
        </div>
        <p class="ac-hint">기억나는 것만 눌러도 돼요.</p>
      </div>

      <div class="ac-card">
        <p class="step-label">3. 배경지식 확인</p>
        <p class="ac-q">${esc(b.bg.q)}</p>
        <div class="bg-opts">
          ${b.bg.options.map((o, i) => {
            const cls = bgPick == null ? "" : (i === b.bg.correct ? " right" : (bgPick === i ? " wrong" : ""));
            return `<button class="bg-opt${cls}" type="button" data-bg="${d}-${i}">${esc(o)}</button>`;
          }).join("")}
        </div>
        <p class="ac-fb" data-bg-fb>${bgPick == null ? "" : (bgPick === b.bg.correct ? "✓ 맞아요. " + esc(b.bgNote) : "✗ 다시 골라 봐요. 글을 읽으면 저절로 알게 돼요.")}</p>
      </div>

      <div class="ac-card">
        <p class="step-label">4. 궁금한 것 하나</p>
        <textarea class="field" rows="2" data-field="wonder:${d}" placeholder="${esc(b.wonder)}" aria-label="궁금한 것">${esc(state.wonder[d] || "")}</textarea>
        <p class="ac-hint">이 질문은 마지막 ‘생각 나누기’에서 다시 써요.</p>
      </div>
      ${foot(idx, `${d}일차 · 읽기 전`)}
    </article>`;
  }

  /* ---------------- 읽기 ---------------- */
  const TOOL_HINT = {
    pen: "낱말을 콕 누르면 파란 동그라미가 쓱!",
    marker: "문장을 누르면 노란 형광펜이 칠해져요"
  };

  function animCard(d, day) {
    if (!window.BF_ANIM) return "";
    const narrow = typeof window.matchMedia === "function" && window.matchMedia("(max-width: 899px)").matches;
    const opened = state.anim[d] === undefined ? !narrow : !!state.anim[d];
    return `<div class="anim-card${opened ? "" : " collapsed"}" data-anim="${d}">
      <button class="anim-toggle" type="button" data-anim-toggle="${d}" aria-expanded="${opened}">
        <span class="anim-badge">10초 애니메이션</span>
        <span class="anim-toggle-t">${opened ? "접어 두기" : "펼쳐서 보기"}</span>
        <span class="anim-chev" aria-hidden="true">${opened ? "▴" : "▾"}</span>
      </button>
      <div class="anim-body">
        <canvas class="anim-canvas" data-anim-canvas="${d}" width="720" height="360"
          aria-label="${esc(day.topic)} 10초 애니메이션"></canvas>
        <p class="anim-caption">${esc(BF_ANIM.caption(d))}</p>
        <div class="anim-ctrl">
          <button class="anim-play" type="button" data-anim-play="${d}" aria-label="재생">▶</button>
          <input class="anim-range" type="range" min="0" max="10" step="0.05" value="0"
            data-anim-range="${d}" aria-label="애니메이션 시간(0~10초)">
          <span class="anim-time" data-anim-time="${d}">0.0초</span>
        </div>
      </div>
    </div>`;
  }

  /* 문단별 핵심어 콕 (한우리·문해원 '문단 중심내용·핵심어') */
  function coreBlock(d, day) {
    const core = day.core || [];
    if (!core.length) return "";
    const ok = core.filter((c, i) => state.core[`${d}-c${i}`] === c.key).length;
    return `<div class="core-box">
      <p class="step-label">문단마다 핵심어 하나 콕! <span class="step-sub">${ok}/${core.length}</span></p>
      ${core.map((c, i) => {
        const pick = state.core[`${d}-c${i}`];
        return `<div class="core-row" data-core-row="${d}-${i}">
          <span class="core-no">${i + 1}문단</span>
          <div class="core-opts">
            ${c.options.map((o, j) => {
              const cls = pick == null ? "" : (j === c.key ? " right" : (pick === j ? " wrong" : ""));
              return `<button class="core-chip${cls}" type="button" data-core="${d}-${i}-${j}">${esc(o)}${pick != null && j === c.key ? " ✓" : ""}</button>`;
            }).join("")}
          </div>
        </div>`;
      }).join("")}
      <p class="ac-hint">그 문단이 말하는 가장 중요한 낱말을 골라요.</p>
    </div>`;
  }

  function renderRead(idx, d) {
    const day = D.days[d - 1];
    const marked = state.mark[d] || [];
    const pen = state.pen[d] || [];
    const tool = state.tool || "pen";
    let sIdx = 0;
    const paras = day.passage.map((p) => {
      const sentences = p.match(/[^.!?]+[.!?]?/g) || [p];
      const inner = sentences.map((s) => {
        const si = sIdx++;
        let wi = 0;
        const t = s.split(/(\s+)/).map((tok) => {
          if (!tok.trim()) return tok;
          const k = `${si}-${wi++}`;
          const on = pen.includes(k);
          const hint = (!pen.length && !marked.length && k === "0-0") ? `<span class="tap-hint" aria-hidden="true">여기 콕!</span>` : "";
          return `<span class="wd${on ? " circl" : ""}" data-w="${d}:${k}">${esc(tok)}${on ? BF_ILL.penRing() : ""}${hint}</span>`;
        }).join("");
        return `<span class="sent${marked.includes(si) ? " marked" : ""}" data-sent="${d}-${si}" role="button" tabindex="0">${t}</span>`;
      }).join("");
      return `<p>${inner}</p>`;
    }).join("");
    return `<article class="page page-read" style="--accent:${day.accent};--accent-soft:${day.accentSoft}">
      <div class="kicker"><span class="k-ico">${KID_ICO.read}</span>${d}일차 · 읽기</div>
      ${animCard(d, day)}
      <div class="pen-tools" data-tool-wrap="${d}" data-tool="${tool}">
        <button class="ptool${tool === "pen" ? " on" : ""}" type="button" data-tool="pen" aria-pressed="${tool === "pen"}"><span class="pt-ico">✏️</span>파란 동그라미</button>
        <button class="ptool${tool === "marker" ? " on" : ""}" type="button" data-tool="marker" aria-pressed="${tool === "marker"}"><span class="pt-ico">🖍</span>형광펜</button>
      </div>
      <p class="ptool-hint" data-tool-hint>${TOOL_HINT[tool]}</p>
      <div class="passage" data-passage="${d}" data-tool="${tool}">${paras}</div>
      <div class="mark-bar">
        <span class="counts"><b data-pen-count="${d}">${pen.length}</b> 동그라미 · <b data-mark-count="${d}">${marked.length}</b> 형광펜</span>
        <span class="hint-soft">다시 누르면 지워져요</span>
      </div>
      ${coreBlock(d, day)}
      <p class="read-tip">${esc(day.readTip)}</p>
      ${foot(idx, `${d}일차 · 읽기`)}
    </article>`;
  }

  /* ---------------- 소리 내어 읽기 (개편 5) ---------------- */
  const RA_COPY = (D.readAloud || {});
  function raAudio(day) {
    const A = window.BF_AUDIO;
    if (!A || !A.days) return null;
    const set = A.days[String(day)];
    return set && set.clips && set.clips.length ? set : null;
  }
  function raDoneLabel(d) {
    return state.readAloud[d] ? (RA_COPY.doneAfter || "오늘도 또박또박 잘 읽었어요!") : (RA_COPY.done || "다 읽었어요 · 별 받기");
  }
  function renderFluency(idx, d) {
    const day = D.days[d - 1];
    const au = raAudio(d);
    const clips = au ? au.clips : [];
    const tips = (day.fluency.tips || []);
    const done = !!state.readAloud[d];
    const total = au ? Math.round(au.total) : 0;
    return `<article class="page page-fluency" style="--accent:${day.accent};--accent-soft:${day.accentSoft}">
      <div class="kicker"><span class="k-ico">${KID_ICO.fluency}</span>${d}일차 · 소리 내어 읽기</div>
      <h1 class="page-title sm">${esc(RA_COPY.title || "또박또박,")}<br>${esc(RA_COPY.titleTail || "뜻을 생각하며 읽어요")}</h1>
      <p class="page-sub" style="margin-bottom:10px">${esc(RA_COPY.sub || "")}</p>

      <div class="ra-tabs" role="tablist" aria-label="읽기 방법 고르기">
        <button class="ra-tab on" type="button" role="tab" aria-selected="true" data-ra-tab="listen"><span class="ra-tab-ico">🎧</span>듣고 따라 읽기</button>
        <button class="ra-tab" type="button" role="tab" aria-selected="false" data-ra-tab="rec"><span class="ra-tab-ico">🎙️</span>내 목소리 녹음</button>
      </div>

      <section class="ra-panel" data-ra-panel="listen" role="tabpanel">
        <div class="ra-player" data-ra-player="${d}">
          <button class="ra-play" type="button" data-ra="play" aria-label="처음부터 끝까지 듣기" ${clips.length ? "" : "disabled"}>▶</button>
          <div class="ra-player-main">
            <div class="ra-player-top">
              <b data-ra-title>처음부터 끝까지 듣기</b>
              <span class="ra-time" data-ra-time>0:00 / ${total ? "0:" + String(total).padStart(2, "0") : "-"}</span>
            </div>
            <div class="ra-track" data-ra-track role="progressbar" aria-label="낭독 진행" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i data-ra-bar></i></div>
          </div>
          <div class="ra-speed" role="group" aria-label="읽는 속도">
            <button type="button" class="on" data-ra-speed="1" aria-pressed="true">1.0x <i>보통</i></button>
            <button type="button" data-ra-speed="slow" aria-pressed="false">0.85x <i>천천히</i></button>
          </div>
        </div>
        <p class="ra-status" data-ra-status>${clips.length ? "성우가 읽어 주는 소리를 들으며 손가락으로 따라가 보세요." : "낭독 음성을 불러오지 못했어요. 기기 음성으로 읽어 드릴게요."}</p>

        <div class="ra-block">
          <p class="ra-h"><span class="ra-num">1</span>한 줄씩 듣고 따라 읽기</p>
          <div class="chunk-lines">
            ${(clips.length ? clips : day.fluency.chunks.map((c) => ({ text: c }))).map((c, i) => `
              <div class="chunk-line" data-ra-line="${i}">
                <button class="chunk-play" type="button" data-ra-clip="${i}" aria-label="${i + 1}번째 줄 듣기">▶</button>
                <span class="chunk-txt">${chunkHTML(c.text)}</span>
              </div>`).join("")}
          </div>
          <p class="ra-note">빗금(<b>/</b>)에서 한 박자 쉬고 숨을 골라요.</p>
        </div>

        ${tips.length ? `<div class="ra-tips">
          <p class="ra-h"><span class="ra-num">2</span>어떻게 읽을까?</p>
          ${tips.map((t) => `<div class="ra-tip">
            <b>${esc(t.title)}</b>
            <p>${esc(t.body)}</p>
            ${t.eg ? `<p class="ra-eg">‘${esc(t.eg)}’</p>` : ""}
          </div>`).join("")}
        </div>` : ""}

        <p class="ra-note" style="margin-top:11px">${esc(RA_COPY.notice || "")}</p>
      </section>

      <section class="ra-panel" data-ra-panel="rec" role="tabpanel" hidden>
        <div class="rec-box" data-rec-state="idle">
          <div class="rec-top">
            <div class="rec-timer" data-rec-timer>00:00</div>
            <div class="rec-wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
            <span class="rec-live-label">녹음 중</span>
          </div>
          <div class="rec-btns">
            <button class="btn small accent" type="button" style="background:${day.accent}" data-rec="start">🎙️ 녹음 시작</button>
            <button class="btn small ghost" type="button" data-rec="stop" disabled>■ 그만</button>
          </div>
          <p class="rec-hint" data-rec-hint>마이크를 켜면 바로 녹음이 시작돼요. 아래 지문을 보며 읽어 보세요.</p>
        </div>

        <div class="rec-read">
          <p class="rec-read-h"><span>📖</span>이 지문을 보며 읽어 보세요</p>
          <div class="rec-passage">
            ${(clips.length ? clips : day.fluency.chunks.map((c) => ({ text: c }))).map((c) => `<p>${chunkHTML(c.text)}</p>`).join("")}
          </div>
          <p class="ra-note">빗금(<b>/</b>)에서 한 박자 쉬고 숨을 골라요.</p>
        </div>

        <div class="rec-result" data-rec-result hidden>
          <p class="ra-h"><span class="ra-num">▶</span>내 목소리 들어 보기</p>
          <audio controls preload="metadata" data-rec-audio aria-label="내가 읽은 목소리 녹음"></audio>
          <div class="rec-actions">
            <button class="btn small ghost" type="button" data-rec="again">다시 녹음</button>
          </div>
        </div>
        <p class="rec-msg" data-rec-msg hidden></p>
      </section>

      <div class="ra-reward">
        <button class="ra-done${done ? " on" : ""}" type="button" data-ra-done="${d}" ${done ? "disabled aria-disabled=\"true\"" : ""}>${done ? "★ " : ""}${esc(raDoneLabel(d))}</button>
        <p class="ra-reward-note">읽고 나서 누르면 오늘의 ‘소리 내어 읽기’ 별을 받아요.</p>
      </div>
      ${foot(idx, `${d}일차 · 소리 내어 읽기`)}
    </article>`;
  }

  /* ---------------- 핵심 단어 ---------------- */
  function wordCard(w, d, i) {
    const flipped = !!state.flip[`${d}-${i}`];
    const answer = state.chip[`${d}-${i}`] || "";
    const solved = answer === w.word;
    const chips = (w.chips && w.chips.length ? w.chips : [w.word]).slice();
    const parts = w.example.split(/\(\s*\)/);
    const before = parts[0] || "";
    const after = parts.slice(1).join("");
    return `<div class="word-block">
      <div class="flip-wrap">
        <button class="flip-card${flipped ? " flipped" : ""}" type="button" data-flip="${d}:${i}" aria-label="${esc(w.word)} 뜻 카드 뒤집기">
          <span class="fc-face fc-front" aria-hidden="${flipped}">
            <span class="fc-tag">${esc(w.clueType)}</span>
            <span class="fc-word">${esc(w.word)}</span>
            <span class="fc-clue">${esc(w.clue)}</span>
            <span class="fc-tip">톡 눌러 뜻 보기 ↻</span>
          </span>
          <span class="fc-face fc-back" aria-hidden="${!flipped}">
            <span class="fc-tag back">뜻</span>
            <span class="fc-mean">${esc(w.mean)}</span>
            <span class="fc-ex"><i>이렇게 써요</i>${esc(String(w.example || "").replace(/\(\s*\)/, "‘" + w.word + "’"))}</span>
            <span class="fc-tip">한 번 더 누르면 접혀요</span>
          </span>
        </button>
      </div>
      <p class="blank-sent">${esc(before)}<span class="blank${solved ? " solved" : ""}" data-blank="${d}:${i}">${solved ? esc(w.word) : "&nbsp;"}</span>${esc(after)}</p>
      <div class="word-chips" data-chips="${d}:${i}">
        ${chips.map((c) => `<button class="wchip${solved && c === w.word ? " used" : ""}" type="button" data-put="${d}:${i}" data-word="${esc(c)}">${esc(c)}</button>`).join("")}
      </div>
      <p class="chip-fb" data-chip-fb="${d}:${i}">${solved ? "딱 맞았어요! 문장이 완성됐어요 ✨" : ""}</p>
    </div>`;
  }

  function renderWords(idx, d) {
    const day = D.days[d - 1];
    return `<article class="page page-words" style="--accent:${day.accent};--accent-soft:${day.accentSoft}">
      <div class="kicker"><span class="k-ico">${KID_ICO.words}</span>${d}일차 · 낱말</div>
      <h1 class="page-title sm">낱말 카드를 톡!</h1>
      <p class="page-sub">단서를 읽고 뜻을 짐작한 뒤, 카드를 눌러 확인해요.</p>
      ${day.words.map((w, i) => wordCard(w, d, i)).join("")}
      ${foot(idx, `${d}일차 · 핵심 단어`)}
    </article>`;
  }
  /* ---------------- 독해 ---------------- */
  function qCardHTML(day, d, i) {
    const q = day.questions[i];
    const pick = state.evidence[`${d}-q${i}`];
    const correct = q.evidence.correct;
    return `
      <div class="q-card">
        <div class="q-top"><span class="q-num">Q${i + 1}</span><span class="q-type">${esc(q.type)}</span></div>
        <p class="q-text">${esc(q.q)}</p>
        <div class="ev-pick">
          <p class="ev-ask">🔎 근거 문장을 콕!</p>
          <div class="ev-opts">
            ${q.evidence.options.map((o, oi) => {
              const sel = pick === oi;
              const cls = sel ? (oi === correct ? "picked right" : "picked wrong") : (pick != null && oi === correct ? "hint-right" : "");
              return `<button class="ev-opt ${cls}" type="button" data-ev-pick="${d}-${i}-${oi}">
                <span class="ev-oi">${oi + 1}</span><span class="ev-txt">${esc(o)}</span>${sel ? BF_ILL.penRing() : ""}
              </button>`;
            }).join("")}
          </div>
          <p class="ev-fb">${pick == null ? "" : (pick === correct ? "✓ 맞아요, 이 문장이 근거예요!" : "✗ 다시 찾아봐요, 초록 표시를 봐요")}</p>
        </div>
        <textarea class="field" rows="2" data-field="q:${d}:${i}" placeholder="내 말로 답을 써 봐요" aria-label="Q${i + 1} 답 쓰기">${esc(state.q[`${d}-q${i}`] || "")}</textarea>
        <div class="q-tools">
          <button class="tool-btn" data-reveal="hint-${d}-${i}">힌트</button>
          <button class="tool-btn" data-reveal="ans-${d}-${i}">예시 답안</button>
        </div>
        <div class="reveal" id="hint-${d}-${i}" hidden><b style="color:var(--accent)">힌트</b> ${esc(q.hint)}</div>
        <div class="reveal" id="ans-${d}-${i}" hidden><b>예시 답안</b> ${esc(day.answers[i].model)}<br><span style="color:var(--ink-3)">${esc(day.answers[i].point)}</span></div>
      </div>`;
  }

  function renderQuestions(idx, d) {
    const day = D.days[d - 1];
    const st = dayStats(d);
    const step = Math.min(day.questions.length - 1, Math.max(0, (state.qStep && state.qStep[d]) || 0));
    const last = step === day.questions.length - 1;
    return `<article class="page page-questions" style="--accent:${day.accent};--accent-soft:${day.accentSoft}">
      <div class="kicker"><span class="k-ico">${KID_ICO.questions}</span>${d}일차 · 독해</div>
      <h1 class="page-title sm">근거를 찾아 콕!</h1>
      <div class="q-tabs" role="tablist" aria-label="문제 고르기">
        ${day.questions.map((qq, i) => {
          const ok = state.evidence[`${d}-q${i}`] === qq.evidence.correct;
          return `<button class="qtab${i === step ? " on" : ""}${ok ? " done" : ""}" type="button" role="tab"
            aria-selected="${i === step}" data-qtab="${d}:${i}">Q${i + 1}${ok ? " ✓" : ""}</button>`;
        }).join("")}
      </div>
      <div class="q-body">${qCardHTML(day, d, step)}</div>
      ${last ? `
      <div class="selfq-box">
        <p class="step-label">내 질문 하나 만들기</p>
        <div class="chips starter-chips">
          ${day.selfq.starters.map((s) => `<button class="chip-word" type="button" data-starter="${d}-${esc(s)}">${esc(s)}…</button>`).join("")}
        </div>
        <div class="selfq-row">
          <textarea class="field" rows="2" data-field="selfq:${d}:q" placeholder="예: ${esc(day.selfq.sample)}" aria-label="내 질문">${esc(state.selfq[`${d}-q`] || "")}</textarea>
          <textarea class="field" rows="2" data-field="selfq:${d}:a" placeholder="그 질문의 내 답" aria-label="내 질문의 답">${esc(state.selfq[`${d}-a`] || "")}</textarea>
        </div>
      </div>` : `
      <button class="next-q" type="button" data-qnext="${d}:${step + 1}" style="background:${day.accent}">Q${step + 2} 풀러 가기 →</button>`}
      <div class="page-foot">
        <span>근거 <b data-ev-count="${d}">${st.evOk}</b>/3 · 답 <b data-q-count="${d}">${st.qsOk}</b>/3</span>
        <span class="pagenum">${String(idx + 1).padStart(2, "0")} <span style="opacity:.45">/ ${TOTAL_PAGES}</span></span>
      </div>
    </article>`;
  }

  /* ---------------- 정리 (구조 + 요약) ---------------- */
  function renderOrganize(idx, d) {
    const day = D.days[d - 1];
    const keys = state.keys[d] || [];
    const sum = state.summary[d] || "";
    return `<article class="page page-organize" style="--accent:${day.accent};--accent-soft:${day.accentSoft}">
      <div class="kicker"><span class="k-ico">${KID_ICO.organize}</span>${d}일차 · 정리</div>
      <h1 class="page-title sm">구조를 세우고<br>한 문장으로 줄여요</h1>
      <p class="page-sub">이 글은 <b>${esc(day.textStructure)}</b> 구조예요.</p>

      <div class="flow-card ox-card">
        <p class="step-label">0. 이 말, 글에 맞아? O / X <span class="step-sub">${dayStats(d).oxOk}/${(day.ox || []).length}</span></p>
        ${(day.ox || []).map((o, i) => {
          const pick = state.ox[`${d}-o${i}`];
          const answer = o.ok ? 1 : 0;
          const done = pick != null;
          const right = done && pick === answer;
          return `<div class="ox-row${done ? (right ? " right" : " wrong") : ""}">
            <p class="ox-t">${esc(o.t)}</p>
            <div class="ox-btns">
              <button class="oxb${done && pick === 1 ? (answer === 1 ? " on right" : " on wrong") : ""}" type="button" data-ox="${d}-${i}-1" aria-pressed="${pick === 1}">O</button>
              <button class="oxb${done && pick === 0 ? (answer === 0 ? " on right" : " on wrong") : ""}" type="button" data-ox="${d}-${i}-0" aria-pressed="${pick === 0}">X</button>
            </div>
            <p class="ox-fb" data-ox-fb="${d}-${i}">${done ? (right ? "✓ 맞아요. " + esc(o.why) : "✗ 글을 다시 찾아봐요. " + esc(o.why)) : ""}</p>
          </div>`;
        }).join("")}
        <p class="ac-hint">맞는 말은 O, 틀린 말은 X. 틀린 까닭을 말로 설명해 봐요.</p>
      </div>

      <div class="flow-card">
        <p class="step-label">1. ${esc(day.organizer.title)}</p>
        <div class="org-table">
          ${day.organizer.rows.map((r, i) => `
            <div class="org-row">
              <span class="org-label">${esc(r.label)}</span>
              <textarea class="field" rows="2" data-field="org:${d}:${i}" placeholder="${esc(r.ph)}">${esc(state.org[`${d}-o${i}`] || "")}</textarea>
            </div>`).join("")}
        </div>
      </div>

      <div class="flow-card">
        <p class="step-label">2. 핵심 문장 3개 고르기 <span class="step-sub">${keys.length}/3</span></p>
        <div class="key-list">
          ${day.summary.options.map((o, i) => `
            <button class="key-item ${keys.includes(i) ? "on" : ""}" type="button" data-key="${d}-${i}">
              <span class="key-box">${keys.includes(i) ? "✓" : ""}</span>${esc(o)}
            </button>`).join("")}
        </div>
      </div>

      <div class="flow-card">
        <p class="step-label">3. 한 문장 요약 <span class="step-sub">${day.summary.limit}자 이내</span></p>
        <p class="sum-rule">${esc(day.summary.rule)}</p>
        <textarea class="field" rows="3" maxlength="${day.summary.limit}" data-field="summary:${d}" placeholder="고른 문장을 이어 붙여 한 문장으로!">${esc(sum)}</textarea>
        <div class="char-count"><b data-sum-count="${d}">${sum.length}</b> / ${day.summary.limit}자</div>
        <button class="tool-btn" type="button" data-reveal="summodel-${d}">예시 요약 보기</button>
        <div class="reveal" id="summodel-${d}" hidden><b>예시</b> ${esc(day.summary.model)}</div>
      </div>
      ${foot(idx, `${d}일차 · 정리`)}
    </article>`;
  }

  /* ---------------- 생각 나누기 (열린 발문 · 찬반 입장 · 친구 생각) ---------------- */
  function renderThink(idx, d) {
    const day = D.days[d - 1];
    const t = day.think;
    if (!t) return renderOrganize(idx, d);
    const pick = state.side[d];
    const other = pick == null ? 1 : 1 - pick;
    const wonder = (state.wonder[d] || "").trim();
    return `<article class="page page-think" style="--accent:${day.accent};--accent-soft:${day.accentSoft}">
      <div class="kicker"><span class="k-ico">${KID_ICO.think}</span>${d}일차 · 생각 나누기</div>
      <h1 class="page-title sm">틀린 답은 없어요.<br>내 생각을 말해 봐요</h1>

      <div class="ac-card think-q">
        <p class="step-label">1. 내 입장 고르기</p>
        <p class="ac-q">${esc(t.q)}</p>
        <div class="side-grid">
          ${t.sides.map((s, i) => `<button class="side-card${pick === i ? " on" : ""}" type="button" data-side="${d}-${i}" aria-pressed="${pick === i}" style="--accent:${day.accent}">
            <span class="side-emoji">${s.emoji}</span>
            <span class="side-label">${esc(s.label)}</span>
            ${pick === i ? `<span class="side-line">“${esc(s.line)}”</span>` : ""}
          </button>`).join("")}
        </div>
        ${pick == null ? `<p class="ac-hint">둘 중에 더 끌리는 쪽을 눌러요. 나중에 바꿔도 돼요.</p>` : ""}
      </div>

      <div class="ac-card">
        <p class="step-label">2. 그렇게 생각한 까닭</p>
        <div class="chips starter-chips">
          ${["왜냐하면", "내가 겪어 보니", "만약 그렇다면"].map((s) => `<button class="chip-word" type="button" data-think-starter="${d}-${esc(s)}">${esc(s)}…</button>`).join("")}
        </div>
        <textarea class="field" rows="3" data-field="think:${d}" placeholder="까닭을 하나만 써도 충분해요." aria-label="내 생각의 까닭">${esc(state.think[d] || "")}</textarea>
      </div>

      <div class="ac-card reply-card">
        <p class="step-label">3. 친구 생각도 들어 봐요</p>
        <p class="friend-line"><span class="friend-emoji">${t.sides[other].emoji}</span>“${esc(t.sides[other].line)}”</p>
        <p class="ac-q small">${esc(t.reply)}</p>
        <textarea class="field" rows="2" data-field="thinkReply:${d}" placeholder="예: 그래도 나는 …" aria-label="친구에게 답하기">${esc(state.thinkReply[d] || "")}</textarea>
      </div>

      ${wonder ? `<p class="wonder-back">내가 읽기 전에 궁금했던 것 · <b>${esc(wonder)}</b> — 궁금증이 풀렸나요?</p>` : ""}
      <p class="fact-line">${esc(t.fact)}</p>
      ${foot(idx, `${d}일차 · 생각 나누기`)}
    </article>`;
  }

  /* ---------------- 작문 ---------------- */
  function renderWrite(idx, d) {
    const day = D.days[d - 1];
    const total = day.write.rows.reduce((a, _, i) => a + (state.write[`${d}-r${i}`] || "").length, 0);
    return `<article class="page page-write" style="--accent:${day.accent};--accent-soft:${day.accentSoft}">
      <div class="kicker"><span class="k-ico">${KID_ICO.write}</span>${d}일차 · 작문</div>
      <h1 class="page-title sm">내 이야기로<br>세 문장을 써요</h1>
      <div class="note" style="margin-bottom:10px"><b>오늘의 글감</b> ${esc(day.write.prompt)}</div>
      ${(day.write.outline || []).length ? `<div class="ac-card outline-card">
        <p class="step-label">1. 글감 모으기 · 개요 세 칸 <span class="step-sub">${(day.write.outline || []).filter((_, i) => (state.outline[`${d}-u${i}`] || "").trim().length > 1).length}/3</span></p>
        <div class="outline-grid">
          ${day.write.outline.map((o, i) => `<label class="outline-cell">
            <span class="oc-label">${esc(o.label)}</span>
            <input class="field" type="text" data-field="outline:${d}:${i}" value="${esc(state.outline[`${d}-u${i}`] || "")}" placeholder="${esc(o.ph)}" aria-label="${esc(o.label)}">
          </label>`).join("")}
        </div>
      </div>` : ""}
      <p class="step-label">2. 개요를 보고 세 문장으로</p>
      ${day.write.rows.map((r, i) => `
        <div class="write-row">
          <div class="wr-no">${i + 1}</div>
          <div class="wr-body">
            <div class="wr-line">
              <span>${esc(r.pre)}</span>
              ${r.blank ? `<input class="field" style="width:120px;text-align:center" data-field="write:${d}:${i}" value="${esc(state.write[`${d}-r${i}`] || "")}" aria-label="${i + 1}문장 빈칸" placeholder="낱말" />` : ""}
              <span>${esc(r.post)}</span>
            </div>
            ${r.blank ? "" : `<textarea class="field" rows="2" data-field="write:${d}:${i}" aria-label="${i + 1}문장 쓰기" placeholder="이어서 써 보세요">${esc(state.write[`${d}-r${i}`] || "")}</textarea>`}
          </div>
        </div>`).join("")}
      <div class="char-count">쓴 글자 <b data-char="${d}">${total}</b>자</div>
      <div class="wcheck">
        <p class="step-label">다 쓰고 스스로 점검</p>
        ${day.write.checks.map((c, i) => `
          <label class="wcheck-row">
            <input type="checkbox" data-wcheck="${d}-${i}" ${state.writeCheck[`${d}-${i}`] ? "checked" : ""}>
            <span>${esc(c)}</span>
          </label>`).join("")}
      </div>
      ${foot(idx, `${d}일차 · 작문`)}
    </article>`;
  }

  /* ---------------- 1분 발표 ---------------- */
  function renderSpeech(idx, d) {
    const day = D.days[d - 1];
    const done = !!state.speechDone[d];
    const done30 = !!state.speech30[d];
    const script = state.script[d] || "";
    return `<article class="page page-speech" style="--accent:${day.accent};--accent-soft:${day.accentSoft}">
      <div class="kicker"><span class="k-ico">${KID_ICO.speech}</span>${d}일차 · 말하기</div>
      <h1 class="page-title sm">30초 요약,<br>그다음 60초 발표</h1>
      <p class="page-sub">주제: <b>${esc(day.speech.topic)}</b></p>

      <div class="ladder">
        <div class="ladder-step ${done30 ? "done" : ""}"><b>1</b><span>30초 요약</span><i>${done30 ? "완료" : "워밍업"}</i></div>
        <div class="ladder-arrow">→</div>
        <div class="ladder-step"><b>2</b><span>세 문장</span><i>${dayStats(d).winRows}/3</i></div>
        <div class="ladder-arrow">→</div>
        <div class="ladder-step ${done ? "done" : ""}"><b>3</b><span>60초 발표</span><i>${done ? "완료 ★" : "도전"}</i></div>
      </div>

      <div class="timer-wrap">
        <div class="timer" data-timer style="--p:100">
          <div class="timer-inner">
            <div class="timer-time" data-timer-time>1:00</div>
            <div class="timer-lbl" data-timer-mode-label>${done ? "완료 ★" : "60초 발표"}</div>
          </div>
          <span class="stamp-mini ${done ? "on" : ""}" data-stamp aria-hidden="true">60초<b>완료</b></span>
        </div>
        <div class="timer-ctrl">
          <div class="row mode-row">
            <button class="btn small ghost" data-timer-mode="30" aria-pressed="false">30초</button>
            <button class="btn small ghost" data-timer-mode="60" aria-pressed="true">60초</button>
          </div>
          <div class="row">
            <button class="btn small accent" style="background:${day.accent}" data-timer-action="start">시작</button>
            <button class="btn small ghost" data-timer-action="pause" disabled>멈춤</button>
            <button class="btn small ghost" data-timer-action="reset">초기화</button>
          </div>
        </div>
      </div>

      <div class="chips" id="chips-${d}">
        ${day.speech.chips.map((c) => `<button class="chip-word" data-chip="${d}" data-word="${esc(c)}">${esc(c)}</button>`).join("")}
      </div>
      <textarea class="field" rows="3" data-field="script:${d}" placeholder="첫 문장만 정해 두면 훨씬 편해요." aria-label="발표 대본">${esc(script)}</textarea>

      <ul class="check-list">
        ${D.speechCheck.map((c, i) => `
          <li><input type="checkbox" id="chk-${d}-${i}" data-check="${d}-${i}" ${state.checks[`${d}-${i}`] ? "checked" : ""}>
          <label for="chk-${d}-${i}">${esc(c)}</label></li>`).join("")}
      </ul>
      ${foot(idx, `${d}일차 · 발표`)}
    </article>`;
  }

  /* ---------------- 부모님 가이드 ---------------- */
  function renderParent(idx, d) {
    const day = D.days[d - 1];
    const st = dayStats(d);
    const tips = D.speechTips.slice(d - 1, d);
    const ids = ["nrp", "vocab", "selfq", "structure", "writing"];
    return `<article class="page parent">
      <div class="kicker"><span class="k-ico">${KID_ICO.parent}</span>부모님 가이드 · ${d}일차</div>
      <h1 class="page-title">채점 포인트와<br>대화 질문</h1>
      <p class="page-sub" style="margin-bottom:8px">정답보다, 아이가 근거를 말로 설명하는지가 중요합니다.</p>

      <div style="margin-bottom:4px">
        ${day.answers.map((a, i) => `
          <div class="ans">
            <p class="ans-q">Q${i + 1} · ${esc(day.questions[i].type)}</p>
            <p class="ans-a"><b>예시 답안</b> ${esc(a.model)}</p>
            <p class="ans-p">${esc(a.point)}</p>
          </div>`).join("")}
      </div>

      <div class="ask-box">
        <p style="font-weight:800;font-size:11px;letter-spacing:.04em;color:#1E4B46">한 번 더 물어보세요</p>
        ${day.ask.map((q) => `<p class="q">· ${esc(q)}</p>`).join("")}
      </div>

      <div class="mini-report">
        <div><b>${st.predictOk ? "★" : "-"}</b><span>예측</span></div>
        <div><b>${st.marked}</b><span>형광펜</span></div>
        <div><b>${state.readAloud[d] ? "★" : "-"}</b><span>낭독</span></div>
        <div><b>${st.qsOk}/3</b><span>독해</span></div>
        <div><b>${st.keys}/3</b><span>핵심문장</span></div>
        <div><b>${st.sideOk ? "★" : "-"}</b><span>생각</span></div>
        <div><b>${st.winRows}/3</b><span>작문</span></div>
        <div><b>${st.speech ? "★" : "-"}</b><span>발표</span></div>
      </div>
      <p class="stage-line">오늘의 단계 · 예측 <b>${st.predictOk ? "완료" : "-"}</b> · 문단 핵심어 <b>${st.coreOk}/${st.coreAll}</b> · 명제 O/X <b>${st.oxOk}/${st.oxAll}</b> · 내 생각 <b>${st.sideOk ? "완료" : "-"}</b> · 개요 <b>${st.outRows}/3</b></p>
      <p class="flu-summary">소리 내어 읽기 · ${state.readAloud[d] ? "성우 낭독을 듣고 또박또박 읽었어요 ★" : "아직이에요. 한 줄씩 들어 주고, 따라 읽게 해 주세요."}</p>
      <p class="flu-summary" style="color:var(--ink-3)">정답 근거: ${day.questions.map((q, i) => `Q${i + 1} ${q.evidence.correct + 1}번`).join(" · ")} · 핵심 문장: ${day.summary.keys.map((k) => k + 1).join(", ")}번</p>

      <div style="margin-top:8px" class="ev-block">
        <p class="step-label" style="color:#1E4B46">이 활동이 문해력을 키우는 이유</p>
        ${evChips(ids)}
        <button class="ev-chip" type="button" data-goto="4"><span class="ev-ico">📚</span><span class="ev-label">연구 근거 전체 보기</span></button>
      </div>

      <div class="mini-actions">
        <button class="btn small" data-print="1">이 날 인쇄</button>
        <button class="btn small ghost" data-goto="${d < 5 ? OPENER(d + 1) : PRAISE_PAGE}">${d < 5 ? "다음 날로" : "칭찬 카드로"}</button>
      </div>

      <div style="margin-top:8px;font-size:11.5px;line-height:1.7;color:var(--ink-2)">
        <b style="color:var(--ink)">오늘의 코칭</b> ${esc(day.coach)}
      </div>

      <div class="tips">
        ${tips.map((t) => `<div class="tip"><b>${esc(t.title)}</b> — ${esc(t.body)}</div>`).join("")}
      </div>
      ${foot(idx, `${d}일차 · 부모님 가이드`)}
    </article>`;
  }

  /* ---------------- 칭찬 카드 ---------------- */
  function renderPraise(idx) {
    const total = totalStars();
    return `<article class="page">
      <div class="kicker"><span class="dot" style="--accent:#C8A24A"></span>5일 완주 · 칭찬 카드</div>
      <div class="praise">
        <div class="stamp">BOOKFLIP<b>★</b>5 DAYS</div>
        <h2>${total >= Math.round(MAX_STARS * 0.55) ? "5일을 스스로 끝냈어요!" : "여기까지 온 것만으로 충분해요"}</h2>
        <p>${total >= Math.round(MAX_STARS * 0.55)
          ? "읽고, 소리 내고, 묻고, 정리하고, 쓰고, 말하는 전 과정을 혼자 해냈습니다. 오늘은 아이가 가장 잘한 페이지를 함께 펴 보세요."
          : "남은 별은 내일 채워도 괜찮아요. 오늘 한 페이지를 아이가 직접 골라 소리 내어 읽어 보게 해 주세요."}</p>
        <div class="stars">${"★".repeat(Math.min(5, Math.ceil(total / 9)))}${"☆".repeat(5 - Math.min(5, Math.ceil(total / 9)))}</div>
        <div style="font-size:11.5px;color:var(--ink-3);margin-top:4px">모은 별 ${total} / ${MAX_STARS}</div>
        <button class="btn small" style="margin-top:14px" data-goto="${REPORT_PAGE}">부모님 리포트 보기</button>
      </div>
      ${foot(idx, "칭찬 카드")}
    </article>`;
  }

  /* ---------------- 부모님 리포트 ---------------- */
  function renderReport(idx) {
    const total = totalStars();
    const pct = Math.round((total / MAX_STARS) * 100);
    const rows = D.days.map((d) => {
      const st = dayStats(d.n);
      const chars = d.write.rows.reduce((a, _, i) => a + (state.write[`${d.n}-r${i}`] || "").length, 0);
      return `<tr>
        <td>${d.n}일차</td>
        <td>${esc(d.topic)}</td>
        <td>${st.marked}</td>
        <td>${state.readAloud[d.n] ? "낭독 ★" : "-"}</td>
        <td>${st.evOk}/3</td>
        <td>${st.sumLen}자</td>
        <td>${chars}자</td>
        <td class="num">${st.stars}/${STAR_KINDS.length}</td>
      </tr>`;
    }).join("");
    const weakest = D.days.map((d) => ({ n: d.n, st: dayStats(d.n) })).sort((a, b) => a.st.stars - b.st.stars)[0];
    const nextMsg = total === 0
      ? "1일차 '읽기'부터 시작해 보세요. 형광펜 1문장이면 첫 별을 받습니다."
      : total < 20
        ? `${weakest.n}일차의 빈 항목을 먼저 채워 보세요. 소리 내어 읽기는 '한 줄씩 듣고 따라 읽기'로 함께 해 보시면 좋습니다.`
        : total < MAX_STARS
          ? "거의 다 왔어요. 남은 별은 60초 발표 타이머 한 번이면 채워집니다."
          : "5일 코스를 완주했습니다. 같은 코스를 일주일 뒤에 다시 하면 유창성이 올라갑니다.";
    return `<article class="page parent">
      <div class="kicker"><span class="dot" style="background:#1E4B46"></span>부모님 리포트</div>
      <h1 class="page-title">이번 주 학습 기록</h1>
      <div class="big-stat"><b>${total}</b><span>/ ${MAX_STARS} 별 · 진행률 ${pct}%</span></div>
      <div class="progress-line"><i style="width:${Math.max(pct, 2)}%"></i></div>
      <table class="report">
        <thead><tr><th>일차</th><th>주제</th><th>형광펜</th><th>낭독</th><th>근거</th><th>요약</th><th>작문</th><th style="text-align:right">별</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="ask-box" style="margin-top:12px">
        <p style="font-weight:800;font-size:11px;color:#1E4B46">다음 한 걸음</p>
        <p>${esc(nextMsg)}</p>
      </div>
      <div class="note" style="margin-top:10px;border-left-color:#1E4B46">
        <b>기록 안내</b> 이 리포트는 아이가 이 브라우저에서 입력한 내용으로만 만들어집니다. 이름·학교·연락처는 저장하지 않습니다.
      </div>
      <div style="display:flex;gap:6px;margin-top:auto;padding-top:12px">
        <button class="btn small" data-print="1">전체 인쇄 / PDF</button>
        <button class="btn small ghost" data-goto="3">목차로</button>
      </div>
      ${foot(idx, "부모님 리포트")}
    </article>`;
  }

  /* ---------------- 요금제 ---------------- */
  function renderPlans(idx) {
    return `<article class="page">
      <div class="kicker"><span class="dot" style="--accent:#1E4B46"></span>5일 이후 · 이어서 배우기</div>
      <h1 class="page-title">한 달에 커피 두 잔,<br>매일 25분 문해력</h1>
      <p class="page-sub">1일차는 무료입니다. 2일차부터는 아래 플랜으로 이어집니다.</p>
      <div class="plans">
        ${D.plans.map((p) => `
          <div class="plan ${p.badge ? "pick" : ""}">
            ${p.badge ? `<span class="pb">${esc(p.badge)}</span>` : ""}
            <div class="pname">${esc(p.name)}</div>
            <div class="pprice">${esc(p.price)}<small>${esc(p.per)}</small></div>
            <div class="pnote">${esc(p.note)}</div>
            <ul>${p.features.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>
          </div>`).join("")}
      </div>
      <div style="display:flex;gap:6px;margin-top:12px;flex-wrap:wrap">
        <button class="btn" data-modal="paywall">7일 무료 체험 시작</button>
        <button class="btn ghost small" data-modal="unlock">검수용 전체 잠금 해제</button>
      </div>
      <p class="fine">7일 무료 체험 후 월 19,900원. 언제든 해지할 수 있고, 체험 기간에는 자동 결제가 이루어지지 않습니다. (프로토타입이므로 실제 결제는 발생하지 않습니다.)</p>
      ${foot(idx, "요금제")}
    </article>`;
  }

  /* ---------------- 안내 ---------------- */
  function renderGuide(idx) {
    return `<article class="page">
      <div class="kicker"><span class="dot" style="--accent:#1E4B46"></span>이용 안내</div>
      <h1 class="page-title">인쇄하고,<br>기록은 이 기기에만</h1>
      <div class="note" style="margin-bottom:10px">
        <b>인쇄 / PDF로 소장하기</b><br>
        아래 버튼을 누르면 브라우저 인쇄 창이 열립니다. A4로 저장하거나 종이로 뽑아 쓰세요.
        잠금 해제 전에는 <b>1일차</b>만 인쇄됩니다.
      </div>
      <div style="display:flex;gap:8px;margin-bottom:12px">
        <button class="btn small" data-print="1">인쇄 / PDF 저장</button>
        <button class="btn small ghost" data-reset="1">내 기록 지우기</button>
      </div>
      <div class="note" style="margin-bottom:10px;border-left-color:#C8A24A">
        <b>개인정보</b><br>
        이 앱은 이름·학교·연락처를 묻지 않습니다. 아이가 쓴 답과 대본은 브라우저 저장소에만 남고, 서버로 보내지 않습니다.
        다른 사람과 같은 기기를 쓰면 '내 기록 지우기'로 비울 수 있습니다.
      </div>
      <div class="note" style="border-left-color:#C8A24A">
        <b>읽어주기(낭독 음성) 안내</b><br>
        '듣고 따라 읽기'는 미리 녹음한 한국어 성우 음성(ko-KR-SunHiNeural)으로 읽어 줍니다. 보통(1.0배)·천천히(0.85배) 두 가지 속도가 있어요.
        녹음 음성을 불러오지 못하는 환경에서는 기기 음성으로 대신 읽으며, 부모님이 직접 읽어 주시는 것이 가장 좋습니다.
      </div>
      <div class="note" style="margin-top:10px;border-left-color:#C8A24A">
        <b>이 프로토타입에 대하여</b><br>
        화면·요금·문구는 사업성 검토용 시안입니다. 실제 서비스에서는 학년별 코스, 진단 테스트, 부모님 알림이 추가됩니다.
      </div>
      <p class="fine" style="margin-top:auto">© 북플립 주니어 · 생각이 자라는 5일 · 교육용 프로토타입</p>
      ${foot(idx, "이용 안내")}
    </article>`;
  }

  /* ---------------- 라우터 ---------------- */
  function renderPageHTML(p, idx) {
    switch (p.type) {
      case "cover": return renderCover(idx);
      case "colophon": return renderColophon(idx);
      case "onboard": return renderOnboard(idx);
      case "toc": return renderTOC(idx);
      case "research": return renderResearch(idx);
      case "opener": return renderOpener(idx, p.day);
      case "before": return renderBefore(idx, p.day);
      case "read": return renderRead(idx, p.day);
      case "fluency": return renderFluency(idx, p.day);
      case "words": return renderWords(idx, p.day);
      case "questions": return renderQuestions(idx, p.day);
      case "organize": return renderOrganize(idx, p.day);
      case "think": return renderThink(idx, p.day);
      case "write": return renderWrite(idx, p.day);
      case "speech": return renderSpeech(idx, p.day);
      case "parent": return renderParent(idx, p.day);
      case "praise": return renderPraise(idx);
      case "report": return renderReport(idx);
      case "plans": return renderPlans(idx);
      case "guide": return renderGuide(idx);
      default: return "";
    }
  }

  /* ---------------- 넘김 ---------------- */
  let pos = 0;
  let busy = false;
  let pendingTarget = null;

  const isMobile = () => window.matchMedia("(max-width: 899px)").matches;
  const currentSpread = () => (pos === 0 ? 0 : Math.ceil(pos / 2));
  const sheetLeft = () => $("#sheetLeft");
  const sheetRight = () => $("#sheetRight");

  function paintPanes() {
    const s = currentSpread();
    const mobile = isMobile();
    if (mobile) {
      const p = pages[pos] || pages[0];
      sheetRight().innerHTML = renderPageHTML(p, pos);
      const l = sheetLeft(); if (l) l.innerHTML = "";
    } else {
      const leftP = s === 0 ? null : pages[2 * s - 1];
      const rightP = pages[2 * s] || pages[TOTAL_PAGES - 1];
      sheetLeft().innerHTML = leftP ? renderPageHTML(leftP, 2 * s - 1) : emptyPage();
      sheetRight().innerHTML = renderPageHTML(rightP, 2 * s);
    }
    attachTimer();
    attachRa();
    paintMeter();
    paintHeader();
    paintMascot((mobile ? pages[pos] : pages[2 * s]) || pages[TOTAL_PAGES - 1]);
    if (window.BF_ANIM) window.BF_ANIM.mountAll();
    $("#book").classList.remove("flipping");
  }
  function emptyPage() {
    return `<div class="page-sheet inside-cover">
      <div class="ic-inner">
        <img class="ic-illo" src="assets/img/flip.webp" width="720" height="720" alt="" loading="lazy" decoding="async" />
        <p class="ic-brand">${esc(D.brand.en)}</p>
        <p class="ic-line">${esc(D.brand.line)}</p>
        <span class="ic-rule"></span>
        <p class="ic-note">한 장에 한 가지.<br>25분이면 충분합니다.</p>
      </div>
    </div>`;
  }

  function paintMeter() {
    const s = currentSpread();
    const label = $("#pageLabel");
    const bar = $("#meterBar");
    if (isMobile()) {
      label.textContent = `${pos + 1} / ${TOTAL_PAGES}`;
      bar.style.width = `${((pos + 1) / TOTAL_PAGES) * 100}%`;
    } else {
      const first = s === 0 ? 1 : s * 2;
      const last = Math.min(s * 2 + 1, TOTAL_PAGES);
      label.textContent = first === last ? `${first} / ${TOTAL_PAGES}` : `${first}–${last} / ${TOTAL_PAGES}`;
      bar.style.width = `${(last / TOTAL_PAGES) * 100}%`;
    }
    $("#prevBtn").disabled = isMobile() ? pos === 0 : s === 0;
    $("#nextBtn").disabled = isMobile() ? pos >= TOTAL_PAGES - 1 : s >= MAX_SPREAD;
  }
  function paintHeader() {
    const t = totalStars();
    const chip = $("#starChip");
    chip.innerHTML = `<span class="star">★</span> ${t} / ${MAX_STARS}`;
    chip.setAttribute("aria-label", `모은 별 ${t}개, ${MAX_STARS}개 중`);
    const uc = $("#unlockChip");
    uc.classList.toggle("unlocked", !!state.unlocked);
    uc.textContent = state.unlocked ? "전체 미리보기 중" : "1일차 무료";
  }

  function locked(p) { return p && p.day && p.day > 1 && !state.unlocked; }

  function goNext() { nav(1); }
  function goPrev() { nav(-1); }

  function nav(dir) {
    if (busy) return;
    const mobile = isMobile();
    if (mobile) {
      const target = pos + dir;
      if (target < 0 || target >= TOTAL_PAGES) return;
      if (locked(pages[target])) { openPaywall(target); return; }
      flipMobile(dir, target);
    } else {
      const s = currentSpread();
      const target = s + dir;
      if (target < 0 || target > MAX_SPREAD) return;
      const tLeft = target === 0 ? null : pages[2 * target - 1];
      const tRight = pages[2 * target];
      if (locked(tLeft) || locked(tRight)) { openPaywall(tRight && locked(tRight) ? 2 * target : 2 * target - 1); return; }
      flipSpread(dir, target);
    }
  }

  function flipSpread(dir, target) {
    busy = true;
    const s = currentSpread();
    const leaf = $("#leaf");
    const front = $(".leaf-front", leaf);
    const back = $(".leaf-back", leaf);

    if (dir > 0) {
      const curRight = pages[2 * s];
      const tLeft = pages[2 * target - 1];
      const tRight = pages[2 * target] || pages[TOTAL_PAGES - 1];
      front.innerHTML = `<div class="page-sheet">${renderPageHTML(curRight, 2 * s)}</div>`;
      back.innerHTML = `<div class="page-sheet">${renderPageHTML(tLeft, 2 * target - 1)}</div>`;
      sheetRight().innerHTML = renderPageHTML(tRight, 2 * target);
      leaf.className = "leaf active forward";
    } else {
      const curLeft = pages[2 * s - 1];
      const tLeft = target === 0 ? null : pages[2 * target - 1];
      const tRight = pages[2 * target];
      front.innerHTML = `<div class="page-sheet">${renderPageHTML(tRight, 2 * target)}</div>`;
      back.innerHTML = `<div class="page-sheet">${renderPageHTML(curLeft, 2 * s - 1)}</div>`;
      sheetLeft().innerHTML = tLeft ? renderPageHTML(tLeft, 2 * target - 1) : emptyPage();
      leaf.className = "leaf active backward";
    }
    window.setTimeout(() => {
      pos = target === 0 ? 0 : 2 * target;
      leaf.className = "leaf";
      paintPanes();
      busy = false;
    }, 780);
  }

  function flipMobile(dir, target) {
    busy = true;
    const leaf = $("#leaf");
    const front = $(".leaf-front", leaf);
    const back = $(".leaf-back", leaf);
    const cur = pages[pos];
    front.innerHTML = `<div class="page-sheet">${renderPageHTML(cur, pos)}</div>`;
    back.innerHTML = `<div class="page-sheet empty"><div class="empty-note">BOOKFLIP<br><span style="font-size:11px">${String(target + 1).padStart(2, "0")}</span></div></div>`;
    sheetRight().innerHTML = renderPageHTML(pages[target], target);
    if (dir < 0) {
      front.innerHTML = `<div class="page-sheet">${renderPageHTML(pages[target], target)}</div>`;
    }
    leaf.className = "leaf active mobile" + (dir < 0 ? " back" : "");
    window.setTimeout(() => {
      pos = target;
      leaf.className = "leaf";
      paintPanes();
      busy = false;
    }, 640);
  }

  function jumpTo(index) {
    if (index < 0 || index >= TOTAL_PAGES) return;
    if (locked(pages[index])) { openPaywall(index); return; }
    if (busy) return;
    if (isMobile()) { pos = index; }
    else { pos = index === 0 ? 0 : Math.ceil(index / 2) * 2; }
    const book = $("#book");
    book.style.transition = "opacity .18s ease";
    book.style.opacity = "0.35";
    paintPanes();
    window.setTimeout(() => { book.style.opacity = "1"; }, 120);
  }

  /* ---------------- 타이머 / 스톱워치 연결 ---------------- */
  function attachTimer() {
    timerStop();
    const el = $("[data-timer]");
    if (!el) { timer.root = null; return; }
    const page = el.closest(".page");
    timer.root = page;
    const dayPage = $('[data-field^="script:"]', page);
    timer.day = dayPage ? Number(dayPage.getAttribute("data-field").split(":")[1]) : null;
    timer.total = 60; timer.remain = 60; timer.running = false;
    const mode = $('[data-timer-mode="60"]', page);
    if (mode) mode.setAttribute("aria-pressed", "true");
    timerPaint(); paintTimerButtons();
  }
  /* ---------------- 이벤트 ---------------- */
  function bind() {
    $("#prevBtn").addEventListener("click", goPrev);
    $("#nextBtn").addEventListener("click", goNext);
    $("#tocBtn").addEventListener("click", () => jumpTo(3));
    $("#printBtn").addEventListener("click", printBook);
    $("#unlockChip").addEventListener("click", () => openPaywall(null));

    // 효과음 켜기/끄기 — 상태는 localStorage에 저장
    const soundBtn = $("#soundBtn");
    if (soundBtn) {
      const paintSound = () => {
        const on = !SFX.isMuted();
        soundBtn.setAttribute("aria-pressed", String(on));
        soundBtn.setAttribute("aria-label", on ? "효과음 끄기" : "효과음 켜기");
        soundBtn.setAttribute("title", on ? "효과음 켜짐" : "효과음 꺼짐");
      };
      paintSound();
      soundBtn.addEventListener("click", () => {
        const nowMuted = SFX.setMuted(!SFX.isMuted());
        paintSound();
        if (!nowMuted) SFX.correct();
      });
    }

    document.addEventListener("keydown", (e) => {
      if (e.target.matches("input,textarea,select")) return;
      if (e.key === "ArrowRight") { e.preventDefault(); goNext(); }
      if (e.key === "ArrowLeft") { e.preventDefault(); goPrev(); }
      if (e.key === "Escape") closeModal();
    });

    // 스와이프
    const stage = $(".stage");
    let sx = 0, sy = 0, tracking = false;
    stage.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 1) return;
      sx = e.touches[0].clientX; sy = e.touches[0].clientY; tracking = true;
    }, { passive: true });
    stage.addEventListener("touchend", (e) => {
      if (!tracking) return; tracking = false;
      const t = e.changedTouches[0];
      const dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.3) {
        if (dx < 0) goNext(); else goPrev();
      }
    }, { passive: true });

    // 위임 클릭
    document.addEventListener("click", (e) => {
      const goto = e.target.closest("[data-goto]");
      if (goto) { jumpTo(Number(goto.getAttribute("data-goto"))); return; }

      const evOpen = e.target.closest("[data-ev-open]");
      if (evOpen) { openEvidence(evOpen.getAttribute("data-ev-open")); return; }

      const grade = e.target.closest("[data-grade]");
      if (grade) {
        state.grade = grade.getAttribute("data-grade"); save();
        $$("[data-grade]").forEach((b) => b.setAttribute("aria-pressed", String(b === grade)));
        return;
      }
      const interest = e.target.closest("[data-interest]");
      if (interest) {
        state.interest = interest.getAttribute("data-interest"); save();
        $$("[data-interest]").forEach((b) => b.setAttribute("aria-pressed", String(b === interest)));
        const sum = $("[data-summary]");
        if (sum) {
          const g = D.grades.find((x) => x.id === state.grade);
          const it = D.interests.find((x) => x.id === state.interest);
          sum.innerHTML = `<b>${esc(g.label)} · ${esc(it.label)}</b> 코스를 준비했어요. 이번 샘플은 <b>초2 · 탐구형</b> 5일 내용으로 열립니다.
            <div style="margin-top:6px;color:var(--ink-3);font-size:11px">샘플 콘텐츠는 '초2 · 탐구형'으로 고정되어 있습니다. 예비초·초1용은 지문을 2~3문장으로 줄이고 받아쓰기 대신 소리 내어 읽기만 하도록 조정합니다.</div>`;
        }
        const next = $('[data-goto="3"]');
        if (next) next.disabled = false;
        return;
      }

      const wd = e.target.closest(".wd");
      if (wd) {
        const d = Number(wd.getAttribute("data-w").split(":")[0]);
        if ((state.tool || "pen") === "pen") togglePen(wd, d);
        else { const s2 = wd.closest("[data-sent]"); if (s2) toggleSentence(s2); }
        return;
      }

      const sent = e.target.closest("[data-sent]");
      if (sent) { toggleSentence(sent); return; }

      const toolBtn = e.target.closest(".ptool[data-tool]");
      if (toolBtn) { setTool(toolBtn.getAttribute("data-tool")); return; }

      const flipBtn = e.target.closest("[data-flip]");
      if (flipBtn) { toggleFlip(flipBtn); return; }

      const putBtn = e.target.closest("[data-put]");
      if (putBtn) { putChip(putBtn); return; }

      /* ---- 학원식 단계 인터랙션 ---- */
      const animToggle = e.target.closest("[data-anim-toggle]");
      if (animToggle) {
        const d = Number(animToggle.getAttribute("data-anim-toggle"));
        const card = $(".anim-card", animToggle.closest(".page") || document) || animToggle.closest(".anim-card");
        const open = !card.classList.contains("collapsed");
        card.classList.toggle("collapsed", open);
        state.anim[d] = !open; save();
        animToggle.setAttribute("aria-expanded", String(!open));
        const t = $(".anim-toggle-t", animToggle);
        if (t) t.textContent = open ? "펼쳐서 보기" : "접어 두기";
        const chev = $(".anim-chev", animToggle);
        if (chev) chev.textContent = open ? "▾" : "▴";
        return;
      }

      const predictBtn = e.target.closest("[data-predict]");
      if (predictBtn) {
        const [d, i] = predictBtn.getAttribute("data-predict").split("-").map(Number);
        state.predict[d] = i; save();
        const b = D.days[d - 1].before.predict;
        const correct = b.options.findIndex((o) => o.ok);
        $$("[data-predict]").forEach((btn) => {
          const bi = Number(btn.getAttribute("data-predict").split("-")[1]);
          btn.classList.toggle("right", bi === correct);
          btn.classList.toggle("wrong", bi === i && i !== correct);
          btn.classList.toggle("dim", bi !== correct && bi !== i);
          btn.setAttribute("aria-pressed", String(bi === i));
          const okMark = $(".po-ok", btn);
          if (bi === correct && !okMark) btn.insertAdjacentHTML("beforeend", '<span class="po-ok">✓</span>');
        });
        const fb = $("[data-predict-fb]");
        if (fb) fb.textContent = i === correct
          ? "맞혔어요! 이 글의 주제예요. 읽으면서 어떻게 설명하는지 봐요."
          : `아쉬워요. 이 글은 ‘${b.options[correct].t}’에 대한 글이에요.`;
        if (i === correct) { const r = predictBtn.getBoundingClientRect(); sparkleAt(r.left + r.width / 2, r.top + r.height / 2, 6); SFX.correct(); }
        updateCounts(d); return;
      }

      const knowBtn = e.target.closest("[data-know]");
      if (knowBtn) {
        const [d, i] = knowBtn.getAttribute("data-know").split("-").map(Number);
        const arr = state.know[d] || (state.know[d] = []);
        const at = arr.indexOf(i);
        if (at >= 0) arr.splice(at, 1); else arr.push(i);
        save();
        knowBtn.classList.toggle("on", arr.includes(i));
        knowBtn.setAttribute("aria-pressed", String(arr.includes(i)));
        const box = $(".kc-box", knowBtn);
        if (box) box.textContent = arr.includes(i) ? "✓" : "";
        const sub = $(".know-chips").closest(".ac-card").querySelector(".step-sub");
        if (sub) sub.textContent = `${arr.length}/3`;
        if (arr.length >= 2) stampOnce(d, "예측", "내가 아는 것에서 시작하면 글이 더 잘 읽혀요!");
        updateCounts(d); return;
      }

      const bgBtn = e.target.closest("[data-bg]");
      if (bgBtn) {
        const [d, i] = bgBtn.getAttribute("data-bg").split("-").map(Number);
        state.bgq[d] = i; save();
        const bg = D.days[d - 1].before.bg;
        $$("[data-bg]").forEach((btn) => {
          const bi = Number(btn.getAttribute("data-bg").split("-")[1]);
          btn.classList.toggle("right", bi === bg.correct);
          btn.classList.toggle("wrong", bi === i && i !== bg.correct);
        });
        const fb = $("[data-bg-fb]");
        if (fb) fb.textContent = i === bg.correct
          ? "✓ 맞아요. " + D.days[d - 1].before.bgNote
          : "✗ 다시 골라 봐요. 글을 읽으면 저절로 알게 돼요.";
        if (i === bg.correct) { const r = bgBtn.getBoundingClientRect(); sparkleAt(r.left + r.width / 2, r.top + r.height / 2, 6); SFX.correct(); }
        updateCounts(d); return;
      }

      const coreBtn = e.target.closest("[data-core]");
      if (coreBtn) {
        const [d, ci, cj] = coreBtn.getAttribute("data-core").split("-").map(Number);
        state.core[`${d}-c${ci}`] = cj; save();
        const c = D.days[d - 1].core[ci];
        const row = coreBtn.closest(".core-row");
        if (row) $$(".core-chip", row).forEach((btn, j) => {
          btn.classList.toggle("right", j === c.key);
          btn.classList.toggle("wrong", j === cj && cj !== c.key);
          btn.textContent = c.options[j] + (j === c.key ? " ✓" : "");
        });
        const day0 = D.days[d - 1];
        const done = day0.core.filter((cc, k) => state.core[`${d}-c${k}`] === cc.key).length;
        const csub = $(".core-box .step-sub");
        if (csub) csub.textContent = `${done}/${day0.core.length}`;
        if (cj === c.key) {
          const r = coreBtn.getBoundingClientRect();
          sparkleAt(r.left + r.width / 2, r.top + r.height / 2, 5);
          SFX.correct();
          if (done === day0.core.length) stampOnce(d, "읽기", "문단마다 핵심어를 다 찾았어!");
        }
        updateCounts(d); return;
      }

      const oxBtn = e.target.closest("[data-ox]");
      if (oxBtn) {
        const [d, oi, val] = oxBtn.getAttribute("data-ox").split("-").map(Number);
        state.ox[`${d}-o${oi}`] = val; save();
        const o = D.days[d - 1].ox[oi];
        const row = oxBtn.closest(".ox-row");
        const right = val === (o.ok ? 1 : 0);
        if (row) {
          row.classList.toggle("right", right);
          row.classList.toggle("wrong", !right);
          $$(".oxb", row).forEach((b, j) => {
            const bv = j === 0 ? 1 : 0;
            b.classList.toggle("on", bv === val);
            b.classList.toggle("right", bv === val && right);
            b.classList.toggle("wrong", bv === val && !right);
            b.setAttribute("aria-pressed", String(bv === val));
          });
          const fb = $(".ox-fb", row);
          if (fb) fb.textContent = (right ? "✓ 맞아요. " : "✗ 글을 다시 찾아봐요. ") + o.why;
        }
        const day0 = D.days[d - 1];
        const oxDone = day0.ox.filter((oo, k) => state.ox[`${d}-o${k}`] === (oo.ok ? 1 : 0)).length;
        const osub = $(".ox-card .step-sub");
        if (osub) osub.textContent = `${oxDone}/${day0.ox.length}`;
        if (right) { const r = oxBtn.getBoundingClientRect(); sparkleAt(r.left + r.width / 2, r.top + r.height / 2, 6); SFX.correct(); }
        updateCounts(d); return;
      }

      const sideBtn = e.target.closest("[data-side]");
      if (sideBtn) {
        const [d, i] = sideBtn.getAttribute("data-side").split("-").map(Number);
        state.side[d] = i; save();
        const t = D.days[d - 1].think;
        $$("[data-side]").forEach((btn) => {
          const bi = Number(btn.getAttribute("data-side").split("-")[1]);
          btn.classList.toggle("on", bi === i);
          btn.setAttribute("aria-pressed", String(bi === i));
          let line = $(".side-line", btn);
          if (bi === i && !line) btn.insertAdjacentHTML("beforeend", `<span class="side-line">“${t.sides[bi].line}”</span>`);
          else if (bi !== i && line) line.remove();
        });
        const hint = $(".think-q .ac-hint");
        if (hint) hint.remove();
        cheer("좋아, 네 편을 골랐어. 이제 까닭을 말해 보자!");
        stampOnce(d, "생각", "내 입장을 골랐어!");
        updateCounts(d); return;
      }

      const thinkStarter = e.target.closest("[data-think-starter]");
      if (thinkStarter) {
        const [d, word] = thinkStarter.getAttribute("data-think-starter").split("-");
        const ta = $(`[data-field="think:${d}"]`);
        if (ta) {
          ta.value = (ta.value ? ta.value.replace(/\s*$/, "") + " " : "") + word + " ";
          state.think[d] = ta.value; save();
          ta.focus();
        }
        return;
      }

      const qtab = e.target.closest("[data-qtab]");
      if (qtab) {
        const parts = qtab.getAttribute("data-qtab").split(":").map(Number);
        state.qStep = state.qStep || {};
        state.qStep[parts[0]] = parts[1]; save();
        paintPanes();
        return;
      }
      const qnext = e.target.closest("[data-qnext]");
      if (qnext) {
        const parts = qnext.getAttribute("data-qnext").split(":").map(Number);
        state.qStep = state.qStep || {};
        state.qStep[parts[0]] = parts[1]; save();
        paintPanes();
        return;
      }

      const mascotBtn = e.target.closest("#mascotBtn");
      if (mascotBtn) { cheer(CHEERS[Math.floor(Math.random() * CHEERS.length)]); return; }

      const revealBtn = e.target.closest("[data-reveal]");
      if (revealBtn) {
        const box = document.getElementById(revealBtn.getAttribute("data-reveal"));
        if (box) {
          box.hidden = !box.hidden;
          const isHint = /^hint-/.test(revealBtn.getAttribute("data-reveal") || "");
          const isAns = /^ans-/.test(revealBtn.getAttribute("data-reveal") || "");
          const isMean = /^mean-/.test(revealBtn.getAttribute("data-reveal") || "");
          const isSum = /^summodel-/.test(revealBtn.getAttribute("data-reveal") || "");
          if (box.hidden) {
            revealBtn.textContent = isHint ? "힌트 보기" : isAns ? "자가 점검" : isMean ? "② 뜻 확인하기" : isSum ? "예시 요약 보기" : "접기";
          } else {
            revealBtn.textContent = "접기";
          }
        }
        return;
      }

      // 소리 내어 읽기 — 탭
      const raTab = e.target.closest("[data-ra-tab]");
      if (raTab) {
        const name = raTab.getAttribute("data-ra-tab");
        $$("[data-ra-tab]").forEach((b) => {
          const on = b === raTab;
          b.classList.toggle("on", on);
          b.setAttribute("aria-selected", String(on));
        });
        $$("[data-ra-panel]").forEach((p) => { p.hidden = p.getAttribute("data-ra-panel") !== name; });
        if (name !== "rec" && RA.rec && RA.rec.state === "recording") recStop(false);
        return;
      }
      // 소리 내어 읽기 — 재생
      const raBtn = e.target.closest("[data-ra]");
      if (raBtn) {
        const a = raBtn.getAttribute("data-ra");
        if (a === "play") raToggle();
        return;
      }
      const raClip = e.target.closest("[data-ra-clip]");
      if (raClip) {
        raPlayClip(Number(raClip.getAttribute("data-ra-clip")) || 0);
        return;
      }
      const raSp = e.target.closest("[data-ra-speed]");
      if (raSp) { raSetSpeed(raSp.getAttribute("data-ra-speed")); return; }
      const raTrack = e.target.closest("[data-ra-track]");
      if (raTrack) {
        const r = raTrack.getBoundingClientRect();
        const frac = r.width ? (e.clientX - r.left) / r.width : 0;
        raSeek(frac);
        return;
      }
      const raDone = e.target.closest("[data-ra-done]");
      if (raDone) { raAward(Number(raDone.getAttribute("data-ra-done")) || 1); return; }
      // 소리 내어 읽기 — 녹음
      const recBtn = e.target.closest("[data-rec]");
      if (recBtn) {
        const a = recBtn.getAttribute("data-rec");
        if (a === "start") recStart();
        if (a === "stop") recStop(false);
        if (a === "again") recReset();
        return;
      }

      // 근거 문장 고르기
      const evPick = e.target.closest("[data-ev-pick]");
      if (evPick) {
        const [d, qi, oi] = evPick.getAttribute("data-ev-pick").split("-").map(Number);
        state.evidence[`${d}-q${qi}`] = oi;
        save();
        const card = evPick.closest(".q-card");
        const q = D.days[d - 1].questions[qi];
        $$(".ev-opt", card).forEach((b, idx) => {
          b.classList.toggle("picked", idx === oi);
          b.classList.toggle("right", idx === oi && idx === q.evidence.correct);
          b.classList.toggle("wrong", idx === oi && idx !== q.evidence.correct);
          b.classList.toggle("hint-right", idx !== oi && idx === q.evidence.correct);
          const ring = b.querySelector(".pen-ring");
          if (idx === oi && !ring) b.insertAdjacentHTML("beforeend", BF_ILL.penRing());
          else if (idx !== oi && ring) ring.remove();
        });
        if (oi === q.evidence.correct) {
          const r = evPick.getBoundingClientRect();
          sparkleAt(r.left + r.width / 2, r.top + r.height / 2, 7);
          SFX.correct();
          cheer("여기가 바로 근거 문장이야! 잘 찾았어.");
          const day2 = D.days[d - 1];
          if (day2.questions.every((qq, k) => state.evidence[`${d}-q${k}`] === qq.evidence.correct)) {
            stampOnce(d, "독해", "근거 세 개를 다 찾았어!");
          }
        }
        const fb = $(".ev-fb", card);
        if (fb) fb.textContent = oi === q.evidence.correct ? "✓ 맞아요. 이 문장이 답의 근거예요." : "✗ 다시 찾아보세요. 정답 근거에 옅은 표시를 해 두었어요.";
        updateCounts(d);
        return;
      }

      // 핵심 문장 고르기
      const key = e.target.closest("[data-key]");
      if (key) {
        const [d, i] = key.getAttribute("data-key").split("-").map(Number);
        const arr = state.keys[d] || (state.keys[d] = []);
        const at = arr.indexOf(i);
        if (at >= 0) arr.splice(at, 1);
        else {
          if (arr.length >= 3) { toast("핵심 문장은 3개까지만 고를 수 있어요"); return; }
          arr.push(i);
        }
        save();
        key.classList.toggle("on", arr.includes(i));
        const box = $(".key-box", key);
        if (box) box.textContent = arr.includes(i) ? "✓" : "";
        const lbl = key.closest(".flow-card") && $(".step-label .step-sub", key.closest(".flow-card"));
        if (lbl) lbl.textContent = `${arr.length}/3`;
        updateCounts(d);
        return;
      }

      // 질문 시작 낱말
      const starter = e.target.closest("[data-starter]");
      if (starter) {
        const [d, word] = starter.getAttribute("data-starter").split("-");
        const ta = $(`[data-field="selfq:${d}:q"]`);
        if (ta) {
          ta.value = (ta.value ? ta.value.replace(/\s*$/, "") + " " : "") + word + " ";
          state.selfq[`${d}-q`] = ta.value; save();
          ta.focus();
        }
        return;
      }

      const timerMode = e.target.closest("[data-timer-mode]");
      if (timerMode) { setTimerMode(Number(timerMode.getAttribute("data-timer-mode"))); return; }

      const timerBtn = e.target.closest("[data-timer-action]");
      if (timerBtn) {
        const a = timerBtn.getAttribute("data-timer-action");
        if (a === "start") timerStart();
        if (a === "pause") timerPause();
        if (a === "reset") timerReset();
        return;
      }
      const chip = e.target.closest("[data-chip]");
      if (chip) {
        const d = chip.getAttribute("data-chip");
        const word = chip.getAttribute("data-word");
        const ta = $(`[data-field="script:${d}"]`);
        if (ta) {
          const next = (ta.value ? ta.value.replace(/\s*$/, "") + " " : "") + word + " ";
          ta.value = next;
          state.script[d] = next; save();
          ta.focus();
        }
        return;
      }
      const printBtn = e.target.closest("[data-print]");
      if (printBtn) { printBook(); return; }

      const reset = e.target.closest("[data-reset]");
      if (reset) {
        if (window.confirm("이 브라우저에 저장된 답과 별을 모두 지울까요? 되돌릴 수 없어요.")) {
          try { localStorage.removeItem(STORE_KEY); localStorage.removeItem(LEGACY_KEY); } catch (err) {}
          Object.keys(state).forEach((k) => {
            if (typeof state[k] === "object") state[k] = {};
          });
          state.unlocked = false; state.interest = null; state.grade = "g2";
          pos = 0; paintPanes(); paintHeader(); toast("기록을 지웠어요 · 처음 상태로 돌아갔어요");
        }
        return;
      }
      const modalBtn = e.target.closest("[data-modal]");
      if (modalBtn) {
        if (modalBtn.getAttribute("data-modal") === "unlock") { doUnlock(); }
        else openPaywall(null);
        return;
      }
      const close = e.target.closest("[data-close]");
      if (close) { closeModal(); return; }
      const action = e.target.closest("[data-action]");
      if (action) {
        const a = action.getAttribute("data-action");
        if (a === "trial") { doTrial(); }
        if (a === "unlock") { doUnlock(); }
        if (a === "later") { closeModal(); }
        return;
      }
    });

    // 입력
    document.addEventListener("input", (e) => {
      const el = e.target;
      const f = el.getAttribute && el.getAttribute("data-field");
      if (!f) return;
      const [kind, dStr, iStr] = f.split(":");
      const d = Number(dStr), i = Number(iStr);
      if (kind === "words") { state.words[`${d}-w${i}`] = el.value; }
      else if (kind === "guess") { state.guess[`${d}-w${i}`] = el.value; }
      else if (kind === "q") { state.q[`${d}-q${i}`] = el.value; }
      else if (kind === "selfq") { state.selfq[`${d}-${iStr}`] = el.value; }
      else if (kind === "org") { state.org[`${d}-o${i}`] = el.value; }
      else if (kind === "summary") { state.summary[d] = el.value; }
      else if (kind === "write") { state.write[`${d}-r${i}`] = el.value; }
      else if (kind === "outline") { state.outline[`${d}-u${i}`] = el.value; }
      else if (kind === "wonder") { state.wonder[d] = el.value; }
      else if (kind === "think") { state.think[d] = el.value; }
      else if (kind === "thinkReply") { state.thinkReply[d] = el.value; }
      else if (kind === "script") { state.script[d] = el.value; }
      save();
      updateCounts(d);
      if (kind === "outline") {
        const card = el.closest(".outline-card");
        const sub = card && $(".step-sub", card);
        const day = D.days[d - 1];
        if (sub && day) {
          const n = (day.write.outline || []).filter((_, k) => (state.outline[`${d}-u${k}`] || "").trim().length > 1).length;
          sub.textContent = `${n}/3`;
        }
      }
    });
    document.addEventListener("change", (e) => {
      const el = e.target;
      if (el.matches("[data-check]")) {
        state.checks[el.getAttribute("data-check")] = el.checked; save();
      }
      if (el.matches("[data-wcheck]")) {
        state.writeCheck[el.getAttribute("data-wcheck")] = el.checked; save();
      }
    });
    document.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && e.target.matches("[data-sent]")) {
        e.preventDefault(); toggleSentence(e.target);
      }
      if ((e.key === "Enter" || e.key === " ") && e.target.matches(".wd")) {
        e.preventDefault();
        const d = Number(e.target.getAttribute("data-w").split(":")[0]);
        if ((state.tool || "pen") === "pen") togglePen(e.target, d);
        else { const s2 = e.target.closest("[data-sent]"); if (s2) toggleSentence(s2); }
      }
    });

    window.addEventListener("resize", () => {
      if (busy) return;
      if (isMobile()) { /* pos 그대로 */ }
      else { pos = pos === 0 ? 0 : Math.ceil(pos / 2) * 2; if (pos > TOTAL_PAGES - 1) pos = TOTAL_PAGES - 1; }
      paintPanes();
    });
    window.addEventListener("beforeprint", buildPrint);
  }

  function toggleSentence(el) {
    const [d, i] = el.getAttribute("data-sent").split("-").map(Number);
    const arr = state.mark[d] || (state.mark[d] = []);
    const idx = arr.indexOf(i);
    if (idx >= 0) arr.splice(idx, 1); else arr.push(i);
    el.classList.toggle("marked", arr.includes(i));
    save();
    updateCounts(d);
  }

  function updateCounts(d) {
    const st = dayStats(d);
    const mc = $(`[data-mark-count="${d}"]`);
    if (mc) mc.textContent = st.marked;
    const pc = $(`[data-pen-count="${d}"]`);
    if (pc) pc.textContent = st.circled;
    const qc = $(`[data-q-count="${d}"]`);
    if (qc) qc.textContent = st.qsOk;
    const ec = $(`[data-ev-count="${d}"]`);
    if (ec) ec.textContent = st.evOk;
    const cc = $(`[data-char="${d}"]`);
    if (cc) {
      const day = D.days[d - 1];
      cc.textContent = day.write.rows.reduce((a, _, i) => a + (state.write[`${d}-r${i}`] || "").length, 0);
    }
    const sc = $(`[data-sum-count="${d}"]`);
    if (sc) sc.textContent = (state.summary[d] || "").length;
    refreshStars();
  }
  function refreshStars() {
    D.days.forEach((day) => {
      const st = dayStats(day.n);
      st.flags.forEach((on, i) => {
        const el = document.querySelector(`[data-star="${day.n}-${i}"]`);
        if (el) {
          el.classList.toggle("on", on);
          const s = el.querySelector(".s");
          if (s) s.textContent = on ? "★" : "☆";
        }
        const dot = document.querySelector(`[data-sdot="${day.n}-${i}"]`);
        if (dot) { dot.classList.toggle("on", on); dot.textContent = on ? "★" : "☆"; }
      });
    });
    paintHeader();
  }

  /* ---------------- 모달 ---------------- */
  function openPaywall(targetIndex) {
    pendingTarget = typeof targetIndex === "number" ? targetIndex : null;
    const modal = $("#modal");
    const body = $("#modalBody");
    body.innerHTML = `
      <div class="paywall-hero">
        <div class="lock">🔒</div>
        <h2>2일차부터는 전체 코스로 이어져요</h2>
        <p>1일차는 무료로 열려 있습니다.<br>5일 전체와 부모님 리포트는 아래 플랜에 포함됩니다.</p>
      </div>
      <div class="plans" style="margin-bottom:4px">
        ${D.plans.map((p) => `
          <div class="plan ${p.badge ? "pick" : ""}">
            ${p.badge ? `<span class="pb">${esc(p.badge)}</span>` : ""}
            <div class="pname">${esc(p.name)}</div>
            <div class="pprice">${esc(p.price)}<small>${esc(p.per)}</small></div>
            <div class="pnote">${esc(p.note)}</div>
          </div>`).join("")}
      </div>
      <button class="btn" data-action="trial">7일 무료 체험 시작</button>
      <button class="btn ghost" data-action="unlock">미리보기 전체 잠금 해제 (검수용)</button>
      <button class="link-btn" data-action="later">나중에 할게요</button>
      <p class="fine" style="text-align:center">프로토타입입니다 · 카드 정보를 요구하지 않으며 실제 결제가 이루어지지 않습니다.</p>
    `;
    modal.classList.add("open");
    document.body.style.overflow = "hidden";
  }
  function openEvidence(id) {
    const e = evById(id);
    if (!e) return;
    const modal = $("#modal");
    const body = $("#modalBody");
    body.innerHTML = `
      <div class="ev-modal">
        <div class="ev-modal-top"><span class="ev-ico">🔎</span><span>연구 근거</span></div>
        <h2>${esc(e.label)}</h2>
        <div class="ev-modal-stat">${esc(e.stat)}</div>
        <p class="ev-modal-src">${esc(e.source)}</p>
        <p class="ev-modal-text">${esc(e.text)}</p>
        <div class="ev-modal-apply"><b>이 앱에서는</b> ${esc(e.apply)}</div>
        <a class="ev-modal-link" href="${esc(e.url)}" target="_blank" rel="noopener noreferrer">출처 열기 →</a>
      </div>
      <button class="btn ghost" data-close>닫기</button>
    `;
    modal.classList.add("open");
    document.body.style.overflow = "hidden";
  }
  function doUnlock() {
    const t = pendingTarget;
    state.unlocked = true; save();
    closeModal(); paintHeader();
    toast("전체 미리보기가 열렸어요 (검수용)");
    if (t != null) { paintPanes(); setTimeout(() => jumpTo(t), 40); } else { paintPanes(); }
  }
  function doTrial() {
    const t = pendingTarget;
    state.unlocked = true; save();
    closeModal(); paintHeader();
    toast("7일 무료 체험이 시작되었어요 · 결제 없음 (프로토타입)");
    if (t != null) { paintPanes(); setTimeout(() => jumpTo(t), 40); } else { paintPanes(); }
  }
  function closeModal() {
    $("#modal").classList.remove("open");
    document.body.style.overflow = "";
    pendingTarget = null;
  }

  /* ---------------- 토스트 / 꽃가루 ---------------- */
  let toastT = null;
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove("show"), 2400);
  }
  function burstConfetti() {
    const box = $("#confetti");
    const colors = ["#C8A24A", "#2E6FBE", "#2F9C7E", "#EF7B45", "#C2557E"];
    for (let i = 0; i < 26; i++) {
      const s = document.createElement("i");
      s.style.left = Math.random() * 100 + "vw";
      s.style.top = "-10px";
      s.style.background = colors[i % colors.length];
      s.style.animationDelay = Math.random() * 0.35 + "s";
      s.style.transform = `rotate(${Math.random() * 180}deg)`;
      box.appendChild(s);
      setTimeout(() => s.remove(), 2200);
    }
  }

  /* ---------------- 인쇄 ---------------- */
  function buildPrint() {
    const root = $("#printRoot");
    const days = D.days.filter((d) => d.n === 1 || state.unlocked);
    const cover = `
      <section class="print-page">
        <div class="p-kicker">${esc(D.brand.en)}</div>
        <h1>${esc(D.brand.ko)} · ${esc(D.brand.line)}</h1>
        <p>${esc(D.brand.sub)}</p>
        <p class="p-small">초2 · 탐구형 5일 코스 워크시트 · 인쇄일 ${new Date().toLocaleDateString("ko-KR")}</p>
        <div class="p-box">
          <p><b>하루 25분 · 9단계</b></p>
          ${D.routine.map((r) => `<p>· ${esc(r.step)} (${esc(r.min)}) — ${esc(r.desc)}</p>`).join("")}
        </div>
        ${state.unlocked ? "" : `<p class="p-small">※ 잠금 해제 전에는 1일차만 인쇄됩니다.</p>`}
      </section>`;

    const sheets = days.map((day) => {
      const d = day.n;
      const st = dayStats(d);
      return `
      <section class="print-page">
        <div class="p-kicker">${d}일차 · ${esc(day.tag)} · ${esc(day.textStructure)}</div>
        <h1>${esc(day.topic)}</h1>
        <p class="p-small">${esc(day.goal)}</p>
        ${day.before ? `<div class="p-box">
          <p><b>읽기 전 · 예측</b> ${esc(day.before.predict.q)}</p>
          <p class="p-small">${day.before.predict.options.map((o, i) => `(${i + 1}) ${esc(o.t)}`).join(" / ")}</p>
          <p class="p-small">내가 아는 것: ______________________ · 궁금한 것: ______________________________</p>
        </div>` : ""}
        <div class="p-passage">
          ${day.passage.map((p) => `<p>${esc(p)}</p>`).join("")}
        </div>
        <p class="p-small">형광펜 문장 ${st.marked}개 · 소리 내어 읽기 ${state.readAloud[d] ? "완료 ★" : "-"} · 별 ${st.stars}/${STAR_KINDS.length}</p>
      </section>

      <section class="print-page">
        <h2>${d}일차 · 소리 내어 읽기 (따라 읽기)</h2>
        <table>
          <tr><th>날짜</th><th>1번째 읽기</th><th>2번째 읽기</th><th>3번째 읽기</th></tr>
          <tr><td>　　　</td><td>□ 들었어요</td><td>□ 들었어요</td><td>□ 들었어요</td></tr>
          <tr><td>　　　</td><td>□ 읽었어요</td><td>□ 읽었어요</td><td>□ 읽었어요</td></tr>
        </table>
        <p class="p-small">빗금(/)에서 한 박자 쉬고, 또박또박 뜻을 생각하며 읽습니다. 시간 재기는 하지 않습니다.</p>
        <div class="p-box">
          <p><b>이렇게 읽어요</b></p>
          ${(day.fluency.tips || []).map((t) => `<p class="p-small">· ${esc(t.title)} — ${esc(t.body)}</p>`).join("")}
        </div>
        <div class="p-box">${esc(day.fluency.text)}</div>

        <h2>${d}일차 · 핵심 단어 (문맥 단서)</h2>
        ${day.words.map((w) => `
          <div class="p-box">
            <p><b>${esc(w.word)}</b> · ${esc(w.clueType)}</p>
            <p class="p-small">${esc(w.clue)}</p>
            <p class="p-words">${esc(w.example).replace(/\(\s*\)/, '<span></span>')}</p>
          </div>`).join("")}

        <h2>${d}일차 · 독해 3문제</h2>
        ${day.questions.map((q, i) => `
          <div class="p-box">
            <p><b>Q${i + 1} (${esc(q.type)})</b> ${esc(q.q)}</p>
            <p class="p-small">근거 후보: ${q.evidence.options.map((o, oi) => `(${oi + 1}) ${esc(o)}`).join(" / ")}</p>
            <p class="p-small">힌트: ${esc(q.hint)}</p>
            ${[1, 2, 3].map(() => `<div class="p-line"></div>`).join("")}
          </div>`).join("")}
        <p class="p-small">내 질문: ______________________________________________</p>
      </section>

      <section class="print-page">
        <h2>${d}일차 · 생각 넓히기</h2>
        ${day.ox ? `<p><b>이 말, 글에 맞으면 O, 틀리면 X</b></p>
        ${day.ox.map((o) => `<p class="p-small">(     ) ${esc(o.t)}</p>`).join("")}` : ""}
        ${day.think ? `<p style="margin-top:4mm"><b>${esc(day.think.q)}</b></p>
        <p class="p-small">${day.think.sides.map((sd, i) => `(${i + 1}) ${esc(sd.label)}`).join("   /   ")}</p>
        <p class="p-small">내가 고른 쪽과 까닭</p>
        <div class="p-line"></div><div class="p-line"></div>
        <p class="p-small">친구가 반대로 말한다면 나는</p>
        <div class="p-line"></div>` : ""}
      </section>

      <section class="print-page">
        <h2>${d}일차 · 정리 (${esc(day.textStructure)})</h2>
        <table>
          ${day.organizer.rows.map((r) => `<tr><td style="width:38%">${esc(r.label)}</td><td></td></tr>`).join("")}
        </table>
        <p class="p-small">핵심 문장 3개를 골라 번호를 쓰세요: ______ / ______ / ______</p>
        <p>한 문장 요약 (${day.summary.limit}자 이내)</p>
        <div class="p-line"></div><div class="p-line"></div>

        <h2>${d}일차 · 세 문장 작문</h2>
        <p>${esc(day.write.prompt)}</p>
        ${(day.write.outline || []).length ? `<p class="p-small">개요 · ${day.write.outline.map((o) => esc(o.label) + " __________________").join(" · ")}</p>` : ""}
        ${day.write.rows.map((r) => `
          <p style="margin-top:3mm">${esc(r.pre)} ${r.post ? esc(r.post) : ""}</p>
          <div class="p-line"></div>`).join("")}
        <p class="p-small">자기점검: ${day.write.checks.map(esc).join(" / ")}</p>

        <h2>${d}일차 · 30초 요약 + 1분 발표</h2>
        <p><b>주제:</b> ${esc(day.speech.topic)}</p>
        <p class="p-small">30초 첫 문장: ${esc(day.speech.open30)}</p>
        <p class="p-small">넣으면 좋은 낱말: ${day.speech.chips.map(esc).join(" · ")}</p>
        <p>인사 — 소개 — 첫째 — 둘째 — 내 생각 — 마무리</p>
        <div class="p-line"></div><div class="p-line"></div><div class="p-line"></div>
        <h2>부모님께 여쭐 질문</h2>
        ${day.ask.map((q) => `<p>· ${esc(q)}</p>`).join("")}
      </section>

      <section class="print-page">
        <div class="p-kicker">부모님 가이드 · ${d}일차</div>
        <h2>정답 예시와 채점 포인트</h2>
        ${day.answers.map((a, i) => `
          <p class="p-ans"><b>Q${i + 1}.</b> ${esc(a.model)}</p>
          <p class="p-small">${esc(a.point)}</p>`).join("")}
        <p class="p-small">정답 근거 번호: ${day.questions.map((q, i) => `Q${i + 1} ${q.evidence.correct + 1}번`).join(" · ")} / 핵심 문장: ${day.summary.keys.map((k) => k + 1).join(", ")}번</p>
        <div class="p-box"><p><b>오늘의 코칭</b></p><p>${esc(day.coach)}</p></div>
        <div class="p-box"><p><b>이 활동의 근거</b></p>
          ${["nrp", "vocab", "selfq", "structure", "writing"].map((id) => {
            const e = evById(id);
            return `<p class="p-small">· ${esc(e.label)} ${esc(e.stat)} — ${esc(e.source)}</p>`;
          }).join("")}
        </div>
      </section>`;
    }).join("");

    const report = state.unlocked ? `
      <section class="print-page">
        <div class="p-kicker">부모님 리포트</div>
        <h1>이번 주 학습 기록</h1>
        <p>별 ${totalStars()} / ${MAX_STARS}</p>
        <table>
          <tr><th>일차</th><th>주제</th><th>형광펜</th><th>낭독</th><th>근거</th><th>요약</th><th>작문</th><th>별</th></tr>
          ${D.days.map((d) => {
            const st = dayStats(d.n);
            const chars = d.write.rows.reduce((a, _, i) => a + (state.write[`${d.n}-r${i}`] || "").length, 0);
            return `<tr><td>${d.n}</td><td>${esc(d.topic)}</td><td>${st.marked}</td><td>${state.readAloud[d.n] ? "★" : "-"}</td><td>${st.evOk}/3</td><td>${st.sumLen}자</td><td>${chars}자</td><td>${st.stars}/${STAR_KINDS.length}</td></tr>`;
          }).join("")}
        </table>
        <p class="p-small">이 리포트는 아이가 이 브라우저에서 입력한 내용으로만 만들어집니다. 이름·학교·연락처는 저장하지 않습니다.</p>
      </section>` : "";

    root.innerHTML = cover + sheets + report;
  }
  function printBook() {
    buildPrint();
    window.setTimeout(() => window.print(), 80);
  }

  /* ---------------- 시작 ---------------- */
  function init() {
    load();
    const mb = $("#mascotBtn");
    if (mb) mb.innerHTML = '<img class="mascot-img" src="assets/img/flip-face.webp" width="320" height="320" alt="" decoding="async" />';
    bind();
    paintPanes();
    // 특정 페이지로 바로 열기 (?page=12) — 검수·공유용
    const q = new URLSearchParams(location.search).get("page");
    if (q) {
      const n = Number(q);
      if (Number.isFinite(n) && n >= 1 && n <= TOTAL_PAGES) jumpTo(n - 1);
    }
  }
  /* ---------------- 미션·도장판 연동 API ---------------- */
  window.BF_APP = {
    /* 일차별 미션 진행 상황: 읽기(동그라미/형광펜) · 소리 내어 읽기 · 퀴즈+O/X */
    progress(n) {
      const day = D.days[n - 1];
      if (!day) return { read: false, aloud: false, quiz: false, done: 0 };
      const read = (state.pen[n] || []).length > 0 || (state.mark[n] || []).length > 0;
      const aloud = !!state.readAloud[n];
      const evOk = day.questions.filter((q, i) => state.evidence[`${n}-q${i}`] === q.evidence.correct).length;
      const oxAll = (day.ox || []).length > 0 && (day.ox || []).every((o, i) => state.ox[`${n}-o${i}`] != null);
      const quiz = evOk >= 1 && oxAll;
      return { read, aloud, quiz, evOk, oxAll, done: [read, aloud, quiz].filter(Boolean).length };
    },
    days: () => D.days.map((d) => d.n),
    /* jumpTo와 같은 0부터 시작하는 페이지 번호 */
    goTo: (i) => jumpTo(Number(i) || 0),
    currentDay() {
      const i = Math.max(0, Math.min(TOTAL_PAGES - 1, pos));
      if (i < FRONT_PAGES) return 1;
      return Math.min(D.days.length, Math.floor((i - FRONT_PAGES) / DAY_PAGES) + 1);
    },
    cheer, toast, confetti: burstConfetti,
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
