// Authentic Moroccan Carta (Baraja Española) 40-card renderer
// Features:
//  - Traditional "la pinta" border breaks (Flous=0, Choubada=1, Syouf=2, Zrawet=3)
//  - Real pip arrangements for ranks 1..7
//  - Illustrated court figures for 10 (Sota), 11 (Caballo), 12 (Rey)
//  - Physical stone rock (Bount) & wooden stick (7bel) SVGs

export const ICONS = {
  bount: `<svg class="icon-sm" viewBox="0 0 24 24" aria-label="ROCK (BOUNT)" shape-rendering="geometricPrecision"><polygon points="16.6,2.8 22.3,12.2 22.1,17.9 18,21.7 5.4,21.8 2.1,19.3 0.9,13 6.3,6" fill="#6b6863"/><polygon points="16.6,2.8 22.3,12.2 16.7,12.4 14.3,9.3" fill="#b5b1aa"/><polygon points="6.3,6 16.6,2.8 14.3,9.3 7.5,13.2" fill="#928e87"/><polygon points="16.7,12.4 22.3,12.2 22.1,17.9 13.7,19.1" fill="#827e78"/><polygon points="7.5,13.2 14.3,9.3 16.7,12.4 13.7,19.1 6.6,18.2" fill="#6c6964"/><polygon points="0.9,13 6.3,6 7.5,13.2 6.6,18.2" fill="#595651"/><polygon points="0.9,13 6.6,18.2 5.4,21.8 2.1,19.3" fill="#413e3a"/><polygon points="13.7,19.1 22.1,17.9 18,21.7" fill="#504d48"/><polygon points="6.6,18.2 13.7,19.1 18,21.7 5.4,21.8" fill="#32302c"/></svg>`,
  hbel: `<svg class="icon-sm" viewBox="0 0 24 24" aria-label="STICK (7BEL)"><path d="M1.4,20.2 C4.5,17.5 7.9,14.7 11.6,13.1 C15.1,11.6 18.4,9.6 21.6,5.5 C22.2,4.7 23.1,5.1 23.2,6.0 C23.3,6.6 22.8,7.4 22.1,8.1 C18.9,11.4 15.3,13.5 11.5,15.1 C8.2,16.5 5.3,19.1 2.7,21.8 C2.1,22.4 1.2,21.8 1.0,21.1 C0.9,20.7 1.1,20.4 1.4,20.2 Z" fill="#8f4f20"/><path d="M1.7,21.2 C4.9,18.5 8.3,16.0 11.7,14.6 C15.4,13.0 18.9,11.0 22.2,7.4 C22.7,6.9 23.1,6.4 23.2,5.9 C23.3,6.6 22.8,7.4 22.1,8.1 C18.9,11.4 15.3,13.5 11.5,15.1 C8.2,16.5 5.3,19.1 2.7,21.8 C2.2,22.3 1.8,21.8 1.7,21.2 Z" fill="#633210"/><path d="M16.0,10.8 C17.0,9.2 17.6,7.3 17.7,5.3 C17.8,3.8 18.1,2.4 18.8,1.1 C19.0,0.8 19.4,0.9 19.2,1.3 C18.7,2.7 18.5,4.1 18.6,5.6 C18.7,7.3 18.2,9.2 17.3,10.6 C16.9,11.0 16.1,11.0 16.0,10.8 Z" fill="#8f4f20"/></svg>`,
  sghir: `<svg class="icon-xs" viewBox="0 0 24 24" aria-label="DEFA3 SGHIR"><polygon points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5" fill="#1e4b8f" stroke="#133262" stroke-width="1.5"/></svg>`,
  kbir: `<svg class="icon-xs" viewBox="0 0 24 24" aria-label="DEFA3 KBIR"><polygon points="12,2 21,7 21,17 12,22 3,17 3,7" fill="#b84422" stroke="#752811" stroke-width="1.6"/><circle cx="12" cy="12" r="3.5" fill="#fff2e6"/></svg>`,
};

// Traditional Moroccan Carta suit art
export const SUIT_META = {
  flous: {
    name: "FLOUS",
    color: "#9e6308",
    frameColor: "#c58716",
    breaks: 0, // Oros: continuous frame
    pip: `<svg viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="13.5" fill="#eab538" stroke="#7c4c06" stroke-width="1.8"/>
      <circle cx="16" cy="16" r="10.2" fill="#f9dd81" stroke="#b07410" stroke-width="1.1"/>
      <polygon points="16,6.5 18.4,12.8 25,13 19.8,17.1 21.6,23.5 16,19.8 10.4,23.5 12.2,17.1 7,13 13.6,12.8" fill="#c78312"/>
      <circle cx="16" cy="16" r="3" fill="#fff4c7" stroke="#8a5607" stroke-width="0.9"/>
    </svg>`,
  },
  choubada: {
    name: "CHOUBADA",
    color: "#a82020",
    frameColor: "#b82828",
    breaks: 1, // Copas: 1 break in top/bottom frame
    pip: `<svg viewBox="0 0 32 32" aria-hidden="true">
      <path d="M7.5,5.5 H24.5 L22.5,14.8 C21.8,18.6 19,20.8 16,20.8 C13,20.8 10.2,18.6 9.5,14.8 Z" fill="#c92e2e" stroke="#6d1313" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M9.2,9 H22.8" stroke="#f4cd68" stroke-width="1.8"/>
      <circle cx="16" cy="14" r="2.2" fill="#f4cd68"/>
      <rect x="14" y="20.5" width="4" height="4.8" fill="#dba02a" stroke="#6d1313" stroke-width="1.1"/>
      <path d="M9.5,27.5 H22.5 L20.8,24.8 H11.2 Z" fill="#dba02a" stroke="#6d1313" stroke-width="1.3" stroke-linejoin="round"/>
    </svg>`,
  },
  syouf: {
    name: "SYOUF",
    color: "#1b4b8a",
    frameColor: "#1d5296",
    breaks: 2, // Espadas: 2 breaks in top/bottom frame
    pip: `<svg viewBox="0 0 32 32" aria-hidden="true">
      <path d="M16,3 L19.2,8.5 L18.2,21 L13.8,21 L12.8,8.5 Z" fill="#4b83c7" stroke="#13335e" stroke-width="1.5" stroke-linejoin="round"/>
      <line x1="16" y1="5.5" x2="16" y2="20" stroke="#d8ebff" stroke-width="1.1"/>
      <path d="M9.5,21 H22.5" stroke="#d49622" stroke-width="3" stroke-linecap="round"/>
      <path d="M9.5,21 H22.5" stroke="#6b4708" stroke-width="0.9" stroke-linecap="round"/>
      <rect x="14.4" y="21.5" width="3.2" height="5.5" rx="1" fill="#8f2920" stroke="#4a130e" stroke-width="1"/>
      <circle cx="16" cy="28" r="1.9" fill="#d49622" stroke="#6b4708" stroke-width="1"/>
    </svg>`,
  },
  zrawet: {
    name: "ZRAWET",
    color: "#1c5e38",
    frameColor: "#1e6b3f",
    breaks: 3, // Bastos: 3 breaks in top/bottom frame
    pip: `<svg viewBox="0 0 32 32" aria-hidden="true">
      <path d="M16,3.5 C19.8,3.5 22,6.5 21,11 L18.4,25.5 C18.1,27.2 17.2,28.2 16,28.2 C14.8,28.2 13.9,27.2 13.6,25.5 L11,11 C10,6.5 12.2,3.5 16,3.5 Z" fill="#2d7d4e" stroke="#123d24" stroke-width="1.6"/>
      <path d="M12,12 L20,10 M12.5,17.5 L19.5,15.8 M13.2,23 L18.8,21.8" stroke="#e3b13c" stroke-width="1.9" stroke-linecap="round"/>
      <circle cx="13.2" cy="8.2" r="1.3" fill="#a8d676"/>
      <circle cx="18.6" cy="13.4" r="1.2" fill="#a8d676"/>
      <circle cx="14.2" cy="19.6" r="1.2" fill="#a8d676"/>
    </svg>`,
  },
};

// Coordinates [x%, y%] for real pip arrangements (ranks 2..7)
const PIP_LAYOUTS = {
  2: [[50, 26], [50, 74]],
  3: [[50, 22], [50, 50], [50, 78]],
  4: [[32, 26], [68, 26], [32, 74], [68, 74]],
  5: [[30, 24], [70, 24], [50, 50], [30, 76], [70, 76]],
  6: [[31, 22], [69, 22], [31, 50], [69, 50], [31, 78], [69, 78]],
  7: [[31, 20], [69, 20], [50, 36], [31, 52], [69, 52], [31, 80], [69, 80]],
};

// Illustrated Moroccan Carta court figures for 10 (Sota), 11 (Caballo), 12 (Rey)
function renderCourtIllustration(rank, suitColor) {
  if (rank === 10) {
    // Sota (Page holding suit)
    return `<svg viewBox="0 0 60 80" class="carta-court-svg" aria-hidden="true">
      <circle cx="30" cy="19" r="8.5" fill="#f4cba1" stroke="#3b2616" stroke-width="1.6"/>
      <path d="M21,15 C22,8 38,8 39,15 Z" fill="${suitColor}" stroke="#3b2616" stroke-width="1.4"/>
      <path d="M18,52 L22,30 H38 L42,52 Z" fill="${suitColor}" stroke="#3b2616" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M25,30 L30,42 L35,30" fill="#f3c95b" stroke="#3b2616" stroke-width="1.2"/>
      <rect x="23" y="52" width="5.5" height="19" rx="2" fill="#2c3e6b" stroke="#3b2616" stroke-width="1.3"/>
      <rect x="31.5" y="52" width="5.5" height="19" rx="2" fill="#2c3e6b" stroke="#3b2616" stroke-width="1.3"/>
    </svg>`;
  }
  if (rank === 11) {
    // Caballo (Rider on horse)
    return `<svg viewBox="0 0 60 80" class="carta-court-svg" aria-hidden="true">
      <circle cx="33" cy="16" r="7" fill="#f4cba1" stroke="#3b2616" stroke-width="1.5"/>
      <path d="M26,13 C28,7 39,7 40,13 Z" fill="${suitColor}" stroke="#3b2616" stroke-width="1.3"/>
      <path d="M25,40 L28,24 H38 L40,40 Z" fill="${suitColor}" stroke="#3b2616" stroke-width="1.5"/>
      <path d="M14,50 C14,41 24,38 35,39 C44,40 48,45 48,53 L43,53 L41,69 H36 L37,54 H23 L21,69 H16 L18,53 Z" fill="#c98e55" stroke="#3b2616" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M15,43 C11,36 16,30 22,33 L20,41 Z" fill="#c98e55" stroke="#3b2616" stroke-width="1.5"/>
    </svg>`;
  }
  // 12: Rey (Crowned King)
  return `<svg viewBox="0 0 60 80" class="carta-court-svg" aria-hidden="true">
    <polygon points="19,17 22,8 27,14 30,6 33,14 38,8 41,17" fill="#eab538" stroke="#6e4406" stroke-width="1.4" stroke-linejoin="round"/>
    <circle cx="30" cy="24" r="8" fill="#f4cba1" stroke="#3b2616" stroke-width="1.5"/>
    <path d="M24,28 C27,32 33,32 36,28" fill="none" stroke="#3b2616" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M14,70 L20,34 H40 L46,70 Z" fill="${suitColor}" stroke="#3b2616" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M26,34 L30,70 L34,34" fill="#f3c95b" opacity="0.9"/>
    <line x1="18" y1="50" x2="42" y2="50" stroke="#eab538" stroke-width="2.6"/>
  </svg>`;
}

// Render the traditional Spanish/Moroccan "la pinta" border with 0, 1, 2, or 3 breaks
function renderPintaFrame(breaks, color) {
  const dashMap = {
    0: "", // Flous: solid
    1: "36,12,36", // Choubada: 1 break
    2: "22,9,22,9,22", // Syouf: 2 breaks
    3: "15,7,15,7,15,7,15", // Zrawet: 3 breaks
  };
  const dash = dashMap[breaks] || "";
  return `
    <svg class="carta-pinta-frame" viewBox="0 0 84 120" preserveAspectRatio="none" aria-hidden="true">
      <line x1="6" y1="6" x2="78" y2="6" stroke="${color}" stroke-width="1.6" ${dash ? `stroke-dasharray="${dash}"` : ""}/>
      <line x1="6" y1="114" x2="78" y2="114" stroke="${color}" stroke-width="1.6" ${dash ? `stroke-dasharray="${dash}"` : ""}/>
      <line x1="6" y1="6" x2="6" y2="114" stroke="${color}" stroke-width="1.4"/>
      <line x1="78" y1="6" x2="78" y2="114" stroke="${color}" stroke-width="1.4"/>
    </svg>
  `;
}

export function renderCardHTML(card, { playable = false, highlighted = false, compact = false, selected = false } = {}) {
  const suit = SUIT_META[card.suit] || SUIT_META.flous;
  const isCourt = card.rank >= 10;
  const isAce = card.rank === 1;
  const cls = [
    "mcard",
    `suit-${card.suit}`,
    playable ? "is-playable" : "",
    highlighted ? "is-capture-target" : "",
    compact ? "is-compact" : "",
    selected ? "is-selected" : "",
    isCourt ? "is-court" : "",
    isAce ? "is-ace" : "",
  ]
    .filter(Boolean)
    .join(" ");

  let bodyHTML = "";
  if (isAce) {
    bodyHTML = `<div class="carta-ace-center">${suit.pip}</div>`;
  } else if (isCourt) {
    bodyHTML = `
      <div class="carta-court-center">
        ${renderCourtIllustration(card.rank, suit.color)}
        <span class="carta-court-suit">${suit.pip}</span>
      </div>
    `;
  } else {
    const coords = PIP_LAYOUTS[card.rank] || [[50, 50]];
    bodyHTML = `
      <div class="carta-pips">
        ${coords
          .map(
            ([x, y]) =>
              `<span class="carta-pip" style="left:${x}%;top:${y}%;">${suit.pip}</span>`
          )
          .join("")}
      </div>
    `;
  }

  return `
    <div class="${cls}" data-card-id="${card.id}" data-rank="${card.rank}" style="--suit-color:${suit.color};">
      ${renderPintaFrame(suit.breaks, suit.frameColor)}
      <div class="mcard-corner mcard-tl">
        <span class="mcard-rank">${card.rank}</span>
      </div>
      <div class="carta-body">${bodyHTML}</div>
      <div class="mcard-corner mcard-br">
        <span class="mcard-rank">${card.rank}</span>
      </div>
    </div>
  `;
}

export function renderCardBackHTML({ compact = false } = {}) {
  return `
    <div class="mcard mcard-back ${compact ? "is-compact" : ""}" aria-hidden="true">
      <div class="mcard-back-inner">
        <svg viewBox="0 0 40 60" class="mcard-back-pattern">
          <rect x="2.5" y="2.5" width="35" height="55" rx="2.5" fill="none" stroke="#f3e6d0" stroke-width="1.2" opacity="0.8"/>
          <rect x="5.5" y="5.5" width="29" height="49" rx="1.5" fill="none" stroke="#d99c62" stroke-width="0.9" opacity="0.7"/>
          <polygon points="20,12 29,30 20,48 11,30" fill="none" stroke="#f3e6d0" stroke-width="1.1" opacity="0.85"/>
          <polygon points="20,19 25,30 20,41 15,30" fill="#b84422" opacity="0.85"/>
          <circle cx="20" cy="30" r="2.8" fill="#f3e6d0"/>
        </svg>
      </div>
    </div>
  `;
}
