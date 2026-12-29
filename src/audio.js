// Rich Web Audio API Sound Effects for Hbal o Bant
// Synthesizes tactile Moroccan card-table sounds: card slap, Derba impact,
// 7bel rhythmic fanfare, Missa table sweep, Makla count ticks, special >20 bount chimes, and deck riffle.

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.noiseBuf = null;
    this.voiceCache = new Map();
  }

  // Play a generated spoken parole from ./assets/audio/<lang>_<key>.wav
  // Falls back cleanly to ar_<key>.wav if a language-specific clip isn't present.
  playVoice(key, lang = "ar", volume = 0.95) {
    if (this.muted || typeof Audio === "undefined") return;
    const prefix = lang === "fr" || lang === "en" ? lang : "ar";
    const candidates = prefix === "ar" ? [`ar_${key}`] : [`${prefix}_${key}`, `ar_${key}`];

    const tryPlay = (idx) => {
      if (idx >= candidates.length) return;
      const name = candidates[idx];
      let audio = this.voiceCache.get(name);
      if (audio === false) {
        tryPlay(idx + 1);
        return;
      }
      if (!audio) {
        audio = new Audio(`./assets/audio/${name}.wav`);
        audio.preload = "auto";
        this.voiceCache.set(name, audio);
      }
      audio.volume = volume;
      try {
        audio.currentTime = 0;
      } catch {}
      const p = audio.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => {
          // Only mark missing if load actually failed
          if (audio.networkState === 3) {
            this.voiceCache.set(name, false);
            tryPlay(idx + 1);
          }
        });
      }
    };
    tryPlay(0);
  }

  preloadVoices(lang = "ar") {
    if (typeof Audio === "undefined") return;
    const keys = [
      "derba",
      "hbel",
      "two_hbel",
      "missa",
      "derba_missa",
      "hbel_missa",
      "two_hbel_missa",
      "qaa12",
      "qaa1",
      "no_qaa",
      "last_eat",
      "ronda",
      "double_ronda",
      "tringa",
      "tar7_l9a3a",
      "win",
      "lose",
    ];
    for (const k of keys) {
      const name = `ar_${k}`;
      if (!this.voiceCache.has(name)) {
        const a = new Audio(`./assets/audio/${name}.wav`);
        a.preload = "auto";
        this.voiceCache.set(name, a);
      }
    }
  }

  unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx && !this.noiseBuf) {
      const len = Math.floor(this.ctx.sampleRate * 0.4);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  tone(freq, duration = 0.1, type = "triangle", gainPeak = 0.16, delay = 0, freqEnd = null) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(freqEnd, now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  noise(duration = 0.08, filterFreq = 1400, filterType = "bandpass", gainPeak = 0.18, delay = 0, filterEnd = null) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || !this.noiseBuf) return;
    const now = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);
    if (filterEnd !== null) {
      filter.frequency.exponentialRampToValueAtTime(filterEnd, now + duration);
    }
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  // Soft card drop on felt
  playDrop() {
    this.noise(0.05, 1100, "bandpass", 0.12, 0);
    this.tone(190, 0.055, "triangle", 0.1, 0, 120);
  }

  // Normal Makla capture
  playCapture() {
    this.noise(0.06, 1600, "bandpass", 0.14, 0);
    this.tone(330, 0.08, "triangle", 0.13, 0);
    this.tone(440, 0.11, "triangle", 0.14, 0.06);
  }

  // DERBA: Heavy wooden table slap + bass thump + sharp metallic ping!
  playDerba() {
    // Crisp slap transient
    this.noise(0.09, 2200, "bandpass", 0.28, 0, 700);
    // Deep table thump
    this.tone(145, 0.16, "sine", 0.3, 0, 52);
    // Sharp punchy accent
    this.tone(587, 0.14, "triangle", 0.18, 0.04, 659);
    this.tone(880, 0.16, "sine", 0.12, 0.08);
  }

  // MISSA: Sweeping table wipe whoosh + bright ascending sparkle chord!
  playMissa() {
    // Sweeping felt whoosh
    this.noise(0.24, 600, "bandpass", 0.18, 0, 3200);
    // Sparkling ascending triad
    this.tone(523.25, 0.12, "sine", 0.15, 0.04);
    this.tone(659.25, 0.14, "sine", 0.16, 0.11);
    this.tone(783.99, 0.16, "sine", 0.17, 0.18);
    this.tone(1046.5, 0.28, "triangle", 0.18, 0.25);
  }

  // 7BEL: Dramatic 3-hit strike + triumphant warm Moroccan chord!
  playHbel() {
    // Rhythmic triple hit
    this.noise(0.07, 1900, "bandpass", 0.24, 0);
    this.tone(130, 0.14, "sine", 0.26, 0, 60);
    this.tone(440, 0.13, "sawtooth", 0.12, 0.03);
    this.tone(554.37, 0.14, "triangle", 0.17, 0.11);
    this.tone(659.25, 0.18, "triangle", 0.19, 0.19);
    this.tone(880, 0.34, "triangle", 0.2, 0.27);
  }

  // 2 7BAL: Extra-epic 4-hit crescendo fanfare!
  playTwoHbel() {
    this.playHbel();
    this.tone(1108.73, 0.22, "triangle", 0.18, 0.36);
    this.tone(1318.5, 0.42, "sine", 0.22, 0.44);
  }

  // Normal card count tick (cards 1..20)
  playCountTick(index) {
    const pitch = 280 + (index % 4) * 35;
    this.noise(0.035, 1800, "bandpass", 0.1, 0);
    this.tone(pitch, 0.045, "triangle", 0.09, 0);
  }

  // Special golden chime for every card ABOVE 20 (21, 22, 23...)!
  playBountTick(extraIndex) {
    const scale = [587.33, 659.25, 739.99, 880, 987.77, 1174.66, 1318.51];
    const freq = scale[Math.min(extraIndex, scale.length - 1)];
    this.tone(freq, 0.18, "triangle", 0.19, 0);
    this.tone(freq * 1.5, 0.22, "sine", 0.11, 0.04);
  }

  // Distribution (dealing cards out to 4 players in rapid rhythmic flicks!)
  playDealRound(cardsPerPlayer = 3) {
    const total = Math.min(8, cardsPerPlayer * 2);
    for (let i = 0; i < total; i++) {
      const t = i * 0.055;
      this.noise(0.038, 1750 + (i % 4) * 140, "bandpass", 0.13, t, 900);
      this.tone(240 + (i % 4) * 28, 0.04, "triangle", 0.07, t, 160);
    }
  }

  // Collecting eaten cards into a pile (cloth scoop swoosh + soft stack thump)
  playCollectCards() {
    this.noise(0.14, 900, "bandpass", 0.16, 0, 2100);
    this.tone(175, 0.09, "sine", 0.14, 0.09, 95);
    this.noise(0.045, 1300, "bandpass", 0.12, 0.1);
  }

  // Deck riffle / pass to next dealer
  playDeckPass() {
    for (let i = 0; i < 6; i++) {
      this.noise(0.03, 1500 + i * 180, "bandpass", 0.09, i * 0.045);
    }
    this.tone(392, 0.14, "triangle", 0.13, 0.28, 523.25);
  }

  // Match win fanfare
  playWin() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => this.tone(n, 0.24, "triangle", 0.18, idx * 0.09));
  }
}

export const sound = new SoundEngine();
