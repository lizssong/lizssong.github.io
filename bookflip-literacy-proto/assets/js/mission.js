/* ============================================================
   북플립 주니어 · 오늘의 미션 & 도장판 · 솜이 놀이터 (2026-12 개편 7)
   - 하루 미션 3단계를 끝내면 도장이 '쾅!' (localStorage 저장)
   - 도장 1개: 낱말 퀴즈 / 3개: 숨은 그림 찾기 / 5개: 독서왕 축하 쿠폰
   - 게임은 이 파일 안에서만 그립니다(외부 라이브러리 없음).
   ============================================================ */
(function () {
  "use strict";

  const D = window.BF_DATA;
  if (!D) return;
  const $ = (s, el = document) => el.querySelector(s);
  const KEY = "bookflip_mission_v1";
  const MAX_STAMP = (D.days || []).length || 5;
  const FRONT_PAGES = 5;
  const DAY_PAGES = 11;

  const MISSION_DEFS = [
    { key: "read", ico: "📖", name: "지문 읽고 핵심어 콕", desc: "낱말에 파란 동그라미나 형광펜을 그려요", type: "read" },
    { key: "aloud", ico: "🎤", name: "소리 내어 읽기", desc: "성우 낭독을 듣고 따라 읽고 별을 받아요", type: "fluency" },
    { key: "quiz", ico: "🔎", name: "퀴즈·생각 완료", desc: "근거 문장 1개 이상 + O/X 문제 모두 풀기", type: "questions" }
  ];

  let M = load();
  function load() {
    let o = {};
    try { o = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { o = {}; }
    return Object.assign({ stamps: {}, wordBest: 0, hideBest: 0, coupon: { name: "", entered: false }, unlockAll: false }, o);
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(M)); } catch (e) {}
    paintChip();
  }
  const stampCount = () => Object.keys(M.stamps).filter((k) => M.stamps[k]).length;
  const isUnlocked = (need) => M.unlockAll || stampCount() >= need;
  const SFX = window.BF_SFX || { correct() {}, star() {}, soft() {}, flip() {} };
  const confetti = () => { if (window.BF_APP && window.BF_APP.confetti) window.BF_APP.confetti(); };

  /* ---------- 헬퍼 ---------- */
  function pageOf(day, type) {
    const types = ["opener", "before", "read", "fluency", "words", "questions", "organize", "think", "write", "speech", "parent"];
    const i = Math.max(0, types.indexOf(type));
    return FRONT_PAGES + (day - 1) * DAY_PAGES + i;
  }
  function progress(day) {
    if (window.BF_APP && window.BF_APP.progress) return window.BF_APP.progress(day);
    return { read: false, aloud: false, quiz: false, done: 0 };
  }
  function currentDay() {
    if (window.BF_APP && window.BF_APP.currentDay) return window.BF_APP.currentDay();
    return M.lastDay || 1;
  }
  function el(html) {
    const d = document.createElement("div");
    d.innerHTML = html.trim();
    return d.firstElementChild;
  }
  function shuffle(a) {
    const r = a.slice();
    for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
    return r;
  }
  const CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
  function chosung(str) {
    return Array.from(String(str)).map((ch) => {
      const c = ch.charCodeAt(0);
      if (c >= 0xac00 && c <= 0xd7a3) return CHO[Math.floor((c - 0xac00) / 588)];
      return ch;
    }).join("");
  }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  /* ---------- 상단 칩 ---------- */
  function paintChip() {
    const n = stampCount();
    const c = $("#missionCount");
    if (c) c.textContent = n + "/" + MAX_STAMP;
    const b = $("#missionBtn");
    if (b) b.classList.toggle("done", n >= MAX_STAMP);
  }

  /* ---------- 오버레이 ---------- */
  const root = el(`<div class="ms-overlay" id="msOverlay" hidden>
    <div class="ms-sheet" role="dialog" aria-modal="true" aria-labelledby="msTitle">
      <button class="ms-close" type="button" data-ms-close aria-label="닫기">×</button>
      <div class="ms-body" id="msBody"></div>
    </div>
  </div>`);
  document.body.appendChild(root);
  const body = $("#msBody", root);

  let view = { tab: "board", day: 1, game: null };
  let gameState = null;

  function open(day) {
    view = { tab: "board", day: day || currentDay(), game: null };
    gameState = null;
    paint();
    root.hidden = false;
    document.body.classList.add("ms-open");
    const close = $("[data-ms-close]", root);
    if (close) close.focus({ preventScroll: true });
  }
  function close() {
    root.hidden = true;
    document.body.classList.remove("ms-open");
    M.lastDay = view.day; save();
  }

  function paint() {
    const sheet = $(".ms-sheet", root);
    if (sheet) sheet.classList.toggle("game", view.tab !== "board");
    if (view.tab === "word") return paintWord();
    if (view.tab === "hide") return paintHide();
    if (view.tab === "coupon") return paintCoupon();
    paintBoard();
  }

  /* ---------- 도장판 ---------- */
  function markGame(on) {
    const sheet = $(".ms-sheet", root);
    if (sheet) sheet.classList.toggle("game", !!on);
  }

  function paintBoard() {
    markGame(false);
    const day = view.day;
    const p = progress(day);
    const stamped = !!M.stamps[day];
    const allDone = p.read && p.aloud && p.quiz;
    const n = stampCount();

    const cells = D.days.map((d) => {
      const on = !!M.stamps[d.n];
      return `<button class="ms-cell${on ? " on" : ""}" type="button" data-ms-day="${d.n}" aria-pressed="${on}" aria-label="${d.n}일차 ${on ? "도장 찍음" : "아직"}">
        <span class="msc-stamp" aria-hidden="true"><i>🐰</i><b>쾅!</b></span>
        <span class="msc-day">${d.n}일차</span>
        <span class="msc-theme">${escapeHtml((D.themes.find((t) => t.day === d.n) || {}).name || d.tag)}</span>
      </button>`;
    }).join("");

    const rows = MISSION_DEFS.map((m) => {
      const ok = !!p[m.key];
      return `<div class="ms-mission${ok ? " on" : ""}">
        <span class="msm-ico" aria-hidden="true">${m.ico}</span>
        <span class="msm-body">
          <b>${m.name} ${ok ? '<i class="msm-ok">✓</i>' : ""}</b>
          <span>${m.desc}</span>
        </span>
        <button class="msm-go" type="button" data-ms-goto="${pageOf(day, m.type)}">${ok ? "다시 보기" : "가서 하기"} ›</button>
      </div>`;
    }).join("");

    const games = [
      { id: "word", need: 1, ico: "🔤", name: "낱말 퀴즈", desc: "초성과 뜻을 보고 낱말을 맞혀요", best: M.wordBest },
      { id: "hide", need: 3, ico: "🔍", name: "숨은 그림 찾기", desc: "그림 속에 숨은 낱말 친구를 찾아요", best: M.hideBest }
    ].map((g) => {
      const open = isUnlocked(g.need);
      return `<button class="ms-game${open ? "" : " locked"}" type="button" data-ms-game="${g.id}" aria-disabled="${!open}">
        <span class="mg-ico" aria-hidden="true">${g.ico}</span>
        <span class="mg-body"><b>${g.name}</b><span>${g.desc}</span></span>
        <span class="mg-side">${open ? (g.best ? "최고 " + g.best : "도전!") : "🔒 도장 " + g.need + "개"}</span>
      </button>`;
    }).join("");

    body.innerHTML = `
      <header class="ms-head">
        <p class="ms-kicker">🎯 오늘의 미션 · 도장판</p>
        <h2 id="msTitle">아기 토끼 솜이의<br>미션 도장판</h2>
        <p class="ms-sub">미션 3개를 끝내면 도장이 <b>쾅!</b> ${MAX_STAMP}개를 모으면 <b>독서왕 쿠폰</b>이 열려요.</p>
      </header>

      <div class="ms-prog">
        <span class="ms-prog-bar"><i style="width:${(n / MAX_STAMP) * 100}%"></i></span>
        <span class="ms-prog-t">도장 <b>${n}</b> / ${MAX_STAMP}</span>
      </div>

      <div class="ms-tabs" role="tablist" aria-label="미션 일차 고르기">
        ${D.days.map((d) => `<button class="ms-tab${d.n === day ? " on" : ""}${M.stamps[d.n] ? " stamped" : ""}" type="button" role="tab" aria-selected="${d.n === day}" data-ms-day="${d.n}">${d.n}일차${M.stamps[d.n] ? " 🐰" : ""}</button>`).join("")}
      </div>

      <div class="ms-day-head">
        <b>${day}일차 · ${escapeHtml(D.days[day - 1].topic)}</b>
        <span>${p.done}/3 완료</span>
      </div>

      <div class="ms-missions">${rows}</div>

      <div class="ms-stampbox">
        ${stamped
          ? `<div class="ms-stamped-note">🎉 ${day}일차 도장을 찍었어요! <button type="button" class="ms-link" data-ms-daygame>놀이터 가기 ›</button></div>`
          : `<button class="ms-stamp-btn" type="button" data-ms-stamp ${allDone ? "" : "disabled"}>
               ${allDone ? "🐰 도장 쾅! 찍기" : p.done + "/3 · 미션을 먼저 끝내 주세요"}
             </button>`}
      </div>

      <div class="ms-book">
        <p class="ms-h">미션 도장 쿠폰북 <span>${MAX_STAMP}칸</span></p>
        <div class="ms-cells">${cells}</div>
      </div>

      <div class="ms-play">
        <p class="ms-h">솜이 놀이터 <span>도장을 모으면 열려요</span></p>
        ${games}
        <button class="ms-coupon-card${n >= MAX_STAMP ? " on" : ""}" type="button" data-ms-game="coupon">
          <span class="mg-ico" aria-hidden="true">🎟️</span>
          <span class="mg-body"><b>독서왕 축하 쿠폰</b><span>도장 ${MAX_STAMP}개를 모두 모으면 열려요</span></span>
          <span class="mg-side">${n >= MAX_STAMP || M.unlockAll ? "열림!" : "🔒 " + n + "/" + MAX_STAMP}</span>
        </button>
      </div>

      <footer class="ms-foot">
        <span>진행 상황은 이 브라우저에만 저장돼요.</span>
        <button class="ms-link" type="button" data-ms-unlock>${M.unlockAll ? "잠금 해제됨" : "검수용: 전체 잠금 해제"}</button>
      </footer>`;
  }

  /* ---------- 게임 ① 낱말 퀴즈 ---------- */
  function buildWordSet() {
    const pool = [];
    D.days.forEach((d) => (d.words || []).forEach((w) => pool.push({ word: w.word, mean: w.mean, day: d.n })));
    const picked = shuffle(pool).slice(0, 8);
    return picked.map((item) => {
      const others = shuffle(pool.filter((x) => x.word !== item.word)).slice(0, 3).map((x) => x.word);
      return { word: item.word, mean: item.mean, day: item.day, options: shuffle([item.word].concat(others)) };
    });
  }

  function startWord() {
    view.tab = "word";
    gameState = { qs: buildWordSet(), i: 0, right: 0, picked: null, done: false };
    paintWord();
  }

  function paintWord() {
    markGame(true);
    const g = gameState;
    if (!g) return startWord();
    if (g.done) {
      const n = g.right, total = g.qs.length;
      const stars = n >= total ? "★★★" : n >= total * 0.75 ? "★★☆" : n >= total * 0.5 ? "★☆☆" : "☆☆☆";
      body.innerHTML = `
        <div class="gm-head">
          <button class="gm-back" type="button" data-ms-game="back">‹ 도장판</button>
          <span class="gm-title">🔤 낱말 퀴즈</span>
        </div>
        <div class="gm-end">
          <div class="gm-stars" aria-hidden="true">${stars}</div>
          <h3>${n} / ${total} 문제를 맞혔어요!</h3>
          <p>${n >= total * 0.75 ? "솜이가 깜짝 놀랐어요. 낱말을 아주 잘 알고 있네요!" : "틀려도 괜찮아요. 도장판으로 돌아가 낱말을 한 번 더 읽어 봐요."}</p>
          <div class="gm-end-btns">
            <button class="ms-stamp-btn" type="button" data-ms-word-again>한 번 더 도전</button>
            <button class="ms-link" type="button" data-ms-game="back">도장판으로</button>
          </div>
        </div>`;
      return;
    }
    const q = g.qs[g.i];
    body.innerHTML = `
      <div class="gm-head">
        <button class="gm-back" type="button" data-ms-game="back">‹ 도장판</button>
        <span class="gm-title">🔤 낱말 퀴즈</span>
        <span class="gm-score">${g.i + 1} / ${g.qs.length} · 맞힌 수 ${g.right}</span>
      </div>
      <div class="gm-card">
        <p class="gm-q-day">${q.day}일차에서 배운 낱말</p>
        <p class="gm-cho" aria-label="초성 힌트">${chosung(q.word)}</p>
        <p class="gm-q">${escapeHtml(q.mean)}</p>
        <div class="gm-opts">
          ${q.options.map((o) => {
            let cls = "";
            if (g.picked != null) {
              if (o === q.word) cls = " right";
              else if (o === g.picked) cls = " wrong";
              else cls = " dim";
            }
            return `<button class="gm-opt${cls}" type="button" data-gm-opt="${escapeHtml(o)}">${escapeHtml(o)}</button>`;
          }).join("")}
        </div>
        <p class="gm-fb">${g.picked == null ? "뜻을 보고 알맞은 낱말을 골라요." : (g.picked === q.word ? "딩동댕! 정답이에요." : "아쉬워요. 정답은 ‘" + escapeHtml(q.word) + "’이에요.")}</p>
      </div>`;
  }

  function answerWord(choice) {
    const g = gameState;
    if (!g || g.done || g.picked != null) return;
    g.picked = choice;
    const q = g.qs[g.i];
    const ok = choice === q.word;
    if (ok) { g.right++; SFX.correct(); } else { SFX.soft(); }
    paintWord();
    setTimeout(() => {
      if (!gameState) return;
      gameState.picked = null;
      gameState.i++;
      if (gameState.i >= gameState.qs.length) {
        gameState.done = true;
        if (gameState.right > (M.wordBest || 0)) { M.wordBest = gameState.right; save(); }
        if (gameState.right >= gameState.qs.length * 0.75) { confetti(); SFX.star(); }
      }
      paintWord();
    }, ok ? 720 : 1100);
  }

  /* ---------- 게임 ② 숨은 그림 찾기 ---------- */
  const HIDDEN = [
    { id: "carrot", ico: "🥕", name: "당근", hint: "풀밭 아래쪽" },
    { id: "fish", ico: "🐟", name: "물고기", hint: "바다 속" },
    { id: "book", ico: "📖", name: "책", hint: "나무 그늘" },
    { id: "star", ico: "⭐", name: "별", hint: "하늘 위" },
    { id: "coin", ico: "🪙", name: "동전", hint: "모래밭" },
    { id: "leaf", ico: "🍃", name: "나뭇잎", hint: "나무 가지" }
  ];
  /* 화면 비율 안에서 숨은 물건 위치(%) — 배경 그림과 겹쳐 잘 안 보이게 배치 */
  const HIDDEN_POS = {
    carrot: { x: 16, y: 82, s: 20, r: -14, o: 0.96 },
    fish: { x: 70, y: 84, s: 20, r: 8, o: 0.95 },
    book: { x: 31, y: 74, s: 19, r: 12, o: 0.95 },
    star: { x: 86, y: 12, s: 17, r: -8, o: 0.92 },
    coin: { x: 55, y: 92, s: 16, r: 0, o: 0.9 },
    leaf: { x: 9, y: 36, s: 18, r: 24, o: 0.92 }
  };

  function startHide() {
    view.tab = "hide";
    gameState = { found: {}, miss: 0, done: false };
    paintHide();
  }

  function paintHide() {
    markGame(true);
    const g = gameState;
    if (!g) return startHide();
    const foundCount = Object.keys(g.found).length;
    const all = foundCount >= HIDDEN.length;
    const items = HIDDEN.map((h) => {
      const p = HIDDEN_POS[h.id];
      const on = !!g.found[h.id];
      return `<button class="hs-item${on ? " on" : ""}" type="button" data-hs="${h.id}"
        style="left:${p.x}%;top:${p.y}%;font-size:${p.s}px;--r:${p.r}deg;opacity:${on ? 1 : p.o}"
        aria-label="${h.name} 찾기">${h.ico}</button>`;
    }).join("");

    body.innerHTML = `
      <div class="gm-head">
        <button class="gm-back" type="button" data-ms-game="back">‹ 도장판</button>
        <span class="gm-title">🔍 숨은 그림 찾기</span>
        <span class="gm-score">찾은 것 ${foundCount} / ${HIDDEN.length}</span>
      </div>
      <div class="hs-wrap">
        <div class="hs-scene" data-hs-scene>
          <span class="hs-sun" aria-hidden="true"></span>
          <span class="hs-cloud c1" aria-hidden="true"></span>
          <span class="hs-cloud c2" aria-hidden="true"></span>
          <span class="hs-hill" aria-hidden="true"></span>
          <span class="hs-sea" aria-hidden="true"></span>
          <span class="hs-sand" aria-hidden="true"></span>
          <span class="hs-tree" aria-hidden="true"></span>
          <span class="hs-bush b1" aria-hidden="true"></span>
          <span class="hs-bush b2" aria-hidden="true"></span>
          <span class="hs-flower" aria-hidden="true"></span>
          <span class="hs-seaweed" aria-hidden="true"></span>
          ${items}
          ${all ? `<div class="hs-done"><b>다 찾았다!</b><span>솜이와 하이파이브 ✋</span></div>` : ""}
        </div>
        <ul class="hs-list">
          ${HIDDEN.map((h) => `<li class="${g.found[h.id] ? "on" : ""}"><span>${h.ico}</span>${h.name}<i>${g.found[h.id] ? "찾음" : h.hint}</i></li>`).join("")}
        </ul>
      </div>
      <p class="gm-fb" style="text-align:center">${all ? "🎉 모두 찾았어요! 도장판으로 돌아가요." : "그림 속에 숨어 있는 낱말 친구를 콕 눌러 찾아보세요."}</p>
      ${all ? `<div class="gm-end-btns"><button class="ms-stamp-btn" type="button" data-ms-hide-again>한 번 더</button><button class="ms-link" type="button" data-ms-game="back">도장판으로</button></div>` : ""}`;
  }

  function clickHide(id) {
    const g = gameState;
    if (!g || g.done || g.found[id]) return;
    g.found[id] = true;
    SFX.correct();
    const node = $(`[data-hs="${id}"]`, root);
    if (node) {
      const b = node.getBoundingClientRect();
      for (let i = 0; i < 6; i++) {
        const s = document.createElement("span");
        s.className = "hs-spark";
        s.textContent = "✨";
        s.style.left = b.left + b.width / 2 + "px";
        s.style.top = b.top + b.height / 2 + "px";
        s.style.setProperty("--dx", (Math.random() * 44 - 22) + "px");
        s.style.setProperty("--dy", (Math.random() * 44 - 22) + "px");
        document.body.appendChild(s);
        setTimeout(() => s.remove(), 800);
      }
    }
    if (Object.keys(g.found).length >= HIDDEN.length) {
      g.done = true;
      confetti();
      SFX.star();
      M.hideBest = (M.hideBest || 0) + 1;
      save();
    }
    paintHide();
  }

  /* ---------- 보상: 독서왕 쿠폰 ---------- */
  function couponCode(name) {
    let h = 5381;
    const s = (name || "솜이") + "|" + MAX_STAMP;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return "BP-" + String(h % 1000000).padStart(6, "0");
  }
  function startCoupon() {
    view.tab = "coupon";
    paintCoupon();
  }
  function paintCoupon() {
    markGame(true);
    const unlocked = isUnlocked(MAX_STAMP);
    const name = M.coupon.name || "";
    body.innerHTML = `
      <div class="gm-head">
        <button class="gm-back" type="button" data-ms-game="back">‹ 도장판</button>
        <span class="gm-title">🎟️ 독서왕 축하 쿠폰</span>
      </div>
      ${unlocked ? `
      <div class="cp-card${M.coupon.entered ? " entered" : ""}">
        <div class="cp-ribbon">5일 완주</div>
        <p class="cp-brand">BOOKFLIP JUNIOR</p>
        <h3>독서왕 축하 쿠폰</h3>
        <p class="cp-line">미션 도장 ${MAX_STAMP}개를 모두 모았어요!</p>
        <label class="cp-name">이름
          <input type="text" data-cp-name maxlength="12" placeholder="아이 이름" value="${escapeHtml(name)}" aria-label="아이 이름">
        </label>
        <div class="cp-box">
          <span class="cp-label">쿠폰 번호</span>
          <b class="cp-code">${couponCode(name)}</b>
        </div>
        <p class="cp-use">새 코스 1권 열기 · 도장판 다시 찍기 · 이벤트 응모에 쓸 수 있어요.</p>
        <button class="ms-stamp-btn" type="button" data-cp-enter>${M.coupon.entered ? "응모 완료 ✓" : "이벤트 응모하기"}</button>
        <p class="cp-note">${M.coupon.entered ? "응모 카드가 완성됐어요. 부모님께 보여 주세요! (이 프로토타입은 이 브라우저에만 저장돼요.)" : "응모하면 칭찬 카드가 완성돼요."}</p>
      </div>` : `
      <div class="gm-lock">
        <div class="gm-lock-ico" aria-hidden="true">🔒</div>
        <h3>도장 ${MAX_STAMP}개를 모으면 열려요</h3>
        <p>지금은 <b>${stampCount()}개</b>를 모았어요. 하루 미션 3개를 끝내면 도장이 하나씩 찍혀요.</p>
        <button class="ms-link" type="button" data-ms-game="back">도장판으로 돌아가기</button>
      </div>`}`;
  }

  /* ---------- 클릭 처리 ---------- */
  document.addEventListener("click", (e) => {
    const openBtn = e.target.closest("[data-mission-open], #missionBtn");
    if (openBtn) { e.preventDefault(); open(); return; }
    if (root.hidden) return;

    if (e.target.closest("[data-ms-close]")) { close(); return; }
    if (e.target === root) { close(); return; }

    const dayBtn = e.target.closest("[data-ms-day]");
    if (dayBtn) { view.day = Number(dayBtn.getAttribute("data-ms-day")) || 1; paint(); return; }

    const goBtn = e.target.closest("[data-ms-goto]");
    if (goBtn) {
      const page = Number(goBtn.getAttribute("data-ms-goto"));
      close();
      if (window.BF_APP && window.BF_APP.goTo) window.BF_APP.goTo(page);
      return;
    }

    if (e.target.closest("[data-ms-stamp]")) {
      const d = view.day;
      if (M.stamps[d]) return;
      const p = progress(d);
      if (!(p.read && p.aloud && p.quiz)) return;
      M.stamps[d] = true;
      save();
      SFX.star();
      confetti();
      if (window.BF_APP && window.BF_APP.cheer) window.BF_APP.cheer("도장 쾅! " + stampCount() + "개째야. 정말 잘했어!", 4200);
      paint();
      const cell = $('[data-ms-day="' + d + '"]', root);
      if (cell) cell.classList.add("pop");
      return;
    }

    const game = e.target.closest("[data-ms-game]");
    if (game) {
      const id = game.getAttribute("data-ms-game");
      if (id === "back") { view.tab = "board"; gameState = null; paint(); return; }
      if (id === "word") {
        if (!isUnlocked(1)) { needStamp(1); return; }
        startWord(); return;
      }
      if (id === "hide") {
        if (!isUnlocked(3)) { needStamp(3); return; }
        startHide(); return;
      }
      if (id === "coupon") { startCoupon(); return; }
    }

    if (e.target.closest("[data-ms-word-again]")) { startWord(); return; }
    if (e.target.closest("[data-ms-hide-again]")) { startHide(); return; }
    if (e.target.closest("[data-ms-daygame]")) {
      if (!isUnlocked(3)) { needStamp(3); return; }
      startHide(); return;
    }

    const opt = e.target.closest("[data-gm-opt]");
    if (opt) { answerWord(opt.getAttribute("data-gm-opt")); return; }

    const hs = e.target.closest("[data-hs]");
    if (hs) { clickHide(hs.getAttribute("data-hs")); return; }

    if (e.target.closest("[data-ms-unlock]")) {
      M.unlockAll = !M.unlockAll;
      if (M.unlockAll) {
        /* 검수용: 다섯 칸 도장을 채워 쿠폰북과 쿠폰을 바로 보여 줍니다 */
        D.days.forEach((d) => { M.stamps[d.n] = true; });
      }
      save();
      paint();
      if (M.unlockAll && window.BF_APP && window.BF_APP.toast) window.BF_APP.toast("검수용: 도장 5칸과 모든 보상을 열었어요.");
      return;
    }
    if (e.target.closest("[data-cp-enter]")) {
      const inp = $("[data-cp-name]", root);
      M.coupon.name = inp ? inp.value.trim() : M.coupon.name;
      M.coupon.entered = true;
      save();
      confetti();
      SFX.star();
      paintCoupon();
      return;
    }
  });

  document.addEventListener("input", (e) => {
    if (e.target.matches("[data-cp-name]")) {
      M.coupon.name = e.target.value.trim();
      save();
      const code = $(".cp-code", root);
      if (code) code.textContent = couponCode(M.coupon.name);
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !root.hidden) close();
  });

  function needStamp(need) {
    if (window.BF_APP && window.BF_APP.toast) window.BF_APP.toast("도장 " + need + "개를 모으면 열려요! 지금은 " + stampCount() + "개예요.");
    const card = $('[data-ms-game="' + (need === 3 ? "hide" : "word") + '"]', root);
    if (card) {
      card.classList.add("shake");
      setTimeout(() => card.classList.remove("shake"), 420);
    }
  }

  paintChip();
})();
