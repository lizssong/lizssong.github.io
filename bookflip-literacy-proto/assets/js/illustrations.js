/* ============================================================
   북플립 주니어 — 삽화 라이브러리 (2026-12 개편 4)
   - 코드로 그린 도형 대신 손그림 스타일 일러스트 이미지를 사용합니다.
   - 마스코트 '플립'(여우)이 5일 내내 등장해 장면을 잇습니다.
   - 실명·학교명 등 개인정보 없음. 모든 그림은 창작.
   ============================================================ */
(function () {
  "use strict";

  const SCENES = {
    cover: { src: "assets/img/cover.webp", w: 1400, h: 788, alt: "책을 읽는 여우 플립과 별이 흐르는 표지 그림" },
    1: { src: "assets/img/day1.webp", w: 1200, h: 800, alt: "파란 하늘과 햇빛을 올려다보는 여우 플립" },
    2: { src: "assets/img/day2.webp", w: 1200, h: 800, alt: "네 조각으로 나눈 피자를 든 여우 플립" },
    3: { src: "assets/img/day3.webp", w: 1200, h: 800, alt: "로봇과 낱말 카드로 이야기하는 여우 플립" },
    4: { src: "assets/img/day4.webp", w: 1200, h: 800, alt: "눈 내리는 숲에서 겨울잠 자는 동물들을 보는 여우 플립" },
    5: { src: "assets/img/day5.webp", w: 1200, h: 800, alt: "편의점 진열대에서 우유를 집는 여우 플립" }
  };

  window.BF_ILL = {
    img: SCENES,
    /* 장면 삽화: <figure class="illo"> 안에 실제 일러스트 이미지를 넣습니다. */
    scene(n, cls) {
      const s = SCENES[n] || SCENES.cover;
      return `<figure class="illo ${cls || ""}" data-scene="${n}">
        <img class="illo-img" src="${s.src}" width="${s.w}" height="${s.h}" alt="${s.alt}"
             ${n === "cover" ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" draggable="false" />
      </figure>`;
    },
    /* 손그림 파란 동그라미 — viewBox 100x44, non-scaling stroke */
    penRing() {
      return `<svg class="pen-ring" viewBox="0 0 100 44" preserveAspectRatio="none" aria-hidden="true">
        <path class="p1" d="M84 9 C70 3 40 2 24 6 C10 10 4 18 8 27 C13 37 40 42 60 40 C80 38 94 32 95 22 C96 14 92 9 76 6"
              fill="none" stroke="#2E6FBE" stroke-width="2.6" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
        <path class="p2" d="M86 11 C74 6 44 4 27 8 C14 12 8 20 12 29 C18 38 44 43 62 41 C82 39 96 33 96 23"
              fill="none" stroke="#2E6FBE" stroke-width="1.2" stroke-linecap="round" opacity=".45" vector-effect="non-scaling-stroke"/>
      </svg>`;
    }
  };
})();
