import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { Color, PieceType } from "../game/info";
import type { PieceStyle } from "../game/themes";

export type PieceObj = {
  type: PieceType;
  color: Color;
  root: THREE.Group; // board position + heading
  body: THREE.Group; // animated pose
  lower: THREE.Group;
  upper: THREE.Group; // head, detachable
  upperY: number;
  armR: THREE.Group;
  armL: THREE.Group;
  eyes: THREE.Group;
  weapons: THREE.Group[]; // revealed only in combat
  main: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
  glow: THREE.MeshStandardMaterial;
  crown?: THREE.Group;
  blade?: THREE.Group;
  height: number;
};

export const teamGlow = (c: Color) => (c === "w" ? 0x54d8ff : 0xff3b2f);
export const teamBody = (c: Color) => (c === "w" ? 0xcdbb95 : 0x2c2833);
export const restHeading = (t: PieceType, c: Color) => {
  const base = c === "w" ? Math.PI : 0;
  return t === "n" ? base + (c === "w" ? 1.0 : -1.0) : base;
};

const cache = new Map<string, THREE.BufferGeometry>();
function geo(key: string, make: () => THREE.BufferGeometry) {
  let g = cache.get(key);
  if (!g) cache.set(key, (g = make()));
  return g;
}

const lathe = (key: string, pts: [number, number][]) =>
  geo(key, () => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 36));
const sphere = (r: number) => geo(`s${r}`, () => new THREE.SphereGeometry(r, 24, 18));
const cyl = (rt: number, rb: number, h: number, seg = 20) => geo(`c${rt},${rb},${h},${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg));
const box = (x: number, y: number, z: number, r = 0.015) => geo(`b${x},${y},${z}`, () => new RoundedBoxGeometry(x, y, z, 2, Math.min(r, x / 3, y / 3, z / 3)));
const torus = (r: number, t: number) => geo(`t${r},${t}`, () => new THREE.TorusGeometry(r, t, 10, 36));
const cone = (r: number, h: number) => geo(`k${r},${h}`, () => new THREE.ConeGeometry(r, h, 16));
const octa = (r: number) => geo(`o${r}`, () => new THREE.OctahedronGeometry(r, 0));

export function mesh(g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, parent?: THREE.Object3D) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  o.receiveShadow = true;
  parent?.add(o);
  return o;
}

const horseGeo = () =>
  geo("horse", () => {
    const s = new THREE.Shape();
    s.moveTo(-0.2, 0);
    s.bezierCurveTo(-0.27, 0.25, -0.25, 0.5, -0.05, 0.62);
    s.lineTo(-0.06, 0.76);
    s.lineTo(0.05, 0.64);
    s.bezierCurveTo(0.14, 0.62, 0.2, 0.52, 0.34, 0.36);
    s.quadraticCurveTo(0.37, 0.27, 0.29, 0.23);
    s.quadraticCurveTo(0.2, 0.25, 0.08, 0.33);
    s.quadraticCurveTo(0.02, 0.3, 0.1, 0.2);
    s.quadraticCurveTo(0.2, 0.1, 0.2, 0);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.045, bevelSegments: 4, curveSegments: 16 });
    g.translate(0, 0, -0.08);
    g.rotateY(-Math.PI / 2);
    return g;
  });

const SPEC: Record<PieceType, { neck: number; shoulder: number; width: number; height: number; base: number }> = {
  p: { neck: 0.56, shoulder: 0.44, width: 0.17, height: 0.92, base: 0.3 },
  n: { neck: 0.38, shoulder: 0.5, width: 0.22, height: 1.15, base: 0.34 },
  b: { neck: 0.76, shoulder: 0.64, width: 0.18, height: 1.34, base: 0.33 },
  r: { neck: 0.68, shoulder: 0.56, width: 0.28, height: 1.05, base: 0.37 },
  q: { neck: 1.04, shoulder: 0.8, width: 0.18, height: 1.54, base: 0.37 },
  k: { neck: 1.1, shoulder: 0.84, width: 0.2, height: 1.72, base: 0.38 },
};

function baseProfile(r: number): [number, number][] {
  return [[0, 0], [r, 0], [r + 0.012, 0.03], [r, 0.07], [r - 0.04, 0.085], [r - 0.03, 0.12], [r - 0.07, 0.15]];
}

export function createPiece(type: PieceType, color: Color, style: PieceStyle = "heroic"): PieceObj {
  const white = color === "w";
  const main = new THREE.MeshStandardMaterial({ color: teamBody(color), roughness: white ? 0.32 : 0.26, metalness: white ? 0.12 : 0.55 });
  const accent = new THREE.MeshStandardMaterial({ color: white ? 0xd9a93c : 0x9a3b2c, roughness: 0.28, metalness: 0.9 });
  const glow = new THREE.MeshStandardMaterial({ color: teamGlow(color), emissive: teamGlow(color), emissiveIntensity: 1.5, roughness: 0.4 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xcfd6e2, roughness: 0.2, metalness: 0.95 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x5a3520, roughness: 0.7 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x23242a, roughness: 0.35, metalness: 0.85 });

  const sp = SPEC[type];
  const root = new THREE.Group();
  const body = new THREE.Group();
  const lower = new THREE.Group();
  const upper = new THREE.Group();
  upper.position.y = sp.neck;
  root.add(body);
  body.add(lower, upper);
  let crown: THREE.Group | undefined;
  let blade: THREE.Group | undefined;
  const eyes = new THREE.Group();
  let eyeY = 0, eyeZ = 0, eyeX = 0.055;

  const ring = (r: number, y: number, parent: THREE.Object3D, t = 0.02) => {
    const o = mesh(torus(r, t), accent, 0, y, 0, parent);
    o.rotation.x = Math.PI / 2;
    return o;
  };

  if (type === "p") {
    mesh(lathe("p", [...baseProfile(0.3), [0.14, 0.2], [0.1, 0.36], [0.085, 0.47], [0.17, 0.5], [0.17, 0.54], [0.08, 0.57], [0, 0.57]]), main, 0, 0, 0, lower);
    ring(0.24, 0.13, lower);
    mesh(sphere(0.175), main, 0, 0.17, 0, upper);
    eyeY = 0.19; eyeZ = 0.162;
  } else if (type === "n") {
    mesh(lathe("n", [...baseProfile(0.34), [0.24, 0.22], [0.2, 0.32], [0.25, 0.36], [0.22, 0.4], [0, 0.4]]), main, 0, 0, 0, lower);
    ring(0.28, 0.13, lower);
    mesh(horseGeo(), main, 0, 0, -0.02, upper);
    for (let i = 0; i < 6; i++) {
      const m = mesh(box(0.05, 0.1, 0.07), accent, 0, 0.14 + i * 0.09, -0.22 + Math.max(0, i - 3) * 0.055, upper);
      m.rotation.x = 0.1 + i * 0.14;
    }
    eyeY = 0.5; eyeZ = 0.1; eyeX = 0.12;
  } else if (type === "b") {
    mesh(lathe("b", [...baseProfile(0.33), [0.17, 0.22], [0.11, 0.44], [0.09, 0.66], [0.2, 0.69], [0.2, 0.73], [0.1, 0.77], [0, 0.77]]), main, 0, 0, 0, lower);
    ring(0.26, 0.13, lower);
    ring(0.19, 0.71, lower);
    mesh(lathe("bh", [[0, 0], [0.1, 0], [0.17, 0.1], [0.175, 0.18], [0.13, 0.3], [0.06, 0.4], [0, 0.44]]), main, 0, 0, 0, upper);
    mesh(sphere(0.055), accent, 0, 0.47, 0, upper);
    const slit = mesh(torus(0.155, 0.014), accent, 0, 0.22, 0, upper);
    slit.rotation.x = Math.PI / 2 - 0.65;
    eyeY = 0.13; eyeZ = 0.17;
  } else if (type === "r") {
    mesh(lathe("r", [...baseProfile(0.37), [0.27, 0.2], [0.23, 0.56], [0.3, 0.62], [0.3, 0.68], [0, 0.68]]), main, 0, 0, 0, lower);
    ring(0.31, 0.13, lower);
    ring(0.295, 0.62, lower);
    mesh(cyl(0.3, 0.29, 0.14, 32), main, 0, 0.07, 0, upper);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const m = mesh(box(0.17, 0.16, 0.09), main, Math.sin(a) * 0.255, 0.21, Math.cos(a) * 0.255, upper);
      m.rotation.y = a;
    }
    mesh(box(0.1, 0.17, 0.02), accent, 0, 0.36, 0.265, lower);
    eyeY = 0.08; eyeZ = 0.3; eyeX = 0.08;
  } else if (type === "q") {
    mesh(lathe("q", [...baseProfile(0.37), [0.21, 0.24], [0.13, 0.52], [0.09, 0.92], [0.21, 0.96], [0.21, 1.0], [0.1, 1.05], [0, 1.05]]), main, 0, 0, 0, lower);
    ring(0.3, 0.13, lower);
    ring(0.2, 0.98, lower);
    mesh(lathe("qh", [[0, 0], [0.11, 0], [0.13, 0.12], [0.23, 0.3], [0.17, 0.28], [0.09, 0.34], [0, 0.36]]), main, 0, 0, 0, upper);
    crown = new THREE.Group();
    crown.position.y = 0.3;
    upper.add(crown);
    ring(0.215, -0.01, crown);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      mesh(cone(0.035, 0.12), accent, Math.sin(a) * 0.215, 0.05, Math.cos(a) * 0.215, crown);
      mesh(sphere(0.03), accent, Math.sin(a) * 0.215, 0.12, Math.cos(a) * 0.215, crown);
    }
    mesh(sphere(0.07), accent, 0, 0.13, 0, crown);
    eyeY = 0.15; eyeZ = 0.155;
  } else {
    mesh(lathe("k", [...baseProfile(0.38), [0.23, 0.25], [0.15, 0.56], [0.12, 0.98], [0.23, 1.02], [0.23, 1.06], [0.13, 1.11], [0, 1.11]]), main, 0, 0, 0, lower);
    ring(0.31, 0.13, lower);
    ring(0.22, 1.04, lower);
    mesh(lathe("kh", [[0, 0], [0.13, 0], [0.15, 0.1], [0.22, 0.3], [0.19, 0.33], [0.08, 0.38], [0, 0.39]]), main, 0, 0, 0, upper);
    crown = new THREE.Group();
    crown.position.y = 0.33;
    upper.add(crown);
    ring(0.195, -0.02, crown);
    mesh(box(0.08, 0.28, 0.08), accent, 0, 0.18, 0, crown);
    mesh(box(0.22, 0.08, 0.08), accent, 0, 0.21, 0, crown);
    eyeY = 0.16; eyeZ = 0.165;
  }

  // battle eyes
  for (const s of [-1, 1]) {
    const e = mesh(sphere(0.027), glow, s * eyeX, eyeY, eyeZ, eyes);
    e.scale.set(1.3, 0.7, 0.8);
    e.rotation.z = s * 0.35;
    e.castShadow = false;
  }
  eyes.scale.setScalar(0.001);
  eyes.visible = false;
  upper.add(eyes);

  // arms (hidden until combat)
  const armLen = type === "p" ? 0.24 : 0.3;
  const makeArm = (side: number) => {
    const arm = new THREE.Group();
    arm.position.set(side * (sp.width + 0.02), sp.shoulder, 0);
    mesh(sphere(0.075), accent, 0, 0, 0, arm);
    mesh(cyl(0.042, 0.035, armLen), main, 0, -armLen / 2, 0, arm);
    mesh(sphere(0.058), accent, 0, -armLen, 0, arm);
    const hand = new THREE.Group();
    hand.position.y = -armLen;
    arm.add(hand);
    arm.visible = false;
    arm.scale.setScalar(0.001);
    body.add(arm);
    return { arm, hand };
  };
  // the piece faces +Z, so its right hand is on -X
  const R = makeArm(-1);
  const L = makeArm(1);
  const weapons: THREE.Group[] = [];
  const weapon = (parent: THREE.Object3D, rx = Math.PI / 2) => {
    const w = new THREE.Group();
    w.rotation.x = rx;
    w.visible = false;
    w.scale.setScalar(0.001);
    parent.add(w);
    weapons.push(w);
    return w;
  };

  if (type === "p") {
    const spear = weapon(R.hand);
    mesh(cyl(0.022, 0.022, 0.95), wood, 0, 0.2, 0, spear);
    mesh(cone(0.065, 0.22), steel, 0, 0.78, 0, spear);
    mesh(torus(0.035, 0.014), accent, 0, 0.66, 0, spear).rotation.x = Math.PI / 2;
    const shield = weapon(L.hand, 0);
    mesh(cyl(0.2, 0.2, 0.035, 32), accent, 0, -0.06, 0, shield);
    mesh(cyl(0.165, 0.165, 0.045, 32), main, 0, -0.06, 0, shield);
    mesh(sphere(0.055), accent, 0, -0.09, 0, shield);
  } else if (type === "n") {
    const lance = weapon(R.hand);
    mesh(cyl(0.025, 0.025, 0.3), wood, 0, -0.05, 0, lance);
    mesh(cone(0.13, 0.16), accent, 0, 0.16, 0, lance);
    mesh(cone(0.07, 1.05), steel, 0, 0.72, 0, lance);
    mesh(box(0.22, 0.13, 0.012), glow, 0.12, 0.3, 0, lance).castShadow = false;
    const shield = weapon(L.hand, 0);
    mesh(box(0.28, 0.04, 0.36, 0.1), accent, 0, -0.06, 0, shield);
    mesh(box(0.2, 0.05, 0.28, 0.08), main, 0, -0.065, 0, shield);
  } else if (type === "b") {
    const staff = weapon(R.hand);
    mesh(cyl(0.022, 0.028, 1.1), wood, 0, 0.2, 0, staff);
    mesh(torus(0.11, 0.022), accent, 0, 0.86, 0, staff);
    mesh(sphere(0.07), glow, 0, 0.86, 0, staff);
    mesh(cone(0.035, 0.14), accent, 0, 1.03, 0, staff);
  } else if (type === "r") {
    const cannon = weapon(upper, 0);
    cannon.position.set(0, 0.34, 0);
    const barrel = mesh(cyl(0.13, 0.17, 0.66), iron, 0, 0.06, 0.14, cannon);
    barrel.rotation.x = Math.PI / 2;
    mesh(torus(0.14, 0.035), accent, 0, 0.06, 0.47, cannon);
    mesh(torus(0.17, 0.03), accent, 0, 0.06, -0.1, cannon);
    mesh(sphere(0.1), glow, 0, 0.06, 0.42, cannon).scale.z = 0.5;
    mesh(box(0.34, 0.12, 0.2), wood, 0, -0.1, 0, cannon);
    for (const hand of [R.hand, L.hand]) {
      const fist = weapon(hand, 0);
      mesh(box(0.16, 0.16, 0.16, 0.04), iron, 0, -0.05, 0, fist);
      mesh(box(0.17, 0.04, 0.17), accent, 0, 0, 0, fist);
    }
  } else if (type === "q") {
    const bladeShape = geo("moonblade", () => {
      const s = new THREE.Shape();
      s.moveTo(-0.035, 0);
      s.quadraticCurveTo(-0.02, 0.5, 0.2, 0.76);
      s.quadraticCurveTo(0.17, 0.42, 0.06, 0);
      s.closePath();
      return new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1 });
    });
    for (const [hand, s] of [[R.hand, -1], [L.hand, 1]] as const) {
      const w = weapon(hand);
      const b = mesh(bladeShape, glow, 0, 0.06, -0.006, w);
      if (s < 0) { b.rotation.y = Math.PI; b.position.z = 0.006; }
      mesh(box(0.14, 0.035, 0.05), accent, 0, 0.05, 0, w);
      mesh(cyl(0.022, 0.022, 0.14), iron, 0, -0.03, 0, w);
    }
  } else {
    const sword = weapon(R.hand);
    blade = new THREE.Group();
    sword.add(blade);
    mesh(cyl(0.03, 0.03, 0.22), wood, 0, -0.03, 0, blade);
    mesh(sphere(0.05), accent, 0, -0.17, 0, blade);
    mesh(box(0.36, 0.06, 0.08), accent, 0, 0.1, 0, blade);
    mesh(box(0.14, 0.82, 0.035), steel, 0, 0.53, 0, blade);
    mesh(box(0.035, 0.7, 0.045), glow, 0, 0.5, 0, blade);
    const tip = mesh(cone(0.075, 0.18), steel, 0, 1.03, 0, blade);
    tip.scale.z = 0.3;
  }

  // ---------- other physical designs ----------
  // Rule for every decoration below: it must sit on a surface we actually know
  // — the base rim (radius `sp.base`) or the face (the eye points). Nothing is
  // placed "somewhere near the body", which is what makes trim look glued on.
  const baseR = sp.base;
  if (style === "spiked") {
    // Bone Legion: a collar and a jaw of teeth on the base rim, horns on the head.
    const collar = ring(baseR * 0.9, 0.055, lower, 0.028);
    collar.castShadow = false;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const tooth = mesh(cone(0.04, 0.11), accent, Math.sin(a) * baseR * 0.92, 0.1, Math.cos(a) * baseR * 0.92, lower);
      tooth.rotation.x = -Math.cos(a) * 0.5;
      tooth.rotation.z = Math.sin(a) * 0.5;
    }
    for (const s of [-1, 1]) {
      const horn = mesh(cone(0.04, 0.16), accent, s * eyeX * 2.2, eyeY + 0.1, eyeZ * 0.35, upper);
      horn.rotation.z = -s * 0.45;
    }
  } else if (style === "colossus") {
    // Iron Colossus: heavy, wide and low, with armoured rims instead of trim.
    lower.scale.set(1.12, 1.0, 1.12);
    upper.scale.setScalar(1.1);
    const boot = ring(baseR * 0.99, 0.05, lower, 0.045);
    boot.castShadow = false;
    const belt = ring(baseR * 0.86, 0.14, lower, 0.03);
    belt.castShadow = false;
  } else if (style === "wisp") {
    // Astral Wisp: floats off the square and tapers into a tail.
    const hover = 0.17;
    lower.position.y = hover;
    upper.position.y = sp.neck + hover;
    lower.scale.y = 0.58;
    upper.scale.setScalar(0.95);
    const tail = mesh(cone(baseR * 0.84, 0.3), main, 0, -0.11, 0, lower);
    tail.rotation.x = Math.PI;
    const halo = new THREE.Mesh(torus(baseR * 1.1, 0.017), glow);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.045;
    halo.castShadow = false;
    root.add(halo);
    main.transparent = true;
    main.opacity = 0.93;
  } else if (style === "mech") {
    // Clockwork: a gear collar on the base rim and a lit visor across the face.
    mesh(cyl(baseR * 0.99, baseR * 1.03, 0.05, 24), accent, 0, 0.05, 0, lower).castShadow = false;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const tooth = mesh(box(0.048, 0.048, 0.048), accent, Math.sin(a) * baseR * 1.0, 0.05, Math.cos(a) * baseR * 1.0, lower);
      tooth.rotation.y = a;
      tooth.castShadow = false;
    }
    const visor = mesh(box(eyeX * 2.9, 0.045, 0.04, 0.008), glow, 0, eyeY + 0.01, eyeZ + 0.015, upper);
    visor.castShadow = false;
    const plate = mesh(box(eyeX * 3.2, 0.16, 0.03, 0.01), accent, 0, eyeY - 0.06, eyeZ - 0.005, upper);
    plate.castShadow = false;
  } else if (style === "chibi") {
    // Chibi Knights: short body, oversized head, boots on the plinth.
    lower.scale.set(1.06, 0.62, 1.06);
    upper.scale.setScalar(type === "n" ? 1.16 : 1.3); // the horse head is wide already
    upper.position.y = sp.neck * 0.62;
    for (const s of [-1, 1]) {
      const boot = mesh(sphere(0.085), accent, s * 0.11, 0.09, baseR * 0.55, lower);
      boot.scale.set(1, 0.55, 1.35);
    }

  } else if (style === "shard") {
    // Prism Shards: a narrow faceted body, crystal crest on the head and studs
    // standing on the base rim.
    lower.scale.set(0.92, 1.05, 0.92);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const stud = mesh(octa(0.055), glow, Math.sin(a) * baseR * 0.9, 0.09, Math.cos(a) * baseR * 0.9, lower);
      stud.rotation.set(a * 0.5, a, 0.2);
      stud.castShadow = false;
    }
    const crest = mesh(octa(0.085), accent, 0, eyeY + 0.1, 0, upper);
    crest.rotation.z = 0.28;
    crest.rotation.y = 0.5;
  }

  root.rotation.y = restHeading(type, color);
  return { type, color, root, body, lower, upper, upperY: upper.position.y, armR: R.arm, armL: L.arm, eyes, weapons, main, accent, glow, crown, blade, height: sp.height };
}
