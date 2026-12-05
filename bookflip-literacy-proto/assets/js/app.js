/* ============================================================
   북플립 주니어 · 생각이 자라는 5일
   프로토타입 앱 로직 (의존성 없음)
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

  const STORE_KEY = "bookflip_junior_v1";

  /* ---------------- 상태 ---------------- */
  const state = {
    grade: "g2",
    interest: null,
    unlocked: false,
    mark: {}, words: {}, q: {}, write: {}, script: {}, checks: {}, speechDone: {}
  };

  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) Object.assign(state, JSON.parse(raw));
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
  // 0 표지 / 1 이 책에 대하여 / 2 맞춤 설정 / 3 목차
  // 4~10 1일차 … 32~38 5일차 / 39 칭찬 카드 / 40 부모님 리포트 / 41 요금제 / 42 안내
  const DAY_PAGE_TYPES = ["opener", "read", "words", "questions", "write", "speech", "parent"];
  const pages = [];
  pages.push({ type: "cover" }, { type: "colophon" }, { type: "onboard" }, { type: "toc" });
  D.days.forEach((d) => {
    DAY_PAGE_TYPES.forEach((t) => pages.push({ type: t, day: d.n }));
  });
  pages.push({ type: "praise" }, { type: "report" }, { type: "plans" }, { type: "guide" });

  const OPENER = (d) => 4 + (d - 1) * 7;
  const TOTAL_PAGES = pages.length;
  const MAX_SPREAD = Math.ceil((TOTAL_PAGES - 1) / 2);

  /* ---------------- 별 계산 ---------------- */
  const STAR_KINDS = ["읽기", "단어", "독해", "작문", "발표"];
  function dayStats(d) {
    const day = D.days[d - 1];
    const marked = (state.mark[d] || []).length;
    const wordsOk = day.words.filter((_, i) => (state.words[`${d}-w${i}`] || "").trim()).length;
    const qsOk = day.questions.filter((_, i) => (state.q[`${d}-q${i}`] || "").trim().length > 3).length;
    const winRows = day.write.rows.filter((_, i) => (state.write[`${d}-r${i}`] || "").trim()).length;
    const flags = [marked > 0, wordsOk === day.words.length, qsOk === 3, winRows === 3, !!state.speechDone[d]];
    return {
      marked, wordsOk, qsOk, winRows, speech: !!state.speechDone[d],
      flags, stars: flags.filter(Boolean).length
    };
  }
  function totalStars() {
    return D.days.reduce((a, d) => a + dayStats(d.n).stars, 0);
  }

  /* ---------------- 타이머 ---------------- */
  const timer = { iv: null, end: 0, remain: 60, running: false, day: null, root: null };
  function timerPaint() {
    if (!timer.root) return;
    const ring = $("[data-timer]", timer.root);
    const label = $("[data-timer-time]", timer.root);
    if (!ring || !label) return;
    const pct = (timer.remain / 60) * 100;
    ring.style.setProperty("--p", String(pct));
    const m = Math.floor(Math.ceil(timer.remain) / 60);
    const s = Math.ceil(timer.remain) % 60;
    label.textContent = `${m}:${String(s).padStart(2, "0")}`;
    ring.classList.toggle("done", timer.remain <= 0);
  }
  function timerStop() {
    if (timer.iv) clearInterval(timer.iv);
    timer.iv = null; timer.running = false;
  }
  function timerStart() {
    if (!timer.root) return;
    if (timer.remain <= 0) timer.remain = 60;
    timer.running = true;
    timer.end = Date.now() + timer.remain * 1000;
    timerStopRun();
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
  function timerStopRun() { if (timer.iv) clearInterval(timer.iv); timer.iv = null; }
  function timerPause() {
    if (!timer.running) return;
    timer.remain = Math.max(0, (timer.end - Date.now()) / 1000);
    timerStop(); paintTimerButtons();
  }
  function timerReset() {
    timerStop(); timer.remain = 60; timerPaint(); paintTimerButtons();
    if (timer.root) {
      const ring = $("[data-timer]", timer.root);
      if (ring) ring.classList.remove("done");
    }
  }
  function paintTimerButtons() {
    if (!timer.root) return;
    const s = $('[data-timer-action="start"]', timer.root);
    const p = $('[data-timer-action="pause"]', timer.root);
    if (s) s.textContent = timer.running ? "진행 중" : (timer.remain < 60 && timer.remain > 0 ? "이어서" : "시작");
    if (s) s.disabled = timer.running;
    if (p) p.disabled = !timer.running;
  }
  function completeSpeech() {
    const d = timer.day;
    if (!d) return;
    timer.remain = 0; timerPaint();
    const stamp = timer.root && $("[data-stamp]", timer.root);
    if (stamp) { stamp.classList.add("on", "pop"); setTimeout(() => stamp.classList.remove("pop"), 700); }
    const lbl = timer.root && $(".timer-lbl", timer.root);
    if (lbl) lbl.textContent = "완료 ★";
    if (!state.speechDone[d]) {
      state.speechDone[d] = true; save();
      burstConfetti();
      toast("60초 발표 완료! 별을 하나 받았어요 ★");
    }
    refreshStars();
    paintTimerButtons();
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

  /* ---------------- 표지 ---------------- */
  function renderCover(idx) {
    return `<article class="page page-cover" style="min-height:100%">
      <div class="cover">
        <div class="cover-top">
          <div>
            <div class="cover-brand">${D.brand.en}</div>
            <div style="font-size:13px;font-weight:800;margin-top:4px;letter-spacing:-.02em">${D.brand.ko}</div>
          </div>
          <div class="cover-badge">PROTOTYPE · 무료 체험판</div>
        </div>
        <div class="cover-mid">
          <div class="cover-day">5-DAY LITERACY WORKBOOK</div>
          <h1>읽고, 묻고, 쓰고, 말하는<br><span>생각이 자라는 5일</span></h1>
          <p>하루 25분, 한 장씩 넘기면 문해력 루틴이 됩니다. 지문 읽기부터 1분 발표까지 한 권에 담았어요.</p>
          <div class="cover-meta">
            <span>초2 · 탐구형</span><span>5일 × 7쪽</span><span>1일차 무료</span><span>인쇄 가능</span>
          </div>
        </div>
        <div class="cover-bottom">
          <button class="cover-cta" data-goto="2">1일차 무료로 시작하기 →</button>
          <div class="cover-free">카드 등록 없이<br>1일차 전체를 먼저 볼 수 있어요</div>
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
      <div class="note" style="margin-bottom:12px">
        <b>이렇게 써요</b><br>
        ① 지문에서 중요한 문장을 손가락으로 눌러 형광펜을 칠해요.<br>
        ② 핵심 단어를 보기 문장에 넣어 써요.<br>
        ③ 독해 3문제는 근거 문장을 찾은 뒤 써요.<br>
        ④ 세 문장으로 내 이야기를 써요.<br>
        ⑤ 60초 타이머로 1분 발표를 마쳐요.
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px">
        <div class="mini-step" style="text-align:left;padding:10px"><b>아이 화면</b>큰 버튼, 짧은 문장, 바로 칭찬</div>
        <div class="mini-step" style="text-align:left;padding:10px"><b>부모님 페이지</b>정답 예시, 채점 포인트, 대화 질문</div>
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
    const g = D.grades.find((x) => x.id === state.grade) || D.grades[1];
    const it = D.interests.find((x) => x.id === state.interest);
    return `<article class="page">
      <div class="kicker"><span class="dot"></span>맞춤 설정 · 30초</div>
      <h1 class="page-title">우리 아이에게 맞는<br>코스를 골라 주세요</h1>
      <p class="page-sub">학년과 관심 분야를 고르면, 읽기 난이도와 예시 문장이 그에 맞게 준비됩니다.</p>

      <p class="step-label">1. 학년</p>
      <div class="opt-grid cols-3" role="group" aria-label="학년 선택">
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
        <button class="btn ghost" data-goto="4">바로 1일차</button>
      </div>

      <div class="summary" data-summary>
        ${it
          ? `<b>${esc(g.label)} · ${esc(it.label)}</b> 코스를 준비했어요. 이번 샘플은 <b>초2 · 탐구형</b> 5일 내용으로 열립니다.`
          : `<b>${esc(g.label)}</b> 선택됨. 관심 분야를 고르면 코스가 완성돼요.`}
        <div style="margin-top:6px;color:var(--ink-3);font-size:11px">샘플 콘텐츠는 '초2 · 탐구형'으로 고정되어 있습니다. 다른 조합은 정식 버전에서 제공됩니다.</div>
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
      <p class="page-sub">하루에 한 주제, 7쪽. 1일차는 무료로 전체가 열려 있어요.</p>
      <ul class="toc">
        ${D.days.map((d) => {
          const st = dayStats(d.n);
          const locked = d.n > 1 && !state.unlocked;
          return `<li>
            <button class="toc-item ${locked ? "locked" : ""}" data-goto="${OPENER(d.n)}">
              <span class="toc-n" style="color:${d.accent}">${String(d.n).padStart(2, "0")}</span>
              <span class="toc-body">
                <span class="toc-t">${esc(d.topic)}</span>
                <span class="toc-s">${esc(d.tag)} · 7쪽 · 25분</span>
              </span>
              <span class="toc-stars">${"★".repeat(st.stars)}${"☆".repeat(5 - st.stars)}</span>
              <span class="toc-lock">${locked ? "🔒" : "›"}</span>
            </button>
          </li>`;
        }).join("")}
      </ul>
      <div class="routine">
        <div style="display:flex;align-items:baseline;justify-content:space-between">
          <b style="font-size:12.5px">하루 25분 루틴</b>
          <span style="font-size:11px;color:var(--ink-3)">별 <b style="color:var(--gold)">${total}</b> / 25</span>
        </div>
        ${D.routine.map((r) => `<div class="routine-row"><b>${esc(r.step)}</b><span class="m">${esc(r.min)}</span><span>${esc(r.desc)}</span></div>`).join("")}
        <div class="routine-total">합계 약 27분 · 아이가 혼자 끝낼 수 있는 분량으로 나눴어요.</div>
      </div>
      ${foot(idx, "목차")}
    </article>`;
  }

  /* ---------------- 1일차 표지 ---------------- */
  function renderOpener(idx, d) {
    const day = D.days[d - 1];
    const locked = d > 1 && !state.unlocked;
    return `<article class="page" style="--accent:${day.accent};--accent-soft:${day.accentSoft}">
      <div class="kicker"><span class="dot"></span>${d}일차 · ${esc(day.tag)}</div>
      <div class="day-open">
        <div class="day-hero">
          <div class="day-num">${String(d).padStart(2, "0")}</div>
          <div class="day-hero-text">
            <span class="tag">${locked ? "🔒 구독 코스" : "오늘의 주제"}</span>
            <h1>${esc(day.topic)}</h1>
          </div>
        </div>
        <p class="day-goal">${esc(day.goal)}</p>
        ${starRow(d)}
        <div class="note" style="margin-bottom:14px">
          <b>읽기 팁</b> ${esc(day.readTip)}
        </div>
        <div class="day-quote">
          <span class="q-label">오늘의 한 문장</span>
          <p>${esc(day.quote)}</p>
        </div>
        <div class="day-art" aria-hidden="true">${day.art || ""}</div>
        <div class="day-steps">
          ${[["읽기", "5분"], ["단어", "3분"], ["독해", "7분"], ["작문", "7분"], ["발표", "5분"]]
            .map(([a, b]) => `<div class="mini-step"><b>${a}</b><i>${b}</i></div>`).join("")}
        </div>
        <div style="display:flex;gap:8px;margin-top:16px">
          <button class="btn accent" style="background:${day.accent}" data-goto="${idx + 1}">${locked ? "미리보기로 열기" : "읽기 시작"} →</button>
          ${d < 5 ? `<button class="btn ghost" data-goto="${OPENER(d + 1)}">다음 날</button>` : ""}
        </div>
      </div>
      ${foot(idx, `${d}일차 표지`)}
    </article>`;
  }

  /* ---------------- 읽기 ---------------- */
  function renderRead(idx, d) {
    const day = D.days[d - 1];
    const marked = state.mark[d] || [];
    let sIdx = 0;
    const paras = day.passage.map((p, pi) => {
      const sentences = p.match(/[^.!?]+[.!?]?/g) || [p];
      return `<p>${sentences.map((s) => {
        const i = sIdx++;
        return `<span class="sent ${marked.includes(i) ? "marked" : ""}" data-sent="${d}-${i}" data-pi="${pi}" role="button" tabindex="0" aria-label="문장 형광펜">${esc(s)}</span>`;
      }).join("")}</p>`;
    }).join("");
    return `<article class="page" style="--accent:${day.accent};--accent-soft:${day.accentSoft}">
      <div class="kicker"><span class="dot"></span>${d}일차 · 읽기</div>
      <h1 class="page-title" style="font-size:clamp(20px,2.2vw,26px)">${esc(day.topic)}</h1>
      <p class="page-sub" style="margin-bottom:10px">중요한 문장을 <b>손가락으로 눌러</b> 형광펜을 칠해 보세요.</p>
      <div class="passage">${paras}</div>
      <div class="mark-bar">
        <span>형광펜 <b data-mark-count="${d}">${marked.length}</b>문장</span>
        <span style="color:var(--ink-3)">다시 누르면 지워져요</span>
      </div>
      ${foot(idx, `${d}일차 · 읽기`)}
    </article>`;
  }

  /* ---------------- 단어 ---------------- */
  function renderWords(idx, d) {
    const day = D.days[d - 1];
    return `<article class="page" style="--accent:${day.accent};--accent-soft:${day.accentSoft}">
      <div class="kicker"><span class="dot"></span>${d}일차 · 핵심 단어</div>
      <h1 class="page-title">뜻을 말로 먼저,<br>그다음 빈칸에</h1>
      <p class="page-sub">뜻을 소리 내어 설명한 뒤, 보기 문장의 빈칸에 낱말을 넣어 보세요.</p>
      ${day.words.map((w, i) => `
        <div class="word-card">
          <div class="word-head"><span class="w">${esc(w.word)}</span><span class="badge">오늘의 낱말 ${i + 1}</span></div>
          <p class="word-mean">${esc(w.mean)}</p>
          <div class="word-ex">${renderExample(w.example, d, i)}</div>
        </div>`).join("")}
      <div class="note" style="margin-top:auto">
        <b>기억 팁</b> 낱말을 내 생활에 붙여 말해 보세요. “오늘 아침 공기가 <b>흩어지는</b> 것 같았어”처럼요.
      </div>
      ${foot(idx, `${d}일차 · 핵심 단어`)}
    </article>`;
  }
  function renderExample(text, d, i) {
    // "(      )" 자리를 입력칸으로 바꾼다
    const parts = text.split(/\(\s*\)/);
    const val = esc(state.words[`${d}-w${i}`] || "");
    if (parts.length < 2) {
      return `${esc(text)} <input class="field" style="width:110px" data-field="words:${d}:${i}" value="${val}" aria-label="빈칸에 낱말 쓰기" />`;
    }
    return `${esc(parts[0])}<input class="field" style="width:104px;text-align:center" data-field="words:${d}:${i}" value="${val}" aria-label="빈칸에 낱말 쓰기" placeholder="낱말" />${esc(parts.slice(1).join(""))}`;
  }

  /* ---------------- 독해 ---------------- */
  function renderQuestions(idx, d) {
    const day = D.days[d - 1];
    const st = dayStats(d);
    return `<article class="page" style="--accent:${day.accent};--accent-soft:${day.accentSoft}">
      <div class="kicker"><span class="dot"></span>${d}일차 · 독해 3문제</div>
      <h1 class="page-title" style="margin-bottom:2px;font-size:clamp(20px,2vw,25px)">답을 찾은 문장에<br>먼저 밑줄을 그어요</h1>
      <p class="page-sub">근거를 찾은 뒤 쓰는 것이 독해의 핵심입니다. 다 쓴 뒤 <b>자가 점검</b>을 눌러 보세요.</p>
      ${day.questions.map((q, i) => `
        <div class="q-card">
          <div class="q-top"><span class="q-num">Q${i + 1}</span><span class="q-type">${esc(q.type)}</span></div>
          <p class="q-text">${esc(q.q)}</p>
          <textarea class="field" rows="2" data-field="q:${d}:${i}" placeholder="내 말로 써 보기" aria-label="Q${i + 1} 답 쓰기">${esc(state.q[`${d}-q${i}`] || "")}</textarea>
          <div class="q-tools">
            <button class="tool-btn" data-reveal="hint-${d}-${i}">힌트 보기</button>
            <button class="tool-btn" data-reveal="ans-${d}-${i}">자가 점검</button>
          </div>
          <div class="reveal" id="hint-${d}-${i}" hidden><b style="color:var(--accent)">힌트</b> ${esc(q.hint)}</div>
          <div class="reveal" id="ans-${d}-${i}" hidden><b>예시 답안</b> ${esc(day.answers[i].model)}<br><span style="color:var(--ink-3)">${esc(day.answers[i].point)}</span></div>
        </div>`).join("")}
      <div class="page-foot" style="border-top-style:solid;border-top-color:var(--line-soft)">
        <span>답한 문제 <b data-q-count="${d}">${st.qsOk}</b> / 3</span>
        <span class="pagenum">${String(idx + 1).padStart(2, "0")} <span style="opacity:.45">/ ${TOTAL_PAGES}</span></span>
      </div>
    </article>`;
  }

  /* ---------------- 작문 ---------------- */
  function renderWrite(idx, d) {
    const day = D.days[d - 1];
    const total = day.write.rows.reduce((a, _, i) => a + (state.write[`${d}-r${i}`] || "").length, 0);
    return `<article class="page" style="--accent:${day.accent};--accent-soft:${day.accentSoft}">
      <div class="kicker"><span class="dot"></span>${d}일차 · 세 문장 작문</div>
      <h1 class="page-title">내 이야기로<br>세 문장을 써요</h1>
      <p class="page-sub">맞춤법보다 '하고 싶은 말'이 먼저입니다. 다 쓰면 소리 내어 읽어 보세요.</p>
      <div class="note" style="margin-bottom:12px"><b>오늘의 글감</b> ${esc(day.write.prompt)}</div>
      ${day.write.rows.map((r, i) => `
        <div style="margin-bottom:9px">
          <div style="font-size:12px;font-weight:700;color:var(--ink-2);margin-bottom:3px">${i + 1}문장</div>
          <div style="display:flex;align-items:flex-end;gap:6px;flex-wrap:wrap">
            <span style="font-size:13.5px;color:var(--ink)">${esc(r.pre)}</span>
            ${r.blank ? `<input class="field" style="width:128px;text-align:center" data-field="write:${d}:${i}" value="${esc(state.write[`${d}-r${i}`] || "")}" aria-label="${i + 1}문장 빈칸" placeholder="낱말" />` : ""}
            <span style="font-size:13.5px;color:var(--ink)">${esc(r.post)}</span>
          </div>
          ${r.blank ? "" : `<textarea class="field" rows="2" style="margin-top:5px" data-field="write:${d}:${i}" aria-label="${i + 1}문장 쓰기" placeholder="이어서 써 보세요">${esc(state.write[`${d}-r${i}`] || "")}</textarea>`}
        </div>`).join("")}
      <div class="char-count">쓴 글자 <b data-char="${d}">${total}</b>자</div>
      <div class="note" style="margin-top:auto">
        <b>문장 도우미</b> “왜냐하면 ~”, “그때 나는 ~”, “그것을 알고 나서 ~”로 시작하면 문장이 이어져요.
      </div>
      ${foot(idx, `${d}일차 · 작문`)}
    </article>`;
  }

  /* ---------------- 1분 발표 ---------------- */
  function renderSpeech(idx, d) {
    const day = D.days[d - 1];
    const done = !!state.speechDone[d];
    const script = state.script[d] || "";
    return `<article class="page" style="--accent:${day.accent};--accent-soft:${day.accentSoft}">
      <div class="kicker"><span class="dot"></span>${d}일차 · 1분 발표</div>
      <h1 class="page-title" style="font-size:clamp(20px,2.2vw,26px)">60초, 소리 내어 발표해요</h1>
      <p class="page-sub" style="margin-bottom:8px">주제: <b>${esc(day.speech.topic)}</b> · 아래 낱말을 눌러 대본에 넣어 보세요.</p>

      <div class="timer-wrap">
        <div class="timer" data-timer style="--p:100">
          <div class="timer-inner">
            <div class="timer-time" data-timer-time>1:00</div>
            <div class="timer-lbl">${done ? "완료 ★" : "1 MINUTE"}</div>
          </div>
          <span class="stamp-mini ${done ? "on" : ""}" data-stamp aria-hidden="true">60초<b>완료</b></span>
        </div>
        <div class="timer-ctrl">
          <div class="row">
            <button class="btn small accent" style="background:${day.accent}" data-timer-action="start">시작</button>
            <button class="btn small ghost" data-timer-action="pause" disabled>멈춤</button>
            <button class="btn small ghost" data-timer-action="reset">초기화</button>
          </div>
          <div style="font-size:11px;color:var(--ink-3);line-height:1.5">1분은 약 200~250자. 다 외우지 말고 첫 문장과 마지막 문장만 확실히.</div>
        </div>
      </div>

      <div class="chips" id="chips-${d}">
        ${day.speech.chips.map((c) => `<button class="chip-word" data-chip="${d}" data-word="${esc(c)}">${esc(c)}</button>`).join("")}
      </div>
      <textarea class="field" rows="3" data-field="script:${d}" placeholder="첫 문장: 안녕하세요, 저는 ~에 대해 발표하겠습니다." aria-label="발표 대본">${esc(script)}</textarea>

      <ul class="check-list">
        ${D.speechCheck.map((c, i) => `
          <li><input type="checkbox" id="chk-${d}-${i}" data-check="${d}-${i}" ${state.checks[`${d}-${i}`] ? "checked" : ""}>
          <label for="chk-${d}-${i}">${esc(c)}</label></li>`).join("")}
      </ul>
      ${done ? `<div class="note" style="margin-top:10px;border-left-color:var(--gold)"><b>발표 완료!</b> 별 1개를 받았어요. 부모님께 한 가지 칭찬을 들려주세요.</div>` : ""}
      ${foot(idx, `${d}일차 · 1분 발표`)}
    </article>`;
  }

  /* ---------------- 부모님 가이드 ---------------- */
  function renderParent(idx, d) {
    const day = D.days[d - 1];
    const st = dayStats(d);
    const tips = D.speechTips.slice(d - 1, d);
    return `<article class="page parent">
      <div class="kicker"><span class="dot" style="background:#1E4B46"></span>부모님 가이드 · ${d}일차</div>
      <h1 class="page-title">채점 포인트와<br>대화 질문</h1>
      <p class="page-sub" style="margin-bottom:10px">정답을 맞히는 것보다, 아이가 근거를 말로 설명하는지가 중요합니다.</p>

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

      <div style="margin-top:10px;font-size:11.5px;line-height:1.7;color:var(--ink-2)">
        <b style="color:var(--ink)">오늘의 코칭</b> ${esc(day.coach)}
      </div>

      <div class="tips">
        ${tips.map((t) => `<div class="tip"><b>${esc(t.title)}</b> — ${esc(t.body)}</div>`).join("")}
      </div>
      <p class="fine" style="margin-top:6px">발표 코칭 팁 8가지는 '부모님 리포트'와 인쇄 가이드에 모두 담았습니다.</p>

      <div class="mini-report">
        <div><b>${st.marked}</b><span>형광펜</span></div>
        <div><b>${st.qsOk}/3</b><span>독해</span></div>
        <div><b>${st.winRows}/3</b><span>작문</span></div>
        <div><b>${st.speech ? "★" : "-"}</b><span>발표</span></div>
      </div>

      <div style="display:flex;gap:6px;margin-top:10px">
        <button class="btn small" data-print="1">이 날 인쇄</button>
        <button class="btn small ghost" data-goto="${d < 5 ? OPENER(d + 1) : 39}">${d < 5 ? "다음 날로" : "칭찬 카드로"}</button>
      </div>
      ${foot(idx, `${d}일차 · 부모님 가이드`)}
    </article>`;
  }

  /* ---------------- 칭찬 카드 ---------------- */
  function renderPraise(idx) {
    const total = totalStars();
    const last = 5;
    return `<article class="page">
      <div class="kicker"><span class="dot" style="--accent:#C8A24A"></span>5일 완주 · 칭찬 카드</div>
      <div class="praise">
        <div class="stamp">BOOKFLIP<b>★</b>5 DAYS</div>
        <h2>${total >= 20 ? "5일을 스스로 끝냈어요!" : "여기까지 온 것만으로 충분해요"}</h2>
        <p>${total >= 20
          ? "읽고, 묻고, 쓰고, 말하는 전 과정을 혼자 해냈습니다. 오늘은 아이가 가장 잘한 페이지를 함께 펴 보세요."
          : "남은 별은 내일 채워도 괜찮아요. 오늘 한 페이지를 아이가 직접 골라 소리 내어 읽어 보게 해 주세요."}</p>
        <div class="stars">${"★".repeat(total > 0 ? Math.min(5, Math.ceil(total / 5)) : 0)}${"☆".repeat(5 - Math.min(5, Math.ceil(total / 5)))}</div>
        <div style="font-size:11.5px;color:var(--ink-3);margin-top:4px">모은 별 ${total} / 25</div>
        <button class="btn small" style="margin-top:14px" data-goto="40">부모님 리포트 보기</button>
      </div>
      ${foot(idx, "칭찬 카드")}
    </article>`;
  }

  /* ---------------- 부모님 리포트 ---------------- */
  function renderReport(idx) {
    const total = totalStars();
    const pct = Math.round((total / 25) * 100);
    const rows = D.days.map((d) => {
      const st = dayStats(d.n);
      const chars = d.write.rows.reduce((a, _, i) => a + (state.write[`${d.n}-r${i}`] || "").length, 0);
      return `<tr>
        <td>${d.n}일차</td>
        <td>${esc(d.topic)}</td>
        <td>${st.marked}</td>
        <td>${st.qsOk}/3</td>
        <td>${chars}자</td>
        <td>${st.speech ? "★" : "-"}</td>
        <td class="num">${st.stars}/5</td>
      </tr>`;
    }).join("");
    const weakest = D.days.map((d) => ({ n: d.n, st: dayStats(d.n) })).sort((a, b) => a.st.stars - b.st.stars)[0];
    const nextMsg = total === 0
      ? "1일차 '읽기'부터 시작해 보세요. 형광펜 3문장이면 첫 별을 받습니다."
      : total < 15
        ? `${weakest.n}일차의 빈 항목을 먼저 채워 보세요. 독해는 '근거 문장 찾기'부터 함께 해 보시면 좋습니다.`
        : total < 25
          ? "거의 다 왔어요. 남은 발표 별은 60초 타이머 한 번이면 채워집니다."
          : "5일 코스를 완주했습니다. 같은 코스를 일주일 뒤에 다시 하면 유창성이 올라갑니다.";
    return `<article class="page parent">
      <div class="kicker"><span class="dot" style="background:#1E4B46"></span>부모님 리포트</div>
      <h1 class="page-title">이번 주 학습 기록</h1>
      <div class="big-stat"><b>${total}</b><span>/ 25 별 · 진행률 ${pct}%</span></div>
      <div class="progress-line"><i style="width:${Math.max(pct, 2)}%"></i></div>
      <table class="report">
        <thead><tr><th>일차</th><th>주제</th><th>형광펜</th><th>독해</th><th>작문</th><th>발표</th><th style="text-align:right">별</th></tr></thead>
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
      case "opener": return renderOpener(idx, p.day);
      case "read": return renderRead(idx, p.day);
      case "words": return renderWords(idx, p.day);
      case "questions": return renderQuestions(idx, p.day);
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
  function pageIndexOf(p) { return pages.indexOf(p); }

  /* ---------------- 넘김 ---------------- */
  let pos = 0;          // 모바일: 페이지 인덱스 / 데스크톱: 오른쪽 페이지 인덱스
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
    paintMeter();
    paintHeader();
    $("#book").classList.remove("flipping");
  }
  function emptyPage() {
    return `<div class="page-sheet inside-cover">
      <div class="ic-inner">
        <div class="ic-mark" aria-hidden="true">北</div>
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
    chip.innerHTML = `<span class="star">★</span> ${t} / 25`;
    chip.setAttribute("aria-label", `모은 별 ${t}개, 25개 중`);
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
      const tRight = pages[2 * target];
      front.innerHTML = `<div class="page-sheet">${renderPageHTML(curRight, 2 * s)}</div>`;
      back.innerHTML = `<div class="page-sheet">${renderPageHTML(tLeft, 2 * target - 1)}</div>`;
      sheetRight().innerHTML = renderPageHTML(tRight, 2 * target); // 아래에 미리 깔림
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
      // 뒤로 갈 때는 이전 장이 덮여 오는 느낌으로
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

  /* ---------------- 타이머 연결 ---------------- */
  function attachTimer() {
    timerStop();
    const el = $("[data-timer]");
    if (!el) { timer.root = null; return; }
    const page = el.closest(".page");
    timer.root = page;
    const dayPage = $(`[data-field^="script:"]`, page);
    timer.day = dayPage ? Number(dayPage.getAttribute("data-field").split(":")[1]) : null;
    timer.remain = 60; timer.running = false;
    timerPaint(); paintTimerButtons();
  }

  /* ---------------- 이벤트 ---------------- */
  function bind() {
    $("#prevBtn").addEventListener("click", goPrev);
    $("#nextBtn").addEventListener("click", goNext);
    $("#tocBtn").addEventListener("click", () => jumpTo(3));
    $("#printBtn").addEventListener("click", printBook);
    $("#unlockChip").addEventListener("click", () => openPaywall(null));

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
            <div style="margin-top:6px;color:var(--ink-3);font-size:11px">샘플 콘텐츠는 '초2 · 탐구형'으로 고정되어 있습니다. 다른 조합은 정식 버전에서 제공됩니다.</div>`;
        }
        const next = $('[data-goto="3"]');
        if (next) next.disabled = false;
        return;
      }

      const sent = e.target.closest("[data-sent]");
      if (sent) { toggleSentence(sent); return; }

      const revealBtn = e.target.closest("[data-reveal]");
      if (revealBtn) {
        const box = document.getElementById(revealBtn.getAttribute("data-reveal"));
        if (box) {
          box.hidden = !box.hidden;
          revealBtn.textContent = box.hidden ? (revealBtn.textContent.includes("힌트") ? "힌트 보기" : "자가 점검") : "접기";
        }
        return;
      }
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
          const count = $(`[data-char="${d}"]`); // 발표 페이지엔 없음
          ta.focus();
        }
        return;
      }
      const printBtn = e.target.closest("[data-print]");
      if (printBtn) { printBook(); return; }

      const reset = e.target.closest("[data-reset]");
      if (reset) {
        if (window.confirm("이 브라우저에 저장된 답과 별을 모두 지울까요? 되돌릴 수 없어요.")) {
          try { localStorage.removeItem(STORE_KEY); } catch (err) {}
          Object.assign(state, {
            mark: {}, words: {}, q: {}, write: {}, script: {}, checks: {}, speechDone: {},
            unlocked: false, interest: null
          });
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
      if (kind === "words") { state.words[f.replace(/^words:/, "")] = el.value; }
      else if (kind === "q") { state.q[`${d}-q${i}`] = el.value; }
      else if (kind === "write") { state.write[`${d}-r${i}`] = el.value; }
      else if (kind === "script") { state.script[d] = el.value; }
      save();
      updateCounts(d);
    });
    document.addEventListener("change", (e) => {
      const el = e.target;
      if (el.matches("[data-check]")) {
        state.checks[el.getAttribute("data-check")] = el.checked; save();
      }
    });
    document.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && e.target.matches("[data-sent]")) {
        e.preventDefault(); toggleSentence(e.target);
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
    const qc = $(`[data-q-count="${d}"]`);
    if (qc) qc.textContent = st.qsOk;
    const cc = $(`[data-char="${d}"]`);
    if (cc) {
      const day = D.days[d - 1];
      cc.textContent = day.write.rows.reduce((a, _, i) => a + (state.write[`${d}-r${i}`] || "").length, 0);
    }
    refreshStars();
  }
  function refreshStars() {
    D.days.forEach((day) => {
      const st = dayStats(day.n);
      st.flags.forEach((on, i) => {
        const el = document.querySelector(`[data-star="${day.n}-${i}"]`);
        if (!el) return;
        el.classList.toggle("on", on);
        const s = el.querySelector(".s");
        if (s) s.textContent = on ? "★" : "☆";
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
          <p><b>하루 25분 루틴</b></p>
          ${D.routine.map((r) => `<p>· ${esc(r.step)} (${esc(r.min)}) — ${esc(r.desc)}</p>`).join("")}
        </div>
        ${state.unlocked ? "" : `<p class="p-small">※ 잠금 해제 전에는 1일차만 인쇄됩니다.</p>`}
      </section>`;

    const sheets = days.map((day) => {
      const d = day.n;
      const st = dayStats(d);
      return `
      <section class="print-page">
        <div class="p-kicker">${d}일차 · ${esc(day.tag)}</div>
        <h1>${esc(day.topic)}</h1>
        <p class="p-small">${esc(day.goal)}</p>
        <div class="p-passage">
          ${day.passage.map((p) => `<p>${esc(p)}</p>`).join("")}
        </div>
        <p class="p-small">형광펜 문장 ${st.marked}개 · 별 ${st.stars}/5</p>
      </section>

      <section class="print-page">
        <h2>${d}일차 · 핵심 단어</h2>
        ${day.words.map((w) => `
          <div class="p-box">
            <p><b>${esc(w.word)}</b> — ${esc(w.mean)}</p>
            <p class="p-words">${esc(w.example).replace(/\(\s*\)/, '<span></span>')}</p>
          </div>`).join("")}
        <h2>${d}일차 · 독해 3문제</h2>
        ${day.questions.map((q, i) => `
          <div class="p-box">
            <p><b>Q${i + 1} (${esc(q.type)})</b> ${esc(q.q)}</p>
            <p class="p-small">힌트: ${esc(q.hint)}</p>
            ${[1, 2, 3].map(() => `<div class="p-line"></div>`).join("")}
          </div>`).join("")}
      </section>

      <section class="print-page">
        <h2>${d}일차 · 세 문장 작문</h2>
        <p>${esc(day.write.prompt)}</p>
        ${day.write.rows.map((r) => `
          <p style="margin-top:3mm">${esc(r.pre)} ${r.post ? esc(r.post) : ""}</p>
          <div class="p-line"></div><div class="p-line"></div>`).join("")}
        <h2>${d}일차 · 1분 발표</h2>
        <p><b>주제:</b> ${esc(day.speech.topic)}</p>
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
        <div class="p-box"><p><b>오늘의 코칭</b></p><p>${esc(day.coach)}</p></div>
      </section>`;
    }).join("");

    const report = state.unlocked ? `
      <section class="print-page">
        <div class="p-kicker">부모님 리포트</div>
        <h1>이번 주 학습 기록</h1>
        <p>별 ${totalStars()} / 25</p>
        <table>
          <tr><th>일차</th><th>주제</th><th>형광펜</th><th>독해</th><th>작문</th><th>발표</th><th>별</th></tr>
          ${D.days.map((d) => {
            const st = dayStats(d.n);
            const chars = d.write.rows.reduce((a, _, i) => a + (state.write[`${d.n}-r${i}`] || "").length, 0);
            return `<tr><td>${d.n}</td><td>${esc(d.topic)}</td><td>${st.marked}</td><td>${st.qsOk}/3</td><td>${chars}자</td><td>${st.speech ? "★" : "-"}</td><td>${st.stars}/5</td></tr>`;
          }).join("")}
        </table>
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
    bind();
    paintPanes();
    // 특정 페이지로 바로 열기 (?page=12) — 검수·공유용
    const q = new URLSearchParams(location.search).get("page");
    if (q) {
      const n = Number(q);
      if (Number.isFinite(n) && n >= 1 && n <= TOTAL_PAGES) jumpTo(n - 1);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
