// Choreography: one unique attack per attacker type and one unique death per victim type.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { sfx } from "../audio";
import type { PieceType } from "../game/info";
import { ease, Fx, type Ease } from "./fx";
import { mesh, teamBody, teamGlow, type PieceObj } from "./pieces";

export type KillCtx = {
  fx: Fx;
  a: PieceObj; // attacker
  v: PieceObj; // victim
  dir: THREE.Vector3; // attacker -> victim
  heading: number;
  vpos: THREE.Vector3;
  impact: () => void; // triggers the death animation
};

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rnd = (s: number) => (Math.random() - 0.5) * s;
const at = (p: THREE.Vector3, y: number) => V(p.x, y, p.z);

export function jump(fx: Fx, o: THREE.Object3D, to: THREE.Vector3, height: number, dur: number, e: Ease = ease.inOut) {
  const from = o.position.clone();
  return fx.tween(dur, (t) => {
    o.position.lerpVectors(from, to, t);
    o.position.y += Math.sin(Math.PI * t) * height;
  }, e);
}

const arm = (fx: Fx, g: THREE.Group, x: number, dur: number, e: Ease = ease.inOut, z?: number) => {
  const sx = g.rotation.x, sz = g.rotation.z;
  return fx.tween(dur, (t) => {
    g.rotation.x = sx + (x - sx) * t;
    if (z !== undefined) g.rotation.z = sz + (z - sz) * t;
  }, e);
};

const rot = (fx: Fx, o: THREE.Object3D, axis: "x" | "y" | "z", to: number, dur: number, e: Ease = ease.inOut) => {
  const s = o.rotation[axis];
  return fx.tween(dur, (t) => (o.rotation[axis] = s + (to - s) * t), e);
};

/** Show or hide arms, weapons and glowing eyes. */
export function equip(fx: Fx, p: PieceObj, on: boolean) {
  const parts: THREE.Object3D[] = [p.armR, p.armL, p.eyes, ...p.weapons];
  if (on) {
    parts.forEach((o) => (o.visible = true));
    p.armR.rotation.set(-0.3, 0, -0.25);
    p.armL.rotation.set(-0.3, 0, 0.25);
  }
  return fx.tween(on ? 0.45 : 0.3, (t) => {
    const k = Math.max(0.001, on ? t : 1 - t);
    parts.forEach((o) => o.scale.setScalar(k));
  }, on ? ease.back : ease.in).then(() => {
    if (!on) parts.forEach((o) => (o.visible = false));
  });
}

export const strikeDistance: Record<PieceType, number> = { p: 1.0, n: 1.15, b: 1.6, r: 1.8, q: 1.05, k: 1.05 };

const clang = (c: KillCtx, p: THREE.Vector3, n = 24) => {
  sfx.clash();
  c.fx.burst(p, 0xffd27a, n, { speed: 3.5, size: 0.09, gravity: 8, life: 0.5 });
  c.fx.flash(p, 0xffc060, 8, 0.2);
};

const flinch = (c: KillCtx, amount: number) => {
  const b = c.v.body;
  const x = b.rotation.x, z = b.position.z;
  return c.fx.tween(0.22, (t) => {
    const k = Math.sin(t * Math.PI);
    b.rotation.x = x - k * amount;
    b.position.z = z - k * amount * 0.4;
  }, ease.linear);
};

export const attacks: Record<PieceType, (c: KillCtx) => Promise<void>> = {
  // Pawn: shield bash, triple spear jab, leaping skewer
  async p(c) {
    const { fx, a, vpos, dir } = c;
    const home = a.root.position.clone();
    sfx.cry();
    await Promise.all([arm(fx, a.armL, -1.5, 0.35, ease.back, -0.5), arm(fx, a.armR, -0.15, 0.35)]);
    await jump(fx, a.root, home.clone(), 0.3, 0.3);
    fx.dust(home, 12);
    sfx.whoosh();
    await jump(fx, a.root, vpos.clone().addScaledVector(dir, -0.55), 0.08, 0.22, ease.in);
    clang(c, at(vpos, 0.55).addScaledVector(dir, -0.25));
    void flinch(c, 0.35);
    fx.shake(0.08);
    await jump(fx, a.root, home.clone(), 0.2, 0.3, ease.out);
    await arm(fx, a.armL, -0.5, 0.15, ease.out, 0.3);
    for (let i = 0; i < 3; i++) {
      await Promise.all([arm(fx, a.armR, 0.5, 0.1), rot(fx, a.body, "x", -0.12, 0.1)]);
      await Promise.all([arm(fx, a.armR, -0.25, 0.07, ease.in), rot(fx, a.body, "x", 0.35, 0.07, ease.in)]);
      clang(c, at(vpos, 0.45 + i * 0.12).addScaledVector(dir, -0.15), 14);
      void flinch(c, 0.18);
    }
    await Promise.all([rot(fx, a.body, "x", -0.2, 0.2), arm(fx, a.armR, -2.7, 0.2)]);
    sfx.whoosh();
    fx.slowmo(0.35, 0.55);
    await Promise.all([
      jump(fx, a.root, vpos.clone().addScaledVector(dir, -0.6), 1.1, 0.5, ease.linear),
      fx.wait(0.22).then(() => Promise.all([arm(fx, a.armR, 0.35, 0.25, ease.in), rot(fx, a.body, "x", 0.45, 0.25, ease.in)])),
    ]);
    sfx.stab();
    fx.shake(0.2);
    c.impact();
    fx.burst(at(vpos, 0.6), teamGlow(a.color), 50, { speed: 3 });
    await fx.wait(0.45);
    await rot(fx, a.body, "x", 0, 0.25);
  },

  // Knight: rear up, somersault high, lance dive
  async n(c) {
    const { fx, a, vpos, dir } = c;
    sfx.neigh();
    await Promise.all([rot(fx, a.body, "x", -0.65, 0.4, ease.back), arm(fx, a.armR, -2.6, 0.4)]);
    await fx.wait(0.2);
    await rot(fx, a.body, "x", 0.2, 0.15, ease.in);
    fx.dust(a.root.position, 35);
    fx.shockwave(a.root.position, teamGlow(a.color), 1.2, 0.4);
    sfx.whoosh();
    const apex = at(vpos, 2.4).addScaledVector(dir, -1.1);
    const from = a.root.position.clone();
    await fx.tween(0.7, (t) => {
      a.root.position.lerpVectors(from, apex, t);
      a.root.position.y = 2.4 * Math.sin((t * Math.PI) / 2);
      a.body.rotation.x = 0.2 + t * Math.PI * 2;
    }, ease.out);
    a.body.rotation.x = 0.2;
    fx.burst(a.root.position, teamGlow(a.color), 40, { speed: 1.5, gravity: 0, life: 0.7 });
    fx.slowmo(0.3, 0.5);
    await Promise.all([rot(fx, a.body, "x", 0.75, 0.3), arm(fx, a.armR, 0.35, 0.3)]);
    sfx.whoosh();
    const start = a.root.position.clone();
    const end = at(vpos, 0).addScaledVector(dir, -0.75);
    let acc = 0;
    await fx.tween(0.32, (t) => {
      a.root.position.lerpVectors(start, end, t);
      if (++acc % 2 === 0) fx.burst(at(a.root.position, a.root.position.y + 0.5), 0xffa640, 8, { speed: 0.5, gravity: -1, life: 0.4 });
    }, ease.in);
    sfx.stab();
    sfx.boom();
    fx.shake(0.4);
    c.impact();
    fx.shockwave(vpos, 0xffa640, 2.4, 0.7);
    fx.cracks(vpos, 0xff8020);
    fx.dust(vpos, 60);
    await fx.wait(0.55);
    await rot(fx, a.body, "x", 0, 0.3);
    sfx.neigh();
    await rot(fx, a.body, "x", -0.45, 0.3, ease.back);
    await rot(fx, a.body, "x", 0, 0.25);
  },

  // Bishop: levitate, rune circle, lift the foe, lightning + pillar of light
  async b(c) {
    const { fx, a, v, vpos } = c;
    const col = a.color === "w" ? 0xffe69a : 0xc04bff;
    sfx.magic();
    fx.dimTarget = 0.7;
    const y0 = a.root.position.y;
    await Promise.all([
      fx.tween(0.7, (t) => (a.root.position.y = y0 + t * 0.6)),
      arm(fx, a.armR, -1.2, 0.6),
      arm(fx, a.armL, -2.5, 0.6, ease.inOut, 0.7),
    ]);
    const circle = new THREE.Group();
    const cm = new THREE.MeshBasicMaterial({ color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    for (const [r, seg] of [[0.75, 64], [0.55, 6], [0.55, 3], [0.3, 64]]) {
      const m = new THREE.Mesh(new THREE.RingGeometry(r - 0.025, r, seg), cm);
      m.rotation.x = -Math.PI / 2;
      circle.add(m);
    }
    circle.position.set(vpos.x, 0.04, vpos.z);
    fx.scene.add(circle);
    let spinning = true;
    fx.add((dt) => {
      circle.children.forEach((m, i) => (m.rotation.z += dt * (i % 2 ? -3 : 2)));
      if (spinning) fx.burst(V(vpos.x + rnd(1.2), 0.1, vpos.z + rnd(1.2)), col, 1, { speed: 0.1, gravity: -2.5, life: 0.8, size: 0.1 });
      return spinning;
    });
    await fx.tween(0.4, (t) => circle.scale.setScalar(t), ease.back);
    sfx.charge();
    await fx.tween(0.9, (t) => {
      v.root.position.y = t * 0.75;
      v.body.rotation.y = t * t * Math.PI * 3;
      v.body.rotation.z = Math.sin(t * 25) * 0.15 * t;
    });
    a.root.updateWorldMatrix(true, true);
    const orb = a.weapons[0].localToWorld(V(0, 0.86, 0));
    sfx.zap();
    fx.lightning(orb, at(vpos, 1.3), col, 0.55);
    fx.lightning(orb, at(vpos, 1.0), col, 0.55);
    fx.flash(orb, col, 20, 0.5);
    fx.shake(0.12);
    await fx.wait(0.45);
    fx.slowmo(0.4, 0.45);
    fx.beam(vpos, col, 0.6, 1.3);
    fx.lightning(V(vpos.x, 7, vpos.z), at(vpos, 0.7), col, 0.5);
    sfx.boom();
    fx.flash(at(vpos, 2), col, 50, 0.8);
    fx.shake(0.35);
    c.impact();
    fx.shockwave(vpos, col, 2.2, 0.8);
    await fx.wait(0.9);
    spinning = false;
    void fx.tween(0.4, (t) => (cm.opacity = 1 - t)).then(() => {
      fx.scene.remove(circle);
      circle.children.forEach((m) => (m as THREE.Mesh).geometry.dispose());
      cm.dispose();
    });
    fx.dimTarget = 0;
    const y1 = a.root.position.y;
    await Promise.all([fx.tween(0.4, (t) => (a.root.position.y = y1 * (1 - t))), arm(fx, a.armL, -0.3, 0.4, ease.inOut, 0.25)]);
  },

  // Rook: fists slam, cannon deploys, charge, fire a flaming cannonball
  async r(c) {
    const { fx, a, vpos } = c;
    await Promise.all([arm(fx, a.armR, -2.4, 0.3), arm(fx, a.armL, -2.4, 0.3)]);
    await Promise.all([arm(fx, a.armR, -0.3, 0.14, ease.in), arm(fx, a.armL, -0.3, 0.14, ease.in)]);
    sfx.boom();
    fx.shake(0.2);
    fx.dust(a.root.position, 40);
    fx.cracks(a.root.position, 0xffaa33, 1.3);
    await Promise.all([arm(fx, a.armR, -1.3, 0.4, ease.back, -0.7), arm(fx, a.armL, -1.3, 0.4, ease.back, 0.7), rot(fx, a.body, "x", 0.12, 0.4)]);
    a.root.updateWorldMatrix(true, true);
    const muzzle = a.weapons[0].localToWorld(V(0, 0.06, 0.55));
    sfx.charge();
    for (let i = 0; i < 9; i++) {
      const p = muzzle.clone().add(new THREE.Vector3().randomDirection().multiplyScalar(0.5));
      fx.lightning(p, muzzle, 0xff9930, 0.12);
      fx.burst(muzzle, 0xffb040, 6 + i, { speed: 0.8, gravity: 0, life: 0.3, size: 0.08 + i * 0.012 });
      a.body.position.x = (i % 2 ? 1 : -1) * 0.015;
      await fx.wait(0.09);
    }
    a.body.position.x = 0;
    sfx.cannon();
    fx.flash(muzzle, 0xffaa40, 40, 0.4);
    fx.shake(0.25);
    fx.burst(muzzle, 0xffd080, 70, { speed: 3.5, gravity: 0, life: 0.45, size: 0.18, drag: 6 });
    fx.burst(muzzle, 0x666066, 30, { speed: 1.5, gravity: -0.6, life: 1.4, size: 0.4, add: false, drag: 3 });
    void fx.tween(0.45, (t) => (a.body.position.z = -Math.sin(t * Math.PI) * 0.35), ease.out);
    const ball = mesh(new THREE.SphereGeometry(0.17, 20, 16), new THREE.MeshStandardMaterial({ color: 0x181210, emissive: 0xff5a10, emissiveIntensity: 1.6, metalness: 0.7, roughness: 0.3 }), muzzle.x, muzzle.y, muzzle.z, fx.scene);
    const target = at(vpos, 0.55);
    fx.slowmo(0.35, 0.6);
    await fx.tween(0.38, (t) => {
      ball.position.lerpVectors(muzzle, target, t);
      ball.position.y += Math.sin(t * Math.PI) * 0.45;
      fx.burst(ball.position, 0xff7a20, 9, { speed: 0.4, gravity: -1.5, life: 0.35, size: 0.2 });
    }, ease.linear);
    fx.scene.remove(ball);
    ball.geometry.dispose();
    (ball.material as THREE.Material).dispose();
    sfx.boom();
    c.impact();
    fx.shake(0.45);
    fx.flash(target, 0xff6a10, 60, 0.7);
    fx.burst(target, 0xff8a20, 110, { speed: 5, size: 0.28, gravity: 2, life: 0.8, drag: 3 });
    fx.burst(target, 0xffee99, 50, { speed: 6, size: 0.1, life: 1.1 });
    fx.burst(target, 0x403838, 40, { speed: 2, size: 0.55, gravity: -0.8, life: 1.6, add: false, drag: 3 });
    fx.shockwave(vpos, 0xff8020, 2.2);
    fx.cracks(vpos, 0xff5510, 1.9);
    await fx.wait(0.8);
    await rot(fx, a.body, "x", 0, 0.25);
  },

  // Queen: blink-dash slashes from every side, then a whirlwind finisher
  async q(c) {
    const { fx, a, v, vpos, heading } = c;
    const col = teamGlow(a.color);
    sfx.draw();
    await Promise.all([arm(fx, a.armR, -1.6, 0.35, ease.back, -1.2), arm(fx, a.armL, -1.6, 0.35, ease.back, 1.2)]);
    const spot = a.root.position.clone();
    const blink = async (p: THREE.Vector3) => {
      fx.burst(at(a.root.position, 0.8), col, 18, { speed: 1.5, gravity: 0, life: 0.35 });
      await fx.tween(0.07, (t) => a.root.scale.set(1 - t * 0.95, 1 + t * 0.6, 1 - t * 0.95));
      a.root.position.copy(p);
      await fx.tween(0.07, (t) => a.root.scale.set(0.05 + t * 0.95, 1.6 - t * 0.6, 0.05 + t * 0.95));
    };
    for (let i = 0; i < 5; i++) {
      const ang = heading + i * 2.51 + 0.9;
      const off = V(Math.sin(ang), 0, Math.cos(ang)).multiplyScalar(1.05);
      await blink(vpos.clone().add(off));
      a.root.rotation.y = ang + Math.PI;
      sfx.whoosh();
      await jump(fx, a.root, vpos.clone().sub(off), 0.05, 0.14, ease.linear);
      sfx.clash();
      fx.slash(at(vpos, 0.55 + (i % 3) * 0.2), col, ang + Math.PI / 2, rnd(2), 0.85);
      fx.burst(at(vpos, 0.7), col, 20, { speed: 3, life: 0.4, size: 0.09 });
      fx.shake(0.08);
      void flinch(c, 0.25);
      v.body.rotation.y += 0.5;
    }
    await blink(spot);
    a.root.rotation.y = heading;
    fx.slowmo(0.4, 0.7);
    sfx.whoosh();
    await Promise.all([
      jump(fx, a.root, at(vpos, 0).addScaledVector(c.dir, -0.7), 1.7, 0.7),
      rot(fx, a.body, "y", Math.PI * 6, 0.7),
      arm(fx, a.armR, -0.2, 0.7, ease.inOut, -1.55),
      arm(fx, a.armL, -0.2, 0.7, ease.inOut, 1.55),
    ]);
    a.body.rotation.y = 0;
    fx.slash(at(vpos, 0.7), col, heading, 0.75, 1.3, 0.6);
    fx.slash(at(vpos, 0.7), 0xffffff, heading, -0.75, 1.3, 0.6);
    sfx.clash();
    sfx.stab();
    fx.flash(at(vpos, 1.2), col, 40, 0.6);
    fx.shake(0.3);
    c.impact();
    fx.shockwave(vpos, col, 2, 0.6);
    await fx.wait(0.7);
  },

  // King: sword grows, lightning charges it, slow-motion royal execution
  async k(c) {
    const { fx, a, vpos, dir, heading } = c;
    const col = a.color === "w" ? 0xffc53d : 0xff3018;
    sfx.draw();
    fx.dimTarget = 0.85;
    const sword = a.weapons[0];
    await Promise.all([arm(fx, a.armR, -2.5, 0.6), rot(fx, sword, "x", 2.65, 0.6), arm(fx, a.armL, -2.6, 0.6, ease.inOut, -0.3), rot(fx, a.body, "x", -0.15, 0.6)]);
    sfx.charge();
    await fx.tween(0.55, (t) => a.blade!.scale.setScalar(1 + t * 0.9), ease.back);
    for (let i = 0; i < 3; i++) {
      a.root.updateWorldMatrix(true, true);
      const tip = a.blade!.localToWorld(V(0, 1.0, 0));
      sfx.zap();
      fx.lightning(V(tip.x + rnd(3), 7, tip.z + rnd(3)), tip, col, 0.22);
      fx.flash(tip, col, 30, 0.3);
      fx.burst(tip, col, 30, { speed: 2, life: 0.5 });
      fx.shockwave(a.root.position, col, 1.1 + i * 0.3, 0.45);
      fx.shake(0.1 + i * 0.05);
      await fx.wait(0.23);
    }
    fx.slowmo(0.3, 0.8);
    sfx.whoosh();
    const spot = at(vpos, 0).addScaledVector(dir, -0.95);
    await jump(fx, a.root, at(spot, 0.9).addScaledVector(dir, -0.3), 0.5, 0.35, ease.out);
    await Promise.all([
      jump(fx, a.root, spot, 0, 0.22, ease.in),
      arm(fx, a.armR, -0.35, 0.22, ease.in),
      rot(fx, sword, "x", 1.9, 0.22, ease.in),
      arm(fx, a.armL, -0.6, 0.22, ease.in),
      rot(fx, a.body, "x", 0.5, 0.22, ease.in),
    ]);
    fx.slash(at(vpos, 0.9), col, heading + Math.PI / 2, 0, 1.4, 0.55);
    sfx.clash();
    sfx.boom();
    c.impact();
    fx.shake(0.6);
    fx.flash(at(vpos, 1), col, 80, 0.9);
    fx.cracks(vpos, col, 2.6);
    fx.shockwave(vpos, col, 3.2, 0.9);
    for (let i = 0; i < 6; i++) {
      const p = vpos.clone().addScaledVector(dir, -0.3 + i * 0.38);
      fx.burst(at(p, 0.05), col, 28, { speed: 0.8, up: 5, gravity: 5, life: 0.9, size: 0.2 });
      await fx.wait(0.05);
    }
    await fx.wait(0.6);
    fx.dimTarget = 0;
    await Promise.all([rot(fx, a.body, "x", 0, 0.3), fx.tween(0.3, (t) => a.blade!.scale.setScalar(1.9 - t * 0.9))]);
    await Promise.all([arm(fx, a.armR, -1.5, 0.3, ease.back), rot(fx, sword, "x", Math.PI / 2, 0.3)]);
  },
};

/** Pop the head off the piece and send it flying. */
function detach(fx: Fx, obj: THREE.Object3D, vel: THREE.Vector3, spin = 9, life = 2.4, radius = 0.12) {
  obj.updateWorldMatrix(true, false);
  fx.debris(obj, vel, V(rnd(spin), rnd(spin), rnd(spin)), life, radius);
}

const shrinkAway = (fx: Fx, o: THREE.Object3D, dur = 0.45) =>
  fx.tween(dur, (t) => o.scale.setScalar(Math.max(0.001, 1 - t)), ease.in);

function chunks(fx: Fx, pos: THREE.Vector3, dir: THREE.Vector3, mat: THREE.Material, geo: THREE.BufferGeometry, n: number, height: number, force: number) {
  for (let i = 0; i < n; i++) {
    const m = mesh(geo, mat, pos.x + rnd(0.4), pos.y + 0.1 + Math.random() * height, pos.z + rnd(0.4), fx.scene);
    m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    m.scale.setScalar(0.5 + Math.random() * 0.8);
    const vel = V(rnd(force * 1.6), 1 + Math.random() * force, rnd(force * 1.6)).addScaledVector(dir, force * 0.6);
    fx.debris(m, vel, V(rnd(12), rnd(12), rnd(12)), 2 + Math.random(), 0.05);
  }
}

const brickGeo = new RoundedBoxGeometry(0.16, 0.1, 0.11, 1, 0.015);
const shardGeo = new THREE.TetrahedronGeometry(0.11);
const bitGeo = new THREE.IcosahedronGeometry(0.06);

const local = (p: PieceObj, worldDir: THREE.Vector3) => worldDir.clone().applyQuaternion(p.root.quaternion.clone().invert());

export const deaths: Record<PieceType, (c: KillCtx) => Promise<void>> = {
  // Pawn: helmet pops off, body spins like a top, tumbles and bursts
  async p(c) {
    const { fx, v, dir } = c;
    sfx.stab();
    detach(fx, v.upper, dir.clone().multiplyScalar(1.6).add(V(rnd(1), 4.2, rnd(1))), 18);
    const from = v.root.position.clone();
    const to = from.clone().addScaledVector(dir, 0.9).setY(0);
    const axis = local(v, V(dir.z, 0, -dir.x));
    await fx.tween(0.85, (t) => {
      v.root.position.lerpVectors(from, to, t);
      v.root.position.y += Math.sin(t * Math.PI) * 0.9;
      v.body.quaternion.setFromAxisAngle(axis, t * 1.57);
      v.lower.rotation.y = t * 22;
    }, ease.out);
    sfx.move();
    fx.dust(to, 25);
    await jump(fx, v.root, to.clone().addScaledVector(dir, 0.2), 0.22, 0.3);
    fx.burst(at(v.root.position, 0.2), teamBody(v.color), 45, { speed: 2.5, size: 0.11, add: false, life: 0.9 });
    chunks(fx, at(v.root.position, 0), dir, v.main, bitGeo, 14, 0.2, 2);
    await shrinkAway(fx, v.root, 0.3);
  },

  // Knight: rears and whinnies, horse head is severed, body keels over
  async n(c) {
    const { fx, v, dir } = c;
    sfx.neigh();
    await Promise.all([rot(fx, v.body, "x", -0.8, 0.35, ease.out), fx.tween(0.35, (t) => (v.upper.rotation.z = Math.sin(t * 30) * 0.2))]);
    fx.slash(at(v.root.position, 0.55), 0xffffff, Math.atan2(dir.x, dir.z) + 1.57, 0.2, 0.7, 0.3);
    sfx.clash();
    detach(fx, v.upper, dir.clone().multiplyScalar(1.3).add(V(rnd(1.5), 3.8, rnd(1.5))), 10, 2.6, 0.1);
    fx.burst(at(v.root.position, 0.5), 0xffb347, 50, { speed: 2.5, up: 2.5, size: 0.1 });
    await rot(fx, v.body, "x", 0, 0.25);
    await rot(fx, v.body, "z", 1.57, 0.55, ease.in);
    sfx.boom();
    fx.shake(0.15);
    fx.dust(v.root.position, 40);
    chunks(fx, at(v.root.position, 0), dir, v.accent, shardGeo, 10, 0.4, 2);
    await fx.wait(0.35);
    await shrinkAway(fx, v.root);
  },

  // Bishop: mitre splits in two, body dissolves into light, soul ascends
  async b(c) {
    const { fx, v, vpos } = c;
    const y = v.root.position.y;
    sfx.magic();
    const side = V(-c.dir.z, 0, c.dir.x);
    for (const s of [-1, 1]) {
      const half = v.upper.clone(true);
      half.scale.set(0.55, 1, 1);
      v.upper.updateWorldMatrix(true, false);
      v.upper.getWorldPosition(half.position);
      half.position.addScaledVector(side, s * 0.08);
      half.quaternion.copy(v.root.quaternion);
      fx.scene.add(half);
      fx.debris(half, side.clone().multiplyScalar(s * 1.3).setY(2.2), V(0, 0, s * 5), 2.2, 0.12);
    }
    v.upper.visible = false;
    v.eyes.visible = false;
    const soul = mesh(new THREE.SphereGeometry(0.13, 20, 16), new THREE.MeshBasicMaterial({ color: 0xfff1c0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), vpos.x, y + 0.7, vpos.z, fx.scene);
    for (const m of [v.main, v.accent]) {
      m.transparent = true;
      m.needsUpdate = true;
      m.emissive.set(0xffd66b);
    }
    await fx.tween(1.4, (t) => {
      v.main.opacity = v.accent.opacity = 1 - t;
      v.main.emissiveIntensity = v.accent.emissiveIntensity = Math.sin(t * Math.PI) * 2;
      v.body.scale.set(1 - t * 0.4, 1 + t * 0.35, 1 - t * 0.4);
      soul.position.y = y + 0.7 + t * t * 3.2;
      soul.position.x = vpos.x + Math.sin(t * 12) * 0.2;
      soul.scale.setScalar(1 + Math.sin(t * 20) * 0.2);
      fx.burst(V(vpos.x + rnd(0.4), y + Math.random() * 1.1, vpos.z + rnd(0.4)), 0xffd66b, 4, { speed: 0.3, gravity: -2, life: 0.9, size: 0.09 });
      fx.burst(soul.position, 0xfff1c0, 2, { speed: 0.2, gravity: 0.5, life: 0.5, size: 0.12 });
    }, ease.linear);
    fx.burst(soul.position, 0xffffff, 60, { speed: 2.5, gravity: 0, life: 0.8 });
    fx.scene.remove(soul);
    soul.geometry.dispose();
    (soul.material as THREE.Material).dispose();
    v.root.visible = false;
  },

  // Rook: shudders, cracks, then crumbles brick by brick
  async r(c) {
    const { fx, v, dir } = c;
    const p = v.root.position.clone();
    sfx.crumble();
    await fx.tween(0.5, (t) => {
      v.body.position.x = Math.sin(t * 60) * 0.05 * t;
      if (Math.random() < 0.6) chunks(fx, at(p, 0.3), dir, v.main, bitGeo, 1, 0.6, 1);
    }, ease.linear);
    detach(fx, v.upper, dir.clone().multiplyScalar(0.8).add(V(rnd(1), 2.2, rnd(1))), 6, 2.4, 0.16);
    sfx.boom();
    fx.shake(0.25);
    for (let layer = 4; layer >= 0; layer--) {
      chunks(fx, at(p, p.y + layer * 0.13), dir, layer % 2 ? v.main : v.accent, brickGeo, layer % 2 ? 9 : 3, 0.08, 1.7);
      if (layer % 2 === 0) chunks(fx, at(p, p.y + layer * 0.13), dir, v.main, brickGeo, 4, 0.08, 1.4);
      v.lower.scale.y = layer / 5 + 0.001;
      fx.dust(p, 18);
      await fx.wait(0.1);
    }
    v.root.visible = false;
    await fx.wait(0.7);
  },

  // Queen: frozen into crystal, cracks spread, shatters; her crown spins down
  async q(c) {
    const { fx, v, dir } = c;
    const ice = new THREE.Color(0x9fdcff);
    const start = v.main.color.clone();
    sfx.magic();
    v.main.transparent = true;
    v.main.needsUpdate = true;
    v.main.emissive.set(0x3fa9ff);
    await fx.tween(0.75, (t) => {
      v.main.color.copy(start).lerp(ice, t);
      v.main.emissiveIntensity = t * 0.9;
      v.main.opacity = 1 - t * 0.3;
      v.main.roughness = 0.3 * (1 - t);
      if (Math.random() < 0.7) fx.burst(V(v.root.position.x + rnd(0.6), v.root.position.y + Math.random() * 1.4, v.root.position.z + rnd(0.6)), 0xcdefff, 2, { speed: 0.2, gravity: 0.5, life: 0.6 });
    });
    for (let i = 0; i < 4; i++) {
      sfx.select();
      fx.lightning(at(v.root.position, 0.2 + Math.random()), at(v.root.position, 0.2 + Math.random()).add(V(rnd(0.6), 0, rnd(0.6))), 0x9fdcff, 0.3);
      v.body.position.x = i % 2 ? 0.04 : -0.04;
      await fx.wait(0.12);
    }
    sfx.shatter();
    fx.shake(0.25);
    const p = v.root.position.clone();
    if (v.crown) detach(fx, v.crown, dir.clone().multiplyScalar(0.7).add(V(rnd(0.5), 4.5, rnd(0.5))), 6, 2.6, 0.08);
    const shard = v.main.clone();
    chunks(fx, p, dir, shard, shardGeo, Math.round(55 * fx.quality) + 10, 1.3, 2.8);
    void fx.wait(3.2).then(() => shard.dispose());
    fx.burst(at(p, 0.8), 0xcdefff, 90, { speed: 4.5, size: 0.1, life: 1 });
    fx.flash(at(p, 1), 0x9fdcff, 30, 0.5);
    v.root.visible = false;
    await fx.wait(1.2);
  },

  // King: crown tumbles, he staggers to his knees, falls like a tower and erupts
  async k(c) {
    const { fx, v, dir } = c;
    sfx.cry();
    if (v.crown) detach(fx, v.crown, V(dir.z, 0, -dir.x).multiplyScalar(1.1).add(V(0, 3.4, 0)), 8, 3.6, 0.07);
    await fx.tween(0.8, (t) => {
      v.body.rotation.z = Math.sin(t * 16) * 0.22 * (1 - t);
      v.body.rotation.x = Math.sin(t * 11) * 0.15;
    }, ease.linear);
    await fx.tween(0.3, (t) => (v.body.scale.y = 1 - t * 0.22), ease.in);
    fx.dust(v.root.position, 15);
    await fx.wait(0.25);
    const axis = local(v, V(dir.z, 0, -dir.x));
    fx.slowmo(0.45, 0.6);
    await fx.tween(0.75, (t) => v.body.quaternion.setFromAxisAngle(axis, t * 1.52), ease.in);
    const mid = v.root.position.clone().addScaledVector(dir, 0.7);
    sfx.boom();
    fx.shake(0.4);
    fx.dust(mid, 60);
    fx.cracks(mid, 0xffaa30, 2);
    await fx.wait(0.45);
    sfx.boom();
    sfx.shatter();
    fx.shake(0.55);
    fx.beam(mid, teamGlow(v.color), 0.7, 1.5);
    fx.shockwave(mid, teamGlow(v.color), 3.5, 1);
    fx.shockwave(mid, 0xffffff, 2.4, 0.7);
    fx.flash(at(mid, 1.5), teamGlow(v.color), 90, 1);
    fx.burst(at(mid, 0.3), teamGlow(v.color), 140, { speed: 5, up: 3, size: 0.17, life: 1.5 });
    fx.burst(at(mid, 0.3), 0xffd66b, 80, { speed: 4, up: 4, size: 0.1, life: 1.8 });
    chunks(fx, at(mid, 0), dir, v.main, shardGeo, 30, 0.4, 3.2);
    chunks(fx, at(mid, 0), dir, v.accent, bitGeo, 18, 0.4, 3.2);
    v.root.visible = false;
    await fx.wait(1.2);
  },
};
