import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BIN_META, type WasteCategory, type WasteItem } from '../data/wasteCatalog';
import {
  computeCannonKickOffset,
  computeCannonRecoilFovOffset,
  computeLidAngle,
  computeSortingSpeedMultiplier,
  computeThrowPosition,
  dampFactor,
  getIdleTourState,
  stepGradualWind,
  type PaceMode,
  type Vec3,
} from '../utils/trajectoryMath';
import { buildSortingBin, type SortingBinRig } from './bins';
import { buildGardenEnvironment, type GardenEnvironment, type GardenTheme } from './gardenBackgrounds';
import { buildWasteItemMesh } from './wasteMeshes';
import { playBinDrop, playScanChime, playThrowWhoosh } from '../utils/soundFx';

export type AnimationPhase = 'idle' | 'spawning' | 'scanning' | 'throwing' | 'closing';

export interface StageStatus {
  phase: AnimationPhase;
  activeItem: WasteItem | null;
  queueLength: number;
  speedMultiplier: number;
  hasWarning: boolean;
  idleLabel?: string;
  binsVisible?: boolean;
}

interface SortingStageProps {
  pendingQueue: WasteItem[];
  onConsumeQueueBatch: (ids: string[]) => void;
  onItemSorted: (item: WasteItem) => void;
  onStatusChange: (status: StageStatus) => void;
  soundEnabled: boolean;
  paceMode: PaceMode;
  gardenTheme: GardenTheme;
  resetSignal: number;
}

interface ActiveParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

// Reusable module-scope scratch objects (zero per-frame GC allocation)
const _startPos: Vec3 = { x: 0, y: 0.72, z: 2.65 };
const _peakPos: Vec3 = { x: 0, y: 4.35, z: 1.1 };
const _endPos: Vec3 = { x: 0, y: 1.9, z: -0.35 };
const _dropPos: Vec3 = { x: 0, y: 1.0, z: -0.35 };
const _colorTmp = new THREE.Color();
const _desiredCamPos = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();
const _savedCamPos = new THREE.Vector3();

const SPAWN_DURATION = 0.3;
const SCAN_DURATION = 0.68;
const THROW_DURATION = 0.88;
const CLOSING_DURATION = 0.44;
const CANNON_RECOIL_DURATION = 0.48;
const BASE_FOV = 38;

export function SortingStage({
  pendingQueue,
  onConsumeQueueBatch,
  onItemSorted,
  onStatusChange,
  soundEnabled,
  paceMode,
  gardenTheme,
  resetSignal,
}: SortingStageProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const callbacksRef = useRef({
    onConsumeQueueBatch,
    onItemSorted,
    onStatusChange,
    soundEnabled,
    paceMode,
    gardenTheme,
  });
  callbacksRef.current = {
    onConsumeQueueBatch,
    onItemSorted,
    onStatusChange,
    soundEnabled,
    paceMode,
    gardenTheme,
  };

  const queueRef = useRef<WasteItem[]>([]);
  const wakeLoopRef = useRef<(() => void) | null>(null);
  const resetHandlerRef = useRef<(() => void) | null>(null);
  const swapGardenRef = useRef<((theme: GardenTheme) => void) | null>(null);

  useEffect(() => {
    swapGardenRef.current?.(gardenTheme);
  }, [gardenTheme]);

  useEffect(() => {
    if (pendingQueue.length > 0) {
      const consumedIds: string[] = [];
      for (const item of pendingQueue) {
        queueRef.current.push(item);
        consumedIds.push(item.id);
      }
      callbacksRef.current.onConsumeQueueBatch(consumedIds);
      wakeLoopRef.current?.();
    }
  }, [pendingQueue]);

  useEffect(() => {
    if (resetSignal > 0) {
      queueRef.current = [];
      resetHandlerRef.current?.();
    }
  }, [resetSignal]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = Math.max(320, mount.clientWidth);
    const height = Math.max(320, mount.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.16;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(renderer.domElement);
    renderer.domElement.setAttribute('data-testid', 'sorting-3d-canvas');
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

    const scene = new THREE.Scene();
    const bgColor = new THREE.Color(0xd6ecff);
    scene.background = bgColor;
    const fog = new THREE.FogExp2(0xd6ecff, 0.0115);
    scene.fog = fog;

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // Camera framed dynamically so all 4 bins (Special, Dry, Wet, Sanitary) stay visible on desktop and portrait mobile
    const getFramedZ = (aspect: number) =>
      aspect < 1.25 ? Math.min(23.5, 14.8 / Math.max(0.62, aspect)) : 11.9;
    const getFramedY = (aspect: number) => (aspect < 1.0 ? 5.25 : 4.45);
    const camera = new THREE.PerspectiveCamera(BASE_FOV, width / height, 0.1, 180);
    camera.position.set(0, getFramedY(width / height), getFramedZ(width / height));

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.05, 0.35);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 6.2;
    controls.maxDistance = 24.5;
    controls.minPolarAngle = 0.48;
    controls.maxPolarAngle = Math.PI * 0.47;
    controls.minAzimuthAngle = -0.95;
    controls.maxAzimuthAngle = 0.95;
    controls.update();

    let isUserDragging = false;
    let userOrbitCooldown = 0;
    const handleControlsStart = () => {
      isUserDragging = true;
      userOrbitCooldown = 2.6;
    };
    const handleControlsEnd = () => {
      isUserDragging = false;
      userOrbitCooldown = 2.2;
    };
    controls.addEventListener('start', handleControlsStart);
    controls.addEventListener('end', handleControlsEnd);

    // Outdoor sunlit hemisphere + key light driven smoothly by the active garden theme
    const hemiLight = new THREE.HemisphereLight(0xd4eeff, 0x61a636, 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4d9, 1.65);
    keyLight.position.set(18, 28, 14);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 65;
      keyLight.shadow.camera.left = -14;
      keyLight.shadow.camera.right = 14;
      keyLight.shadow.camera.top = 14;
      keyLight.shadow.camera.bottom = -10;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xd0e6fa, 0.65);
    rimLight.position.set(-10, 8, -12);
    scene.add(rimLight);

    // Build uploaded 3D pixelated garden background (Sakura Grove or Voxel Garden)
    const gardenLights = {
      hemiLight,
      sunLight: keyLight,
      fog,
      backgroundColor: bgColor,
    };
    let activeGarden: GardenEnvironment = buildGardenEnvironment(
      callbacksRef.current.gardenTheme,
      gardenLights,
      isSoftwareGl
    );
    scene.add(activeGarden.root);

    // Smoothly evolving randomized ambient controls (gradual wind + Day/Sunset drift)
    let currentWind = 0.65 + Math.random() * 0.7;
    let targetWind = currentWind + (Math.random() > 0.5 ? 0.55 : -0.35);
    targetWind = Math.max(0.35, Math.min(2.2, targetWind));
    let nextWindShiftAt = 6 + Math.random() * 6;

    let sunsetBlend = Math.random() > 0.65 ? 0.75 : 0.05;
    let targetSunsetBlend = sunsetBlend > 0.4 ? 0.0 : 1.0;
    let nextLightShiftAt = 14 + Math.random() * 10;
    let nightBlend = 0;
    let targetNightBlend = 0;

    // Idle garden tour & sorting rig reveal state
    let binsVisible = false;
    let rigReveal = 0;
    let idleReturnTimer = 0;
    let idleTourElapsed = 0;
    let lastTourStep = -1;
    let lastEmittedIdleLabel = getIdleTourState(activeGarden.theme, 0).label;

    // Wrap all 4 bins, floor guide tracks, and scanner pedestal so they hide cleanly during idle tours
    const sortingRigGroup = new THREE.Group();
    sortingRigGroup.visible = false;
    sortingRigGroup.position.y = -1.45;
    sortingRigGroup.scale.setScalar(0.88);
    scene.add(sortingRigGroup);

    swapGardenRef.current = (nextTheme: GardenTheme) => {
      if (activeGarden.theme === nextTheme) return;
      scene.remove(activeGarden.root);
      activeGarden.dispose();
      activeGarden = buildGardenEnvironment(nextTheme, gardenLights, isSoftwareGl);
      scene.add(activeGarden.root);
      idleTourElapsed = 0;
      lastTourStep = -1;
      nightBlend = 0;
      targetNightBlend = 0;
      if (nextTheme === 'sakura' && !binsVisible) {
        sunsetBlend = 0;
        targetSunsetBlend = 0;
      }
      lastEmittedIdleLabel = getIdleTourState(nextTheme, 0).label;
      activeGarden.update(0, 0.016, { wind: currentWind, sunsetBlend, nightBlend });
      if (!binsVisible && phase === 'idle') {
        emitStatus('idle', null, 1.0);
      }
      requestRender();
    };

    // Build all 4 bins on a clean semicircular arc (Black Special | Blue Dry | Green Wet | Red Sanitary)
    const specialBin = buildSortingBin('special', -3.38, maxAnisotropy, 0.08, 0.34, 0.86);
    const dryBin = buildSortingBin('dry', -1.16, maxAnisotropy, -0.58, 0.12, 0.86);
    const wetBin = buildSortingBin('wet', 1.16, maxAnisotropy, -0.58, -0.12, 0.86);
    const sanitaryBin = buildSortingBin('sanitary', 3.38, maxAnisotropy, 0.08, -0.34, 0.86);

    const bins: Record<WasteCategory, SortingBinRig> = {
      special: specialBin,
      dry: dryBin,
      wet: wetBin,
      sanitary: sanitaryBin,
    };

    Object.values(bins).forEach((rig) => {
      sortingRigGroup.add(rig.root);

      // Subtle floor guide track from pedestal toward each bin
      const dx = rig.mouthWorldCenter.x - _startPos.x;
      const dz = rig.mouthWorldCenter.z - _startPos.z;
      const dist = Math.max(0.8, Math.hypot(dx, dz) - 0.55);
      const trackMat = new THREE.MeshBasicMaterial({
        color: BIN_META[rig.category].accentHex,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      });
      const track = new THREE.Mesh(new THREE.PlaneGeometry(0.09, dist), trackMat);
      track.rotation.x = -Math.PI / 2;
      track.rotation.z = Math.atan2(dx, dz);
      track.position.set(
        (_startPos.x + rig.mouthWorldCenter.x) * 0.5,
        0.015,
        (_startPos.z + rig.mouthWorldCenter.z) * 0.5
      );
      sortingRigGroup.add(track);
    });

    // Foreground SORTX Staging Pedestal & Optical Scanner Arch
    const scannerGroup = new THREE.Group();
    scannerGroup.position.set(0, 0, _startPos.z);
    sortingRigGroup.add(scannerGroup);

    const pedestalBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.82, 0.94, 0.24, 32),
      new THREE.MeshStandardMaterial({ color: 0x1d2924, roughness: 0.42, metalness: 0.65 })
    );
    pedestalBase.position.y = 0.12;
    pedestalBase.receiveShadow = true;
    scannerGroup.add(pedestalBase);

    const pedestalTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.66, 0.74, 0.12, 32),
      new THREE.MeshPhysicalMaterial({ color: 0x263830, roughness: 0.28, metalness: 0.4, clearcoat: 0.5 })
    );
    pedestalTop.position.y = 0.29;
    scannerGroup.add(pedestalTop);

    const pedestalRingMat = new THREE.MeshStandardMaterial({
      color: 0x6ea68c,
      emissive: 0x2fa36e,
      emissiveIntensity: 0.35,
      roughness: 0.25,
      metalness: 0.6,
    });
    const pedestalRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.025, 10, 40),
      pedestalRingMat
    );
    pedestalRing.rotation.x = Math.PI / 2;
    pedestalRing.position.y = 0.355;
    scannerGroup.add(pedestalRing);

    const archMat = new THREE.MeshStandardMaterial({
      color: 0x9aa8a1,
      roughness: 0.32,
      metalness: 0.82,
    });
    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.02, 0, 0),
      new THREE.Vector3(-0.92, 0.85, 0),
      new THREE.Vector3(-0.55, 1.18, 0),
      new THREE.Vector3(0, 1.24, 0),
      new THREE.Vector3(0.55, 1.18, 0),
      new THREE.Vector3(0.92, 0.85, 0),
      new THREE.Vector3(1.02, 0, 0),
    ]);
    const archMesh = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 32, 0.036, 12, false), archMat);
    archMesh.position.z = -0.18;
    scannerGroup.add(archMesh);

    const flangeGeo = new THREE.CylinderGeometry(0.11, 0.14, 0.09, 20);
    const flangeMat = new THREE.MeshStandardMaterial({ color: 0x24312c, roughness: 0.42, metalness: 0.72 });
    const leftFlange = new THREE.Mesh(flangeGeo, flangeMat);
    leftFlange.position.set(-1.02, 0.045, -0.18);
    scannerGroup.add(leftFlange);
    const rightFlange = new THREE.Mesh(flangeGeo, flangeMat);
    rightFlange.position.set(1.02, 0.045, -0.18);
    scannerGroup.add(rightFlange);

    const sensorPod = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.09, 0.2),
      new THREE.MeshStandardMaterial({ color: 0x1a2420, roughness: 0.36, metalness: 0.72 })
    );
    sensorPod.position.set(0, 1.21, -0.18);
    scannerGroup.add(sensorPod);

    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x4ca2df,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const beamMesh = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.24, 24, 1, true), beamMat);
    beamMesh.position.set(0, 0.86, -0.05);
    scannerGroup.add(beamMesh);

    const arcLineMat = new THREE.LineBasicMaterial({
      color: 0x4ca2df,
      transparent: true,
      opacity: 0,
    });
    const arcGeo = new THREE.BufferGeometry();
    const arcPositions = new Float32Array(25 * 3);
    arcGeo.setAttribute('position', new THREE.BufferAttribute(arcPositions, 3));
    const arcLine = new THREE.Line(arcGeo, arcLineMat);
    scene.add(arcLine);

    const particleGeo = new THREE.BoxGeometry(0.085, 0.085, 0.085);
    const particles: ActiveParticle[] = [];

    function spawnBurst(origin: THREE.Vector3, hexColor: number) {
      for (let i = 0; i < 16; i++) {
        const mat = new THREE.MeshBasicMaterial({
          color: hexColor,
          transparent: true,
          opacity: 0.95,
        });
        const mesh = new THREE.Mesh(particleGeo, mat);
        mesh.position.copy(origin);
        mesh.position.y += 0.15;
        const angle = (i / 16) * Math.PI * 2 + Math.random() * 0.3;
        const speed = 1.4 + Math.random() * 1.9;
        const vel = new THREE.Vector3(
          Math.cos(angle) * speed,
          2.1 + Math.random() * 1.9,
          Math.sin(angle) * speed
        );
        scene.add(mesh);
        particles.push({ mesh, vel, life: 0, maxLife: 0.58 + Math.random() * 0.28 });
      }
    }

    function updateArcGeometry(target: THREE.Vector3) {
      const attr = arcGeo.attributes.position as THREE.BufferAttribute;
      _peakPos.x = target.x * 0.5;
      _peakPos.y = 4.25;
      _peakPos.z = (_startPos.z + target.z) * 0.5 + 0.3;
      _endPos.x = target.x;
      _endPos.y = target.y + 0.12;
      _endPos.z = target.z;
      for (let i = 0; i <= 24; i++) {
        const p = computeThrowPosition(i / 24, _startPos, _peakPos, _endPos);
        attr.setXYZ(i, p.x, p.y, p.z);
      }
      attr.needsUpdate = true;
    }

    // State machine variables
    let phase: AnimationPhase = 'idle';
    let phaseElapsed = 0;
    let activeItem: WasteItem | null = null;
    let activeMesh: THREE.Group | null = null;
    let rampStreak = 0;
    let lastReportedSpeed = 0;
    let cannonRecoilTime = -1;
    let muzzleFlash = 0;
    let currentTargetBinX = 0;
    let currentTargetBinZ = -0.35;

    const bounceState: Record<WasteCategory, { y: number; vel: number }> = {
      dry: { y: 0, vel: 0 },
      wet: { y: 0, vel: 0 },
      sanitary: { y: 0, vel: 0 },
      special: { y: 0, vel: 0 },
    };
    let soundPlayedForPhase = false;
    let droppedAlready = false;

    function itemHasWarning(item: WasteItem | null): boolean {
      return Boolean(item?.warning && item.warning.trim().length > 0);
    }

    function clearActiveMesh() {
      if (activeMesh) {
        scene.remove(activeMesh);
        activeMesh.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry.dispose();
            if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
            else obj.material.dispose();
          }
        });
        activeMesh = null;
      }
    }

    function emitStatus(nextPhase: AnimationPhase, item: WasteItem | null, speed: number) {
      lastReportedSpeed = speed;
      callbacksRef.current.onStatusChange({
        phase: nextPhase,
        activeItem: item,
        queueLength: queueRef.current.length,
        speedMultiplier: speed,
        hasWarning: itemHasWarning(item),
        idleLabel: lastEmittedIdleLabel || undefined,
        binsVisible,
      });
    }

    resetHandlerRef.current = () => {
      clearActiveMesh();
      activeItem = null;
      phase = 'idle';
      phaseElapsed = 0;
      rampStreak = 0;
      cannonRecoilTime = -1;
      muzzleFlash = 0;
      binsVisible = false;
      rigReveal = 0;
      idleReturnTimer = 0;
      idleTourElapsed = 0;
      lastTourStep = -1;
      targetNightBlend = 0;
      if (activeGarden.theme === 'sakura') {
        sunsetBlend = 0;
        targetSunsetBlend = 0;
      }
      lastEmittedIdleLabel = getIdleTourState(activeGarden.theme, 0).label;
      sortingRigGroup.visible = false;
      sortingRigGroup.position.y = -1.45;
      sortingRigGroup.scale.setScalar(0.88);
      camera.fov = BASE_FOV;
      camera.updateProjectionMatrix();
      Object.values(bins).forEach((rig) => {
        rig.lidPivot.rotation.x = 0;
        const glowMat = rig.glowRing.material as THREE.MeshStandardMaterial;
        glowMat.emissiveIntensity = rig.category === 'special' ? 0.38 : 0.28;
      });
      beamMat.opacity = 0;
      arcLineMat.opacity = 0;
      pedestalRingMat.emissiveIntensity = 0.35;
      emitStatus('idle', null, 1.0);
      requestRender();
    };

    function startNextItem() {
      const next = queueRef.current.shift();
      if (!next) {
        phase = 'idle';
        activeItem = null;
        rampStreak = 0;
        idleReturnTimer = 4.5;
        beamMat.opacity = 0;
        arcLineMat.opacity = 0;
        pedestalRingMat.color.setHex(0x6ea68c);
        pedestalRingMat.emissive.setHex(0x2fa36e);
        pedestalRingMat.emissiveIntensity = 0.35;
        emitStatus('idle', null, 1.0);
        return;
      }

      const wasHidden = !binsVisible;
      binsVisible = true;
      sortingRigGroup.visible = true;
      idleReturnTimer = 0;
      targetNightBlend = 0;
      if (wasHidden) {
        // Pull back smoothly from distant tour viewpoints toward the classic sorting framing
        const aspect = camera.aspect;
        const homeY = getFramedY(aspect);
        const homeZ = getFramedZ(aspect);
        if (camera.position.distanceTo(_desiredCamPos.set(0, homeY, homeZ)) > 16 || camera.position.z < 6) {
          camera.position.set(0, homeY * 1.15, homeZ * 1.18);
          controls.target.set(0, 1.05, 0.35);
          camera.lookAt(controls.target);
        }
        userOrbitCooldown = 0;
        isUserDragging = false;
      }

      clearActiveMesh();
      activeItem = next;
      activeMesh = buildWasteItemMesh(next);
      activeMesh.position.set(_startPos.x, _startPos.y, _startPos.z);
      activeMesh.scale.setScalar(0.05);
      scene.add(activeMesh);

      const targetCategory: WasteCategory = bins[next.category] ? next.category : 'dry';
      const targetMouth = bins[targetCategory].mouthWorldCenter;
      currentTargetBinX = targetMouth.x;
      currentTargetBinZ = targetMouth.z;

      const accentHex = BIN_META[targetCategory]?.accentHex ?? 0x4ca2df;
      beamMat.color.setHex(accentHex);
      arcLineMat.color.setHex(accentHex);
      pedestalRingMat.color.setHex(accentHex);
      pedestalRingMat.emissive.setHex(accentHex);

      phase = 'spawning';
      phaseElapsed = 0;
      soundPlayedForPhase = false;
      droppedAlready = false;

      const startSpeed = computeSortingSpeedMultiplier(
        rampStreak,
        itemHasWarning(next),
        callbacksRef.current.paceMode
      );
      emitStatus('spawning', next, startSpeed);
    }

    function updateCameraChoreography(dt: number): boolean {
      if (userOrbitCooldown > 0) {
        userOrbitCooldown = Math.max(0, userOrbitCooldown - dt);
      }
      if (isUserDragging || userOrbitCooldown > 0) {
        return false;
      }

      // Idle showcase tour when bins are hidden (Sakura Day/Night 2.5s views, Voxel 6s Walk/Orbit)
      if (phase === 'idle' && !binsVisible) {
        idleTourElapsed += dt;
        const tour = getIdleTourState(activeGarden.theme, idleTourElapsed);
        const t = tour.localElapsed;
        const snapped = tour.stepIndex !== lastTourStep;
        lastTourStep = tour.stepIndex;

        if (activeGarden.theme === 'sakura') {
          targetNightBlend = tour.isNight ? 1 : 0;
          targetSunsetBlend = 0;
          if (tour.view === 'pathway') {
            const z = 22 - t * 3.2;
            _desiredCamPos.set(Math.sin(t * 0.8) * 0.45, 2.5 + Math.sin(t * 1.2) * 0.1, z);
            _desiredTarget.set(Math.sin(t * 0.5) * 0.6, 2.5, z - 16);
          } else if (tour.view === 'hilltop') {
            const angle = 0.5 + t * 0.22;
            _desiredCamPos.set(
              Math.sin(angle) * 24,
              13 + Math.sin(t * 0.5) * 0.8,
              Math.cos(angle) * 24 - 10
            );
            _desiredTarget.set(0, 3.2, -14);
          } else {
            // Lantern close-up drift framing the glowing foreground right lantern (5.65, 3.9, 6.2)
            _desiredCamPos.set(
              2.0 + Math.sin(t * 0.7) * 0.45,
              3.8 + Math.cos(t * 0.9) * 0.14,
              12.6 - t * 0.35
            );
            _desiredTarget.set(5.65, 3.9, 6.2);
          }
        } else {
          targetNightBlend = 0;
          if (tour.view === 'walk') {
            const z = 22 - t * 1.9;
            _desiredCamPos.set(Math.sin(t * 0.65) * 0.45, 2.45 + Math.sin(t * 1.1) * 0.12, z);
            _desiredTarget.set(Math.sin(t * 0.45) * 0.7, 2.6, z - 16);
          } else {
            const angle = 0.35 + t * 0.22;
            _desiredCamPos.set(
              Math.sin(angle) * 26,
              12 + Math.sin(t * 0.5) * 1.1,
              Math.cos(angle) * 26 - 8
            );
            _desiredTarget.set(0, 3.0, -8);
          }
        }

        if (snapped) {
          camera.position.copy(_desiredCamPos);
          controls.target.copy(_desiredTarget);
        } else {
          const tourAlpha = dampFactor(6.5, dt);
          camera.position.lerp(_desiredCamPos, tourAlpha);
          controls.target.lerp(_desiredTarget, tourAlpha);
        }
        camera.lookAt(controls.target);

        if (tour.label !== lastEmittedIdleLabel) {
          lastEmittedIdleLabel = tour.label;
          emitStatus('idle', null, 1.0);
        }
        return true;
      }

      const aspect = camera.aspect;
      const homeY = getFramedY(aspect);
      const homeZ = getFramedZ(aspect);

      if (phase === 'idle') {
        _desiredTarget.set(0, 1.05, 0.35);
        _desiredCamPos.set(0, homeY, homeZ);
      } else if (phase === 'spawning' || phase === 'scanning') {
        // Zoom in noticeably toward the staging pedestal where items scan and launch
        _desiredTarget.set(0, 0.96, 1.55);
        _desiredCamPos.set(0, homeY * 0.85, homeZ * 0.81);
      } else if (phase === 'throwing') {
        // Pan the view/background smoothly so the destination bin glides to the center
        _desiredTarget.set(currentTargetBinX * 0.86, 1.24, currentTargetBinZ * 0.45);
        _desiredCamPos.set(currentTargetBinX * 0.54, homeY * 0.89, homeZ * 0.83);
      } else {
        // Hold centered on the receiving bin as the lid closes and particles clear
        _desiredTarget.set(currentTargetBinX * 0.82, 1.16, currentTargetBinZ * 0.5);
        _desiredCamPos.set(currentTargetBinX * 0.48, homeY * 0.92, homeZ * 0.86);
      }

      const alpha = dampFactor(phase === 'idle' ? 3.2 : 4.8, dt);
      controls.target.lerp(_desiredTarget, alpha);
      camera.position.lerp(_desiredCamPos, alpha);

      const posDist = camera.position.distanceTo(_desiredCamPos);
      const targetDist = controls.target.distanceTo(_desiredTarget);
      return posDist > 0.015 || targetDist > 0.015;
    }

    function advanceSimulation(dt: number): boolean {
      let needsMoreFrames = false;

      if (muzzleFlash > 0) {
        muzzleFlash = Math.max(0, muzzleFlash - dt * 5.2);
        pedestalRingMat.emissiveIntensity = 0.35 + muzzleFlash * 2.2;
        needsMoreFrames = true;
      }

      if (cannonRecoilTime >= 0) {
        cannonRecoilTime += dt;
        const rt = Math.min(1, cannonRecoilTime / CANNON_RECOIL_DURATION);
        if (rt >= 1) {
          cannonRecoilTime = -1;
          camera.fov = BASE_FOV;
          camera.updateProjectionMatrix();
        } else {
          camera.fov = BASE_FOV + computeCannonRecoilFovOffset(rt);
          camera.updateProjectionMatrix();
          needsMoreFrames = true;
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          scene.remove(p.mesh);
          (p.mesh.material as THREE.Material).dispose();
          particles.splice(i, 1);
          continue;
        }
        needsMoreFrames = true;
        p.vel.y -= 9.5 * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        p.mesh.rotation.x += dt * 5;
        p.mesh.rotation.y += dt * 4;
        const ratio = 1 - p.life / p.maxLife;
        p.mesh.scale.setScalar(Math.max(0.05, ratio));
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = ratio;
      }

      const springK = 190;
      const springC = 14;
      (Object.keys(bins) as WasteCategory[]).forEach((cat) => {
        const st = bounceState[cat];
        const rig = bins[cat];
        if (Math.abs(st.y) > 0.001 || Math.abs(st.vel) > 0.001) {
          const acc = -springK * st.y - springC * st.vel;
          st.vel += acc * dt;
          st.y += st.vel * dt;
          rig.bodyGroup.scale.set(1 - st.y * 0.16, 1 + st.y * 0.24, 1 - st.y * 0.16);
          needsMoreFrames = true;
        } else {
          rig.bodyGroup.scale.set(1, 1, 1);
        }
      });

      if (phase === 'idle' && queueRef.current.length > 0) {
        startNextItem();
      } else if (phase === 'idle' && binsVisible && idleReturnTimer > 0) {
        idleReturnTimer -= dt;
        if (idleReturnTimer <= 0) {
          binsVisible = false;
          idleTourElapsed = 0;
          lastTourStep = -1;
          lastEmittedIdleLabel = getIdleTourState(activeGarden.theme, 0).label;
          emitStatus('idle', null, 1.0);
        }
      }

      // Smoothly reveal or tuck away the 4-bin sorting rig
      const targetReveal = binsVisible ? 1 : 0;
      if (Math.abs(rigReveal - targetReveal) > 0.002) {
        const step = dt * 2.8;
        rigReveal =
          rigReveal < targetReveal
            ? Math.min(targetReveal, rigReveal + step)
            : Math.max(targetReveal, rigReveal - step);
        const eased = 1 - Math.pow(1 - rigReveal, 3);
        sortingRigGroup.position.y = -(1 - eased) * 1.45;
        sortingRigGroup.scale.setScalar(0.88 + eased * 0.12);
        needsMoreFrames = true;
      }
      sortingRigGroup.visible = rigReveal > 0.01 || binsVisible;

      const camMoving = updateCameraChoreography(dt);
      if (camMoving) needsMoreFrames = true;

      if (phase === 'idle' || !activeItem) {
        return needsMoreFrames;
      }

      if (phase !== 'closing' && !activeMesh) {
        startNextItem();
        return true;
      }

      needsMoreFrames = true;

      const hasWarning = itemHasWarning(activeItem);
      const speedMult = computeSortingSpeedMultiplier(
        rampStreak,
        hasWarning,
        callbacksRef.current.paceMode
      );
      if (Math.abs(speedMult - lastReportedSpeed) > 0.04) {
        emitStatus(phase, activeItem, speedMult);
      }

      phaseElapsed += dt;

      const targetCategory: WasteCategory = bins[activeItem.category] ? activeItem.category : 'dry';
      const targetBin = bins[targetCategory];
      const targetMouth = targetBin.mouthWorldCenter;
      const accentHex = BIN_META[targetCategory].accentHex;
      const spinSign = targetMouth.x < 0 ? 1 : -1;

      if (phase === 'spawning' && activeMesh) {
        const t = Math.min(1, (phaseElapsed * speedMult) / SPAWN_DURATION);
        const eased = 1 - Math.pow(1 - t, 3);
        activeMesh.scale.setScalar(0.05 + eased * 1.1);
        activeMesh.position.y = _startPos.y + Math.sin(t * Math.PI) * 0.16;
        activeMesh.rotation.y += dt * 1.8 * speedMult;

        if (t >= 1) {
          phase = 'scanning';
          phaseElapsed = 0;
          soundPlayedForPhase = false;
          emitStatus('scanning', activeItem, speedMult);
        }
      } else if (phase === 'scanning' && activeMesh) {
        const t = Math.min(1, (phaseElapsed * speedMult) / SCAN_DURATION);
        if (!soundPlayedForPhase) {
          soundPlayedForPhase = true;
          playScanChime(callbacksRef.current.soundEnabled, targetCategory);
        }
        activeMesh.rotation.y += dt * 3.2 * speedMult;
        activeMesh.position.y = _startPos.y + 0.1 + Math.sin(t * Math.PI * 2) * 0.06;

        beamMat.opacity = 0.24 + Math.sin(t * Math.PI) * 0.28;
        beamMesh.position.y = 0.92 + Math.sin(t * Math.PI * 3) * 0.14;
        beamMesh.rotation.y += dt * 2.5 * speedMult;

        updateArcGeometry(targetMouth);
        arcLineMat.opacity = t > 0.4 ? (t - 0.4) * 0.85 : 0;

        if (t >= 1) {
          phase = 'throwing';
          phaseElapsed = 0;
          soundPlayedForPhase = false;
          beamMat.opacity = 0;
          // Trigger cannon POV zoom-in/out jerk & muzzle pulse right on launch!
          cannonRecoilTime = 0;
          muzzleFlash = 1.0;
          emitStatus('throwing', activeItem, speedMult);
        }
      } else if (phase === 'throwing' && activeMesh) {
        const t = Math.min(1, (phaseElapsed * speedMult) / THROW_DURATION);
        if (!soundPlayedForPhase) {
          soundPlayedForPhase = true;
          playThrowWhoosh(callbacksRef.current.soundEnabled);
        }

        _peakPos.x = targetMouth.x * 0.5;
        _peakPos.y = 4.25;
        _peakPos.z = (_startPos.z + targetMouth.z) * 0.5 + 0.3;
        _endPos.x = targetMouth.x;
        _endPos.y = targetMouth.y + 0.12;
        _endPos.z = targetMouth.z;

        if (t < 0.84) {
          const arcT = t / 0.84;
          const pos = computeThrowPosition(arcT, _startPos, _peakPos, _endPos);
          activeMesh.position.set(pos.x, pos.y, pos.z);
          activeMesh.scale.setScalar(1.15 - arcT * 0.18);
        } else {
          const dropT = (t - 0.84) / 0.16;
          _dropPos.x = targetMouth.x;
          _dropPos.y = targetMouth.y - 0.88;
          _dropPos.z = targetMouth.z;
          activeMesh.position.set(
            targetMouth.x,
            THREE.MathUtils.lerp(_endPos.y, _dropPos.y, dropT),
            targetMouth.z
          );
          activeMesh.scale.setScalar(Math.max(0.25, 0.97 * (1 - dropT * 0.68)));
        }

        activeMesh.rotation.x += dt * 7.2 * speedMult;
        activeMesh.rotation.z += dt * (5.6 * spinSign) * speedMult;

        const lidT = Math.min(1, t / 0.45);
        targetBin.lidPivot.rotation.x = -computeLidAngle('opening', lidT);

        const glowMat = targetBin.glowRing.material as THREE.MeshStandardMaterial;
        glowMat.emissiveIntensity = 0.28 + Math.sin(t * Math.PI) * 1.45;

        arcLineMat.opacity = Math.max(0, 0.52 * (1 - t * 1.35));

        if (t >= 1) {
          if (!droppedAlready) {
            droppedAlready = true;
            spawnBurst(targetMouth, accentHex);
            playBinDrop(callbacksRef.current.soundEnabled, targetCategory);
            bounceState[targetCategory].vel = -2.4;
            const sortedItem = activeItem;
            clearActiveMesh();
            callbacksRef.current.onItemSorted(sortedItem);
          }
          phase = 'closing';
          phaseElapsed = 0;
          emitStatus('closing', activeItem, speedMult);
        }
      } else if (phase === 'closing') {
        const t = Math.min(1, (phaseElapsed * speedMult) / CLOSING_DURATION);
        targetBin.lidPivot.rotation.x = -computeLidAngle('closing', t);
        const glowMat = targetBin.glowRing.material as THREE.MeshStandardMaterial;
        const idleGlow = targetCategory === 'special' ? 0.38 : 0.28;
        glowMat.emissiveIntensity = THREE.MathUtils.lerp(1.2, idleGlow, t);

        if (t >= 1) {
          targetBin.lidPivot.rotation.x = 0;
          glowMat.emissiveIntensity = idleGlow;
          // After a warning item, reset ramp streak so sorting resumes slowly and accelerates again
          if (hasWarning) {
            rampStreak = 0;
          } else {
            rampStreak += 1;
          }
          startNextItem();
        }
      }

      _colorTmp.setHex(accentHex);
      return needsMoreFrames;
    }

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastTime = performance.now();
    let totalElapsed = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const now = performance.now();
        const dt = Math.min(0.09, Math.max(0.016, (now - lastTime) / 1000));
        lastTime = now;
        totalElapsed += dt;

        // Randomized automatic controls:
        // Wind increases/decreases gradually toward a new random target (never discrete jumps).
        if (totalElapsed >= nextWindShiftAt) {
          targetWind = Number((0.35 + Math.random() * 1.95).toFixed(2));
          nextWindShiftAt = totalElapsed + 7 + Math.random() * 7;
        }
        currentWind = stepGradualWind(currentWind, targetWind, dt, 0.14);

        // Theme lighting: keep Sakura Day/Night crisp during idle tour; gentle random drift otherwise.
        if (activeGarden.theme === 'sakura' && !binsVisible && phase === 'idle') {
          sunsetBlend = stepGradualWind(sunsetBlend, 0, dt, 1.5);
          nightBlend = stepGradualWind(nightBlend, targetNightBlend, dt, 1.35);
        } else {
          if (totalElapsed >= nextLightShiftAt) {
            targetSunsetBlend = Math.random() > 0.5 ? 1.0 : 0.0;
            nextLightShiftAt = totalElapsed + 16 + Math.random() * 12;
          }
          sunsetBlend = stepGradualWind(sunsetBlend, targetSunsetBlend, dt, 0.055);
          nightBlend = stepGradualWind(nightBlend, 0, dt, 1.6);
        }

        activeGarden.update(totalElapsed, dt, { wind: currentWind, sunsetBlend, nightBlend });

        const isIdleTourActive =
          phase === 'idle' && !binsVisible && !isUserDragging && userOrbitCooldown <= 0;
        if (!isIdleTourActive) {
          controls.update();
        }
        advanceSimulation(dt);

        // Apply transient cannon kick offset strictly around render so OrbitControls never drifts
        const hasKick = cannonRecoilTime >= 0 && cannonRecoilTime < CANNON_RECOIL_DURATION;
        if (hasKick) {
          const rt = Math.min(1, cannonRecoilTime / CANNON_RECOIL_DURATION);
          const kick = computeCannonKickOffset(rt);
          const shakeX = Math.sin(rt * Math.PI * 6) * (1 - rt) * 0.085;
          _savedCamPos.copy(camera.position);
          camera.position.x += shakeX;
          camera.position.y += kick * 0.36;
          camera.position.z += kick * 1.15;
          camera.lookAt(controls.target);
        }

        renderer.render(scene, camera);

        if (hasKick) {
          camera.position.copy(_savedCamPos);
          camera.lookAt(controls.target);
        }

        const done = () => {
          renderBusy = false;
          if (disposed) return;
          // Continuous gentle loop keeps petals, pollen, clouds, hanging baskets, and swaying grass alive
          requestRender();
        };

        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    wakeLoopRef.current = () => {
      lastTime = performance.now();
      requestRender();
    };

    const handleControlsChange = () => {
      requestRender();
    };
    controls.addEventListener('change', handleControlsChange);

    const handleResize = () => {
      if (!mount || disposed) return;
      const w = Math.max(320, mount.clientWidth);
      const h = Math.max(320, mount.clientHeight);
      camera.aspect = w / h;
      camera.position.z = Math.max(camera.position.z, getFramedZ(w / h));
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', handleResize);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    emitStatus('idle', null, 1.0);
    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      controls.removeEventListener('change', handleControlsChange);
      controls.removeEventListener('start', handleControlsStart);
      controls.removeEventListener('end', handleControlsEnd);
      controls.dispose();
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      clearActiveMesh();
      activeGarden.dispose();
      Object.values(bins).forEach((rig) => rig.dispose());
      envTex.dispose();
      particleGeo.dispose();
      arcGeo.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentElement === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div ref={mountRef} className="w-full h-full relative" />;
}
