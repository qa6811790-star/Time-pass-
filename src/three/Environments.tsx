import { useMemo, useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { InteractableDef, LocationId } from '../types/game';
import {
  getCalacattaMarble,
  getCityWindowsTexture,
  getCobblestone,
  getGalleryArtTexture,
  getHerringboneOak,
  getLimestoneTile,
  getPlushRug,
  getTravertine,
} from './textures';

interface EnvProps {
  locationId: LocationId;
  activeInteractableId: string | null;
  interactables: InteractableDef[];
  shadowsEnabled: boolean;
  isSoftwareGl: boolean;
  highQuality: boolean;
}

const _dummy = new THREE.Object3D();

function InteractRing({
  position,
  kind,
  active,
}: {
  position: [number, number, number];
  kind: InteractableDef['kind'];
  active: boolean;
}) {
  const ringRef = useRef<THREE.Mesh>(null);
  const color = kind === 'companion' ? '#e8a89d' : kind === 'door' ? '#d8b472' : '#f2ede6';

  useFrame((state) => {
    if (!ringRef.current) return;
    const pulse = 1 + Math.sin(state.clock.elapsedTime * 2.6 + position[0]) * 0.06;
    ringRef.current.scale.set(pulse, pulse, 1);
  });

  return (
    <group position={[position[0], 0.025, position[2]]}>
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[active ? 0.36 : 0.28, active ? 0.44 : 0.34, 36]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={active ? 0.85 : 0.42}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[active ? 0.34 : 0.24, 32]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={active ? 0.18 : 0.07}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
}

function FloatingMotes({ count = 42, spread = 10 }: { count?: number; spread?: number }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const data = useMemo(() => {
    return Array.from({ length: count }, (_, i) => ({
      x: ((Math.sin(i * 19.3) * 0.5) * spread),
      y: 0.6 + ((i * 0.37) % 3.2),
      z: ((Math.cos(i * 29.7) * 0.5) * spread),
      speed: 0.25 + (i % 5) * 0.08,
      phase: i * 1.13,
      scale: 0.012 + (i % 4) * 0.005,
    }));
  }, [count, spread]);

  useFrame((state) => {
    if (!meshRef.current) return;
    const t = state.clock.elapsedTime;
    for (let i = 0; i < data.length; i++) {
      const d = data[i];
      _dummy.position.set(
        d.x + Math.sin(t * d.speed + d.phase) * 0.25,
        d.y + Math.sin(t * d.speed * 0.7 + d.phase) * 0.18,
        d.z + Math.cos(t * d.speed + d.phase) * 0.22,
      );
      _dummy.scale.setScalar(d.scale);
      _dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, _dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} frustumCulled={false}>
      <sphereGeometry args={[1, 6, 6]} />
      <meshBasicMaterial color="#f6d5aa" transparent opacity={0.48} depthWrite={false} />
    </instancedMesh>
  );
}

function CitySkyline({ distance = 18 }: { distance?: number }) {
  const instRef = useRef<THREE.InstancedMesh>(null);
  const winTex = useMemo(() => getCityWindowsTexture(), []);

  const buildings = useMemo(() => {
    const arr: { x: number; z: number; w: number; h: number; d: number; rot: number }[] = [];
    for (let i = 0; i < 42; i++) {
      const angle = (i / 42) * Math.PI * 2;
      const r = distance + (i % 4) * 4.5 + Math.abs(Math.sin(i * 3.1)) * 5;
      arr.push({
        x: Math.cos(angle) * r,
        z: Math.sin(angle) * r,
        w: 2.2 + (i % 3) * 1.1,
        h: 7 + ((i * 5) % 16),
        d: 2.2 + ((i + 1) % 3) * 1.0,
        rot: angle,
      });
    }
    return arr;
  }, [distance]);

  useEffect(() => {
    if (!instRef.current) return;
    buildings.forEach((b, i) => {
      _dummy.position.set(b.x, b.h * 0.5 - 6, b.z);
      _dummy.rotation.set(0, -b.rot, 0);
      _dummy.scale.set(b.w, b.h, b.d);
      _dummy.updateMatrix();
      instRef.current!.setMatrixAt(i, _dummy.matrix);
    });
    instRef.current.instanceMatrix.needsUpdate = true;
    instRef.current.computeBoundingSphere();
  }, [buildings]);

  return (
    <instancedMesh ref={instRef} args={[undefined, undefined, buildings.length]}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial
        map={winTex}
        emissiveMap={winTex}
        emissive="#f6c78d"
        emissiveIntensity={0.65}
        color="#1d2238"
        roughness={0.45}
        metalness={0.35}
      />
    </instancedMesh>
  );
}

function DoorPortal({
  position,
  rotationY = 0,
  labelColor = '#d4af72',
  isGlass = false,
}: {
  position: [number, number, number];
  rotationY?: number;
  labelColor?: string;
  isGlass?: boolean;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Architectural frame */}
      <mesh position={[-0.62, 1.28, 0]} castShadow>
        <boxGeometry args={[0.1, 2.56, 0.22]} />
        <meshStandardMaterial color={labelColor} metalness={0.85} roughness={0.28} />
      </mesh>
      <mesh position={[0.62, 1.28, 0]} castShadow>
        <boxGeometry args={[0.1, 2.56, 0.22]} />
        <meshStandardMaterial color={labelColor} metalness={0.85} roughness={0.28} />
      </mesh>
      <mesh position={[0, 2.52, 0]} castShadow>
        <boxGeometry args={[1.34, 0.12, 0.24]} />
        <meshStandardMaterial color={labelColor} metalness={0.85} roughness={0.28} />
      </mesh>
      {/* Door leaf */}
      <mesh position={[0, 1.24, -0.02]}>
        <boxGeometry args={[1.14, 2.46, 0.06]} />
        {isGlass ? (
          <meshStandardMaterial color="#3c4462" transparent opacity={0.45} metalness={0.4} roughness={0.12} />
        ) : (
          <meshStandardMaterial color="#3a2920" roughness={0.55} metalness={0.08} />
        )}
      </mesh>
      {/* Handle */}
      <mesh position={[0.42, 1.04, 0.05]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.018, 0.018, 0.16, 10]} />
        <meshStandardMaterial color="#e0be78" metalness={0.92} roughness={0.18} />
      </mesh>
    </group>
  );
}

function LivingRoomEnv({ shadowsEnabled }: { shadowsEnabled: boolean }) {
  const oak = useMemo(() => getHerringboneOak(5, 5), []);
  const trav = useMemo(() => getTravertine(3, 2), []);
  const rug = useMemo(() => getPlushRug(), []);
  const artA = useMemo(() => getGalleryArtTexture('a'), []);
  const artB = useMemo(() => getGalleryArtTexture('b'), []);
  const flameRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (!flameRef.current) return;
    const t = state.clock.elapsedTime;
    flameRef.current.scale.set(
      1 + Math.sin(t * 7.5) * 0.08,
      1 + Math.cos(t * 9.2) * 0.14,
      1,
    );
  });

  return (
    <group>
      {/* Warm luxury oak floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow={shadowsEnabled}>
        <planeGeometry args={[13, 11]} />
        <meshStandardMaterial map={oak} roughness={0.42} metalness={0.04} />
      </mesh>

      {/* Plush cream area rug offset cleanly */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.6, 0.018, 0.2]} receiveShadow={shadowsEnabled}>
        <planeGeometry args={[5.6, 4.4]} />
        <meshStandardMaterial map={rug} roughness={0.92} metalness={0} />
      </mesh>

      {/* Perimeter Walls */}
      <mesh position={[0, 2.3, -4.8]} receiveShadow={shadowsEnabled}>
        <boxGeometry args={[13, 4.6, 0.25]} />
        <meshStandardMaterial color="#dfd6cb" roughness={0.82} />
      </mesh>
      <mesh position={[-6.0, 2.3, 0]} receiveShadow={shadowsEnabled}>
        <boxGeometry args={[0.25, 4.6, 10.6]} />
        <meshStandardMaterial color="#d8cec2" roughness={0.84} />
      </mesh>
      <mesh position={[6.0, 2.3, 0]} receiveShadow={shadowsEnabled}>
        <boxGeometry args={[0.25, 4.6, 10.6]} />
        <meshStandardMaterial color="#d8cec2" roughness={0.84} />
      </mesh>
      {/* Rear twilight glass facade toward garden */}
      <mesh position={[-3.2, 2.3, 5.0]}>
        <boxGeometry args={[5.5, 4.6, 0.2]} />
        <meshStandardMaterial color="#d8cec2" roughness={0.85} />
      </mesh>
      <mesh position={[3.2, 2.3, 5.0]}>
        <boxGeometry args={[5.5, 4.6, 0.2]} />
        <meshStandardMaterial color="#d8cec2" roughness={0.85} />
      </mesh>
      {/* Ceiling with recessed warm cove */}
      <mesh position={[0, 4.55, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[13, 11]} />
        <meshStandardMaterial color="#ebe4dc" roughness={0.9} />
      </mesh>

      {/* Travertine Fireplace Wall Feature */}
      <mesh position={[0, 2.25, -4.55]} receiveShadow={shadowsEnabled} castShadow={shadowsEnabled}>
        <boxGeometry args={[3.4, 4.5, 0.48]} />
        <meshStandardMaterial map={trav} roughness={0.72} />
      </mesh>
      {/* Hearth bench */}
      <mesh position={[0, 0.22, -4.18]} receiveShadow={shadowsEnabled} castShadow={shadowsEnabled}>
        <boxGeometry args={[3.6, 0.44, 0.62]} />
        <meshStandardMaterial color="#e8e0d6" roughness={0.35} />
      </mesh>
      {/* Dark firebox */}
      <mesh position={[0, 0.72, -4.3]}>
        <boxGeometry args={[1.65, 0.66, 0.14]} />
        <meshStandardMaterial color="#171418" roughness={0.9} />
      </mesh>
      {/* Animated warm flames */}
      <mesh ref={flameRef} position={[0, 0.62, -4.22]}>
        <boxGeometry args={[1.1, 0.26, 0.08]} />
        <meshBasicMaterial color="#ff9f4a" transparent opacity={0.92} />
      </mesh>
      <pointLight position={[0, 0.8, -3.7]} color="#ffa256" intensity={4.5} distance={7} decay={2} />

      {/* Panoramic Twilight Windows flanking fireplace */}
      {[-3.9, 3.9].map((x) => (
        <group key={x} position={[x, 2.1, -4.64]}>
          <mesh>
            <planeGeometry args={[2.8, 3.5]} />
            <meshBasicMaterial color="#252946" />
          </mesh>
          <mesh position={[0, 0, 0.03]}>
            <boxGeometry args={[2.95, 0.08, 0.08]} />
            <meshStandardMaterial color="#242022" metalness={0.6} roughness={0.3} />
          </mesh>
          <mesh position={[0, 1.75, 0.03]}>
            <boxGeometry args={[2.95, 0.08, 0.08]} />
            <meshStandardMaterial color="#242022" metalness={0.6} roughness={0.3} />
          </mesh>
          <mesh position={[0, -1.75, 0.03]}>
            <boxGeometry args={[2.95, 0.08, 0.08]} />
            <meshStandardMaterial color="#242022" metalness={0.6} roughness={0.3} />
          </mesh>
        </group>
      ))}

      {/* Framed Gallery Art above fireplace & walls */}
      <group position={[0, 2.45, -4.29]}>
        <mesh>
          <boxGeometry args={[1.95, 1.42, 0.06]} />
          <meshStandardMaterial color="#c9a35f" metalness={0.85} roughness={0.28} />
        </mesh>
        <mesh position={[0, 0, 0.035]}>
          <planeGeometry args={[1.8, 1.28]} />
          <meshStandardMaterial map={artA} roughness={0.65} />
        </mesh>
      </group>
      <group position={[-5.85, 2.1, 1.2]} rotation={[0, Math.PI / 2, 0]}>
        <mesh>
          <boxGeometry args={[1.7, 1.25, 0.06]} />
          <meshStandardMaterial color="#c9a35f" metalness={0.85} roughness={0.28} />
        </mesh>
        <mesh position={[0, 0, 0.035]}>
          <planeGeometry args={[1.56, 1.12]} />
          <meshStandardMaterial map={artB} roughness={0.65} />
        </mesh>
      </group>

      {/* Curved Luxury Cream Bouclé Sofa */}
      <group position={[-2.25, 0, 0.15]} rotation={[0, Math.PI / 2, 0]}>
        <mesh position={[0, 0.24, 0]} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
          <boxGeometry args={[2.65, 0.36, 0.96]} />
          <meshStandardMaterial color="#e8e0d5" roughness={0.88} />
        </mesh>
        <mesh position={[0, 0.56, -0.34]} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
          <boxGeometry args={[2.65, 0.48, 0.28]} />
          <meshStandardMaterial color="#e2d9cd" roughness={0.9} />
        </mesh>
        <mesh position={[-1.24, 0.44, 0]} castShadow={shadowsEnabled}>
          <boxGeometry args={[0.24, 0.44, 0.96]} />
          <meshStandardMaterial color="#dfd5c8" roughness={0.9} />
        </mesh>
        <mesh position={[1.24, 0.44, 0]} castShadow={shadowsEnabled}>
          <boxGeometry args={[0.24, 0.44, 0.96]} />
          <meshStandardMaterial color="#dfd5c8" roughness={0.9} />
        </mesh>
        {/* Blush velvet throw pillows */}
        <mesh position={[-0.78, 0.56, -0.14]} rotation={[0.2, 0.2, 0.1]}>
          <boxGeometry args={[0.42, 0.38, 0.14]} />
          <meshStandardMaterial color="#c98e88" roughness={0.85} />
        </mesh>
        <mesh position={[0.78, 0.56, -0.14]} rotation={[0.2, -0.2, -0.1]}>
          <boxGeometry args={[0.42, 0.38, 0.14]} />
          <meshStandardMaterial color="#bfa48d" roughness={0.85} />
        </mesh>
      </group>

      {/* Marble & Brushed Brass Coffee Table */}
      <group position={[-0.25, 0, 0.1]}>
        <mesh position={[0, 0.36, 0]} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
          <cylinderGeometry args={[0.58, 0.58, 0.055, 36]} />
          <meshStandardMaterial map={getCalacattaMarble(1, 1)} roughness={0.18} metalness={0.05} />
        </mesh>
        <mesh position={[0, 0.17, 0]} castShadow={shadowsEnabled}>
          <cylinderGeometry args={[0.22, 0.28, 0.34, 24]} />
          <meshStandardMaterial color="#c9a562" metalness={0.9} roughness={0.24} />
        </mesh>
        {/* Crystal vase + white roses */}
        <mesh position={[-0.08, 0.50, 0.02]}>
          <cylinderGeometry args={[0.075, 0.06, 0.22, 16]} />
          <meshStandardMaterial color="#dfe6ee" transparent opacity={0.55} roughness={0.1} metalness={0.15} />
        </mesh>
        {[
          [-0.08, 0.64, 0.02],
          [-0.14, 0.62, 0.07],
          [-0.02, 0.62, -0.04],
          [-0.12, 0.63, -0.05],
          [-0.02, 0.64, 0.08],
        ].map((p, idx) => (
          <mesh key={idx} position={p as [number, number, number]}>
            <sphereGeometry args={[0.052, 10, 10]} />
            <meshStandardMaterial color={idx % 2 === 0 ? '#f6f1eb' : '#edd5d2'} roughness={0.65} />
          </mesh>
        ))}
        {/* Candle */}
        <mesh position={[0.18, 0.43, -0.1]}>
          <cylinderGeometry args={[0.04, 0.04, 0.09, 12]} />
          <meshStandardMaterial color="#f5e6cf" emissive="#ffb766" emissiveIntensity={0.45} />
        </mesh>
      </group>

      {/* Modern Sculpted Brass Chandelier */}
      <group position={[0, 3.65, -0.3]}>
        <mesh position={[0, 0.5, 0]}>
          <cylinderGeometry args={[0.012, 0.012, 1.0, 8]} />
          <meshStandardMaterial color="#d4af72" metalness={0.9} roughness={0.2} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.92, 0.025, 12, 48]} />
          <meshStandardMaterial color="#d4af72" metalness={0.9} roughness={0.22} />
        </mesh>
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const a = (i / 6) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(a) * 0.92, -0.04, Math.sin(a) * 0.92]}>
              <sphereGeometry args={[0.095, 14, 14]} />
              <meshStandardMaterial color="#fff3dc" emissive="#ffcf90" emissiveIntensity={1.6} />
            </mesh>
          );
        })}
      </group>

      {/* Potted Fiddle Leaf Plant */}
      <group position={[-4.5, 0, -3.5]}>
        <mesh position={[0, 0.28, 0]} castShadow={shadowsEnabled}>
          <cylinderGeometry args={[0.3, 0.24, 0.56, 18]} />
          <meshStandardMaterial color="#d9cfc4" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.85, 0]}>
          <cylinderGeometry args={[0.035, 0.055, 0.9, 8]} />
          <meshStandardMaterial color="#4e3826" roughness={0.85} />
        </mesh>
        {[
          [0, 1.35, 0, 0.34],
          [-0.22, 1.15, 0.16, 0.24],
          [0.24, 1.12, -0.14, 0.26],
          [0.14, 1.48, 0.18, 0.22],
        ].map(([x, y, z, r], i) => (
          <mesh key={i} position={[x, y, z]} castShadow={shadowsEnabled}>
            <sphereGeometry args={[r, 12, 10]} />
            <meshStandardMaterial color={i % 2 === 0 ? '#3f5a40' : '#4d6a4c'} roughness={0.7} />
          </mesh>
        ))}
      </group>

      {/* Doors matching interactables */}
      <DoorPortal position={[-5.82, 0, -2.0]} rotationY={Math.PI / 2} />
      <DoorPortal position={[5.82, 0, -1.8]} rotationY={-Math.PI / 2} />
      <DoorPortal position={[5.82, 0, 2.1]} rotationY={-Math.PI / 2} isGlass />
      <DoorPortal position={[0, 0, 4.9]} rotationY={Math.PI} isGlass />
    </group>
  );
}

function BedroomEnv({ shadowsEnabled }: { shadowsEnabled: boolean }) {
  const oak = useMemo(() => getHerringboneOak(4, 4), []);
  const rug = useMemo(() => getPlushRug(), []);
  const artB = useMemo(() => getGalleryArtTexture('b'), []);

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow={shadowsEnabled}>
        <planeGeometry args={[10.5, 9]} />
        <meshStandardMaterial map={oak} roughness={0.44} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.018, -0.4]} receiveShadow={shadowsEnabled}>
        <planeGeometry args={[5.2, 4.2]} />
        <meshStandardMaterial map={rug} roughness={0.94} />
      </mesh>
      {/* Walls */}
      <mesh position={[0, 2.1, -3.9]}><boxGeometry args={[10.5, 4.2, 0.25]} /><meshStandardMaterial color="#d8d1cc" roughness={0.86} /></mesh>
      <mesh position={[-4.6, 2.1, 0]}><boxGeometry args={[0.25, 4.2, 8.2]} /><meshStandardMaterial color="#cfc6c0" roughness={0.88} /></mesh>
      <mesh position={[4.6, 2.1, 0]}><boxGeometry args={[0.25, 4.2, 8.2]} /><meshStandardMaterial color="#cfc6c0" roughness={0.88} /></mesh>
      <mesh position={[0, 4.15, 0]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[10.5, 9]} /><meshStandardMaterial color="#e8e1db" roughness={0.9} /></mesh>

      {/* Luxury Upholstered King Bed */}
      <group position={[0, 0, -2.15]}>
        <mesh position={[0, 0.72, -1.35]} castShadow={shadowsEnabled}><boxGeometry args={[2.9, 1.44, 0.16]} /><meshStandardMaterial color="#e6ddd4" roughness={0.9} /></mesh>
        <mesh position={[0, 0.24, 0]} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}><boxGeometry args={[2.6, 0.42, 2.6]} /><meshStandardMaterial color="#dfd4c8" roughness={0.88} /></mesh>
        <mesh position={[0, 0.48, 0.02]} receiveShadow={shadowsEnabled}><boxGeometry args={[2.46, 0.24, 2.48]} /><meshStandardMaterial color="#f5efe9" roughness={0.78} /></mesh>
        {/* Rose champagne throw blanket */}
        <mesh position={[0, 0.60, 0.68]}><boxGeometry args={[2.5, 0.08, 1.05]} /><meshStandardMaterial color="#c99b95" roughness={0.72} /></mesh>
        {/* Pillows */}
        {[-0.65, 0.65].map((x) => (
          <mesh key={x} position={[x, 0.69, -0.92]}><boxGeometry args={[0.85, 0.24, 0.45]} /><meshStandardMaterial color="#f7f3ee" roughness={0.88} /></mesh>
        ))}
        {/* Bedside Nightstands + warm globe lamps */}
        {[-1.78, 1.78].map((x) => (
          <group key={x} position={[x, 0, -1.05]}>
            <mesh position={[0, 0.28, 0]} castShadow={shadowsEnabled}><boxGeometry args={[0.56, 0.56, 0.48]} /><meshStandardMaterial color="#4a382c" roughness={0.55} /></mesh>
            <mesh position={[0, 0.72, 0]}><sphereGeometry args={[0.14, 16, 14]} /><meshStandardMaterial color="#fff1d8" emissive="#ffc885" emissiveIntensity={1.5} /></mesh>
          </group>
        ))}
      </group>

      {/* Vanity Table with Perfume Bottles */}
      <group position={[-3.7, 0, 0.45]} rotation={[0, Math.PI / 2, 0]}>
        <mesh position={[0, 0.72, 0]} castShadow={shadowsEnabled}><boxGeometry args={[1.55, 0.08, 0.56]} /><meshStandardMaterial map={getCalacattaMarble(1, 1)} roughness={0.2} /></mesh>
        <mesh position={[-0.62, 0.36, 0]}><boxGeometry args={[0.06, 0.72, 0.46]} /><meshStandardMaterial color="#c9a562" metalness={0.88} roughness={0.22} /></mesh>
        <mesh position={[0.62, 0.36, 0]}><boxGeometry args={[0.06, 0.72, 0.46]} /><meshStandardMaterial color="#c9a562" metalness={0.88} roughness={0.22} /></mesh>
        {/* Mirror */}
        <group position={[0, 1.38, -0.22]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh><cylinderGeometry args={[0.52, 0.52, 0.04, 32]} /><meshStandardMaterial color="#d4af72" metalness={0.9} roughness={0.18} /></mesh>
          <mesh position={[0, 0.024, 0]}><cylinderGeometry args={[0.47, 0.47, 0.01, 32]} /><meshStandardMaterial color="#d6dbe0" metalness={0.95} roughness={0.08} /></mesh>
        </group>
        {/* Glowing perfume flacons */}
        <mesh position={[-0.22, 0.83, 0.05]}><boxGeometry args={[0.07, 0.14, 0.07]} /><meshStandardMaterial color="#f0c8c0" emissive="#e2a89c" emissiveIntensity={0.3} roughness={0.1} /></mesh>
        <mesh position={[0.12, 0.82, 0.02]}><cylinderGeometry args={[0.04, 0.04, 0.12, 12]} /><meshStandardMaterial color="#eed3a0" roughness={0.1} metalness={0.2} /></mesh>
      </group>

      {/* Framed Art */}
      <group position={[0, 2.2, -3.72]}>
        <mesh><boxGeometry args={[2.1, 1.2, 0.05]} /><meshStandardMaterial color="#c9a35f" metalness={0.85} roughness={0.25} /></mesh>
        <mesh position={[0, 0, 0.03]}><planeGeometry args={[1.95, 1.06]} /><meshStandardMaterial map={artB} roughness={0.65} /></mesh>
      </group>

      <DoorPortal position={[4.42, 0, 0.2]} rotationY={-Math.PI / 2} />
      <pointLight position={[0, 3.2, 0]} color="#ffdcb5" intensity={2.4} distance={10} decay={2} />
    </group>
  );
}

function KitchenEnv({ shadowsEnabled }: { shadowsEnabled: boolean }) {
  const marble = useMemo(() => getCalacattaMarble(3, 3), []);

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow={shadowsEnabled}>
        <planeGeometry args={[11, 9]} />
        <meshStandardMaterial map={marble} roughness={0.24} metalness={0.05} />
      </mesh>
      {/* Walls */}
      <mesh position={[0, 2.1, -3.8]}><boxGeometry args={[11, 4.2, 0.25]} /><meshStandardMaterial color="#e6dfd7" roughness={0.8} /></mesh>
      <mesh position={[-4.8, 2.1, 0]}><boxGeometry args={[0.25, 4.2, 8]} /><meshStandardMaterial color="#ddd5cc" roughness={0.82} /></mesh>
      <mesh position={[4.8, 2.1, 0]}><boxGeometry args={[0.25, 4.2, 8]} /><meshStandardMaterial color="#ddd5cc" roughness={0.82} /></mesh>
      <mesh position={[0, 4.15, 0]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[11, 9]} /><meshStandardMaterial color="#efeae3" roughness={0.9} /></mesh>

      {/* Matte Walnut Back Cabinetry + Marble Backsplash */}
      <mesh position={[0, 0.45, -3.2]} castShadow={shadowsEnabled}><boxGeometry args={[8.4, 0.9, 0.85]} /><meshStandardMaterial color="#402f24" roughness={0.55} /></mesh>
      <mesh position={[0, 0.92, -3.2]}><boxGeometry args={[8.46, 0.08, 0.9]} /><meshStandardMaterial map={marble} roughness={0.18} /></mesh>
      <mesh position={[0, 2.55, -3.38]}><boxGeometry args={[8.4, 1.35, 0.5]} /><meshStandardMaterial color="#382920" roughness={0.58} /></mesh>

      {/* Espresso machine & glasses */}
      <group position={[1.9, 0.96, -3.1]}>
        <mesh position={[0, 0.22, 0]} castShadow={shadowsEnabled}><boxGeometry args={[0.48, 0.44, 0.36]} /><meshStandardMaterial color="#c4c0ba" metalness={0.88} roughness={0.2} /></mesh>
        <mesh position={[-0.4, 0.06, 0.1]}><cylinderGeometry args={[0.045, 0.04, 0.08, 12]} /><meshStandardMaterial color="#f5f1ec" roughness={0.2} /></mesh>
        <mesh position={[-0.55, 0.06, 0.1]}><cylinderGeometry args={[0.045, 0.04, 0.08, 12]} /><meshStandardMaterial color="#f5f1ec" roughness={0.2} /></mesh>
      </group>

      {/* Waterfall Marble Island */}
      <group position={[0, 0, -0.3]}>
        <mesh position={[0, 0.46, 0]} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
          <boxGeometry args={[3.2, 0.92, 1.18]} />
          <meshStandardMaterial map={marble} roughness={0.18} metalness={0.06} />
        </mesh>
        {/* Brass kick plate */}
        <mesh position={[0, 0.04, 0]}><boxGeometry args={[3.16, 0.08, 1.12]} /><meshStandardMaterial color="#d4af72" metalness={0.9} roughness={0.22} /></mesh>
        {/* Champagne bowl */}
        <mesh position={[-0.4, 0.98, 0]}><cylinderGeometry args={[0.16, 0.08, 0.12, 18]} /><meshStandardMaterial color="#d4af72" metalness={0.9} roughness={0.2} /></mesh>
        {/* 3 Velvet Bar Stools */}
        {[-0.95, 0, 0.95].map((x) => (
          <group key={x} position={[x, 0, 0.85]}>
            <mesh position={[0, 0.62, 0]} castShadow={shadowsEnabled}><cylinderGeometry args={[0.2, 0.2, 0.09, 18]} /><meshStandardMaterial color="#c99b95" roughness={0.8} /></mesh>
            <mesh position={[0, 0.31, 0]}><cylinderGeometry args={[0.025, 0.025, 0.62, 10]} /><meshStandardMaterial color="#c9a562" metalness={0.9} roughness={0.22} /></mesh>
            <mesh position={[0, 0.02, 0]}><cylinderGeometry args={[0.2, 0.2, 0.03, 18]} /><meshStandardMaterial color="#c9a562" metalness={0.9} roughness={0.22} /></mesh>
          </group>
        ))}
      </group>

      {/* Linear brass pendant */}
      <mesh position={[0, 2.55, -0.3]}><boxGeometry args={[2.5, 0.06, 0.08]} /><meshStandardMaterial color="#d4af72" metalness={0.9} roughness={0.2} emissive="#ffdfb0" emissiveIntensity={0.45} /></mesh>

      <DoorPortal position={[-4.62, 0, 0.5]} rotationY={Math.PI / 2} />
      <DoorPortal position={[4.62, 0, 1.2]} rotationY={-Math.PI / 2} isGlass />
      <pointLight position={[0, 2.6, 0]} color="#ffdfb8" intensity={3.0} distance={11} decay={2} />
    </group>
  );
}

function GardenEnv({ shadowsEnabled }: { shadowsEnabled: boolean }) {
  const tile = useMemo(() => getLimestoneTile(5, 5), []);
  const waterMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const roseRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    if (!roseRef.current) return;
    let idx = 0;
    for (let i = 0; i < 28; i++) {
      const side = i < 14 ? 1 : -1;
      _dummy.position.set(
        side > 0 ? 4.8 + (i % 3) * 0.45 : -5.6 + (i % 3) * 0.3,
        0.55 + (i % 4) * 0.14,
        -2.8 + (i % 14) * 0.62,
      );
      _dummy.scale.setScalar(0.11 + (i % 3) * 0.03);
      _dummy.updateMatrix();
      roseRef.current.setMatrixAt(idx++, _dummy.matrix);
    }
    roseRef.current.instanceMatrix.needsUpdate = true;
    roseRef.current.computeBoundingSphere();
  }, []);

  useFrame((state) => {
    if (!waterMatRef.current) return;
    waterMatRef.current.emissiveIntensity = 0.25 + Math.sin(state.clock.elapsedTime * 1.4) * 0.06;
  });

  return (
    <group>
      {/* Extended outdoor landscape ground so horizon feels natural */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]} receiveShadow={shadowsEnabled}>
        <circleGeometry args={[36, 48]} />
        <meshStandardMaterial color="#273129" roughness={0.95} />
      </mesh>
      {/* Limestone terrace deck */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0.8]} receiveShadow={shadowsEnabled}>
        <planeGeometry args={[14, 11]} />
        <meshStandardMaterial map={tile} roughness={0.72} />
      </mesh>

      {/* Villa rear glass facade */}
      <mesh position={[0, 2.3, -4.6]}><boxGeometry args={[12.5, 4.6, 0.4]} /><meshStandardMaterial color="#c9beb3" roughness={0.78} /></mesh>
      <DoorPortal position={[0, 0, -4.35]} isGlass />

      {/* Infinity Pool */}
      <group position={[-2.8, 0.02, 1.8]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[4.0, 5.2]} />
          <meshStandardMaterial ref={waterMatRef} color="#28536b" emissive="#4d7c91" emissiveIntensity={0.28} roughness={0.08} metalness={0.45} />
        </mesh>
        {/* Stone coping */}
        <mesh position={[2.08, 0.05, 0]}><boxGeometry args={[0.18, 0.1, 5.4]} /><meshStandardMaterial color="#b8afa4" roughness={0.7} /></mesh>
        <mesh position={[-2.08, 0.05, 0]}><boxGeometry args={[0.18, 0.1, 5.4]} /><meshStandardMaterial color="#b8afa4" roughness={0.7} /></mesh>
        <mesh position={[0, 0.05, 2.66]}><boxGeometry args={[4.34, 0.1, 0.18]} /><meshStandardMaterial color="#b8afa4" roughness={0.7} /></mesh>
        <mesh position={[0, 0.05, -2.66]}><boxGeometry args={[4.34, 0.1, 0.18]} /><meshStandardMaterial color="#b8afa4" roughness={0.7} /></mesh>
      </group>

      {/* Timber Pergola Lounge */}
      <group position={[4.1, 0, -0.4]}>
        {[
          [-1.1, 1.4, -1.6],
          [1.1, 1.4, -1.6],
          [-1.1, 1.4, 1.6],
          [1.1, 1.4, 1.6],
        ].map(([x, y, z], i) => (
          <mesh key={i} position={[x, y, z]} castShadow={shadowsEnabled}><boxGeometry args={[0.14, 2.8, 0.14]} /><meshStandardMaterial color="#4e3828" roughness={0.72} /></mesh>
        ))}
        <mesh position={[0, 2.82, 0]}><boxGeometry args={[2.5, 0.14, 3.5]} /><meshStandardMaterial color="#583f2d" roughness={0.75} /></mesh>
        {/* Warm daybed */}
        <mesh position={[0, 0.28, 0]} castShadow={shadowsEnabled}><boxGeometry args={[1.8, 0.36, 2.2]} /><meshStandardMaterial color="#e5dcd2" roughness={0.9} /></mesh>
      </group>

      {/* Blooming White Roses (InstancedMesh) */}
      <instancedMesh ref={roseRef} args={[undefined, undefined, 28]}>
        <sphereGeometry args={[1, 8, 8]} />
        <meshStandardMaterial color="#f5ede8" roughness={0.65} />
      </instancedMesh>

      {/* Warm brass path lanterns */}
      {[
        [-0.3, -1.6],
        [-0.3, 0.8],
        [-0.3, 3.2],
        [2.6, 3.8],
      ].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 0.26, 0]}><boxGeometry args={[0.24, 0.52, 0.24]} /><meshStandardMaterial color="#b89352" metalness={0.85} roughness={0.3} wireframe /></mesh>
          <mesh position={[0, 0.24, 0]}><boxGeometry args={[0.12, 0.2, 0.12]} /><meshBasicMaterial color="#ffca82" /></mesh>
        </group>
      ))}

      {/* Sculpted Olive / Cypress trees framing horizon */}
      {[
        [-7.5, 5.5],
        [-8.2, 0.5],
        [7.4, 4.8],
        [8.0, -0.8],
        [0, 10.5],
        [-4.5, 9.8],
        [4.5, 9.8],
      ].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 1.1, 0]}><cylinderGeometry args={[0.14, 0.22, 2.2, 10]} /><meshStandardMaterial color="#4b3a2e" roughness={0.9} /></mesh>
          <mesh position={[0, 2.8, 0]}><sphereGeometry args={[1.35 + (i % 2) * 0.35, 14, 12]} /><meshStandardMaterial color={i % 2 === 0 ? '#3f4f3c' : '#4a5a44'} roughness={0.85} /></mesh>
        </group>
      ))}
    </group>
  );
}

function RooftopEnv({ shadowsEnabled }: { shadowsEnabled: boolean }) {
  const marble = useMemo(() => getCalacattaMarble(3, 3), []);

  return (
    <group>
      {/* Penthouse terrace floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow={shadowsEnabled}>
        <planeGeometry args={[12.5, 9.8]} />
        <meshStandardMaterial color="#3c383b" roughness={0.52} />
      </mesh>
      {/* Glass balustrade perimeter */}
      {[
        { pos: [0, 0.55, -4.6] as [number, number, number], args: [12.4, 1.1, 0.08] as [number, number, number] },
        { pos: [-6.0, 0.55, 0] as [number, number, number], args: [0.08, 1.1, 9.2] as [number, number, number] },
        { pos: [6.0, 0.55, 0] as [number, number, number], args: [0.08, 1.1, 9.2] as [number, number, number] },
      ].map((r, i) => (
        <mesh key={i} position={r.pos}>
          <boxGeometry args={r.args} />
          <meshStandardMaterial color="#8fa5c9" transparent opacity={0.26} roughness={0.1} metalness={0.4} />
        </mesh>
      ))}

      {/* Marble Bistro Table + Two Champagne Flutes */}
      <group position={[0.9, 0, -0.1]}>
        <mesh position={[0, 0.78, 0]} castShadow={shadowsEnabled}><cylinderGeometry args={[0.48, 0.48, 0.05, 32]} /><meshStandardMaterial map={marble} roughness={0.16} /></mesh>
        <mesh position={[0, 0.39, 0]}><cylinderGeometry args={[0.05, 0.14, 0.78, 14]} /><meshStandardMaterial color="#d4af72" metalness={0.92} roughness={0.2} /></mesh>
        {[-0.14, 0.14].map((x) => (
          <group key={x} position={[x, 0.88, 0]}>
            <mesh><cylinderGeometry args={[0.032, 0.018, 0.16, 12]} /><meshStandardMaterial color="#f6e3be" transparent opacity={0.72} roughness={0.08} /></mesh>
          </group>
        ))}
      </group>

      {/* Floor Lanterns */}
      {[
        [-3.2, -3.5],
        [0, -3.9],
        [3.4, -3.5],
        [4.2, -1.0],
      ].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.25, z]}>
          <boxGeometry args={[0.28, 0.5, 0.28]} />
          <meshStandardMaterial color="#ffd091" emissive="#ffa955" emissiveIntensity={1.2} />
        </mesh>
      ))}

      {/* Elevator / Exit Portals */}
      <DoorPortal position={[-5.4, 0, 2.0]} rotationY={Math.PI / 2} isGlass />
      <DoorPortal position={[5.4, 0, 2.0]} rotationY={-Math.PI / 2} isGlass />

      {/* Panoramic City Skyline */}
      <CitySkyline distance={20} />
    </group>
  );
}

function CafeEnv({ shadowsEnabled }: { shadowsEnabled: boolean }) {
  const cobble = useMemo(() => getCobblestone(5, 5), []);

  return (
    <group>
      {/* Extended evening boulevard */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow={shadowsEnabled}>
        <planeGeometry args={[34, 26]} />
        <meshStandardMaterial map={cobble} roughness={0.62} />
      </mesh>

      {/* Parisian Cafe Storefront */}
      <mesh position={[0, 2.4, -3.4]} castShadow={shadowsEnabled}><boxGeometry args={[12.5, 4.8, 0.8]} /><meshStandardMaterial color="#dfd4c5" roughness={0.82} /></mesh>
      {/* Glowing warm storefront windows */}
      {[-3.0, 0.8, 4.0].map((x) => (
        <mesh key={x} position={[x, 1.55, -2.96]}>
          <planeGeometry args={[2.4, 2.2]} />
          <meshStandardMaterial color="#3c2d23" emissive="#ffbe76" emissiveIntensity={0.85} />
        </mesh>
      ))}
      {/* Striped burgundy awning */}
      <mesh position={[0.4, 2.85, -1.9]} rotation={[0.38, 0, 0]} castShadow={shadowsEnabled}>
        <boxGeometry args={[11.2, 0.14, 2.2]} />
        <meshStandardMaterial color="#6e2c36" roughness={0.78} />
      </mesh>

      {/* Bistro Tables */}
      {[-0.8, 2.7].map((x) => (
        <group key={x} position={[x, 0, -0.3]}>
          <mesh position={[0, 0.76, 0]} castShadow={shadowsEnabled}><cylinderGeometry args={[0.46, 0.46, 0.04, 24]} /><meshStandardMaterial color="#efeae3" roughness={0.22} /></mesh>
          <mesh position={[0, 0.38, 0]}><cylinderGeometry args={[0.04, 0.16, 0.76, 12]} /><meshStandardMaterial color="#211f24" metalness={0.6} roughness={0.4} /></mesh>
          <mesh position={[0, 0.84, 0]}><cylinderGeometry args={[0.035, 0.035, 0.1, 10]} /><meshStandardMaterial color="#ffd79b" emissive="#ffb057" emissiveIntensity={1.6} /></mesh>
        </group>
      ))}

      {/* Vintage Boulevard Streetlamps */}
      {[-3.6, -0.8, 4.2].map((x) => (
        <group key={x} position={[x, 0, 3.3]}>
          <mesh position={[0, 1.9, 0]}><cylinderGeometry args={[0.055, 0.095, 3.8, 10]} /><meshStandardMaterial color="#1f1e24" metalness={0.7} roughness={0.35} /></mesh>
          <mesh position={[0, 3.85, 0]}><sphereGeometry args={[0.24, 14, 12]} /><meshStandardMaterial color="#fff2d2" emissive="#ffbe6b" emissiveIntensity={1.9} /></mesh>
          <pointLight position={[0, 3.5, 0]} color="#ffbe6b" intensity={4} distance={10} decay={2} />
        </group>
      ))}

      <DoorPortal position={[-5.4, 0, 2.2]} rotationY={Math.PI / 2} isGlass />
      <DoorPortal position={[5.4, 0, 2.2]} rotationY={-Math.PI / 2} isGlass />
    </group>
  );
}

export function Environments({
  locationId,
  activeInteractableId,
  interactables,
  shadowsEnabled,
  isSoftwareGl,
  highQuality,
}: EnvProps) {
  const moteCount = isSoftwareGl ? 22 : highQuality ? 48 : 26;

  return (
    <group>
      {/* Balanced warm/cool three-point studio + architectural rig */}
      <hemisphereLight args={['#a4b2d8', '#4f3c33', 0.92]} />
      <directionalLight
        position={[5.5, 8.5, 6.0]}
        intensity={locationId === 'garden' ? 2.1 : 1.75}
        color="#ffe2be"
        castShadow={shadowsEnabled}
        shadow-mapSize-width={highQuality ? 2048 : 1024}
        shadow-mapSize-height={highQuality ? 2048 : 1024}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={9}
        shadow-camera-bottom={-9}
        shadow-camera-near={1}
        shadow-camera-far={26}
        shadow-bias={-0.0005}
        shadow-normalBias={0.025}
      />
      <directionalLight position={[-5.5, 4.5, -6.0]} intensity={0.78} color="#9bb6e6" />

      {locationId === 'living_room' && <LivingRoomEnv shadowsEnabled={shadowsEnabled} />}
      {locationId === 'bedroom' && <BedroomEnv shadowsEnabled={shadowsEnabled} />}
      {locationId === 'kitchen' && <KitchenEnv shadowsEnabled={shadowsEnabled} />}
      {locationId === 'garden' && <GardenEnv shadowsEnabled={shadowsEnabled} />}
      {locationId === 'rooftop' && <RooftopEnv shadowsEnabled={shadowsEnabled} />}
      {locationId === 'cafe' && <CafeEnv shadowsEnabled={shadowsEnabled} />}

      <FloatingMotes count={moteCount} spread={10} />

      {interactables.map((item) => (
        <InteractRing
          key={item.id}
          position={item.position}
          kind={item.kind}
          active={activeInteractableId === item.id}
        />
      ))}
    </group>
  );
}
