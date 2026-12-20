// Authentic Spanish / Moroccan Deck Renderer using the 10x5 sprite sheet (assets/spanish-deck.jpg)
// Column-major order: index = suitIdx * 12 + (rank - 1), col = floor(index / 5), row = index % 5
// Also exports physical stone rock (Bount), wooden stick (7bel), and Bank batch SVGs.

export const ICONS = {
  bount: `<svg class="icon-sm" viewBox="0 0 24 24" aria-label="ROCK (BOUNT)" shape-rendering="geometricPrecision"><polygon points="16.6,2.8 22.3,12.2 22.1,17.9 18,21.7 5.4,21.8 2.1,19.3 0.9,13 6.3,6" fill="#6b6863"/><polygon points="16.6,2.8 22.3,12.2 16.7,12.4 14.3,9.3" fill="#b5b1aa"/><polygon points="6.3,6 16.6,2.8 14.3,9.3 7.5,13.2" fill="#928e87"/><polygon points="16.7,12.4 22.3,12.2 22.1,17.9 13.7,19.1" fill="#827e78"/><polygon points="7.5,13.2 14.3,9.3 16.7,12.4 13.7,19.1 6.6,18.2" fill="#6c6964"/><polygon points="0.9,13 6.3,6 7.5,13.2 6.6,18.2" fill="#595651"/><polygon points="0.9,13 6.6,18.2 5.4,21.8 2.1,19.3" fill="#413e3a"/><polygon points="13.7,19.1 22.1,17.9 18,21.7" fill="#504d48"/><polygon points="6.6,18.2 13.7,19.1 18,21.7 5.4,21.8" fill="#32302c"/></svg>`,
  hbel: `<svg class="icon-sm" viewBox="0 0 24 24" aria-label="STICK (7BEL)"><path d="M1.4,20.2 C4.5,17.5 7.9,14.7 11.6,13.1 C15.1,11.6 18.4,9.6 21.6,5.5 C22.2,4.7 23.1,5.1 23.2,6.0 C23.3,6.6 22.8,7.4 22.1,8.1 C18.9,11.4 15.3,13.5 11.5,15.1 C8.2,16.5 5.3,19.1 2.7,21.8 C2.1,22.4 1.2,21.8 1.0,21.1 C0.9,20.7 1.1,20.4 1.4,20.2 Z" fill="#8f4f20"/><path d="M1.7,21.2 C4.9,18.5 8.3,16.0 11.7,14.6 C15.4,13.0 18.9,11.0 22.2,7.4 C22.7,6.9 23.1,6.4 23.2,5.9 C23.3,6.6 22.8,7.4 22.1,8.1 C18.9,11.4 15.3,13.5 11.5,15.1 C8.2,16.5 5.3,19.1 2.7,21.8 C2.2,22.3 1.8,21.8 1.7,21.2 Z" fill="#633210"/><path d="M16.0,10.8 C17.0,9.2 17.6,7.3 17.7,5.3 C17.8,3.8 18.1,2.4 18.8,1.1 C19.0,0.8 19.4,0.9 19.2,1.3 C18.7,2.7 18.5,4.1 18.6,5.6 C18.7,7.3 18.2,9.2 17.3,10.6 C16.9,11.0 16.1,11.0 16.0,10.8 Z" fill="#8f4f20"/></svg>`,
  sghir: `<svg class="icon-xs" viewBox="0 0 24 24" aria-label="DEFA3 SGHIR"><polygon points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5" fill="#1e4b8f" stroke="#133262" stroke-width="1.5"/></svg>`,
  kbir: `<svg class="icon-xs" viewBox="0 0 24 24" aria-label="DEFA3 KBIR"><polygon points="12,2 21,7 21,17 12,22 3,17 3,7" fill="#b84422" stroke="#752811" stroke-width="1.6"/><circle cx="12" cy="12" r="3.5" fill="#fff2e6"/></svg>`,
};

const SUIT_INDEX = {
  flous: 0,
  choubada: 1,
  syouf: 2,
  zrawet: 3,
};

function getSpritePosition(suit, rank) {
  const sIdx = SUIT_INDEX[suit] ?? 0;
  const idx = sIdx * 12 + (rank - 1);
  const col = Math.floor(idx / 5);
  const row = idx % 5;
  const posX = (col / 9) * 100;
  const posY = (row / 4) * 100;
  return `${posX.toFixed(4)}% ${posY.toFixed(4)}%`;
}

export function renderCardHTML(card, { playable = false, highlighted = false, compact = false, selected = false } = {}) {
  const cls = [
    "mcard",
    "mcard-sprite",
    `suit-${card.suit}`,
    playable ? "is-playable" : "",
    highlighted ? "is-capture-target" : "",
    compact ? "is-compact" : "",
    selected ? "is-selected" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const bgPos = getSpritePosition(card.suit, card.rank);
  const label = `${card.rank} ${card.suit.toUpperCase()}`;

  return `
    <div class="${cls}" data-card-id="${card.id}" data-rank="${card.rank}" aria-label="${label}" title="${label}" style="background-position:${bgPos};"></div>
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
