import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Project } from "@/lib/projects";
import * as tex from "./textures";
import { clamp } from "./anim";
import { createDiscMaterial, DISC_HOLE, DISC_RADIUS, DISC_THICKNESS } from "./discMaterial";

/**
 * Procedural hardware: the leather chassis, the hinged lid with its recessed
 * screen, the black deck with platter / tonearm / controls, the discs and the
 * cardstock rack. Everything is built from primitives and canvas textures.
 */

export type ButtonId = "open" | "eject" | "prev" | "play" | "next";

export const DIM = {
  W: 4.6,
  D: 3.3,
  baseH: 0.85,
  lidH: 0.5,
  wall: 0.13,
  corner: 0.3,
  footH: 0.06,
  plateDrop: 0.1,
};

export const BASE_TOP = DIM.footH + DIM.baseH;
export const PLATE_Y = BASE_TOP - DIM.plateDrop;
export const PLATTER = { x: -0.85, z: 0, r: 0.97, top: PLATE_Y + 0.04 };
export const DISC_SEAT_Y = PLATTER.top + DISC_THICKNESS / 2 + 0.002;
export const ARM = { x: 0.55, z: -1.1, len: 1.45, restAngle: Math.PI / 2, y: PLATE_Y + 0.2 };
export const KNOB = { x: 1.5, z: -0.15, r: 0.3, h: 0.2 };
export const BUTTON_Z = 1.12;
export const BUTTONS: { id: ButtonId; label: string; icon: tex.IconKind; x: number }[] = [
  { id: "open", label: "OPEN", icon: "open", x: 0.62 },
  { id: "eject", label: "EJECT", icon: "eject", x: 0.96 },
  { id: "prev", label: "PREV", icon: "prev", x: 1.3 },
  { id: "play", label: "PLAY", icon: "play", x: 1.64 },
  { id: "next", label: "NEXT", icon: "next", x: 1.98 },
];
export const SCREEN = { w: 3.3, h: 1.86 };
export const LID_OPEN_ANGLE = THREE.MathUtils.degToRad(105);
export const RACK = { pitch: 0.74, sleeveW: 1.9, sleeveH: 1.5, lean: 0.24, step: 0.055 };

/** Tonearm angle (radians, measured from +x towards +z) that puts the pickup
 *  at `radius` from the spindle. */
export function armAngleForRadius(radius: number): number {
  const dx = PLATTER.x - ARM.x;
  const dz = PLATTER.z - ARM.z;
  const d = Math.hypot(dx, dz);
  const base = Math.atan2(dz, dx);
  const cos = clamp((ARM.len * ARM.len + d * d - radius * radius) / (2 * ARM.len * d), -1, 1);
  const alpha = Math.acos(cos);
  const a1 = base + alpha;
  const a2 = base - alpha;
  return Math.abs(a1 - ARM.restAngle) < Math.abs(a2 - ARM.restAngle) ? a1 : a2;
}

/* ---------------------------------------------------------------- materials */

export type Materials = ReturnType<typeof createMaterials>;

export function createMaterials() {
  const leatherTex = tex.leatherTextures(0.85);
  const patina = tex.patinaTexture(2);
  const brushed = tex.brushedTextures(1.1, 1.1);
  const radial = tex.radialBrushedTextures();
  const grille = tex.grilleTextures();

  const leather = new THREE.MeshStandardMaterial({
    color: 0x9a582a,
    map: leatherTex.map,
    bumpMap: leatherTex.bump,
    bumpScale: 0.9,
    roughness: 0.5,
    metalness: 0,
  });
  const leatherDark = new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: 0.9 });
  const thread = new THREE.MeshStandardMaterial({ color: 0xe9dcc0, roughness: 0.85 });
  const brass = new THREE.MeshStandardMaterial({
    color: 0xc9a15c,
    metalness: 1,
    roughness: 0.34,
    roughnessMap: patina,
    envMapIntensity: 1.25,
  });
  const brassDark = new THREE.MeshStandardMaterial({
    color: 0x8e6c38,
    metalness: 1,
    roughness: 0.46,
    roughnessMap: patina,
  });
  const plate = new THREE.MeshStandardMaterial({
    color: 0x111216,
    metalness: 0.82,
    roughness: 0.4,
    map: brushed.map,
    bumpMap: brushed.bump,
    bumpScale: 0.2,
  });
  const platterTop = new THREE.MeshStandardMaterial({
    color: 0x2a2c31,
    metalness: 0.9,
    roughness: 0.34,
    map: radial.map,
    bumpMap: radial.bump,
    bumpScale: 0.35,
  });
  const steel = new THREE.MeshStandardMaterial({ color: 0xdfe3e8, metalness: 1, roughness: 0.16 });
  const blackMetal = new THREE.MeshStandardMaterial({ color: 0x17181c, metalness: 0.85, roughness: 0.38 });
  const armMat = new THREE.MeshStandardMaterial({ color: 0x191a1f, metalness: 0.7, roughness: 0.45 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: 0.95 });
  const knobSide = new THREE.MeshStandardMaterial({
    color: 0x24262b,
    metalness: 0.9,
    roughness: 0.36,
    bumpMap: tex.knurlBump(22),
    bumpScale: 1.4,
  });
  const knobTop = new THREE.MeshStandardMaterial({
    color: 0x2c2e34,
    metalness: 0.92,
    roughness: 0.3,
    map: radial.map,
  });
  const buttonCap = new THREE.MeshStandardMaterial({ color: 0x1e2025, metalness: 0.55, roughness: 0.42 });
  const cream = new THREE.MeshStandardMaterial({
    color: 0xf4f1ea,
    roughness: 0.92,
    bumpMap: tex.fabricBump(6),
    bumpScale: 0.25,
  });
  const bezel = new THREE.MeshStandardMaterial({ color: 0x0a0b0e, metalness: 0.4, roughness: 0.5 });
  const walnut = new THREE.MeshStandardMaterial({ color: 0x241710, roughness: 0.62, metalness: 0.05 });
  const card = new THREE.MeshStandardMaterial({ color: 0xe6e0d2, roughness: 0.95 });
  const grilleMat = new THREE.MeshStandardMaterial({
    map: grille.map,
    bumpMap: grille.bump,
    bumpScale: 1.2,
    metalness: 0.9,
    roughness: 0.38,
  });
  const hit = new THREE.MeshBasicMaterial({ visible: false });
  const discEdge = new THREE.MeshStandardMaterial({ color: 0xd6d9de, metalness: 1, roughness: 0.24 });
  const discEdgeInner = new THREE.MeshStandardMaterial({
    color: 0xd6d9de,
    metalness: 1,
    roughness: 0.24,
    side: THREE.DoubleSide,
  });
  const discData = createDiscMaterial({ data: true });

  return {
    leather,
    leatherDark,
    thread,
    brass,
    brassDark,
    plate,
    platterTop,
    steel,
    blackMetal,
    armMat,
    rubber,
    knobSide,
    knobTop,
    buttonCap,
    cream,
    bezel,
    walnut,
    card,
    grilleMat,
    hit,
    discEdge,
    discEdgeInner,
    discData,
  };
}

/* ------------------------------------------------------------------ helpers */

const BT = 0.035;

function roundedRectShape(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

function frameShape(w: number, h: number, r: number, inset: number) {
  const outer = roundedRectShape(w, h, r);
  outer.holes.push(roundedRectShape(w - inset * 2, h - inset * 2, Math.max(0.02, r - inset)));
  return outer;
}

/** Extrude a shape upwards (+y) with rounded bevels on both rims. */
function extrudeUp(shape: THREE.Shape, height: number, bevel = BT, curveSegments = 10) {
  const depth = Math.max(0.001, height - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 4,
    curveSegments,
    steps: 1,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, bevel, 0);
  return geo;
}

function roundedRectPoints(w: number, h: number, r: number, segs = 6): [number, number][] {
  const pts: [number, number][] = [];
  const corners: [number, number, number][] = [
    [w / 2 - r, h / 2 - r, 0],
    [-w / 2 + r, h / 2 - r, Math.PI / 2],
    [-w / 2 + r, -h / 2 + r, Math.PI],
    [w / 2 - r, -h / 2 + r, Math.PI * 1.5],
  ];
  for (const [cx, cy, start] of corners) {
    for (let i = 0; i <= segs; i++) {
      const a = start + (i / segs) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  }
  return pts;
}

/** Dashed saddle stitching along a closed polyline lying on a plane. */
function stitchLoop(
  points: THREE.Vector3[],
  normal: THREE.Vector3,
  material: THREE.Material,
  opts: { dash?: number; gap?: number; width?: number; thick?: number } = {},
) {
  const dash = opts.dash ?? 0.05;
  const gap = opts.gap ?? 0.034;
  const width = opts.width ?? 0.015;
  const thick = opts.thick ?? 0.008;
  const segs = points.map((p, i) => ({ a: p, b: points[(i + 1) % points.length] }));
  const lens = segs.map((s) => s.a.distanceTo(s.b));
  const total = lens.reduce((a, b) => a + b, 0);
  const count = Math.max(1, Math.floor(total / (dash + gap)));
  const step = total / count;
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(dash, thick, width), material, count);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const z = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  const y = normal.clone().normalize();
  for (let i = 0; i < count; i++) {
    const s = i * step + (step - dash) / 2;
    let acc = 0;
    let k = 0;
    while (k < segs.length - 1 && acc + lens[k] < s) {
      acc += lens[k];
      k++;
    }
    const seg = segs[k];
    const t = clamp((s - acc) / Math.max(lens[k], 1e-6), 0, 1);
    pos.lerpVectors(seg.a, seg.b, t);
    dir.subVectors(seg.b, seg.a).normalize();
    z.crossVectors(dir, y).normalize();
    m4.makeBasis(dir, y, z);
    q.setFromRotationMatrix(m4);
    pos.addScaledVector(y, thick / 2);
    m4.compose(pos, q, one);
    mesh.setMatrixAt(i, m4);
  }
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

function shadow<T extends THREE.Object3D>(obj: T, cast = true, receive = true): T {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = cast;
      mesh.receiveShadow = receive;
    }
  });
  return obj;
}

function rectLoop(
  a0: number,
  a1: number,
  b0: number,
  b1: number,
  map: (a: number, b: number) => THREE.Vector3,
) {
  return [map(a0, b0), map(a1, b0), map(a1, b1), map(a0, b1)];
}

/* ------------------------------------------------------------------ chassis */

export type Chassis = {
  root: THREE.Group;
  base: THREE.Group;
  lid: THREE.Group;
  latchArm: THREE.Group;
  latchHit: THREE.Mesh;
  screen: THREE.Mesh;
  screenMaterial: THREE.MeshBasicMaterial;
  overlayMaterial: THREE.MeshBasicMaterial;
};

export function buildChassis(m: Materials, screenMaterial: THREE.MeshBasicMaterial): Chassis {
  const { W, D, baseH, lidH, wall, corner, footH } = DIM;
  const root = new THREE.Group();
  root.name = "deck";
  const base = new THREE.Group();
  const lid = new THREE.Group();
  lid.position.set(0, BASE_TOP, -D / 2);
  root.add(base, lid);

  /* ---- base shell ---- */
  const baseWalls = new THREE.Mesh(extrudeUp(frameShape(W, D, corner, wall), baseH), m.leather);
  baseWalls.position.y = footH;
  const baseFloor = new THREE.Mesh(extrudeUp(roundedRectShape(W - 0.05, D - 0.05, corner - 0.02), 0.08, 0), m.leatherDark);
  baseFloor.position.y = footH + 0.01;
  base.add(shadow(baseWalls), baseFloor);

  /* ---- lid shell (lid-local: z = 0 at the hinge, z = D at the front) ---- */
  const lidWalls = new THREE.Mesh(extrudeUp(frameShape(W - 0.02, D - 0.02, corner - 0.01, wall), lidH - 0.1, 0.02), m.leather);
  const lidPlate = new THREE.Mesh(extrudeUp(roundedRectShape(W, D, corner), 0.13), m.leather);
  lidPlate.position.set(0, lidH - 0.13, D / 2);
  lidWalls.position.z = D / 2;
  const lining = new THREE.Mesh(new THREE.BoxGeometry(W - wall * 2 - 0.02, 0.02, D - wall * 2 - 0.02), m.cream);
  lining.position.set(0, 0.15, D / 2);
  const bezel = new THREE.Mesh(extrudeUp(frameShape(SCREEN.w + 0.24, SCREEN.h + 0.24, 0.08, 0.12), 0.06, 0), m.bezel);
  bezel.position.set(0, 0.09, D / 2);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), screenMaterial);
  screen.rotation.x = Math.PI / 2;
  screen.position.set(0, 0.125, D / 2);
  screen.name = "screen";
  const overlayMaterial = new THREE.MeshBasicMaterial({
    map: tex.screenOverlayTexture(),
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    opacity: 0,
  });
  const overlay = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), overlayMaterial);
  overlay.rotation.x = Math.PI / 2;
  overlay.position.set(0, 0.118, D / 2);
  lid.add(
    shadow(lidWalls),
    shadow(lidPlate),
    shadow(lining, false, true),
    shadow(bezel, false, true),
    screen,
    overlay,
  );

  /* ---- stitching ---- */
  const inset = 0.11;
  const topLoop = roundedRectPoints(W - inset * 2, D - inset * 2, corner - inset).map(
    ([x, z]) => new THREE.Vector3(x, lidH, z + D / 2),
  );
  lid.add(stitchLoop(topLoop, new THREE.Vector3(0, 1, 0), m.thread));
  const frontX = W / 2 - 0.13;
  base.add(
    stitchLoop(
      rectLoop(-frontX, frontX, footH + 0.1, BASE_TOP - 0.1, (x, y) => new THREE.Vector3(x, y, D / 2)),
      new THREE.Vector3(0, 0, 1),
      m.thread,
    ),
  );
  lid.add(
    stitchLoop(
      rectLoop(-frontX, frontX, 0.08, lidH - 0.16, (x, y) => new THREE.Vector3(x, y, D - 0.01)),
      new THREE.Vector3(0, 0, 1),
      m.thread,
    ),
  );
  const sideZ = D / 2 - 0.13;
  for (const side of [1, -1]) {
    const normal = new THREE.Vector3(side, 0, 0);
    base.add(
      stitchLoop(
        rectLoop(-sideZ, sideZ, footH + 0.1, BASE_TOP - 0.1, (z, y) => new THREE.Vector3((side * W) / 2, y, z)),
        normal,
        m.thread,
      ),
    );
    lid.add(
      stitchLoop(
        rectLoop(-sideZ, sideZ, 0.08, lidH - 0.16, (z, y) => new THREE.Vector3((side * (W - 0.02)) / 2, y, z + D / 2)),
        normal,
        m.thread,
      ),
    );
  }

  /* ---- brass corner protectors ---- */
  const capSize = 0.36;
  const capGeo = new RoundedBoxGeometry(capSize, capSize, capSize, 4, 0.09);
  const rivetGeo = new THREE.SphereGeometry(0.024, 12, 8);
  const addCap = (parent: THREE.Group, x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
    const cap = new THREE.Mesh(capGeo, m.brass);
    cap.position.set(x, y, z);
    parent.add(shadow(cap));
    const rivets: [number, number, number][] = [
      [sx * (capSize / 2), 0.02, sz * 0.08],
      [sx * 0.08, sy * (capSize / 2), sz * 0.08],
      [sx * 0.08, 0.02, sz * (capSize / 2)],
    ];
    for (const [rx, ry, rz] of rivets) {
      const rivet = new THREE.Mesh(rivetGeo, m.brassDark);
      rivet.position.set(x + rx, y + ry, z + rz);
      parent.add(rivet);
    }
  };
  for (const sx of [1, -1]) {
    for (const sz of [1, -1]) {
      addCap(base, sx * (W / 2 - 0.165), footH + 0.165, sz * (D / 2 - 0.165), sx, -1, sz);
      addCap(lid, sx * (W / 2 - 0.165), lidH - 0.165, sz * (D / 2 - 0.165) + D / 2, sx, 1, sz);
    }
  }

  /* ---- hinges ---- */
  for (const x of [-1.35, 1.35]) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.74, 20), m.brass);
    barrel.rotation.z = Math.PI / 2;
    barrel.position.set(x, BASE_TOP, -D / 2 - 0.03);
    const leaf = new THREE.Mesh(new RoundedBoxGeometry(0.7, 0.26, 0.04, 2, 0.012), m.brass);
    leaf.position.set(x, BASE_TOP - 0.15, -D / 2 - 0.012);
    base.add(shadow(barrel), shadow(leaf));
    const lidLeaf = new THREE.Mesh(new RoundedBoxGeometry(0.7, 0.24, 0.04, 2, 0.012), m.brass);
    lidLeaf.position.set(x, 0.15, -0.012);
    lid.add(shadow(lidLeaf));
  }

  /* ---- latch ---- */
  const basePlate = new THREE.Mesh(new RoundedBoxGeometry(0.82, 0.3, 0.05, 3, 0.02), m.brass);
  basePlate.position.set(0, BASE_TOP - 0.24, D / 2 + 0.022);
  const latchLidPlate = new THREE.Mesh(new RoundedBoxGeometry(0.7, 0.26, 0.05, 3, 0.02), m.brass);
  latchLidPlate.position.set(0, 0.2, D + 0.022);
  const catchBar = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.06, 0.07, 2, 0.02), m.brassDark);
  catchBar.position.set(0, 0.2, D + 0.065);
  base.add(shadow(basePlate));
  lid.add(shadow(latchLidPlate), shadow(catchBar));

  const latchArm = new THREE.Group();
  latchArm.position.set(0, BASE_TOP - 0.42, D / 2 + 0.075);
  const armPlate = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.62, 0.05, 3, 0.02), m.brass);
  armPlate.position.set(0, 0.31, 0);
  const thumb = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.07, 0.1, 2, 0.02), m.brassDark);
  thumb.position.set(0, 0.02, 0.035);
  const hook = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.07, 0.08, 2, 0.02), m.brassDark);
  hook.position.set(0, 0.6, -0.02);
  latchArm.add(shadow(armPlate), shadow(thumb), shadow(hook));
  base.add(latchArm);

  const latchHit = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.15, 0.4), m.hit);
  latchHit.position.set(0, BASE_TOP - 0.05, D / 2 + 0.14);
  latchHit.name = "latch";
  base.add(latchHit);

  /* ---- speaker grille (right side) ---- */
  const grilleFrame = new THREE.Mesh(new RoundedBoxGeometry(0.06, 0.62, 2.12, 2, 0.02), m.brass);
  grilleFrame.position.set(W / 2 + 0.005, footH + baseH * 0.5, 0);
  const grille = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.5), m.grilleMat);
  grille.rotation.y = Math.PI / 2;
  grille.position.set(W / 2 + 0.04, footH + baseH * 0.5, 0);
  base.add(shadow(grilleFrame), grille);

  /* ---- feet ---- */
  for (const sx of [1, -1]) {
    for (const sz of [1, -1]) {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, footH, 20), m.rubber);
      foot.position.set(sx * (W / 2 - 0.42), footH / 2, sz * (D / 2 - 0.42));
      base.add(foot);
    }
  }

  return { root, base, lid, latchArm, latchHit, screen, screenMaterial, overlayMaterial };
}

/* ----------------------------------------------------------------- interior */

export type DeckButton = {
  id: ButtonId;
  cap: THREE.Mesh;
  led: THREE.Mesh;
  ledMaterial: THREE.MeshBasicMaterial;
  restY: number;
};

export type Interior = {
  group: THREE.Group;
  armGroup: THREE.Group;
  lensMaterial: THREE.MeshBasicMaterial;
  knob: THREE.Group;
  knobHit: THREE.Mesh;
  buttons: DeckButton[];
};

export function buildInterior(m: Materials): Interior {
  const group = new THREE.Group();
  const { W, D, wall } = DIM;

  /* ---- deck plate ---- */
  const plate = new THREE.Mesh(new THREE.BoxGeometry(W - wall * 2 + 0.02, 0.3, D - wall * 2 + 0.02), m.plate);
  plate.position.set(0, PLATE_Y - 0.15, 0);
  group.add(shadow(plate, false, true));

  /* ---- platter ---- */
  const platter = new THREE.Mesh(new THREE.CylinderGeometry(PLATTER.r, PLATTER.r, 0.04, 96), [
    m.blackMetal,
    m.platterTop,
    m.blackMetal,
  ]);
  platter.position.set(PLATTER.x, PLATE_Y + 0.02, PLATTER.z);
  const bezelRing = new THREE.Mesh(new THREE.TorusGeometry(PLATTER.r + 0.035, 0.04, 12, 96), m.blackMetal);
  bezelRing.rotation.x = Math.PI / 2;
  bezelRing.position.set(PLATTER.x, PLATE_Y + 0.025, PLATTER.z);
  const groove = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.44, 64), m.rubber);
  groove.rotation.x = -Math.PI / 2;
  groove.position.set(PLATTER.x, PLATTER.top + 0.001, PLATTER.z);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.02, 32), m.blackMetal);
  hub.position.set(PLATTER.x, PLATTER.top + 0.01, PLATTER.z);
  const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.2, 24), m.steel);
  spindle.position.set(PLATTER.x, PLATTER.top + 0.11, PLATTER.z);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.07, 24), m.steel);
  tip.position.set(PLATTER.x, PLATTER.top + 0.245, PLATTER.z);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), m.steel);
  ball.position.set(PLATTER.x, PLATTER.top + 0.28, PLATTER.z);
  group.add(shadow(platter), shadow(bezelRing), groove, hub, shadow(spindle), tip, ball);

  /* ---- tonearm / optical pickup ---- */
  const pivot = new THREE.Group();
  pivot.position.set(ARM.x, PLATE_Y, ARM.z);
  const pivotBase = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.12, 32), m.blackMetal);
  pivotBase.position.y = 0.06;
  const pivotCap = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 24), m.steel);
  pivotCap.position.y = 0.24;
  pivot.add(shadow(pivotBase), shadow(pivotCap));

  const armGroup = new THREE.Group();
  armGroup.position.y = ARM.y - PLATE_Y;
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, ARM.len, 14), m.armMat);
  tube.rotation.z = Math.PI / 2;
  tube.position.x = ARM.len / 2;
  const weight = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.22, 24), m.armMat);
  weight.rotation.z = Math.PI / 2;
  weight.position.x = -0.2;
  const head = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.075, 0.14, 3, 0.02), m.armMat);
  head.position.set(ARM.len, -0.005, 0);
  const lensMaterial = new THREE.MeshBasicMaterial({ color: 0x0b0c0f, toneMapped: false });
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 16), lensMaterial);
  lens.position.set(ARM.len, -0.045, 0);
  armGroup.add(shadow(tube), shadow(weight), shadow(head), lens);
  armGroup.rotation.y = -ARM.restAngle;
  pivot.add(armGroup);

  const restPost = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.16, 12), m.blackMetal);
  restPost.position.set(ARM.x, PLATE_Y + 0.08, ARM.z + ARM.len * 0.72);
  group.add(pivot, shadow(restPost));

  /* ---- rotary knob ---- */
  const knob = new THREE.Group();
  knob.position.set(KNOB.x, PLATE_Y, KNOB.z);
  const knobBase = new THREE.Mesh(new THREE.CylinderGeometry(KNOB.r + 0.04, KNOB.r + 0.04, 0.03, 48), m.blackMetal);
  knobBase.position.y = 0.015;
  const knobBody = new THREE.Mesh(new THREE.CylinderGeometry(KNOB.r, KNOB.r, KNOB.h, 64, 1, true), m.knobSide);
  knobBody.position.y = 0.03 + KNOB.h / 2;
  const knobCap = new THREE.Mesh(new THREE.CylinderGeometry(KNOB.r - 0.012, KNOB.r, 0.02, 64), [
    m.knobSide,
    m.knobTop,
    m.blackMetal,
  ]);
  knobCap.position.y = 0.03 + KNOB.h + 0.01;
  const marker = new THREE.Mesh(
    new THREE.BoxGeometry(0.03, 0.012, 0.13),
    new THREE.MeshBasicMaterial({ color: 0xf5f5f7, toneMapped: false }),
  );
  marker.position.set(0, 0.03 + KNOB.h + 0.022, -KNOB.r * 0.62);
  knob.add(shadow(knobBase), shadow(knobBody), shadow(knobCap), marker);
  group.add(knob);

  const knobHit = new THREE.Mesh(new THREE.CylinderGeometry(KNOB.r + 0.08, KNOB.r + 0.08, 0.36, 20), m.hit);
  knobHit.position.set(KNOB.x, PLATE_Y + 0.16, KNOB.z);
  knobHit.name = "knob";
  group.add(knobHit);

  const knobLegend = new THREE.Mesh(
    new THREE.PlaneGeometry(0.62, 0.155),
    new THREE.MeshBasicMaterial({
      map: tex.legendTexture("VOL / SCRUB", { w: 512, h: 128, px: 44 }),
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  knobLegend.rotation.x = -Math.PI / 2;
  knobLegend.position.set(KNOB.x, PLATE_Y + 0.003, KNOB.z + KNOB.r + 0.17);
  group.add(knobLegend);

  /* ---- push buttons ---- */
  const buttons: DeckButton[] = [];
  const capGeo = new RoundedBoxGeometry(0.27, 0.1, 0.19, 3, 0.028);
  const wellGeo = new THREE.BoxGeometry(0.31, 0.02, 0.23);
  const ledGeo = new THREE.BoxGeometry(0.13, 0.014, 0.034);
  for (const def of BUTTONS) {
    const well = new THREE.Mesh(wellGeo, m.rubber);
    well.position.set(def.x, PLATE_Y + 0.005, BUTTON_Z);
    const cap = new THREE.Mesh(capGeo, m.buttonCap);
    const restY = PLATE_Y + 0.068;
    cap.position.set(def.x, restY, BUTTON_Z);
    cap.name = `button-${def.id}`;
    const icon = new THREE.Mesh(
      new THREE.PlaneGeometry(0.17, 0.085),
      new THREE.MeshBasicMaterial({
        map: tex.iconTexture(def.icon),
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    icon.rotation.x = -Math.PI / 2;
    icon.position.y = 0.051;
    cap.add(icon);
    const ledMaterial = new THREE.MeshBasicMaterial({ color: 0x0b0c0f, toneMapped: false });
    const led = new THREE.Mesh(ledGeo, ledMaterial);
    led.position.set(def.x, PLATE_Y + 0.008, BUTTON_Z - 0.2);
    const legend = new THREE.Mesh(
      new THREE.PlaneGeometry(0.3, 0.075),
      new THREE.MeshBasicMaterial({
        map: tex.legendTexture(def.label, { w: 256, h: 64, px: 30 }),
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    legend.rotation.x = -Math.PI / 2;
    legend.position.set(def.x, PLATE_Y + 0.003, BUTTON_Z + 0.2);
    group.add(well, shadow(cap), led, legend);
    buttons.push({ id: def.id, cap, led, ledMaterial, restY });
  }

  /* ---- screws + maker's plate ---- */
  const screwGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.012, 16);
  for (const sx of [1, -1]) {
    for (const sz of [1, -1]) {
      const screw = new THREE.Mesh(screwGeo, m.brass);
      screw.position.set(sx * (W / 2 - wall - 0.14), PLATE_Y + 0.006, sz * (D / 2 - wall - 0.14));
      group.add(screw);
    }
  }
  const badge = new THREE.Mesh(
    new THREE.PlaneGeometry(0.92, 0.23),
    new THREE.MeshStandardMaterial({
      map: tex.badgeTexture(["SUITCASE DECK", "MODEL 06 · STEREO"]),
      metalness: 0.9,
      roughness: 0.38,
    }),
  );
  badge.rotation.x = -Math.PI / 2;
  badge.position.set(1.5, PLATE_Y + 0.004, -1.16);
  group.add(badge);

  return { group, armGroup, lensMaterial, knob, knobHit, buttons };
}

/* -------------------------------------------------------------------- discs */

export type Disc = {
  project: Project;
  group: THREE.Group;
  top: THREE.Mesh;
  material: THREE.ShaderMaterial;
};

export function buildDisc(project: Project, m: Materials): Disc {
  const group = new THREE.Group();
  group.name = `disc-${project.id}`;
  const material = createDiscMaterial({ map: tex.discLabelTexture(project) });
  const top = new THREE.Mesh(new THREE.RingGeometry(DISC_HOLE, DISC_RADIUS, 96, 1), material);
  top.position.z = DISC_THICKNESS / 2;
  top.name = `disc-${project.id}`;
  const bottom = new THREE.Mesh(new THREE.RingGeometry(DISC_HOLE, DISC_RADIUS, 96, 1).rotateX(Math.PI), m.discData);
  bottom.position.z = -DISC_THICKNESS / 2;
  const edge = new THREE.Mesh(
    new THREE.CylinderGeometry(DISC_RADIUS, DISC_RADIUS, DISC_THICKNESS, 96, 1, true).rotateX(Math.PI / 2),
    m.discEdge,
  );
  const inner = new THREE.Mesh(
    new THREE.CylinderGeometry(DISC_HOLE, DISC_HOLE, DISC_THICKNESS, 32, 1, true).rotateX(Math.PI / 2),
    m.discEdgeInner,
  );
  group.add(shadow(top), shadow(bottom), shadow(edge), inner);
  return { project, group, top, material };
}

/* --------------------------------------------------------------------- rack */

export type RackSlot = {
  project: Project;
  index: number;
  sleeve: THREE.Group;
  /** Disc rest transform in the sleeve. */
  rest: THREE.Object3D;
  /** Disc transform when hovered (lifted out of the sleeve). */
  hover: THREE.Object3D;
  hits: THREE.Object3D[];
};

export type Rack = {
  root: THREE.Group;
  slots: RackSlot[];
  width: number;
};

export function buildRack(projects: Project[], m: Materials): Rack {
  const root = new THREE.Group();
  root.name = "rack";
  const n = projects.length;
  const totalW = (n - 1) * RACK.pitch + RACK.sleeveW;
  const railW = totalW + 0.34;

  const rail = new THREE.Mesh(new RoundedBoxGeometry(railW, 0.1, 1.05, 3, 0.03), m.walnut);
  rail.position.set(0, 0.05, -0.12);
  const lip = new THREE.Mesh(new RoundedBoxGeometry(railW, 0.07, 0.05, 2, 0.015), m.brass);
  lip.position.set(0, 0.125, 0.37);
  const back = new THREE.Mesh(new RoundedBoxGeometry(railW, 0.95, 0.05, 2, 0.015), m.walnut);
  back.position.set(0, 0.52, -0.47);
  back.rotation.x = -RACK.lean;
  root.add(shadow(rail), shadow(lip), shadow(back));
  for (const side of [1, -1]) {
    const cheek = new THREE.Mesh(new RoundedBoxGeometry(0.06, 0.46, 0.9, 2, 0.015), m.walnut);
    cheek.position.set(side * (railW / 2 - 0.03), 0.3, -0.14);
    root.add(shadow(cheek));
  }
  const badge = new THREE.Mesh(
    new THREE.PlaneGeometry(0.8, 0.2),
    new THREE.MeshStandardMaterial({
      map: tex.badgeTexture(["DISC RACK", `${projects[0].track} — ${projects[n - 1].track}`]),
      metalness: 0.9,
      roughness: 0.4,
    }),
  );
  badge.position.set(0, 0.052, 0.408);
  root.add(badge);

  const slots: RackSlot[] = [];
  const panelGeo = new THREE.BoxGeometry(RACK.sleeveW, RACK.sleeveH, 0.012);
  const sideGeo = new THREE.BoxGeometry(0.012, RACK.sleeveH, 0.054);
  const bottomGeo = new THREE.BoxGeometry(RACK.sleeveW, 0.012, 0.054);

  projects.forEach((project, i) => {
    const sleeve = new THREE.Group();
    sleeve.position.set(-totalW / 2 + RACK.sleeveW / 2 + i * RACK.pitch, 0.1, 0.16 - i * RACK.step);
    sleeve.rotation.x = -RACK.lean;

    const art = new THREE.MeshStandardMaterial({ map: tex.sleeveTexture(project, i, n), roughness: 0.94 });
    const front = new THREE.Mesh(panelGeo, [m.card, m.card, m.card, m.card, art, m.card]);
    front.position.set(0, RACK.sleeveH / 2, 0.021);
    front.name = `sleeve-${project.id}`;
    const backPanel = new THREE.Mesh(panelGeo, m.card);
    backPanel.position.set(0, RACK.sleeveH / 2, -0.021);
    const bottom = new THREE.Mesh(bottomGeo, m.card);
    bottom.position.set(0, 0.006, 0);
    const left = new THREE.Mesh(sideGeo, m.card);
    left.position.set(-RACK.sleeveW / 2 + 0.006, RACK.sleeveH / 2, 0);
    const right = new THREE.Mesh(sideGeo, m.card);
    right.position.set(RACK.sleeveW / 2 - 0.006, RACK.sleeveH / 2, 0);
    sleeve.add(shadow(front), shadow(backPanel), bottom, left, right);

    const rest = new THREE.Object3D();
    rest.position.set(0, RACK.sleeveH / 2 + 0.3, 0);
    const hover = new THREE.Object3D();
    hover.position.set(0, RACK.sleeveH / 2 + 0.3 + 0.78, 0.66);
    hover.rotation.x = -0.2;
    sleeve.add(rest, hover);
    root.add(sleeve);

    slots.push({ project, index: i, sleeve, rest, hover, hits: [front] });
  });

  return { root, slots, width: railW };
}
