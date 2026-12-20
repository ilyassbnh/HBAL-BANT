// Moroccan / Spanish 40-card deck SVG renderer + Hbal o Bant scoring icons

export const ICONS = {
  bount: `<svg class="icon-sm" viewBox="0 0 24 24" aria-label="BOUNT" shape-rendering="geometricPrecision"><polygon points="16.6,2.8 22.3,12.2 22.1,17.9 18,21.7 5.4,21.8 2.1,19.3 0.9,13 6.3,6" fill="#5a5a5a"/><polygon points="16.6,2.8 22.3,12.2 16.7,12.4 14.3,9.3" fill="#9e9e9e"/><polygon points="6.3,6 16.6,2.8 14.3,9.3 7.5,13.2" fill="#7f7f7f"/><polygon points="16.7,12.4 22.3,12.2 22.1,17.9 13.7,19.1" fill="#757575"/><polygon points="7.5,13.2 14.3,9.3 16.7,12.4 13.7,19.1 6.6,18.2" fill="#616161"/><polygon points="0.9,13 6.3,6 7.5,13.2 6.6,18.2" fill="#525252"/><polygon points="0.9,13 6.6,18.2 5.4,21.8 2.1,19.3" fill="#3a3a3a"/><polygon points="13.7,19.1 22.1,17.9 18,21.7" fill="#494949"/><polygon points="6.6,18.2 13.7,19.1 18,21.7 5.4,21.8" fill="#2c2c2c"/></svg>`,
  hbel: `<svg class="icon-sm" viewBox="0 0 24 24" aria-label="7BEL"><path d="M1.1,20.4 C4.2,17.6 7.6,14.8 11.4,13.2 C14.9,11.7 18.2,9.7 21.5,5.6 C22.1,4.8 23.0,5.2 23.1,6.1 C23.2,6.7 22.7,7.5 22.0,8.2 C18.8,11.5 15.2,13.6 11.4,15.2 C8.1,16.6 5.2,19.2 2.6,21.9 C2.0,22.5 1.1,21.9 0.9,21.2 C0.8,20.8 0.9,20.6 1.1,20.4 Z" fill="#8b471b"/><path d="M1.4,21.4 C4.6,18.7 8.1,16.2 11.5,14.8 C15.2,13.2 18.7,11.2 22.1,7.6 C22.6,7.1 23.0,6.6 23.1,6.1 C23.2,6.8 22.7,7.6 22.0,8.3 C18.8,11.6 15.2,13.7 11.4,15.3 C8.1,16.7 5.2,19.3 2.6,21.9 C2.1,22.4 1.5,22.0 1.4,21.4 Z" fill="#63300f"/><path d="M15.9,10.9 C16.9,9.3 17.5,7.4 17.6,5.4 C17.7,3.9 18.0,2.5 18.7,1.2 C18.9,0.9 19.3,1.0 19.1,1.4 C18.6,2.8 18.4,4.2 18.5,5.7 C18.6,7.4 18.1,9.3 17.2,10.7 C16.8,11.1 16.0,11.1 15.9,10.9 Z" fill="#8b471b"/><path d="M16.2,11.0 C16.9,11.0 17.6,10.3 18.2,9.5" fill="none" stroke="#5c2b0c" stroke-width="0.6" stroke-linecap="round"/><path d="M2.6,20.4 C4.6,18.9 6.6,17.4 8.5,16.4 M19.6,8.2 L21.8,6.1" fill="none" stroke="#5c2b0c" stroke-width="0.65" stroke-linecap="round" opacity="0.7"/></svg>`,
  sghir: `<svg class="icon-xs" viewBox="0 0 24 24" aria-label="DEFA3 SGHIR"><polygon points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5" fill="#23438a" stroke="#182f63" stroke-width="1.5"/></svg>`,
  kbir: `<svg class="icon-xs" viewBox="0 0 24 24" aria-label="DEFA3 KBIR"><polygon points="12,2 21,7 21,17 12,22 3,17 3,7" fill="#b47b1c" stroke="#6d4709" stroke-width="1.6"/><circle cx="12" cy="12" r="3.5" fill="#fff3cf"/></svg>`,
};

export const SUIT_META = {
  flous: {
    name: "FLOUS",
    color: "#b4730b",
    bgTint: "#fef7e6",
    svg: `<svg viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="13" fill="#e5a92b" stroke="#8a5607" stroke-width="2"/>
      <circle cx="16" cy="16" r="9.5" fill="#f9dc82" stroke="#b4730b" stroke-width="1.2"/>
      <polygon points="16,7.5 18.4,13.6 24.5,16 18.4,18.4 16,24.5 13.6,18.4 7.5,16 13.6,13.6" fill="#b4730b"/>
      <circle cx="16" cy="16" r="2.2" fill="#fff5d1"/>
    </svg>`,
  },
  choubada: {
    name: "CHOUBADA",
    color: "#b32626",
    bgTint: "#fdf0f0",
    svg: `<svg viewBox="0 0 32 32" aria-hidden="true">
      <path d="M8,6 H24 L22,15 C21.5,18.8 18.8,21 16,21 C13.2,21 10.5,18.8 10,15 Z" fill="#c93030" stroke="#781717" stroke-width="1.8" stroke-linejoin="round"/>
      <rect x="14.2" y="20.5" width="3.6" height="5" fill="#d99a26" stroke="#781717" stroke-width="1.2"/>
      <path d="M10,27 H22 L20.5,24.5 H11.5 Z" fill="#d99a26" stroke="#781717" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M9.5,9.5 H22.5" stroke="#f6d27a" stroke-width="1.5"/>
    </svg>`,
  },
  syouf: {
    name: "SYOUF",
    color: "#1b4d89",
    bgTint: "#eef4fb",
    svg: `<svg viewBox="0 0 32 32" aria-hidden="true">
      <path d="M23.5,4.5 L20,14 L13,21 L10.5,18.5 L17.5,11.5 Z" fill="#4f86c6" stroke="#163a66" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M10.5,18.5 L13,21 L8,26 L5.5,23.5 Z" fill="#d49b2a" stroke="#6b4a09" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M8.5,15.5 L16,23" stroke="#d49b2a" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M8.5,15.5 L16,23" stroke="#6b4a09" stroke-width="1" stroke-linecap="round"/>
    </svg>`,
  },
  zrawet: {
    name: "ZRAWET",
    color: "#1a613c",
    bgTint: "#edf7f1",
    svg: `<svg viewBox="0 0 32 32" aria-hidden="true">
      <path d="M16,4 C20,4 22.5,7.2 21.5,11.5 L18.5,25.5 C18.2,27 17.2,28 16,28 C14.8,28 13.8,27 13.5,25.5 L10.5,11.5 C9.5,7.2 12,4 16,4 Z" fill="#2a7b4f" stroke="#124228" stroke-width="1.8"/>
      <circle cx="13" cy="9.5" r="1.4" fill="#b4d984"/>
      <circle cx="19" cy="11" r="1.4" fill="#b4d984"/>
      <circle cx="15.5" cy="15.5" r="1.3" fill="#b4d984"/>
      <path d="M12.5,22 H19.5" stroke="#d49b2a" stroke-width="2.2" stroke-linecap="round"/>
    </svg>`,
  },
};

const COURT_LABEL = {
  1: "AS",
  10: "SOTA",
  11: "CABAL",
  12: "REY",
};

export function renderCardHTML(card, { playable = false, highlighted = false, compact = false, selected = false } = {}) {
  const suit = SUIT_META[card.suit] || SUIT_META.flous;
  const court = COURT_LABEL[card.rank] || "";
  const isCourt = card.rank >= 10;
  const cls = [
    "mcard",
    `suit-${card.suit}`,
    playable ? "is-playable" : "",
    highlighted ? "is-capture-target" : "",
    compact ? "is-compact" : "",
    selected ? "is-selected" : "",
    isCourt ? "is-court" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return `
    <div class="${cls}" data-card-id="${card.id}" data-rank="${card.rank}" style="--suit-color:${suit.color};--suit-tint:${suit.bgTint}">
      <div class="mcard-corner mcard-tl">
        <span class="mcard-rank">${card.rank}</span>
        <span class="mcard-mini-suit">${suit.svg}</span>
      </div>
      <div class="mcard-center">
        <div class="mcard-emblem">${suit.svg}</div>
        ${court ? `<span class="mcard-court-tag">${court}</span>` : ""}
      </div>
      <div class="mcard-corner mcard-br">
        <span class="mcard-rank">${card.rank}</span>
        <span class="mcard-mini-suit">${suit.svg}</span>
      </div>
    </div>
  `;
}

export function renderCardBackHTML({ compact = false } = {}) {
  return `
    <div class="mcard mcard-back ${compact ? "is-compact" : ""}" aria-hidden="true">
      <div class="mcard-back-inner">
        <svg viewBox="0 0 40 60" class="mcard-back-pattern">
          <rect x="3" y="3" width="34" height="54" rx="3" fill="none" stroke="#d4a84f" stroke-width="1.2" opacity="0.75"/>
          <polygon points="20,12 27,30 20,48 13,30" fill="none" stroke="#d4a84f" stroke-width="1.2" opacity="0.85"/>
          <circle cx="20" cy="30" r="4.5" fill="#d4a84f" opacity="0.7"/>
        </svg>
      </div>
    </div>
  `;
}
