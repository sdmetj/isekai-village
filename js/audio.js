// 사운드 — Web Audio API로 직접 합성한 BGM·효과음 (외부 파일 없음)
//
// v4 Phase 4A: BGM을 '단일 토큰 상태머신'으로 다시 썼다.
//  · 시간은 절대 초(ctx.currentTime 기준)만 쓴다 — 상대/절대 혼용 제거
//  · 모든 소리는 곡 토큰(bgm.nodes)에 등록되고, 곡을 바꾸면 전부 .stop()
//  · 화면이 꺼져 있으면 예약하지 않고, 복귀하면 커서를 지금으로 재설정(밀린 마디 금지)
//  · 룩어헤드 0.8초 / 타이머 250ms, 1.5초 넘는 미래 예약은 버그로 간주(__audioDebug)
//  · 퍼커션은 인자 track으로 판단 (전역 current 제거)
let ctx = null;
let master = null;
let comp = null;
let sfxBus = null;
let muted = false;
let bgmVol = 0.42;
let sfxVol = 0.7;
let started = false;

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const LOOKAHEAD = 0.8;
const TICK_MS = 250;
const MAX_AHEAD = 1.5;
const DEBUG = { onsets: [], futureViolations: 0 };

/* ---------------- 컨텍스트 · 마스터 체인 ---------------- */
function ensureCtx() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.ratio.value = 3;
  comp.attack.value = 0.004;
  comp.release.value = 0.25;
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 1;
  comp.connect(master);
  master.connect(ctx.destination);
  sfxBus = ctx.createGain();
  sfxBus.gain.value = sfxVol;
  sfxBus.connect(comp);
  return ctx;
}

let noiseBuf = null;
function noiseBuffer() {
  if (noiseBuf) return noiseBuf;
  const len = Math.floor(ctx.sampleRate * 0.4);
  noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  return noiseBuf;
}

/* ---------------- 악기 프리셋 (§4.4) ---------------- */
const PRESETS = {
  musicbox: { types: ['sine'], harm: 2.01, harmGain: 0.35, attack: 0.004, release: 0.5, lp: 5200 },
  harp: { types: ['triangle'], lp: 2400, attack: 0.006, release: 0.25 },
  strings: { types: ['sawtooth'], lp: 900, attack: 0.18, release: 0.4, detune: 2 },
  flute: { types: ['sine'], vibrato: 5, vibDepth: 4, attack: 0.03, release: 0.3 },
  bass: { types: ['sine'], sub: 0.5, attack: 0.01, release: 0.3 },
  drum: { types: ['noise'] },
};

/**
 * 소리 하나. 시각은 **절대 초** `when`만 받는다(상대 at 은 sfx에서만 when으로 변환).
 * 반환값: 생성한 노드 배열(토큰에 등록해 정지시킨다).
 */
function voice(bus, opts) {
  if (!ctx || !bus) return [];
  const {
    freq, dur = 0.2, type = 'triangle', gain = 0.2, when = null,
    glide = 0, attack, release, preset = null,
  } = opts;
  const p = preset ? (PRESETS[preset] || {}) : {};
  const t0 = when == null ? ctx.currentTime : when;
  if (t0 < ctx.currentTime - 0.05) return [];           // 지나간 시각은 버린다
  const atk = attack != null ? attack : (p.attack != null ? p.attack : 0.01);
  const rel = release != null ? release : (p.release != null ? p.release : 0.12);
  const out = ctx.createGain();
  out.gain.setValueAtTime(0.0001, t0);
  out.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + atk);
  out.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + rel);
  let tail = out;
  if (p.lp) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = p.lp;
    out.connect(f);
    tail = f;
  }
  tail.connect(bus);
  const nodes = [];
  const types = p.types || [type];
  types.forEach((tp) => {
    const osc = ctx.createOscillator();
    osc.type = tp;
    if (p.detune) osc.detune.value = p.detune;
    osc.frequency.setValueAtTime(freq, t0);
    if (glide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq * glide), t0 + dur);
    if (p.vibrato) {
      const lfo = ctx.createOscillator();
      const lg = ctx.createGain();
      lfo.frequency.value = p.vibrato;
      lg.gain.value = p.vibDepth;
      lfo.connect(lg);
      lg.connect(osc.detune);
      lfo.start(t0);
      lfo.stop(t0 + dur + rel + 0.05);
      nodes.push(lfo);
    }
    osc.connect(out);
    osc.start(t0);
    osc.stop(t0 + dur + rel + 0.05);
    nodes.push(osc);
  });
  if (p.harm) {
    const osc2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    osc2.type = types[0];
    osc2.frequency.setValueAtTime(freq * p.harm, t0);
    g2.gain.setValueAtTime(0.0001, t0);
    g2.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain * p.harmGain), t0 + atk);
    g2.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + rel * 0.7);
    osc2.connect(g2);
    g2.connect(out);
    osc2.start(t0);
    osc2.stop(t0 + dur + rel + 0.05);
    nodes.push(osc2);
  }
  if (p.sub) {
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(Math.max(30, freq * 0.5), t0);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(Math.max(0.0002, gain * p.sub), t0);
    sg.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + rel);
    sub.connect(sg);
    sg.connect(out);
    sub.start(t0);
    sub.stop(t0 + dur + rel + 0.05);
    nodes.push(sub);
  }
  const endsAt = t0 + dur + rel + 0.06;
  for (const n of nodes) n.__endsAt = endsAt;
  out.__endsAt = endsAt;
  return nodes;
}

function hit(bus, opts) {
  if (!ctx || !bus) return [];
  const { dur = 0.12, gain = 0.12, when = null, hp = 1200, lp = 8000, type = 'highpass' } = opts;
  const t0 = when == null ? ctx.currentTime : when;
  if (t0 < ctx.currentTime - 0.05) return [];
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer();
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = type === 'highpass' ? hp : lp;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.05);
  src.connect(f); f.connect(g); g.connect(bus);
  src.start(t0);
  src.stop(t0 + dur + 0.1);
  const ends = t0 + dur + 0.12;
  src.__endsAt = ends;
  g.__endsAt = ends;
  return [src, g];
}

/* sfx는 '상대 초' 편의 문법을 허용한다 — 여기서 절대 초로 한 번만 변환 */
function at(v) { return ctx ? ctx.currentTime + (v || 0) : 0; }

/* ---------------- 곡 데이터 ---------------- */
const TRACKS = {
  village: {
    bpm: 92, preset: 'harp', bassPreset: 'bass', drum: 'soft',
    chords: [
      { root: 48, notes: [48, 52, 55, 59, 64] },
      { root: 45, notes: [45, 52, 57, 60, 64] },
      { root: 41, notes: [41, 48, 53, 57, 60] },
      { root: 43, notes: [43, 50, 55, 59, 62] },
      { root: 48, notes: [48, 52, 55, 59, 64] },
      { root: 45, notes: [45, 52, 57, 60, 64] },
      { root: 41, notes: [41, 48, 53, 57, 60] },
      { root: 43, notes: [43, 50, 55, 59, 62] },
    ],
    arp: [0, 2, 4, 2, 3, 2, 4, 1],
    melody: [
      [0, 76, 1], [1.5, 79, 0.5], [2, 81, 1], [3, 79, 1],
      [4, 76, 1], [5, 72, 1], [6, 74, 1], [7, 76, 1],
      [8, 72, 1.5], [9.5, 74, 0.5], [10, 76, 1], [11, 72, 1],
      [12, 74, 2], [14, 71, 1], [15, 74, 1],
    ],
  },
  adventure: {
    bpm: 124, preset: 'flute', bassPreset: 'bass', drum: 'beat',
    chords: [
      { root: 45, notes: [45, 52, 57, 60] },
      { root: 41, notes: [41, 48, 53, 57] },
      { root: 48, notes: [48, 52, 55, 60] },
      { root: 43, notes: [43, 50, 55, 59] },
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
    bpm: 84, preset: 'strings', bassPreset: 'bass', drum: 'soft',
    chords: [
      { root: 50, notes: [50, 57, 62, 66, 69] },
      { root: 45, notes: [45, 52, 57, 61, 64] },
      { root: 47, notes: [47, 54, 59, 62, 66] },
      { root: 43, notes: [43, 50, 55, 59, 62] },
    ],
    arp: [0, 2, 1, 4, 2, 3, 1, 4],
    melody: [
      [0, 74, 2], [2, 78, 1], [3, 81, 1],
      [4, 76, 2], [6, 72, 2],
      [8, 74, 1], [9, 78, 1], [10, 83, 2],
      [12, 81, 2], [14, 78, 2],
    ],
  },
  // 밤 변주 — 같은 화성, 오르골 음색·느린 템포 (§3.4 / §4.4)
  village_night: {
    bpm: 68, preset: 'musicbox', bassPreset: 'bass', drum: 'none',
    chords: [
      { root: 48, notes: [48, 52, 55, 59, 64] },
      { root: 45, notes: [45, 52, 57, 60, 64] },
      { root: 41, notes: [41, 48, 53, 57, 60] },
      { root: 43, notes: [43, 50, 55, 59, 62] },
      { root: 48, notes: [48, 52, 55, 59, 64] },
      { root: 45, notes: [45, 52, 57, 60, 64] },
      { root: 41, notes: [41, 48, 53, 57, 60] },
      { root: 43, notes: [43, 50, 55, 59, 62] },
    ],
    arp: [0, 2, 4, 2, 3, 2, 4, 1],
    melody: [
      [0, 76, 1], [1.5, 79, 0.5], [2, 81, 1], [3, 79, 1],
      [4, 76, 1], [5, 72, 1], [6, 74, 1], [7, 76, 1],
      [8, 72, 1.5], [9.5, 74, 0.5], [10, 76, 1], [11, 72, 1],
      [12, 74, 2], [14, 71, 1], [15, 74, 1],
    ],
  },
};

const barLen = (track) => (60 / track.bpm) * 4;

/* ---------------- BGM 토큰 상태머신 ---------------- */
const bgm = { want: null, token: 0, track: null, trackName: null, bus: null, nodes: new Set(), nextBar: 0, barIdx: 0, timer: 0 };

function killBgm(fade = 0.12) {
  bgm.token += 1;
  bgm.want = null;
  if (bgm.timer) { clearTimeout(bgm.timer); bgm.timer = 0; }
  if (!ctx) { bgm.nodes.clear(); bgm.bus = null; bgm.track = null; return; }
  const t = ctx.currentTime;
  if (bgm.bus) {
    try {
      bgm.bus.gain.cancelScheduledValues(t);
      bgm.bus.gain.setTargetAtTime(0.0001, t, Math.max(0.01, fade / 3));
    } catch (e) { /* noop */ }
  }
  for (const n of bgm.nodes) {
    try { n.stop(t + fade + 0.02); } catch (e) { /* 이미 끝난 노드 */ }
    try { n.disconnect(); } catch (e) { /* noop */ }
  }
  bgm.nodes.clear();
  bgm.bus = null;
  bgm.track = null;
  bgm.trackName = null;
}

function register(nodes) {
  for (const n of nodes) {
    bgm.nodes.add(n);
    // 끝난 노드는 토큰에서 스스로 빠진다(장시간 재생 시 Set 무한 증가 방지)
    if ('onended' in n) n.onended = () => { try { bgm.nodes.delete(n); } catch (e) { /* noop */ } };
  }
}

/** 한 마디 예약 — 모든 시각은 절대 초(pass out) */
function scheduleBar(when, track, index, out) {
  const beat = 60 / track.bpm;
  const ch = track.chords[index % track.chords.length];
  const nodes = [];
  nodes.push(...voice(out.bus, { freq: mtof(ch.root - 12), dur: beat * 1.6, gain: 0.16, when, preset: 'bass' }));
  nodes.push(...voice(out.bus, { freq: mtof(ch.root - 5), dur: beat * 0.7, gain: 0.08, when: when + beat * 2, preset: 'bass' }));
  for (let i = 0; i < 8; i++) {
    const n = ch.notes[track.arp[i] % ch.notes.length];
    nodes.push(...voice(out.bus, {
      freq: mtof(n + 12), dur: beat * 0.45, gain: 0.055, when: when + (i * beat) / 2, preset: track.preset,
    }));
  }
  const mel = index % 2 === 0 ? track.melody.filter((m) => m[0] < 8) : track.melody.filter((m) => m[0] >= 8).map((m) => [m[0] - 8, m[1], m[2]]);
  for (const [b, n, d] of mel) {
    nodes.push(...voice(out.bus, { freq: mtof(n), dur: beat * d * 0.9, gain: 0.075, when: when + b * beat, preset: track.preset }));
  }
  // 퍼커션은 인자 track으로 판단한다 (전역 current 금지)
  if (track.drum === 'beat') {
    for (let i = 0; i < 8; i++) nodes.push(...hit(out.bus, { dur: 0.04, gain: i % 2 ? 0.02 : 0.035, when: when + (i * beat) / 2, hp: 6000 }));
    nodes.push(...hit(out.bus, { dur: 0.12, gain: 0.05, when, lp: 180, type: 'lowpass' }));
    nodes.push(...hit(out.bus, { dur: 0.1, gain: 0.045, when: when + beat * 2, lp: 180, type: 'lowpass' }));
  } else if (track.drum === 'soft') {
    nodes.push(...hit(out.bus, { dur: 0.05, gain: 0.016, when: when + beat, hp: 7000 }));
    nodes.push(...hit(out.bus, { dur: 0.05, gain: 0.012, when: when + beat * 3, hp: 7000 }));
  }
  if (typeof when === 'number') DEBUG.onsets.push({ t: Math.round(when * 1000) / 1000, bar: index });
  if (DEBUG.onsets.length > 400) DEBUG.onsets.splice(0, 200);
  register(nodes);
}

function pump() {
  if (!bgm.track || !bgm.bus || !ctx) return;
  if (document.hidden) {
    // 화면이 꺼져 있으면 예약하지 않는다. 복귀 때 커서를 다시 지금으로.
    bgm.timer = setTimeout(pump, TICK_MS);
    return;
  }
  const token = bgm.token;
  if (bgm.nodes.size > 600) pruneNodes();
  const horizon = ctx.currentTime + LOOKAHEAD;
  while (bgm.nextBar < horizon) {
    const when = bgm.nextBar;
    if (when >= ctx.currentTime - 0.05) scheduleBar(when, bgm.track, bgm.barIdx++, bgm);
    bgm.nextBar += barLen(bgm.track);
  }
  bgm.timer = setTimeout(() => { if (token === bgm.token) pump(); }, TICK_MS);
}

function pruneNodes() {
  if (!ctx) return;
  const now = ctx.currentTime;
  for (const n of Array.from(bgm.nodes)) {
    if (n.__endsAt && n.__endsAt < now - 0.5) bgm.nodes.delete(n);
  }
}

export function playBgm(name) {
  const key = TRACKS[name] ? name : 'village';
  if (bgm.want === key && bgm.timer) return;   // 같은 곡 → 무동작
  killBgm();                                   // ① 먼저 끊고
  if (!ensureCtx()) return;                    // ② 준비된 뒤에 켠다
  if (ctx.state === 'suspended') ctx.resume();
  bgm.want = key;
  bgm.track = TRACKS[key];
  bgm.trackName = key;
  bgm.bus = ctx.createGain();
  bgm.bus.gain.value = bgmVol * 0.5;
  bgm.bus.connect(comp);
  bgm.nextBar = ctx.currentTime + 0.06;
  bgm.barIdx = 0;
  pump();
}

export function stopBgm() { killBgm(0.08); }

export function setMuted(m) {
  muted = !!m;
  if (master) master.gain.value = muted ? 0 : 1;
}

export function setBgmVolume(v) {
  bgmVol = Math.max(0, Math.min(1, v));
  if (bgm.bus) bgm.bus.gain.value = bgmVol * 0.5;
}

export function setSfxVolume(v) {
  sfxVol = Math.max(0, Math.min(1, v));
  if (sfxBus) sfxBus.gain.value = sfxVol;
}

export function isMuted() { return muted; }
export function audioState() {
  return { hasCtx: !!ctx, state: ctx ? ctx.state : 'none', bgm: bgm.trackName, muted, active: bgm.nodes.size, token: bgm.token };
}

/** 덕킹 — 큰 효과음 120ms 동안 BGM을 3dB 낮춘다 */
function duck() {
  if (!bgm.bus || !ctx) return;
  const g = bgm.bus.gain;
  const t = ctx.currentTime;
  const base = bgmVol * 0.5;
  g.cancelScheduledValues(t);
  g.setTargetAtTime(base * 0.7, t, 0.02);
  g.setTargetAtTime(base, t + 0.14, 0.08);
}

/* ---------------- 효과음 18종 ---------------- */
const SFX = {
  click: (b) => { voice(b, { freq: 880, dur: 0.05, gain: 0.12, glide: 0.75 }); },
  open: (b) => {
    voice(b, { freq: 523, dur: 0.09, gain: 0.1, preset: 'harp' });
    voice(b, { freq: 784, dur: 0.12, gain: 0.09, when: at(0.07), preset: 'harp' });
  },
  build: (b) => {
    hit(b, { dur: 0.09, gain: 0.16, lp: 900, type: 'lowpass' });
    voice(b, { freq: 180, dur: 0.16, gain: 0.22, glide: 0.5, when: at(0.01) });
    voice(b, { freq: 300, dur: 0.1, gain: 0.1, when: at(0.09) });
  },
  upgrade: (b) => { [0, 0.06, 0.12, 0.18].forEach((d, i) => voice(b, { freq: mtof(67 + i * 3), dur: 0.16, gain: 0.11, when: at(d), preset: 'harp' })); },
  level: (b) => { [0, 0.07, 0.14].forEach((d, i) => voice(b, { freq: mtof(72 + i * 4), dur: 0.14, gain: 0.11, when: at(d), preset: 'harp' })); },
  coin: (b) => {
    voice(b, { freq: 1046, dur: 0.06, gain: 0.06, type: 'square' });
    voice(b, { freq: 1568, dur: 0.09, gain: 0.05, when: at(0.05), type: 'square' });
  },
  hit: (b) => {
    hit(b, { dur: 0.09, gain: 0.2, hp: 700 });
    voice(b, { freq: 130, dur: 0.1, gain: 0.1, type: 'square', glide: 0.6 });
  },
  crit: (b) => {
    hit(b, { dur: 0.07, gain: 0.24, hp: 1200 });
    voice(b, { freq: 220, dur: 0.14, gain: 0.14, type: 'sawtooth', glide: 0.45 });
    duck();
  },
  skill: (b) => {
    voice(b, { freq: 300, dur: 0.3, gain: 0.09, type: 'sawtooth', glide: 3.2 });
    hit(b, { dur: 0.24, gain: 0.09, hp: 2200 });
  },
  heal: (b) => {
    voice(b, { freq: 660, dur: 0.16, gain: 0.09, preset: 'musicbox' });
    voice(b, { freq: 990, dur: 0.2, gain: 0.07, when: at(0.08), preset: 'musicbox' });
  },
  win: (b) => {
    [72, 76, 79, 84].forEach((n, i) => voice(b, { freq: mtof(n), dur: 0.24, gain: 0.14, when: at(i * 0.11), preset: 'harp' }));
    voice(b, { freq: mtof(60), dur: 0.5, gain: 0.1, when: at(0.4), preset: 'bass' });
    duck();
  },
  lose: (b) => { [65, 62, 57].forEach((n, i) => voice(b, { freq: mtof(n), dur: 0.28, gain: 0.12, when: at(i * 0.14) })); },
  gacha: (b) => {
    for (let i = 0; i < 7; i++) {
      voice(b, { freq: mtof(72 + i * 2), dur: 0.12, gain: 0.075, when: at(i * 0.055), preset: 'musicbox' });
      hit(b, { dur: 0.05, gain: 0.03, hp: 5000, when: at(i * 0.055) });
    }
    voice(b, { freq: mtof(84), dur: 0.5, gain: 0.08, when: at(0.42), preset: 'musicbox' });
  },
  gacha_ur: (b) => {
    [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => voice(b, { freq: mtof(n), dur: 0.28, gain: 0.1, when: at(i * 0.06), preset: 'musicbox' }));
    hit(b, { dur: 0.5, gain: 0.05, hp: 3000, when: at(0.3) });
    duck();
  },
  unlock: (b) => { [67, 71, 74, 79].forEach((n, i) => voice(b, { freq: mtof(n), dur: 0.18, gain: 0.1, when: at(i * 0.09), preset: 'harp' })); },
  potion: (b) => {
    voice(b, { freq: 420, dur: 0.09, gain: 0.09, glide: 1.6 });
    voice(b, { freq: 880, dur: 0.12, gain: 0.07, when: at(0.09) });
    hit(b, { dur: 0.08, gain: 0.03, hp: 3000, when: at(0.02) });
  },
  error: (b) => { voice(b, { freq: 180, dur: 0.12, gain: 0.09, type: 'square', glide: 0.8 }); },
  page: (b) => { hit(b, { dur: 0.06, gain: 0.05, hp: 4200 }); },
};

export function sfx(name) {
  if (!ensureCtx()) return;
  if (muted) return;
  if (ctx.state === 'suspended') ctx.resume();
  const fn = SFX[name] || SFX.click;
  fn(sfxBus);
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
    if (document.hidden) {
      if (ctx.state === 'running') ctx.suspend();
    } else {
      if (ctx.state === 'suspended') ctx.resume();
      // 같은 곡은 유지하고, 예약 커서만 지금으로 되돌린다 (밀린 마디 몰아 울림 금지)
      if (bgm.track) {
        bgm.nextBar = ctx.currentTime + 0.05;
        if (!bgm.timer) pump();
      }
    }
  });
}

/* ---------------- QA 훅 (§4.5) ---------------- */
window.__audioDebug = {
  onsets: () => DEBUG.onsets.slice(-64),
  active: () => bgm.nodes.size,
  activeTracks: () => (bgm.track && bgm.timer ? 1 : 0),
  token: () => bgm.token,
  want: () => bgm.want,
  future: () => {
    if (!ctx) return 0;
    let n = 0;
    for (const p of DEBUG.onsets.slice(-64)) if (p.t - ctx.currentTime > MAX_AHEAD) n += 1;
    return n;
  },
  state: () => audioState(),
};
