/**
 * Typed surface of the vendored Three.js 0.180.0 module used by Flutlicht.
 * This intentionally covers only the renderer features used in src/stadium.ts.
 */
export const SRGBColorSpace: string;
export const PCFSoftShadowMap: number;
export const ACESFilmicToneMapping: number;
export const RepeatWrapping: number;
export const DoubleSide: number;
export const AdditiveBlending: number;

export class Vector3 {
  constructor(x?: number, y?: number, z?: number);
  x: number; y: number; z: number;
  set(x: number, y: number, z: number): this;
  clone(): Vector3;
  copy(v: Vector3): this;
  lerp(v: Vector3, alpha: number): this;
  sub(v: Vector3): this;
  addScaledVector(v: Vector3, scale: number): this;
  normalize(): this;
  length(): number;
}
export class Euler { x: number; y: number; z: number; order: string }
export class Quaternion { setFromUnitVectors(from: Vector3, to: Vector3): this }
export class Matrix4 {}
export class Color { constructor(color: string | number) }
export class FogExp2 { constructor(color: string | number, density?: number) }
export class BufferGeometry {
  setAttribute(name: string, attribute: Float32BufferAttribute): this;
  dispose(): void;
}
export class Float32BufferAttribute { constructor(array: number[], itemSize: number) }
export class BoxGeometry extends BufferGeometry { constructor(x?: number, y?: number, z?: number) }
export class SphereGeometry extends BufferGeometry { constructor(radius?: number, width?: number, height?: number) }
export class CylinderGeometry extends BufferGeometry { constructor(top?: number, bottom?: number, height?: number, segments?: number) }
export class PlaneGeometry extends BufferGeometry { constructor(width?: number, height?: number) }
export class RingGeometry extends BufferGeometry { constructor(inner?: number, outer?: number, segments?: number, phiSegments?: number, thetaStart?: number, thetaLength?: number) }
export class CircleGeometry extends BufferGeometry { constructor(radius?: number, segments?: number) }
export class ConeGeometry extends BufferGeometry { constructor(radius?: number, height?: number, segments?: number) }
export class TorusGeometry extends BufferGeometry { constructor(radius?: number, tube?: number, radialSegments?: number, tubularSegments?: number) }

export class CanvasTexture {
  constructor(canvas: HTMLCanvasElement);
  colorSpace: string; anisotropy: number; wrapS: number; wrapT: number;
  repeat: { set(x: number, y: number): void };
  dispose(): void;
}
export interface MaterialParameters {
  color?: string | number; roughness?: number; metalness?: number; emissive?: string | number;
  emissiveIntensity?: number; transparent?: boolean; opacity?: number; depthWrite?: boolean;
  side?: number; map?: CanvasTexture | null;
}
export class Material {
  map?: CanvasTexture | null;
  opacity: number;
  dispose(): void;
}
export class MeshStandardMaterial extends Material { constructor(options?: MaterialParameters) }
export class MeshBasicMaterial extends Material { constructor(options?: MaterialParameters) }
export class LineBasicMaterial extends Material { constructor(options?: MaterialParameters) }
export class SpriteMaterial extends Material { constructor(options?: MaterialParameters & { blending?: number }) }

export class Object3D {
  position: Vector3; scale: Vector3; rotation: Euler; quaternion: Quaternion;
  matrix: Matrix4;
  children: Object3D[]; userData: Record<string, unknown>; visible: boolean;
  geometry?: BufferGeometry; material?: Material;
  add(...objects: Object3D[]): this;
  remove(...objects: Object3D[]): this;
  clear(): this;
  traverse(callback: (object: Object3D) => void): void;
  updateMatrix(): void;
}
export class Group extends Object3D {}
export class Scene extends Group { background: Color | CanvasTexture | null; fog: FogExp2 | null }
export class Sprite extends Object3D { constructor(material: SpriteMaterial) }
export class Mesh extends Object3D {
  constructor(geometry: BufferGeometry, material: Material);
  geometry: BufferGeometry; material: Material; castShadow: boolean; receiveShadow: boolean;
}
export class LineSegments extends Object3D { constructor(geometry: BufferGeometry, material: LineBasicMaterial) }
export class InstancedMesh extends Mesh {
  constructor(geometry: BufferGeometry, material: Material, count: number);
  setMatrixAt(index: number, matrix: Matrix4): void;
  setColorAt(index: number, color: Color): void;
  dispose(): void;
}
export class Object3DWithMatrix extends Object3D {}
export interface ShadowCamera { left: number; right: number; top: number; bottom: number; far: number; updateProjectionMatrix(): void }
export class DirectionalLight extends Object3D {
  constructor(color: string, intensity: number);
  castShadow: boolean;
  shadow: { mapSize: { set(x: number, y: number): void }; camera: ShadowCamera; bias: number; normalBias: number };
}
export class HemisphereLight extends Object3D { constructor(sky: string, ground: string, intensity: number) }
export class PointLight extends Object3D { constructor(color: string, intensity: number, distance?: number, decay?: number) }
export class PerspectiveCamera extends Object3D {
  constructor(fov?: number, aspect?: number, near?: number, far?: number);
  aspect: number;
  updateProjectionMatrix(): void;
  lookAt(x: number, y: number, z: number): void;
}
export class WebGLRenderer {
  constructor(options?: { antialias?: boolean; alpha?: boolean; powerPreference?: WebGLPowerPreference });
  domElement: HTMLCanvasElement;
  shadowMap: { enabled: boolean; type: number };
  outputColorSpace: string; toneMapping: number; toneMappingExposure: number;
  setPixelRatio(ratio: number): void;
  setSize(width: number, height: number, updateStyle?: boolean): void;
  render(scene: Scene, camera: PerspectiveCamera): void;
  dispose(): void;
}
