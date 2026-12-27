import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  getBouclePbrSet,
  getBrushedBrassPbrSet,
  getContactShadowTexture,
  getGlobalMaxAnisotropy,
  getLinearAoTexture,
  getLinenDraperyPbrSet,
  getMarblePbrSet,
  getOakPbrSet,
  getPlasterPbrSet,
  getPlushRugPbrSet,
  getStonewareCeramicPbrSet,
  getTravertinePbrSet,
  getTwilightCityBackdrop,
  getWalnutWoodPbrSet,
} from './textures';

interface LuxurySalonProps {
  shadowsEnabled: boolean;
  isHighQuality: boolean;
}

const _dummy = new THREE.Object3D();

// Build smoothly pleated floor-to-ceiling linen drapery geometry
function createCurtainGeometry(width: number, height: number, pleats = 7): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, height, 42, 16);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const u = (x + width / 2) / width;
    const v = (y + height / 2) / height; // 0 = floor, 1 = ceiling
    const flare = 1.0 + (1 - v) * 0.18;
    const wave = Math.sin(u * Math.PI * 2 * pleats) * 0.085 * flare;
    const subWave = Math.sin(u * Math.PI * 2 * pleats * 2 + 0.6) * 0.014;
    pos.setZ(i, wave + subWave);
  }
  geo.computeVertexNormals();
  return geo;
}

// Sculpted draped cashmere throw blanket curving naturally over the sofa armrest
function createDrapedThrowGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.34, 0.28, -0.02),
    new THREE.Vector3(-0.32, 0.50, 0.01),
    new THREE.Vector3(-0.18, 0.56, 0.02),
    new THREE.Vector3(0.06, 0.53, 0.01),
    new THREE.Vector3(0.18, 0.36, -0.01),
    new THREE.Vector3(0.22, 0.18, -0.02),
  ]);
  const width = 0.54;
  const segU = 28;
  const segV = 8;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iu = 0; iu <= segU; iu++) {
    const u = iu / segU;
    const p = curve.getPoint(u);
    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      const z = (v - 0.5) * width;
      const fold = Math.sin(v * Math.PI * 4) * 0.012 + Math.sin(u * Math.PI * 3) * 0.008;
      positions.push(p.x + fold * 0.4, p.y + fold * 0.6, p.z + z);
      uvs.push(u, v);
    }
  }
  const stride = segV + 1;
  for (let iu = 0; iu < segU; iu++) {
    for (let iv = 0; iv < segV; iv++) {
      const a = iu * stride + iv;
      const b = a + stride;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, b, d, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Sculpted flared crystal vase Lathe profile
function createVaseGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.068, 0.0),
    new THREE.Vector2(0.072, 0.018),
    new THREE.Vector2(0.095, 0.085),
    new THREE.Vector2(0.098, 0.145),
    new THREE.Vector2(0.074, 0.215),
    new THREE.Vector2(0.062, 0.255),
    new THREE.Vector2(0.072, 0.285),
  ];
  return new THREE.LatheGeometry(pts, 40);
}

// Sculpted ceramic vessel for the floating mantel shelf
function createMantelVesselGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.058, 0.0),
    new THREE.Vector2(0.086, 0.06),
    new THREE.Vector2(0.098, 0.13),
    new THREE.Vector2(0.072, 0.21),
    new THREE.Vector2(0.042, 0.26),
    new THREE.Vector2(0.048, 0.285),
  ];
  return new THREE.LatheGeometry(pts, 32);
}

// Sculpted bullnose marble tabletop Lathe profile
function createBullnoseDisc(radius: number, thickness: number): THREE.LatheGeometry {
  const h = thickness / 2;
  const pts = [
    new THREE.Vector2(0, -h),
    new THREE.Vector2(radius - h, -h),
    new THREE.Vector2(radius - h * 0.3, -h * 0.78),
    new THREE.Vector2(radius, -h * 0.25),
    new THREE.Vector2(radius, h * 0.25),
    new THREE.Vector2(radius - h * 0.3, h * 0.78),
    new THREE.Vector2(radius - h, h),
    new THREE.Vector2(0, h),
  ];
  return new THREE.LatheGeometry(pts, 64);
}

// Sculpted stoneware planter urn Lathe profile
function createPlanterGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.19, 0),
    new THREE.Vector2(0.24, 0.14),
    new THREE.Vector2(0.295, 0.34),
    new THREE.Vector2(0.305, 0.48),
    new THREE.Vector2(0.28, 0.56),
    new THREE.Vector2(0.265, 0.565),
  ];
  return new THREE.LatheGeometry(pts, 44);
}

// Curved glossy botanical leaf blade geometry
function createLeafGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(0.065, 0.03, 0.075, 0.14, 0, 0.22);
  shape.bezierCurveTo(-0.075, 0.14, -0.065, 0.03, 0, 0);
  const geo = new THREE.ShapeGeometry(shape, 10);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setZ(i, -Math.sin((y / 0.22) * Math.PI) * 0.025 + Math.abs(x) * 0.22);
  }
  geo.computeVertexNormals();
  return geo;
}

// Parisian boiserie picture-frame wall molding panel
function BoiserieFrame({
  position,
  rotation,
  width,
  height,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  width: number;
  height: number;
}) {
  const thick = 0.038;
  const depth = 0.022;
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, height / 2, depth / 2]}>
        <boxGeometry args={[width + thick, thick, depth]} />
        <meshStandardMaterial color="#d2c8bc" roughness={0.56} envMapIntensity={0.32} />
      </mesh>
      <mesh position={[0, -height / 2, depth / 2]}>
        <boxGeometry args={[width + thick, thick, depth]} />
        <meshStandardMaterial color="#d2c8bc" roughness={0.56} envMapIntensity={0.32} />
      </mesh>
      <mesh position={[-width / 2, 0, depth / 2]}>
        <boxGeometry args={[thick, height, depth]} />
        <meshStandardMaterial color="#d2c8bc" roughness={0.56} envMapIntensity={0.32} />
      </mesh>
      <mesh position={[width / 2, 0, depth / 2]}>
        <boxGeometry args={[thick, height, depth]} />
        <meshStandardMaterial color="#d2c8bc" roughness={0.56} envMapIntensity={0.32} />
      </mesh>
    </group>
  );
}

// Sculpted brushed-brass & frosted-alabaster vertical architectural wall sconce
function WallSconce({
  position,
  brass,
  brassNrm,
  shadowsEnabled,
}: {
  position: [number, number, number];
  brass: ReturnType<typeof getBrushedBrassPbrSet>;
  brassNrm: THREE.Vector2;
  shadowsEnabled: boolean;
}) {
  return (
    <group position={position}>
      {/* Brass wall backplate */}
      <mesh castShadow={shadowsEnabled}>
        <boxGeometry args={[0.1, 0.56, 0.024]} />
        <meshPhysicalMaterial
          map={brass.map}
          normalMap={brass.normalMap}
          normalScale={brassNrm}
          roughnessMap={brass.roughnessMap}
          aoMap={brass.aoMap}
          aoMapIntensity={0.7}
          metalness={0.94}
          roughness={1}
          envMapIntensity={1.5}
        />
      </mesh>
      {/* Top & bottom brass collars */}
      {[0.21, -0.21].map((cy) => (
        <mesh key={cy} position={[0, cy, 0.058]}>
          <cylinderGeometry args={[0.044, 0.044, 0.036, 20]} />
          <meshPhysicalMaterial
            map={brass.map}
            normalMap={brass.normalMap}
            normalScale={brassNrm}
            roughnessMap={brass.roughnessMap}
            aoMap={brass.aoMap}
            aoMapIntensity={0.7}
            metalness={0.94}
            roughness={1}
            envMapIntensity={1.5}
          />
        </mesh>
      ))}
      {/* Frosted alabaster diffuser tube (balanced warmth, zero glare) */}
      <mesh position={[0, 0, 0.058]}>
        <cylinderGeometry args={[0.038, 0.038, 0.39, 20]} />
        <meshStandardMaterial
          color="#f6e7d0"
          emissive="#ffbe76"
          emissiveIntensity={0.58}
          roughness={0.38}
          metalness={0.02}
        />
      </mesh>
    </group>
  );
}

// Luxury panelled smoked-walnut double-door entry on the right architectural wall
function PanelledDoubleDoor({
  position,
  walnut,
  walnutNrm,
  brass,
  brassNrm,
  shadowsEnabled,
}: {
  position: [number, number, number];
  walnut: ReturnType<typeof getWalnutWoodPbrSet>;
  walnutNrm: THREE.Vector2;
  brass: ReturnType<typeof getBrushedBrassPbrSet>;
  brassNrm: THREE.Vector2;
  shadowsEnabled: boolean;
}) {
  return (
    <group position={position} rotation={[0, -Math.PI / 2, 0]}>
      {/* Stepped architectural door casing frame */}
      <mesh position={[0, 2.76, 0.04]}>
        <boxGeometry args={[2.18, 0.14, 0.12]} />
        <meshStandardMaterial color="#d2c8bc" roughness={0.56} envMapIntensity={0.3} />
      </mesh>
      {[-1.02, 1.02].map((sx) => (
        <mesh key={sx} position={[sx, 1.38, 0.04]}>
          <boxGeometry args={[0.14, 2.76, 0.12]} />
          <meshStandardMaterial color="#d2c8bc" roughness={0.56} envMapIntensity={0.3} />
        </mesh>
      ))}
      {/* Recessed brass floor threshold strip */}
      <mesh position={[0, 0.008, 0.05]}>
        <boxGeometry args={[1.92, 0.016, 0.14]} />
        <meshPhysicalMaterial
          map={brass.map}
          normalMap={brass.normalMap}
          normalScale={brassNrm}
          roughnessMap={brass.roughnessMap}
          aoMap={brass.aoMap}
          aoMapIntensity={0.7}
          metalness={0.92}
          roughness={1}
          envMapIntensity={1.4}
        />
      </mesh>
      {/* Left & right smoked-walnut door leaves */}
      {[-0.47, 0.47].map((lx, idx) => (
        <group key={lx} position={[lx, 1.36, 0.018]}>
          <mesh castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
            <boxGeometry args={[0.91, 2.68, 0.055]} />
            <meshPhysicalMaterial
              map={walnut.map}
              normalMap={walnut.normalMap}
              normalScale={walnutNrm}
              roughnessMap={walnut.roughnessMap}
              aoMap={walnut.aoMap}
              aoMapIntensity={0.8}
              roughness={1}
              clearcoat={0.22}
              clearcoatRoughness={0.36}
              envMapIntensity={0.62}
            />
          </mesh>
          {/* Upper & lower recessed molded door panels */}
          {[0.58, -0.58].map((py) => (
            <group key={py} position={[0, py, 0.032]}>
              <mesh>
                <boxGeometry args={[0.64, py > 0 ? 1.12 : 0.72, 0.018]} />
                <meshStandardMaterial
                  map={walnut.map}
                  normalMap={walnut.normalMap}
                  normalScale={walnutNrm}
                  roughnessMap={walnut.roughnessMap}
                  roughness={1}
                  color="#d8ccc2"
                />
              </mesh>
            </group>
          ))}
          {/* Brushed-brass door lever handle & rose */}
          <group position={[idx === 0 ? 0.36 : -0.36, -0.26, 0.042]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.032, 0.032, 0.016, 16]} />
              <meshPhysicalMaterial
                map={brass.map}
                normalMap={brass.normalMap}
                normalScale={brassNrm}
                roughnessMap={brass.roughnessMap}
                metalness={0.94}
                roughness={1}
                envMapIntensity={1.5}
              />
            </mesh>
            <mesh position={[idx === 0 ? -0.055 : 0.055, 0, 0.036]}>
              <boxGeometry args={[0.13, 0.02, 0.016]} />
              <meshPhysicalMaterial
                map={brass.map}
                normalMap={brass.normalMap}
                normalScale={brassNrm}
                roughnessMap={brass.roughnessMap}
                metalness={0.94}
                roughness={1}
                envMapIntensity={1.5}
              />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  );
}

// Multi-petal sculpted rose blossom
function SculptedRose({
  position,
  color,
  scale = 1,
}: {
  position: [number, number, number];
  color: string;
  scale?: number;
}) {
  const petalGeo = useMemo(() => {
    const g = new THREE.SphereGeometry(0.026, 10, 8, 0, Math.PI * 1.15, 0, Math.PI * 0.65);
    g.scale(1, 1.15, 0.55);
    return g;
  }, []);

  useEffect(() => () => petalGeo.dispose(), [petalGeo]);

  return (
    <group position={position} scale={scale}>
      <mesh>
        <sphereGeometry args={[0.015, 10, 10]} />
        <meshStandardMaterial color={color} roughness={0.62} />
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => {
        const a = (i / 5) * Math.PI * 2;
        return (
          <group key={`in-${i}`} rotation={[0.42, a, 0]}>
            <mesh geometry={petalGeo} position={[0, 0.008, 0.014]}>
              <meshStandardMaterial color={color} roughness={0.58} side={THREE.DoubleSide} />
            </mesh>
          </group>
        );
      })}
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const a = (i / 6) * Math.PI * 2 + 0.3;
        return (
          <group key={`out-${i}`} rotation={[0.78, a, 0]}>
            <mesh geometry={petalGeo} position={[0, 0.004, 0.024]} scale={1.22}>
              <meshStandardMaterial color={color} roughness={0.56} side={THREE.DoubleSide} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

// Sculpted organic branching indoor olive/fiddle-leaf tree
function SculptedIndoorTree({ position, shadowsEnabled }: { position: [number, number, number]; shadowsEnabled: boolean }) {
  const stoneware = useMemo(() => getStonewareCeramicPbrSet(), []);
  const stoneNrm = useMemo(() => new THREE.Vector2(0.6, 0.6), []);
  const planterGeo = useMemo(() => createPlanterGeometry(), []);
  const leafGeo = useMemo(() => createLeafGeometry(), []);
  const trunkGeo = useMemo(() => {
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.45, 0),
      new THREE.Vector3(0.03, 0.85, 0.02),
      new THREE.Vector3(-0.04, 1.32, -0.02),
      new THREE.Vector3(0.02, 1.72, 0.03),
    ]);
    return new THREE.TubeGeometry(c, 20, 0.032, 10, false);
  }, []);
  const branchAGeo = useMemo(() => {
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.01, 1.12, 0),
      new THREE.Vector3(-0.22, 1.38, 0.14),
      new THREE.Vector3(-0.34, 1.56, 0.22),
    ]);
    return new THREE.TubeGeometry(c, 12, 0.016, 8, false);
  }, []);
  const branchBGeo = useMemo(() => {
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.01, 1.24, 0),
      new THREE.Vector3(0.24, 1.48, -0.14),
      new THREE.Vector3(0.36, 1.66, -0.2),
    ]);
    return new THREE.TubeGeometry(c, 12, 0.015, 8, false);
  }, []);
  const leafRef = useRef<THREE.InstancedMesh>(null);

  const leaves = useMemo(() => {
    const anchors = [
      [0.02, 1.72, 0.03],
      [-0.08, 1.64, 0.12],
      [0.1, 1.68, -0.08],
      [-0.34, 1.56, 0.22],
      [-0.22, 1.42, 0.14],
      [0.36, 1.66, -0.2],
      [0.24, 1.5, -0.12],
      [0.08, 1.45, 0.18],
      [-0.14, 1.35, -0.16],
    ];
    const out: { pos: [number, number, number]; rot: [number, number, number]; scale: number }[] = [];
    anchors.forEach(([ax, ay, az], ai) => {
      for (let i = 0; i < 6; i++) {
        const yaw = (i / 6) * Math.PI * 2 + ai * 0.7;
        const tilt = 0.45 + ((i * 3 + ai) % 4) * 0.22;
        out.push({
          pos: [
            ax + Math.cos(yaw) * 0.06,
            ay + ((i % 3) - 1) * 0.06,
            az + Math.sin(yaw) * 0.06,
          ],
          rot: [tilt, yaw, (i % 2 === 0 ? 1 : -1) * 0.18],
          scale: 0.85 + ((i * 7 + ai) % 5) * 0.12,
        });
      }
    });
    return out;
  }, []);

  useEffect(() => {
    if (!leafRef.current) return;
    leaves.forEach((l, i) => {
      _dummy.position.set(...l.pos);
      _dummy.rotation.set(...l.rot);
      _dummy.scale.setScalar(l.scale);
      _dummy.updateMatrix();
      leafRef.current!.setMatrixAt(i, _dummy.matrix);
    });
    leafRef.current.instanceMatrix.needsUpdate = true;
  }, [leaves]);

  useEffect(() => {
    return () => {
      planterGeo.dispose();
      leafGeo.dispose();
      trunkGeo.dispose();
      branchAGeo.dispose();
      branchBGeo.dispose();
    };
  }, [planterGeo, leafGeo, trunkGeo, branchAGeo, branchBGeo]);

  return (
    <group position={position}>
      <mesh geometry={planterGeo} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
        <meshStandardMaterial
          map={stoneware.map}
          normalMap={stoneware.normalMap}
          normalScale={stoneNrm}
          roughnessMap={stoneware.roughnessMap}
          aoMap={stoneware.aoMap}
          aoMapIntensity={0.8}
          roughness={1}
          metalness={0.04}
          envMapIntensity={0.4}
        />
      </mesh>
      <mesh position={[0, 0.52, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.255, 24]} />
        <meshStandardMaterial color="#2c221b" roughness={0.96} />
      </mesh>
      <mesh geometry={trunkGeo} castShadow={shadowsEnabled}>
        <meshStandardMaterial color="#594230" roughness={0.86} />
      </mesh>
      <mesh geometry={branchAGeo} castShadow={shadowsEnabled}>
        <meshStandardMaterial color="#594230" roughness={0.86} />
      </mesh>
      <mesh geometry={branchBGeo} castShadow={shadowsEnabled}>
        <meshStandardMaterial color="#594230" roughness={0.86} />
      </mesh>
      <instancedMesh ref={leafRef} args={[leafGeo, undefined, leaves.length]} castShadow={shadowsEnabled}>
        <meshPhysicalMaterial
          color="#3a5539"
          roughness={0.44}
          clearcoat={0.25}
          clearcoatRoughness={0.48}
          side={THREE.DoubleSide}
        />
      </instancedMesh>
    </group>
  );
}

// Sculpted arched brushed-brass floor lamp balancing the salon backdrop
function SculptedArcLamp({
  position,
  shadowsEnabled,
  brass,
  brassNrm,
  marble,
  marbleNrm,
}: {
  position: [number, number, number];
  shadowsEnabled: boolean;
  brass: ReturnType<typeof getBrushedBrassPbrSet>;
  brassNrm: THREE.Vector2;
  marble: ReturnType<typeof getMarblePbrSet>;
  marbleNrm: THREE.Vector2;
}) {
  const arcGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.08, 0),
      new THREE.Vector3(0, 1.35, 0),
      new THREE.Vector3(-0.08, 1.98, 0.06),
      new THREE.Vector3(-0.36, 2.26, 0.24),
      new THREE.Vector3(-0.68, 2.2, 0.42),
      new THREE.Vector3(-0.78, 1.98, 0.48),
    ]);
    return new THREE.TubeGeometry(curve, 44, 0.014, 12, false);
  }, []);

  useEffect(() => () => arcGeo.dispose(), [arcGeo]);

  return (
    <group position={position}>
      {/* Weighted Calacatta marble drum base */}
      <mesh position={[0, 0.045, 0]} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
        <cylinderGeometry args={[0.21, 0.22, 0.09, 44]} />
        <meshPhysicalMaterial
          map={marble.map}
          normalMap={marble.normalMap}
          normalScale={marbleNrm}
          roughnessMap={marble.roughnessMap}
          aoMap={marble.aoMap}
          aoMapIntensity={0.6}
          roughness={1}
          clearcoat={0.5}
          clearcoatRoughness={0.18}
        />
      </mesh>
      {/* Brass stem base collar ferrule */}
      <mesh position={[0, 0.1, 0]}>
        <cylinderGeometry args={[0.026, 0.036, 0.028, 20]} />
        <meshPhysicalMaterial
          map={brass.map}
          normalMap={brass.normalMap}
          normalScale={brassNrm}
          roughnessMap={brass.roughnessMap}
          aoMap={brass.aoMap}
          aoMapIntensity={0.7}
          metalness={0.94}
          roughness={1}
          envMapIntensity={1.55}
        />
      </mesh>
      <mesh geometry={arcGeo} castShadow={shadowsEnabled}>
        <meshPhysicalMaterial
          map={brass.map}
          normalMap={brass.normalMap}
          normalScale={brassNrm}
          roughnessMap={brass.roughnessMap}
          aoMap={brass.aoMap}
          aoMapIntensity={0.7}
          metalness={0.94}
          roughness={1}
          envMapIntensity={1.55}
        />
      </mesh>
      {/* Brass cap finial atop the opal globe */}
      <mesh position={[-0.78, 2.01, 0.48]}>
        <cylinderGeometry args={[0.024, 0.045, 0.032, 20]} />
        <meshPhysicalMaterial
          map={brass.map}
          normalMap={brass.normalMap}
          normalScale={brassNrm}
          roughnessMap={brass.roughnessMap}
          metalness={0.94}
          roughness={1}
          envMapIntensity={1.55}
        />
      </mesh>
      {/* Frosted opal globe shade */}
      <mesh position={[-0.78, 1.88, 0.48]}>
        <sphereGeometry args={[0.145, 28, 28]} />
        <meshStandardMaterial
          color="#f7e6cc"
          emissive="#ffbe76"
          emissiveIntensity={0.76}
          roughness={0.28}
          metalness={0.02}
        />
      </mesh>
      <pointLight
        position={[-0.78, 1.82, 0.48]}
        color="#ffc98a"
        intensity={1.32}
        distance={5.5}
        decay={2}
      />
    </group>
  );
}

// Organic animated flickering flames
function SculptedFlames() {
  const groupRef = useRef<THREE.Group>(null);
  const flameConfigs = useMemo(
    () => [
      { x: -0.34, z: 0.03, h: 0.24, r: 0.055, col: '#ff7d26', speed: 7.4, phase: 0.2 },
      { x: -0.18, z: -0.02, h: 0.34, r: 0.068, col: '#ff9d3b', speed: 6.2, phase: 1.4 },
      { x: 0.0, z: 0.02, h: 0.42, r: 0.082, col: '#ffb854', speed: 5.8, phase: 2.3 },
      { x: 0.16, z: -0.03, h: 0.32, r: 0.064, col: '#ff8f33', speed: 6.9, phase: 3.1 },
      { x: 0.34, z: 0.02, h: 0.25, r: 0.052, col: '#ff7420', speed: 7.8, phase: 4.0 },
      { x: -0.08, z: 0.06, h: 0.28, r: 0.05, col: '#ffd27f', speed: 8.6, phase: 5.1 },
      { x: 0.1, z: 0.05, h: 0.26, r: 0.048, col: '#ffd88e', speed: 8.2, phase: 0.9 },
    ],
    [],
  );

  useFrame((state) => {
    if (!groupRef.current) return;
    const t = state.clock.elapsedTime;
    groupRef.current.children.forEach((child, i) => {
      const cfg = flameConfigs[i];
      if (!cfg) return;
      const sY = 0.88 + Math.sin(t * cfg.speed + cfg.phase) * 0.18 + Math.cos(t * cfg.speed * 1.6) * 0.08;
      const sXZ = 0.94 + Math.cos(t * cfg.speed * 0.9 + cfg.phase) * 0.09;
      child.scale.set(sXZ, sY, sXZ);
      child.rotation.z = Math.sin(t * cfg.speed * 0.7 + cfg.phase) * 0.12;
    });
  });

  return (
    <group ref={groupRef} position={[0, 0.56, -4.27]}>
      {flameConfigs.map((cfg, i) => (
        <mesh key={i} position={[cfg.x, cfg.h * 0.42, cfg.z]}>
          <coneGeometry args={[cfg.r, cfg.h, 16, 1]} />
          <meshBasicMaterial
            color={cfg.col}
            transparent
            opacity={0.72}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}

// Soft golden floating dust motes catching twilight & firelight
function AmbientDustMotes({ count = 48 }: { count?: number }) {
  const instRef = useRef<THREE.InstancedMesh>(null);
  const items = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        x: Math.sin(i * 19.3) * 4.5,
        y: 0.7 + ((i * 0.43) % 3.1),
        z: Math.cos(i * 29.7) * 3.8 - 0.8,
        speed: 0.22 + (i % 5) * 0.07,
        phase: i * 1.19,
        scale: 0.008 + (i % 4) * 0.0035,
      })),
    [count],
  );

  useFrame((state) => {
    if (!instRef.current) return;
    const t = state.clock.elapsedTime;
    items.forEach((d, i) => {
      _dummy.position.set(
        d.x + Math.sin(t * d.speed + d.phase) * 0.22,
        d.y + Math.sin(t * d.speed * 0.75 + d.phase) * 0.16,
        d.z + Math.cos(t * d.speed + d.phase) * 0.2,
      );
      _dummy.scale.setScalar(d.scale);
      _dummy.updateMatrix();
      instRef.current!.setMatrixAt(i, _dummy.matrix);
    });
    instRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={instRef} args={[undefined, undefined, count]} frustumCulled={false}>
      <sphereGeometry args={[1, 8, 8]} />
      <meshBasicMaterial color="#ffdca8" transparent opacity={0.14} depthWrite={false} />
    </instancedMesh>
  );
}

export function LuxurySalon({ shadowsEnabled, isHighQuality }: LuxurySalonProps) {
  const oak = useMemo(() => getOakPbrSet(3, 3), []);
  const marble = useMemo(() => getMarblePbrSet(1, 1), []);
  const trav = useMemo(() => getTravertinePbrSet(2, 2), []);
  const plaster = useMemo(() => getPlasterPbrSet(3, 1), []);
  const boucle = useMemo(() => getBouclePbrSet(5, 5), []);
  const rug = useMemo(() => getPlushRugPbrSet(), []);
  const brass = useMemo(() => getBrushedBrassPbrSet(1, 1), []);
  const linen = useMemo(() => getLinenDraperyPbrSet(2, 4), []);
  const stoneware = useMemo(() => getStonewareCeramicPbrSet(), []);
  const walnut = useMemo(() => getWalnutWoodPbrSet(1, 2), []);
  const twilightCity = useMemo(() => getTwilightCityBackdrop(), []);
  const contactAo = useMemo(() => getContactShadowTexture(), []);
  const linearAo = useMemo(() => getLinearAoTexture(), []);

  // Memoized tangent-space normal scale vectors (zero per-render allocations)
  const nrm = useMemo(
    () => ({
      oak: new THREE.Vector2(0.5, 0.5),
      rug: new THREE.Vector2(0.6, 0.6),
      plaster: new THREE.Vector2(0.32, 0.32),
      trav: new THREE.Vector2(0.65, 0.65),
      mantel: new THREE.Vector2(0.55, 0.55),
      marble: new THREE.Vector2(0.25, 0.25),
      marbleTop: new THREE.Vector2(0.18, 0.18),
      brass: new THREE.Vector2(0.35, 0.35),
      linen: new THREE.Vector2(0.55, 0.55),
      boucle: new THREE.Vector2(0.55, 0.55),
      boucleSoft: new THREE.Vector2(0.5, 0.5),
      velvet: new THREE.Vector2(0.24, 0.24),
      stone: new THREE.Vector2(0.52, 0.52),
      walnut: new THREE.Vector2(0.42, 0.42),
    }),
    [],
  );

  // High-resolution photo artwork above fireplace
  const [heroArt, setHeroArt] = useState<THREE.Texture | null>(null);
  useEffect(() => {
    const loader = new THREE.TextureLoader();
    let active = true;
    loader.load(
      '/src/assets/images/scene_garden_dusk_1798375221713.jpg',
      (tex) => {
        if (!active) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.generateMipmaps = true;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.anisotropy = getGlobalMaxAnisotropy();
        tex.needsUpdate = true;
        setHeroArt(tex);
      },
      undefined,
      () => {
        // Keep dark framed canvas gracefully if image fails to stream
      },
    );
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => () => heroArt?.dispose(), [heroArt]);

  // Smooth chamfered rounded geometries
  const geos = useMemo(() => {
    return {
      rugSlab: new RoundedBoxGeometry(5.8, 0.024, 4.5, 4, 0.01),
      fireplaceColumn: new RoundedBoxGeometry(3.45, 4.6, 0.56, 5, 0.045),
      hearthBench: new RoundedBoxGeometry(3.9, 0.42, 0.72, 6, 0.048),
      mantelShelf: new RoundedBoxGeometry(3.52, 0.09, 0.64, 4, 0.02),
      sofaBase: new RoundedBoxGeometry(2.76, 0.24, 0.98, 6, 0.055),
      sofaSeat: new RoundedBoxGeometry(1.18, 0.2, 0.82, 6, 0.065),
      sofaBack: new RoundedBoxGeometry(2.72, 0.54, 0.26, 6, 0.085),
      sofaArm: new RoundedBoxGeometry(0.26, 0.48, 0.96, 6, 0.08),
      coffeeTableTop: createBullnoseDisc(0.58, 0.058),
      vase: createVaseGeometry(),
      mantelVessel: createMantelVesselGeometry(),
      drapedThrow: createDrapedThrowGeometry(),
      curtain: createCurtainGeometry(1.35, 4.35, 7),
      bookA: new RoundedBoxGeometry(0.26, 0.036, 0.2, 3, 0.008),
      bookB: new RoundedBoxGeometry(0.22, 0.028, 0.17, 3, 0.008),
      candleFlame: new THREE.ConeGeometry(0.01, 0.038, 12),
    };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(geos).forEach((g) => g.dispose());
    };
  }, [geos]);

  // Rose stems for the crystal vase
  const stemGeos = useMemo(() => {
    const curves = [
      [[-0.08, 0.44, 0.02], [-0.08, 0.56, 0.02], [-0.08, 0.67, 0.02]],
      [[-0.08, 0.44, 0.02], [-0.11, 0.56, 0.05], [-0.15, 0.64, 0.07]],
      [[-0.08, 0.44, 0.02], [-0.04, 0.56, -0.02], [-0.01, 0.65, -0.05]],
      [[-0.08, 0.44, 0.02], [-0.11, 0.55, -0.03], [-0.13, 0.64, -0.06]],
      [[-0.08, 0.44, 0.02], [-0.05, 0.56, 0.05], [-0.02, 0.65, 0.08]],
    ];
    return curves.map(
      (pts) =>
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]))),
          12,
          0.0055,
          6,
          false,
        ),
    );
  }, []);
  useEffect(() => () => stemGeos.forEach((g) => g.dispose()), [stemGeos]);

  // Chandelier diagonal suspension wires meeting ceiling canopy
  const cableGeos = useMemo(() => {
    return [0, 1, 2].map((i) => {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      return new THREE.TubeGeometry(
        new THREE.LineCurve3(
          new THREE.Vector3(0, 0.9, 0),
          new THREE.Vector3(Math.cos(a) * 0.91, 0.02, Math.sin(a) * 0.91),
        ),
        2,
        0.0032,
        6,
        false,
      );
    });
  }, []);
  useEffect(() => () => cableGeos.forEach((g) => g.dispose()), [cableGeos]);

  const fireLightRef = useRef<THREE.PointLight>(null);
  useFrame((state) => {
    if (!fireLightRef.current) return;
    const t = state.clock.elapsedTime;
    fireLightRef.current.intensity = 3.55 + Math.sin(t * 7.2) * 0.4 + Math.cos(t * 11.1) * 0.18;
  });

  // Recessed ceiling downlight coordinates framing the salon nicely
  const downlights: [number, number][] = useMemo(
    () => [
      [-3.1, -2.5],
      [0, -2.5],
      [3.1, -2.5],
      [-3.1, 1.3],
      [0, 1.3],
      [3.1, 1.3],
    ],
    [],
  );

  return (
    <group>
      {/* Restrained evening sky-to-floor hemisphere bounce for deep cinematic indoor contrast */}
      <hemisphereLight args={['#9db4de', '#33241c', 0.34]} />

      {/* Subtle cool twilight window fill for natural cool-vs-warm interior bounce */}
      <pointLight
        position={[-3.6, 2.2, -3.7]}
        color="#93b4eb"
        intensity={0.56}
        distance={6.2}
        decay={2}
      />

      {/* Polished Herringbone Oak Parquet Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow={shadowsEnabled}>
        <planeGeometry args={[14, 12]} />
        <meshPhysicalMaterial
          map={oak.map}
          normalMap={oak.normalMap}
          normalScale={nrm.oak}
          roughnessMap={oak.roughnessMap}
          aoMap={oak.aoMap}
          aoMapIntensity={0.85}
          color="#e4d8cc"
          roughness={1}
          metalness={0.02}
          clearcoat={0.28}
          clearcoatRoughness={0.32}
          envMapIntensity={0.78}
        />
      </mesh>

      {/* Thick Beveled Silk-Wool Area Rug */}
      <mesh geometry={geos.rugSlab} position={[-0.6, 0.012, 0.2]} receiveShadow={shadowsEnabled}>
        <meshPhysicalMaterial
          map={rug.map}
          normalMap={rug.normalMap}
          normalScale={nrm.rug}
          roughnessMap={rug.roughnessMap}
          aoMap={rug.aoMap}
          aoMapIntensity={0.9}
          color="#d0c4b7"
          roughness={1}
          metalness={0}
          sheen={0.24}
          sheenColor="#dfd4c8"
          sheenRoughness={0.88}
          envMapIntensity={0.24}
        />
      </mesh>

      {/* Subtle edge crevice AO shadow strips where rug meets oak floor & walls meet floor/ceiling */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, -4.48]}>
        <planeGeometry args={[12.8, 0.72]} />
        <meshBasicMaterial map={linearAo} transparent opacity={0.52} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.42, -4.83]}>
        <planeGeometry args={[12.8, 0.62]} />
        <meshBasicMaterial map={linearAo} transparent opacity={0.34} depthWrite={false} />
      </mesh>
      <mesh position={[0, 4.32, -4.83]} rotation={[0, 0, Math.PI]}>
        <planeGeometry args={[12.8, 0.56]} />
        <meshBasicMaterial map={linearAo} transparent opacity={0.38} depthWrite={false} />
      </mesh>
      <mesh position={[-6.18, 0.42, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[11.6, 0.62]} />
        <meshBasicMaterial map={linearAo} transparent opacity={0.32} depthWrite={false} />
      </mesh>
      <mesh position={[6.18, 0.42, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[11.6, 0.62]} />
        <meshBasicMaterial map={linearAo} transparent opacity={0.32} depthWrite={false} />
      </mesh>

      {/* Seamless Venetian Plaster Architectural Walls */}
      <mesh position={[0, 2.35, -4.85]} receiveShadow={shadowsEnabled}>
        <planeGeometry args={[14, 4.7]} />
        <meshStandardMaterial
          map={plaster.map}
          normalMap={plaster.normalMap}
          normalScale={nrm.plaster}
          roughnessMap={plaster.roughnessMap}
          aoMap={plaster.aoMap}
          aoMapIntensity={0.65}
          color="#c8bdb1"
          roughness={1}
          envMapIntensity={0.3}
        />
      </mesh>
      <mesh position={[-6.2, 2.35, 0]} rotation={[0, Math.PI / 2, 0]} receiveShadow={shadowsEnabled}>
        <planeGeometry args={[12, 4.7]} />
        <meshStandardMaterial
          map={plaster.map}
          normalMap={plaster.normalMap}
          normalScale={nrm.plaster}
          roughnessMap={plaster.roughnessMap}
          aoMap={plaster.aoMap}
          aoMapIntensity={0.65}
          color="#c8bdb1"
          roughness={1}
          envMapIntensity={0.3}
        />
      </mesh>
      <mesh position={[6.2, 2.35, 0]} rotation={[0, -Math.PI / 2, 0]} receiveShadow={shadowsEnabled}>
        <planeGeometry args={[12, 4.7]} />
        <meshStandardMaterial
          map={plaster.map}
          normalMap={plaster.normalMap}
          normalScale={nrm.plaster}
          roughnessMap={plaster.roughnessMap}
          aoMap={plaster.aoMap}
          aoMapIntensity={0.65}
          color="#c8bdb1"
          roughness={1}
          envMapIntensity={0.3}
        />
      </mesh>

      {/* Parisian Boiserie Picture-Frame Wall Moldings (left & right walls + fireplace flanks) */}
      {[-3.2, -1.0, 1.2, 3.4].map((wz) => (
        <group key={`wl-${wz}`}>
          <BoiserieFrame position={[-6.19, 2.45, wz]} rotation={[0, Math.PI / 2, 0]} width={1.55} height={2.4} />
          <BoiserieFrame position={[-6.19, 0.72, wz]} rotation={[0, Math.PI / 2, 0]} width={1.55} height={0.68} />
        </group>
      ))}
      {[-3.3, 1.85, 3.7].map((wz) => (
        <group key={`wr-${wz}`}>
          <BoiserieFrame position={[6.19, 2.45, wz]} rotation={[0, -Math.PI / 2, 0]} width={1.4} height={2.4} />
          <BoiserieFrame position={[6.19, 0.72, wz]} rotation={[0, -Math.PI / 2, 0]} width={1.4} height={0.68} />
        </group>
      ))}
      {/* Back wall slim wainscoting flanking fireplace between chimney and windows */}
      {[-2.08, 2.08].map((bx) => (
        <BoiserieFrame key={`wb-${bx}`} position={[bx, 2.05, -4.84]} width={0.42} height={1.45} />
      ))}

      {/* Sculpted Brushed-Brass & Alabaster Wall Sconces Flanking the Fireplace */}
      {[-2.08, 2.08].map((sx) => (
        <WallSconce
          key={`sc-${sx}`}
          position={[sx, 2.05, -4.81]}
          brass={brass}
          brassNrm={nrm.brass}
          shadowsEnabled={shadowsEnabled}
        />
      ))}

      {/* Luxury Panelled Smoked-Walnut Double-Door Entry on Right Wall */}
      <PanelledDoubleDoor
        position={[6.16, 0, -0.65]}
        walnut={walnut}
        walnutNrm={nrm.walnut}
        brass={brass}
        brassNrm={nrm.brass}
        shadowsEnabled={shadowsEnabled}
      />

      {/* Profiled Stepped Baseboards (back & side walls) */}
      <mesh position={[0, 0.085, -4.8]}>
        <boxGeometry args={[12.8, 0.17, 0.05]} />
        <meshStandardMaterial color="#d2c8bc" roughness={0.56} envMapIntensity={0.35} />
      </mesh>
      <mesh position={[0, 0.18, -4.81]}>
        <boxGeometry args={[12.8, 0.032, 0.068]} />
        <meshStandardMaterial color="#dad0c4" roughness={0.52} envMapIntensity={0.35} />
      </mesh>
      {[-6.16, 6.16].map((wx) => (
        <group key={`bb-${wx}`}>
          <mesh position={[wx, 0.085, 0]} rotation={[0, wx < 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
            <boxGeometry args={[12, 0.17, 0.05]} />
            <meshStandardMaterial color="#d2c8bc" roughness={0.56} envMapIntensity={0.35} />
          </mesh>
          <mesh position={[wx, 0.18, 0]} rotation={[0, wx < 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
            <boxGeometry args={[12, 0.032, 0.068]} />
            <meshStandardMaterial color="#dad0c4" roughness={0.52} envMapIntensity={0.35} />
          </mesh>
        </group>
      ))}

      {/* Stepped Crown Molding + Coffer Ceiling Trim & Subtle Indirect Warm Cove */}
      <mesh position={[0, 4.5, -4.75]}>
        <boxGeometry args={[12.8, 0.18, 0.16]} />
        <meshStandardMaterial color="#d6ccc1" roughness={0.62} envMapIntensity={0.3} />
      </mesh>
      {[-6.14, 6.14].map((wx) => (
        <mesh key={`cm-${wx}`} position={[wx, 4.5, 0]} rotation={[0, wx < 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
          <boxGeometry args={[12, 0.18, 0.16]} />
          <meshStandardMaterial color="#d6ccc1" roughness={0.62} envMapIntensity={0.3} />
        </mesh>
      ))}
      <mesh position={[0, 4.62, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[14, 12]} />
        <meshStandardMaterial color="#cfc6bb" roughness={0.94} envMapIntensity={0.22} />
      </mesh>
      {/* Coffer perimeter beams creating recessed ceiling depth */}
      {[
        { pos: [0, 4.56, -3.55] as [number, number, number], size: [9.4, 0.1, 0.24] as [number, number, number] },
        { pos: [0, 4.56, 2.35] as [number, number, number], size: [9.4, 0.1, 0.24] as [number, number, number] },
        { pos: [-4.58, 4.56, -0.6] as [number, number, number], size: [0.24, 0.1, 5.9] as [number, number, number] },
        { pos: [4.58, 4.56, -0.6] as [number, number, number], size: [0.24, 0.1, 5.9] as [number, number, number] },
      ].map((beam, i) => (
        <mesh key={`cb-${i}`} position={beam.pos}>
          <boxGeometry args={beam.size} />
          <meshStandardMaterial color="#d5cbc0" roughness={0.68} envMapIntensity={0.26} />
        </mesh>
      ))}
      {/* Subtle brass inlay hairline along rear coffer & restrained warm indirect cove strip */}
      <mesh position={[0, 4.42, -4.64]}>
        <boxGeometry args={[11.6, 0.03, 0.04]} />
        <meshStandardMaterial color="#e8c490" emissive="#e4b472" emissiveIntensity={0.58} roughness={0.42} />
      </mesh>
      <mesh position={[0, 4.51, -3.44]}>
        <boxGeometry args={[9.16, 0.014, 0.016]} />
        <meshPhysicalMaterial
          map={brass.map}
          normalMap={brass.normalMap}
          normalScale={nrm.brass}
          roughnessMap={brass.roughnessMap}
          metalness={0.94}
          roughness={1}
          envMapIntensity={1.45}
        />
      </mesh>

      {/* Recessed Architectural Ceiling Downlights (baffled trim + soft warm lens, no glare) */}
      {downlights.map(([dx, dz], i) => (
        <group key={`dl-${i}`} position={[dx, 4.605, dz]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.056, 0.088, 24]} />
            <meshPhysicalMaterial
              map={brass.map}
              normalMap={brass.normalMap}
              normalScale={nrm.brass}
              roughnessMap={brass.roughnessMap}
              metalness={0.92}
              roughness={1}
              envMapIntensity={1.4}
            />
          </mesh>
          <mesh position={[0, -0.002, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.056, 20]} />
            <meshStandardMaterial
              color="#f7ebd8"
              emissive="#ffc47a"
              emissiveIntensity={0.55}
              roughness={0.4}
            />
          </mesh>
        </group>
      ))}

      {/* Sculpted Travertine Fireplace Chimney Breast */}
      <mesh
        geometry={geos.fireplaceColumn}
        position={[0, 2.3, -4.55]}
        receiveShadow={shadowsEnabled}
        castShadow={shadowsEnabled}
      >
        <meshStandardMaterial
          map={trav.map}
          normalMap={trav.normalMap}
          normalScale={nrm.trav}
          roughnessMap={trav.roughnessMap}
          aoMap={trav.aoMap}
          aoMapIntensity={0.95}
          roughness={1}
          envMapIntensity={0.35}
        />
      </mesh>

      {/* Fluted brushed-brass architectural side trims */}
      {[-1.72, 1.72].map((x) => (
        <mesh key={x} position={[x, 2.3, -4.3]} castShadow={shadowsEnabled}>
          <cylinderGeometry args={[0.032, 0.032, 4.5, 18]} />
          <meshPhysicalMaterial
            map={brass.map}
            normalMap={brass.normalMap}
            normalScale={nrm.brass}
            roughnessMap={brass.roughnessMap}
            aoMap={brass.aoMap}
            aoMapIntensity={0.7}
            metalness={0.94}
            roughness={1}
            envMapIntensity={1.55}
          />
        </mesh>
      ))}

      {/* Bullnose Honed Marble Hearth Bench */}
      <mesh
        geometry={geos.hearthBench}
        position={[0, 0.21, -4.18]}
        receiveShadow={shadowsEnabled}
        castShadow={shadowsEnabled}
      >
        <meshPhysicalMaterial
          map={marble.map}
          normalMap={marble.normalMap}
          normalScale={nrm.marble}
          roughnessMap={marble.roughnessMap}
          aoMap={marble.aoMap}
          aoMapIntensity={0.6}
          roughness={1}
          clearcoat={0.4}
          clearcoatRoughness={0.2}
        />
      </mesh>

      {/* Floating Travertine Mantel Shelf + Curated Luxury Styling */}
      <mesh geometry={geos.mantelShelf} position={[0, 1.24, -4.36]} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
        <meshStandardMaterial
          map={trav.map}
          normalMap={trav.normalMap}
          normalScale={nrm.mantel}
          roughnessMap={trav.roughnessMap}
          aoMap={trav.aoMap}
          aoMapIntensity={0.85}
          roughness={1}
        />
      </mesh>
      {/* Left mantel pair: sculpted brass taper candleholders */}
      {[
        { x: -1.16, h: 0.24 },
        { x: -1.34, h: 0.17 },
      ].map((tc, i) => (
        <group key={`tc-${i}`} position={[tc.x, 1.285, -4.32]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
            <planeGeometry args={[0.14, 0.14]} />
            <meshBasicMaterial map={contactAo} transparent opacity={0.42} depthWrite={false} />
          </mesh>
          <mesh position={[0, 0.012, 0]}>
            <cylinderGeometry args={[0.036, 0.044, 0.024, 18]} />
            <meshPhysicalMaterial
              map={brass.map}
              normalMap={brass.normalMap}
              normalScale={nrm.brass}
              roughnessMap={brass.roughnessMap}
              metalness={0.94}
              roughness={1}
              envMapIntensity={1.5}
            />
          </mesh>
          <mesh position={[0, tc.h / 2 + 0.02, 0]}>
            <cylinderGeometry args={[0.006, 0.01, tc.h, 12]} />
            <meshPhysicalMaterial
              map={brass.map}
              normalMap={brass.normalMap}
              normalScale={nrm.brass}
              roughnessMap={brass.roughnessMap}
              metalness={0.94}
              roughness={1}
              envMapIntensity={1.5}
            />
          </mesh>
          {/* Wax taper candle & gentle amber flame */}
          <mesh position={[0, tc.h + 0.095, 0]}>
            <cylinderGeometry args={[0.011, 0.012, 0.15, 14]} />
            <meshStandardMaterial color="#f0e6d8" roughness={0.58} />
          </mesh>
          <mesh geometry={geos.candleFlame} position={[0, tc.h + 0.185, 0]} scale={0.78}>
            <meshBasicMaterial color="#ffc462" />
          </mesh>
        </group>
      ))}
      {/* Right mantel styling: matte stoneware vessel + sculptural ceramic ring */}
      <group position={[1.18, 1.285, -4.34]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
          <planeGeometry args={[0.26, 0.26]} />
          <meshBasicMaterial map={contactAo} transparent opacity={0.45} depthWrite={false} />
        </mesh>
        <mesh geometry={geos.mantelVessel} castShadow={shadowsEnabled}>
          <meshStandardMaterial
            map={stoneware.map}
            normalMap={stoneware.normalMap}
            normalScale={nrm.stone}
            roughnessMap={stoneware.roughnessMap}
            aoMap={stoneware.aoMap}
            aoMapIntensity={0.8}
            roughness={1}
            envMapIntensity={0.4}
          />
        </mesh>
      </group>
      <group position={[1.42, 1.4, -4.28]} rotation={[0, -0.35, 0]}>
        <mesh castShadow={shadowsEnabled}>
          <torusGeometry args={[0.092, 0.024, 14, 32]} />
          <meshStandardMaterial
            map={stoneware.map}
            normalMap={stoneware.normalMap}
            normalScale={nrm.stone}
            roughnessMap={stoneware.roughnessMap}
            color="#e2d9ce"
            roughness={1}
            envMapIntensity={0.4}
          />
        </mesh>
      </group>

      {/* Recessed Iron Firebox + Brushed-Brass Bezel + Forged Grate + Logs + Organic Flames */}
      <mesh position={[0, 0.72, -4.32]}>
        <boxGeometry args={[1.68, 0.68, 0.14]} />
        <meshStandardMaterial color="#161317" roughness={0.88} metalness={0.35} />
      </mesh>
      {/* Brushed-brass perimeter bezel framing firebox opening */}
      {[
        { pos: [0, 1.07, -4.25] as [number, number, number], size: [1.74, 0.028, 0.036] as [number, number, number] },
        { pos: [0, 0.43, -4.25] as [number, number, number], size: [1.74, 0.024, 0.036] as [number, number, number] },
        { pos: [-0.855, 0.75, -4.25] as [number, number, number], size: [0.028, 0.66, 0.036] as [number, number, number] },
        { pos: [0.855, 0.75, -4.25] as [number, number, number], size: [0.028, 0.66, 0.036] as [number, number, number] },
      ].map((f, i) => (
        <mesh key={`fb-${i}`} position={f.pos}>
          <boxGeometry args={f.size} />
          <meshPhysicalMaterial
            map={brass.map}
            normalMap={brass.normalMap}
            normalScale={nrm.brass}
            roughnessMap={brass.roughnessMap}
            metalness={0.94}
            roughness={1}
            envMapIntensity={1.45}
          />
        </mesh>
      ))}
      {/* Forged iron grate bars */}
      {[-0.45, -0.22, 0, 0.22, 0.45].map((gx) => (
        <mesh key={`fg-${gx}`} position={[gx, 0.475, -4.24]} rotation={[0.18, 0, 0]}>
          <boxGeometry args={[0.016, 0.09, 0.018]} />
          <meshStandardMaterial color="#1f1b19" roughness={0.62} metalness={0.78} />
        </mesh>
      ))}
      {/* Glowing ember bed */}
      <mesh position={[0, 0.45, -4.27]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.25, 0.22]} />
        <meshStandardMaterial color="#2a0c04" emissive="#e04e14" emissiveIntensity={1.25} roughness={0.9} />
      </mesh>
      {/* Sculpted firewood logs */}
      {[
        { pos: [-0.22, 0.49, -4.26], rot: [0.1, 0.28, 1.48], len: 0.68 },
        { pos: [0.22, 0.5, -4.28], rot: [-0.08, -0.22, 1.56], len: 0.64 },
        { pos: [0.02, 0.56, -4.27], rot: [0.12, 0.08, 1.38], len: 0.58 },
      ].map((l, i) => (
        <mesh key={i} position={l.pos as [number, number, number]} rotation={l.rot as [number, number, number]}>
          <cylinderGeometry args={[0.042, 0.052, l.len, 14]} />
          <meshStandardMaterial color="#2a1f19" roughness={0.95} />
        </mesh>
      ))}
      <SculptedFlames />
      <pointLight
        ref={fireLightRef}
        position={[0, 0.85, -3.5]}
        color="#ff923c"
        intensity={3.55}
        distance={7.5}
        decay={2}
      />

      {/* Framed High-Resolution Fine Art Above Fireplace */}
      <group position={[0, 2.55, -4.25]}>
        <mesh castShadow={shadowsEnabled}>
          <boxGeometry args={[2.02, 1.38, 0.055]} />
          <meshPhysicalMaterial
            map={brass.map}
            normalMap={brass.normalMap}
            normalScale={nrm.brass}
            roughnessMap={brass.roughnessMap}
            aoMap={brass.aoMap}
            aoMapIntensity={0.7}
            metalness={0.94}
            roughness={1}
            envMapIntensity={1.55}
          />
        </mesh>
        <mesh position={[0, 0, 0.03]}>
          <planeGeometry args={[1.88, 1.24]} />
          <meshStandardMaterial
            map={heroArt ?? undefined}
            color={heroArt ? '#f0eae4' : '#2c2530'}
            roughness={0.58}
            envMapIntensity={0.2}
          />
        </mesh>
        <mesh position={[0, 0, 0.036]}>
          <planeGeometry args={[1.88, 1.24]} />
          <meshPhysicalMaterial
            color="#ffffff"
            transparent
            opacity={0.03}
            depthWrite={false}
            roughness={0.06}
            metalness={0.08}
            specularIntensity={1}
            clearcoat={1}
            envMapIntensity={0.35}
          />
        </mesh>
      </group>

      {/* Panoramic Floor-to-Ceiling Twilight City Windows + Architectural Hardware + Pleated Linen Curtains */}
      {[-3.95, 3.95].map((x) => (
        <group key={x} position={[x, 2.18, -4.74]}>
          {/* Crisp twilight skyline backdrop */}
          <mesh>
            <planeGeometry args={[3.1, 3.85]} />
            <meshBasicMaterial map={twilightCity} color="#d6d2dc" />
          </mesh>
          {/* Deep recessed plaster window reveals/jambs + honed travertine sill */}
          {[-1.58, 1.58].map((jx) => (
            <mesh key={`wj-${jx}`} position={[jx, 0, 0.04]}>
              <boxGeometry args={[0.075, 3.92, 0.16]} />
              <meshStandardMaterial color="#c8beb2" roughness={0.68} envMapIntensity={0.28} />
            </mesh>
          ))}
          <mesh position={[0, -1.94, 0.07]}>
            <boxGeometry args={[3.28, 0.065, 0.2]} />
            <meshStandardMaterial
              map={trav.map}
              normalMap={trav.normalMap}
              normalScale={nrm.mantel}
              roughnessMap={trav.roughnessMap}
              roughness={1}
              envMapIntensity={0.35}
            />
          </mesh>
          {/* Thin chamfered bronze glass mullions */}
          {[-1.55, 0, 1.55].map((mx) => (
            <mesh key={mx} position={[mx, 0, 0.06]}>
              <boxGeometry args={[0.045, 3.88, 0.08]} />
              <meshStandardMaterial color="#2a2420" metalness={0.78} roughness={0.26} envMapIntensity={1.2} />
            </mesh>
          ))}
          {[-1.92, 0.05, 1.92].map((my) => (
            <mesh key={my} position={[0, my, 0.06]}>
              <boxGeometry args={[3.16, 0.05, 0.08]} />
              <meshStandardMaterial color="#2a2420" metalness={0.78} roughness={0.26} envMapIntensity={1.2} />
            </mesh>
          ))}
          {/* Subtle reflective glass pane */}
          <mesh position={[0, 0, 0.05]}>
            <planeGeometry args={[3.1, 3.85]} />
            <meshPhysicalMaterial
              color="#3f5278"
              transparent
              opacity={0.06}
              depthWrite={false}
              roughness={0.05}
              metalness={0.12}
              specularIntensity={1}
              clearcoat={1}
              envMapIntensity={0.4}
            />
          </mesh>
          {/* Brushed-brass curtain rod with end finials & ring grommets */}
          <mesh position={[0, 2.24, 0.24]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.016, 0.016, 4.3, 14]} />
            <meshPhysicalMaterial
              map={brass.map}
              normalMap={brass.normalMap}
              normalScale={nrm.brass}
              roughnessMap={brass.roughnessMap}
              metalness={0.94}
              roughness={1}
              envMapIntensity={1.55}
            />
          </mesh>
          {[-2.17, 2.17].map((fx) => (
            <mesh key={`fn-${fx}`} position={[fx, 2.24, 0.24]}>
              <sphereGeometry args={[0.032, 14, 14]} />
              <meshPhysicalMaterial
                map={brass.map}
                normalMap={brass.normalMap}
                normalScale={nrm.brass}
                roughnessMap={brass.roughnessMap}
                metalness={0.94}
                roughness={1}
                envMapIntensity={1.55}
              />
            </mesh>
          ))}
          {/* Pleated floor-to-ceiling champagne linen drapery */}
          <mesh geometry={geos.curtain} position={[-1.42, 0.06, 0.24]} castShadow={shadowsEnabled}>
            <meshPhysicalMaterial
              map={linen.map}
              normalMap={linen.normalMap}
              normalScale={nrm.linen}
              roughnessMap={linen.roughnessMap}
              aoMap={linen.aoMap}
              aoMapIntensity={0.85}
              color="#cfc4b8"
              roughness={1}
              sheen={0.25}
              sheenColor="#e6ddd2"
              sheenRoughness={0.86}
              envMapIntensity={0.2}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh geometry={geos.curtain} position={[1.42, 0.06, 0.24]} castShadow={shadowsEnabled}>
            <meshPhysicalMaterial
              map={linen.map}
              normalMap={linen.normalMap}
              normalScale={nrm.linen}
              roughnessMap={linen.roughnessMap}
              aoMap={linen.aoMap}
              aoMapIntensity={0.85}
              color="#cfc4b8"
              roughness={1}
              sheen={0.25}
              sheenColor="#e6ddd2"
              sheenRoughness={0.86}
              envMapIntensity={0.2}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      ))}

      {/* Sculpted Curved Bouclé Sofa */}
      <group position={[-2.25, 0, 0.15]} rotation={[0, Math.PI / 2, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]}>
          <planeGeometry args={[3.1, 1.35]} />
          <meshBasicMaterial
            map={contactAo}
            transparent
            opacity={0.58}
            depthWrite={false}
            polygonOffset
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-1}
          />
        </mesh>
        {[
          [-1.18, 0.07, 0.36],
          [1.18, 0.07, 0.36],
          [-1.18, 0.07, -0.36],
          [1.18, 0.07, -0.36],
        ].map((lp, i) => (
          <mesh key={i} position={lp as [number, number, number]} castShadow={shadowsEnabled}>
            <cylinderGeometry args={[0.022, 0.015, 0.14, 16]} />
            <meshPhysicalMaterial
              map={brass.map}
              normalMap={brass.normalMap}
              normalScale={nrm.brass}
              roughnessMap={brass.roughnessMap}
              aoMap={brass.aoMap}
              aoMapIntensity={0.7}
              metalness={0.94}
              roughness={1}
              envMapIntensity={1.55}
            />
          </mesh>
        ))}
        {/* Slim brushed-brass lower plinth trim rail */}
        <mesh position={[0, 0.132, 0]}>
          <boxGeometry args={[2.56, 0.018, 0.86]} />
          <meshPhysicalMaterial
            map={brass.map}
            normalMap={brass.normalMap}
            normalScale={nrm.brass}
            roughnessMap={brass.roughnessMap}
            metalness={0.94}
            roughness={1}
            envMapIntensity={1.45}
          />
        </mesh>
        <mesh geometry={geos.sofaBase} position={[0, 0.24, 0]} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
          <meshPhysicalMaterial
            map={boucle.map}
            normalMap={boucle.normalMap}
            normalScale={nrm.boucle}
            roughnessMap={boucle.roughnessMap}
            aoMap={boucle.aoMap}
            aoMapIntensity={0.85}
            color="#dcd2c6"
            roughness={1}
            sheen={0.25}
            sheenColor="#ebe2d7"
            sheenRoughness={0.86}
            envMapIntensity={0.22}
          />
        </mesh>
        {[-0.6, 0.6].map((sx) => (
          <mesh
            key={sx}
            geometry={geos.sofaSeat}
            position={[sx, 0.4, 0.06]}
            castShadow={shadowsEnabled}
            receiveShadow={shadowsEnabled}
          >
            <meshPhysicalMaterial
              map={boucle.map}
              normalMap={boucle.normalMap}
              normalScale={nrm.boucle}
              roughnessMap={boucle.roughnessMap}
              aoMap={boucle.aoMap}
              aoMapIntensity={0.85}
              color="#dcd2c6"
              roughness={1}
              sheen={0.28}
              sheenColor="#ede4d9"
              sheenRoughness={0.85}
              envMapIntensity={0.24}
            />
          </mesh>
        ))}
        <mesh
          geometry={geos.sofaBack}
          position={[0, 0.66, -0.35]}
          rotation={[-0.08, 0, 0]}
          castShadow={shadowsEnabled}
          receiveShadow={shadowsEnabled}
        >
          <meshPhysicalMaterial
            map={boucle.map}
            normalMap={boucle.normalMap}
            normalScale={nrm.boucleSoft}
            roughnessMap={boucle.roughnessMap}
            aoMap={boucle.aoMap}
            aoMapIntensity={0.85}
            color="#dcd2c6"
            roughness={1}
            sheen={0.25}
            sheenColor="#ebe2d7"
            sheenRoughness={0.86}
            envMapIntensity={0.22}
          />
        </mesh>
        {[-1.26, 1.26].map((ax) => (
          <mesh key={ax} geometry={geos.sofaArm} position={[ax, 0.48, 0.0]} castShadow={shadowsEnabled}>
            <meshPhysicalMaterial
              map={boucle.map}
              normalMap={boucle.normalMap}
              normalScale={nrm.boucleSoft}
              roughnessMap={boucle.roughnessMap}
              aoMap={boucle.aoMap}
              aoMapIntensity={0.85}
              color="#dcd2c6"
              roughness={1}
              sheen={0.25}
              sheenColor="#ebe2d7"
              sheenRoughness={0.86}
              envMapIntensity={0.22}
            />
          </mesh>
        ))}
        {/* Soft draped cashmere throw blanket arching naturally over the left armrest */}
        <mesh
          geometry={geos.drapedThrow}
          position={[1.18, 0.2, 0.14]}
          rotation={[0, 0.08, 0]}
          castShadow={shadowsEnabled}
          receiveShadow={shadowsEnabled}
        >
          <meshPhysicalMaterial
            map={linen.map}
            normalMap={linen.normalMap}
            normalScale={nrm.linen}
            roughnessMap={linen.roughnessMap}
            color="#9e8c7e"
            roughness={1}
            sheen={0.32}
            sheenColor="#dfd0c2"
            sheenRoughness={0.82}
            envMapIntensity={0.2}
            side={THREE.DoubleSide}
          />
        </mesh>
        {/* Organically plump velvet throw pillows */}
        {[
          { pos: [-0.88, 0.6, -0.14], rot: [-0.22, 0.35, 0.12], col: '#c98e88' },
          { pos: [0.88, 0.6, -0.14], rot: [-0.22, -0.32, -0.12], col: '#bda18a' },
          { pos: [-0.58, 0.56, -0.12], rot: [-0.25, 0.12, -0.08], col: '#e3d5c8' },
        ].map((p, i) => (
          <mesh
            key={i}
            position={p.pos as [number, number, number]}
            rotation={p.rot as [number, number, number]}
            scale={[1, 0.95, 0.38]}
            castShadow={shadowsEnabled}
          >
            <sphereGeometry args={[0.23, 24, 18]} />
            <meshPhysicalMaterial
              color={p.col}
              normalMap={boucle.normalMap}
              normalScale={nrm.velvet}
              roughness={0.88}
              sheen={0.34}
              sheenColor="#f0dfd5"
              sheenRoughness={0.72}
              envMapIntensity={0.2}
            />
          </mesh>
        ))}
      </group>

      {/* Bullnose Calacatta Marble & Fluted Brass Coffee Table */}
      <group position={[-0.25, 0, 0.1]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]}>
          <planeGeometry args={[1.42, 1.42]} />
          <meshBasicMaterial
            map={contactAo}
            transparent
            opacity={0.55}
            depthWrite={false}
            polygonOffset
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-1}
          />
        </mesh>
        <mesh geometry={geos.coffeeTableTop} position={[0, 0.365, 0]} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
          <meshPhysicalMaterial
            map={marble.map}
            normalMap={marble.normalMap}
            normalScale={nrm.marbleTop}
            roughnessMap={marble.roughnessMap}
            aoMap={marble.aoMap}
            aoMapIntensity={0.6}
            color="#ebe3da"
            roughness={1}
            metalness={0.04}
            clearcoat={0.78}
            clearcoatRoughness={0.12}
            envMapIntensity={1.25}
          />
        </mesh>
        {/* Brushed-brass inlay collar hugging the underside of the marble disc */}
        <mesh position={[0, 0.335, 0]}>
          <cylinderGeometry args={[0.552, 0.542, 0.016, 48]} />
          <meshPhysicalMaterial
            map={brass.map}
            normalMap={brass.normalMap}
            normalScale={nrm.brass}
            roughnessMap={brass.roughnessMap}
            metalness={0.94}
            roughness={1}
            envMapIntensity={1.55}
          />
        </mesh>
        {/* Fluted brass pedestal drum */}
        <mesh position={[0, 0.17, 0]} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
          <cylinderGeometry args={[0.22, 0.25, 0.34, 36]} />
          <meshPhysicalMaterial
            map={brass.map}
            normalMap={brass.normalMap}
            normalScale={nrm.brass}
            roughnessMap={brass.roughnessMap}
            aoMap={brass.aoMap}
            aoMapIntensity={0.7}
            metalness={0.94}
            roughness={1}
            envMapIntensity={1.55}
          />
        </mesh>
        {Array.from({ length: 16 }).map((_, i) => {
          const a = (i / 16) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(a) * 0.23, 0.17, Math.sin(a) * 0.23]}>
              <cylinderGeometry args={[0.014, 0.016, 0.34, 10]} />
              <meshPhysicalMaterial
                map={brass.map}
                normalMap={brass.normalMap}
                normalScale={nrm.brass}
                roughnessMap={brass.roughnessMap}
                aoMap={brass.aoMap}
                aoMapIntensity={0.7}
                color="#e6c88a"
                metalness={0.94}
                roughness={1}
                envMapIntensity={1.55}
              />
            </mesh>
          );
        })}
        {/* Sculpted flared crystal vase */}
        <mesh geometry={geos.vase} position={[-0.08, 0.394, 0.02]}>
          <meshPhysicalMaterial
            color="#e7eef6"
            transparent
            opacity={0.36}
            depthWrite={false}
            roughness={0.04}
            metalness={0.08}
            ior={1.52}
            specularIntensity={1}
            clearcoat={1}
            clearcoatRoughness={0.04}
            envMapIntensity={1.6}
          />
        </mesh>
        {stemGeos.map((sg, i) => (
          <mesh key={i} geometry={sg}>
            <meshStandardMaterial color="#3c5a3d" roughness={0.65} />
          </mesh>
        ))}
        <SculptedRose position={[-0.08, 0.68, 0.02]} color="#f6f1eb" scale={1.1} />
        <SculptedRose position={[-0.15, 0.65, 0.07]} color="#ecd2ce" scale={0.95} />
        <SculptedRose position={[-0.01, 0.66, -0.05]} color="#f5eee8" scale={0.92} />
        <SculptedRose position={[-0.13, 0.65, -0.06]} color="#f2dad6" scale={0.9} />
        <SculptedRose position={[-0.02, 0.66, 0.08]} color="#f7f2ec" scale={0.95} />

        {/* Stacked art books with crisp linen covers & ivory page block */}
        <group position={[0.18, 0.412, 0.14]} rotation={[0, 0.42, 0]}>
          <mesh geometry={geos.bookA} castShadow={shadowsEnabled}>
            <meshStandardMaterial color="#2a262c" roughness={0.68} />
          </mesh>
          <mesh position={[0.008, 0, 0.006]}>
            <boxGeometry args={[0.246, 0.026, 0.188]} />
            <meshStandardMaterial color="#e6dfd5" roughness={0.86} />
          </mesh>
        </group>
        <group position={[0.17, 0.444, 0.13]} rotation={[0, 0.25, 0]}>
          <mesh geometry={geos.bookB} castShadow={shadowsEnabled}>
            <meshStandardMaterial color="#cfc4b6" roughness={0.72} />
          </mesh>
        </group>

        {/* Smoked-walnut & brass candle tray with glass tumbler candle */}
        <group position={[0.2, 0.394, -0.14]}>
          <mesh position={[0, 0.008, 0]} castShadow={shadowsEnabled}>
            <cylinderGeometry args={[0.088, 0.092, 0.016, 28]} />
            <meshStandardMaterial
              map={walnut.map}
              normalMap={walnut.normalMap}
              normalScale={nrm.walnut}
              roughnessMap={walnut.roughnessMap}
              roughness={1}
              envMapIntensity={0.45}
            />
          </mesh>
          <mesh position={[0, 0.066, 0]}>
            <cylinderGeometry args={[0.044, 0.04, 0.1, 24]} />
            <meshPhysicalMaterial
              color="#f2dfd0"
              transparent
              opacity={0.5}
              depthWrite={false}
              roughness={0.04}
              ior={1.5}
              specularIntensity={1}
              clearcoat={1}
              clearcoatRoughness={0.04}
            />
          </mesh>
          <mesh position={[0, 0.052, 0]}>
            <cylinderGeometry args={[0.036, 0.035, 0.07, 20]} />
            <meshStandardMaterial color="#f6e7cf" emissive="#ffb966" emissiveIntensity={0.22} roughness={0.55} />
          </mesh>
          <mesh geometry={geos.candleFlame} position={[0, 0.104, 0]}>
            <meshBasicMaterial color="#ffc462" />
          </mesh>
        </group>
      </group>

      {/* Double-Tier Sculpted Brushed-Brass Ring Chandelier + Canopy Rose & Suspension Cables */}
      <group position={[0.4, 3.68, -0.6]}>
        {/* Brass ceiling canopy rose flush with y = 4.62 */}
        <mesh position={[0, 0.92, 0]}>
          <cylinderGeometry args={[0.11, 0.095, 0.04, 24]} />
          <meshPhysicalMaterial
            map={brass.map}
            normalMap={brass.normalMap}
            normalScale={nrm.brass}
            roughnessMap={brass.roughnessMap}
            aoMap={brass.aoMap}
            aoMapIntensity={0.7}
            metalness={0.94}
            roughness={1}
            envMapIntensity={1.55}
          />
        </mesh>
        <mesh position={[0, 0.46, 0]}>
          <cylinderGeometry args={[0.011, 0.011, 0.92, 12]} />
          <meshPhysicalMaterial
            map={brass.map}
            normalMap={brass.normalMap}
            normalScale={nrm.brass}
            roughnessMap={brass.roughnessMap}
            aoMap={brass.aoMap}
            aoMapIntensity={0.7}
            metalness={0.94}
            roughness={1}
            envMapIntensity={1.55}
          />
        </mesh>
        {cableGeos.map((cg, i) => (
          <mesh key={`cw-${i}`} geometry={cg}>
            <meshStandardMaterial color="#c9a568" metalness={0.9} roughness={0.3} />
          </mesh>
        ))}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.92, 0.022, 18, 64]} />
          <meshPhysicalMaterial
            map={brass.map}
            normalMap={brass.normalMap}
            normalScale={nrm.brass}
            roughnessMap={brass.roughnessMap}
            aoMap={brass.aoMap}
            aoMapIntensity={0.7}
            metalness={0.94}
            roughness={1}
            envMapIntensity={1.55}
          />
        </mesh>
        <mesh position={[0, -0.16, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.58, 0.016, 16, 56]} />
          <meshPhysicalMaterial
            map={brass.map}
            normalMap={brass.normalMap}
            normalScale={nrm.brass}
            roughnessMap={brass.roughnessMap}
            aoMap={brass.aoMap}
            aoMapIntensity={0.7}
            color="#e5c88a"
            metalness={0.94}
            roughness={1}
            envMapIntensity={1.55}
          />
        </mesh>
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const a = (i / 6) * Math.PI * 2;
          const gx = Math.cos(a) * 0.92;
          const gz = Math.sin(a) * 0.92;
          return (
            <group key={i} position={[gx, -0.04, gz]}>
              <mesh position={[0, 0.072, 0]}>
                <cylinderGeometry args={[0.022, 0.03, 0.03, 14]} />
                <meshPhysicalMaterial
                  map={brass.map}
                  normalMap={brass.normalMap}
                  normalScale={nrm.brass}
                  roughnessMap={brass.roughnessMap}
                  metalness={0.94}
                  roughness={1}
                  envMapIntensity={1.5}
                />
              </mesh>
              <mesh>
                <sphereGeometry args={[0.085, 22, 22]} />
                <meshStandardMaterial
                  color="#f7ebd4"
                  emissive="#ffc47a"
                  emissiveIntensity={0.82}
                  roughness={0.24}
                />
              </mesh>
            </group>
          );
        })}
      </group>

      {/* Grounded contact AO shadow under indoor tree urn */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-4.1, 0.004, -3.45]}>
        <planeGeometry args={[0.92, 0.92]} />
        <meshBasicMaterial map={contactAo} transparent opacity={0.58} depthWrite={false} />
      </mesh>
      <SculptedIndoorTree position={[-4.1, 0, -3.45]} shadowsEnabled={shadowsEnabled} />

      <SculptedArcLamp
        position={[3.65, 0, -2.55]}
        shadowsEnabled={shadowsEnabled}
        brass={brass}
        brassNrm={nrm.brass}
        marble={marble}
        marbleNrm={nrm.marble}
      />

      {/* Soft ambient floating dust motes catching twilight & firelight */}
      <AmbientDustMotes count={isHighQuality ? 56 : 24} />
    </group>
  );
}
