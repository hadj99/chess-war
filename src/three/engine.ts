import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { sfx } from "../audio";
import type { Color, PieceType } from "../game/info";
import { ease, Fx } from "./fx";
import { attacks, deaths, equip, jump, strikeDistance, type KillCtx } from "./kills";
import { createPiece, mesh, restHeading, type PieceObj } from "./pieces";
import { BOARD_THEMES, DEFAULT_THEME, PIECE_SETS, WORLD_THEMES, type Theme } from "../game/themes";

export type Placement = { square: string; type: PieceType; color: Color };
export type EngineMove = { from: string; to: string; piece: PieceType; color: Color; captured?: PieceType; promotion?: PieceType; flags: string };
export type Highlights = {
  selected?: string | null;
  moves?: string[];
  captures?: string[];
  cursor?: string | null;
  hint?: { from: string; to: string } | null;
  check?: string | null;
  threatened?: string[];
  last?: { from: string; to: string } | null;
};

export const squarePos = (sq: string, y = 0) => new THREE.Vector3(sq.charCodeAt(0) - 97 - 3.5, y, 3.5 - (Number(sq[1]) - 1));
const sqName = (f: number, r: number) => "abcdefgh"[f] + (r + 1);

function canvasTex(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void, anisotropy = 8) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d")!, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = anisotropy;
  return t;
}

function marble(base: string, vein: string, size = 256, anisotropy = 8) {
  return canvasTex(size, (g, s) => {
    g.fillStyle = base;
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 1400; i++) {
      g.fillStyle = `rgba(${Math.random() < 0.5 ? "255,255,255" : "0,0,0"},${Math.random() * 0.05})`;
      g.beginPath();
      g.arc(Math.random() * s, Math.random() * s, Math.random() * 7, 0, 7);
      g.fill();
    }
    g.strokeStyle = vein;
    for (let i = 0; i < 9; i++) {
      let x = Math.random() * s, y = Math.random() * s;
      g.lineWidth = Math.random() * 1.6 + 0.3;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 6; k++) {
        x += (Math.random() - 0.3) * 40;
        y += (Math.random() - 0.5) * 40;
        g.lineTo(x, y);
      }
      g.stroke();
    }
  }, anisotropy);
}

export type EngineOptions = {
  mobile: boolean;
  theme?: Theme;
  attract?: boolean; // slowly orbiting menu background
  onSquare?: (sq: string) => void;
};

export class Engine {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  private composer?: EffectComposer;
  private fx: Fx;
  private pieces = new Map<string, PieceObj>();
  private tiles: THREE.Mesh[] = [];
  private marks = new THREE.Group();
  private pulsing: { o: THREE.Object3D; base: number; speed: number }[] = [];
  private flames: THREE.Mesh[] = [];
  private motes!: THREE.Points;
  private sun!: THREE.DirectionalLight;
  private hemi!: THREE.HemisphereLight;
  private ro: ResizeObserver;
  private raf = 0;
  private last = performance.now();
  private time = 0;
  private theta = 0;
  private thetaTarget = 0;
  private elevation: number;
  private zoom = 1;
  private topView = false;
  private fitDist = 14;
  private cineW = 0;
  private cineWTarget = 0;
  private cinePos = new THREE.Vector3();
  private cineLook = new THREE.Vector3();
  private dim = 0;
  private follow: THREE.Object3D | null = null;
  private lift = 0;
  private speed = 1;
  private disposed = false;
  private pointers = new Map<number, { x: number; y: number; sx: number; sy: number }>();
  private dragged = false;
  private pinch = 0;
  private camBase = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private paused = false;
  private sizeW = 0;
  private sizeH = 0;
  private started = false;
  private theme: Theme;
  private tileMats: THREE.MeshStandardMaterial[] = [];
  private rimMat?: THREE.MeshStandardMaterial;
  private accentMat?: THREE.MeshStandardMaterial;
  private stoneMat?: THREE.MeshStandardMaterial;
  private flameMat?: THREE.MeshBasicMaterial;
  cinematic = true;

  constructor(private container: HTMLElement, private opts: EngineOptions) {
    const { mobile } = opts;
    this.theme = opts.theme ?? DEFAULT_THEME;
    this.elevation = this.defaultElevation();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !mobile, // MSAA is the single most expensive thing on phone GPUs
      powerPreference: "high-performance",
      alpha: false,
      stencil: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, mobile ? 1.25 : 1.75));
    this.renderer.setClearColor(0x0b0916, 1);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = mobile ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    const el = this.renderer.domElement;
    el.style.cssText = "display:block;width:100%;height:100%;touch-action:none;background:#0b0916;transform:translateZ(0);backface-visibility:hidden;";
    container.appendChild(el);
    this.fx = new Fx(this.scene, mobile ? 0.4 : 1);
    this.buildWorld();

    if (!mobile) {
      const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
      this.composer = new EffectComposer(this.renderer, rt);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(512, 512), 0.4, 0.4, 1.05));
      this.composer.addPass(new OutputPass());
    }

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
    this.resize();

    el.addEventListener("pointerdown", this.onDown);
    el.addEventListener("pointermove", this.onMove);
    el.addEventListener("pointerup", this.onUp);
    el.addEventListener("pointercancel", this.onCancel);
    el.addEventListener("wheel", this.onWheel, { passive: false });
    this.started = true;
    this.raf = requestAnimationFrame(this.loop);
  }

  /** Tall phone screens look down more steeply so the board appears bigger. */
  private defaultElevation() {
    const portrait = this.container.clientHeight > this.container.clientWidth;
    return this.opts.mobile ? (portrait ? 1.17 : 0.98) : 0.86;
  }

  private buildWorld() {
    const s = this.scene;
    const world = WORLD_THEMES[this.theme.world];
    const board = BOARD_THEMES[this.theme.board];
    s.background = new THREE.Color(world.bg);
    s.fog = new THREE.Fog(world.fog, 22, 48);
    const pm = new THREE.PMREMGenerator(this.renderer);
    s.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    s.environmentIntensity = 0.38;
    pm.dispose();

    this.hemi = new THREE.HemisphereLight(world.sky, world.ground, 0.6);
    s.add(this.hemi);
    this.sun = new THREE.DirectionalLight(world.sun, 1.5);
    this.sun.position.set(5, 11, 4);
    this.sun.castShadow = true;
    const sm = this.opts.mobile ? 1024 : 2048;
    this.sun.shadow.mapSize.set(sm, sm);
    Object.assign(this.sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 });
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.02;
    s.add(this.sun);
    const rim = new THREE.DirectionalLight(0x6f7dff, 0.9);
    rim.position.set(-6, 5, -7);
    s.add(rim);

    // tiles
    const tg = new THREE.BoxGeometry(1, 0.2, 1);
    // The classic "royal" board gets marble textures; other themes are flat colours (also faster).
    const texSize = this.opts.mobile ? 128 : 256;
    const aniso = this.opts.mobile ? 4 : 8;
    const royal = this.theme.board === "royal";
    const light = royal
      ? [marble("#d9c8a5", "rgba(130,100,60,0.3)", texSize, aniso), marble("#d3c09b", "rgba(110,80,50,0.3)", texSize, aniso)]
      : [null, null];
    const darkT = royal
      ? [marble("#5b3a2c", "rgba(230,190,140,0.18)", texSize, aniso), marble("#533427", "rgba(230,190,140,0.18)", texSize, aniso)]
      : [null, null];
    const mats = [light, darkT].map((set, si) =>
      set.map((map) => new THREE.MeshStandardMaterial({
        map: map ?? undefined,
        color: map ? 0xffffff : (si === 0 ? board.light : board.dark),
        roughness: si === 0 ? 0.42 : 0.34,
        metalness: si === 0 ? 0.05 : 0.18,
      })),
    );
    this.tileMats = [...mats[0], ...mats[1]];
    for (let r = 0; r < 8; r++)
      for (let f = 0; f < 8; f++) {
        const isDark = (r + f) % 2 === 0;
        const t = new THREE.Mesh(tg, mats[isDark ? 1 : 0][(r * 3 + f) % 2]);
        t.position.copy(squarePos(sqName(f, r), -0.1));
        t.rotation.y = ((r * 5 + f * 3) % 4) * (Math.PI / 2);
        t.receiveShadow = true;
        t.userData.square = sqName(f, r);
        this.tiles.push(t);
        s.add(t);
      }

    const wood = new THREE.MeshStandardMaterial({ color: board.rim, roughness: 0.4, metalness: 0.25 });
    const gold = new THREE.MeshStandardMaterial({ color: board.accent, roughness: 0.3, metalness: 0.95 });
    this.rimMat = wood; this.accentMat = gold;
    for (let i = 0; i < 4; i++) {
      const side = new THREE.Group();
      side.rotation.y = (i * Math.PI) / 2;
      mesh(new RoundedBoxGeometry(9.2, 0.36, 0.6, 2, 0.06), wood, 0, -0.14, 4.3, side);
      mesh(new THREE.BoxGeometry(8.1, 0.05, 0.05), gold, 0, 0.02, 4.03, side);
      mesh(new THREE.BoxGeometry(9.0, 0.05, 0.04), gold, 0, 0.04, 4.52, side);
      s.add(side);
    }
    // coordinates
    const label = (txt: string, x: number, z: number, rot: number) => {
      const map = canvasTex(64, (g) => {
        g.fillStyle = "#e9c46a";
        g.font = "bold 44px Georgia, serif";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(txt, 32, 34);
      });
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
      p.rotation.set(-Math.PI / 2, 0, rot);
      p.position.set(x, 0.05, z);
      s.add(p);
    };
    for (let i = 0; i < 8; i++) {
      label("abcdefgh"[i], i - 3.5, 4.28, 0);
      label("abcdefgh"[i], i - 3.5, -4.28, Math.PI);
      label(String(i + 1), -4.28, 3.5 - i, 0);
      label(String(i + 1), 4.28, 3.5 - i, Math.PI);
    }

    // plinth and floor
    const stone = new THREE.MeshStandardMaterial({ color: board.floor, roughness: 0.7, metalness: 0.2 });
    this.stoneMat = stone;
    mesh(new THREE.BoxGeometry(9.6, 0.5, 9.6), stone, 0, -0.56, 0, s);
    mesh(new THREE.CylinderGeometry(11, 11.6, 0.6, 48), stone, 0, -1.12, 0, s);
    for (const r of [7.6, 9.4, 10.6]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(r, r + 0.06, 96), new THREE.MeshBasicMaterial({ color: 0x5a3d8a, transparent: true, opacity: 0.55 }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = -0.81;
      s.add(ring);
    }

    // braziers
    const flameMat = new THREE.MeshBasicMaterial({ color: world.flame, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
    this.flameMat = flameMat;
    for (const [x, z] of [[-5.7, -5.7], [5.7, -5.7], [-5.7, 5.7], [5.7, 5.7]]) {
      mesh(new THREE.CylinderGeometry(0.14, 0.26, 1.3, 12), stone, x, -0.18, z, s);
      mesh(new THREE.CylinderGeometry(0.36, 0.18, 0.28, 16), gold, x, 0.55, z, s);
      for (let i = 0; i < 3; i++) {
        const f = new THREE.Mesh(new THREE.ConeGeometry(0.2 - i * 0.05, 0.55 - i * 0.08, 10), flameMat);
        f.position.set(x, 0.92 - i * 0.05, z);
        f.userData.phase = Math.random() * 10;
        this.flames.push(f);
        s.add(f);
      }
    }

    // drifting embers
    const n = this.opts.mobile ? 70 : 320;
    const p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) p.set([(Math.random() - 0.5) * 26, Math.random() * 9, (Math.random() - 0.5) * 26], i * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    this.motes = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffb066, size: 0.05, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.add(this.motes);
    s.add(this.marks);
  }

  private resize() {
    const w = Math.max(1, Math.round(this.container.clientWidth));
    const h = Math.max(1, Math.round(this.container.clientHeight));
    // A 1px layout wobble (text changing height, safe-area, ...) must never
    // reallocate the drawing buffer: that is what showed up as a black flash.
    if (w === this.sizeW && h === this.sizeH) return;
    this.sizeW = w;
    this.sizeH = h;
    this.renderer.setSize(w, h, false);
    this.composer?.setPixelRatio(this.renderer.getPixelRatio());
    this.composer?.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.fit();
    this.draw(); // paint straight away instead of leaving a cleared frame
  }

  /** Find the closest camera distance that still shows the whole board. */
  private fit() {
    const cam = this.camera.clone();
    const el = this.topView ? 1.5 : this.elevation;
    const pts: THREE.Vector3[] = [];
    const edge = this.camera.aspect < 0.9 ? 4.2 : 4.45;
    for (const x of [-edge, edge]) for (const z of [-4.45, 4.45]) pts.push(new THREE.Vector3(x, 0, z));
    for (const x of [-3.8, 3.8]) for (const z of [-3.8, 3.8]) pts.push(new THREE.Vector3(x, 1.5, z));
    let lo = 4, hi = 60;
    for (let i = 0; i < 24; i++) {
      const d = (lo + hi) / 2;
      cam.position.set(0, Math.sin(el) * d, Math.cos(el) * d);
      cam.lookAt(0, 0, 0);
      cam.updateMatrixWorld();
      const ok = pts.every((p) => {
        const q = p.clone().project(cam);
        return Math.abs(q.x) < 0.99 && q.y < 0.86 && q.y > -0.95;
      });
      if (ok) hi = d;
      else lo = d;
    }
    this.fitDist = hi;
  }

  // ---------- input ----------
  private onDown = (e: PointerEvent) => {
    sfx.unlock();
    this.renderer.domElement.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY });
    if (this.pointers.size === 1) this.dragged = false;
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      this.pinch = Math.hypot(a.x - b.x, a.y - b.y);
      this.dragged = true;
    }
  };

  private onMove = (e: PointerEvent) => {
    const p = this.pointers.get(e.pointerId);
    if (!p) {
      if (!this.opts.mobile && this.opts.onSquare) this.renderer.domElement.style.cursor = this.pick(e) ? "pointer" : "grab";
      return;
    }
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d > 0 && this.pinch > 0) this.zoomBy(this.pinch / d);
      this.pinch = d;
      return;
    }
    if (Math.hypot(p.x - p.sx, p.y - p.sy) > (e.pointerType === "touch" ? 12 : 6)) this.dragged = true;
    if (this.dragged && !this.opts.attract) {
      this.thetaTarget -= dx * 0.007;
      this.theta = this.thetaTarget;
      if (!this.topView) this.elevation = THREE.MathUtils.clamp(this.elevation + dy * 0.005, 0.45, 1.45);
    }
  };

  private onUp = (e: PointerEvent) => {
    const had = this.pointers.delete(e.pointerId);
    if (!had || this.dragged || this.pointers.size) return;
    const sq = this.pick(e);
    if (sq) this.opts.onSquare?.(sq);
  };

  private onCancel = (e: PointerEvent) => { this.pointers.delete(e.pointerId); };

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.zoomBy(1 + Math.sign(e.deltaY) * 0.08);
  };

  private pick(e: PointerEvent): string | null {
    const r = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const targets: THREE.Object3D[] = [...this.tiles];
    this.pieces.forEach((p, sq) => {
      p.root.userData.square = sq;
      targets.push(p.root);
    });
    for (const hit of ray.intersectObjects(targets, true)) {
      let o: THREE.Object3D | null = hit.object;
      let visible = true;
      for (let k: THREE.Object3D | null = o; k; k = k.parent) visible &&= k.visible;
      if (!visible) continue;
      while (o && !o.userData.square) o = o.parent;
      if (o) return o.userData.square as string;
    }
    return null;
  }

  // ---------- camera controls ----------
  zoomBy(f: number) { this.zoom = THREE.MathUtils.clamp(this.zoom * f, 0.55, 1.5); }
  rotateBy(a: number) { this.thetaTarget += a; }
  setSide(c: Color) {
    const want = c === "w" ? 0 : Math.PI;
    this.thetaTarget = want + Math.round((this.theta - want) / (Math.PI * 2)) * Math.PI * 2;
  }
  resetView(c: Color) {
    this.zoom = 1;
    this.elevation = this.defaultElevation();
    this.topView = false;
    this.setSide(c);
    this.fit();
  }
  toggleTop() {
    this.topView = !this.topView;
    this.fit();
  }
  /** Speed up whatever is animating right now. */
  skip() { this.speed = 12; }

  /** Move a keyboard cursor relative to what is on screen. */
  step(sq: string, key: "up" | "down" | "left" | "right") {
    const q = ((Math.round(this.thetaTarget / (Math.PI / 2)) % 4) + 4) % 4;
    let [dx, dy] = key === "up" ? [0, 1] : key === "down" ? [0, -1] : key === "left" ? [-1, 0] : [1, 0];
    for (let i = 0; i < q; i++) [dx, dy] = [dy, -dx];
    // camera rotating toward +x (q=1) means screen-up is board -x
    if (q % 2) [dx, dy] = [-dx, -dy];
    const f = THREE.MathUtils.clamp(sq.charCodeAt(0) - 97 + dx, 0, 7);
    const r = THREE.MathUtils.clamp(Number(sq[1]) - 1 + dy, 0, 7);
    return sqName(f, r);
  }

  // ---------- board state ----------
  private removePiece(p: PieceObj) {
    // materials are left to the GC: flying debris may still be using them
    this.scene.remove(p.root);
  }

  private spawn(pl: Placement) {
    const p = createPiece(pl.type, pl.color);
    this.paintPiece(p);
    p.root.position.copy(squarePos(pl.square));
    this.scene.add(p.root);
    this.pieces.set(pl.square, p);
    return p;
  }

  /** Recolour a piece from the current piece set. */
  private paintPiece(p: PieceObj) {
    const set = PIECE_SETS[this.theme.pieces];
    const white = p.color === "w";
    p.main.color.setHex(white ? set.wBody : set.bBody);
    p.main.roughness = white ? 0.32 : 0.26;
    p.main.metalness = white ? 0.12 : 0.55;
    p.main.needsUpdate = true;
    p.accent.color.setHex(white ? set.wAccent : set.bAccent);
    p.accent.needsUpdate = true;
    const glow = white ? set.wGlow : set.bGlow;
    p.glow.color.setHex(glow);
    p.glow.emissive.setHex(glow);
    p.glow.needsUpdate = true;
  }

  /** Swap board / world / piece theme live, without rebuilding the scene. */
  applyTheme(theme: Theme) {
    this.theme = theme;
    const world = WORLD_THEMES[theme.world];
    const board = BOARD_THEMES[theme.board];
    (this.scene.background as THREE.Color | null)?.setHex(world.bg);
    if (this.scene.fog instanceof THREE.Fog) this.scene.fog.color.setHex(world.fog);
    this.sun.color.setHex(world.sun);
    this.hemi.color.setHex(world.sky);
    this.hemi.groundColor.setHex(world.ground);
    this.flameMat?.color.setHex(world.flame);
    this.rimMat?.color.setHex(board.rim);
    this.accentMat?.color.setHex(board.accent);
    this.stoneMat?.color.setHex(board.floor);
    const royal = theme.board === "royal";
    this.tileMats.forEach((m, i) => {
      const isLight = i < 2;
      m.map = royal ? m.map : null;
      m.color.setHex(royal ? 0xffffff : isLight ? board.light : board.dark);
      m.needsUpdate = true;
    });
    if (royal && !this.tileMats[0].map) {
      // coming back from a flat theme: regenerate the marble maps
      const texSize = this.opts.mobile ? 128 : 256;
      const aniso = this.opts.mobile ? 4 : 8;
      const maps = [
        marble("#d9c8a5", "rgba(130,100,60,0.3)", texSize, aniso),
        marble("#d3c09b", "rgba(110,80,50,0.3)", texSize, aniso),
        marble("#5b3a2c", "rgba(230,190,140,0.18)", texSize, aniso),
        marble("#533427", "rgba(230,190,140,0.18)", texSize, aniso),
      ];
      this.tileMats.forEach((m, i) => { m.map = maps[i]; m.color.setHex(0xffffff); m.needsUpdate = true; });
    }
    this.pieces.forEach((p) => this.paintPiece(p));
    this.draw();
  }

  setPosition(list: Placement[]) {
    this.pieces.forEach((p) => this.removePiece(p));
    this.pieces.clear();
    list.forEach((pl) => this.spawn(pl));
  }

  /** Pieces rise from the board at the start of a game. */
  intro() {
    let i = 0;
    this.pieces.forEach((p) => {
      const delay = (i++ % 16) * 0.05;
      p.root.position.y = 6;
      p.root.visible = false;
      void this.fx.wait(delay).then(async () => {
        p.root.visible = true;
        await this.fx.tween(0.6, (t) => (p.root.position.y = 6 * (1 - t)), ease.in);
        this.fx.dust(p.root.position, 6);
        if (i % 4 === 0) sfx.move();
      });
    });
  }

  setHighlights(h: Highlights) {
    for (const c of [...this.marks.children] as THREE.Mesh[]) {
      this.marks.remove(c);
      c.geometry.dispose();
      (c.material as THREE.Material).dispose();
    }
    this.pulsing = [];
    const add = (g: THREE.BufferGeometry, color: number, opacity: number, pos: THREE.Vector3, pulse = 0) => {
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide }));
      g.rotateX(-Math.PI / 2);
      m.position.copy(pos);
      this.marks.add(m);
      if (pulse) this.pulsing.push({ o: m, base: 1, speed: pulse });
      return m;
    };
    const fill = (sq: string, color: number, op: number, y = 0.006) => add(new THREE.PlaneGeometry(0.98, 0.98), color, op, squarePos(sq, y));
    if (h.last) { fill(h.last.from, 0xffd54a, 0.22); fill(h.last.to, 0xffd54a, 0.32); }
    if (h.check) { fill(h.check, 0xff1111, 0.65, 0.008); add(new THREE.RingGeometry(0.46, 0.56, 40), 0xff3333, 0.9, squarePos(h.check, 0.02), 7); }
    h.threatened?.forEach((sq) => add(new THREE.RingGeometry(0.4, 0.47, 4, 1), 0xff7a1a, 0.95, squarePos(sq, 0.016), 5));
    if (h.selected) { fill(h.selected, 0x31c8ff, 0.5, 0.01); add(new THREE.RingGeometry(0.4, 0.48, 40), 0x8fe3ff, 0.95, squarePos(h.selected, 0.022), 4); }
    h.moves?.forEach((sq) => {
      add(new THREE.CircleGeometry(0.15, 28), 0x35e08a, 0.85, squarePos(sq, 0.018), 3);
      add(new THREE.RingGeometry(0.19, 0.22, 28), 0x0b5c38, 0.8, squarePos(sq, 0.019), 3);
    });
    h.captures?.forEach((sq) => { fill(sq, 0xff2d55, 0.42, 0.012); add(new THREE.RingGeometry(0.42, 0.5, 40), 0xff2d55, 1, squarePos(sq, 0.024), 6); });
    if (h.hint) {
      const a = squarePos(h.hint.from, 0.05), b = squarePos(h.hint.to, 0.05);
      const d = b.clone().sub(a);
      const len = d.length();
      const s = new THREE.Shape();
      s.moveTo(0, -0.08); s.lineTo(len - 0.4, -0.08); s.lineTo(len - 0.4, -0.24); s.lineTo(len, 0);
      s.lineTo(len - 0.4, 0.24); s.lineTo(len - 0.4, 0.08); s.lineTo(0, 0.08); s.closePath();
      const arrow = add(new THREE.ShapeGeometry(s), 0xc77dff, 0.92, a);
      arrow.rotation.y = Math.atan2(-d.z, d.x);
      fill(h.hint.from, 0xc77dff, 0.4, 0.014);
      fill(h.hint.to, 0xc77dff, 0.4, 0.014);
    }
    if (h.cursor) add(new THREE.RingGeometry(0.64, 0.7, 4, 1, Math.PI / 4), 0xffffff, 1, squarePos(h.cursor, 0.03), 4);
  }

  // ---------- animation ----------
  private async travel(p: PieceObj, to: THREE.Vector3, lift?: number) {
    const dist = p.root.position.distanceTo(to);
    const hop = lift ?? (p.type === "n" ? 1.3 : 0.18);
    await jump(this.fx, p.root, to, hop, Math.min(0.85, 0.25 + dist * 0.09));
    sfx.move();
    this.fx.dust(to, p.type === "n" ? 16 : 6);
  }

  private turnTo(p: PieceObj, heading: number, dur = 0.25) {
    const from = p.root.rotation.y;
    let diff = (heading - from) % (Math.PI * 2);
    if (diff > Math.PI) diff -= Math.PI * 2;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return this.fx.tween(dur, (t) => (p.root.rotation.y = from + diff * t));
  }

  /** The full battle: draw weapons, unique attack, unique death. */
  private async battle(a: PieceObj, v: PieceObj, dest: THREE.Vector3) {
    const fx = this.fx;
    const vpos = v.root.position.clone();
    const dir = vpos.clone().sub(a.root.position).setY(0).normalize();
    const heading = Math.atan2(dir.x, dir.z);
    const spot = vpos.clone().addScaledVector(dir, -strikeDistance[a.type]);
    const cleanup = () => {
      fx.dimTarget = 0; this.cineWTarget = 0; this.follow = null; this.lift = 0; sfx.duck(false);
    };

    if (this.cinematic) {
      const side = new THREE.Vector3(dir.z, 0, -dir.x);
      const camDir = new THREE.Vector3(Math.sin(this.theta), 0, Math.cos(this.theta));
      if (side.dot(camDir) < 0) side.negate();
      const look = vpos.clone().lerp(spot, 0.5).setY(0.75);
      const view = side.multiplyScalar(0.75).addScaledVector(camDir, 0.65).normalize();
      const d = 5.8 * Math.max(1, Math.min(2.1, 1 / this.camera.aspect));
      this.cineLook.copy(look);
      this.cinePos.copy(look).addScaledVector(view, d).add(new THREE.Vector3(0, d * 0.52, 0));
      this.cineWTarget = 1;
      this.follow = a.root;
    }

    const ctxDone: { death?: Promise<void> } = {};
    const ctx: KillCtx = { fx, a, v, dir, heading, vpos, impact: () => {
      if (ctxDone.death) return;
      sfx.hit(a.type);
      sfx.death(v.type);
      ctxDone.death = deaths[v.type](ctx);
    } };
    sfx.duck(true); sfx.battle(); sfx.attack(a.type);
    try {
      await Promise.all([this.turnTo(a, heading), this.turnTo(v, heading + Math.PI)]);
      sfx.draw();
      fx.flash(a.root.position.clone().setY(1.6), 0xffffff, 10, 0.4);
      fx.shockwave(a.root.position, a.glow.color.getHex(), 0.9, 0.5);
      await Promise.all([equip(fx, a, true), equip(fx, v, true)]);
      // The defender raises its guard; settle it before the death starts so it cannot overwrite the hit reaction.
      await fx.tween(0.25, (t) => { v.armR.rotation.x = -0.3 - t * 0.9; v.armL.rotation.x = -0.3 - t * 1.1; });
      await this.travel(a, spot, 0.3);
      await attacks[a.type](ctx);
      ctx.impact();
      await ctxDone.death;
      this.removePiece(v);
      cleanup();
      a.body.position.set(0, 0, 0);
      a.body.rotation.set(0, 0, 0);
      a.root.scale.setScalar(1);
      await equip(fx, a, false);
      await this.travel(a, dest);
      await this.turnTo(a, restHeading(a.type, a.color));
    } finally { cleanup(); }
  }

  async animateMove(m: EngineMove) {
    this.speed = 1;
    const a = this.pieces.get(m.from);
    if (!a) return;
    const dest = squarePos(m.to);
    const vsq = m.flags.includes("e") ? m.to[0] + m.from[1] : m.to;
    const v = m.captured ? this.pieces.get(vsq) : undefined;
    this.pieces.delete(m.from);
    if (v) this.pieces.delete(vsq);
    this.pieces.set(m.to, a);

    if (v) await this.battle(a, v, dest);
    else {
      const jobs = [this.travel(a, dest)];
      if (m.flags.includes("k") || m.flags.includes("q")) {
        const rank = m.from[1];
        const [rf, rt] = m.flags.includes("k") ? ["h" + rank, "f" + rank] : ["a" + rank, "d" + rank];
        const rook = this.pieces.get(rf);
        if (rook) {
          this.pieces.delete(rf);
          this.pieces.set(rt, rook);
          jobs.push(this.travel(rook, squarePos(rt), 1.4));
        }
      }
      await Promise.all(jobs);
    }

    if (m.promotion) {
      sfx.magic();
      this.fx.beam(dest, 0xffd54a, 0.5, 1.1);
      this.fx.burst(dest.clone().setY(0.6), 0xffd54a, 80, { speed: 3, gravity: 1, life: 1.2 });
      await this.fx.tween(0.35, (t) => { a.root.rotation.y += t * 0.5; a.root.scale.setScalar(Math.max(0.01, 1 - t)); });
      this.removePiece(a);
      const np = this.spawn({ square: m.to, type: m.promotion, color: m.color });
      await this.fx.tween(0.5, (t) => np.root.scale.setScalar(Math.max(0.01, t)), ease.back);
    }
    this.speed = 1;
  }

  /** Checkmate finisher: the attacking piece executes the king, then returns. */
  async execute(attackerSq: string, kingSq: string) {
    this.speed = 1;
    const a = this.pieces.get(attackerSq);
    const v = this.pieces.get(kingSq);
    if (!a || !v) return;
    this.pieces.delete(kingSq);
    await this.battle(a, v, squarePos(attackerSq));
    this.speed = 1;
  }

  private loop = (now: number) => {
    if (this.disposed) return;
    if (this.paused) { this.last = now; return; }
    this.raf = requestAnimationFrame(this.loop);
    const real = Math.min(0.15, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.time += real;
    // Several sub-steps keep physics stable; skipping deliberately bypasses slow motion.
    const total = real * this.speed * (this.speed > 1 ? 1 : this.fx.slow);
    const steps = Math.max(1, Math.ceil(total / 0.04));
    for (let i = 0; i < steps; i++) this.fx.update(total / steps, real / steps);

    if (this.opts.attract) this.thetaTarget += real * 0.09;
    this.theta += (this.thetaTarget - this.theta) * Math.min(1, real * 3.5);
    this.cineW += (this.cineWTarget - this.cineW) * Math.min(1, real * 3.2);
    const el = this.topView ? 1.5 : this.elevation;
    const d = this.fitDist * this.zoom * (this.opts.attract ? 0.95 : 1);
    const base = this.camBase.set(Math.sin(this.theta) * Math.cos(el) * d, Math.sin(el) * d, Math.cos(this.theta) * Math.cos(el) * d);
    this.camera.position.lerpVectors(base, this.cinePos, this.cineW);
    const look = this.camLook.set(0, 0, 0).lerp(this.cineLook, this.cineW);
    // tilt and pull back to keep a leaping attacker in frame
    const rise = this.follow ? Math.max(0, this.follow.position.y - 0.4) : 0;
    this.lift += (rise - this.lift) * Math.min(1, real * 9);
    const k = this.lift * this.cineW;
    this.camera.position.sub(look).multiplyScalar(1 + k * 0.22).add(look);
    look.y += k * 0.55;
    const sh = this.fx.shakeAmount;
    if (sh > 0.002) {
      this.camera.position.x += (Math.random() - 0.5) * sh * 0.6;
      this.camera.position.y += (Math.random() - 0.5) * sh * 0.6;
      look.x += (Math.random() - 0.5) * sh * 0.3;
    }
    this.camera.lookAt(look);

    this.dim += (this.fx.dimTarget - this.dim) * Math.min(1, real * 5);
    this.sun.intensity = 1.5 * (1 - this.dim * 0.65);
    this.hemi.intensity = 0.6 * (1 - this.dim * 0.6);
    this.scene.environmentIntensity = 0.38 * (1 - this.dim * 0.5);

    for (const p of this.pulsing) p.o.scale.setScalar(1 + Math.sin(this.time * p.speed) * 0.08);
    for (const f of this.flames) {
      const k = this.time * 9 + f.userData.phase;
      f.scale.set(1 + Math.sin(k * 1.3) * 0.12, 1 + Math.sin(k) * 0.2 + Math.sin(k * 2.7) * 0.1, 1);
    }
    const pa = this.motes.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pa.count; i++) {
      let y = pa.getY(i) + real * 0.25;
      if (y > 9) y = 0;
      pa.setY(i, y);
    }
    pa.needsUpdate = true;

    this.draw();
  };

  private draw() {
    if (this.disposed || !this.started) return;
    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }

  /** Stop drawing while the app/tab is hidden (saves battery, avoids WebGL glitches on resume). */
  setPaused(paused: boolean) {
    if (paused === this.paused || this.disposed) return;
    this.paused = paused;
    cancelAnimationFrame(this.raf);
    if (paused) return;
    this.last = performance.now();
    this.started = true;
    this.raf = requestAnimationFrame(this.loop);
  }

  dispose() {
    this.disposed = true;
    sfx.duck(false);
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.composer?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}
