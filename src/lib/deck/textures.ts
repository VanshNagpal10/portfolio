import * as THREE from "three";
import type { Project } from "@/lib/projects";

/**
 * Procedural canvas textures: leather, brass, brushed aluminium, knurling,
 * speaker grille, disc labels and cardstock sleeves. Nothing is loaded from
 * disk, so the page ships without a single image asset.
 */

let anisotropy = 4;
export function setTextureAnisotropy(value: number) {
  anisotropy = Math.max(1, Math.min(8, value));
}

const fonts = { mono: "ui-monospace, Menlo, Consolas, monospace", sans: "system-ui, sans-serif" };
export function setCanvasFonts(next: { mono: string; sans: string }) {
  fonts.mono = next.mono;
  fonts.sans = next.sans;
}
export const monoFont = (px: number, weight = 500) => `${weight} ${px}px ${fonts.mono}`;
export const sansFont = (px: number, weight = 500) => `${weight} ${px}px ${fonts.sans}`;

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas unavailable");
  return { canvas, ctx };
}

function finish(
  canvas: HTMLCanvasElement,
  opts: { srgb?: boolean; repeat?: [number, number] | null } = {},
) {
  const tex = new THREE.CanvasTexture(canvas);
  if (opts.srgb) tex.colorSpace = THREE.SRGBColorSpace;
  const repeat = opts.repeat === undefined ? [1, 1] : opts.repeat;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  }
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/** Draw something that may cross the tile edge at all nine wrapped offsets. */
function wrapped(size: number, x: number, y: number, radius: number, draw: (x: number, y: number) => void) {
  for (const dx of [-size, 0, size]) {
    for (const dy of [-size, 0, size]) {
      const px = x + dx;
      const py = y + dy;
      if (px + radius < 0 || px - radius > size || py + radius < 0 || py - radius > size) continue;
      draw(px, py);
    }
  }
}

/* ------------------------------------------------------------------ leather */

export function leatherTextures(repeat: number) {
  const size = 512;
  const { canvas: color, ctx: c } = makeCanvas(size, size);
  const { canvas: bump, ctx: b } = makeCanvas(size, size);
  const r = rng(7);

  c.fillStyle = "#ffffff";
  c.fillRect(0, 0, size, size);
  b.fillStyle = "#808080";
  b.fillRect(0, 0, size, size);

  // Low-frequency mottling so large panels do not look flat.
  for (let i = 0; i < 90; i++) {
    const x = r() * size;
    const y = r() * size;
    const rad = 24 + r() * 80;
    const dark = r() < 0.55;
    wrapped(size, x, y, rad, (px, py) => {
      const g = c.createRadialGradient(px, py, 0, px, py, rad);
      g.addColorStop(0, dark ? "rgba(0,0,0,0.05)" : "rgba(255,236,214,0.05)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = g;
      c.fillRect(px - rad, py - rad, rad * 2, rad * 2);
    });
  }

  // Pebbled grain.
  for (let i = 0; i < 16000; i++) {
    const x = r() * size;
    const y = r() * size;
    const rad = 0.5 + r() * 1.4;
    const dark = r() < 0.62;
    const a = dark ? 0.05 + r() * 0.1 : 0.04 + r() * 0.06;
    wrapped(size, x, y, rad, (px, py) => {
      c.fillStyle = dark ? `rgba(0,0,0,${a})` : `rgba(255,240,222,${a})`;
      c.beginPath();
      c.arc(px, py, rad, 0, Math.PI * 2);
      c.fill();
      b.fillStyle = dark ? `rgba(0,0,0,${0.18 + a * 2})` : `rgba(255,255,255,${0.1 + a * 2})`;
      b.beginPath();
      b.arc(px, py, rad, 0, Math.PI * 2);
      b.fill();
    });
  }

  // Fine creases.
  for (let i = 0; i < 70; i++) {
    const x = r() * size;
    const y = r() * size;
    const len = 8 + r() * 26;
    const ang = r() * Math.PI;
    b.strokeStyle = `rgba(0,0,0,${0.12 + r() * 0.16})`;
    b.lineWidth = 1;
    b.beginPath();
    b.moveTo(x, y);
    b.quadraticCurveTo(
      x + Math.cos(ang) * len * 0.5 + (r() - 0.5) * 6,
      y + Math.sin(ang) * len * 0.5 + (r() - 0.5) * 6,
      x + Math.cos(ang) * len,
      y + Math.sin(ang) * len,
    );
    b.stroke();
  }

  return {
    map: finish(color, { srgb: true, repeat: [repeat, repeat] }),
    bump: finish(bump, { repeat: [repeat, repeat] }),
  };
}

/* ------------------------------------------------------- brushed / machined */

export function brushedTextures(repeatX: number, repeatY: number) {
  const size = 512;
  const { canvas: color, ctx: c } = makeCanvas(size, size);
  const { canvas: bump, ctx: b } = makeCanvas(size, size);
  const r = rng(21);
  c.fillStyle = "#ffffff";
  c.fillRect(0, 0, size, size);
  b.fillStyle = "#808080";
  b.fillRect(0, 0, size, size);
  for (let i = 0; i < 3200; i++) {
    const y = r() * size;
    const dark = r() < 0.5;
    const a = 0.02 + r() * 0.07;
    c.fillStyle = dark ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`;
    c.fillRect(0, y, size, 1);
    b.fillStyle = dark ? `rgba(0,0,0,${a * 4})` : `rgba(255,255,255,${a * 4})`;
    b.fillRect(0, y, size, 1);
  }
  return {
    map: finish(color, { srgb: true, repeat: [repeatX, repeatY] }),
    bump: finish(bump, { repeat: [repeatX, repeatY] }),
  };
}

/** Lathe-turned platter: concentric micro grooves plus two anisotropic wedges. */
export function radialBrushedTextures() {
  const size = 512;
  const { canvas: color, ctx: c } = makeCanvas(size, size);
  const { canvas: bump, ctx: b } = makeCanvas(size, size);
  const r = rng(33);
  const cx = size / 2;
  c.fillStyle = "#d9dce2";
  c.fillRect(0, 0, size, size);
  b.fillStyle = "#808080";
  b.fillRect(0, 0, size, size);
  for (let i = 0; i < 420; i++) {
    const rad = 6 + r() * (size / 2 - 8);
    const dark = r() < 0.5;
    const a = 0.04 + r() * 0.1;
    c.strokeStyle = dark ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`;
    c.lineWidth = 1;
    c.beginPath();
    c.arc(cx, cx, rad, 0, Math.PI * 2);
    c.stroke();
    b.strokeStyle = dark ? `rgba(0,0,0,${a * 3})` : `rgba(255,255,255,${a * 3})`;
    b.beginPath();
    b.arc(cx, cx, rad, 0, Math.PI * 2);
    b.stroke();
  }
  const conic = c as CanvasRenderingContext2D & { createConicGradient?: (a: number, x: number, y: number) => CanvasGradient };
  if (typeof conic.createConicGradient === "function") {
    const g = conic.createConicGradient(-0.6, cx, cx);
    for (let i = 0; i <= 8; i++) {
      const strong = i % 4 === 0;
      g.addColorStop(i / 8, strong ? "rgba(255,255,255,0.34)" : "rgba(0,0,0,0.10)");
    }
    c.fillStyle = g;
    c.fillRect(0, 0, size, size);
  }
  return {
    map: finish(color, { srgb: true, repeat: null }),
    bump: finish(bump, { repeat: null }),
  };
}

/** Diamond knurling for the rotary knob. */
export function knurlBump(repeatX: number) {
  const w = 256;
  const h = 64;
  const { canvas, ctx } = makeCanvas(w, h);
  ctx.fillStyle = "#909090";
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "#202020";
  ctx.lineWidth = 3.2;
  const step = 16;
  for (let x = -h; x < w + h; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + h, h);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + h, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  return finish(canvas, { repeat: [repeatX, 1] });
}

/** Perforated brushed-brass speaker grille. */
export function grilleTextures() {
  const w = 768;
  const h = 384;
  const { canvas: color, ctx: c } = makeCanvas(w, h);
  const { canvas: bump, ctx: b } = makeCanvas(w, h);
  const r = rng(51);

  const base = c.createLinearGradient(0, 0, 0, h);
  base.addColorStop(0, "#d8b06a");
  base.addColorStop(0.5, "#c59a55");
  base.addColorStop(1, "#a98244");
  c.fillStyle = base;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) {
    const y = r() * h;
    c.fillStyle = r() < 0.5 ? `rgba(0,0,0,${0.03 + r() * 0.06})` : `rgba(255,244,214,${0.03 + r() * 0.07})`;
    c.fillRect(0, y, w, 1);
  }
  b.fillStyle = "#b0b0b0";
  b.fillRect(0, 0, w, h);

  // Inset border.
  c.strokeStyle = "rgba(40,26,8,0.55)";
  c.lineWidth = 5;
  c.strokeRect(18, 18, w - 36, h - 36);
  c.strokeStyle = "rgba(255,240,205,0.35)";
  c.lineWidth = 2;
  c.strokeRect(24, 24, w - 48, h - 48);

  // Staggered perforations.
  const pitch = 26;
  const hole = 7.2;
  for (let row = 0, y = 52; y < h - 46; y += pitch * 0.866, row++) {
    for (let x = 52 + (row % 2 ? pitch / 2 : 0); x < w - 46; x += pitch) {
      c.fillStyle = "#050506";
      c.beginPath();
      c.arc(x, y, hole, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "rgba(255,238,200,0.28)";
      c.lineWidth = 1.2;
      c.beginPath();
      c.arc(x, y, hole + 1.2, Math.PI * 0.1, Math.PI * 0.9);
      c.stroke();
      b.fillStyle = "#000000";
      b.beginPath();
      b.arc(x, y, hole, 0, Math.PI * 2);
      b.fill();
    }
  }

  // Corner rivets.
  for (const [x, y] of [
    [34, 34],
    [w - 34, 34],
    [34, h - 34],
    [w - 34, h - 34],
  ]) {
    c.fillStyle = "#8d6a33";
    c.beginPath();
    c.arc(x, y, 7, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "rgba(255,240,205,0.5)";
    c.beginPath();
    c.arc(x - 1.5, y - 1.5, 2.6, 0, Math.PI * 2);
    c.fill();
  }

  return {
    map: finish(color, { srgb: true, repeat: null }),
    bump: finish(bump, { repeat: null }),
  };
}

/** Subtle patina so brass is not mirror-clean. */
export function patinaTexture(repeat: number) {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const r = rng(77);
  ctx.fillStyle = "#8c8c8c";
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 260; i++) {
    const x = r() * size;
    const y = r() * size;
    const rad = 6 + r() * 34;
    const dark = r() < 0.6;
    const a = 0.05 + r() * 0.12;
    wrapped(size, x, y, rad, (px, py) => {
      const g = ctx.createRadialGradient(px, py, 0, px, py, rad);
      g.addColorStop(0, dark ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
    });
  }
  return finish(canvas, { repeat: [repeat, repeat] });
}

/** Woven lining for the inside of the lid. */
export function fabricBump(repeat: number) {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const r = rng(91);
  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 4) {
    ctx.fillStyle = `rgba(255,255,255,${0.05 + r() * 0.08})`;
    ctx.fillRect(0, y, size, 2);
  }
  for (let x = 0; x < size; x += 4) {
    ctx.fillStyle = `rgba(0,0,0,${0.05 + r() * 0.08})`;
    ctx.fillRect(x, 0, 2, size);
  }
  return finish(canvas, { repeat: [repeat, repeat] });
}

/* -------------------------------------------------------------------- table */

export function dotGridTexture(repeat: number) {
  const size = 64;
  const { canvas, ctx } = makeCanvas(size, size);
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = "rgba(255,255,255,1)";
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 2.1, 0, Math.PI * 2);
  ctx.fill();
  return finish(canvas, { srgb: true, repeat: [repeat, repeat] });
}

export function radialFadeTexture() {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.35, "#a8a8a8");
  g.addColorStop(0.75, "#2a2a2a");
  g.addColorStop(1, "#000000");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return finish(canvas, { repeat: null });
}

/**
 * Scanlines and vignette for the lid screen. Drawn once and composited over
 * the screen as a transparent layer, so the screen canvas never has to redraw
 * them while a demo is playing.
 */
export function screenOverlayTexture() {
  const w = 1024;
  const h = 576;
  const { canvas, ctx } = makeCanvas(w, h);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "rgba(255,255,255,0.022)";
  for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1);
  const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, h * 0.95);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, "rgba(0,0,0,0.5)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  return finish(canvas, { srgb: true, repeat: null });
}

/* -------------------------------------------------------------------- discs */

function arcText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  radius: number,
  centerAngle: number,
  opts: { bottom?: boolean; spacing?: number } = {},
) {
  const spacing = opts.spacing ?? 0;
  const chars = [...text];
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1);
  const dir = opts.bottom ? -1 : 1;
  let angle = centerAngle - (dir * total) / (2 * radius);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  chars.forEach((ch, i) => {
    const w = widths[i];
    angle += (dir * (w / 2)) / radius;
    ctx.save();
    ctx.translate(cx + radius * Math.cos(angle), cy + radius * Math.sin(angle));
    ctx.rotate(angle + (opts.bottom ? -Math.PI / 2 : Math.PI / 2));
    ctx.fillText(ch, 0, 0);
    ctx.restore();
    angle += (dir * (w / 2 + spacing)) / radius;
  });
}

/**
 * Disc label. Alpha encodes ink coverage: opaque pixels are printed ink,
 * transparent pixels are bare holographic foil (the shader renders those as
 * iridescent silver), so text is literally cut out of the ink layer.
 */
export function discLabelTexture(project: Project) {
  const size = 1024;
  const { canvas, ctx } = makeCanvas(size, size);
  const cx = size / 2;
  const R = size / 2;
  ctx.clearRect(0, 0, size, size);

  // Printed ink field.
  ctx.fillStyle = "#131418";
  ctx.beginPath();
  ctx.arc(cx, cx, R * 0.76, 0, Math.PI * 2);
  ctx.arc(cx, cx, R * 0.3, 0, Math.PI * 2, true);
  ctx.fill("evenodd");

  // Accent ring + registration ticks.
  ctx.strokeStyle = project.accent;
  ctx.lineWidth = R * 0.045;
  ctx.beginPath();
  ctx.arc(cx, cx, R * 0.735, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(245,245,247,0.22)";
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const r0 = R * (i % 6 === 0 ? 0.63 : 0.655);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cx + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * R * 0.675, cx + Math.sin(a) * R * 0.675);
    ctx.stroke();
  }

  // Everything below is cut out of the ink so it reads as bare foil.
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillStyle = "#000";

  ctx.font = monoFont(26, 500);
  arcText(ctx, "SIDE A · STEREO · 44.1 KHZ", cx, cx, R * 0.585, -Math.PI / 2, { spacing: 5 });

  ctx.font = monoFont(150, 700);
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(project.track, cx, cx - R * 0.33);

  ctx.font = monoFont(44, 600);
  const title = project.title.toUpperCase();
  const spaced = title.split("").join("\u200A");
  ctx.fillText(spaced, cx, cx + R * 0.47);

  ctx.font = monoFont(28, 500);
  ctx.fillText(project.year, cx, cx + R * 0.57);

  ctx.font = monoFont(20, 500);
  arcText(ctx, "SUITCASE DECK · ARCHIVE EDITION", cx, cx, R * 0.585, Math.PI / 2, { bottom: true, spacing: 4 });

  ctx.globalCompositeOperation = "source-over";
  return finish(canvas, { srgb: true, repeat: null });
}

/* ------------------------------------------------------------------ sleeves */

function drawMotif(
  ctx: CanvasRenderingContext2D,
  motif: Project["motif"],
  x: number,
  y: number,
  w: number,
  h: number,
  accent: string,
) {
  const ink = "#1b1c20";
  ctx.save();
  ctx.translate(x, y);
  ctx.lineWidth = 2;
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  const cx = w / 2;
  const cy = h / 2;
  const r = Math.min(w, h) / 2;

  if (motif === "geo") {
    for (let i = 1; i <= 5; i++) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * (i / 5), r * (i / 5) * 0.62, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 0.3 * Math.abs(i) + 2, r * 0.62, 0, 0, Math.PI * 2);
      ctx.globalAlpha = 0.35;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(cx + r * 0.42, cy - r * 0.2, 9, 0, Math.PI * 2);
    ctx.fill();
  } else if (motif === "grid") {
    const n = 4;
    const cell = (r * 1.6) / n;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const px = cx - r * 0.8 + i * cell;
        const py = cy - r * 0.8 + j * cell;
        ctx.strokeRect(px + 5, py + 5, cell - 10, cell - 10);
        if ((i + j) % 3 === 0) {
          ctx.fillStyle = (i * j) % 2 === 0 ? accent : ink;
          ctx.fillRect(px + 13, py + 13, cell - 26, cell - 26);
        }
      }
    }
  } else if (motif === "wave") {
    const bars = 34;
    for (let i = 0; i < bars; i++) {
      const t = i / (bars - 1);
      const amp = (Math.sin(t * Math.PI * 3.2) * 0.5 + 0.5) * (0.35 + 0.65 * Math.sin(t * Math.PI));
      const bh = 10 + amp * r * 1.5;
      ctx.fillStyle = i % 9 === 4 ? accent : ink;
      ctx.fillRect(cx - r * 0.95 + t * r * 1.9, cy - bh / 2, 5, bh);
    }
  } else if (motif === "dag") {
    const pts: [number, number][] = [
      [0.1, 0.5],
      [0.38, 0.2],
      [0.38, 0.8],
      [0.66, 0.5],
      [0.92, 0.5],
    ];
    const edges: [number, number][] = [
      [0, 1],
      [0, 2],
      [1, 3],
      [2, 3],
      [3, 4],
    ];
    const px = (i: number) => cx - r * 0.95 + pts[i][0] * r * 1.9;
    const py = (i: number) => cy - r * 0.8 + pts[i][1] * r * 1.6;
    edges.forEach(([a, b]) => {
      ctx.beginPath();
      ctx.moveTo(px(a), py(a));
      ctx.lineTo(px(b), py(b));
      ctx.stroke();
    });
    pts.forEach((_, i) => {
      ctx.fillStyle = i === 3 ? accent : "#ece7db";
      ctx.beginPath();
      ctx.arc(px(i), py(i), 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  } else if (motif === "doc") {
    const pw = r * 1.15;
    const ph = r * 1.6;
    ctx.strokeRect(cx - pw / 2, cy - ph / 2, pw, ph);
    for (let i = 0; i < 7; i++) {
      const ly = cy - ph / 2 + 22 + i * ((ph - 40) / 7);
      ctx.globalAlpha = 0.55;
      ctx.fillRect(cx - pw / 2 + 16, ly, pw - 32 - (i % 3) * 18, 3);
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.strokeRect(cx - pw / 2 + 10, cy - ph / 2 + 30, pw - 20, 42);
    ctx.strokeRect(cx - pw / 2 + 10, cy + 8, pw * 0.5, 34);
  } else {
    // Isometric wireframe cube with a construction circle.
    const s = r * 0.62;
    const iso = (px: number, py: number, pz: number): [number, number] => [
      cx + (px - pz) * s * 0.866,
      cy + (px + pz) * s * 0.5 - py * s,
    ];
    const c: [number, number, number][] = [
      [-1, -1, -1],
      [1, -1, -1],
      [1, -1, 1],
      [-1, -1, 1],
      [-1, 1, -1],
      [1, 1, -1],
      [1, 1, 1],
      [-1, 1, 1],
    ];
    const lines: [number, number][] = [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 0],
      [4, 5],
      [5, 6],
      [6, 7],
      [7, 4],
      [0, 4],
      [1, 5],
      [2, 6],
      [3, 7],
    ];
    lines.forEach(([a, b], i) => {
      const [ax, ay] = iso(...c[a]);
      const [bx, by] = iso(...c[b]);
      ctx.strokeStyle = i >= 4 && i < 8 ? accent : ink;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
    });
    ctx.strokeStyle = ink;
    ctx.globalAlpha = 0.4;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.95, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

/**
 * Numbered cardstock sleeve. Only the right-hand strip of sleeves 02–06 stays
 * visible in the rack, so the track number, title and year live there.
 */
export function sleeveTexture(project: Project, index: number, total: number) {
  const w = 760;
  const h = 600;
  const { canvas, ctx } = makeCanvas(w, h);
  const r = rng(100 + index);
  const ink = "#1b1c20";

  ctx.fillStyle = "#ece7db";
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = r() < 0.5 ? "rgba(0,0,0,0.035)" : "rgba(255,255,255,0.09)";
    ctx.fillRect(r() * w, r() * h, 1.5, 1.5);
  }

  // Left field (fully visible on the front sleeve).
  drawMotif(ctx, project.motif, 46, 96, 360, 300, project.accent);
  ctx.fillStyle = ink;
  ctx.font = monoFont(17, 500);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(`DISC ${project.track} / ${String(total).padStart(2, "0")}`, 46, 70);
  ctx.font = sansFont(34, 600);
  ctx.fillText(project.title, 46, 470);
  ctx.font = monoFont(16, 500);
  ctx.fillStyle = "rgba(27,28,32,0.7)";
  ctx.fillText(project.stack.slice(0, 3).join(" · ").toUpperCase(), 46, 504);

  // Right spine strip.
  const stripX = 464;
  ctx.fillStyle = project.accent;
  ctx.fillRect(stripX, 0, 12, h);
  ctx.fillStyle = ink;
  ctx.font = monoFont(150, 700);
  ctx.textAlign = "right";
  ctx.fillText(project.track, w - 26, 168);
  ctx.fillRect(stripX + 34, 194, w - 26 - (stripX + 34), 2);
  ctx.font = monoFont(22, 500);
  ctx.fillText(project.year, w - 26, 232);

  ctx.save();
  ctx.translate(w - 44, 560);
  ctx.rotate(-Math.PI / 2);
  ctx.font = monoFont(32, 600);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const spaced = project.title.toUpperCase().split("").join("\u200A");
  ctx.fillText(spaced, 0, 0);
  ctx.restore();

  ctx.strokeStyle = "rgba(27,28,32,0.16)";
  ctx.lineWidth = 2;
  ctx.strokeRect(9, 9, w - 18, h - 18);

  return finish(canvas, { srgb: true, repeat: null });
}

/* ------------------------------------------------------------- deck legends */

/** Small engraved legend printed on the black deck plate. */
export function legendTexture(text: string, opts: { w?: number; h?: number; px?: number; color?: string; weight?: number } = {}) {
  const w = opts.w ?? 256;
  const h = opts.h ?? 64;
  const { canvas, ctx } = makeCanvas(w, h);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = opts.color ?? "rgba(245,245,247,0.62)";
  ctx.font = monoFont(opts.px ?? 26, opts.weight ?? 500);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const spaced = text.toUpperCase().split("").join("\u200A");
  ctx.fillText(spaced, w / 2, h / 2 + 1);
  return finish(canvas, { srgb: true, repeat: null });
}

/** Brushed-brass maker's plate. */
export function badgeTexture(lines: string[]) {
  const w = 512;
  const h = 128;
  const { canvas, ctx } = makeCanvas(w, h);
  const r = rng(5);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#d4ab63");
  g.addColorStop(1, "#a67d3d");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 400; i++) {
    ctx.fillStyle = r() < 0.5 ? "rgba(0,0,0,0.05)" : "rgba(255,244,214,0.06)";
    ctx.fillRect(0, r() * h, w, 1);
  }
  ctx.strokeStyle = "rgba(40,26,8,0.6)";
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, w - 16, h - 16);
  ctx.fillStyle = "rgba(34,22,6,0.86)";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = monoFont(30, 700);
  ctx.fillText(lines[0] ?? "", w / 2, h * 0.38);
  ctx.font = monoFont(19, 500);
  ctx.fillText(lines[1] ?? "", w / 2, h * 0.68);
  return finish(canvas, { srgb: true, repeat: null });
}

/** Transport glyphs for the button caps, drawn with paths so no icon font is needed. */
export type IconKind = "open" | "eject" | "prev" | "play" | "next";
export function iconTexture(kind: IconKind) {
  const w = 128;
  const h = 64;
  const { canvas, ctx } = makeCanvas(w, h);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "rgba(245,245,247,0.86)";
  ctx.strokeStyle = "rgba(245,245,247,0.86)";
  ctx.lineWidth = 4;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const cx = w / 2;
  const cy = h / 2;
  const tri = (x: number, dir: 1 | -1, size = 15) => {
    ctx.beginPath();
    ctx.moveTo(x - dir * size * 0.6, cy - size);
    ctx.lineTo(x + dir * size * 0.8, cy);
    ctx.lineTo(x - dir * size * 0.6, cy + size);
    ctx.closePath();
    ctx.fill();
  };
  if (kind === "prev") {
    tri(cx - 10, -1);
    tri(cx + 16, -1);
  } else if (kind === "next") {
    tri(cx - 16, 1);
    tri(cx + 10, 1);
  } else if (kind === "play") {
    tri(cx - 20, 1, 14);
    ctx.fillRect(cx + 4, cy - 14, 7, 28);
    ctx.fillRect(cx + 18, cy - 14, 7, 28);
  } else if (kind === "eject") {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 17);
    ctx.lineTo(cx + 18, cy + 4);
    ctx.lineTo(cx - 18, cy + 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(cx - 18, cy + 10, 36, 6);
  } else {
    // Open: a lid lifting off a base.
    ctx.strokeRect(cx - 20, cy + 2, 40, 13);
    ctx.beginPath();
    ctx.moveTo(cx - 20, cy + 2);
    ctx.lineTo(cx + 12, cy - 18);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + 4, cy - 19);
    ctx.lineTo(cx + 13, cy - 19);
    ctx.lineTo(cx + 13, cy - 10);
    ctx.stroke();
  }
  return finish(canvas, { srgb: true, repeat: null });
}

