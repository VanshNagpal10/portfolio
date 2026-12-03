/**
 * Tiny animation toolkit: eased tweens, waits and damped springs, all driven
 * from the engine's render loop so every motion shares one clock.
 */

export type Ease = (t: number) => number;

export const ease = {
  linear: (t: number) => t,
  inQuad: (t: number) => t * t,
  outQuad: (t: number) => 1 - (1 - t) * (1 - t),
  inOutQuad: (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  inCubic: (t: number) => t * t * t,
  outCubic: (t: number) => 1 - Math.pow(1 - t, 3),
  inOutCubic: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outQuart: (t: number) => 1 - Math.pow(1 - t, 4),
  inOutQuart: (t: number) => (t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2),
  outBack: (t: number) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
} satisfies Record<string, Ease>;

export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Frame-rate independent exponential smoothing factor. */
export const damp = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

type Tween = {
  elapsed: number;
  delay: number;
  duration: number;
  ease: Ease;
  update: (k: number) => void;
  resolve: () => void;
};

export type SpringOptions = {
  from: number;
  stiffness?: number;
  damping?: number;
  mass?: number;
  precision?: number;
  maxTime?: number;
  onUpdate?: (value: number, velocity: number) => void;
};

/**
 * Damped spring with a persistent value, so a target can be changed mid-flight
 * without a pop. Used for the lid hinge and the hover lift on rack discs.
 */
export class Spring {
  value: number;
  velocity = 0;
  target: number;
  private readonly stiffness: number;
  private readonly damping: number;
  private readonly mass: number;
  private readonly precision: number;
  private readonly maxTime: number;
  private readonly onUpdate?: (value: number, velocity: number) => void;
  private pending: (() => void) | null = null;
  private elapsed = 0;

  constructor(opts: SpringOptions) {
    this.value = opts.from;
    this.target = opts.from;
    this.stiffness = opts.stiffness ?? 120;
    this.damping = opts.damping ?? 14;
    this.mass = opts.mass ?? 1;
    this.precision = opts.precision ?? 0.0015;
    this.maxTime = opts.maxTime ?? 5;
    this.onUpdate = opts.onUpdate;
    this.onUpdate?.(this.value, 0);
  }

  /** Retarget the spring. Resolves once it settles on the new target. */
  setTarget(target: number): Promise<void> {
    this.target = target;
    this.elapsed = 0;
    const previous = this.pending;
    this.pending = null;
    previous?.();
    return new Promise((resolve) => {
      this.pending = resolve;
    });
  }

  update(dt: number) {
    const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      const accel = (-this.stiffness * (this.value - this.target) - this.damping * this.velocity) / this.mass;
      this.velocity += accel * h;
      this.value += this.velocity * h;
    }
    this.elapsed += dt;
    const settled =
      Math.abs(this.value - this.target) < this.precision && Math.abs(this.velocity) < this.precision * 12;
    if (settled || this.elapsed > this.maxTime) {
      this.value = this.target;
      this.velocity = 0;
    }
    this.onUpdate?.(this.value, this.velocity);
    if (settled || this.elapsed > this.maxTime) {
      const resolve = this.pending;
      this.pending = null;
      resolve?.();
    }
  }

  cancel() {
    const resolve = this.pending;
    this.pending = null;
    resolve?.();
  }
}

export class Ticker {
  private tweens = new Set<Tween>();
  private springs = new Set<Spring>();

  update(dt: number) {
    for (const tw of [...this.tweens]) {
      tw.elapsed += dt;
      const local = tw.elapsed - tw.delay;
      if (local < 0) continue;
      const k = tw.duration <= 0 ? 1 : clamp(local / tw.duration, 0, 1);
      tw.update(tw.ease(k));
      if (k >= 1) {
        this.tweens.delete(tw);
        tw.resolve();
      }
    }
    for (const sp of [...this.springs]) {
      sp.update(dt);
    }
  }

  /** Eased tween from 0 → 1. Resolves when finished. */
  tween(opts: { duration: number; delay?: number; ease?: Ease; update: (k: number) => void }): Promise<void> {
    return new Promise((resolve) => {
      this.tweens.add({
        elapsed: 0,
        delay: opts.delay ?? 0,
        duration: opts.duration,
        ease: opts.ease ?? ease.inOutCubic,
        update: opts.update,
        resolve,
      });
    });
  }

  wait(seconds: number): Promise<void> {
    return this.tween({ duration: seconds, ease: ease.linear, update: () => {} });
  }

  track<T extends Spring>(spring: T): T {
    this.springs.add(spring);
    return spring;
  }

  untrack(spring: Spring) {
    this.springs.delete(spring);
  }

  /** Resolve every pending tween and spring immediately (used on teardown). */
  flush() {
    for (const tw of [...this.tweens]) {
      tw.update(tw.ease(1));
      this.tweens.delete(tw);
      tw.resolve();
    }
    for (const sp of [...this.springs]) {
      sp.cancel();
    }
  }
}
