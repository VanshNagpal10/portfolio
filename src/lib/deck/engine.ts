import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import type { Project } from "@/lib/projects";
import { createStore, type Store } from "@/lib/store";
import { Foley } from "@/lib/audio/foley";
import { Ticker, Spring, ease, clamp, lerp, damp } from "./anim";
import * as M from "./models";
import * as tex from "./textures";
import { ScreenRenderer } from "./screen";

/**
 * The suitcase deck engine: owns the WebGL scene, the state machine
 * (closed → standby → loading → playing/paused → ejecting) and every
 * interaction. React only reads the snapshot store and calls commands.
 */

export type DeckPhase = "closed" | "opening" | "standby" | "loading" | "playing" | "paused" | "ejecting" | "closing";

export type DeckSnapshot = {
  phase: DeckPhase;
  lidOpen: boolean;
  loadedId: string | null;
  pendingId: string | null;
  hoveredId: string | null;
  playing: boolean;
  progress: number;
  slideIndex: number;
  slideCount: number;
  hasVideo: boolean;
  volume: number;
  knobMode: "volume" | "scrub";
  soundOn: boolean;
  screenView: boolean;
};

type HitKind = "latch" | "disc" | "button" | "knob" | "screen" | "block";
type Hit = { object: THREE.Object3D; kind: HitKind; id?: string };
type PickResult = { hit: Hit; point: THREE.Vector3; uv: THREE.Vector2 | null } | null;
type DiscState = {
  disc: M.Disc;
  slot: M.RackSlot;
  hover: Spring;
  state: "rack" | "moving" | "dragging" | "platter";
};

type PresetKey = "closed" | "standby" | "playing" | "screen";
type BoundsKind = "closed" | "open" | "screen";
type Preset = { az: number; el: number; bounds: BoundsKind; marginX: number };

const FOV = 30;
const SPIN_SPEED = 2.6;
const LED_OFF = new THREE.Color(0x0b0c0f);
const LED_BLUE = new THREE.Color(0x388ee9);
const LED_AMBER = new THREE.Color(0xf5a524);

/**
 * Camera presets. Distance and target are not hand-tuned: fitCamera() frames
 * the relevant bounds (closed deck, open deck + rack, or just the lid screen)
 * for the current aspect ratio, so the stage holds up from ultrawide to phone.
 */
const PRESETS: Record<PresetKey, Preset> = {
  closed: { az: 0.5, el: 0.46, bounds: "closed", marginX: 0.94 },
  standby: { az: 0.42, el: 0.4, bounds: "open", marginX: 0.94 },
  playing: { az: 0.32, el: 0.34, bounds: "open", marginX: 0.96 },
  screen: { az: 0.04, el: 0.24, bounds: "screen", marginX: 0.8 },
};

/** Vertical band of the stage the hardware may occupy (leaves room for the HUD). */
const VIEW_Y_MIN = -0.7;
const VIEW_Y_MAX = 0.88;
const UP = new THREE.Vector3(0, 1, 0);

const RACK_WIDE = { x: -5.95, z: 0.35, rot: 0.16 };
const RACK_NARROW = { x: 0, z: 3.3, rot: 0 };

const P0 = new THREE.Vector3();
const P1 = new THREE.Vector3();
const P2 = new THREE.Vector3();
const Q0 = new THREE.Quaternion();
const Q1 = new THREE.Quaternion();
const Q2 = new THREE.Quaternion();
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const FLAT = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));

function bezier(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, t: number, out: THREE.Vector3) {
  const u = 1 - t;
  out.set(
    u * u * a.x + 2 * u * t * b.x + t * t * c.x,
    u * u * a.y + 2 * u * t * b.y + t * t * c.y,
    u * u * a.z + 2 * u * t * b.z + t * t * c.z,
  );
  return out;
}

async function prepareFonts() {
  if (typeof document === "undefined") return;
  try {
    await Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 1500))]);
  } catch {
    // Fall back to system fonts.
  }
  const probe = (family: string) => {
    const el = document.createElement("span");
    el.style.fontFamily = family;
    el.style.position = "absolute";
    el.style.opacity = "0";
    el.style.pointerEvents = "none";
    document.body.appendChild(el);
    const resolved = getComputedStyle(el).fontFamily;
    el.remove();
    return resolved;
  };
  tex.setCanvasFonts({
    mono: probe("var(--font-mono), ui-monospace, Menlo, Consolas, monospace"),
    sans: probe("var(--font-sans), system-ui, sans-serif"),
  });
}

export async function createDeckEngine(
  canvas: HTMLCanvasElement,
  opts: { projects: Project[]; reducedMotion?: boolean },
): Promise<DeckEngine> {
  await prepareFonts();
  return new DeckEngine(canvas, opts);
}

export class DeckEngine {
  readonly store: Store<DeckSnapshot>;
  readonly projects: Project[];

  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200);
  private readonly ticker = new Ticker();
  private readonly foley = new Foley();
  private readonly screen = new ScreenRenderer();
  private readonly mats = M.createMaterials();
  private readonly chassis: M.Chassis;
  private readonly interior: M.Interior;
  private readonly rack: M.Rack;
  private readonly discs: DiscState[] = [];
  private readonly hits: Hit[] = [];
  private readonly hitObjects: THREE.Object3D[] = [];
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly reducedMotion: boolean;

  private readonly cam = { az: 0.5, el: 0.46, dist: 14, tx: -3.3, ty: 0.75, tz: 0.1 };
  private camTarget = { az: 0.5, el: 0.46, dist: 14, tx: -3.3, ty: 0.75, tz: 0.1 };
  private presetKey: PresetKey = "closed";
  private fitDist = 14;
  private zoom = 1;
  private narrow = false;
  private laidOut = false;
  private parallax = { x: 0, y: 0, tx: 0, ty: 0 };

  private readonly lidSpring: Spring;
  private lidOpen = false;
  private lidMoving = false;
  private desiredOpen = false;
  private loadedId: string | null = null;
  private desiredId: string | null = null;
  private discBusy: "insert" | "eject" | null = null;
  private looping = false;
  private playing = false;
  private spinWanted = false;
  private spin = 0;
  private spinAngle = 0;
  private armAngle = M.ARM.restAngle;
  private armLift = 0.045;
  private armTracking = false;
  private thudPlayed = true;
  private screenPower = 0;
  private volume = 0.8;
  private knobMode: "volume" | "scrub" = "volume";
  private soundOn = true;
  private screenView = false;
  private readonly flash: Partial<Record<M.ButtonId, number>> = {};

  private pointer: {
    id: number;
    x: number;
    y: number;
    startX: number;
    startY: number;
    moved: boolean;
    mode: "idle" | "orbit" | "button" | "knob" | "disc" | "latch" | "screen";
    hit: PickResult;
  } | null = null;
  private knobDrag: { startY: number; startX: number; start: number; moved: boolean } | null = null;
  private dragging: DiscState | null = null;
  private dragGrabY = 0;
  private cursor = "";
  private tooltip: HTMLElement | null = null;

  private video: HTMLVideoElement | null = null;
  private videoToken = 0;

  private raf = 0;
  private last = 0;
  private time = 0;
  private progressTimer = 0;
  private disposed = false;
  private observer: ResizeObserver | null = null;

  constructor(canvas: HTMLCanvasElement, opts: { projects: Project[]; reducedMotion?: boolean }) {
    this.canvas = canvas;
    this.projects = opts.projects;
    this.reducedMotion = opts.reducedMotion ?? false;
    this.store = createStore<DeckSnapshot>({
      phase: "closed",
      lidOpen: false,
      loadedId: null,
      pendingId: null,
      hoveredId: null,
      playing: false,
      progress: 0,
      slideIndex: 0,
      slideCount: 0,
      hasVideo: false,
      volume: this.volume,
      knobMode: this.knobMode,
      soundOn: this.soundOn,
      screenView: false,
    });

    /* ---- renderer ---- */
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    tex.setTextureAnisotropy(this.renderer.capabilities.getMaxAnisotropy());

    /* ---- stage ---- */
    this.scene.background = new THREE.Color(0x08090c);
    this.scene.fog = new THREE.Fog(0x08090c, 18, 52);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.38;
    pmrem.dispose();

    this.scene.add(new THREE.HemisphereLight(0x93a8c9, 0x0b0806, 0.45));
    const key = new THREE.DirectionalLight(0xfff0da, 1.5);
    key.position.set(5.5, 9.5, 6.5);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -11;
    key.shadow.camera.right = 7;
    key.shadow.camera.top = 7;
    key.shadow.camera.bottom = -7;
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 40;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.03;
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x9dc2ff, 1.15);
    rim.position.set(-7, 5, -6);
    this.scene.add(rim);
    const pool = new THREE.SpotLight(0xffe8cc, 100, 46, 0.52, 0.95, 1.5);
    pool.position.set(-2.5, 12, 3.5);
    pool.target.position.set(-3, 0, 0);
    this.scene.add(pool, pool.target);

    const table = new THREE.Mesh(
      new THREE.PlaneGeometry(140, 140),
      new THREE.MeshStandardMaterial({ color: 0x0b0c10, roughness: 0.82, metalness: 0.12 }),
    );
    table.rotation.x = -Math.PI / 2;
    table.receiveShadow = true;
    const dots = new THREE.Mesh(
      new THREE.PlaneGeometry(64, 64),
      new THREE.MeshBasicMaterial({
        map: tex.dotGridTexture(128),
        alphaMap: tex.radialFadeTexture(),
        transparent: true,
        opacity: 0.2,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    dots.rotation.x = -Math.PI / 2;
    dots.position.set(-3, 0.003, 0.5);
    this.scene.add(table, dots);

    /* ---- hardware ---- */
    const screenMaterial = new THREE.MeshBasicMaterial({
      map: this.screen.texture,
      toneMapped: false,
      color: 0x000000,
    });
    this.chassis = M.buildChassis(this.mats, screenMaterial);
    this.interior = M.buildInterior(this.mats);
    this.chassis.base.add(this.interior.group);
    this.scene.add(this.chassis.root);

    this.rack = M.buildRack(this.projects, this.mats);
    this.scene.add(this.rack.root);

    this.rack.slots.forEach((slot) => {
      const disc = M.buildDisc(slot.project, this.mats);
      this.scene.add(disc.group);
      const hover = this.ticker.track(
        new Spring({ from: 0, stiffness: 150, damping: 17, precision: 0.002 }),
      );
      this.discs.push({ disc, slot, hover, state: "rack" });
      this.hits.push({ object: disc.top, kind: "disc", id: slot.project.id });
      for (const h of slot.hits) this.hits.push({ object: h, kind: "disc", id: slot.project.id });
    });

    this.hits.push({ object: this.chassis.latchHit, kind: "latch" });
    this.hits.push({ object: this.chassis.screen, kind: "screen" });
    this.hits.push({ object: this.interior.knobHit, kind: "knob" });
    for (const b of this.interior.buttons) this.hits.push({ object: b.cap, kind: "button", id: b.id });
    this.chassis.root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh && mesh.material === this.mats.leather) this.hits.push({ object: mesh, kind: "block" });
    });
    this.hitObjects = this.hits.map((h) => h.object);

    this.lidSpring = this.ticker.track(
      new Spring({
        from: 0,
        stiffness: 92,
        damping: 11,
        precision: 0.002,
        maxTime: 3.5,
        onUpdate: (value) => {
          // The hinge stops at the base: never let the spring overshoot past closed.
          this.chassis.lid.rotation.x = -Math.max(0, value);
          if (!this.desiredOpen && !this.thudPlayed && value < 0.035) {
            this.thudPlayed = true;
            this.foley.play("lidClose");
          }
        },
      }),
    );

    /* ---- listeners ---- */
    canvas.addEventListener("pointerdown", this.onPointerDown);
    canvas.addEventListener("pointermove", this.onPointerMove);
    canvas.addEventListener("pointerup", this.onPointerUp);
    canvas.addEventListener("pointercancel", this.onPointerUp);
    canvas.addEventListener("pointerleave", this.onPointerLeave);
    canvas.addEventListener("wheel", this.onWheel, { passive: false });
    this.observer = new ResizeObserver(() => this.resize());
    if (canvas.parentElement) this.observer.observe(canvas.parentElement);

    this.resize();
    this.cam.az = this.camTarget.az;
    this.cam.el = this.camTarget.el;
    this.cam.dist = this.camTarget.dist;
    this.cam.tx = this.camTarget.tx;
    this.cam.ty = this.camTarget.ty;
    this.cam.tz = this.camTarget.tz;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  /* ------------------------------------------------------------- commands */

  readonly commands = {
    openDeck: () => {
      this.foley.unlock();
      this.desiredOpen = true;
      void this.runLoop();
    },
    closeDeck: () => {
      this.foley.unlock();
      this.desiredOpen = false;
      this.desiredId = null;
      void this.runLoop();
    },
    toggleLid: () => {
      if (this.desiredOpen) this.commands.closeDeck();
      else this.commands.openDeck();
    },
    loadDisc: (id: string) => {
      this.foley.unlock();
      if (!this.projects.some((p) => p.id === id)) return;
      this.leaveScreenView();
      this.desiredId = id;
      void this.runLoop();
    },
    eject: () => {
      this.foley.unlock();
      this.leaveScreenView();
      this.desiredId = null;
      void this.runLoop();
    },
    togglePlay: () => {
      this.foley.unlock();
      if (!this.loadedId) {
        if (this.projects[0]) this.commands.loadDisc(this.projects[0].id);
        return;
      }
      this.setPlaying(!this.playing);
    },
    next: () => this.step(1),
    prev: () => this.step(-1),
    nextSlide: () => {
      if (this.screen.mode !== "media" || this.screen.hasVideo) return;
      this.screen.nextSlide();
      this.syncProgress(true);
    },
    prevSlide: () => {
      if (this.screen.mode !== "media" || this.screen.hasVideo) return;
      this.screen.prevSlide();
      this.syncProgress(true);
    },
    seek: (p: number) => {
      this.screen.seek(p);
      this.screen.showOsd("scrub", p, "SCRUB");
      this.syncProgress(true);
    },
    setVolume: (v: number) => {
      this.volume = clamp(v, 0, 1);
      this.foley.setVolume(this.volume);
      if (this.video) this.video.volume = this.volume;
      this.screen.showOsd("volume", this.volume, "VOLUME");
      this.store.set({ volume: this.volume });
    },
    toggleKnobMode: () => {
      this.foley.unlock();
      this.foley.play("button");
      this.knobMode = this.knobMode === "volume" ? "scrub" : "volume";
      this.screen.showOsd(
        "mode",
        this.knobMode === "volume" ? this.volume : this.screen.progress,
        this.knobMode === "volume" ? "VOLUME" : "SCRUB",
      );
      this.store.set({ knobMode: this.knobMode });
    },
    setSoundOn: (on: boolean) => {
      this.soundOn = on;
      if (on) this.foley.unlock();
      this.foley.setEnabled(on);
      if (this.video) this.video.muted = !on;
      this.store.set({ soundOn: on });
    },
    toggleSound: () => this.commands.setSoundOn(!this.soundOn),
    setScreenView: (on: boolean) => {
      this.screenView = on;
      this.store.set({ screenView: on });
      this.applyPreset(true);
    },
    toggleScreenView: () => this.commands.setScreenView(!this.screenView),
    pressButton: (id: M.ButtonId) => this.fireButton(id),
  };

  /** Screen view is a close-up; any disc change returns to the full stage. */
  private leaveScreenView() {
    if (this.screenView) this.commands.setScreenView(false);
  }

  setTooltipElement(el: HTMLElement | null) {
    this.tooltip = el;
  }

  /* ------------------------------------------------------------ sequencing */

  private async runLoop() {
    if (this.looping) return;
    this.looping = true;
    try {
      for (let guard = 0; guard < 24; guard++) {
        const wantDisc = this.desiredId;
        const haveDisc = this.loadedId;
        if (wantDisc !== haveDisc) {
          if (haveDisc) {
            await this.ejectDisc();
            continue;
          }
          if (wantDisc) {
            if (!this.lidOpen) await this.setLid(true);
            await this.insertDisc(wantDisc);
            continue;
          }
        }
        const wantLid = this.desiredOpen || this.loadedId !== null;
        if (wantLid !== this.lidOpen) {
          await this.setLid(wantLid);
          continue;
        }
        break;
      }
    } finally {
      this.looping = false;
      this.refresh();
    }
  }

  private async setLid(open: boolean) {
    this.lidMoving = true;
    this.refresh();
    if (open) {
      this.foley.play("latch");
      await this.ticker.tween({
        duration: 0.18,
        ease: ease.outBack,
        update: (k) => {
          this.chassis.latchArm.rotation.x = k * 1.15;
        },
      });
      this.foley.play("hinge");
      this.screen.setMode("standby");
      await this.lidSpring.setTarget(M.LID_OPEN_ANGLE);
      this.foley.play("screenOn");
    } else {
      this.screen.setMode("off");
      this.foley.play("hinge");
      this.thudPlayed = false;
      await this.lidSpring.setTarget(0);
      await this.ticker.tween({
        duration: 0.16,
        ease: ease.outCubic,
        update: (k) => {
          this.chassis.latchArm.rotation.x = (1 - k) * 1.15;
        },
      });
      this.foley.play("latch");
    }
    this.lidOpen = open;
    this.lidMoving = false;
    this.refresh();
  }

  private async insertDisc(id: string) {
    const st = this.discs.find((d) => d.disc.project.id === id);
    if (!st) return;
    const project = st.disc.project;
    this.discBusy = "insert";
    st.state = "moving";
    st.hover.setTarget(0);
    this.refresh();

    this.screen.setProject(project);
    this.screen.setMode("loading");
    this.startVideo(project);

    const obj = st.disc.group;
    const from = obj.position.clone();
    const fromQ = obj.quaternion.clone();
    const hoverPos = new THREE.Vector3(M.PLATTER.x, M.DISC_SEAT_Y + 0.55, M.PLATTER.z);
    const seatPos = new THREE.Vector3(M.PLATTER.x, M.DISC_SEAT_Y, M.PLATTER.z);
    const near = Math.hypot(from.x - M.PLATTER.x, from.z - M.PLATTER.z) < 1.8;

    if (!near) {
      st.slot.hover.getWorldPosition(P0);
      st.slot.hover.getWorldQuaternion(Q0);
      const lift = P0.clone();
      const liftQ = Q0.clone();
      this.foley.play("sleeve");
      await this.ticker.tween({
        duration: 0.34,
        ease: ease.outCubic,
        update: (k) => {
          obj.position.lerpVectors(from, lift, k);
          obj.quaternion.slerpQuaternions(fromQ, liftQ, k);
        },
      });
      const mid = lift.clone().lerp(hoverPos, 0.5);
      mid.y = Math.max(lift.y, hoverPos.y) + 0.9;
      this.foley.play("slide");
      await this.ticker.tween({
        duration: 0.66,
        ease: ease.inOutCubic,
        update: (k) => {
          bezier(lift, mid, hoverPos, k, obj.position);
          obj.quaternion.slerpQuaternions(liftQ, FLAT, k);
        },
      });
    } else {
      await this.ticker.tween({
        duration: 0.3,
        ease: ease.outCubic,
        update: (k) => {
          obj.position.lerpVectors(from, hoverPos, k);
          obj.quaternion.slerpQuaternions(fromQ, FLAT, k);
        },
      });
    }

    await this.ticker.wait(0.06);
    this.foley.play("spindle");
    await this.ticker.tween({
      duration: 0.2,
      ease: ease.inCubic,
      update: (k) => {
        obj.position.lerpVectors(hoverPos, seatPos, k);
      },
    });

    this.loadedId = id;
    st.state = "platter";
    this.spinAngle = 0;
    this.spinWanted = true;
    await this.ticker.tween({
      duration: 0.16,
      ease: ease.outQuad,
      update: (k) => {
        obj.position.y = M.DISC_SEAT_Y + Math.sin(k * Math.PI) * 0.016;
      },
    });

    await this.swingArm(true);
    this.discBusy = null;
    this.setPlaying(true);
    this.refresh();
  }

  private async ejectDisc() {
    const id = this.loadedId;
    if (!id) return;
    const st = this.discs.find((d) => d.disc.project.id === id);
    if (!st) return;
    this.discBusy = "eject";
    this.setPlaying(false);
    this.screen.setEjecting(true);
    this.screen.setMode("loading");
    this.refresh();

    await this.swingArm(false);
    await this.ticker.wait(0.2);

    const obj = st.disc.group;
    st.state = "moving";
    const from = obj.position.clone();
    const fromQ = obj.quaternion.clone();
    const up = new THREE.Vector3(M.PLATTER.x, M.DISC_SEAT_Y + 0.5, M.PLATTER.z);
    this.foley.play("eject");
    await this.ticker.tween({
      duration: 0.24,
      ease: ease.outCubic,
      update: (k) => {
        obj.position.lerpVectors(from, up, k);
        obj.quaternion.slerpQuaternions(fromQ, FLAT, k);
      },
    });

    st.slot.hover.getWorldPosition(P0);
    st.slot.hover.getWorldQuaternion(Q0);
    const approach = P0.clone();
    const approachQ = Q0.clone();
    const mid = up.clone().lerp(approach, 0.5);
    mid.y = Math.max(up.y, approach.y) + 0.9;
    this.foley.play("slide");
    await this.ticker.tween({
      duration: 0.6,
      ease: ease.inOutCubic,
      update: (k) => {
        bezier(up, mid, approach, k, obj.position);
        obj.quaternion.slerpQuaternions(FLAT, approachQ, k);
      },
    });

    st.slot.rest.getWorldPosition(P1);
    st.slot.rest.getWorldQuaternion(Q1);
    const home = P1.clone();
    const homeQ = Q1.clone();
    this.foley.play("sleeve");
    await this.ticker.tween({
      duration: 0.3,
      ease: ease.outCubic,
      update: (k) => {
        obj.position.lerpVectors(approach, home, k);
        obj.quaternion.slerpQuaternions(approachQ, homeQ, k);
      },
    });

    st.state = "rack";
    this.loadedId = null;
    this.stopVideo();
    this.screen.setProject(null);
    this.screen.setMode("standby");
    this.discBusy = null;
    this.store.set({ progress: 0, slideIndex: 0 });
    this.refresh();
  }

  private async swingArm(toPlay: boolean) {
    this.armTracking = false;
    const fromAngle = this.armAngle;
    const toAngle = toPlay ? M.armAngleForRadius(0.8) : M.ARM.restAngle;
    const fromLift = this.armLift;
    await this.ticker.tween({
      duration: toPlay ? 0.55 : 0.42,
      ease: ease.inOutCubic,
      update: (k) => {
        this.armAngle = lerp(fromAngle, toAngle, k);
        this.armLift = lerp(fromLift, 0.045, Math.min(1, k * 3));
      },
    });
    if (toPlay) {
      await this.ticker.tween({
        duration: 0.16,
        ease: ease.outCubic,
        update: (k) => {
          this.armLift = lerp(0.045, 0, k);
        },
      });
      this.armTracking = true;
    }
  }

  private setPlaying(playing: boolean) {
    if (!this.loadedId) return;
    this.playing = playing;
    this.spinWanted = playing;
    this.screen.setMode("media");
    this.screen.setPlaying(playing);
    if (this.video) {
      if (playing) void this.video.play().catch(() => {});
      else this.video.pause();
    }
    this.store.set({ playing });
    this.refresh();
  }

  private step(direction: 1 | -1) {
    this.foley.unlock();
    const ids = this.projects.map((p) => p.id);
    const current = this.desiredId ?? this.loadedId;
    if (!current) {
      this.commands.loadDisc(direction > 0 ? ids[0] : ids[ids.length - 1]);
      return;
    }
    const index = ids.indexOf(current);
    this.commands.loadDisc(ids[(index + direction + ids.length) % ids.length]);
  }

  private fireButton(id: M.ButtonId) {
    this.foley.unlock();
    this.foley.play("button");
    this.pressVisual(id, true);
    void this.ticker.wait(0.09).then(() => this.pressVisual(id, false));
    this.flash[id] = this.time;
    switch (id) {
      case "open":
        this.commands.toggleLid();
        break;
      case "eject":
        this.commands.eject();
        break;
      case "prev":
        this.commands.prev();
        break;
      case "play":
        this.commands.togglePlay();
        break;
      case "next":
        this.commands.next();
        break;
    }
  }

  private pressVisual(id: M.ButtonId, down: boolean) {
    const button = this.interior.buttons.find((b) => b.id === id);
    if (!button) return;
    const from = button.cap.position.y;
    const to = button.restY - (down ? 0.042 : 0);
    void this.ticker.tween({
      duration: 0.05,
      ease: ease.outQuad,
      update: (k) => {
        button.cap.position.y = lerp(from, to, k);
      },
    });
  }

  /* ----------------------------------------------------------------- video */

  private startVideo(project: Project) {
    this.stopVideo();
    const token = ++this.videoToken;
    if (!project.video) {
      this.store.set({ hasVideo: false });
      return;
    }
    const video = document.createElement("video");
    video.src = project.video;
    video.loop = true;
    video.playsInline = true;
    video.preload = "auto";
    video.crossOrigin = "anonymous";
    video.volume = this.volume;
    video.muted = !this.soundOn;
    video.setAttribute("aria-hidden", "true");
    video.className = "deck-video";
    this.canvas.parentElement?.appendChild(video);
    const ready = () => {
      if (token !== this.videoToken) return;
      this.video = video;
      this.screen.setVideo(video);
      this.store.set({ hasVideo: true });
      if (this.playing) void video.play().catch(() => {});
    };
    video.addEventListener("canplay", ready, { once: true });
    video.addEventListener(
      "error",
      () => {
        if (token !== this.videoToken) return;
        this.screen.setVideo(null);
        this.store.set({ hasVideo: false });
      },
      { once: true },
    );
    video.load();
  }

  private stopVideo() {
    this.videoToken++;
    if (this.video) {
      this.video.pause();
      this.video.removeAttribute("src");
      this.video.load();
      this.video.remove();
      this.video = null;
    }
    this.screen.setVideo(null);
    this.store.set({ hasVideo: false });
  }

  /* ---------------------------------------------------------------- camera */

  /** World-space points the camera must keep in frame for a preset. */
  private boundsPoints(kind: BoundsKind): THREE.Vector3[] {
    const pts: THREE.Vector3[] = [];
    const { W, D } = M.DIM;
    if (kind === "screen") {
      const halfW = M.SCREEN.w / 2 + 0.16;
      const halfH = M.SCREEN.h / 2 + 0.16;
      const a = -M.LID_OPEN_ANGLE;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const y = 0.1;
          const z = D / 2 + sz * halfH;
          pts.push(new THREE.Vector3(sx * halfW, M.BASE_TOP + y * cos - z * sin, -D / 2 + y * sin + z * cos));
        }
      }
      return pts;
    }
    const top = kind === "closed" ? M.BASE_TOP + M.DIM.lidH + 0.05 : 4.15;
    for (const x of [-W / 2 - 0.05, W / 2 + 0.12]) {
      for (const y of [0, top]) {
        for (const z of [-D / 2 - 0.1, D / 2 + 0.22]) pts.push(new THREE.Vector3(x, y, z));
      }
    }
    if (kind === "open") {
      for (const x of [-W / 2, W / 2]) pts.push(new THREE.Vector3(x, 4.05, -3.1));
    }
    const layout = this.narrow ? RACK_NARROW : RACK_WIDE;
    const cos = Math.cos(layout.rot);
    const sin = Math.sin(layout.rot);
    const hw = this.rack.width / 2 + 0.05;
    for (const lx of [-hw, hw]) {
      for (const ly of [0, 2.45]) {
        for (const lz of [-0.62, 0.55]) {
          pts.push(new THREE.Vector3(layout.x + lx * cos + lz * sin, ly, layout.z - lx * sin + lz * cos));
        }
      }
    }
    return pts;
  }

  /** Solve for the camera target and distance that frame a preset's bounds. */
  private fitCamera(p: Preset) {
    const t = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const aspect = this.camera.aspect;
    const dir = new THREE.Vector3(Math.sin(p.az) * Math.cos(p.el), Math.sin(p.el), Math.cos(p.az) * Math.cos(p.el));
    const forward = dir.clone().negate();
    const right = new THREE.Vector3().crossVectors(forward, UP).normalize();
    const up = new THREE.Vector3().crossVectors(right, forward).normalize();
    const pts = this.boundsPoints(p.bounds);
    const target = new THREE.Vector3();
    for (const q of pts) target.add(q);
    target.multiplyScalar(1 / pts.length);
    const v = new THREE.Vector3();
    const camPos = new THREE.Vector3();
    let dist = 12;
    for (let i = 0; i < 12; i++) {
      camPos.copy(target).addScaledVector(dir, dist);
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      let depthSum = 0;
      for (const q of pts) {
        v.copy(q).sub(camPos);
        const depth = Math.max(0.1, v.dot(forward));
        const x = v.dot(right) / (depth * t * aspect);
        const y = v.dot(up) / (depth * t);
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
        depthSum += depth;
      }
      const depthAvg = depthSum / pts.length;
      const cx = (minX + maxX) / 2;
      const cy = (minY + maxY) / 2 - (VIEW_Y_MIN + VIEW_Y_MAX) / 2;
      target.addScaledVector(right, cx * depthAvg * t * aspect).addScaledVector(up, cy * depthAvg * t);
      const need = Math.max((maxX - minX) / (2 * p.marginX), (maxY - minY) / (VIEW_Y_MAX - VIEW_Y_MIN));
      dist *= clamp(need, 0.5, 2);
    }
    return { target, dist };
  }

  private applyPreset(force = false) {
    const key: PresetKey = this.screenView
      ? "screen"
      : !this.lidOpen && !this.lidMoving
        ? "closed"
        : this.loadedId
          ? "playing"
          : "standby";
    if (key === this.presetKey && !force) return;
    this.presetKey = key;
    this.zoom = 1;
    const p = PRESETS[key];
    const fit = this.fitCamera(p);
    this.fitDist = fit.dist;
    this.camTarget.az = p.az;
    this.camTarget.el = p.el;
    this.camTarget.tx = fit.target.x;
    this.camTarget.ty = fit.target.y;
    this.camTarget.tz = fit.target.z;
    this.camTarget.dist = fit.dist;
  }

  private layoutRack(animate: boolean) {
    const target = this.narrow ? RACK_NARROW : RACK_WIDE;
    const root = this.rack.root;
    if (!animate) {
      root.position.set(target.x, 0, target.z);
      root.rotation.y = target.rot;
      return;
    }
    const fromX = root.position.x;
    const fromZ = root.position.z;
    const fromR = root.rotation.y;
    void this.ticker.tween({
      duration: 0.6,
      ease: ease.inOutCubic,
      update: (k) => {
        root.position.set(lerp(fromX, target.x, k), 0, lerp(fromZ, target.z, k));
        root.rotation.y = lerp(fromR, target.rot, k);
      },
    });
  }

  private resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const w = Math.max(1, parent.clientWidth);
    const h = Math.max(1, parent.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const narrow = this.camera.aspect < 0.85;
    if (narrow !== this.narrow || !this.laidOut) {
      this.narrow = narrow;
      this.laidOut = true;
      this.layoutRack(this.time > 0);
    }
    this.applyPreset(true);
  }

  /* ----------------------------------------------------------------- input */

  private setRay(clientX: number, clientY: number) {
    const rect = this.canvas.getBoundingClientRect();
    this.ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.camera);
  }

  private pick(clientX: number, clientY: number): PickResult {
    this.setRay(clientX, clientY);
    const hits = this.raycaster.intersectObjects(this.hitObjects, false);
    for (const hit of hits) {
      const entry = this.hits.find((h) => h.object === hit.object);
      if (!entry) continue;
      if (entry.kind === "block") return null;
      return { hit: entry, point: hit.point, uv: hit.uv ?? null };
    }
    return null;
  }

  private discById(id: string | undefined) {
    return id ? this.discs.find((d) => d.disc.project.id === id) ?? null : null;
  }

  private readonly onPointerDown = (e: PointerEvent) => {
    this.foley.unlock();
    this.canvas.setPointerCapture(e.pointerId);
    const hit = this.pick(e.clientX, e.clientY);
    const mode = !hit
      ? "orbit"
      : hit.hit.kind === "button"
        ? "button"
        : hit.hit.kind === "knob"
          ? "knob"
          : hit.hit.kind === "disc"
            ? "disc"
            : hit.hit.kind === "latch"
              ? "latch"
              : hit.hit.kind === "screen"
                ? "screen"
                : "orbit";
    this.pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, moved: false, mode, hit };
    if (mode === "orbit") {
      this.setCursor("grabbing");
      return;
    }
    if (mode === "button" && hit) this.pressVisual(hit.hit.id as M.ButtonId, true);
    if (mode === "knob") {
      this.knobDrag = {
        startY: e.clientY,
        startX: e.clientX,
        start: this.knobMode === "volume" ? this.volume : this.screen.progress,
        moved: false,
      };
      this.setCursor("grabbing");
    }
  };

  private readonly onPointerMove = (e: PointerEvent) => {
    const rect = this.canvas.getBoundingClientRect();
    this.parallax.tx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.parallax.ty = ((e.clientY - rect.top) / rect.height) * 2 - 1;

    const p = this.pointer;
    if (!p || p.id !== e.pointerId) {
      this.hover(e.clientX, e.clientY);
      return;
    }
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (Math.hypot(e.clientX - p.startX, e.clientY - p.startY) > 6) p.moved = true;

    if (p.mode === "orbit") {
      const base = PRESETS[this.presetKey];
      this.camTarget.az = clamp(this.camTarget.az - dx * 0.0045, base.az - 0.8, base.az + 0.8);
      this.camTarget.el = clamp(this.camTarget.el + dy * 0.0035, 0.06, 1.15);
    } else if (p.mode === "knob") {
      this.dragKnob(e);
    } else if (p.mode === "disc" && p.moved && !this.dragging && p.hit) {
      this.beginDiscDrag(p.hit.hit.id);
    }
    if (this.dragging) this.updateDiscDrag(e);
  };

  private readonly onPointerUp = (e: PointerEvent) => {
    const p = this.pointer;
    if (!p || p.id !== e.pointerId) return;
    this.pointer = null;
    if (this.canvas.hasPointerCapture(e.pointerId)) this.canvas.releasePointerCapture(e.pointerId);
    const hit = this.pick(e.clientX, e.clientY);
    const same = (a: PickResult, b: PickResult) => !!a && !!b && a.hit.object === b.hit.object;

    switch (p.mode) {
      case "button":
        if (p.hit) this.pressVisual(p.hit.hit.id as M.ButtonId, false);
        if (same(p.hit, hit) && p.hit) this.fireButton(p.hit.hit.id as M.ButtonId);
        break;
      case "knob":
        if (this.knobDrag && !this.knobDrag.moved) this.commands.toggleKnobMode();
        this.knobDrag = null;
        break;
      case "disc":
        if (this.dragging) this.endDiscDrag(e);
        else if (same(p.hit, hit) && p.hit) this.clickDisc(p.hit.hit.id as string);
        break;
      case "latch":
        if (!p.moved) this.commands.toggleLid();
        break;
      case "screen":
        if (!p.moved && hit && hit.hit.kind === "screen" && hit.uv) this.clickScreen(hit.uv);
        break;
      default:
        break;
    }
    this.setCursor("");
    this.hover(e.clientX, e.clientY);
  };

  private readonly onPointerLeave = () => {
    if (this.pointer) return;
    this.parallax.tx = 0;
    this.parallax.ty = 0;
    this.clearHover();
  };

  private readonly onWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.zoom = clamp(this.zoom * Math.exp(e.deltaY * 0.0011), 0.5, 1.7);
    this.camTarget.dist = this.fitDist * this.zoom;
  };

  private setCursor(cursor: string) {
    if (cursor === this.cursor) return;
    this.cursor = cursor;
    this.canvas.style.cursor = cursor;
  }

  private clearHover() {
    if (this.store.get().hoveredId === null) return;
    this.store.set({ hoveredId: null });
    for (const st of this.discs) if (st.hover.target !== 0) st.hover.setTarget(0);
  }

  private hover(clientX: number, clientY: number) {
    const hit = this.pick(clientX, clientY);
    let hovered: string | null = null;
    let cursor = "";
    if (hit) {
      const kind = hit.hit.kind;
      if (kind === "disc") {
        const st = this.discById(hit.hit.id);
        if (st?.state === "rack") {
          hovered = st.disc.project.id;
          cursor = "pointer";
        } else if (st?.state === "platter") {
          cursor = "pointer";
        }
      } else if (kind === "latch" || kind === "button") {
        cursor = "pointer";
      } else if (kind === "knob") {
        cursor = "grab";
      } else if (kind === "screen" && this.screen.mode === "media") {
        cursor = "pointer";
      }
    }
    this.setCursor(cursor);
    if (hovered !== this.store.get().hoveredId) {
      this.store.set({ hoveredId: hovered });
      for (const st of this.discs) {
        const want = st.disc.project.id === hovered ? 1 : 0;
        if (st.hover.target !== want) st.hover.setTarget(want);
      }
      if (hovered) this.foley.play("sleeve");
    }
  }

  private dragKnob(e: PointerEvent) {
    const drag = this.knobDrag;
    if (!drag) return;
    const delta = drag.startY - e.clientY + (e.clientX - drag.startX) * 0.5;
    if (Math.abs(delta) > 4) drag.moved = true;
    if (!drag.moved) return;
    if (this.knobMode === "volume") this.commands.setVolume(drag.start + delta * 0.005);
    else this.commands.seek(drag.start + delta * 0.004);
  }

  private clickDisc(id: string) {
    const st = this.discById(id);
    if (!st) return;
    if (st.state === "platter") this.commands.togglePlay();
    else if (st.state === "rack") this.commands.loadDisc(id);
  }

  private clickScreen(uv: THREE.Vector2) {
    if (this.screen.mode !== "media") return;
    if (this.screen.hasVideo) {
      this.commands.togglePlay();
      return;
    }
    if (uv.x < 0.28) this.commands.prevSlide();
    else if (uv.x > 0.72) this.commands.nextSlide();
    else this.commands.togglePlay();
  }

  private beginDiscDrag(id: string | undefined) {
    const st = this.discById(id);
    if (!st || st.state !== "rack") return;
    this.dragging = st;
    this.dragGrabY = st.disc.group.position.y;
    st.state = "dragging";
    st.hover.setTarget(0);
    this.store.set({ hoveredId: null });
    this.foley.play("sleeve");
    this.setCursor("grabbing");
  }

  private updateDiscDrag(e: PointerEvent) {
    const st = this.dragging;
    if (!st) return;
    this.setRay(e.clientX, e.clientY);
    const ray = this.raycaster.ray;
    // Over the deck the disc rides just above the platter; elsewhere it stays at grab height.
    const hoverY = M.DISC_SEAT_Y + 0.5;
    const hit = ray.intersectPlane(new THREE.Plane(UP, -hoverY), P2);
    const overDeck = !!hit && Math.abs(P2.x) < M.DIM.W / 2 + 0.3 && Math.abs(P2.z) < M.DIM.D / 2 + 0.3;
    if (!overDeck && !ray.intersectPlane(new THREE.Plane(UP, -this.dragGrabY), P2)) return;
    P2.x = clamp(P2.x, -11, 5);
    P2.z = clamp(P2.z, -5, 6);
    st.disc.group.position.lerp(P2, 0.45);
    st.disc.group.quaternion.slerp(FLAT, 0.22);
  }

  private endDiscDrag(e: PointerEvent) {
    const st = this.dragging;
    this.dragging = null;
    if (!st) return;
    this.setRay(e.clientX, e.clientY);
    const centre = new THREE.Vector3(M.PLATTER.x, M.DISC_SEAT_Y, M.PLATTER.z);
    const onPlatter = this.raycaster.ray.distanceToPoint(centre) < 1.5;
    if (onPlatter) {
      this.commands.loadDisc(st.disc.project.id);
      return;
    }
    st.state = "moving";
    const obj = st.disc.group;
    const from = obj.position.clone();
    const fromQ = obj.quaternion.clone();
    st.slot.rest.getWorldPosition(P0);
    st.slot.rest.getWorldQuaternion(Q0);
    const home = P0.clone();
    const homeQ = Q0.clone();
    void this.ticker
      .tween({
        duration: 0.5,
        ease: ease.outCubic,
        update: (k) => {
          obj.position.lerpVectors(from, home, k);
          obj.quaternion.slerpQuaternions(fromQ, homeQ, k);
        },
      })
      .then(() => {
        if (st.state === "moving") st.state = "rack";
      });
  }

  /* ------------------------------------------------------------- per frame */

  private refresh() {
    const phase: DeckPhase = this.lidMoving
      ? this.desiredOpen
        ? "opening"
        : "closing"
      : this.discBusy === "insert"
        ? "loading"
        : this.discBusy === "eject"
          ? "ejecting"
          : !this.lidOpen
            ? "closed"
            : this.loadedId
              ? this.playing
                ? "playing"
                : "paused"
              : "standby";
    this.store.set({
      phase,
      lidOpen: this.lidOpen,
      loadedId: this.loadedId,
      pendingId: this.desiredId,
      playing: this.playing,
      slideCount: this.screen.slideCount,
      hasVideo: this.screen.hasVideo,
    });
    this.applyPreset();
  }

  private syncProgress(force = false) {
    const p = this.screen.progress;
    const s = this.store.get();
    if (force || Math.abs(p - s.progress) > 0.004 || this.screen.slideIndex !== s.slideIndex) {
      this.store.set({ progress: p, slideIndex: this.screen.slideIndex, slideCount: this.screen.slideCount });
    }
  }

  private readonly frame = (now: number) => {
    if (this.disposed) return;
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.time += dt;
    this.ticker.update(dt);

    /* discs */
    this.rack.root.updateMatrixWorld(true);
    for (const st of this.discs) {
      if (st.state === "rack") {
        const h = st.hover.value;
        st.slot.rest.getWorldPosition(P0);
        st.slot.rest.getWorldQuaternion(Q0);
        st.slot.hover.getWorldPosition(P1);
        st.slot.hover.getWorldQuaternion(Q1);
        st.disc.group.position.lerpVectors(P0, P1, h);
        st.disc.group.quaternion.slerpQuaternions(Q0, Q1, h);
      } else if (st.state === "platter") {
        st.disc.group.position.set(M.PLATTER.x, M.DISC_SEAT_Y, M.PLATTER.z);
        Q2.setFromAxisAngle(Z_AXIS, this.spinAngle);
        st.disc.group.quaternion.copy(FLAT).multiply(Q2);
      }
    }

    /* spin */
    const target = this.spinWanted ? SPIN_SPEED : 0;
    this.spin += (target - this.spin) * damp(this.spinWanted ? 1.7 : 4, dt);
    this.spinAngle += this.spin * dt;
    this.foley.setSpin(this.spin / SPIN_SPEED);

    /* tonearm */
    if (this.armTracking) {
      const radius = lerp(0.8, 0.42, this.screen.progress);
      this.armAngle += (M.armAngleForRadius(radius) - this.armAngle) * damp(4, dt);
    }
    this.interior.armGroup.rotation.y = -this.armAngle;
    this.interior.armGroup.position.y = M.ARM.y - M.PLATE_Y + this.armLift;

    /* knob */
    const knobValue = this.knobMode === "volume" ? this.volume : this.screen.progress;
    this.interior.knob.rotation.y += (-(knobValue - 0.5) * 4.4 - this.interior.knob.rotation.y) * damp(14, dt);

    /* leds */
    for (const b of this.interior.buttons) {
      let color = LED_OFF;
      if (b.id === "play") color = this.playing ? LED_BLUE : this.loadedId ? LED_AMBER : LED_OFF;
      else if (b.id === "open") color = this.lidOpen ? LED_BLUE : LED_OFF;
      else if (b.id === "eject") color = this.discBusy ? LED_AMBER : LED_OFF;
      else if (this.time - (this.flash[b.id] ?? -9) < 0.28) color = LED_BLUE;
      if (!b.ledMaterial.color.equals(color)) b.ledMaterial.color.copy(color);
    }
    const lens = this.playing ? LED_BLUE : LED_OFF;
    if (!this.interior.lensMaterial.color.equals(lens)) this.interior.lensMaterial.color.copy(lens);

    /* screen */
    const powerTarget = this.screen.mode === "off" ? 0 : 1;
    this.screenPower += (powerTarget - this.screenPower) * damp(7, dt);
    if (Math.abs(powerTarget - this.screenPower) < 0.002) this.screenPower = powerTarget;
    this.chassis.screenMaterial.color.setScalar(this.screenPower);
    this.chassis.overlayMaterial.opacity = this.screenPower;
    this.screen.update(dt);
    this.progressTimer += dt;
    if (this.progressTimer > 0.15 && this.loadedId) {
      this.progressTimer = 0;
      this.syncProgress();
    }

    /* camera */
    const k = damp(3.4, dt);
    this.cam.az += (this.camTarget.az - this.cam.az) * k;
    this.cam.el += (this.camTarget.el - this.cam.el) * k;
    this.cam.dist += (this.camTarget.dist - this.cam.dist) * k;
    this.cam.tx += (this.camTarget.tx - this.cam.tx) * k;
    this.cam.ty += (this.camTarget.ty - this.cam.ty) * k;
    this.cam.tz += (this.camTarget.tz - this.cam.tz) * k;
    this.parallax.x += (this.parallax.tx - this.parallax.x) * damp(2.2, dt);
    this.parallax.y += (this.parallax.ty - this.parallax.y) * damp(2.2, dt);
    const f = this.reducedMotion ? 0 : 1;
    const az = this.cam.az + (Math.sin(this.time * 0.23) * 0.016 + this.parallax.x * 0.028) * f;
    const el = this.cam.el + (Math.sin(this.time * 0.31 + 1.3) * 0.011 - this.parallax.y * 0.018) * f;
    const dist = this.cam.dist * (1 + Math.sin(this.time * 0.19) * 0.006 * f);
    this.camera.position.set(
      this.cam.tx + dist * Math.sin(az) * Math.cos(el),
      this.cam.ty + dist * Math.sin(el),
      this.cam.tz + dist * Math.cos(az) * Math.cos(el),
    );
    this.camera.lookAt(this.cam.tx, this.cam.ty, this.cam.tz);

    this.updateTooltip();
    this.renderer.render(this.scene, this.camera);
    this.raf = requestAnimationFrame(this.frame);
  };

  private updateTooltip() {
    const el = this.tooltip;
    if (!el) return;
    const hovered = this.store.get().hoveredId;
    const st = this.discById(hovered ?? undefined);
    if (!st || st.state !== "rack") return;
    P0.copy(st.disc.group.position);
    P0.y += 1.05;
    P0.project(this.camera);
    const rect = this.canvas.getBoundingClientRect();
    const x = (P0.x * 0.5 + 0.5) * rect.width;
    const y = (-P0.y * 0.5 + 0.5) * rect.height;
    el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`;
  }

  /* -------------------------------------------------------------- teardown */

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.observer?.disconnect();
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    this.canvas.removeEventListener("pointermove", this.onPointerMove);
    this.canvas.removeEventListener("pointerup", this.onPointerUp);
    this.canvas.removeEventListener("pointercancel", this.onPointerUp);
    this.canvas.removeEventListener("pointerleave", this.onPointerLeave);
    this.canvas.removeEventListener("wheel", this.onWheel);
    this.ticker.flush();
    this.foley.dispose();
    this.stopVideo();
    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry?.dispose();
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of materials) {
        for (const value of Object.values(material)) {
          const maybe = value as THREE.Texture | null;
          if (maybe && maybe.isTexture) maybe.dispose();
        }
        material.dispose();
      }
    });
    this.screen.texture.dispose();
    this.renderer.dispose();
    this.tooltip = null;
  }
}
