/**
 * Synthetic Retro Audio Engine for iPod tactile interactions.
 * Uses vanilla Web Audio API so it runs immediately with zero dependencies and no missing file errors.
 */

let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;
let isAudioMuted = false;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {
      // Ignore autoplay lock until a valid user gesture occurs
    });
  }
  return audioCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }
  const length = Math.max(1, Math.floor(ctx.sampleRate * 0.015));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    // Rapid exponential taper on white noise for a crisp mechanical transient
    const env = Math.exp((-i / length) * 4.5);
    data[i] = (Math.random() * 2 - 1) * env;
  }
  noiseBuffer = buffer;
  return buffer;
}

/**
 * Unlocks / resumes the shared Web Audio context on user gestures (e.g. pointerdown/keydown).
 */
export function ensureAudioUnlocked(): void {
  getAudioContext();
}

export function toggleAudioMute(): boolean {
  isAudioMuted = !isAudioMuted;
  return isAudioMuted;
}

export function isMuted(): boolean {
  return isAudioMuted;
}

/**
 * Plays an authentic Apple iPod Classic piezoelectric click-wheel detent sound.
 * Combines a bandpass-filtered transient snap with a short polycarbonate resonance impulse.
 */
export function playWheelClick(velocity = 1) {
  if (isAudioMuted) return;
  try {
    const ctx = getAudioContext();
    if (!ctx || ctx.state !== "running") return;

    const now = ctx.currentTime;
    const jitter = 0.96 + Math.random() * 0.08;
    const speedBoost = Math.min(1.18, 1 + Math.max(0, velocity - 1) * 0.02);

    // 1. Crisp piezoelectric ceramic transient snap (~2.9 kHz bandpass noise burst)
    const noise = ctx.createBufferSource();
    noise.buffer = getNoiseBuffer(ctx);

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = "bandpass";
    bandpass.frequency.setValueAtTime(2950 * jitter * speedBoost, now);
    bandpass.Q.setValueAtTime(3.2, now);

    const snapGain = ctx.createGain();
    snapGain.gain.setValueAtTime(0.24, now);
    snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.008);

    noise.connect(bandpass);
    bandpass.connect(snapGain);
    snapGain.connect(ctx.destination);

    noise.start(now);
    noise.stop(now + 0.012);

    // 2. Micro-enclosure tactile thump (damped 780Hz -> 220Hz pulse)
    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = "triangle";
    bodyOsc.frequency.setValueAtTime(780 * jitter, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(220, now + 0.007);

    bodyGain.gain.setValueAtTime(0.11, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.009);

    bodyOsc.connect(bodyGain);
    bodyGain.connect(ctx.destination);

    bodyOsc.start(now);
    bodyOsc.stop(now + 0.011);
  } catch {
    // Audio context may be restricted before user gesture
  }
}

/**
 * Plays a piezoelectric tick (classic iPod click wheel / UI detent sound).
 */
export function playClickTick() {
  playWheelClick(1);
}

/**
 * Plays a pleasant tactile confirmation chime (e.g. for copying email or selecting item).
 */
export function playConfirmChime() {
  if (isAudioMuted) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = "triangle";
    osc2.type = "sine";

    // Two-tone harmonic chime: 587Hz (D5) -> 880Hz (A5)
    osc1.frequency.setValueAtTime(587.33, now);
    osc1.frequency.setValueAtTime(880.0, now + 0.08);

    osc2.frequency.setValueAtTime(880.0, now);
    osc2.frequency.setValueAtTime(1174.66, now + 0.08);

    gain.gain.setValueAtTime(0.07, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.3);
    osc2.stop(now + 0.3);
  } catch {
    // Graceful fallback
  }
}
