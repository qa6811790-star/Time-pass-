import { useEffect, useMemo, useRef, useState } from 'react';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTF, GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { CharacterOutfit, CharacterProfile, Expression } from '../types/game';
import { CharacterReaction, InteractionHit, InteractionZone } from '../data/reactions';
import {
  getContactShadowTexture,
  getGlobalMaxAnisotropy,
  getSkinMicroNormalMap,
  getWoolWeaveNormalMap,
} from './textures';
import {
  CharacterShaderUniforms,
  enhanceBodyMaterial,
  enhanceHairCardMaterial,
  enhanceHeadMaterial,
} from './characterShaders';

export interface CharacterModelProps {
  character: CharacterProfile;
  outfit: CharacterOutfit;
  position?: [number, number, number];
  rotationY?: number;
  isTalking?: boolean;
  isInteractive?: boolean;
  expression?: Expression;
  lookTarget?: THREE.Vector3 | null;
  activeReaction?: CharacterReaction | null;
  castShadow?: boolean;
  phaseOffset?: number;
  onZoneInteract?: (hit: InteractionHit) => void;
  onLoadStateChange?: (loading: boolean) => void;
}

type AnimKey = 'idle' | 'touchHair' | 'talk';

const ANIM_URLS: Record<AnimKey, string> = {
  idle: '/models/anims/f-idle-breathe-01.glb',
  touchHair: '/models/anims/f-idle-touch-hair-01.glb',
  talk: '/models/anims/f-gestic-talk-relaxed-01.glb',
};

let loaderPromise: Promise<GLTFLoader> | null = null;
const avatarCache = new Map<string, Promise<GLTF>>();
const animCache = new Map<AnimKey, Promise<THREE.AnimationClip | null>>();

function getLoader(): Promise<GLTFLoader> {
  if (!loaderPromise) {
    loaderPromise = MeshoptDecoder.ready.then(() => {
      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      return loader;
    });
  }
  return loaderPromise;
}

function loadAvatar(url: string): Promise<GLTF> {
  const existing = avatarCache.get(url);
  if (existing) return existing;
  const p = getLoader()
    .then((loader) => loader.loadAsync(url))
    .catch((err) => {
      avatarCache.delete(url);
      throw err;
    });
  avatarCache.set(url, p);
  return p;
}

function disposeDonorScene(root: THREE.Object3D) {
  const disposedMats = new Set<THREE.Material>();
  const disposedTex = new Set<THREE.Texture>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.geometry?.dispose();
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (!m || disposedMats.has(m)) continue;
        disposedMats.add(m);
        const std = m as THREE.MeshStandardMaterial;
        for (const t of [std.map, std.normalMap, std.roughnessMap, std.metalnessMap, std.aoMap]) {
          if (t && !disposedTex.has(t)) {
            disposedTex.add(t);
            t.dispose();
          }
        }
        m.dispose();
      }
    }
  });
}

function loadAnimClip(key: AnimKey): Promise<THREE.AnimationClip | null> {
  const existing = animCache.get(key);
  if (existing) return existing;
  const p = getLoader()
    .then((loader) => loader.loadAsync(ANIM_URLS[key]))
    .then((gltf) => {
      const raw = gltf.animations?.[0];
      if (!raw) {
        disposeDonorScene(gltf.scene);
        return null;
      }
      const clip = raw.clone();
      clip.name = key;
      clip.tracks = clip.tracks.filter((tr) => {
        const nodeName = tr.name.split('.')[0];
        return nodeName !== 'Bip01' && !nodeName.startsWith('Bip01.');
      });
      disposeDonorScene(gltf.scene);
      return clip;
    })
    .catch(() => {
      animCache.delete(key);
      return null;
    });
  animCache.set(key, p);
  return p;
}

export function preloadCharacterModel(url: string) {
  void loadAvatar(url);
  void loadAnimClip('idle');
  void loadAnimClip('talk');
  void loadAnimClip('touchHair');
}

interface ExpressionTarget {
  smile: number;
  cheekSquint: number;
  browInnerUp: number;
  browOuterUp: number;
  browDown: number;
  dimple: number;
  jawOpen: number;
  eyeSquint: number;
}

const EXPRESSION_PRESETS: Record<Expression, ExpressionTarget> = {
  neutral: {
    smile: 0.14,
    cheekSquint: 0.06,
    browInnerUp: 0.04,
    browOuterUp: 0.0,
    browDown: 0.0,
    dimple: 0.06,
    jawOpen: 0.0,
    eyeSquint: 0.05,
  },
  warm: {
    smile: 0.44,
    cheekSquint: 0.24,
    browInnerUp: 0.1,
    browOuterUp: 0.06,
    browDown: 0.0,
    dimple: 0.24,
    jawOpen: 0.0,
    eyeSquint: 0.12,
  },
  shy: {
    smile: 0.34,
    cheekSquint: 0.22,
    browInnerUp: 0.28,
    browOuterUp: 0.0,
    browDown: 0.0,
    dimple: 0.38,
    jawOpen: 0.0,
    eyeSquint: 0.16,
  },
  joyful: {
    smile: 0.78,
    cheekSquint: 0.52,
    browInnerUp: 0.12,
    browOuterUp: 0.24,
    browDown: 0.0,
    dimple: 0.42,
    jawOpen: 0.14,
    eyeSquint: 0.24,
  },
  thoughtful: {
    smile: 0.1,
    cheekSquint: 0.04,
    browInnerUp: 0.22,
    browOuterUp: 0.0,
    browDown: 0.16,
    dimple: 0.06,
    jawOpen: 0.0,
    eyeSquint: 0.12,
  },
};

// Pre-allocated scratch math objects (zero allocations inside useFrame)
const _worldAxisX = new THREE.Vector3();
const _worldAxisY = new THREE.Vector3();
const _worldAxisZ = new THREE.Vector3();
const _localAxis = new THREE.Vector3();
const _worldQuat = new THREE.Quaternion();
const _invWorldQuat = new THREE.Quaternion();
const _rootWorldQuat = new THREE.Quaternion();
const _deltaQuat = new THREE.Quaternion();
const _headWorldPos = new THREE.Vector3();
const _noseWorldPos = new THREE.Vector3();
const _eyeWorldPos = new THREE.Vector3();
const _bonePos = new THREE.Vector3();
const _toTarget = new THREE.Vector3();
const _localHit = new THREE.Vector3();

function applyWorldAxisDelta(
  bone: THREE.Object3D | undefined,
  worldAxis: THREE.Vector3,
  angle: number,
) {
  if (!bone || Math.abs(angle) < 1e-4) return;
  bone.getWorldQuaternion(_worldQuat);
  _invWorldQuat.copy(_worldQuat).invert();
  _localAxis.copy(worldAxis).applyQuaternion(_invWorldQuat).normalize();
  _deltaQuat.setFromAxisAngle(_localAxis, angle);
  bone.quaternion.multiply(_deltaQuat);
}

interface RigInstance {
  scene: THREE.Object3D;
  groundOffsetY: number;
  bones: {
    pelvis?: THREE.Object3D;
    spine?: THREE.Object3D;
    spine1?: THREE.Object3D;
    neck?: THREE.Object3D;
    head?: THREE.Object3D;
    nose?: THREE.Object3D;
    lEye?: THREE.Object3D;
    rEye?: THREE.Object3D;
    lClavicle?: THREE.Object3D;
    rClavicle?: THREE.Object3D;
    lUpperArm?: THREE.Object3D;
    rUpperArm?: THREE.Object3D;
    lForearm?: THREE.Object3D;
    rForearm?: THREE.Object3D;
    lHand?: THREE.Object3D;
    rHand?: THREE.Object3D;
  };
  morphMeshes: Array<
    THREE.Mesh & {
      morphTargetDictionary: Record<string, number>;
      morphTargetInfluences: number[];
    }
  >;
  clonedMaterials: THREE.Material[];
  extraGeometries: THREE.BufferGeometry[];
  shaderUniforms: CharacterShaderUniforms;
}

function createUprightAnchor(bone: THREE.Object3D): THREE.Group {
  const anchor = new THREE.Group();
  const wq = new THREE.Quaternion();
  bone.getWorldQuaternion(wq);
  anchor.quaternion.copy(wq).invert();
  // Bip01 root scale is 0.01; counter-scaling lets offsets stay in world meters
  anchor.scale.setScalar(100);
  bone.add(anchor);
  return anchor;
}

function attachReferenceAccessories(
  bones: RigInstance['bones'],
  mats: THREE.Material[],
  geos: THREE.BufferGeometry[],
) {
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const silverMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#dfe4ec',
      metalness: 0.94,
      roughness: 0.16,
    }),
  );
  const diamondMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#f7f9fc',
      metalness: 0.85,
      roughness: 0.1,
      emissive: '#dce7f5',
      emissiveIntensity: 0.22,
    }),
  );
  const braidDarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#1f2633',
      roughness: 0.72,
      metalness: 0.08,
    }),
  );
  const braidBlueMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#48688f',
      roughness: 0.68,
      metalness: 0.05,
    }),
  );
  const petalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#aa85bd',
      roughness: 0.45,
      metalness: 0.12,
    }),
  );
  const petalCenterMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#e7dcf0',
      roughness: 0.35,
      metalness: 0.15,
    }),
  );
  const ribbonYellowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#d4b36e',
      roughness: 0.65,
      metalness: 0.05,
    }),
  );
  const bronzeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#8f6344',
      roughness: 0.36,
      metalness: 0.62,
    }),
  );
  const rustCordMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#b85b42',
      roughness: 0.72,
      metalness: 0.04,
    }),
  );

  if (bones.head) {
    const headAnchor = createUprightAnchor(bones.head);

    // 1. Asymmetrical woven side braid (her left / viewer's right) with purple flower bead & ribbons
    const braidPts = [
      new THREE.Vector3(0.068, 0.175, 0.085),
      new THREE.Vector3(0.086, 0.128, 0.102),
      new THREE.Vector3(0.092, 0.065, 0.098),
      new THREE.Vector3(0.09, 0.01, 0.092),
      new THREE.Vector3(0.088, -0.025, 0.088),
    ];
    const braidCurve = new THREE.CatmullRomCurve3(braidPts);
    const strandA = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(braidCurve, 22, 0.0042, 6, false)),
      braidDarkMat,
    );
    headAnchor.add(strandA);

    // Woven slate-blue thread accent twisting down the braid
    const twistPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 14; i++) {
      const u = i / 14;
      const pt = braidCurve.getPoint(u);
      twistPts.push(
        new THREE.Vector3(
          pt.x + Math.sin(u * Math.PI * 6) * 0.0045,
          pt.y,
          pt.z + Math.cos(u * Math.PI * 6) * 0.0045,
        ),
      );
    }
    headAnchor.add(
      new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(twistPts), 24, 0.0024, 5, false)),
        braidBlueMat,
      ),
    );

    // Tiny lavender-purple flower bead near tip
    const flowerGroup = new THREE.Group();
    flowerGroup.position.set(0.088, -0.028, 0.089);
    const petalGeo = trackGeo(new THREE.SphereGeometry(0.0046, 8, 8));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const p = new THREE.Mesh(petalGeo, petalMat);
      p.position.set(Math.cos(a) * 0.0052, Math.sin(a) * 0.0052, 0.002);
      flowerGroup.add(p);
    }
    const centerBead = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.0036, 8, 8)), petalCenterMat);
    centerBead.position.set(0, 0, 0.004);
    flowerGroup.add(centerBead);
    headAnchor.add(flowerGroup);

    // Trailing blue & golden-yellow ribbon ties
    const blueTailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.087, -0.032, 0.088),
      new THREE.Vector3(0.079, -0.062, 0.092),
      new THREE.Vector3(0.072, -0.094, 0.095),
    ]);
    headAnchor.add(
      new THREE.Mesh(trackGeo(new THREE.TubeGeometry(blueTailCurve, 10, 0.0018, 4, false)), braidBlueMat),
    );
    const yellowTailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.09, -0.032, 0.088),
      new THREE.Vector3(0.096, -0.064, 0.09),
      new THREE.Vector3(0.098, -0.092, 0.086),
    ]);
    headAnchor.add(
      new THREE.Mesh(trackGeo(new THREE.TubeGeometry(yellowTailCurve, 10, 0.0018, 4, false)), ribbonYellowMat),
    );

    // 2. Right-ear braided tassel earring (her right / viewer's left)
    const earStud = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.0038, 8, 8)), silverMat);
    earStud.position.set(-0.078, 0.06, 0.066);
    headAnchor.add(earStud);

    const earCordCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.079, 0.056, 0.066),
      new THREE.Vector3(-0.082, 0.02, 0.069),
      new THREE.Vector3(-0.083, -0.018, 0.07),
    ]);
    headAnchor.add(
      new THREE.Mesh(trackGeo(new THREE.TubeGeometry(earCordCurve, 12, 0.0028, 5, false)), braidBlueMat),
    );

    const bronzeBead = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.0062, 10, 10)), bronzeMat);
    bronzeBead.position.set(-0.083, -0.022, 0.07);
    headAnchor.add(bronzeBead);

    const rustTailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.081, -0.028, 0.07),
      new THREE.Vector3(-0.076, -0.054, 0.072),
      new THREE.Vector3(-0.073, -0.076, 0.074),
    ]);
    headAnchor.add(
      new THREE.Mesh(trackGeo(new THREE.TubeGeometry(rustTailCurve, 8, 0.0017, 4, false)), rustCordMat),
    );
    const blueEarTailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.085, -0.028, 0.07),
      new THREE.Vector3(-0.089, -0.056, 0.068),
      new THREE.Vector3(-0.091, -0.074, 0.065),
    ]);
    headAnchor.add(
      new THREE.Mesh(trackGeo(new THREE.TubeGeometry(blueEarTailCurve, 8, 0.0016, 4, false)), braidBlueMat),
    );
  }

  if (bones.neck) {
    const neckAnchor = createUprightAnchor(bones.neck);

    // 3. Delicate silver chain necklace with small diamond-floral pendant
    const chainPts = [
      new THREE.Vector3(0.056, 0.002, 0.07),
      new THREE.Vector3(0.044, -0.046, 0.114),
      new THREE.Vector3(0.0, -0.074, 0.132),
      new THREE.Vector3(-0.044, -0.046, 0.114),
      new THREE.Vector3(-0.056, 0.002, 0.07),
    ];
    const chainCurve = new THREE.CatmullRomCurve3(chainPts);
    neckAnchor.add(
      new THREE.Mesh(trackGeo(new THREE.TubeGeometry(chainCurve, 26, 0.0013, 5, false)), silverMat),
    );

    const pendant = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.0068, 0)), diamondMat);
    pendant.position.set(0.0, -0.082, 0.134);
    pendant.rotation.set(0.2, Math.PI / 4, 0);
    neckAnchor.add(pendant);

    const bail = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.003, 0.0008, 6, 12)), silverMat);
    bail.position.set(0.0, -0.075, 0.133);
    neckAnchor.add(bail);
  }
}

function buildRigInstance(gltf: GLTF, castShadow: boolean): RigInstance {
  const cloned = SkeletonUtils.clone(gltf.scene);
  const clonedMaterials: THREE.Material[] = [];
  const morphMeshes: RigInstance['morphMeshes'] = [];
  const shaderUniforms: CharacterShaderUniforms = { time: { value: 0 } };
  const isElenaPinstripe = outfitModelUrlIsPinstripe(gltf);
  const skinMicroNormal = isElenaPinstripe ? getSkinMicroNormalMap() : null;
  const woolWeaveNormal = isElenaPinstripe ? getWoolWeaveNormalMap() : null;

  cloned.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;

    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
      mesh.frustumCulled = false;
    }

    const rawMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const tuned = rawMats.map((raw) => {
      if (!raw) return raw;
      const src = raw as THREE.MeshStandardMaterial;
      const name = (src.name || '').toLowerCase();

      const maxAniso = getGlobalMaxAnisotropy();
      if (src.map) {
        src.map.colorSpace = THREE.SRGBColorSpace;
        src.map.anisotropy = maxAniso;
        src.map.generateMipmaps = true;
        src.map.minFilter = THREE.LinearMipmapLinearFilter;
        src.map.magFilter = THREE.LinearFilter;
        src.map.needsUpdate = true;
      }
      if (src.normalMap) {
        src.normalMap.colorSpace = THREE.NoColorSpace;
        src.normalMap.anisotropy = maxAniso;
        src.normalMap.generateMipmaps = true;
        src.normalMap.minFilter = THREE.LinearMipmapLinearFilter;
        src.normalMap.magFilter = THREE.LinearFilter;
        src.normalMap.needsUpdate = true;
      }

      const phys = new THREE.MeshPhysicalMaterial({
        name: src.name,
        color: src.color?.clone() ?? new THREE.Color('#ffffff'),
        map: src.map ?? null,
        normalMap: src.normalMap ?? null,
        normalScale: src.normalScale?.clone() ?? new THREE.Vector2(1, 1),
        side: THREE.DoubleSide,
      });
      clonedMaterials.push(phys);

      if (name.includes('opacity') || src.alphaTest > 0) {
        // Fine wispy hair strands & eyelashes with Kajiya-Kay dual-lobe specular + subtle sway
        phys.alphaTest = 0.22;
        phys.transparent = false;
        phys.depthWrite = true;
        phys.roughness = 0.44;
        phys.metalness = 0.0;
        phys.sheen = 0.14;
        phys.sheenColor = new THREE.Color('#9fb0cc');
        phys.sheenRoughness = 0.42;
        phys.envMapIntensity = 0.46;
        if (isElenaPinstripe) {
          enhanceHairCardMaterial(phys, shaderUniforms, 0.0055);
        }
      } else if (name.includes('head')) {
        // Pre-integrated skin SSS, micro-pore detail, wet eye catchlights & satin lips
        phys.roughness = 0.48;
        phys.metalness = 0.0;
        phys.sheen = 0.06;
        phys.sheenColor = new THREE.Color('#f5b89e');
        phys.sheenRoughness = 0.65;
        phys.clearcoat = 0.02;
        phys.clearcoatRoughness = 0.52;
        phys.normalScale.set(1.05, 1.05);
        phys.envMapIntensity = 0.58;
        if (isElenaPinstripe && skinMicroNormal) {
          enhanceHeadMaterial(phys, skinMicroNormal);
        }
      } else {
        // Tailored pinstripe wool twill micro-weave, grazing rim sheen & matching hand/neck SSS
        phys.roughness = 0.78;
        phys.metalness = 0.0;
        phys.sheen = 0.08;
        phys.sheenColor = new THREE.Color('#8d8c94');
        phys.sheenRoughness = 0.85;
        phys.normalScale.set(1.08, 1.08);
        phys.envMapIntensity = 0.48;
        if (isElenaPinstripe && skinMicroNormal && woolWeaveNormal) {
          enhanceBodyMaterial(phys, skinMicroNormal, woolWeaveNormal);
        }
      }
      phys.needsUpdate = true;
      return phys;
    });

    mesh.material = Array.isArray(mesh.material) ? tuned : tuned[0];

    if (mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
      morphMeshes.push(
        mesh as THREE.Mesh & {
          morphTargetDictionary: Record<string, number>;
          morphTargetInfluences: number[];
        },
      );
    }
  });

  cloned.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(cloned);
  const rawMinY = Number.isFinite(box.min.y) ? box.min.y : 0;
  const groundOffsetY = THREE.MathUtils.clamp(-rawMinY, -0.14, 0.14);

  const byName = (name: string) => cloned.getObjectByName(name) ?? undefined;
  const bones: RigInstance['bones'] = {
    pelvis: byName('Bip01 Pelvis'),
    spine: byName('Bip01 Spine'),
    spine1: byName('Bip01 Spine1'),
    neck: byName('Bip01 Neck'),
    head: byName('Bip01 Head'),
    nose: byName('Bip01 MNose'),
    lEye: byName('Bip01 LEye'),
    rEye: byName('Bip01 REye'),
    lClavicle: byName('Bip01 L Clavicle'),
    rClavicle: byName('Bip01 R Clavicle'),
    lUpperArm: byName('Bip01 L UpperArm'),
    rUpperArm: byName('Bip01 R UpperArm'),
    lForearm: byName('Bip01 L Forearm'),
    rForearm: byName('Bip01 R Forearm'),
    lHand: byName('Bip01 L Hand'),
    rHand: byName('Bip01 R Hand'),
  };

  const extraGeometries: THREE.BufferGeometry[] = [];
  if (isElenaPinstripe) {
    attachReferenceAccessories(bones, clonedMaterials, extraGeometries);
  }

  return {
    scene: cloned,
    groundOffsetY,
    bones,
    morphMeshes,
    clonedMaterials,
    extraGeometries,
    shaderUniforms,
  };
}

function outfitModelUrlIsPinstripe(gltf: GLTF): boolean {
  let matched = false;
  gltf.scene.traverse((obj) => {
    const m = (obj as THREE.Mesh).material;
    if (!m) return;
    const list = Array.isArray(m) ? m : [m];
    if (list.some((x) => (x?.name || '').toLowerCase().includes('f020'))) {
      matched = true;
    }
  });
  return matched;
}

function classifyHitZone(
  rig: RigInstance,
  root: THREE.Object3D,
  worldPoint: THREE.Vector3,
): InteractionHit {
  const { head, nose, lHand, rHand, lForearm, rForearm, lUpperArm, rUpperArm, lClavicle, rClavicle } =
    rig.bones;

  // Determine left vs right relative to the character's facing frame
  _localHit.copy(worldPoint);
  root.worldToLocal(_localHit);
  const side: 'left' | 'right' = _localHit.x >= 0 ? 'left' : 'right';

  const distTo = (bone?: THREE.Object3D): number => {
    if (!bone) return Infinity;
    bone.getWorldPosition(_bonePos);
    return _bonePos.distanceTo(worldPoint);
  };

  // 1. Hand / forearm check (friendly wave reaction)
  const handDist = Math.min(distTo(lHand), distTo(rHand));
  const forearmDist = Math.min(distTo(lForearm), distTo(rForearm));
  if (handDist < 0.21 || forearmDist < 0.16) {
    return {
      zone: 'hand',
      side: Math.min(distTo(lHand), distTo(lForearm)) <= Math.min(distTo(rHand), distTo(rForearm)) ? 'left' : 'right',
      point: [worldPoint.x, worldPoint.y, worldPoint.z],
    };
  }

  // 2. Face vs Head crown check using live Head & Nose bone world positions
  let zone: InteractionZone = 'body';
  if (head) {
    head.getWorldPosition(_headWorldPos);
    const dHead = _headWorldPos.distanceTo(worldPoint);
    if (dHead < 0.27 || worldPoint.y > _headWorldPos.y - 0.02) {
      if (worldPoint.y > _headWorldPos.y + 0.145) {
        zone = 'head';
      } else if (nose) {
        nose.getWorldPosition(_noseWorldPos);
        const dNose = _noseWorldPos.distanceTo(worldPoint);
        zone = dNose < 0.175 && worldPoint.y > _headWorldPos.y - 0.03 ? 'face' : 'head';
      } else {
        zone = worldPoint.y > _headWorldPos.y + 0.1 ? 'head' : 'face';
      }
      return { zone, side, point: [worldPoint.x, worldPoint.y, worldPoint.z] };
    }
  }

  // 3. Shoulder / clavicle check (character turns naturally toward tapped side)
  const lShDist = Math.min(distTo(lUpperArm), distTo(lClavicle));
  const rShDist = Math.min(distTo(rUpperArm), distTo(rClavicle));
  if (Math.min(lShDist, rShDist) < 0.22) {
    return {
      zone: 'shoulder',
      side: lShDist <= rShDist ? 'left' : 'right',
      point: [worldPoint.x, worldPoint.y, worldPoint.z],
    };
  }

  // 4. Fallback body tap
  return {
    zone: 'body',
    side,
    point: [worldPoint.x, worldPoint.y, worldPoint.z],
  };
}

export function CharacterModel({
  character,
  outfit,
  position = [0, 0, 0],
  rotationY = 0,
  isTalking = false,
  isInteractive = false,
  expression = 'warm',
  lookTarget = null,
  activeReaction = null,
  castShadow = true,
  phaseOffset = 0,
  onZoneInteract,
  onLoadStateChange,
}: CharacterModelProps) {
  const rootRef = useRef<THREE.Group>(null);
  const modelWrapRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const contactShadow = useMemo(() => getContactShadowTexture(), []);

  const [rig, setRig] = useState<RigInstance | null>(null);
  const [clips, setClips] = useState<Partial<Record<AnimKey, THREE.AnimationClip>>>({});
  const [loadFailed, setLoadFailed] = useState(false);

  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionsRef = useRef<Partial<Record<AnimKey, THREE.AnimationAction>>>({});
  const activeAnimRef = useRef<AnimKey | null>(null);
  const pointerDownRef = useRef<{ x: number; y: number; time: number } | null>(null);

  const animStateRef = useRef({
    blinkTimer: 2.1,
    blinkValue: 0,
    doubleBlink: false,
    expr: { ...EXPRESSION_PRESETS[expression] },
    currentYaw: rotationY,
    targetTurn: 0,
    turnHold: 0,
    waveWeight: 0,
    wavePhase: 0,
    headTilt: 0,
    headLift: 0,
    eyeYaw: 0,
    eyePitch: 0,
    lastReactionId: null as string | null,
    headYawSmooth: 0,
    headPitchSmooth: 0,
  });

  const onLoadStateChangeRef = useRef(onLoadStateChange);
  onLoadStateChangeRef.current = onLoadStateChange;
  const castShadowRef = useRef(castShadow);
  castShadowRef.current = castShadow;

  // Load real GLB avatar model once per outfit URL (never re-clone on parent re-renders)
  useEffect(() => {
    let cancelled = false;
    setLoadFailed(false);
    onLoadStateChangeRef.current?.(true);

    loadAvatar(outfit.modelUrl)
      .then((gltf) => {
        if (cancelled) return;
        setRig(buildRigInstance(gltf, castShadowRef.current));
        onLoadStateChangeRef.current?.(false);
      })
      .catch(() => {
        if (cancelled) return;
        setLoadFailed(true);
        onLoadStateChangeRef.current?.(false);
      });

    return () => {
      cancelled = true;
    };
  }, [outfit.modelUrl]);

  // Dispose cloned per-instance materials & accessory geometries when unmounting
  useEffect(() => {
    return () => {
      if (rig) {
        for (const m of rig.clonedMaterials) m.dispose();
        for (const g of rig.extraGeometries) g.dispose();
      }
    };
  }, [rig]);

  // Update shadow flag dynamically
  useEffect(() => {
    if (!rig) return;
    rig.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) mesh.castShadow = castShadow;
    });
  }, [rig, castShadow]);

  // Load shared MIT-licensed Rocketbox mocap clips
  useEffect(() => {
    let cancelled = false;
    Promise.all([loadAnimClip('idle'), loadAnimClip('talk'), loadAnimClip('touchHair')]).then(
      ([idle, talk, touchHair]) => {
        if (cancelled) return;
        const next: Partial<Record<AnimKey, THREE.AnimationClip>> = {};
        if (idle) next.idle = idle;
        if (talk) next.talk = talk;
        if (touchHair) next.touchHair = touchHair;
        setClips(next);
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  // Bind AnimationMixer
  useEffect(() => {
    if (!rig) return;
    const mixer = new THREE.AnimationMixer(rig.scene);
    mixerRef.current = mixer;
    actionsRef.current = {};
    activeAnimRef.current = null;

    for (const key of ['idle', 'talk', 'touchHair'] as AnimKey[]) {
      const clip = clips[key];
      if (!clip) continue;
      const action = mixer.clipAction(clip);
      action.setLoop(THREE.LoopRepeat, Infinity);
      action.clampWhenFinished = false;
      actionsRef.current[key] = action;
    }

    const startAction = actionsRef.current.idle;
    if (startAction) {
      startAction.reset().play();
      activeAnimRef.current = 'idle';
    }

    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(rig.scene);
      mixerRef.current = null;
      actionsRef.current = {};
      activeAnimRef.current = null;
    };
  }, [rig, clips]);

  // React smoothly when a new reaction triggers
  useEffect(() => {
    if (!activeReaction) return;
    if (animStateRef.current.lastReactionId === activeReaction.id) return;
    animStateRef.current.lastReactionId = activeReaction.id;

    if (activeReaction.turnAngle !== undefined) {
      animStateRef.current.targetTurn = activeReaction.turnAngle;
      animStateRef.current.turnHold = 2.6;
    }
    if (activeReaction.handWave) {
      animStateRef.current.wavePhase = 0;
    }
  }, [activeReaction]);

  const crossfadeTo = (target: AnimKey, duration = 0.45) => {
    const next = actionsRef.current[target];
    if (!next || activeAnimRef.current === target) return;
    const prevKey = activeAnimRef.current;
    const prev = prevKey ? actionsRef.current[prevKey] : undefined;
    next.reset().setEffectiveWeight(1).fadeIn(duration).play();
    if (prev && prev !== next) {
      prev.fadeOut(duration);
    }
    activeAnimRef.current = target;
  };

  // Pointer interaction (cleanly distinguishes click/tap vs camera orbit drag)
  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (!isInteractive || !rig) return;
    pointerDownRef.current = { x: e.clientX, y: e.clientY, time: performance.now() };
  };

  const handlePointerUp = (e: ThreeEvent<PointerEvent>) => {
    if (!isInteractive || !rig || !rootRef.current || !pointerDownRef.current) return;
    const down = pointerDownRef.current;
    pointerDownRef.current = null;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    const elapsed = performance.now() - down.time;
    if (moved > 10 || elapsed > 420) return;

    e.stopPropagation();
    const hit = classifyHitZone(rig, rootRef.current, e.point);
    onZoneInteract?.(hit);
  };

  const handlePointerOver = () => {
    if (isInteractive && typeof document !== 'undefined') {
      document.body.style.cursor = 'pointer';
    }
  };

  const handlePointerOut = () => {
    if (typeof document !== 'undefined') {
      document.body.style.cursor = '';
    }
  };

  useEffect(() => {
    return () => {
      if (typeof document !== 'undefined') {
        document.body.style.cursor = '';
      }
    };
  }, []);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime + phaseOffset;
    const st = animStateRef.current;

    if (!rig) {
      if (ringRef.current) ringRef.current.rotation.z = t * 1.4;
      return;
    }

    // Drive gentle organic hair strand sway shader uniform
    rig.shaderUniforms.time.value = t;

    // 1. Choose mocap animation clip based on current reaction or talking state
    let desiredClip: AnimKey = 'idle';
    if (activeReaction?.clip === 'touchHair' && actionsRef.current.touchHair) {
      desiredClip = 'touchHair';
    } else if ((activeReaction?.clip === 'talk' || isTalking) && actionsRef.current.talk) {
      desiredClip = 'talk';
    } else if (actionsRef.current.idle) {
      desiredClip = 'idle';
    }
    crossfadeTo(desiredClip, 0.42);

    // 2. Step AnimationMixer
    if (mixerRef.current) {
      mixerRef.current.update(dt);
    }

    // 3. Natural shoulder turn easing (turns toward tapped shoulder, then returns softly)
    if (st.turnHold > 0) {
      st.turnHold -= dt;
      if (st.turnHold <= 0) {
        st.targetTurn = 0;
      }
    }
    st.currentYaw = THREE.MathUtils.damp(st.currentYaw, rotationY + st.targetTurn, 4.5, dt);
    if (rootRef.current) {
      rootRef.current.rotation.y = st.currentYaw;
      rootRef.current.getWorldQuaternion(_rootWorldQuat);
      _worldAxisX.set(1, 0, 0).applyQuaternion(_rootWorldQuat);
      _worldAxisY.set(0, 1, 0).applyQuaternion(_rootWorldQuat);
      _worldAxisZ.set(0, 0, 1).applyQuaternion(_rootWorldQuat);
    } else {
      _worldAxisX.set(1, 0, 0);
      _worldAxisY.set(0, 1, 0);
      _worldAxisZ.set(0, 0, 1);
    }

    // 4. Friendly hand gesture / gentle wave overlay when hand is tapped
    const wantWave = Boolean(activeReaction?.handWave);
    st.waveWeight = THREE.MathUtils.damp(st.waveWeight, wantWave ? 1 : 0, 6, dt);
    if (st.waveWeight > 0.01) {
      st.wavePhase += dt * 5.6;
      const w = st.waveWeight;
      const waveSwing = Math.sin(st.wavePhase) * 0.22 * w;
      applyWorldAxisDelta(rig.bones.rUpperArm, _worldAxisX, -0.78 * w);
      applyWorldAxisDelta(rig.bones.rUpperArm, _worldAxisZ, 0.28 * w);
      applyWorldAxisDelta(rig.bones.rForearm, _worldAxisX, -0.68 * w);
      applyWorldAxisDelta(rig.bones.rForearm, _worldAxisZ, waveSwing);
      applyWorldAxisDelta(rig.bones.rHand, _worldAxisZ, waveSwing * 0.9);
    }

    // 5. Smooth head & real eye tracking toward player/cursor
    const targetHeadTilt = activeReaction?.headTilt ?? 0;
    const targetHeadLift = activeReaction?.headLift ?? 0;
    st.headTilt = THREE.MathUtils.damp(st.headTilt, targetHeadTilt, 5, dt);
    st.headLift = THREE.MathUtils.damp(st.headLift, targetHeadLift, 5, dt);

    let desiredHeadYaw = 0;
    let desiredHeadPitch = 0;
    let desiredEyeYaw = 0;
    let desiredEyePitch = 0;

    if (lookTarget && rig.bones.head) {
      rig.bones.head.getWorldPosition(_headWorldPos);
      _toTarget.subVectors(lookTarget, _headWorldPos);
      if (_toTarget.lengthSq() > 0.04) {
        _toTarget.applyQuaternion(_invWorldQuat.copy(_rootWorldQuat).invert());
        const yaw = Math.atan2(_toTarget.x, _toTarget.z);
        const pitch = -Math.atan2(_toTarget.y, Math.hypot(_toTarget.x, _toTarget.z));
        desiredHeadYaw = THREE.MathUtils.clamp(yaw, -0.42, 0.42);
        desiredHeadPitch = THREE.MathUtils.clamp(pitch, -0.22, 0.22);
        desiredEyeYaw = THREE.MathUtils.clamp(yaw - desiredHeadYaw * 0.55, -0.26, 0.26);
        desiredEyePitch = THREE.MathUtils.clamp(pitch - desiredHeadPitch * 0.55, -0.18, 0.18);
      }
    }

    st.headYawSmooth = THREE.MathUtils.damp(st.headYawSmooth, desiredHeadYaw, 5.2, dt);
    st.headPitchSmooth = THREE.MathUtils.damp(st.headPitchSmooth, desiredHeadPitch, 5.2, dt);
    st.eyeYaw = THREE.MathUtils.damp(st.eyeYaw, desiredEyeYaw, 10, dt);
    st.eyePitch = THREE.MathUtils.damp(st.eyePitch, desiredEyePitch, 10, dt);

    applyWorldAxisDelta(rig.bones.head, _worldAxisY, st.headYawSmooth * 0.65);
    applyWorldAxisDelta(rig.bones.head, _worldAxisX, st.headPitchSmooth * 0.55 - st.headLift);
    applyWorldAxisDelta(rig.bones.head, _worldAxisZ, st.headTilt);

    // Subtle real eye bone tracking
    if (rig.bones.lEye) {
      rig.bones.lEye.getWorldPosition(_eyeWorldPos);
      applyWorldAxisDelta(rig.bones.lEye, _worldAxisY, st.eyeYaw * 0.75);
      applyWorldAxisDelta(rig.bones.lEye, _worldAxisX, st.eyePitch * 0.75);
    }
    if (rig.bones.rEye) {
      applyWorldAxisDelta(rig.bones.rEye, _worldAxisY, st.eyeYaw * 0.75);
      applyWorldAxisDelta(rig.bones.rEye, _worldAxisX, st.eyePitch * 0.75);
    }

    // 6. Natural randomized single/double eyelid blinking
    st.blinkTimer -= dt;
    if (st.blinkTimer <= 0) {
      st.doubleBlink = !st.doubleBlink && Math.random() < 0.22;
      st.blinkTimer = st.doubleBlink ? 0.34 : 2.7 + Math.random() * 2.9;
    }
    const blinking =
      st.blinkTimer < 0.14 ? Math.sin((st.blinkTimer / 0.14) * Math.PI) : 0;
    st.blinkValue = THREE.MathUtils.damp(st.blinkValue, Math.max(0, Math.min(1, blinking)), 28, dt);

    // 7. Real 175-blendshape facial expression, eye-gaze morphs & voice lip-sync
    const preset = EXPRESSION_PRESETS[expression] ?? EXPRESSION_PRESETS.warm;
    const damp = 5.5;
    st.expr.smile = THREE.MathUtils.damp(st.expr.smile, preset.smile, damp, dt);
    st.expr.cheekSquint = THREE.MathUtils.damp(st.expr.cheekSquint, preset.cheekSquint, damp, dt);
    st.expr.browInnerUp = THREE.MathUtils.damp(st.expr.browInnerUp, preset.browInnerUp, damp, dt);
    st.expr.browOuterUp = THREE.MathUtils.damp(st.expr.browOuterUp, preset.browOuterUp, damp, dt);
    st.expr.browDown = THREE.MathUtils.damp(st.expr.browDown, preset.browDown, damp, dt);
    st.expr.dimple = THREE.MathUtils.damp(st.expr.dimple, preset.dimple, damp, dt);
    st.expr.jawOpen = THREE.MathUtils.damp(st.expr.jawOpen, preset.jawOpen, damp, dt);
    st.expr.eyeSquint = THREE.MathUtils.damp(st.expr.eyeSquint, preset.eyeSquint, damp, dt);

    const talkPulse = isTalking
      ? Math.max(0, Math.sin(t * 10.2) * 0.45 + Math.sin(t * 16.4) * 0.35 + 0.18)
      : 0;
    const talkWide = isTalking ? Math.max(0, Math.cos(t * 7.6)) * 0.24 : 0;

    const eyeLookRight = Math.max(0, -st.eyeYaw * 1.9);
    const eyeLookLeft = Math.max(0, st.eyeYaw * 1.9);
    const eyeLookUp = Math.max(0, -st.eyePitch * 2.1);
    const eyeLookDown = Math.max(0, st.eyePitch * 2.1);

    for (const m of rig.morphMeshes) {
      const dict = m.morphTargetDictionary;
      const infl = m.morphTargetInfluences;
      const setMorph = (name: string, val: number) => {
        const idx = dict[name];
        if (idx !== undefined) infl[idx] = val;
      };
      setMorph('AK_09_EyeBlinkLeft', st.blinkValue);
      setMorph('AK_10_EyeBlinkRight', st.blinkValue);
      setMorph('AK_11_EyeLookDownLeft', eyeLookDown);
      setMorph('AK_12_EyeLookDownRight', eyeLookDown);
      setMorph('AK_13_EyeLookInLeft', eyeLookRight);
      setMorph('AK_14_EyeLookInRight', eyeLookLeft);
      setMorph('AK_15_EyeLookOutLeft', eyeLookLeft);
      setMorph('AK_16_EyeLookOutRight', eyeLookRight);
      setMorph('AK_17_EyeLookUpLeft', eyeLookUp);
      setMorph('AK_18_EyeLookUpRight', eyeLookUp);
      setMorph('AK_44_MouthSmileLeft', st.expr.smile);
      setMorph('AK_45_MouthSmileRight', st.expr.smile);
      setMorph('AK_07_CheekSquintLeft', st.expr.cheekSquint);
      setMorph('AK_08_CheekSquintRight', st.expr.cheekSquint);
      setMorph('AK_03_BrowInnerUp', st.expr.browInnerUp);
      setMorph('AK_04_BrowOuterUpLeft', st.expr.browOuterUp);
      setMorph('AK_05_BrowOuterUpRight', st.expr.browOuterUp);
      setMorph('AK_01_BrowDownLeft', st.expr.browDown);
      setMorph('AK_02_BrowDownRight', st.expr.browDown);
      setMorph('AK_28_MouthDimpleLeft', st.expr.dimple);
      setMorph('AK_29_MouthDimpleRight', st.expr.dimple);
      setMorph('AK_19_EyeSquintLeft', st.expr.eyeSquint);
      setMorph('AK_20_EyeSquintRight', st.expr.eyeSquint);
      setMorph('AK_25_JawOpen', st.expr.jawOpen + talkPulse * 0.24);
      setMorph('AA_VI_10_aa', talkPulse * 0.3);
      setMorph('AA_VI_12_I', talkWide);
    }
  });

  const heightScale = character.appearance.heightScale;

  return (
    <group ref={rootRef} position={position} rotation={[0, rotationY, 0]}>
      {/* Dual-layer grounded contact ambient occlusion shadow beneath shoes */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, 0]}>
        <planeGeometry args={[1.25, 1.25]} />
        <meshBasicMaterial
          map={contactShadow}
          transparent
          opacity={rig ? 0.38 : 0.2}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
        <planeGeometry args={[0.62, 0.54]} />
        <meshBasicMaterial
          map={contactShadow}
          transparent
          opacity={rig ? 0.72 : 0.32}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-2}
          polygonOffsetUnits={-2}
        />
      </mesh>

      {/* Subtle loading ring while GLB streams */}
      {!rig && !loadFailed && (
        <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <ringGeometry args={[0.26, 0.295, 48, 1, 0, Math.PI * 1.45]} />
          <meshBasicMaterial color="#E2A89C" transparent opacity={0.85} side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* Real rigged MIT-licensed 3D adult female GLB character with raycast touch zones */}
      {rig && (
        <group
          ref={modelWrapRef}
          position={[0, rig.groundOffsetY, 0]}
          scale={[heightScale, heightScale, heightScale]}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onPointerOver={handlePointerOver}
          onPointerOut={handlePointerOut}
        >
          <primitive object={rig.scene} />
        </group>
      )}
    </group>
  );
}
