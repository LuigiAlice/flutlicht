import * as THREE from '../vendor/three.module.min.js';
import { BALL_RADIUS, POSE_SECONDS, type Match } from './simulation.js';
import type { Club, Field, Player, PlayerAnimation, ReplayFrame, Settings } from './contracts.js';

type Vec3 = [number, number, number];

const clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));
const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const sphereGeo = new THREE.SphereGeometry(1, 14, 10);
const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 12);
const up = new THREE.Vector3(0, 1, 0);
const temp = new THREE.Vector3();
const mat = (color: string, options: THREE.MaterialParameters = {}): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness: 0.82, ...options });
const concrete = mat('#263846'), edge = mat('#435765'), steel = mat('#344b5a', { metalness: 0.5, roughness: 0.52 });
const dark = mat('#15242f'), white = mat('#e0e8d9'), trim = mat('#9bb5b8');
const neon = new THREE.MeshBasicMaterial({ color: '#e5ff78' });
const previewNeon = new THREE.MeshBasicMaterial({ color: '#75d9ff', transparent: true, opacity: 0.75 });
const glow = new THREE.MeshStandardMaterial({ color: '#e4fbff', emissive: '#b8eeff', emissiveIntensity: 2.7 });
const lineMat = new THREE.MeshBasicMaterial({ color: '#c4ddcb', transparent: true, opacity: 0.86 });
const netMat = new THREE.LineBasicMaterial({ color: '#d3e6e1', transparent: true, opacity: 0.42 });
const sharedMaterials = new Set<THREE.Material>([concrete, edge, steel, dark, white, trim, neon, previewNeon, glow, lineMat, netMat]);

function mesh(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0, shadow = false): THREE.Mesh {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m;
}
function box(parent: THREE.Object3D, material: THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number, shadow = false): THREE.Mesh {
  const m = mesh(parent, boxGeo, material, x, y, z, shadow); m.scale.set(sx, sy, sz); return m;
}
function sphere(parent: THREE.Object3D, material: THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number, shadow = false): THREE.Mesh {
  const m = mesh(parent, sphereGeo, material, x, y, z, shadow); m.scale.set(sx, sy, sz); return m;
}
function rod(parent: THREE.Object3D, material: THREE.Material, a: Vec3, b: Vec3, radius: number, shadow = false): THREE.Mesh {
  const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
  const delta = end.clone().sub(start);
  const m = mesh(parent, cylGeo, material, 0, 0, 0, shadow);
  m.position.copy(start).addScaledVector(delta, 0.5);
  m.scale.set(radius, delta.length(), radius); m.quaternion.setFromUnitVectors(up, delta.normalize()); return m;
}
function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  draw(canvas.getContext('2d')!, w, h);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4; return texture;
}
function seeded(seed = 41): () => number {
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
}
function grassTexture(): THREE.CanvasTexture {
  const random = seeded(32);
  const texture = canvasTexture(256, 256, (ctx, w, h) => {
    const data = ctx.createImageData(w, h);
    for (let i = 0; i < data.data.length; i += 4) {
      const x = (i / 4) % w, y = Math.floor(i / 4 / w);
      const variation = 8 * Math.sin(x / 14 + Math.cos(y / 19)) + 6 * Math.cos(y / 10 + x / 27);
      const value = 190 + Math.floor(random() * 48 + variation);
      data.data[i] = value - 5; data.data[i + 1] = value; data.data[i + 2] = value - 8; data.data[i + 3] = 255;
    }
    ctx.putImageData(data, 0, 0);
    for (let i = 0; i < 3500; i++) {
      const x = random() * w, y = random() * h;
      ctx.strokeStyle = random() > 0.5 ? 'rgba(255,255,255,.14)' : 'rgba(40,70,42,.13)';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 1, y - 2); ctx.stroke();
    }
  });
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.repeat.set(18, 12);
  return texture;
}
function skyTexture(): THREE.CanvasTexture {
  return canvasTexture(1024, 512, (ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#111e30'); sky.addColorStop(0.52, '#314955'); sky.addColorStop(1, '#1a303a');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    const haze = ctx.createRadialGradient(w * 0.8, h * 0.55, 0, w * 0.8, h * 0.55, w * 0.5);
    haze.addColorStop(0, '#6d88834a'); haze.addColorStop(1, '#30455400');
    ctx.fillStyle = haze; ctx.fillRect(0, 0, w, h);
  });
}
function haloTexture(): THREE.CanvasTexture {
  return canvasTexture(128, 128, ctx => {
    const glow = ctx.createRadialGradient(64, 64, 0, 64, 64, 62);
    glow.addColorStop(0, 'rgba(230,250,255,.95)');
    glow.addColorStop(0.15, 'rgba(190,235,255,.62)');
    glow.addColorStop(0.45, 'rgba(129,206,244,.19)');
    glow.addColorStop(1, 'rgba(110,185,235,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, 128, 128);
  });
}
function signTexture(text: string, sub = ''): THREE.CanvasTexture {
  return canvasTexture(1024, 192, (ctx, w, h) => {
    ctx.fillStyle = '#122733'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#a8e3cb'; ctx.fillRect(0, 0, 12, h);
    ctx.fillStyle = '#d9ff65'; ctx.fillRect(34, 30, 8, 132);
    ctx.font = '800 82px Arial, sans-serif'; ctx.fillStyle = '#ecf4eb'; ctx.textBaseline = 'middle';
    ctx.fillText(text, 70, sub ? 73 : 96, 900);
    if (sub) { ctx.font = '600 27px Arial, sans-serif'; ctx.fillStyle = '#90adad'; ctx.fillText(sub, 74, 145, 870); }
  });
}
function panel(parent: THREE.Object3D, texture: THREE.CanvasTexture, x: number, y: number, z: number, w: number, h: number, rotation = 0): THREE.Mesh {
  const material = new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide });
  const m = mesh(parent, new THREE.PlaneGeometry(w, h), material, x, y, z);
  m.rotation.y = rotation; return m;
}
function fieldLine(parent: THREE.Object3D, x1: number, z1: number, x2: number, z2: number, width = 0.075): THREE.Mesh {
  const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
  const m = mesh(parent, new THREE.PlaneGeometry(len, width), lineMat, (x1 + x2) / 2, 0.035, (z1 + z2) / 2);
  m.rotation.order = 'YXZ'; m.rotation.x = -Math.PI / 2; m.rotation.y = -Math.atan2(dz, dx); return m;
}
function fieldRect(parent: THREE.Object3D, x1: number, z1: number, x2: number, z2: number): void {
  fieldLine(parent, x1, z1, x2, z1); fieldLine(parent, x2, z1, x2, z2);
  fieldLine(parent, x2, z2, x1, z2); fieldLine(parent, x1, z2, x1, z1);
}
function ring(parent: THREE.Object3D, x: number, z: number, r: number, width = 0.075, start = 0, length = Math.PI * 2): THREE.Mesh {
  const m = mesh(parent, new THREE.RingGeometry(r - width / 2, r + width / 2, 80, 1, start, length), lineMat, x, 0.038, z);
  m.rotation.x = -Math.PI / 2; return m;
}
function dot(parent: THREE.Object3D, x: number, z: number, r: number): void {
  const m = mesh(parent, new THREE.CircleGeometry(r, 18), lineMat, x, 0.039, z); m.rotation.x = -Math.PI / 2;
}

export class Stadium {
  container: HTMLElement;
  settings: Settings;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  sun: THREE.DirectionalLight;
  stage: THREE.Group;
  actors: THREE.Group;
  fieldKey = '';
  camTarget: THREE.Vector3;
  ballGroup: THREE.Group;
  ballShadow!: THREE.Mesh;
  resizeObserver: ResizeObserver;
  models = new Map<number, THREE.Group>();
  cameraReady = false;
  private cameraZoom = 1;
  shakeTime = 0;
  quality: Settings['quality'];
  constructor(container: HTMLElement, settings: Settings) {
    this.container = container; this.settings = settings; this.quality = settings.quality;
    this.scene = new THREE.Scene();
    this.scene.background = skyTexture();
    this.scene.fog = new THREE.FogExp2('#192d3c', 0.009);
    this.camera = new THREE.PerspectiveCamera(39, 1, 0.15, 450);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.23;
    this.renderer.domElement.setAttribute('aria-label', 'Dreidimensionale Ansicht des Fußballplatzes');
    container.appendChild(this.renderer.domElement);
    this.scene.add(new THREE.HemisphereLight('#b4d6ef', '#48614b', 2.1));
    const sun = new THREE.DirectionalLight('#fff1d2', 2.6);
    sun.position.set(-16, 35, 18); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.camera.left = -48; sun.shadow.camera.right = 48;
    sun.shadow.camera.top = 40; sun.shadow.camera.bottom = -40; sun.shadow.camera.far = 140;
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.025; this.scene.add(sun);
    const rim = new THREE.DirectionalLight('#8dcfff', 1.7); rim.position.set(6, 19, -25); this.scene.add(rim);
    this.sun = sun;
    this.stage = new THREE.Group(); this.scene.add(this.stage);
    this.actors = new THREE.Group(); this.scene.add(this.actors);
    this.fieldKey = ''; this.camTarget = new THREE.Vector3();
    this.ballGroup = new THREE.Group(); this.scene.add(this.ballGroup);
    this.makeBall();
    this.resizeObserver = new ResizeObserver(() => this.resize()); this.resizeObserver.observe(container);
    this.resize();
  }
  resize(): void {
    const w = Math.max(1, this.container.clientWidth), h = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }
  applySettings(settings: Settings): void {
    if (this.quality !== settings.quality) { this.quality = settings.quality; this.fieldKey = ''; }
    this.settings = settings;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, settings.quality === 'low' ? 1 : settings.quality === 'medium' ? 1.3 : 1.7));
    this.renderer.shadowMap.enabled = settings.quality !== 'low';
    this.resize();
  }
  clearActors(): void {
    for (const model of this.models.values()) this.removeModel(model);
    this.models.clear();
  }
  removeModel(model: THREE.Group): void {
    this.actors.remove(model);
    const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>();
    model.traverse(obj => {
      if (obj.geometry && ![boxGeo, sphereGeo, cylGeo].includes(obj.geometry)) geometries.add(obj.geometry);
      if (obj.material && !sharedMaterials.has(obj.material)) materials.add(obj.material);
    });
    geometries.forEach(g => g.dispose());
    materials.forEach(m => { m.map?.dispose(); m.dispose(); });
  }
  shake(): void { this.shakeTime = 0.18; }
  makeBall(): void {
    const ballWhite = mat('#e8e7d8', { roughness: 0.56 });
    const ink = mat('#24323b');
    sphere(this.ballGroup, ballWhite, 0, 0, 0, BALL_RADIUS, BALL_RADIUS, BALL_RADIUS, true);
    const geo = new THREE.CircleGeometry(0.073, 5);
    const count = 12;
    for (let i = 0; i < count; i++) {
      const y = 1 - (i + 0.5) * 2 / count, r = Math.sqrt(1 - y * y), phi = i * 2.399963;
      const n = new THREE.Vector3(Math.cos(phi) * r, y, Math.sin(phi) * r);
      const patch = mesh(this.ballGroup, geo, ink, n.x * 0.217, n.y * 0.217, n.z * 0.217);
      patch.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    }
    this.ballShadow = mesh(this.scene, new THREE.CircleGeometry(0.24, 20),
      new THREE.MeshBasicMaterial({ color: '#081910', transparent: true, opacity: 0.32, depthWrite: false }), 0, 0.05, 0);
    this.ballShadow.rotation.x = -Math.PI / 2;
  }
  setField(field: Field, home: Club): void {
    const key = [home.id, field.length, field.width, field.goalWidth, field.goalHeight].join(':');
    if (this.fieldKey === key) return;
    this.fieldKey = key;
    const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>();
    this.stage.traverse(obj => {
      if (obj.geometry && !(obj instanceof THREE.Sprite) && ![boxGeo, sphereGeo, cylGeo].includes(obj.geometry)) geometries.add(obj.geometry);
      if (obj.material && !sharedMaterials.has(obj.material)) materials.add(obj.material);
      if (obj instanceof THREE.InstancedMesh) obj.dispose();
    });
    geometries.forEach(g => g.dispose());
    materials.forEach(m => { m.map?.dispose(); m.dispose(); });
    this.stage.clear();
    const l = field.length / 2, w = field.width / 2;
    const apron = mat('#244d49'), turfA = mat('#3c8456'), turfB = mat('#46905e');
    const texture = grassTexture(); turfA.map = texture; turfB.map = texture;
    box(this.stage, dark, 0, -0.75, 0, field.length + 24, 1.25, field.width + 24);
    box(this.stage, apron, 0, -0.16, 0, field.length + 13, 0.3, field.width + 12);
    const n = 12, sw = field.length / n;
    for (let i = 0; i < n; i++) {
      box(this.stage, i % 2 ? turfA : turfB, -l + sw * (i + 0.5), 0.006, 0, sw + 0.006, 0.025, field.width);
    }
    fieldRect(this.stage, -l, -w, l, w);
    fieldLine(this.stage, 0, -w, 0, w);
    const circle = Math.min(9.15, field.width * 0.15);
    ring(this.stage, 0, 0, circle); dot(this.stage, 0, 0, 0.13);
    for (const sign of [-1, 1]) {
      const full = field.count === 11;
      const depth = full ? 16.5 : Math.min(16.5, field.length * 0.135);
      const halfBox = full ? 20.16 : Math.min(20.16, field.goalWidth / 2 + depth * 0.75);
      fieldRect(this.stage, sign * l, -halfBox, sign * (l - depth), halfBox);
      const small = full ? 5.5 : Math.min(5.5, depth * 0.43), smallW = field.goalWidth / 2 + small;
      fieldRect(this.stage, sign * l, -smallW, sign * (l - small), smallW);
      dot(this.stage, sign * (l - (full ? 11 : depth * 0.7)), 0, 0.12);
      this.makeGoal(sign * l, field.goalWidth, field.goalHeight, sign);
      for (const side of [-1, 1]) {
        rod(this.stage, white, [sign * l, 0, side * w], [sign * l, 1.15, side * w], 0.025);
        const flag = box(this.stage, neon, sign * l + 0.18, 1.01, side * w, 0.36, 0.23, 0.025);
        flag.castShadow = false;
      }
    }
    this.makeStands(field, home);
    this.sun.shadow.camera.left = -Math.max(28, l * 1.15); this.sun.shadow.camera.right = Math.max(28, l * 1.15);
    this.sun.shadow.camera.top = Math.max(25, w * 1.4); this.sun.shadow.camera.bottom = -Math.max(25, w * 1.4);
    this.sun.shadow.camera.updateProjectionMatrix();
  }
  makeGoal(x: number, width: number, height: number, sign: number): void {
    const z = width / 2, back = x + sign * 1.7;
    rod(this.stage, white, [x, 0, -z], [x, height, -z], 0.075, true);
    rod(this.stage, white, [x, 0, z], [x, height, z], 0.075, true);
    rod(this.stage, white, [x, height, -z], [x, height, z], 0.075, true);
    for (const side of [-z, z]) {
      rod(this.stage, trim, [x, height, side], [back, height * 0.78, side], 0.035);
      rod(this.stage, trim, [back, 0, side], [back, height * 0.78, side], 0.03);
      rod(this.stage, trim, [x, 0.03, side], [back, 0.03, side], 0.035);
    }
    const points: number[] = [];
    const line = (a: Vec3, b: Vec3): void => { points.push(...a, ...b); };
    for (let i = 0; i <= 16; i++) {
      const zz = -z + width * i / 16;
      line([back, 0.04, zz], [back, height * 0.78, zz]);
      line([x, height, zz], [back, height * 0.78, zz]);
    }
    for (let i = 0; i <= 8; i++) {
      const yy = height * 0.78 * i / 8;
      line([back, yy, -z], [back, yy, z]);
      for (const side of [-z, z]) line([x, yy / 0.78, side], [back, yy, side]);
    }
    for (let i = 1; i < 5; i++) {
      const xx = x + (back - x) * i / 5;
      for (const side of [-z, z]) line([xx, 0, side], [xx, height * (1 - 0.22 * i / 5), side]);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    this.stage.add(new THREE.LineSegments(geo, netMat));
  }
  makeStands(field: Field, home: Club): void {
    const l = field.length / 2, w = field.width / 2;
    const random = seeded(204);
    const seats: { x: number; y: number; z: number; c: string }[] = [];
    const crowd: { x: number; y: number; z: number; c: string; skin: string }[] = [];
    const seatColors = ['#34626c', '#396d76', '#4b7479', '#57777a', '#768b86', '#2c5361', '#bb8d58'];
    const coatColors = ['#476b77', '#687d82', '#819697', '#a8a48c', '#ad765b', '#49666e', '#769399'];
    const skinColors = ['#ae8166', '#d2a389', '#916a53', '#bd9278'];
    const seat = (x: number, y: number, z: number): void => { seats.push({ x, y, z, c: seatColors[Math.floor(random() ** 1.6 * seatColors.length)] }); };
    // The camera-facing stand stays low so the entire pitch remains visible.
    box(this.stage, concrete, 0, 0.3, w + 3.2, field.length + 7, 0.6, 1.1);
    box(this.stage, edge, 0, 0.64, w + 3.2, field.length + 7, 0.08, 1.2);
    for (let row = 0; row < 6; row++) {
      const z = -w - 3.3 - row * 0.72, y = 0.45 + row * 0.42;
      box(this.stage, row % 2 ? concrete : dark, 0, y / 2, z, field.length + 8, y, 0.78);
      for (let x = -l - 2; x < l + 2; x += 0.47) {
        if (random() > 0.08) seat(x, y + 0.1, z);
        if (random() < (this.quality === 'low' ? 0 : this.quality === 'medium' ? 0.22 : 0.42)) crowd.push({ x: x + (random() - 0.5) * 0.09, y: y + 0.34, z,
          c: coatColors[Math.floor(random() * coatColors.length)], skin: skinColors[Math.floor(random() * skinColors.length)] });
      }
      for (const sign of [-1, 1]) {
        const x = sign * (l + 3.3 + row * 0.72);
        box(this.stage, row % 2 ? concrete : dark, x, y / 2, 0, 0.78, y, field.width + 5);
        for (let zz = -w - 1; zz < w + 1; zz += 0.47) if (random() > 0.1) seat(x, y + 0.1, zz);
      }
    }
    const seatMesh = new THREE.InstancedMesh(boxGeo, mat('#ffffff'), seats.length);
    const dummy = new THREE.Object3D();
    seats.forEach((s, i) => {
      dummy.position.set(s.x, s.y, s.z); dummy.scale.set(0.31, 0.16, 0.31); dummy.updateMatrix();
      seatMesh.setMatrixAt(i, dummy.matrix); seatMesh.setColorAt(i, new THREE.Color(s.c));
    });
    seatMesh.receiveShadow = true; this.stage.add(seatMesh);
    const bodies = new THREE.InstancedMesh(boxGeo, mat('#ffffff'), crowd.length);
    const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), mat('#ffffff'), crowd.length);
    crowd.forEach((s, i) => {
      dummy.position.set(s.x, s.y, s.z); dummy.scale.set(0.23, 0.32, 0.18); dummy.updateMatrix();
      bodies.setMatrixAt(i, dummy.matrix); bodies.setColorAt(i, new THREE.Color(s.c));
      dummy.position.y += 0.24; dummy.scale.set(0.087, 0.105, 0.087); dummy.updateMatrix();
      heads.setMatrixAt(i, dummy.matrix); heads.setColorAt(i, new THREE.Color(s.skin));
    });
    this.stage.add(bodies, heads);
    this.makeCity(field);
    box(this.stage, steel, 0, 2.98, -w - 7.5, field.length + 11, 0.12, 0.16);
    for (let x = -l - 4; x <= l + 4; x += 2) rod(this.stage, steel, [x, 2.45, -w - 7.5], [x, 3.15, -w - 7.5], 0.035);
    const ad = signTexture('FLUTLICHT', 'FÚTBOL  /  ESPAÑA');
    const ad2 = signTexture(home.stadium.toUpperCase(), home.name.toUpperCase());
    const boardWidth = Math.min(6.8, field.length / 5);
    for (let x = -l + boardWidth / 2; x < l - 0.2; x += boardWidth + 0.18) {
      box(this.stage, dark, x, 0.38, -w - 1.35, boardWidth, 0.72, 0.12);
      panel(this.stage, ad, x, 0.41, -w - 1.27, boardWidth - 0.1, 0.58);
    }
    // A compact scoreboard sits above the far stand.
    const screenW = Math.min(6.2, field.length * 0.18);
    box(this.stage, steel, 0, 3.6, -w - 7.4, screenW + 0.28, 1.65, 0.3);
    panel(this.stage, ad2, 0, 3.65, -w - 7.22, screenW, 1.42);
    const haloMap = haloTexture();
    const haloMat = new THREE.SpriteMaterial({ map: haloMap, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false });
    for (const x of [-l * 0.52, l * 0.52]) {
      const z = -w - 8.2, height = 6.6;
      rod(this.stage, steel, [x, 1.8, z], [x, height, z], 0.09);
      rod(this.stage, steel, [x - 0.75, height - 0.75, z], [x + 0.75, height - 0.75, z], 0.045);
      box(this.stage, dark, x, height, z, 2.2, 0.78, 0.25);
      for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) {
        box(this.stage, glow, x - 0.86 + i * 0.345, height - 0.18 + j * 0.36, z + 0.15, 0.26, 0.25, 0.04);
      }
      const halo = new THREE.Sprite(haloMat);
      halo.position.set(x, height, z + 0.22); halo.scale.set(4.2, 2.6, 1); this.stage.add(halo);
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      if (sz === 1 && sx === 1) continue;
      const x = sx * (l + 5.2), z = sz * (w + 5.2), height = 8.5;
      rod(this.stage, steel, [x, 0, z], [x, height, z], 0.13, true);
      rod(this.stage, steel, [x - 0.6, 0, z], [x - 0.3, height - 1.1, z], 0.055);
      box(this.stage, dark, x, height, z, 2.35, 1.13, 0.3);
      for (let a = 0; a < 5; a++) for (let b = 0; b < 2; b++) {
        box(this.stage, glow, x - 0.89 + a * 0.44, height - 0.23 + b * 0.47, z + 0.17, 0.34, 0.32, 0.06);
      }
      const halo = new THREE.Sprite(haloMat);
      halo.position.set(x, height, z + 0.24); halo.scale.set(5.5, 3.2, 1); this.stage.add(halo);
      const light = new THREE.PointLight('#c6e7ff', 90, 28, 2); light.position.set(x, height - 0.6, z); this.stage.add(light);
    }
  }
  makeCity(field: Field): void {
    const random = seeded(802), windows: { x: number; y: number; z: number; color: string }[] = [];
    const buildings = [mat('#25394a'), mat('#293e4d'), mat('#304756'), mat('#263846')];
    const lights = ['#84aab5', '#e4b77a', '#678793', '#b7c8bd'];
    for (let x = -field.length * 0.85; x < field.length * 0.85;) {
      const width = 2.4 + random() * 4.5, depth = 2.5 + random() * 3;
      const height = 4.5 + random() * 5.2, z = -field.width / 2 - 20 - random() * 5;
      box(this.stage, buildings[Math.floor(random() * buildings.length)], x + width / 2, height / 2 - 0.4, z, width, height, depth);
      box(this.stage, steel, x + width / 2, height - 0.34, z, width + 0.14, 0.15, depth + 0.14);
      if (random() > 0.6) box(this.stage, concrete, x + width * 0.55, height + 0.1, z, width * 0.46, 0.8, depth * 0.55);
      for (let yy = 1; yy < height - 0.8; yy += 0.72) {
        for (let xx = x + 0.45; xx < x + width - 0.3; xx += 0.65) {
          if (random() > 0.58) windows.push({ x: xx, y: yy, z: z + depth / 2 + 0.01, color: lights[Math.floor(random() * lights.length)] });
        }
      }
      x += width + 0.5 + random() * 1.5;
    }
    const panes = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.28, 0.34), new THREE.MeshBasicMaterial({ color: '#ffffff' }), windows.length);
    const dummy = new THREE.Object3D();
    windows.forEach((p, i) => {
      dummy.position.set(p.x, p.y, p.z); dummy.updateMatrix();
      panes.setMatrixAt(i, dummy.matrix); panes.setColorAt(i, new THREE.Color(p.color));
    });
    this.stage.add(panes);
  }
  makePlayer(p: Player, club: Club): THREE.Group {
    const root = new THREE.Group();
    const upperPivot = new THREE.Group(), upper = new THREE.Group();
    upperPivot.position.y = 0.94; upper.position.y = -0.94;
    root.add(upperPivot); upperPivot.add(upper);
    const shirt = mat(p.keeper ? '#e5a944' : club.color), shirtTrim = mat(p.keeper ? '#ffe4a0' : club.trim);
    const shorts = mat(p.keeper ? '#795225' : club.dark), socks = mat(p.keeper ? '#e5a944' : club.color);
    const skin = mat(['#bb805e', '#e4ad85', '#8d5b41', '#cc916d'][p.index % 4]);
    const hair = mat(p.index % 3 ? '#322b27' : '#1f2929'), boots = mat('#182832');
    // Local forward is +X. Joint groups are animated independently.
    const torso = mesh(upper, new THREE.CylinderGeometry(0.235, 0.175, 0.55, 10), shirt, 0, 1.19, 0, true);
    torso.scale.x = 0.82;
    const collar = mesh(upper, new THREE.TorusGeometry(0.12, 0.025, 6, 14), shirtTrim, 0, 1.47, 0);
    collar.rotation.x = Math.PI / 2;
    sphere(upper, skin, 0, 1.51, 0, 0.085, 0.11, 0.085, true);
    sphere(upper, skin, 0.015, 1.68, 0, 0.145, 0.18, 0.145, true);
    const cap = sphere(upper, hair, -0.025, 1.79, 0, 0.15, 0.085, 0.15, true);
    cap.rotation.z = -0.1;
    const number = canvasTexture(128, 128, ctx => {
      ctx.clearRect(0, 0, 128, 128); ctx.fillStyle = '#f1f5e8'; ctx.font = '800 85px Arial';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(p.shirtNumber || p.index + 1), 64, 69);
    });
    const numMat = new THREE.MeshBasicMaterial({ map: number, transparent: true, side: THREE.DoubleSide, depthWrite: false });
    const num = mesh(upper, new THREE.PlaneGeometry(0.22, 0.25), numMat, -0.172, 1.23, 0);
    num.rotation.y = -Math.PI / 2;
    const legs: PlayerAnimation['legs'] = [], arms: PlayerAnimation['arms'] = [];
    for (const s of [-1, 1]) {
      const leg = new THREE.Group(); leg.position.set(0, 0.94, s * 0.105); root.add(leg);
      mesh(leg, new THREE.CylinderGeometry(0.09, 0.075, 0.26, 9), shorts, 0, -0.12, 0, true);
      const knee = new THREE.Group(); knee.position.y = -0.25; leg.add(knee);
      sphere(knee, skin, 0, 0, 0, 0.07, 0.07, 0.07, true);
      mesh(knee, new THREE.CylinderGeometry(0.07, 0.055, 0.36, 9), socks, 0, -0.18, 0, true);
      mesh(knee, new THREE.CylinderGeometry(0.072, 0.072, 0.035, 9), shirtTrim, 0, -0.055, 0);
      sphere(knee, boots, 0.07, -0.37, 0, 0.16, 0.075, 0.077, true);
      legs.push({ leg, knee });
      const arm = new THREE.Group(); arm.position.set(0, 1.4, s * 0.215); upper.add(arm);
      mesh(arm, new THREE.CylinderGeometry(0.08, 0.065, 0.22, 9), shirt, 0, -0.1, 0, true);
      const elbow = new THREE.Group(); elbow.position.y = -0.21; arm.add(elbow);
      mesh(elbow, new THREE.CylinderGeometry(0.06, 0.045, 0.22, 9), skin, 0, -0.11, 0, true);
      sphere(elbow, skin, 0, -0.235, 0, 0.052, 0.07, 0.05);
      arm.rotation.x = s * -0.13; arms.push(arm);
    }
    const marker = new THREE.Group(); root.add(marker);
    const halo = mesh(marker, new THREE.RingGeometry(0.42, 0.49, 32), neon, 0, 0.06, 0);
    halo.rotation.x = -Math.PI / 2;
    const arrow = mesh(marker, new THREE.ConeGeometry(0.17, 0.25, 3), neon, 0, 2.24, 0);
    arrow.rotation.z = Math.PI;
    const shadow = mesh(root, new THREE.CircleGeometry(0.41, 22),
      new THREE.MeshBasicMaterial({ color: '#071a13', transparent: true, opacity: 0.24, depthWrite: false }), 0, 0.045, 0);
    shadow.rotation.x = -Math.PI / 2; root.userData = { legs, arms, marker, upper: upperPivot, walk: p.index * 1.8 };
    root.userData.shirtNumber = p.shirtNumber || p.index + 1;
    this.actors.add(root); return root;
  }
  sync(match: Match, dt: number, preview = false, alpha = 1, replay?: ReplayFrame): void {
    this.setField(match.field, match.clubs[0]);
    const ids = new Set(match.active().map(p => p.id));
    const suggestedPlayer = match.suggestedControlledPlayer;
    const replayPlayers = replay ? new Map(replay.players.map(player => [player.id, player])) : null;
    for (const [id, model] of this.models) if (!ids.has(id)) { this.removeModel(model); this.models.delete(id); }
    for (const p of match.active()) {
      if (this.models.has(p.id) && this.models.get(p.id)!.userData.shirtNumber !== (p.shirtNumber || p.index + 1)) {
        this.removeModel(this.models.get(p.id)!); this.models.delete(p.id);
      }
      if (!this.models.has(p.id)) this.models.set(p.id, this.makePlayer(p, match.clubs[p.team]));
      const m = this.models.get(p.id)!, shown = replayPlayers?.get(p.id), speed = shown ? 0 : Math.hypot(p.vx, p.vz), data = m.userData as unknown as PlayerAnimation;
      const previous = match.previousPlayers.get(p.id) || p;
      const x = shown?.x ?? previous.x + (p.x - previous.x) * alpha, z = shown?.z ?? previous.z + (p.z - previous.z) * alpha;
      const shownAngle = shown?.angle ?? p.angle, shownPose = shown?.pose ?? p.pose, shownPoseTime = shown?.poseTime ?? p.poseTime;
      const turn = Math.atan2(Math.sin(shownAngle - previous.angle), Math.cos(shownAngle - previous.angle));
      const pose = shownPose === 'idle' ? 0 : Math.sin(Math.PI * (1 - shownPoseTime / POSE_SECONDS[shownPose]));
      m.rotation.order = 'YXZ';
      m.position.set(x, 0.03 + (shownPose === 'save' ? pose * 0.24 : 0), z);
      m.rotation.y = -(previous.angle + turn * alpha);
      m.rotation.z = shownPose === 'save' ? pose * 0.65 * (p.index % 2 ? 1 : -1) : shownPose === 'slide' ? pose * 1.12 : 0;
      data.marker.rotation.z = -m.rotation.z;
      data.walk += dt * (2.1 + speed * 2.5);
      const swing = Math.min(0.9, speed * 0.16) * Math.sin(data.walk * 2);
      data.legs[0].leg.rotation.z = swing; data.legs[1].leg.rotation.z = -swing;
      data.legs[0].knee.rotation.z = Math.max(0, -swing) * 0.65;
      data.legs[1].knee.rotation.z = Math.max(0, swing) * 0.65;
      data.arms[0].rotation.z = -swing * 0.7; data.arms[1].rotation.z = swing * 0.7;
      if (shownPose === 'pass' || shownPose === 'shoot' || shownPose === 'tackle') {
        data.legs[1].leg.rotation.z += pose * (shownPose === 'shoot' ? 1.18 : 0.78);
        data.legs[1].knee.rotation.z -= pose * 0.2;
        data.arms[0].rotation.z -= pose * 0.48;
      }
      if (shownPose === 'slide') {
        data.legs[0].leg.rotation.z += pose * 0.4; data.legs[1].leg.rotation.z += pose * 0.38;
        data.legs[0].knee.rotation.z += pose * 0.6;
        data.arms[0].rotation.z -= pose * 0.5; data.arms[1].rotation.z -= pose * 0.4;
      }
      if (shownPose === 'save') {
        data.arms[0].rotation.z = pose * 1.65; data.arms[1].rotation.z = pose * 1.65;
      }
      data.upper.rotation.z = -Math.min(0.12, speed * 0.018) - pose * 0.12;
      const selected = p.id === match.controlled;
      const suggested = p.id === suggestedPlayer;
      data.marker.visible = selected || suggested;
      data.marker.children[0].material = selected ? neon : previewNeon;
      data.marker.children[1].visible = selected;
      data.marker.children[1].position.y = 2.23 + Math.sin(data.walk * 0.7) * 0.035;
    }
    const b = replay?.ball ?? match.ball, prev = replay ? replay.ball : match.previousBall;
    const bx = replay ? b.x : prev.x + (b.x - prev.x) * alpha, bz = replay ? b.z : prev.z + (b.z - prev.z) * alpha, by = replay ? b.y : prev.y + (b.y - prev.y) * alpha;
    this.ballGroup.position.set(bx, by + 0.02, bz);
    this.ballGroup.rotation.x += b.vz * dt / BALL_RADIUS; this.ballGroup.rotation.z -= b.vx * dt / BALL_RADIUS;
    this.ballShadow.position.set(bx, 0.05, bz); this.ballShadow.material.opacity = 0.32 / Math.max(1, by);
    const f = match.field, aspect = this.camera.aspect;
    const scale = Math.max(f.length / 36, f.width / 24, 1);
    const fit = aspect < 1.45 ? 1.45 / aspect : 1;
    const large = f.count >= 7;
    const owner = match.player(b.owner), attackDir = owner ? match.direction(owner.team) : Math.sign(b.vx) || match.direction(0);
    const goalDistance = f.length / 2 - bx * attackDir;
    const inAttack = !preview && goalDistance < Math.min(20, f.length * 0.28);
    const lookAhead = preview ? 0 : attackDir * Math.min(3.2, Math.abs(b.vx) * 0.18 + (inAttack ? 1.6 : 0.5));
    const targetX = preview ? 0 : large ? clamp(bx * 0.76 + lookAhead, -f.length * 0.42, f.length * 0.42) : clamp(bx * 0.48 + lookAhead * 0.4, -f.length * 0.29, f.length * 0.29);
    const targetZ = preview ? -0.8 * scale : large ? clamp(bz * 0.52, -f.width * 0.32, f.width * 0.32) : clamp(bz * 0.33, -f.width * 0.22, f.width * 0.22);
    const target = new THREE.Vector3(targetX, 0.1, targetZ);
    if (!this.cameraReady) { this.camTarget.copy(target); this.cameraReady = true; }
    this.camTarget.lerp(target, 1 - Math.exp(-dt * 3.5));
    const wide = preview ? clamp(1.9 / aspect, 0.92, 1) : clamp(1.8 / aspect, 0.9, 1);
    const cameraViewScale = this.settings.cameraView === 'near' ? 0.84 : this.settings.cameraView === 'wide' ? 1.22 : 1;
    const desiredZoom = (preview ? scale : Math.min(scale * 0.91, f.count === 11 ? 1.8 : 1.5)) * fit * wide *
      (preview ? 1 : cameraViewScale) *
      (preview ? 1 : inAttack ? 1.04 : Math.abs(b.vx) > 5 ? 1.13 : 1);
    if (preview || !this.cameraReady) this.cameraZoom = desiredZoom;
    else this.cameraZoom += (desiredZoom - this.cameraZoom) * (1 - Math.exp(-dt * 2.2));
    const zoom = this.cameraZoom;
    this.camera.position.set(this.camTarget.x - 8.2 * zoom, (preview ? 16.8 : 23.8) * zoom, this.camTarget.z + 31.7 * zoom);
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      this.camera.position.y += Math.sin(this.shakeTime * 170) * this.shakeTime * 0.7;
    }
    this.camera.lookAt(this.camTarget.x, 0.1, this.camTarget.z);
    this.renderer.render(this.scene, this.camera);
  }
  dispose(): void {
    this.resizeObserver.disconnect(); this.renderer.dispose();
  }
}
