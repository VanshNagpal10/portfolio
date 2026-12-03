/**
 * Procedural Web Audio foley. Every sound is synthesised from noise bursts and
 * short tones, so the page ships with zero audio files.
 *
 * Custom samples are optional and drop-in: put /public/audio/<name>.mp3 or
 * <name>.wav on disk (latch, hinge, lidClose, sleeve, slide, spindle, button,
 * eject, screenOn) and it replaces the procedural sound for that name.
 * /public/audio/manifest.json is only needed to point a name at a different
 * filename or format, e.g. { "latch": "brass-snap.ogg" }.
 */

export type FoleyName =
  | "latch"
  | "hinge"
  | "lidClose"
  | "sleeve"
  | "slide"
  | "spindle"
  | "button"
  | "eject"
  | "screenOn";

const MANIFEST_URL = "/audio/manifest.json";
const FOLEY_NAMES: FoleyName[] = [
  "latch",
  "hinge",
  "lidClose",
  "sleeve",
  "slide",
  "spindle",
  "button",
  "eject",
  "screenOn",
];

type NoiseOpts = {
  at?: number;
  dur: number;
  gain: number;
  type: BiquadFilterType;
  freq: number;
  freqEnd?: number;
  q?: number;
  attack?: number;
};

type ToneOpts = {
  at?: number;
  freq: number;
  freqEnd?: number;
  dur: number;
  gain: number;
  type?: OscillatorType;
  attack?: number;
};

export class Foley {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private samples: Partial<Record<FoleyName, AudioBuffer>> = {};
  private whir: { gain: GainNode; filter: BiquadFilterNode } | null = null;
  private enabled = true;
  private volume = 0.8;
  private loading = false;

  /** Create / resume the audio context. Must be called from a user gesture. */
  unlock() {
    if (typeof window === "undefined") return;
    const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return;
      }
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? this.volume : 0;
      const limiter = this.ctx.createDynamicsCompressor();
      limiter.threshold.value = -10;
      limiter.ratio.value = 6;
      this.master.connect(limiter).connect(this.ctx.destination);
      this.noise = this.makeNoise(this.ctx);
      void this.loadManifest();
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(enabled ? this.volume : 0, this.ctx.currentTime, 0.02);
    }
  }

  setVolume(volume: number) {
    this.volume = Math.min(1, Math.max(0, volume));
    if (this.ctx && this.master && this.enabled) {
      this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    }
  }

  /** Disc spin whir, 0..1. */
  setSpin(amount: number) {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.noise) return;
    if (!this.whir) {
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.Q.value = 1.6;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(filter).connect(gain).connect(this.master);
      src.start();
      this.whir = { gain, filter };
    }
    const a = Math.min(1, Math.max(0, amount));
    this.whir.gain.gain.setTargetAtTime(a * 0.028, ctx.currentTime, 0.08);
    this.whir.filter.frequency.setTargetAtTime(380 + a * 320, ctx.currentTime, 0.08);
  }

  play(name: FoleyName) {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.enabled || ctx.state !== "running") return;
    const sample = this.samples[name];
    if (sample) {
      const src = ctx.createBufferSource();
      src.buffer = sample;
      src.connect(this.master);
      src.start();
      return;
    }
    switch (name) {
      case "latch":
        this.noiseBurst({ dur: 0.02, gain: 0.3, type: "bandpass", freq: 3200, q: 1.2 });
        this.tone({ freq: 1900, dur: 0.05, gain: 0.08, type: "triangle" });
        this.noiseBurst({ at: 0.085, dur: 0.035, gain: 0.42, type: "highpass", freq: 2500 });
        this.tone({ at: 0.085, freq: 2450, dur: 0.14, gain: 0.07 });
        this.tone({ at: 0.085, freq: 3670, dur: 0.1, gain: 0.04 });
        this.tone({ at: 0.085, freq: 620, dur: 0.06, gain: 0.1, type: "square" });
        break;
      case "hinge":
        this.noiseBurst({ dur: 0.75, gain: 0.07, type: "bandpass", freq: 420, freqEnd: 1500, q: 0.9, attack: 0.25 });
        this.tone({ freq: 88, freqEnd: 132, dur: 0.7, gain: 0.03, type: "sawtooth", attack: 0.2 });
        break;
      case "lidClose":
        this.tone({ freq: 72, freqEnd: 46, dur: 0.18, gain: 0.42 });
        this.noiseBurst({ dur: 0.08, gain: 0.22, type: "lowpass", freq: 520 });
        break;
      case "sleeve":
        this.noiseBurst({ dur: 0.2, gain: 0.06, type: "bandpass", freq: 2600, freqEnd: 1900, q: 0.7, attack: 0.03 });
        break;
      case "slide":
        this.noiseBurst({ dur: 0.55, gain: 0.035, type: "bandpass", freq: 700, freqEnd: 1900, q: 0.8, attack: 0.2 });
        break;
      case "spindle":
        this.noiseBurst({ dur: 0.012, gain: 0.3, type: "highpass", freq: 3000 });
        this.tone({ freq: 1150, dur: 0.03, gain: 0.12, type: "triangle" });
        this.noiseBurst({ at: 0.06, dur: 0.01, gain: 0.16, type: "highpass", freq: 3500 });
        this.tone({ at: 0.06, freq: 820, dur: 0.035, gain: 0.07, type: "triangle" });
        break;
      case "button":
        this.noiseBurst({ dur: 0.008, gain: 0.2, type: "bandpass", freq: 4200, q: 2 });
        this.tone({ freq: 1500, dur: 0.022, gain: 0.06 });
        this.noiseBurst({ at: 0.05, dur: 0.006, gain: 0.1, type: "bandpass", freq: 5200, q: 2 });
        break;
      case "eject":
        this.tone({ freq: 900, dur: 0.04, gain: 0.08, type: "triangle" });
        this.noiseBurst({ dur: 0.03, gain: 0.16, type: "highpass", freq: 2800 });
        this.noiseBurst({ at: 0.1, dur: 0.25, gain: 0.05, type: "bandpass", freq: 1800, q: 0.8, attack: 0.05 });
        break;
      case "screenOn":
        this.tone({ freq: 660, dur: 0.35, gain: 0.03, attack: 0.05 });
        this.tone({ freq: 990, dur: 0.3, gain: 0.02, attack: 0.08 });
        this.tone({ freq: 1320, dur: 0.22, gain: 0.012, attack: 0.1 });
        break;
    }
  }

  dispose() {
    if (this.ctx) void this.ctx.close();
    this.ctx = null;
    this.master = null;
    this.whir = null;
  }

  /* ------------------------------------------------------------ synthesis */

  private makeNoise(ctx: AudioContext) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  private noiseBurst(o: NoiseOpts) {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.noise) return;
    const t0 = ctx.currentTime + (o.at ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = o.type;
    filter.Q.value = o.q ?? 0.9;
    filter.frequency.setValueAtTime(o.freq, t0);
    if (o.freqEnd) filter.frequency.exponentialRampToValueAtTime(o.freqEnd, t0 + o.dur);
    const gain = ctx.createGain();
    const attack = o.attack ?? 0.002;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(o.gain, t0 + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(attack + 0.005, o.dur));
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t0, Math.random() * 1.5);
    src.stop(t0 + o.dur + 0.05);
  }

  private tone(o: ToneOpts) {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const t0 = ctx.currentTime + (o.at ?? 0);
    const osc = ctx.createOscillator();
    osc.type = o.type ?? "sine";
    osc.frequency.setValueAtTime(o.freq, t0);
    if (o.freqEnd) osc.frequency.exponentialRampToValueAtTime(o.freqEnd, t0 + o.dur);
    const gain = ctx.createGain();
    const attack = o.attack ?? 0.002;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(o.gain, t0 + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(attack + 0.005, o.dur));
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + o.dur + 0.05);
  }

  private async loadManifest() {
    if (this.loading || !this.ctx) return;
    this.loading = true;
    const ctx = this.ctx;
    let manifest: Record<string, string> = {};
    try {
      const res = await fetch(MANIFEST_URL, { cache: "no-store" });
      if (res.ok) manifest = (await res.json()) as Record<string, string>;
    } catch {
      // No manifest: fall back to conventional names.
    }
    const decode = async (name: FoleyName, url: string) => {
      try {
        const audio = await fetch(url);
        if (!audio.ok || !ctx) return false;
        this.samples[name] = await ctx.decodeAudioData(await audio.arrayBuffer());
        return true;
      } catch {
        return false;
      }
    };
    await Promise.all([
      // Explicit manifest entries win and may use any filename or format.
      ...Object.entries(manifest).map(async ([name, file]) => {
        if (file && typeof file === "string") await decode(name as FoleyName, `/audio/${file}`);
      }),
      // Drop-in samples: /public/audio/<name>.mp3 or .wav, no manifest edit needed.
      ...FOLEY_NAMES.filter((name) => !manifest[name]).map(async (name) => {
        for (const ext of ["mp3", "wav"]) {
          try {
            const head = await fetch(`/audio/${name}.${ext}`, { method: "HEAD", cache: "no-store" });
            if (head.ok && (await decode(name, `/audio/${name}.${ext}`))) return;
          } catch {
            // Try the next extension.
          }
        }
      }),
    ]);
  }
}
