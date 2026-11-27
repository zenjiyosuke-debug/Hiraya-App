import type * as ThreeNamespace from 'three';
import type { FaceAnchors } from './faceRegions';
import {
  getThreeDStickerPreset,
  getThreeDStickerPresetForEffect,
  type ThreeDRigType,
} from './presetRegistry';

type THREE = typeof ThreeNamespace;

let threeModulePromise: Promise<THREE> | null = null;
function loadThree(): Promise<THREE> {
  if (!threeModulePromise) {
    threeModulePromise = import('three');
  }
  return threeModulePromise;
}

function createHeartShape(three: THREE, scale = 0.06): ThreeNamespace.Shape {
  const s = new three.Shape();
  s.moveTo(0, scale * 0.35);
  s.bezierCurveTo(scale * 0.55, scale * 0.95, scale * 1.15, scale * 0.35, 0, -scale * 0.75);
  s.bezierCurveTo(-scale * 1.15, scale * 0.35, -scale * 0.55, scale * 0.95, 0, scale * 0.35);
  return s;
}

export class ThreeStickerRenderer {
  private three: THREE | null = null;
  private renderer: ThreeNamespace.WebGLRenderer | null = null;
  private scene: ThreeNamespace.Scene | null = null;
  private camera: ThreeNamespace.PerspectiveCamera | null = null;
  private headRoot: ThreeNamespace.Group | null = null;
  private occluderMesh: ThreeNamespace.Mesh | null = null;
  private rigHolder: ThreeNamespace.Group | null = null;
  private activeRigType: ThreeDRigType | null = null;
  private activeRigGroup: ThreeNamespace.Group | null = null;
  private rigCache = new Map<ThreeDRigType, ThreeNamespace.Group>();
  private reusableGeos: ThreeNamespace.BufferGeometry[] = [];
  private reusableMats: ThreeNamespace.Material[] = [];

  // Spring physics for plush bunny ears / halo / bow
  private earVelL = 0;
  private earPosL = 0;
  private earVelR = 0;
  private earPosR = 0;
  private prevHeadX = 0;
  private prevHeadY = 0;
  private prevNow = 0;

  // Scratch math objects (zero per-frame allocations)
  private scratchMat: ThreeNamespace.Matrix4 | null = null;
  private scratchPos: ThreeNamespace.Vector3 | null = null;
  private scratchQuat: ThreeNamespace.Quaternion | null = null;
  private scratchScale: ThreeNamespace.Vector3 | null = null;
  private scratchEuler: ThreeNamespace.Euler | null = null;

  private canvas: HTMLCanvasElement;
  private initStarted = false;
  private initReady = false;
  private disposed = false;

  constructor(canvas?: HTMLCanvasElement) {
    this.canvas =
      canvas ??
      (typeof document !== 'undefined'
        ? document.createElement('canvas')
        : ({} as HTMLCanvasElement));
  }

  getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }

  isReady(): boolean {
    return this.initReady && !this.disposed;
  }

  async ensureInitialized(): Promise<boolean> {
    if (this.disposed) return false;
    if (this.initReady) return true;
    if (this.initStarted) return false;
    this.initStarted = true;

    try {
      const three = await loadThree();
      if (this.disposed) return false;
      this.three = three;

      const renderer = new three.WebGLRenderer({
        canvas: this.canvas,
        alpha: true,
        antialias: true,
        depth: true,
        powerPreference: 'high-performance',
        premultipliedAlpha: false,
      });
      renderer.setClearColor(0x000000, 0);
      renderer.setPixelRatio(1);
      renderer.toneMapping = three.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;

      const scene = new three.Scene();
      const camera = new three.PerspectiveCamera(45, 9 / 16, 0.05, 50);
      camera.position.set(0, 0, 2.2);

      // Studio 3-point lighting for realistic specular jewelry, satin bows & fur
      const hemi = new three.HemisphereLight(0xfef3ff, 0x2e1065, 1.45);
      scene.add(hemi);

      const keyLight = new three.DirectionalLight(0xfff7ed, 2.2);
      keyLight.position.set(1.4, 2.2, 2.8);
      scene.add(keyLight);

      const rimLight = new three.DirectionalLight(0xe879f9, 1.5);
      rimLight.position.set(-2.0, 0.9, -1.2);
      scene.add(rimLight);

      const headRoot = new three.Group();
      scene.add(headRoot);

      // Depth-only cranium + jaw occluder so rear temple arms / back crowns / halos hide cleanly
      const occluderGeo = new three.SphereGeometry(0.42, 28, 22);
      occluderGeo.scale(0.84, 1.14, 0.96);
      const occluderMat = new three.MeshBasicMaterial({
        colorWrite: false,
        depthWrite: true,
        depthTest: true,
      });
      const occluderMesh = new three.Mesh(occluderGeo, occluderMat);
      occluderMesh.position.set(0, -0.02, -0.04);
      occluderMesh.renderOrder = -10;
      headRoot.add(occluderMesh);
      this.reusableGeos.push(occluderGeo);
      this.reusableMats.push(occluderMat);

      const rigHolder = new three.Group();
      headRoot.add(rigHolder);

      this.renderer = renderer;
      this.scene = scene;
      this.camera = camera;
      this.headRoot = headRoot;
      this.occluderMesh = occluderMesh;
      this.rigHolder = rigHolder;

      this.scratchMat = new three.Matrix4();
      this.scratchPos = new three.Vector3();
      this.scratchQuat = new three.Quaternion();
      this.scratchScale = new three.Vector3();
      this.scratchEuler = new three.Euler(0, 0, 0, 'YXZ');

      this.initReady = true;
      return true;
    } catch {
      this.initStarted = false;
      return false;
    }
  }

  private trackGeo<T extends ThreeNamespace.BufferGeometry>(g: T): T {
    this.reusableGeos.push(g);
    return g;
  }

  private trackMat<T extends ThreeNamespace.Material>(m: T): T {
    this.reusableMats.push(m);
    return m;
  }

  private buildRig(rigType: ThreeDRigType): ThreeNamespace.Group {
    const three = this.three!;
    const cached = this.rigCache.get(rigType);
    if (cached) return cached;

    const g = new three.Group();
    g.name = rigType;

    const goldMat = this.trackMat(
      new three.MeshStandardMaterial({
        color: 0xf4d06f,
        metalness: 0.85,
        roughness: 0.2,
        emissive: 0x451a03,
        emissiveIntensity: 0.18,
      })
    );
    const pearlMat = this.trackMat(
      new three.MeshStandardMaterial({
        color: 0xfff8fc,
        metalness: 0.15,
        roughness: 0.18,
      })
    );
    const amethystMat = this.trackMat(
      new three.MeshPhysicalMaterial({
        color: 0xc084fc,
        metalness: 0.1,
        roughness: 0.08,
        clearcoat: 1.0,
        emissive: 0x581c87,
        emissiveIntensity: 0.35,
      })
    );
    const rubyMat = this.trackMat(
      new three.MeshPhysicalMaterial({
        color: 0xf43f5e,
        metalness: 0.12,
        roughness: 0.08,
        clearcoat: 1.0,
        emissive: 0x881337,
        emissiveIntensity: 0.35,
      })
    );

    if (rigType === 'crown_royal' || rigType === 'celestial_tiara') {
      const crownPivot = new three.Group();
      crownPivot.position.set(0, 0.56, 0.04);

      const bandGeo = this.trackGeo(new three.TorusGeometry(0.32, 0.032, 16, 40));
      bandGeo.rotateX(Math.PI / 2);
      const band = new three.Mesh(bandGeo, goldMat);
      crownPivot.add(band);

      const prongGeo = this.trackGeo(new three.ConeGeometry(0.055, 0.22, 6));
      const gemGeo = this.trackGeo(new three.OctahedronGeometry(0.042, 0));

      const count = rigType === 'celestial_tiara' ? 7 : 5;
      for (let i = 0; i < count; i += 1) {
        const angle = ((i - (count - 1) / 2) / count) * Math.PI * 1.05;
        const heightBoost = i === Math.floor(count / 2) ? 1.35 : 0.95;
        const r = 0.31;
        const px = Math.sin(angle) * r;
        const pz = Math.cos(angle) * r;

        const prong = new three.Mesh(prongGeo, goldMat);
        prong.position.set(px, 0.1 * heightBoost, pz);
        prong.scale.set(1, heightBoost, 1);
        prong.rotation.z = -Math.sin(angle) * 0.22;
        prong.rotation.x = Math.cos(angle) * 0.18;
        crownPivot.add(prong);

        const gem = new three.Mesh(
          gemGeo,
          i % 2 === 0 ? amethystMat : rubyMat
        );
        gem.position.set(px * 1.04, 0.22 * heightBoost, pz * 1.04);
        crownPivot.add(gem);
      }

      if (rigType === 'celestial_tiara') {
        const haloRingGeo = this.trackGeo(
          new three.TorusGeometry(0.45, 0.014, 12, 48)
        );
        const haloRing = new three.Mesh(haloRingGeo, amethystMat);
        haloRing.position.set(0, 0.24, -0.05);
        haloRing.rotation.x = Math.PI * 0.42;
        haloRing.name = 'orbitRing';
        crownPivot.add(haloRing);

        const starGeo = this.trackGeo(new three.OctahedronGeometry(0.036, 0));
        for (let s = 0; s < 5; s += 1) {
          const sa = (s / 5) * Math.PI * 2;
          const star = new three.Mesh(starGeo, goldMat);
          star.position.set(Math.cos(sa) * 0.45, 0.24, Math.sin(sa) * 0.45 - 0.05);
          crownPivot.add(star);
        }
      }

      g.add(crownPivot);
    } else if (rigType === 'funny_sunglasses') {
      const glasses = new three.Group();
      glasses.position.set(0, 0.06, 0.34);

      const frameMat = this.trackMat(
        new three.MeshStandardMaterial({
          color: 0x0f172a,
          metalness: 0.72,
          roughness: 0.22,
        })
      );
      const neonTrimMat = this.trackMat(
        new three.MeshStandardMaterial({
          color: 0x38bdf8,
          metalness: 0.5,
          roughness: 0.2,
          emissive: 0x0284c7,
          emissiveIntensity: 0.65,
        })
      );
      const lensMat = this.trackMat(
        new three.MeshPhysicalMaterial({
          color: 0x090d1e,
          metalness: 0.25,
          roughness: 0.08,
          clearcoat: 1.0,
          transparent: true,
          opacity: 0.86,
        })
      );

      const lensGeo = this.trackGeo(new three.BoxGeometry(0.28, 0.15, 0.025));
      const rimGeo = this.trackGeo(new three.BoxGeometry(0.31, 0.175, 0.022));
      const armGeo = this.trackGeo(new three.BoxGeometry(0.024, 0.03, 0.56));
      const bridgeGeo = this.trackGeo(new three.BoxGeometry(0.14, 0.032, 0.026));

      for (const side of [-1, 1]) {
        const rim = new three.Mesh(rimGeo, neonTrimMat);
        rim.position.set(side * 0.19, 0, 0);
        glasses.add(rim);

        const lens = new three.Mesh(lensGeo, lensMat);
        lens.position.set(side * 0.19, 0, 0.01);
        glasses.add(lens);

        // Real 3D temple arms extending backward so head occluder naturally hides rear arm on turn!
        const arm = new three.Mesh(armGeo, frameMat);
        arm.position.set(side * 0.355, 0.015, -0.28);
        arm.rotation.y = side * -0.06;
        glasses.add(arm);
      }

      const bridge = new three.Mesh(bridgeGeo, neonTrimMat);
      bridge.position.set(0, 0.035, 0.005);
      glasses.add(bridge);

      g.add(glasses);
    } else if (
      rigType === 'bunny_ears' ||
      rigType === 'cat_ears' ||
      rigType === 'fox_ears' ||
      rigType === 'bear_ears'
    ) {
      const headBand = new three.Group();
      headBand.position.set(0, 0.45, 0.02);

      const isBunny = rigType === 'bunny_ears';
      const isBear = rigType === 'bear_ears';
      const isFox = rigType === 'fox_ears';

      const outerColor = isBunny
        ? 0xfdf4ff
        : isFox
          ? 0xf97316
          : isBear
            ? 0x92400e
            : 0x4c1d95;
      const innerColor = isBunny
        ? 0xf472b6
        : isFox
          ? 0xfef3c7
          : isBear
            ? 0xfde68a
            : 0xe879f9;

      const outerMat = this.trackMat(
        new three.MeshStandardMaterial({
          color: outerColor,
          roughness: 0.42,
          metalness: 0.08,
        })
      );
      const innerMat = this.trackMat(
        new three.MeshStandardMaterial({
          color: innerColor,
          roughness: 0.36,
          metalness: 0.1,
          emissive: isBunny || !isBear ? innerColor : 0x000000,
          emissiveIntensity: 0.14,
        })
      );

      for (const side of [-1, 1]) {
        const earPivot = new three.Group();
        earPivot.name = side < 0 ? 'earLeft' : 'earRight';
        earPivot.position.set(side * 0.22, 0.02, 0);
        earPivot.rotation.z = side * (isBunny ? -0.14 : -0.26);

        if (isBunny) {
          const outerGeo = this.trackGeo(new three.CapsuleGeometry(0.075, 0.34, 8, 16));
          outerGeo.scale(1, 1, 0.42);
          const outer = new three.Mesh(outerGeo, outerMat);
          outer.position.set(0, 0.24, 0);
          earPivot.add(outer);

          const innerGeo = this.trackGeo(new three.CapsuleGeometry(0.044, 0.26, 6, 12));
          innerGeo.scale(1, 1, 0.35);
          const inner = new three.Mesh(innerGeo, innerMat);
          inner.position.set(0, 0.23, 0.025);
          earPivot.add(inner);
        } else if (isBear) {
          const outerGeo = this.trackGeo(new three.SphereGeometry(0.135, 20, 16));
          outerGeo.scale(1, 0.95, 0.48);
          const outer = new three.Mesh(outerGeo, outerMat);
          outer.position.set(0, 0.09, 0);
          earPivot.add(outer);

          const innerGeo = this.trackGeo(new three.SphereGeometry(0.082, 16, 14));
          innerGeo.scale(1, 0.95, 0.4);
          const inner = new three.Mesh(innerGeo, innerMat);
          inner.position.set(0, 0.09, 0.036);
          earPivot.add(inner);
        } else {
          const coneOuterGeo = this.trackGeo(new three.ConeGeometry(0.13, 0.3, 4));
          coneOuterGeo.scale(1.1, 1, 0.52);
          const outer = new three.Mesh(coneOuterGeo, outerMat);
          outer.position.set(0, 0.14, 0);
          earPivot.add(outer);

          const coneInnerGeo = this.trackGeo(new three.ConeGeometry(0.08, 0.2, 4));
          coneInnerGeo.scale(1, 1, 0.45);
          const inner = new three.Mesh(coneInnerGeo, innerMat);
          inner.position.set(0, 0.12, 0.03);
          earPivot.add(inner);
        }

        headBand.add(earPivot);
      }

      // Cute 3D nose jewel
      const noseGeo = this.trackGeo(new three.SphereGeometry(0.042, 14, 12));
      noseGeo.scale(1.2, 0.85, 0.85);
      const noseGem = new three.Mesh(noseGeo, isBear ? outerMat : rubyMat);
      noseGem.position.set(0, -0.5, 0.38);
      noseGem.name = 'noseJewel';
      headBand.add(noseGem);

      g.add(headBand);
    } else if (rigType === 'heart_halo') {
      const haloPivot = new three.Group();
      haloPivot.position.set(0, 0.66, 0);
      haloPivot.name = 'haloOrbit';

      const heartShape = createHeartShape(three, 0.085);
      const heartGeo = this.trackGeo(
        new three.ExtrudeGeometry(heartShape, {
          depth: 0.03,
          bevelEnabled: true,
          bevelThickness: 0.01,
          bevelSize: 0.008,
          bevelSegments: 2,
        })
      );

      const total = 6;
      for (let i = 0; i < total; i += 1) {
        const a = (i / total) * Math.PI * 2;
        const hMesh = new three.Mesh(heartGeo, i % 2 === 0 ? rubyMat : amethystMat);
        hMesh.position.set(Math.cos(a) * 0.42, Math.sin(a * 2) * 0.03, Math.sin(a) * 0.36);
        hMesh.lookAt(Math.cos(a) * 1.4, 0, Math.sin(a) * 1.4);
        haloPivot.add(hMesh);
      }
      g.add(haloPivot);
    } else if (rigType === 'ribbon_bow') {
      const bow = new three.Group();
      bow.position.set(0, 0.52, 0.18);
      bow.name = 'bowRoot';

      const satinMat = this.trackMat(
        new three.MeshStandardMaterial({
          color: 0xf472b6,
          roughness: 0.28,
          metalness: 0.16,
          emissive: 0x9d174d,
          emissiveIntensity: 0.22,
        })
      );
      const loopGeo = this.trackGeo(new three.TorusGeometry(0.11, 0.042, 12, 24));
      loopGeo.scale(1.35, 0.85, 0.55);

      for (const side of [-1, 1]) {
        const loop = new three.Mesh(loopGeo, satinMat);
        loop.position.set(side * 0.15, 0.02, 0);
        loop.rotation.z = side * 0.24;
        bow.add(loop);

        const tailGeo = this.trackGeo(new three.BoxGeometry(0.06, 0.19, 0.02));
        const tail = new three.Mesh(tailGeo, satinMat);
        tail.position.set(side * 0.09, -0.12, -0.01);
        tail.rotation.z = side * 0.36;
        bow.add(tail);
      }

      const centerGem = new three.Mesh(
        this.trackGeo(new three.SphereGeometry(0.055, 16, 14)),
        pearlMat
      );
      centerGem.position.set(0, 0.01, 0.035);
      bow.add(centerGem);

      g.add(bow);
    } else if (rigType === 'sakura_crown') {
      const wreath = new three.Group();
      wreath.position.set(0, 0.49, 0.06);

      const vineMat = this.trackMat(
        new three.MeshStandardMaterial({
          color: 0x86efac,
          roughness: 0.5,
          metalness: 0.1,
        })
      );
      const petalMat = this.trackMat(
        new three.MeshStandardMaterial({
          color: 0xfbcfe8,
          roughness: 0.3,
          metalness: 0.05,
          emissive: 0xf472b6,
          emissiveIntensity: 0.18,
        })
      );

      const vineGeo = this.trackGeo(new three.TorusGeometry(0.35, 0.016, 10, 36, Math.PI * 1.15));
      vineGeo.rotateX(Math.PI * 0.45);
      vineGeo.rotateZ(-Math.PI * 0.08);
      const vine = new three.Mesh(vineGeo, vineMat);
      wreath.add(vine);

      const petalGeo = this.trackGeo(new three.SphereGeometry(0.038, 10, 8));
      petalGeo.scale(1.15, 0.55, 0.35);
      const centerGeo = this.trackGeo(new three.SphereGeometry(0.024, 10, 8));

      for (let f = 0; f < 5; f += 1) {
        const angle = ((f - 2) / 2.2) * Math.PI * 0.48;
        const flower = new three.Group();
        flower.position.set(Math.sin(angle) * 0.35, 0.03, Math.cos(angle) * 0.34);
        flower.lookAt(Math.sin(angle) * 1.2, 0.15, Math.cos(angle) * 1.2);

        for (let p = 0; p < 5; p += 1) {
          const pa = (p / 5) * Math.PI * 2;
          const petal = new three.Mesh(petalGeo, petalMat);
          petal.position.set(Math.cos(pa) * 0.042, Math.sin(pa) * 0.042, 0);
          petal.rotation.z = pa;
          flower.add(petal);
        }
        const stamen = new three.Mesh(centerGeo, goldMat);
        stamen.position.set(0, 0, 0.015);
        flower.add(stamen);
        wreath.add(flower);
      }

      g.add(wreath);
    }

    this.rigCache.set(rigType, g);
    return g;
  }

  render(params: {
    width: number;
    height: number;
    anchors: FaceAnchors;
    stickerId: string | null | undefined;
    effectId?: string | null | undefined;
    stickerIntensity?: number; // 0..1
    mirror: boolean;
    videoAspect: number;
    timeSec: number;
  }): boolean {
    if (this.disposed || !this.initReady) return false;
    const three = this.three;
    const renderer = this.renderer;
    const scene = this.scene;
    const camera = this.camera;
    const headRoot = this.headRoot;
    const rigHolder = this.rigHolder;

    if (!three || !renderer || !scene || !camera || !headRoot || !rigHolder) {
      return false;
    }

    const preset =
      getThreeDStickerPreset(params.stickerId) ??
      getThreeDStickerPresetForEffect(params.effectId);

    if (!preset) {
      if (this.activeRigGroup) {
        rigHolder.remove(this.activeRigGroup);
        this.activeRigGroup = null;
        this.activeRigType = null;
      }
      renderer.clear();
      return false;
    }

    const w = Math.max(2, Math.round(params.width));
    const h = Math.max(2, Math.round(params.height));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }

    if (this.activeRigType !== preset.rigType) {
      if (this.activeRigGroup) {
        rigHolder.remove(this.activeRigGroup);
      }
      const nextRig = this.buildRig(preset.rigType);
      rigHolder.add(nextRig);
      this.activeRigGroup = nextRig;
      this.activeRigType = preset.rigType;
    }

    const anchors = params.anchors;
    const intensityScale = Math.max(
      0.55,
      Math.min(1.35, (params.stickerIntensity ?? 0.85) * 0.7 + 0.42)
    );

    // Map anchor coordinates to Three.js world space at z = 0 plane of the perspective camera
    const safeVideoAspect = params.videoAspect > 0.1 ? params.videoAspect : 9 / 16;
    const viewAspect = w / Math.max(1, h);
    let coverX = 1;
    let coverY = 1;
    if (viewAspect > safeVideoAspect) {
      coverY = safeVideoAspect / viewAspect;
    } else {
      coverX = viewAspect / safeVideoAspect;
    }

    const frustumH = 2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.z;
    const frustumW = frustumH * viewAspect;

    const faceCenter = anchors.detected
      ? anchors.faceCenter
      : { x: 0.5, y: 0.44 };
    const mx = params.mirror ? 1 - faceCenter.x : faceCenter.x;
    const sx = (mx - 0.5) / coverX;
    const sy = -(faceCenter.y - 0.5) / coverY;

    const worldX = sx * frustumW;
    const worldY = sy * frustumH;

    // Face width in world coordinates calibrates natural accessory scale
    const faceWorldW =
      Math.max(0.14, anchors.faceWidth) * (frustumW / Math.max(0.2, coverX));
    const rigScale = (faceWorldW / 0.76) * preset.baseScale * intensityScale;

    headRoot.position.set(worldX, worldY, 0);
    headRoot.scale.setScalar(rigScale);

    // Extract 3D head pitch/yaw/roll from MediaPipe facialTransformationMatrixes when available
    if (
      anchors.detected &&
      anchors.poseMatrix &&
      anchors.poseMatrix.length >= 16 &&
      this.scratchMat &&
      this.scratchPos &&
      this.scratchQuat &&
      this.scratchScale &&
      this.scratchEuler
    ) {
      this.scratchMat.fromArray(anchors.poseMatrix);
      this.scratchMat.decompose(this.scratchPos, this.scratchQuat, this.scratchScale);
      this.scratchEuler.setFromQuaternion(this.scratchQuat, 'YXZ');
      const pitch = Math.max(-0.65, Math.min(0.65, this.scratchEuler.x));
      const yaw =
        Math.max(-0.85, Math.min(0.85, this.scratchEuler.y)) *
        (params.mirror ? -1 : 1);
      const roll = anchors.rollAngle * (params.mirror ? 1 : -1);
      headRoot.rotation.set(pitch, yaw, roll, 'YXZ');
    } else {
      const roll = anchors.detected
        ? anchors.rollAngle * (params.mirror ? 1 : -1)
        : 0;
      headRoot.rotation.set(0, 0, roll, 'YXZ');
    }

    // Spring dynamics + Facial Expression reactions (blendshapes)
    const dt =
      this.prevNow > 0
        ? Math.min(0.05, Math.max(0.008, params.timeSec - this.prevNow))
        : 0.016;
    this.prevNow = params.timeSec;
    const dxHead = worldX - this.prevHeadX;
    const dyHead = worldY - this.prevHeadY;
    this.prevHeadX = worldX;
    this.prevHeadY = worldY;

    const bs = anchors.blendshapes;
    const smile = bs?.mouthSmile ?? 0;
    const browUp = Math.max(bs?.browInnerUp ?? 0, bs?.browOuterUp ?? 0);
    const jawOpen = bs?.jawOpen ?? 0;

    if (this.activeRigGroup) {
      const impulse = -dxHead * 14 + dyHead * 6;
      const k = 42;
      const damp = 6.2;
      this.earVelL += (impulse - k * this.earPosL - damp * this.earVelL) * dt;
      this.earPosL += this.earVelL * dt;
      this.earVelR += (impulse * 0.9 - k * this.earPosR - damp * this.earVelR) * dt;
      this.earPosR += this.earVelR * dt;

      const earL = this.activeRigGroup.getObjectByName('earLeft');
      const earR = this.activeRigGroup.getObjectByName('earRight');
      if (earL) {
        earL.rotation.x = Math.sin(params.timeSec * 3.1) * 0.06 + this.earPosL + browUp * 0.18;
      }
      if (earR) {
        earR.rotation.x = Math.cos(params.timeSec * 3.1) * 0.06 + this.earPosR + browUp * 0.18;
      }

      const orbitRing = this.activeRigGroup.getObjectByName('orbitRing');
      if (orbitRing) {
        orbitRing.rotation.z = params.timeSec * (0.9 + smile * 1.4);
      }
      const haloOrbit = this.activeRigGroup.getObjectByName('haloOrbit');
      if (haloOrbit) {
        haloOrbit.rotation.y = params.timeSec * (0.75 + smile * 1.2);
        haloOrbit.position.y = 0.66 + Math.sin(params.timeSec * 2.5) * 0.025 + jawOpen * 0.04;
      }
      const bowRoot = this.activeRigGroup.getObjectByName('bowRoot');
      if (bowRoot) {
        const s = 1 + smile * 0.14 + Math.sin(params.timeSec * 3.2) * 0.025;
        bowRoot.scale.setScalar(s);
      }
    }

    if (this.occluderMesh) {
      this.occluderMesh.visible = preset.depthOcclusion;
    }

    renderer.render(scene, camera);
    return true;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const g of this.reusableGeos) {
      g.dispose();
    }
    for (const m of this.reusableMats) {
      m.dispose();
    }
    this.reusableGeos = [];
    this.reusableMats = [];
    this.rigCache.clear();
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer = null;
    }
    this.scene = null;
    this.camera = null;
    this.headRoot = null;
    this.rigHolder = null;
    this.occluderMesh = null;
    this.activeRigGroup = null;
    this.activeRigType = null;
    this.three = null;
  }
}
