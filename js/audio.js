// 사운드 — Web Audio API로 직접 합성한 BGM·효과음 (외부 파일 없음)
let ctx = null;
let master = null;
let bgmBus = null;
let sfxBus = null;
let muted = false;
let bgmVol = 0.42;
let sfxVol = 0.7;
let current = null;
let schedulerId = null;
let nextBarAt = 0;
let barIdx = 0;
let started = false;

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

function noiseBuffer(seconds = 0.3) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  return buf;
}

function ensureCtx() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 1;
  master.connect(ctx.destination);
  bgmBus = ctx.createGain();
  bgmBus.gain.value = bgmVol * 0.5;
  bgmBus.connect(master);
  sfxBus = ctx.createGain();
  sfxBus.gain.value = sfxVol;
  sfxBus.connect(master);
  return ctx;
}

/* ---------------- 기본 악기 ---------------- */
function tone(bus, { freq, dur = 0.2, type = 'triangle', gain = 0.2, at = 0, glide = 0, attack = 0.01, release = 0.12 }) {
  if (!ctx) return;
  const t0 = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (glide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq * glide), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + release);
  osc.connect(g);
  g.connect(bus);
  osc.start(t0);
  osc.stop(t0 + dur + release + 0.05);
}

function noise(bus, { dur = 0.12, gain = 0.12, at = 0, hp = 1200, lp = 8000, type = 'highpass' }) {
  if (!ctx) return;
  const t0 = ctx.currentTime + at;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(dur + 0.05);
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = type === 'highpass' ? hp : lp;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.05);
  src.connect(f); f.connect(g); g.connect(bus);
  src.start(t0);
  src.stop(t0 + dur + 0.1);
}

export function audioReady() { return !!ctx && ctx.state === 'running'; }

/* ---------------- BGM ---------------- */
const TRACKS = {
  village: {
    bpm: 92,
    chords: [
      { root: 48, notes: [48, 52, 55, 59, 64] },  // C
      { root: 45, notes: [45, 52, 57, 60, 64] },  // Am
      { root: 41, notes: [41, 48, 53, 57, 60] },  // F
      { root: 43, notes: [43, 50, 55, 59, 62] },  // G
      { root: 48, notes: [48, 52, 55, 59, 64] },
      { root: 45, notes: [45, 52, 57, 60, 64] },
      { root: 41, notes: [41, 48, 53, 57, 60] },
      { root: 43, notes: [43, 50, 55, 59, 62] },
    ],
    // 8분음표 아르페지오 순서
    arp: [0, 2, 4, 2, 3, 2, 4, 1],
    melody: [
      [0, 76, 1], [1.5, 79, 0.5], [2, 81, 1], [3, 79, 1],
      [4, 76, 1], [5, 72, 1], [6, 74, 1], [7, 76, 1],
      [8, 72, 1.5], [9.5, 74, 0.5], [10, 76, 1], [11, 72, 1],
      [12, 74, 2], [14, 71, 1], [15, 74, 1],
    ],
  },
  adventure: {
    bpm: 124,
    chords: [
      { root: 45, notes: [45, 52, 57, 60] },   // Am
      { root: 41, notes: [41, 48, 53, 57] },   // F
      { root: 48, notes: [48, 52, 55, 60] },   // C
      { root: 43, notes: [43, 50, 55, 59] },   // G
    ],
    arp: [0, 1, 2, 3, 2, 1, 2, 3],
    melody: [
      [0, 69, 1], [1, 72, 1], [2, 76, 1], [3, 74, 1],
      [4, 72, 1], [5, 69, 1], [6, 67, 1], [7, 69, 1],
      [8, 72, 1], [9, 76, 1], [10, 79, 1], [11, 76, 1],
      [12, 74, 2], [14, 71, 2],
    ],
  },
  castle: {
    bpm: 84,
    chords: [
      { root: 50, notes: [50, 57, 62, 66, 69] },  // D
      { root: 45, notes: [45, 52, 57, 61, 64] },  // Am
      { root: 47, notes: [47, 54, 59, 62, 66] },  // Bm
      { root: 43, notes: [43, 50, 55, 59, 62] },  // G
    ],
    arp: [0, 2, 1, 4, 2, 3, 1, 4],
    melody: [
      [0, 74, 2], [2, 78, 1], [3, 81, 1],
      [4, 76, 2], [6, 72, 2],
      [8, 74, 1], [9, 78, 1], [10, 83, 2],
      [12, 81, 2], [14, 78, 2],
    ],
  },
};

function scheduleBar(track, startAt, index) {
  const beat = 60 / track.bpm;
  const ch = track.chords[index % track.chords.length];
  // 베이스
  tone(bgmBus, { freq: mtof(ch.root - 12), dur: beat * 1.6, type: 'sine', gain: 0.16, at: startAt });
  tone(bgmBus, { freq: mtof(ch.root - 5), dur: beat * 0.7, type: 'sine', gain: 0.08, at: startAt + beat * 2 });
  // 아르페지오 (8분)
  for (let i = 0; i < 8; i++) {
    const n = ch.notes[track.arp[i] % ch.notes.length];
    tone(bgmBus, {
      freq: mtof(n + 12), dur: beat * 0.45, type: 'triangle',
      gain: 0.055, at: startAt + (i * beat) / 2, attack: 0.008, release: 0.18,
    });
  }
  // 멜로디 (2마디 주기)
  if (index % 2 === 0) {
    for (const [b, n, d] of track.melody) {
      if (b >= 8) continue;
      tone(bgmBus, {
        freq: mtof(n), dur: beat * d * 0.9, type: 'sine',
        gain: 0.075, at: startAt + b * beat, attack: 0.02, release: 0.25,
      });
    }
  } else {
    for (const [b, n, d] of track.melody) {
      if (b < 8) continue;
      tone(bgmBus, {
        freq: mtof(n), dur: beat * d * 0.9, type: 'sine',
        gain: 0.075, at: startAt + (b - 8) * beat, attack: 0.02, release: 0.25,
      });
    }
  }
  // 가벼운 퍼커션
  if (current === 'adventure') {
    for (let i = 0; i < 8; i++) noise(bgmBus, { dur: 0.04, gain: i % 2 ? 0.02 : 0.035, at: startAt + (i * beat) / 2, hp: 6000 });
    noise(bgmBus, { dur: 0.12, gain: 0.05, at: startAt, lp: 180, type: 'lowpass' });
    noise(bgmBus, { dur: 0.1, gain: 0.045, at: startAt + beat * 2, lp: 180, type: 'lowpass' });
  } else {
    noise(bgmBus, { dur: 0.05, gain: 0.018, at: startAt + beat, hp: 7000 });
    noise(bgmBus, { dur: 0.05, gain: 0.014, at: startAt + beat * 3, hp: 7000 });
  }
}

function runScheduler() {
  if (!ctx || !current) return;
  const track = TRACKS[current];
  if (!track) return;
  const bar = (60 / track.bpm) * 4;
  while (nextBarAt < ctx.currentTime + 1.2) {
    scheduleBar(track, Math.max(nextBarAt, ctx.currentTime + 0.05), barIdx);
    nextBarAt += bar;
    barIdx += 1;
  }
}

export function playBgm(name) {
  if (!TRACKS[name]) name = 'village';
  if (current === name && schedulerId) return;
  current = name;
  barIdx = 0;
  if (!ensureCtx()) return;
  if (ctx.state === 'suspended') ctx.resume();
  nextBarAt = ctx.currentTime + 0.1;
  if (schedulerId) clearInterval(schedulerId);
  runScheduler();
  schedulerId = setInterval(runScheduler, 400);
}

export function stopBgm() {
  if (schedulerId) clearInterval(schedulerId);
  schedulerId = null;
  current = null;
}

export function setMuted(m) {
  muted = !!m;
  if (master) master.gain.value = muted ? 0 : 1;
}

export function setBgmVolume(v) {
  bgmVol = Math.max(0, Math.min(1, v));
  if (bgmBus) bgmBus.gain.value = bgmVol * 0.5;
}

export function setSfxVolume(v) {
  sfxVol = Math.max(0, Math.min(1, v));
  if (sfxBus) sfxBus.gain.value = sfxVol;
}

export function isMuted() { return muted; }
export function audioState() { return { hasCtx: !!ctx, state: ctx ? ctx.state : 'none', bgm: current, muted }; }

/* ---------------- 효과음 ---------------- */
export function sfx(name) {
  if (!ensureCtx()) return;
  if (muted) return;
  if (ctx.state === 'suspended') ctx.resume();
  const bus = sfxBus;
  switch (name) {
    case 'click':
      tone(bus, { freq: 880, dur: 0.05, type: 'triangle', gain: 0.12, glide: 0.75 });
      break;
    case 'open':
      tone(bus, { freq: 523, dur: 0.09, type: 'sine', gain: 0.1 });
      tone(bus, { freq: 784, dur: 0.12, type: 'sine', gain: 0.09, at: 0.07 });
      break;
    case 'build':
      noise(bus, { dur: 0.09, gain: 0.16, lp: 900, type: 'lowpass' });
      tone(bus, { freq: 180, dur: 0.16, type: 'sine', gain: 0.22, glide: 0.5, at: 0.01 });
      tone(bus, { freq: 300, dur: 0.1, type: 'triangle', gain: 0.1, at: 0.09 });
      break;
    case 'level':
      [0, 0.07, 0.14].forEach((d, i) => tone(bus, { freq: mtof(72 + i * 4), dur: 0.14, type: 'triangle', gain: 0.11, at: d }));
      break;
    case 'upgrade':
      [0, 0.06, 0.12, 0.18].forEach((d, i) => tone(bus, { freq: mtof(67 + i * 3), dur: 0.16, type: 'sine', gain: 0.11, at: d }));
      break;
    case 'coin':
      tone(bus, { freq: 1046, dur: 0.06, type: 'square', gain: 0.06 });
      tone(bus, { freq: 1568, dur: 0.09, type: 'square', gain: 0.05, at: 0.05 });
      break;
    case 'hit':
      noise(bus, { dur: 0.09, gain: 0.2, hp: 700 });
      tone(bus, { freq: 130, dur: 0.1, type: 'square', gain: 0.1, glide: 0.6 });
      break;
    case 'skill':
      tone(bus, { freq: 300, dur: 0.3, type: 'sawtooth', gain: 0.09, glide: 3.2 });
      noise(bus, { dur: 0.24, gain: 0.09, hp: 2200 });
      break;
    case 'win':
      [72, 76, 79, 84].forEach((n, i) => tone(bus, { freq: mtof(n), dur: 0.24, type: 'triangle', gain: 0.14, at: i * 0.11 }));
      tone(bus, { freq: mtof(60), dur: 0.5, type: 'sine', gain: 0.1, at: 0.4 });
      break;
    case 'lose':
      [65, 62, 57].forEach((n, i) => tone(bus, { freq: mtof(n), dur: 0.28, type: 'sine', gain: 0.12, at: i * 0.14 }));
      break;
    case 'gacha':
      for (let i = 0; i < 7; i++) {
        tone(bus, { freq: mtof(72 + i * 2), dur: 0.12, type: 'sine', gain: 0.075, at: i * 0.055 });
        noise(bus, { dur: 0.05, gain: 0.03, hp: 5000, at: i * 0.055 });
      }
      tone(bus, { freq: mtof(84), dur: 0.5, type: 'triangle', gain: 0.08, at: 0.42 });
      break;
    case 'unlock':
      [67, 71, 74, 79].forEach((n, i) => tone(bus, { freq: mtof(n), dur: 0.18, type: 'sine', gain: 0.1, at: i * 0.09 }));
      break;
    case 'potion':
      tone(bus, { freq: 420, dur: 0.09, type: 'sine', gain: 0.09, glide: 1.6 });
      tone(bus, { freq: 880, dur: 0.12, type: 'sine', gain: 0.07, at: 0.09 });
      noise(bus, { dur: 0.08, gain: 0.03, hp: 3000, at: 0.02 });
      break;
    case 'error':
      tone(bus, { freq: 180, dur: 0.12, type: 'square', gain: 0.09, glide: 0.8 });
      break;
    default:
      tone(bus, { freq: 660, dur: 0.06, type: 'triangle', gain: 0.08 });
  }
}

/** 첫 터치에서 오디오를 깨우고 BGM을 시작한다 (모바일 사파리 정책 대응) */
export function armAudio(getTrack) {
  if (started) return;
  started = true;
  const kick = () => {
    ensureCtx();
    if (ctx && ctx.state === 'suspended') ctx.resume();
    const track = typeof getTrack === 'function' ? getTrack() : 'village';
    playBgm(track || 'village');
    window.removeEventListener('pointerdown', kick);
    window.removeEventListener('touchstart', kick);
    window.removeEventListener('keydown', kick);
  };
  window.addEventListener('pointerdown', kick, { passive: true });
  window.addEventListener('touchstart', kick, { passive: true });
  window.addEventListener('keydown', kick);
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend();
    else ctx.resume();
  });
}
