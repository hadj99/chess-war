import * as THREE from "three";

export type Ease = (t: number) => number;
export const ease = {
  linear: (t: number) => t,
  in: (t: number) => t * t * t,
  out: (t: number) => 1 - Math.pow(1 - t, 3),
  inOut: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  back: (t: number) => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2),
};

function sprite(soft: boolean) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(soft ? 0.2 : 0.45, "rgba(255,255,255,0.8)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

type Updater = (dt: number) => boolean; // return false to remove

export class Fx {
  private updaters: Updater[] = [];
  private lights: THREE.PointLight[] = [];
  private lightIdx = 0;
  private dot = sprite(true);
  private puff = sprite(false);
  shakeAmount = 0;
  slow = 1;
  private slowLeft = 0;
  dimTarget = 0;

  constructor(public scene: THREE.Scene, public quality: number) {
    for (let i = 0; i < 3; i++) {
      const l = new THREE.PointLight(0xffffff, 0, 7, 1.6);
      scene.add(l);
      this.lights.push(l);
    }
  }

  update(dt: number, realDt: number) {
    if (this.slowLeft > 0) {
      this.slowLeft -= realDt;
      if (this.slowLeft <= 0) this.slow = 1;
    }
    this.shakeAmount *= Math.pow(0.02, realDt);
    const list = this.updaters;
    this.updaters = [];
    const alive = list.filter((u) => u(dt));
    this.updaters = alive.concat(this.updaters);
  }

  add(u: Updater) { this.updaters.push(u); }

  tween(dur: number, fn: (t: number) => void, e: Ease = ease.inOut): Promise<void> {
    return new Promise((res) => {
      let t = 0;
      this.add((dt) => {
        t += dt;
        const k = Math.min(1, t / dur);
        fn(e(k));
        if (k >= 1) { res(); return false; }
        return true;
      });
    });
  }

  wait(s: number) { return this.tween(s, () => {}, ease.linear); }

  shake(a: number) { this.shakeAmount = Math.max(this.shakeAmount, a); }
  slowmo(factor: number, seconds: number) { this.slow = factor; this.slowLeft = seconds; }

  flash(pos: THREE.Vector3, color: number, intensity = 25, dur = 0.4) {
    const l = this.lights[this.lightIdx++ % this.lights.length];
    l.color.set(color);
    l.position.copy(pos);
    void this.tween(dur, (t) => (l.intensity = intensity * 0.45 * (1 - t)), ease.linear);
  }

  private remove(o: THREE.Object3D & { geometry?: THREE.BufferGeometry; material?: THREE.Material | THREE.Material[] }, keepGeo = false) {
    this.scene.remove(o);
    if (!keepGeo) o.geometry?.dispose();
    if (o.material && !Array.isArray(o.material)) o.material.dispose();
  }

  burst(pos: THREE.Vector3, color: number, count: number, opts: { speed?: number; size?: number; gravity?: number; life?: number; up?: number; add?: boolean; spread?: number; drag?: number } = {}) {
    const { speed = 3, size = 0.12, gravity = 6, life = 0.9, up = 1, add = true, spread = 0.05, drag = 1 } = opts;
    const n = Math.max(4, Math.round(count * this.quality));
    const p = new Float32Array(n * 3);
    const v = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const dir = new THREE.Vector3().randomDirection().multiplyScalar(speed * (0.3 + Math.random() * 0.7));
      p.set([pos.x + (Math.random() - 0.5) * spread, pos.y + (Math.random() - 0.5) * spread, pos.z + (Math.random() - 0.5) * spread], i * 3);
      v.set([dir.x, dir.y + up * Math.random(), dir.z], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    const m = new THREE.PointsMaterial({ color, size, map: add ? this.dot : this.puff, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, opacity: add ? 1 : 0.6 });
    const pts = new THREE.Points(g, m);
    pts.frustumCulled = false;
    this.scene.add(pts);
    let t = 0;
    const base = m.opacity;
    this.add((dt) => {
      t += dt;
      const damp = Math.pow(1 / (1 + drag), dt);
      for (let i = 0; i < n; i++) {
        v[i * 3 + 1] -= gravity * dt;
        for (let k = 0; k < 3; k++) { v[i * 3 + k] *= damp; p[i * 3 + k] += v[i * 3 + k] * dt; }
        if (p[i * 3 + 1] < 0.03) { p[i * 3 + 1] = 0.03; v[i * 3 + 1] *= -0.3; }
      }
      g.attributes.position.needsUpdate = true;
      m.opacity = base * Math.max(0, 1 - Math.pow(t / life, 2));
      if (t >= life) { this.remove(pts); return false; }
      return true;
    });
  }

  dust(pos: THREE.Vector3, amount = 30) {
    this.burst(new THREE.Vector3(pos.x, 0.12, pos.z), 0xb8a890, amount, { speed: 1.8, size: 0.35, gravity: 0, up: 0.6, life: 1.1, add: false, drag: 4 });
  }

  /** Throw an object with simple physics; it bounces on the board and shrinks away. */
  debris(o: THREE.Object3D, vel: THREE.Vector3, spin: THREE.Vector3, life = 2.2, radius = 0.06) {
    if (o.parent !== this.scene) this.scene.attach(o);
    const scale = o.scale.clone();
    let t = 0;
    this.add((dt) => {
      t += dt;
      vel.y -= 9 * dt;
      o.position.addScaledVector(vel, dt);
      o.rotation.x += spin.x * dt;
      o.rotation.y += spin.y * dt;
      o.rotation.z += spin.z * dt;
      if (o.position.y < radius) {
        o.position.y = radius;
        if (vel.y < 0) { vel.y *= -0.38; vel.x *= 0.72; vel.z *= 0.72; spin.multiplyScalar(0.65); }
      }
      if (t > life - 0.5) o.scale.copy(scale).multiplyScalar(Math.max(0.001, (life - t) / 0.5));
      if (t >= life) { this.scene.remove(o); return false; }
      return true;
    });
  }

  shockwave(pos: THREE.Vector3, color: number, radius = 2, dur = 0.6, y = 0.06) {
    const g = new THREE.RingGeometry(0.8, 1, 64);
    const m = new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const r = new THREE.Mesh(g, m);
    r.rotation.x = -Math.PI / 2;
    r.position.set(pos.x, y, pos.z);
    this.scene.add(r);
    void this.tween(dur, (t) => { r.scale.setScalar(0.1 + t * radius); m.opacity = 1 - t; }, ease.out).then(() => this.remove(r));
  }

  /** Vertical pillar of light from the sky. */
  beam(pos: THREE.Vector3, color: number, width = 0.35, dur = 0.8) {
    const make = (r: number, c: number, o: number) => {
      const m = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
      const b = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 9, 24, 1, true), m);
      b.position.set(pos.x, 4.5, pos.z);
      this.scene.add(b);
      void this.tween(dur, (t) => {
        const k = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
        b.scale.set(0.2 + k, 1, 0.2 + k);
        m.opacity = o * Math.max(0, k);
      }, ease.linear).then(() => this.remove(b));
    };
    make(width, color, 0.38);
    make(width * 0.35, 0xffffff, 0.55);
  }

  lightning(from: THREE.Vector3, to: THREE.Vector3, color: number, dur = 0.35) {
    const group = new THREE.Group();
    this.scene.add(group);
    const mCore = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const mOut = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false });
    const build = () => {
      for (const c of [...group.children] as THREE.Mesh[]) { c.geometry.dispose(); group.remove(c); }
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 10; i++) {
        const p = from.clone().lerp(to, i / 10);
        if (i > 0 && i < 10) p.add(new THREE.Vector3().randomDirection().multiplyScalar(0.18));
        pts.push(p);
      }
      const curve = new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0);
      group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.014, 5), mCore));
      group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.05, 6), mOut));
    };
    build();
    let t = 0, acc = 0;
    this.add((dt) => {
      t += dt; acc += dt;
      if (acc > 0.05) { acc = 0; build(); }
      if (t >= dur) {
        this.scene.remove(group);
        for (const c of group.children as THREE.Mesh[]) c.geometry.dispose();
        mCore.dispose(); mOut.dispose();
        return false;
      }
      return true;
    });
  }

  /** Crescent blade trail. */
  slash(pos: THREE.Vector3, color: number, heading: number, tilt: number, size = 0.8, dur = 0.35) {
    const m = new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const holder = new THREE.Group();
    holder.position.copy(pos);
    holder.rotation.set(0, heading, tilt, "YXZ");
    const arc = new THREE.Mesh(new THREE.RingGeometry(size * 0.65, size, 48, 1, 0, Math.PI * 1.25), m);
    holder.add(arc);
    this.scene.add(holder);
    void this.tween(dur, (t) => {
      arc.rotation.z = -1 + t * 2.4;
      arc.scale.setScalar(0.7 + t * 0.5);
      m.opacity = 1 - t * t;
    }, ease.out).then(() => { this.scene.remove(holder); arc.geometry.dispose(); m.dispose(); });
  }

  /** Glowing cracks burnt into the board. */
  cracks(pos: THREE.Vector3, color: number, size = 1.6) {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    g.strokeStyle = "#fff";
    g.lineCap = "round";
    for (let i = 0; i < 9; i++) {
      let a = (i / 9) * Math.PI * 2 + Math.random() * 0.5, x = 128, y = 128;
      for (let s = 0; s < 6; s++) {
        g.lineWidth = 7 - s;
        g.beginPath();
        g.moveTo(x, y);
        a += (Math.random() - 0.5) * 1.1;
        x += Math.cos(a) * (10 + Math.random() * 14);
        y += Math.sin(a) * (10 + Math.random() * 14);
        g.lineTo(x, y);
        g.stroke();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    const m = new THREE.MeshBasicMaterial({ map: tex, color, transparent: true, depthWrite: false });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(size, size), m);
    p.rotation.x = -Math.PI / 2;
    p.position.set(pos.x, 0.02, pos.z);
    this.scene.add(p);
    const start = new THREE.Color(color);
    void this.tween(2.8, (t) => {
      m.color.copy(start).lerp(new THREE.Color(0x000000), Math.min(1, t * 1.6));
      m.opacity = t < 0.7 ? 0.95 : 0.95 * (1 - (t - 0.7) / 0.3);
    }, ease.linear).then(() => { tex.dispose(); this.remove(p); });
  }
}
