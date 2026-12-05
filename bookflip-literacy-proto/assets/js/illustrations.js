/* ============================================================
   북플립 주니어 — 삽화·마스코트 SVG 라이브러리
   - 손그림 느낌의 플랫 일러스트(외부 이미지 없이 앱에 내장)
   - 마스코트 '플립'(여우)이 5일 내내 등장해 장면을 잇습니다.
   - 실명·학교명 등 개인정보 없음. 모든 그림은 창작.
   ============================================================ */
(function () {
  "use strict";

  const INK = "#4A3728";           // 그림 외곽선 대신 쓰는 따뜻한 먹색
  const CREAM = "#FFF6E6";

  /* 여우 '플립' — 0~100 좌표계 */
  function fox(o) {
    o = o || {};
    const eyes = o.eyes || "open";     // open | happy | sleep | wink
    const flip = o.flip ? -1 : 1;
    const tail = o.tail === false ? "" : `
      <path d="M20 66 C2 58 -2 40 8 30 C14 24 24 26 26 34 C20 40 18 50 26 58 Z" fill="#EE8A45" stroke="${INK}" stroke-opacity=".22" stroke-width="1.6"/>`;
    const faceEyes = {
      open: `<circle cx="38" cy="44" r="4.6" fill="${INK}"/><circle cx="62" cy="44" r="4.6" fill="${INK}"/>
             <circle cx="39.6" cy="42.4" r="1.5" fill="#fff"/><circle cx="63.6" cy="42.4" r="1.5" fill="#fff"/>`,
      happy: `<path d="M33 45 Q38 39 43 45" stroke="${INK}" stroke-width="2.6" fill="none" stroke-linecap="round"/>
              <path d="M57 45 Q62 39 67 45" stroke="${INK}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`,
      sleep: `<path d="M33 45 Q38 49 43 45" stroke="${INK}" stroke-width="2.4" fill="none" stroke-linecap="round"/>
              <path d="M57 45 Q62 49 67 45" stroke="${INK}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`,
      wink: `<path d="M33 45 Q38 39 43 45" stroke="${INK}" stroke-width="2.6" fill="none" stroke-linecap="round"/>
             <circle cx="62" cy="44" r="4.4" fill="${INK}"/><circle cx="63.4" cy="42.4" r="1.4" fill="#fff"/>`
    }[eyes];
    return `<g transform="translate(${o.x || 0} ${o.y || 0}) scale(${(o.s || 1) * flip} ${o.s || 1}) translate(${flip < 0 ? -100 : 0} 0)">
      ${tail}
      <path d="M30 92 C30 72 36 64 50 64 C64 64 70 72 70 92 Z" fill="#F09550" stroke="${INK}" stroke-opacity=".2" stroke-width="1.6"/>
      <ellipse cx="50" cy="80" rx="12" ry="12" fill="${CREAM}" opacity=".92"/>
      <path d="M22 26 L30 8 Q32 5 35 8 L44 22 Z" fill="#F09550" stroke="${INK}" stroke-opacity=".2" stroke-width="1.6"/>
      <path d="M78 26 L70 8 Q68 5 65 8 L56 22 Z" fill="#F09550" stroke="${INK}" stroke-opacity=".2" stroke-width="1.6"/>
      <path d="M28 21 L32 12 L37 21 Z" fill="#FFCBA8"/>
      <path d="M72 21 L68 12 L63 21 Z" fill="#FFCBA8"/>
      <circle cx="50" cy="42" r="27" fill="#F09550" stroke="${INK}" stroke-opacity=".18" stroke-width="1.6"/>
      <path d="M50 63 C38 63 30 55 28 46 C36 40 64 40 72 46 C70 55 62 63 50 63 Z" fill="${CREAM}"/>
      <circle cx="29" cy="50" r="5" fill="#F7B7A3" opacity=".7"/>
      <circle cx="71" cy="50" r="5" fill="#F7B7A3" opacity=".7"/>
      ${faceEyes}
      <path d="M50 50 C47 50 45 52 45 54 C45 57 48 59 50 61 C52 59 55 57 55 54 C55 52 53 50 50 50 Z" fill="${INK}"/>
      <path d="M50 61 v3" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M50 64 q-4 4 -7 1" stroke="${INK}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
      <path d="M50 64 q4 4 7 1" stroke="${INK}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
      <path d="M32 66 C36 74 64 74 68 66 C66 78 60 82 50 82 C40 82 34 78 32 66 Z" fill="#1E4B46"/>
      <path d="M64 76 l8 12" stroke="#1E4B46" stroke-width="7" stroke-linecap="round"/>
      <path d="M64 76 l8 12" stroke="#2C6A5F" stroke-width="3" stroke-linecap="round" opacity=".6"/>
    </g>`;
  }

  /* 종이 입자 패턴 */
  function grain(id) {
    return `<defs>
      <pattern id="grain-${id}" width="26" height="26" patternUnits="userSpaceOnUse">
        <circle cx="2" cy="3" r=".8" fill="#4A3728" opacity=".08"/>
        <circle cx="14" cy="10" r=".7" fill="#4A3728" opacity=".06"/>
        <circle cx="21" cy="20" r=".8" fill="#4A3728" opacity=".07"/>
        <circle cx="7" cy="17" r=".6" fill="#4A3728" opacity=".05"/>
      </pattern>
    </defs>`;
  }

  /* ---------- 1일차 · 하늘은 왜 파랄까 ---------- */
  function sky() {
    return `<defs>
        ${grain("sky")}
        <linearGradient id="skyG" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#4C90DA"/><stop offset=".52" stop-color="#93C4EC"/><stop offset="1" stop-color="#DCEEFB"/>
        </linearGradient>
        <linearGradient id="hillG" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#9FD59A"/><stop offset="1" stop-color="#7CBE84"/>
        </linearGradient>
      </defs>
      <rect width="360" height="220" fill="url(#skyG)"/>
      <g opacity=".9">
        <circle cx="292" cy="42" r="24" fill="#FFD469"/>
        <circle cx="292" cy="42" r="15" fill="#FFE49A"/>
        ${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => {
          const r1 = 32, r2 = 41, rad = (a * Math.PI) / 180;
          return `<line x1="${292 + Math.cos(rad) * r1}" y1="${42 + Math.sin(rad) * r1}" x2="${292 + Math.cos(rad) * r2}" y2="${42 + Math.sin(rad) * r2}" stroke="#FFD469" stroke-width="4.5" stroke-linecap="round" opacity=".85"/>`;
        }).join("")}
      </g>
      <g fill="#FFFFFF" opacity=".92">
        <ellipse cx="72" cy="52" rx="27" ry="15"/>
        <ellipse cx="96" cy="46" rx="18" ry="13"/>
        <ellipse cx="52" cy="45" rx="14" ry="10"/>
        <ellipse cx="196" cy="30" rx="16" ry="9" opacity=".75"/>
      </g>
      <g stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" opacity=".5" stroke-dasharray="4 7">
        <path d="M270 62 C240 78 222 96 206 118" fill="none"/>
        <path d="M262 70 C228 88 208 104 194 128" fill="none"/>
      </g>
      <g fill="#2E6FBE" opacity=".85">
        <circle cx="198" cy="120" r="3.4"/><circle cx="214" cy="136" r="3"/><circle cx="184" cy="140" r="2.6"/>
        <circle cx="232" cy="150" r="3.2"/><circle cx="164" cy="126" r="2.4"/><circle cx="246" cy="126" r="2.2"/>
        <circle cx="152" cy="150" r="2.6"/><circle cx="224" cy="108" r="2.2"/>
      </g>
      <g fill="none" stroke="#2E6FBE" stroke-width="1.4" stroke-linecap="round" opacity=".55">
        <path d="M198 120 l10 -8"/><path d="M214 136 l12 4"/><path d="M184 140 l-9 5"/>
        <path d="M232 150 l11 -3"/><path d="M164 126 l-9 -5"/>
      </g>
      <g stroke="#3A6F4B" stroke-width="2" fill="none" opacity=".65" stroke-linecap="round">
        <path d="M120 74 q6 -6 12 0"/><path d="M132 74 q6 -6 12 0"/>
        <path d="M64 96 q5 -5 10 0"/><path d="M74 96 q5 -5 10 0"/>
      </g>
      <path d="M0 178 C60 160 110 172 176 176 C244 180 300 166 360 178 L360 220 L0 220 Z" fill="url(#hillG)"/>
      <path d="M0 196 C80 184 150 194 232 194 C290 194 330 190 360 192 L360 220 L0 220 Z" fill="#6CB07A" opacity=".55"/>
      <g opacity=".85">
        <g fill="#FFF3D0">
          <circle cx="96" cy="168" r="3"/><circle cx="104" cy="172" r="2.4"/>
          <circle cx="78" cy="176" r="2.2"/><circle cx="124" cy="176" r="2.6"/>
        </g>
        <path d="M96 176 v-6" stroke="#3A6F4B" stroke-width="1.6"/>
        <path d="M78 178 v-5" stroke="#3A6F4B" stroke-width="1.4"/>
      </g>
      ${fox({ x: 238, y: 84, s: 0.66, eyes: "open" })}
      <g fill="#FFFFFF" opacity=".9">
        <path d="M150 88 q4 -8 8 0 q6 -2 4 4 q-6 3 -12 0 q-4 -2 0 -4" />
      </g>`;
  }

  /* ---------- 2일차 · 피자 조각과 분수 ---------- */
  function pizza() {
    const pepperoni = [
      [176, 152], [206, 138], [150, 132], [196, 168], [162, 174], [222, 160]
    ];
    return `<defs>
        ${grain("pizza")}
        <linearGradient id="pzG" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#FFF0D8"/><stop offset="1" stop-color="#FBDCBB"/>
        </linearGradient>
      </defs>
      <rect width="360" height="220" fill="url(#pzG)"/>
      <g opacity=".5" fill="#E9A76B">
        <circle cx="42" cy="38" r="3"/><circle cx="322" cy="60" r="2.4"/><circle cx="306" cy="30" r="3"/>
        <circle cx="66" cy="188" r="2.4"/><circle cx="96" cy="30" r="2"/>
      </g>
      <ellipse cx="178" cy="196" rx="126" ry="14" fill="#D9A878" opacity=".28"/>
      <g>
        <circle cx="176" cy="140" r="78" fill="#E8B368"/>
        <circle cx="176" cy="140" r="68" fill="#F2C578"/>
        <circle cx="176" cy="140" r="60" fill="#F6D98F"/>
        <g stroke="#C98B45" stroke-width="2.2" opacity=".55">
          <line x1="176" y1="80" x2="176" y2="200"/>
          <line x1="116" y1="140" x2="236" y2="140"/>
          <line x1="134" y1="98" x2="218" y2="182"/>
          <line x1="218" y1="98" x2="134" y2="182"/>
        </g>
        ${pepperoni.map(([x, y]) => `<g><circle cx="${x}" cy="${y}" r="9.5" fill="#D9503F"/><circle cx="${x}" cy="${y}" r="9.5" fill="none" stroke="#B03C2E" stroke-width="1.5"/><circle cx="${x - 3}" cy="${y - 3}" r="2.6" fill="#E87C6B" opacity=".8"/></g>`).join("")}
        <g fill="#79A557" opacity=".9">
          <ellipse cx="158" cy="112" rx="5" ry="3.4" transform="rotate(-20 158 112)"/>
          <ellipse cx="204" cy="120" rx="5" ry="3.4" transform="rotate(24 204 120)"/>
          <ellipse cx="188" cy="184" rx="5" ry="3.4" transform="rotate(10 188 184)"/>
        </g>
      </g>
      <g transform="translate(268 128) rotate(14)">
        <path d="M0 0 L54 -22 L62 34 Z" fill="#F2C578" stroke="#E0A85F" stroke-width="2"/>
        <path d="M4 3 L52 -19 L58 30 Z" fill="#F6D98F"/>
        <circle cx="30" cy="2" r="7" fill="#D9503F"/><circle cx="26" cy="20" r="6" fill="#D9503F"/>
        <path d="M54 -22 L62 34 L48 30 Z" fill="#E8B368"/>
      </g>
      <g transform="translate(292 74)">
        <circle cx="0" cy="0" r="21" fill="#FFFFFF" stroke="#EF7B45" stroke-width="2.4"/>
        <text x="0" y="2" text-anchor="middle" font-size="13" font-weight="800" fill="#EF7B45" font-family="Pretendard,'Apple SD Gothic Neo',sans-serif">1/4</text>
        <text x="0" y="14" text-anchor="middle" font-size="6.5" fill="#C08A6A" font-family="Pretendard,sans-serif">한 조각</text>
      </g>
      ${fox({ x: 42, y: 118, s: 0.8, eyes: "happy" })}
      <g stroke="${INK}" stroke-opacity=".2" stroke-width="2" fill="none" stroke-linecap="round">
        <path d="M96 138 q10 -6 20 0"/>
      </g>`;
  }

  /* ---------- 3일차 · AI는 어떻게 말을 배울까 ---------- */
  function robot() {
    return `<defs>
        ${grain("ai")}
        <linearGradient id="aiG" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#E7F5EF"/><stop offset="1" stop-color="#CFE7E1"/>
        </linearGradient>
        <linearGradient id="botG" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#FBFDFF"/><stop offset="1" stop-color="#DCE6F2"/>
        </linearGradient>
      </defs>
      <rect width="360" height="220" fill="url(#aiG)"/>
      <g opacity=".35" stroke="#2C6A5F" stroke-width="1.6" fill="none">
        <path d="M0 40 h40 v26 h30"/><path d="M360 172 h-46 v-24 h-28"/><path d="M18 190 v-30 h24"/>
        <circle cx="40" cy="40" r="3.2" fill="#2C6A5F"/><circle cx="314" cy="148" r="3.2" fill="#2C6A5F"/>
      </g>
      <ellipse cx="176" cy="200" rx="120" ry="12" fill="#2C6A5F" opacity=".14"/>
      <g>
        <rect x="140" y="72" width="94" height="80" rx="18" fill="url(#botG)" stroke="#9FB3C8" stroke-width="2"/>
        <rect x="152" y="86" width="70" height="42" rx="12" fill="#2F3E52"/>
        <g fill="#8FE3C6">
          <circle cx="172" cy="104" r="5"/><circle cx="202" cy="104" r="5"/>
          <circle cx="173.6" cy="102.4" r="1.7" fill="#fff"/><circle cx="203.6" cy="102.4" r="1.7" fill="#fff"/>
        </g>
        <path d="M180 114 q8 7 16 0" stroke="#8FE3C6" stroke-width="2.6" fill="none" stroke-linecap="round"/>
        <rect x="150" y="132" width="74" height="14" rx="7" fill="#C9D8E8"/>
        <g fill="#9FB3C8"><rect x="158" y="136" width="10" height="6" rx="3"/><rect x="172" y="136" width="10" height="6" rx="3"/><rect x="186" y="136" width="10" height="6" rx="3"/></g>
        <path d="M187 72 v-12" stroke="#9FB3C8" stroke-width="3" stroke-linecap="round"/>
        <circle cx="187" cy="54" r="7" fill="#FFD469" stroke="#E0AB3C" stroke-width="1.6"/>
        <path d="M140 100 h-14 q-6 0 -6 6 v14" stroke="#9FB3C8" stroke-width="5" fill="none" stroke-linecap="round"/>
        <circle cx="120" cy="126" r="6.5" fill="#DCE6F2" stroke="#9FB3C8" stroke-width="2"/>
        <path d="M234 100 h14 q6 0 6 6 v14" stroke="#9FB3C8" stroke-width="5" fill="none" stroke-linecap="round"/>
        <circle cx="254" cy="126" r="6.5" fill="#DCE6F2" stroke="#9FB3C8" stroke-width="2"/>
      </g>
      <g>
        <rect x="44" y="52" width="84" height="34" rx="14" fill="#FFFFFF" stroke="#C7DCD6" stroke-width="1.8"/>
        <path d="M70 86 l-4 10 l14 -10 Z" fill="#FFFFFF" stroke="#C7DCD6" stroke-width="1.8"/>
        <text x="86" y="74" text-anchor="middle" font-size="15" font-weight="800" fill="#2C6A5F" font-family="Pretendard,'Apple SD Gothic Neo',sans-serif">안녕?</text>
      </g>
      <g>
        <rect x="238" y="40" width="76" height="30" rx="13" fill="#1E4B46" opacity=".9"/>
        <text x="276" y="60" text-anchor="middle" font-size="13" font-weight="800" fill="#DFF3EA" font-family="Pretendard,'Apple SD Gothic Neo',sans-serif">왜 그럴까?</text>
      </g>
      <g fill="#FFFFFF" stroke="#C7DCD6" stroke-width="1.6">
        <rect x="128" y="26" width="34" height="24" rx="8"/><rect x="168" y="30" width="26" height="20" rx="7"/>
      </g>
      <g fill="#8CB8AE"><rect x="134" y="34" width="22" height="3" rx="1.5"/><rect x="134" y="40" width="14" height="3" rx="1.5"/><rect x="174" y="37" width="14" height="3" rx="1.5"/></g>
      ${fox({ x: 268, y: 132, s: 0.72, eyes: "open" })}`;
  }

  /* ---------- 4일차 · 동물들의 겨울잠 ---------- */
  function winter() {
    return `<defs>
        ${grain("winter")}
        <linearGradient id="wnG" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#BBD5EE"/><stop offset="1" stop-color="#E6F1FB"/>
        </linearGradient>
        <linearGradient id="soilG" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#A97C55"/><stop offset="1" stop-color="#7B5334"/>
        </linearGradient>
      </defs>
      <rect width="360" height="220" fill="url(#wnG)"/>
      <circle cx="60" cy="34" r="16" fill="#FFFFFF" opacity=".8"/>
      <g stroke="#FFFFFF" stroke-width="2" opacity=".85" stroke-linecap="round">
        <path d="M250 26 v8 M246 30 h8"/><path d="M300 58 v7 M296.5 61.5 h7"/><path d="M120 44 v6 M117 47 h6"/>
      </g>
      <rect y="96" width="360" height="124" fill="url(#soilG)"/>
      <path d="M0 96 C40 88 78 100 120 96 C170 92 210 102 262 96 C310 91 338 100 360 96 L360 118 C300 124 240 112 180 118 C120 124 60 114 0 120 Z" fill="#FFFFFF"/>
      <g>
        <path d="M52 96 l16 -38 l16 38 Z" fill="#2F6B5B"/>
        <path d="M68 58 l-11 26 h22 Z" fill="#3C7E6C"/>
        <path d="M56 78 l12 -20 l12 20 Z" fill="#FFFFFF" opacity=".85"/>
        <path d="M312 96 l14 -32 l14 32 Z" fill="#2F6B5B"/>
        <path d="M58 96 h20" stroke="#2A5A4C" stroke-width="3"/>
      </g>
      <g>
        <ellipse cx="152" cy="150" rx="62" ry="40" fill="#8C6444" opacity=".55"/>
        <ellipse cx="152" cy="150" rx="54" ry="33" fill="#B98F65"/>
        <g>
          <ellipse cx="132" cy="156" rx="30" ry="22" fill="#A57B55"/>
          <circle cx="112" cy="146" r="15" fill="#A57B55"/>
          <circle cx="100" cy="136" r="6" fill="#8E6644"/>
          <circle cx="104" cy="136" r="6" fill="#8E6644"/>
          <circle cx="113" cy="141" r="2.6" fill="#4A3728"/><circle cx="121" cy="141" r="2.6" fill="#4A3728"/>
          <ellipse cx="117" cy="149" rx="6" ry="4.5" fill="#D6B79A"/>
          <ellipse cx="117" cy="147" rx="2.6" ry="1.8" fill="#4A3728"/>
          <path d="M100 132 q4 -6 0 -10" stroke="#4A3728" stroke-width="1.4" fill="none" opacity=".4"/>
        </g>
        <g opacity=".9">${fox({ x: 150, y: 138, s: 0.5, eyes: "sleep" })}</g>
        <g fill="#FFFFFF" font-family="Pretendard,sans-serif" font-weight="800" opacity=".85">
          <text x="196" y="126" font-size="13">z</text><text x="208" y="114" font-size="10">z</text><text x="218" y="104" font-size="8">z</text>
        </g>
      </g>
      <g stroke="#6C4A31" stroke-width="2" opacity=".4" fill="none">
        <path d="M268 140 q10 -8 20 0"/><path d="M276 168 q12 -9 24 0"/><path d="M40 160 q10 -8 20 0"/>
      </g>
      <g>
        <ellipse cx="296" cy="176" rx="22" ry="9" fill="#5E4230" opacity=".5"/>
        <path d="M284 172 q12 -14 24 0" stroke="#8E6644" stroke-width="3" fill="none" stroke-linecap="round"/>
      </g>`;
  }

  /* ---------- 5일차 · 편의점 진열 ---------- */
  function store() {
    return `<defs>
        ${grain("store")}
        <linearGradient id="stG" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#FFF7E8"/><stop offset="1" stop-color="#FBE9CF"/>
        </linearGradient>
      </defs>
      <rect width="360" height="220" fill="url(#stG)"/>
      <rect x="0" y="196" width="360" height="24" fill="#EBD6B6"/>
      <g>
        <rect x="24" y="34" width="228" height="150" rx="8" fill="#FFFFFF" stroke="#E2CDAB" stroke-width="2"/>
        <g fill="#F5E7D0">
          <rect x="24" y="82" width="228" height="7"/><rect x="24" y="130" width="228" height="7"/>
        </g>
        <g>
          <rect x="38" y="52" width="18" height="28" rx="4" fill="#EF7B45"/><rect x="60" y="48" width="16" height="32" rx="4" fill="#4E9B87"/>
          <rect x="80" y="54" width="20" height="26" rx="4" fill="#E8C24B"/><rect x="104" y="46" width="16" height="34" rx="4" fill="#6E9AD6"/>
          <rect x="124" y="52" width="20" height="28" rx="4" fill="#D96A8A"/><rect x="148" y="48" width="16" height="32" rx="4" fill="#EF7B45"/>
          <rect x="168" y="54" width="20" height="26" rx="4" fill="#8BC07A"/><rect x="192" y="50" width="16" height="30" rx="4" fill="#C89A6B"/>
          <rect x="212" y="54" width="20" height="26" rx="4" fill="#6E9AD6"/>
        </g>
        <g>
          <rect x="38" y="96" width="24" height="26" rx="5" fill="#F2C578"/><rect x="66" y="98" width="20" height="24" rx="5" fill="#8BC07A"/>
          <rect x="90" y="94" width="20" height="28" rx="5" fill="#D96A8A"/><rect x="114" y="98" width="24" height="24" rx="5" fill="#6E9AD6"/>
          <rect x="142" y="96" width="20" height="26" rx="5" fill="#EF7B45"/>
        </g>
        <g>
          <rect x="38" y="146" width="14" height="30" rx="3" fill="#6E9AD6"/><rect x="56" y="146" width="14" height="30" rx="3" fill="#4E9B87"/>
          <rect x="74" y="146" width="14" height="30" rx="3" fill="#E8C24B"/><rect x="92" y="146" width="14" height="30" rx="3" fill="#D96A8A"/>
        </g>
        <g font-family="Pretendard,sans-serif" font-size="7" font-weight="700" fill="#9C7B55">
          <rect x="38" y="76" width="20" height="5" rx="1.5" fill="#FFF3DF"/><rect x="80" y="76" width="24" height="5" rx="1.5" fill="#FFF3DF"/>
          <rect x="124" y="76" width="24" height="5" rx="1.5" fill="#FFF3DF"/><rect x="168" y="76" width="24" height="5" rx="1.5" fill="#FFF3DF"/>
          <rect x="38" y="124" width="24" height="5" rx="1.5" fill="#FFF3DF"/><rect x="90" y="124" width="24" height="5" rx="1.5" fill="#FFF3DF"/>
        </g>
      </g>
      <g>
        <rect x="254" y="44" width="82" height="140" rx="8" fill="#E4F1F7" stroke="#BFD8E4" stroke-width="2"/>
        <rect x="262" y="118" width="66" height="6" rx="3" fill="#D3E7F0"/>
        <g>
          ${[0, 1, 2].map((i) => `<rect x="${266 + i * 22}" y="${72}" width="16" height="38" rx="5" fill="${["#EF7B45", "#6E9AD6", "#4E9B87"][i]}"/><rect x="${266 + i * 22}" y="${68}" width="16" height="8" rx="3" fill="#FFF3DF"/>`).join("")}
        </g>
        <g>
          ${[0, 1, 2].map((i) => `<rect x="${266 + i * 22}" y="${128}" width="16" height="34" rx="5" fill="${["#D96A8A", "#E8C24B", "#6E9AD6"][i]}"/><rect x="${266 + i * 22}" y="${124}" width="16" height="8" rx="3" fill="#FFF3DF"/>`).join("")}
        </g>
      </g>
      <g transform="translate(300 20) rotate(-8)">
        <rect x="0" y="0" width="52" height="22" rx="6" fill="#FFF3DF" stroke="#E2CDAB" stroke-width="1.6"/>
        <text x="26" y="15" text-anchor="middle" font-size="10" font-weight="800" fill="#B98F2E" font-family="Pretendard,sans-serif">여기는 1,200원</text>
      </g>
      ${fox({ x: 104, y: 132, s: 0.66, eyes: "happy" })}
      <g transform="translate(150 176)">
        <rect x="0" y="0" width="38" height="22" rx="6" fill="#EF7B45" opacity=".9"/>
        <path d="M6 0 v-8 h12 v8" stroke="#C25A2E" stroke-width="2.4" fill="none"/>
      </g>`;
  }

  /* ---------- 표지 ---------- */
  function cover() {
    return `<defs>
        ${grain("cover")}
        <linearGradient id="cvG" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#FFF9EC"/><stop offset="1" stop-color="#F6E7CB"/>
        </linearGradient>
      </defs>
      <rect width="360" height="220" fill="url(#cvG)"/>
      <g opacity=".5" fill="#C8A24A">
        <circle cx="46" cy="42" r="2.6"/><circle cx="318" cy="52" r="2"/><circle cx="300" cy="186" r="2.4"/>
        <circle cx="58" cy="176" r="1.8"/>
      </g>
      <path d="M0 168 C60 156 120 170 180 168 C250 166 300 154 360 166 L360 220 L0 220 Z" fill="#EADFC8" opacity=".8"/>
      <g transform="translate(38 58)">
        <path d="M0 26 Q52 -2 104 26 L104 112 Q52 86 0 112 Z" fill="#FFFFFF" stroke="#E0D3B8" stroke-width="2"/>
        <path d="M116 26 Q168 -2 220 26 L220 112 Q168 86 116 112 Z" fill="#FFFCF4" stroke="#E0D3B8" stroke-width="2"/>
        <path d="M104 26 L116 26 L116 112 L104 112 Z" fill="#E7DAC0"/>
        <g stroke="#D9CDB4" stroke-width="2.6" stroke-linecap="round" opacity=".85">
          <path d="M14 48 h74"/><path d="M14 62 h74"/><path d="M14 76 h58"/><path d="M14 90 h68"/>
          <path d="M130 48 h74"/><path d="M130 62 h74"/><path d="M130 76 h58"/><path d="M130 90 h68"/>
        </g>
        <g fill="#E8C24B">
          <path d="M46 96 l3 7 l8 1 l-6 5 l2 8 l-7 -4 l-7 4 l2 -8 l-6 -5 l8 -1 Z"/>
          <path d="M168 92 l2.6 6 l7 .9 l-5 4.4 l1.7 7 l-6.3 -3.6 l-6.3 3.6 l1.7 -7 l-5 -4.4 l7 -.9 Z" opacity=".85"/>
          <path d="M196 100 l2 4.6 l5.4 .7 l-3.8 3.3 l1.3 5.4 l-4.9 -2.8 l-4.9 2.8 l1.3 -5.4 l-3.8 -3.3 l5.4 -.7 Z" opacity=".6"/>
        </g>
        <g>
          <path d="M64 30 v-14" stroke="#8C6A3C" stroke-width="3" stroke-linecap="round"/>
          <path d="M64 16 l12 6 l-12 6 Z" fill="#EF7B45"/>
        </g>
      </g>
      ${fox({ x: 128, y: 108, s: 0.86, eyes: "wink" })}
      <g transform="translate(272 150) rotate(18)">
        <rect x="0" y="0" width="8" height="46" rx="2" fill="#4E9B87"/>
        <path d="M0 0 l4 -9 l4 9 Z" fill="#F2D48D"/>
      </g>`;
  }

  const SCENES = { 1: sky, 2: pizza, 3: robot, 4: winter, 5: store, cover: cover };

  window.BF_ILL = {
    scene(n, cls) {
      const fn = SCENES[n] || SCENES.cover;
      const label = { 1: "하늘이 파란 까닭을 그린 삽화", 2: "피자를 나누는 분수 삽화", 3: "로봇과 대화하는 삽화", 4: "겨울잠 자는 동물들 삽화", 5: "편의점 진열 삽화", cover: "책과 북플립 캐릭터" }[n] || "삽화";
      return `<div class="illo ${cls || ""}" data-scene="${n}">
        <svg class="illo-svg" viewBox="0 0 360 220" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${label}">${fn()}</svg>
      </div>`;
    },
    foxSVG(o) { return `<svg class="mascot-svg" viewBox="0 0 100 100" aria-hidden="true">${fox(o)}</svg>`; },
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
