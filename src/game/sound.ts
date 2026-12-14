/**
 * Tiny synthesized sound kit (Web Audio, no audio files to download).
 * The AudioContext is created on the first user gesture, as browsers require.
 */

type Kit = {
  ctx: AudioContext;
  master: GainNode;
  engineGain: GainNode;
  engineOsc: OscillatorNode;
  engineSub: OscillatorNode;
  engineFilter: BiquadFilterNode;
  skidGain: GainNode;
  skidFilter: BiquadFilterNode;
  noise: AudioBuffer;
};

let kit: Kit | null = null;
let muted = false;
const MASTER = 0.7;

function makeNoise(ctx: AudioContext, seconds: number) {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

/** Create (or resume) the audio graph. Call from a user gesture. */
export function unlockAudio() {
  if (typeof window === "undefined") return;
  if (kit) {
    if (kit.ctx.state === "suspended" && !document.hidden) void kit.ctx.resume();
    return;
  }
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return;
  const ctx = new Ctx();
  const master = ctx.createGain();
  master.gain.value = muted ? 0 : MASTER;
  master.connect(ctx.destination);

  // Engine: a sawtooth plus a square an octave down, through a low-pass filter.
  const engineFilter = ctx.createBiquadFilter();
  engineFilter.type = "lowpass";
  engineFilter.frequency.value = 500;
  engineFilter.Q.value = 2;
  const engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  engineFilter.connect(engineGain).connect(master);
  const engineOsc = ctx.createOscillator();
  engineOsc.type = "sawtooth";
  engineOsc.frequency.value = 55;
  const engineSub = ctx.createOscillator();
  engineSub.type = "square";
  engineSub.frequency.value = 27.5;
  const subGain = ctx.createGain();
  subGain.gain.value = 0.5;
  engineOsc.connect(engineFilter);
  engineSub.connect(subGain).connect(engineFilter);
  engineOsc.start();
  engineSub.start();

  // Tyre screech: looping noise through a narrow band-pass.
  const noise = makeNoise(ctx, 2);
  const skidSrc = ctx.createBufferSource();
  skidSrc.buffer = noise;
  skidSrc.loop = true;
  const skidFilter = ctx.createBiquadFilter();
  skidFilter.type = "bandpass";
  skidFilter.frequency.value = 1700;
  skidFilter.Q.value = 6;
  const skidGain = ctx.createGain();
  skidGain.gain.value = 0;
  skidSrc.connect(skidFilter).connect(skidGain).connect(master);
  skidSrc.start();

  kit = { ctx, master, engineGain, engineOsc, engineSub, engineFilter, skidGain, skidFilter, noise };
}

export function setMuted(m: boolean) {
  muted = m;
  if (kit) kit.master.gain.setTargetAtTime(m ? 0 : MASTER, kit.ctx.currentTime, 0.05);
}

export function suspendAudio(hidden: boolean) {
  if (!kit) return;
  if (hidden) void kit.ctx.suspend();
  else void kit.ctx.resume();
}

/** Per-frame engine update. `on` = player is in the car and the game is running. */
export function updateEngine(on: boolean, speed: number, throttle: number) {
  if (!kit) return;
  const t = kit.ctx.currentTime;
  const s = Math.abs(speed);
  const rev = 48 + s * 6.5 + Math.max(throttle, 0) * 14;
  kit.engineOsc.frequency.setTargetAtTime(rev, t, 0.08);
  kit.engineSub.frequency.setTargetAtTime(rev / 2, t, 0.08);
  kit.engineFilter.frequency.setTargetAtTime(380 + s * 55 + Math.abs(throttle) * 250, t, 0.1);
  kit.engineGain.gain.setTargetAtTime(on ? 0.05 + Math.min(s / 13, 1) * 0.035 + Math.abs(throttle) * 0.02 : 0, t, 0.12);
}

/** Per-frame tyre screech from sideways slip speed (m/s). */
export function updateSkid(slip: number) {
  if (!kit) return;
  const t = kit.ctx.currentTime;
  const k = Math.max(0, Math.min((slip - 2) / 6, 1));
  kit.skidGain.gain.setTargetAtTime(k * 0.11, t, 0.06);
  kit.skidFilter.frequency.setTargetAtTime(1500 + k * 600, t, 0.1);
}

/** Short "pew" for a blaster shot. */
export function playShot() {
  if (!kit || muted) return;
  const { ctx, master } = kit;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = "triangle";
  const f0 = 1000 + Math.random() * 300;
  osc.frequency.setValueAtTime(f0, t);
  osc.frequency.exponentialRampToValueAtTime(170, t + 0.12);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.09, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + 0.15);
}

/** Low thump for getting in or out of the car. */
export function playDoor() {
  if (!kit || muted) return;
  const { ctx, master } = kit;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(140, t);
  osc.frequency.exponentialRampToValueAtTime(55, t + 0.14);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.22, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + 0.2);
}

/** Two soft notes when a stop's panel opens. */
export function playChime() {
  if (!kit || muted) return;
  const { ctx, master } = kit;
  const t = ctx.currentTime;
  [660, 990].forEach((f, i) => {
    const start = t + i * 0.09;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.value = f;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(0.07, start + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, start + 0.45);
    osc.connect(g).connect(master);
    osc.start(start);
    osc.stop(start + 0.5);
  });
}

function tone(freq: number, start: number, dur: number, vol: number, type: OscillatorType = "sine") {
  if (!kit) return;
  const { ctx, master } = kit;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(vol, start + 0.015);
  g.gain.exponentialRampToValueAtTime(0.001, start + dur);
  osc.connect(g).connect(master);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}

/** Countdown beep: low for 3-2-1, high for GO. */
export function playBeep(go: boolean) {
  if (!kit || muted) return;
  tone(go ? 880 : 440, kit.ctx.currentTime, go ? 0.5 : 0.22, 0.1, "square");
}

/** Target hit: a bright ding (higher for gold targets and long combos). */
export function playHit(gold: boolean, combo: number) {
  if (!kit || muted) return;
  const t = kit.ctx.currentTime;
  const base = gold ? 1320 : 990 + Math.min(combo, 6) * 40;
  tone(base, t, 0.25, 0.09, "triangle");
  tone(base * 1.5, t + 0.05, 0.3, 0.05, "sine");
}

/** Little rising fanfare for finishing a race or a round. */
export function playFanfare(good: boolean) {
  if (!kit || muted) return;
  const t = kit.ctx.currentTime;
  const notes = good ? [523, 659, 784, 1047] : [523, 494, 440];
  notes.forEach((f, i) => tone(f, t + i * 0.13, 0.35, 0.08, "triangle"));
}

/** Soft footstep: a short filtered noise tap. */
export function playStep(run: boolean) {
  if (!kit || muted) return;
  const { ctx, master, noise } = kit;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const f = ctx.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = 500 + Math.random() * 250;
  const g = ctx.createGain();
  g.gain.setValueAtTime(run ? 0.12 : 0.08, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
  src.connect(f).connect(g).connect(master);
  src.start(t, Math.random() * 1.5, 0.08);
}

/** Little "hup" for a jump. */
export function playJump() {
  if (!kit || muted) return;
  const { ctx, master } = kit;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(260, t);
  osc.frequency.exponentialRampToValueAtTime(520, t + 0.12);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.08, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + 0.18);
}
