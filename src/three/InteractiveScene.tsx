import { Component, ErrorInfo, ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Expression } from '../types/game';
import { getCharacter } from '../data/characters';
import { CharacterReaction, HEROINE_ID, InteractionHit } from '../data/reactions';
import { CharacterModel, preloadCharacterModel } from './CharacterModel';
import { LuxurySalon } from './LuxurySalon';
import { setGlobalMaxAnisotropy } from './textures';

// Unobstructed salon position right on the beveled silk-wool rug (y = 0.024),
// clear of the marble coffee table and framed against the warm fireplace & twilight window.
const HEROINE_POS: [number, number, number] = [1.35, 0.024, -0.85];
const HEROINE_BASE_YAW = 0.06;

const _camTargetPos = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const probe = document.createElement('canvas');
    probe.width = 1;
    probe.height = 1;
    const gl = probe.getContext('webgl2', {
      failIfMajorPerformanceCaveat: false,
      antialias: false,
      depth: false,
      stencil: false,
    });
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    const isSoftware = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    // Avoid forcibly calling loseContext() on Android WebViews where context churn can stall startup
    if (isSoftware) {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
    return isSoftware;
  } catch {
    return false;
  }
}

function detectIsMobile(): boolean {
  if (typeof window === 'undefined') return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || window.innerWidth < 768;
}

function StudioEnvironment() {
  const { gl, scene } = useThree();

  useEffect(() => {
    setGlobalMaxAnisotropy(gl.capabilities.getMaxAnisotropy());
    const pmrem = new THREE.PMREMGenerator(gl);
    pmrem.compileEquirectangularShader();
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    // Balanced IBL so brass/marble stay reflective without flooding the room flat white
    scene.environmentIntensity = 0.36;
    scene.background = new THREE.Color('#0f0e14');
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 0.9;
    gl.outputColorSpace = THREE.SRGBColorSpace;
    // Explicitly remove fog/haze for crisp indoor contrast and sharp distant detail
    scene.fog = null;
    return () => {
      scene.environment = null;
      scene.environmentIntensity = 1;
      envRT.dispose();
      roomEnv.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);

  return null;
}

// Primary warm key light aimed directly at Elena & the salon focal zone for crisp, centered soft shadows
function CinematicKeyLight({
  shadowsEnabled,
  shadowSize,
}: {
  shadowsEnabled: boolean;
  shadowSize: number;
}) {
  const lightRef = useRef<THREE.DirectionalLight>(null);
  const { scene } = useThree();

  useEffect(() => {
    const light = lightRef.current;
    if (!light) return;
    light.target.position.set(HEROINE_POS[0] - 0.5, 0.85, HEROINE_POS[2] - 0.25);
    scene.add(light.target);
    light.target.updateMatrixWorld();
    return () => {
      scene.remove(light.target);
    };
  }, [scene]);

  return (
    <directionalLight
      ref={lightRef}
      position={[HEROINE_POS[0] + 2.4, 3.45, HEROINE_POS[2] + 2.75]}
      intensity={1.68}
      color="#ffdfb8"
      castShadow={shadowsEnabled}
      shadow-mapSize-width={shadowSize}
      shadow-mapSize-height={shadowSize}
      shadow-camera-left={-4.6}
      shadow-camera-right={4.6}
      shadow-camera-top={4.2}
      shadow-camera-bottom={-1.8}
      shadow-camera-near={0.8}
      shadow-camera-far={14}
      shadow-bias={-0.0002}
      shadow-normalBias={0.018}
      shadow-radius={2.2}
    />
  );
}

// Automatically steps down GPU load if a mobile device sustains low FPS
function AdaptiveQualityMonitor({
  onDowngrade,
}: {
  onDowngrade: () => void;
}) {
  const accRef = useRef({ frames: 0, time: 0, lowStrikes: 0, done: false });

  useFrame((_, rawDelta) => {
    const st = accRef.current;
    if (st.done) return;
    st.frames += 1;
    st.time += Math.min(rawDelta, 0.2);
    if (st.time >= 2.2) {
      const fps = st.frames / st.time;
      st.frames = 0;
      st.time = 0;
      if (fps < 30) {
        st.lowStrikes += 1;
        if (st.lowStrikes >= 2) {
          st.done = true;
          onDowngrade();
        }
      } else {
        st.lowStrikes = 0;
      }
    }
  });

  return null;
}

function TouchRipple({ point, nonce }: { point: [number, number, number] | null; nonce: number }) {
  const ringRef = useRef<THREE.Mesh>(null);
  const matRef = useRef<THREE.MeshBasicMaterial>(null);
  const ageRef = useRef(99);
  const { camera } = useThree();

  useEffect(() => {
    if (point) ageRef.current = 0;
  }, [nonce, point]);

  useFrame((_, rawDelta) => {
    if (!ringRef.current || !matRef.current || !point) return;
    ageRef.current += Math.min(rawDelta, 0.05);
    const p = Math.min(1, ageRef.current / 0.58);
    if (p >= 1) {
      ringRef.current.visible = false;
      return;
    }
    ringRef.current.visible = true;
    ringRef.current.position.set(point[0], point[1], point[2]);
    ringRef.current.quaternion.copy(camera.quaternion);
    const scale = 0.25 + p * 1.45;
    ringRef.current.scale.setScalar(scale);
    matRef.current.opacity = (1 - p) * (1 - p) * 0.78;
  });

  return (
    <mesh ref={ringRef} visible={false} renderOrder={20}>
      <ringGeometry args={[0.08, 0.11, 32]} />
      <meshBasicMaterial
        ref={matRef}
        color="#E2A89C"
        transparent
        opacity={0}
        depthTest={false}
        depthWrite={false}
      />
    </mesh>
  );
}

interface InnerProps {
  started: boolean;
  isTalking: boolean;
  expression: Expression;
  activeReaction: CharacterReaction | null;
  ripplePoint: [number, number, number] | null;
  rippleNonce: number;
  isSoftwareGl: boolean;
  isHighQuality: boolean;
  onZoneInteract: (hit: InteractionHit) => void;
  onReady: () => void;
  onDowngradeQuality: () => void;
}

function InnerInteractiveScene({
  started,
  isTalking,
  expression,
  activeReaction,
  ripplePoint,
  rippleNonce,
  isSoftwareGl,
  isHighQuality,
  onZoneInteract,
  onReady,
  onDowngradeQuality,
}: InnerProps) {
  const { camera, gl, size } = useThree();
  const heroine = getCharacter(HEROINE_ID);
  const outfit = heroine.outfits[0]; // Elena Laurent (business-female-04.glb charcoal pinstripe suit)

  const lookTargetRef = useRef(new THREE.Vector3(HEROINE_POS[0], 1.56, HEROINE_POS[2] + 3.0));
  const camStateRef = useRef({
    yaw: 0,
    zoomDist: 3.15,
    pointerNdcX: 0,
    pointerNdcY: 0,
    isDragging: false,
    lastX: 0,
    pinchDist: null as number | null,
  });

  useEffect(() => {
    preloadCharacterModel(outfit.modelUrl);
  }, [outfit.modelUrl]);

  const handleLoadStateChange = useCallback(
    (loading: boolean) => {
      if (!loading) onReady();
    },
    [onReady],
  );

  // Smooth camera orbit (mouse drag + mobile touch drag + scroll/pinch zoom)
  useEffect(() => {
    const dom = gl.domElement;

    const getPinchDistance = (touches: TouchList) => {
      if (touches.length < 2) return null;
      return Math.hypot(
        touches[0].clientX - touches[1].clientX,
        touches[0].clientY - touches[1].clientY,
      );
    };

    const onPointerMoveWindow = (e: PointerEvent) => {
      const rect = dom.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        camStateRef.current.pointerNdcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        camStateRef.current.pointerNdcY = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      }
      if (!started || !camStateRef.current.isDragging) return;
      const dx = e.clientX - camStateRef.current.lastX;
      camStateRef.current.lastX = e.clientX;
      camStateRef.current.yaw = THREE.MathUtils.clamp(
        camStateRef.current.yaw - dx * 0.005,
        -0.68,
        0.68,
      );
    };

    const onPointerDown = (e: PointerEvent) => {
      if (!started) return;
      camStateRef.current.isDragging = true;
      camStateRef.current.lastX = e.clientX;
    };

    const onPointerUp = () => {
      camStateRef.current.isDragging = false;
    };

    const onWheel = (e: WheelEvent) => {
      if (!started) return;
      camStateRef.current.zoomDist = THREE.MathUtils.clamp(
        camStateRef.current.zoomDist + e.deltaY * 0.0022,
        1.65,
        4.2,
      );
    };

    const onTouchStart = (e: TouchEvent) => {
      if (!started) return;
      if (e.touches.length === 2) {
        camStateRef.current.pinchDist = getPinchDistance(e.touches);
        camStateRef.current.isDragging = false;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!started) return;
      if (e.touches.length === 2 && camStateRef.current.pinchDist !== null) {
        const nextDist = getPinchDistance(e.touches);
        if (nextDist !== null) {
          const delta = camStateRef.current.pinchDist - nextDist;
          camStateRef.current.zoomDist = THREE.MathUtils.clamp(
            camStateRef.current.zoomDist + delta * 0.006,
            1.65,
            4.2,
          );
          camStateRef.current.pinchDist = nextDist;
        }
      }
    };

    const onTouchEnd = () => {
      camStateRef.current.pinchDist = null;
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMoveWindow);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: true });
    dom.addEventListener('touchstart', onTouchStart, { passive: true });
    dom.addEventListener('touchmove', onTouchMove, { passive: true });
    dom.addEventListener('touchend', onTouchEnd);

    return () => {
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMoveWindow);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      dom.removeEventListener('touchstart', onTouchStart);
      dom.removeEventListener('touchmove', onTouchMove);
      dom.removeEventListener('touchend', onTouchEnd);
    };
  }, [gl, started]);

  const shadowsEnabled = !isSoftwareGl;
  const shadowSize = isHighQuality ? 2048 : 1024;

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const cs = camStateRef.current;

    const aspect = size.width / Math.max(1, size.height);
    const portraitPad = aspect < 0.78 ? 0.95 : aspect < 1.0 ? 0.45 : 0;

    if (!started) {
      const swayX = Math.sin(t * 0.28) * 0.2;
      const swayY = Math.cos(t * 0.24) * 0.035;
      _camTargetPos.set(
        HEROINE_POS[0] + swayX,
        1.14 + swayY,
        HEROINE_POS[2] + 3.45 + portraitPad,
      );
      _camLookAt.set(HEROINE_POS[0], 0.92, HEROINE_POS[2]);
      camera.position.lerp(_camTargetPos, 1 - Math.exp(-3.2 * dt));
      camera.lookAt(_camLookAt);
      lookTargetRef.current.set(camera.position.x, camera.position.y + 0.35, camera.position.z);
      return;
    }

    const dist = cs.zoomDist + portraitPad;
    const yaw = HEROINE_BASE_YAW + cs.yaw + Math.sin(t * 0.25) * 0.022;
    const zoomRatio = THREE.MathUtils.clamp((dist - 1.65) / 2.55, 0, 1);
    const camHeight = THREE.MathUtils.lerp(1.44, 1.12, zoomRatio) + Math.sin(t * 0.36) * 0.012;
    const lookY = THREE.MathUtils.lerp(1.38, 0.9, zoomRatio);

    _camTargetPos.set(
      HEROINE_POS[0] + Math.sin(yaw) * dist,
      camHeight,
      HEROINE_POS[2] + Math.cos(yaw) * dist,
    );
    _camLookAt.set(HEROINE_POS[0], lookY, HEROINE_POS[2]);

    camera.position.lerp(_camTargetPos, 1 - Math.exp(-6.5 * dt));
    camera.lookAt(_camLookAt);

    const pointerOffsetX = cs.pointerNdcX * 0.85;
    const pointerOffsetY = cs.pointerNdcY * 0.42;
    lookTargetRef.current.set(
      camera.position.x + pointerOffsetX,
      THREE.MathUtils.clamp(1.56 + pointerOffsetY, 1.1, 2.05),
      camera.position.z,
    );
  });

  return (
    <>
      <StudioEnvironment />

      {/* Cinematic three-point indoor portrait lighting (warm key, cool twilight fill, soft rim) */}
      <CinematicKeyLight shadowsEnabled={shadowsEnabled} shadowSize={shadowSize} />
      <directionalLight
        position={[HEROINE_POS[0] - 3.0, 2.2, HEROINE_POS[2] + 2.2]}
        intensity={0.44}
        color="#9dbbe9"
      />
      <directionalLight
        position={[HEROINE_POS[0] - 1.1, 2.9, HEROINE_POS[2] - 2.6]}
        intensity={0.98}
        color="#f0c8ab"
      />

      {/* Completely upgraded smooth sculpted luxury salon */}
      <LuxurySalon shadowsEnabled={shadowsEnabled} isHighQuality={isHighQuality} />

      {/* Realistic rigged adult female heroine with physical skin/fabric/hair sheen */}
      <CharacterModel
        character={heroine}
        outfit={outfit}
        position={HEROINE_POS}
        rotationY={HEROINE_BASE_YAW}
        isTalking={isTalking}
        isInteractive={started}
        expression={expression}
        lookTarget={lookTargetRef.current}
        activeReaction={activeReaction}
        castShadow={shadowsEnabled}
        onZoneInteract={onZoneInteract}
        onLoadStateChange={handleLoadStateChange}
      />

      <TouchRipple point={ripplePoint} nonce={rippleNonce} />
      <AdaptiveQualityMonitor onDowngrade={onDowngradeQuality} />
    </>
  );
}

interface BoundaryProps {
  children: ReactNode;
  onFallback: () => void;
}

class SceneErrorBoundary extends Component<BoundaryProps, { hasError: boolean }> {
  public state = { hasError: false };
  public static getDerivedStateFromError() {
    return { hasError: true };
  }
  public componentDidCatch(_e: Error, _info: ErrorInfo) {
    this.props.onFallback();
  }
  public render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 bg-[#141118] flex items-center justify-center">
          <img
            src="/src/assets/images/scene_garden_dusk_1798375221713.jpg"
            alt="Luxury villa backdrop"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-45"
          />
        </div>
      );
    }
    return this.props.children;
  }
}

export interface InteractiveSceneProps {
  started: boolean;
  isTalking: boolean;
  expression: Expression;
  activeReaction: CharacterReaction | null;
  ripplePoint: [number, number, number] | null;
  rippleNonce: number;
  onZoneInteract: (hit: InteractionHit) => void;
  onReady: () => void;
}

export function InteractiveScene(props: InteractiveSceneProps) {
  const isSoftwareGl = useMemo(() => detectSoftwareGl(), []);
  const isMobile = useMemo(() => detectIsMobile(), []);
  const [contextLost, setContextLost] = useState(false);
  const [downgraded, setDowngraded] = useState(false);

  const isHighQuality = !isSoftwareGl && !downgraded;
  const maxDpr = isSoftwareGl ? 1 : downgraded ? 1.25 : isMobile ? 1.75 : 2;
  const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, maxDpr);

  const handleDowngrade = useCallback(() => {
    setDowngraded(true);
  }, []);

  if (contextLost) {
    return (
      <div
        className="fixed inset-0 flex flex-col items-center justify-center px-6 text-center"
        style={{ backgroundColor: '#141118', color: '#F6F2EE' }}
      >
        <p className="font-display text-3xl text-[#F6F2EE] mb-5">Restoring 3D scene…</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="min-h-[44px] px-7 py-2 bg-[#E2A89C] text-[#151218] text-xs font-medium tracking-[0.22em] uppercase rounded-sm"
        >
          Reload
        </button>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 w-full h-full z-0 touch-none select-none"
      style={{ backgroundColor: '#0f0e14' }}
    >
      <SceneErrorBoundary onFallback={props.onReady}>
        <Canvas
          style={{ background: '#0f0e14', display: 'block', width: '100%', height: '100%' }}
          shadows={isSoftwareGl ? false : 'soft'}
          dpr={dpr}
          camera={{
            fov: 38,
            near: 0.1,
            far: 80,
            position: [HEROINE_POS[0], 1.14, HEROINE_POS[2] + 3.45],
          }}
          gl={{
            antialias: !isSoftwareGl,
            alpha: false,
            powerPreference: 'high-performance',
            stencil: false,
          }}
          onCreated={({ gl }) => {
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.toneMappingExposure = 0.9;
            gl.outputColorSpace = THREE.SRGBColorSpace;
            gl.shadowMap.enabled = !isSoftwareGl;
            gl.shadowMap.type = THREE.PCFSoftShadowMap;
            gl.setClearColor('#0f0e14', 1);
            setGlobalMaxAnisotropy(gl.capabilities.getMaxAnisotropy());
            const canvas = gl.domElement;
            const handleLost = (e: Event) => {
              e.preventDefault();
              setContextLost(true);
            };
            const handleRestored = () => setContextLost(false);
            canvas.addEventListener('webglcontextlost', handleLost, false);
            canvas.addEventListener('webglcontextrestored', handleRestored, false);
          }}
        >
          <InnerInteractiveScene
            {...props}
            isSoftwareGl={isSoftwareGl}
            isHighQuality={isHighQuality}
            onDowngradeQuality={handleDowngrade}
          />
        </Canvas>
      </SceneErrorBoundary>
    </div>
  );
}
