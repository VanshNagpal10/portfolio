import * as THREE from "three";
import type { Project, Slide } from "@/lib/projects";
import { monoFont, sansFont } from "./textures";

/**
 * The in-lid display. Everything is drawn into one 2D canvas that becomes the
 * screen texture: standby OSD, the loading card, the demo video (when a project
 * ships one) and the interactive multi-slide showcase fallback.
 */

export type ScreenMode = "off" | "standby" | "loading" | "media";
export type OsdKind = "volume" | "scrub" | "mode";

const W = 1280;
const H = 720;
/** Texture resolution. All drawing stays in 1280×720 logical units. */
const PX = 1024;
const PY = 576;
const FG = "#F5F5F7";
const DIM = "#7A7F8A";
const BODY = "#C9CCD3";
const BLUE = "#388EE9";
const BG = "#06070A";
const SLIDE_SECONDS = 7;

export class ScreenRenderer {
  readonly canvas: HTMLCanvasElement;
  readonly texture: THREE.CanvasTexture;
  mode: ScreenMode = "off";
  project: Project | null = null;
  playing = false;
  slideIndex = 0;
  ejecting = false;

  private readonly ctx: CanvasRenderingContext2D;
  private slideClock = 0;
  private transition = 1;
  private fromIndex = 0;
  private direction = 1;
  private video: HTMLVideoElement | null = null;
  private osd: { kind: OsdKind; value: number; label: string; until: number } | null = null;
  private clock = 0;
  private accum = 0;
  private blink = false;
  private dirty = true;

  constructor() {
    this.canvas = document.createElement("canvas");
    this.canvas.width = PX;
    this.canvas.height = PY;
    const ctx = this.canvas.getContext("2d");
    if (!ctx) throw new Error("2D canvas unavailable");
    this.ctx = ctx;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
    this.draw();
  }

  get hasVideo() {
    return !!this.video && this.video.readyState >= 2;
  }

  get slideCount() {
    return this.project?.slides.length ?? 0;
  }

  get progress(): number {
    if (!this.project) return 0;
    if (this.hasVideo) {
      const d = this.video?.duration ?? 0;
      return d > 0 ? (this.video?.currentTime ?? 0) / d : 0;
    }
    const n = this.slideCount;
    return n > 0 ? (this.slideIndex + Math.min(1, this.slideClock / SLIDE_SECONDS)) / n : 0;
  }

  setMode(mode: ScreenMode) {
    if (this.mode === mode) return;
    this.mode = mode;
    this.dirty = true;
  }

  setProject(project: Project | null) {
    this.project = project;
    this.slideIndex = 0;
    this.slideClock = 0;
    this.transition = 1;
    this.fromIndex = 0;
    this.ejecting = false;
    this.dirty = true;
  }

  setEjecting(value: boolean) {
    this.ejecting = value;
    this.dirty = true;
  }

  setVideo(video: HTMLVideoElement | null) {
    this.video = video;
    this.dirty = true;
  }

  setPlaying(playing: boolean) {
    this.playing = playing;
    this.dirty = true;
  }

  nextSlide() {
    this.gotoSlide(this.slideIndex + 1, 1);
  }

  prevSlide() {
    this.gotoSlide(this.slideIndex - 1, -1);
  }

  seek(p: number) {
    const clamped = Math.min(1, Math.max(0, p));
    if (this.hasVideo && this.video) {
      const d = this.video.duration || 0;
      this.video.currentTime = clamped * d;
    } else if (this.slideCount > 0) {
      const exact = clamped * this.slideCount;
      const index = Math.min(this.slideCount - 1, Math.floor(exact));
      this.slideIndex = index;
      this.slideClock = (exact - index) * SLIDE_SECONDS;
      this.transition = 1;
    }
    this.dirty = true;
  }

  showOsd(kind: OsdKind, value: number, label: string) {
    this.osd = { kind, value, label, until: this.clock + 1.3 };
    this.dirty = true;
  }

  private gotoSlide(index: number, direction: number) {
    const n = this.slideCount;
    if (n === 0) return;
    this.fromIndex = this.slideIndex;
    this.slideIndex = (index + n) % n;
    this.direction = direction;
    this.transition = 0;
    this.slideClock = 0;
    this.dirty = true;
  }

  /** Advance clocks. Returns true when the canvas was redrawn. */
  update(dt: number): boolean {
    this.clock += dt;
    if (this.transition < 1) {
      this.transition = Math.min(1, this.transition + dt / 0.42);
      this.dirty = true;
    }
    if (this.mode === "media" && this.playing && !this.hasVideo && this.slideCount > 0) {
      this.slideClock += dt;
      if (this.slideClock >= SLIDE_SECONDS) this.gotoSlide(this.slideIndex + 1, 1);
      this.dirty = true;
    }
    if (this.mode === "media" && this.hasVideo && this.playing) this.dirty = true;
    if (this.mode === "loading") this.dirty = true;
    if (this.mode === "standby") {
      // Standby only animates a blinking cursor, so redraw on the blink alone.
      const blink = Math.floor(this.clock * 2) % 2 === 0;
      if (blink !== this.blink) {
        this.blink = blink;
        this.dirty = true;
      }
    }
    if (this.osd && this.clock > this.osd.until) {
      this.osd = null;
      this.dirty = true;
    }
    if (!this.dirty) return false;
    // Slides and OSDs only need ~12 fps; transitions and video run every frame.
    const smooth = this.transition < 1 || (this.hasVideo && this.playing);
    this.accum += dt;
    if (!smooth && this.accum < 0.08) return false;
    this.accum = 0;
    this.dirty = false;
    this.draw();
    this.texture.needsUpdate = true;
    return true;
  }

  /* --------------------------------------------------------------- drawing */

  private draw() {
    const ctx = this.ctx;
    ctx.setTransform(PX / W, 0, 0, PY / H, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, W, H);
    if (this.mode === "off") return;
    if (this.mode === "standby") this.drawStandby();
    else if (this.mode === "loading") this.drawLoading();
    else this.drawMedia();
  }

  private topBar(left: string, right: string) {
    const ctx = this.ctx;
    ctx.font = monoFont(26, 500);
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillStyle = DIM;
    ctx.fillText(left, 56, 58);
    ctx.textAlign = "right";
    ctx.fillText(right, W - 56, 58);
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.fillRect(56, 88, W - 112, 1);
  }

  private drawStandby() {
    const ctx = this.ctx;
    this.topBar("SUITCASE DECK · MODEL 06", "STANDBY");
    ctx.fillStyle = BLUE;
    ctx.beginPath();
    ctx.arc(W - 56 - ctx.measureText("STANDBY").width - 22, 58, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = FG;
    ctx.font = monoFont(132, 700);
    ctx.fillText("READY", W / 2, H / 2 + 6);
    ctx.font = monoFont(36, 500);
    ctx.fillStyle = DIM;
    const line = "// SELECT A DISC FROM THE RACK";
    ctx.fillText(line, W / 2, H / 2 + 78);
    if (Math.floor(this.clock * 2) % 2 === 0) {
      const w = ctx.measureText(line).width;
      ctx.fillStyle = BLUE;
      ctx.fillRect(W / 2 + w / 2 + 14, H / 2 + 46, 18, 36);
    }
    ctx.font = monoFont(26, 500);
    ctx.fillStyle = "rgba(122,127,138,0.8)";
    ctx.fillText("CLICK A DISC · ← → BROWSE · E EJECT", W / 2, H - 56);
  }

  private drawLoading() {
    const ctx = this.ctx;
    const project = this.project;
    this.topBar(this.ejecting ? "EJECTING" : "LOADING DISC", project ? `${project.track} / 06` : "");
    if (!project) return;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = FG;
    ctx.font = monoFont(190, 700);
    ctx.fillText(project.track, W / 2, H / 2 + 20);
    ctx.font = sansFont(54, 600);
    ctx.fillText(project.title, W / 2, H / 2 + 104);

    const barW = 520;
    const x = W / 2 - barW / 2;
    const y = H - 110;
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.fillRect(x, y, barW, 4);
    const t = this.ejecting ? 1 - (this.clock % 1) : this.clock % 1;
    ctx.fillStyle = BLUE;
    ctx.fillRect(x, y, barW * t, 4);
  }

  private drawMedia() {
    const ctx = this.ctx;
    const project = this.project;
    if (!project) {
      this.drawStandby();
      return;
    }
    if (this.hasVideo && this.video) {
      const vw = this.video.videoWidth;
      const vh = this.video.videoHeight;
      if (vw && vh) {
        const scale = Math.max(W / vw, H / vh);
        const dw = vw * scale;
        const dh = vh * scale;
        ctx.drawImage(this.video, (W - dw) / 2, (H - dh) / 2, dw, dh);
      }
    } else {
      this.drawSlides(project);
    }

    // Bottom transport bar.
    const g = ctx.createLinearGradient(0, H - 190, 0, H);
    g.addColorStop(0, "rgba(6,7,10,0)");
    g.addColorStop(1, "rgba(6,7,10,0.92)");
    ctx.fillStyle = g;
    ctx.fillRect(0, H - 190, W, 190);

    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillStyle = BLUE;
    if (this.playing) {
      ctx.beginPath();
      ctx.moveTo(60, H - 76);
      ctx.lineTo(88, H - 60);
      ctx.lineTo(60, H - 44);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillRect(60, H - 76, 9, 32);
      ctx.fillRect(78, H - 76, 9, 32);
    }
    ctx.font = monoFont(30, 600);
    ctx.fillStyle = FG;
    ctx.fillText(`${project.track} — ${project.title.toUpperCase()}`, 108, H - 59);

    ctx.textAlign = "right";
    ctx.font = monoFont(26, 500);
    ctx.fillStyle = DIM;
    const right = this.hasVideo ? this.videoTime() : `SLIDE ${this.slideIndex + 1} / ${this.slideCount}`;
    ctx.fillText(right, W - 56, H - 59);

    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.fillRect(56, H - 26, W - 112, 4);
    ctx.fillStyle = BLUE;
    ctx.fillRect(56, H - 26, (W - 112) * this.progress, 4);

    if (!this.playing) {
      ctx.fillStyle = "rgba(6,7,10,0.42)";
      ctx.fillRect(0, 0, W, H);
      const w = 252;
      const h = 68;
      const x = W - 56 - w;
      const y = 118;
      ctx.fillStyle = "rgba(10,11,14,0.94)";
      ctx.strokeStyle = "rgba(255,255,255,0.2)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 34);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = BLUE;
      ctx.fillRect(x + 30, y + 20, 9, 28);
      ctx.fillRect(x + 47, y + 20, 9, 28);
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.font = monoFont(28, 600);
      ctx.fillStyle = FG;
      ctx.fillText("PAUSED", x + 76, y + h / 2 + 1);
      ctx.textBaseline = "alphabetic";
    }

    this.drawOsd();
  }

  private videoTime() {
    const v = this.video;
    if (!v) return "";
    const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
    return `${fmt(v.currentTime)} / ${fmt(v.duration || 0)}`;
  }

  private drawOsd() {
    const osd = this.osd;
    if (!osd) return;
    const ctx = this.ctx;
    const w = 420;
    const h = 74;
    const x = 56;
    const y = 112;
    ctx.fillStyle = "rgba(10,11,14,0.9)";
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.stroke();
    ctx.font = monoFont(24, 500);
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = DIM;
    ctx.fillText(osd.label, x + 22, y + h / 2);
    const bx = x + 170;
    const bw = w - 170 - 24;
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.fillRect(bx, y + h / 2 - 3, bw, 6);
    ctx.fillStyle = BLUE;
    ctx.fillRect(bx, y + h / 2 - 3, bw * Math.min(1, Math.max(0, osd.value)), 6);
  }

  private drawSlides(project: Project) {
    const ctx = this.ctx;
    const k = this.transition;
    const ease = 1 - Math.pow(1 - k, 3);
    if (k < 1 && this.fromIndex !== this.slideIndex) {
      ctx.save();
      ctx.globalAlpha = 1 - ease;
      ctx.translate(-this.direction * 90 * ease, 0);
      this.drawSlide(project.slides[this.fromIndex], project);
      ctx.restore();
    }
    ctx.save();
    ctx.globalAlpha = k < 1 && this.fromIndex !== this.slideIndex ? ease : 1;
    ctx.translate(this.direction * 90 * (1 - ease), 0);
    this.drawSlide(project.slides[this.slideIndex], project);
    ctx.restore();

    this.topBar(`DISC ${project.track} / 06`, project.year.toUpperCase());

    // Slide navigation chevrons.
    ctx.strokeStyle = "rgba(245,245,247,0.34)";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const dir of [-1, 1]) {
      const cx = dir < 0 ? 44 : W - 44;
      ctx.beginPath();
      ctx.moveTo(cx - dir * 8, H / 2 - 20);
      ctx.lineTo(cx + dir * 8, H / 2);
      ctx.lineTo(cx - dir * 8, H / 2 + 20);
      ctx.stroke();
    }
  }

  private wrap(text: string, x: number, y: number, maxWidth: number, lineHeight: number) {
    const ctx = this.ctx;
    const words = text.split(" ");
    let line = "";
    let cy = y;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, x, cy);
        line = word;
        cy += lineHeight;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, x, cy);
    return cy + lineHeight;
  }

  private fitFont(text: string, px: number, weight: number, maxWidth: number) {
    let size = px;
    const ctx = this.ctx;
    do {
      ctx.font = sansFont(size, weight);
      size -= 4;
    } while (ctx.measureText(text).width > maxWidth && size > 24);
  }

  private drawSlide(slide: Slide, project: Project) {
    const ctx = this.ctx;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";

    if (slide.kind === "cover") {
      ctx.fillStyle = project.accent;
      ctx.fillRect(96, 204, 72, 8);
      ctx.font = monoFont(30, 500);
      ctx.fillStyle = DIM;
      ctx.fillText(slide.kicker, 96, 262);
      ctx.fillStyle = FG;
      this.fitFont(slide.title, 124, 600, W - 220);
      ctx.fillText(slide.title, 92, 400);
      ctx.font = sansFont(38, 400);
      ctx.fillStyle = BODY;
      this.wrap(slide.summary, 96, 466, W - 320, 52);
      if (slide.award) {
        ctx.font = monoFont(28, 500);
        const w = ctx.measureText(slide.award).width + 76;
        const y = H - 178;
        ctx.strokeStyle = "rgba(255,255,255,0.22)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(96, y, w, 60, 30);
        ctx.stroke();
        ctx.fillStyle = project.accent;
        ctx.beginPath();
        ctx.arc(126, y + 30, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = FG;
        ctx.textBaseline = "middle";
        ctx.fillText(slide.award, 148, y + 31);
        ctx.textBaseline = "alphabetic";
      }
      return;
    }

    if (slide.kind === "architecture") {
      ctx.fillStyle = FG;
      ctx.font = sansFont(58, 600);
      ctx.fillText(slide.title, 96, 190);
      ctx.font = monoFont(28, 500);
      ctx.fillStyle = DIM;
      ctx.fillText(slide.caption, 96, 240);

      const bw = 236;
      const bh = 108;
      const at = (i: number) => ({ x: slide.nodes[i].x * W, y: 262 + slide.nodes[i].y * 340 });
      ctx.strokeStyle = project.accent;
      ctx.lineWidth = 3;
      for (const [a, b] of slide.edges) {
        const p = at(a);
        const q = at(b);
        const dx = q.x - p.x;
        const dy = q.y - p.y;
        const len = Math.hypot(dx, dy) || 1;
        const ux = dx / len;
        const uy = dy / len;
        // Clip the line where it enters each node box.
        const tx = Math.abs(ux) > 1e-4 ? bw / 2 / Math.abs(ux) : Infinity;
        const ty = Math.abs(uy) > 1e-4 ? bh / 2 / Math.abs(uy) : Infinity;
        const cut = Math.min(tx, ty);
        const sx = p.x + ux * cut;
        const sy = p.y + uy * cut;
        const ex = q.x - ux * cut;
        const ey = q.y - uy * cut;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.fillStyle = project.accent;
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - ux * 16 - uy * 9, ey - uy * 16 + ux * 9);
        ctx.lineTo(ex - ux * 16 + uy * 9, ey - uy * 16 - ux * 9);
        ctx.closePath();
        ctx.fill();
      }
      slide.nodes.forEach((node, i) => {
        const p = at(i);
        ctx.fillStyle = "#0C0D11";
        ctx.strokeStyle = "rgba(255,255,255,0.2)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(p.x - bw / 2, p.y - bh / 2, bw, bh, 12);
        ctx.fill();
        ctx.stroke();
        ctx.textAlign = "center";
        ctx.fillStyle = FG;
        ctx.font = sansFont(30, 600);
        ctx.fillText(node.label, p.x, p.y - 4);
        if (node.sub) {
          ctx.font = monoFont(22, 500);
          ctx.fillStyle = DIM;
          ctx.fillText(node.sub.toUpperCase(), p.x, p.y + 30);
        }
      });
      ctx.textAlign = "left";
      return;
    }

    if (slide.kind === "metrics") {
      ctx.fillStyle = FG;
      ctx.font = sansFont(58, 600);
      ctx.fillText(slide.title, 96, 190);
      const colW = (W - 192) / slide.items.length;
      slide.items.forEach((item, i) => {
        const x = 96 + i * colW;
        if (i > 0) {
          ctx.fillStyle = "rgba(255,255,255,0.1)";
          ctx.fillRect(x - 28, 290, 1, 220);
        }
        ctx.fillStyle = project.accent;
        ctx.fillRect(x, 290, 44, 6);
        ctx.fillStyle = FG;
        ctx.font = monoFont(128, 700);
        ctx.fillText(item.value, x - 4, 440);
        ctx.font = monoFont(28, 500);
        ctx.fillStyle = DIM;
        ctx.fillText(item.label.toUpperCase(), x, 500);
      });
      return;
    }

    // stack
    ctx.fillStyle = FG;
    ctx.font = sansFont(58, 600);
    ctx.fillText(slide.title, 96, 190);
    ctx.font = monoFont(32, 500);
    let x = 96;
    let y = 250;
    const padX = 24;
    const tagH = 66;
    for (const tag of slide.tags) {
      const w = ctx.measureText(tag).width + padX * 2;
      if (x + w > W - 96) {
        x = 96;
        y += tagH + 18;
      }
      ctx.strokeStyle = "rgba(255,255,255,0.2)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(x, y, w, tagH, 10);
      ctx.stroke();
      ctx.fillStyle = FG;
      ctx.textBaseline = "middle";
      ctx.fillText(tag, x + padX, y + tagH / 2 + 1);
      ctx.textBaseline = "alphabetic";
      x += w + 16;
    }
    ctx.font = sansFont(36, 400);
    ctx.fillStyle = BODY;
    this.wrap(slide.note, 96, y + tagH + 86, W - 260, 52);
  }
}
