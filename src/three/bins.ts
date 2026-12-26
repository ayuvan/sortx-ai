import * as THREE from 'three';
import { BIN_META, type WasteCategory } from '../data/wasteCatalog';
import {
  createBinLabelTexture,
  createContactShadowTexture,
  createPolymerBumpTexture,
} from './textures';

export interface SortingBinRig {
  category: WasteCategory;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  lidPivot: THREE.Group;
  mouthWorldCenter: THREE.Vector3;
  glowRing: THREE.Mesh;
  dispose: () => void;
}

/**
 * Builds a composite procedural 3D recycling bin grounded flush at y = 0.
 * Features a true recessed cavity so thrown waste items genuinely drop inside.
 */
export function buildSortingBin(
  category: WasteCategory,
  xPosition: number,
  maxAnisotropy: number,
  zPosition = -0.35,
  yaw = 0,
  uniformScale = 0.86
): SortingBinRig {
  const meta = BIN_META[category];
  const root = new THREE.Group();
  root.position.set(xPosition, 0, zPosition);
  root.rotation.y = yaw;
  root.scale.setScalar(uniformScale);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const bumpTex = createPolymerBumpTexture();
  const labelTex = createBinLabelTexture(category, maxAnisotropy);
  const shadowTex = createContactShadowTexture();

  const shellMat = new THREE.MeshStandardMaterial({
    color: meta.shellHex,
    roughness: category === 'special' ? 0.42 : 0.56,
    metalness: category === 'special' ? 0.32 : 0.12,
    bumpMap: bumpTex,
    bumpScale: 0.006,
  });

  const cavityMat = new THREE.MeshStandardMaterial({
    color: 0x0a0f0d,
    roughness: 0.92,
    metalness: 0.05,
  });

  const rimMat = new THREE.MeshPhysicalMaterial({
    color: category === 'special' ? 0xd4dce2 : 0xc2cbc6,
    roughness: 0.24,
    metalness: 0.88,
    clearcoat: 0.4,
  });

  const plinthMat = new THREE.MeshStandardMaterial({
    color: category === 'special' ? 0x111518 : 0x1f2825,
    roughness: 0.48,
    metalness: 0.6,
  });

  const lidMat = new THREE.MeshStandardMaterial({
    color: meta.lidHex,
    roughness: 0.36,
    metalness: category === 'special' ? 0.28 : 0.18,
    bumpMap: bumpTex,
    bumpScale: 0.004,
  });

  const labelMat = new THREE.MeshStandardMaterial({
    map: labelTex,
    roughness: 0.42,
    metalness: 0.08,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: meta.accentHex,
    roughness: 0.28,
    metalness: 0.25,
    emissive: new THREE.Color(meta.accentHex),
    emissiveIntensity: category === 'special' ? 0.38 : 0.28,
  });

  const w = 1.62;
  const d = 1.38;
  const wallT = 0.095;
  const baseH = 0.14;
  const binH = 1.92;

  // 1. Soft contact shadow disc on studio floor
  const shadowGeo = new THREE.PlaneGeometry(2.6, 2.3);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });
  const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.012;
  root.add(shadowDisc);

  // 2. Heavy plinth base
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.14, baseH, d + 0.14),
    plinthMat
  );
  plinth.position.y = baseH / 2;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  bodyGroup.add(plinth);

  // 3. Corner feet
  const footGeo = new THREE.CylinderGeometry(0.08, 0.09, 0.04, 16);
  const footCoords = [
    [-w / 2, -d / 2],
    [w / 2, -d / 2],
    [-w / 2, d / 2],
    [w / 2, d / 2],
  ];
  footCoords.forEach(([fx, fz]) => {
    const foot = new THREE.Mesh(footGeo, cavityMat);
    foot.position.set(fx, 0.02, fz);
    bodyGroup.add(foot);
  });

  // 4. Inner floor plate
  const innerFloor = new THREE.Mesh(
    new THREE.BoxGeometry(w - wallT * 1.6, 0.08, d - wallT * 1.6),
    cavityMat
  );
  innerFloor.position.y = baseH + 0.04;
  bodyGroup.add(innerFloor);

  // 5–8. Four hollow bin walls
  const frontWall = new THREE.Mesh(new THREE.BoxGeometry(w, binH, wallT), shellMat);
  frontWall.position.set(0, baseH + binH / 2, d / 2 - wallT / 2);
  frontWall.castShadow = true;
  frontWall.receiveShadow = true;
  bodyGroup.add(frontWall);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(w, binH, wallT), shellMat);
  backWall.position.set(0, baseH + binH / 2, -d / 2 + wallT / 2);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  bodyGroup.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, binH, d - wallT * 2), shellMat);
  leftWall.position.set(-w / 2 + wallT / 2, baseH + binH / 2, 0);
  leftWall.castShadow = true;
  leftWall.receiveShadow = true;
  bodyGroup.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, binH, d - wallT * 2), shellMat);
  rightWall.position.set(w / 2 - wallT / 2, baseH + binH / 2, 0);
  rightWall.castShadow = true;
  rightWall.receiveShadow = true;
  bodyGroup.add(rightWall);

  // 9. Dark interior liner sleeve
  const linerMat = new THREE.MeshStandardMaterial({
    color: 0x0b1210,
    roughness: 0.9,
    side: THREE.BackSide,
  });
  const liner = new THREE.Mesh(
    new THREE.BoxGeometry(w - wallT * 2.02, binH - 0.1, d - wallT * 2.02),
    linerMat
  );
  liner.position.y = baseH + binH / 2;
  bodyGroup.add(liner);

  // 10. Exterior vertical ribs
  const ribGeo = new THREE.BoxGeometry(0.036, binH * 0.72, 0.08);
  [-0.36, 0, 0.36].forEach((rz) => {
    const ribL = new THREE.Mesh(ribGeo, lidMat);
    ribL.position.set(-w / 2 - 0.015, baseH + binH * 0.45, rz);
    bodyGroup.add(ribL);

    const ribR = new THREE.Mesh(ribGeo, lidMat);
    ribR.position.set(w / 2 + 0.015, baseH + binH * 0.45, rz);
    bodyGroup.add(ribR);
  });

  // 11. Brushed metallic top rim collar
  const collarY = baseH + binH + 0.035;
  const collarH = 0.095;
  const collarOverhang = 0.05;
  const frontCollar = new THREE.Mesh(
    new THREE.BoxGeometry(w + collarOverhang * 2, collarH, wallT + collarOverhang),
    rimMat
  );
  frontCollar.position.set(0, collarY, d / 2 - wallT / 2 + collarOverhang * 0.4);
  frontCollar.castShadow = true;
  bodyGroup.add(frontCollar);

  const backCollar = new THREE.Mesh(
    new THREE.BoxGeometry(w + collarOverhang * 2, collarH, wallT + collarOverhang),
    rimMat
  );
  backCollar.position.set(0, collarY, -d / 2 + wallT / 2 - collarOverhang * 0.4);
  bodyGroup.add(backCollar);

  const leftCollar = new THREE.Mesh(
    new THREE.BoxGeometry(wallT + collarOverhang, collarH, d),
    rimMat
  );
  leftCollar.position.set(-w / 2 + wallT / 2 - collarOverhang * 0.4, collarY, 0);
  bodyGroup.add(leftCollar);

  const rightCollar = new THREE.Mesh(
    new THREE.BoxGeometry(wallT + collarOverhang, collarH, d),
    rimMat
  );
  rightCollar.position.set(w / 2 - wallT / 2 + collarOverhang * 0.4, collarY, 0);
  bodyGroup.add(rightCollar);

  // 12. Illuminated rim indicator bar
  const glowRing = new THREE.Mesh(
    new THREE.BoxGeometry(w - 0.16, 0.03, 0.038),
    accentMat
  );
  glowRing.position.set(0, collarY, d / 2 + 0.055);
  bodyGroup.add(glowRing);

  // 13. Front signboard
  const framePlate = new THREE.Mesh(
    new THREE.BoxGeometry(1.36, 1.36, 0.026),
    plinthMat
  );
  framePlate.position.set(0, baseH + binH * 0.5, d / 2 + 0.008);
  bodyGroup.add(framePlate);

  const labelPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(1.26, 1.26),
    labelMat
  );
  labelPlate.position.set(0, baseH + binH * 0.5, d / 2 + 0.024);
  bodyGroup.add(labelPlate);

  // 14. Rear hinge rod
  const hingeY = baseH + binH + 0.095;
  const hingeZ = -d / 2 + 0.02;
  const hingeRod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.036, w * 0.72, 16),
    rimMat
  );
  hingeRod.rotation.z = Math.PI / 2;
  hingeRod.position.set(0, hingeY, hingeZ);
  bodyGroup.add(hingeRod);

  // 15. Hinged Flip-Lid
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, hingeY, hingeZ);
  bodyGroup.add(lidPivot);

  const lidSlab = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.04, 0.085, d + 0.04),
    lidMat
  );
  lidSlab.position.set(0, 0.042, d / 2 - 0.01);
  lidSlab.castShadow = true;
  lidSlab.receiveShadow = true;
  lidPivot.add(lidSlab);

  const lidCrown = new THREE.Mesh(
    new THREE.BoxGeometry(w - 0.24, 0.07, d - 0.24),
    shellMat
  );
  lidCrown.position.set(0, 0.1, d / 2 - 0.01);
  lidCrown.castShadow = true;
  lidPivot.add(lidCrown);

  const handleBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.045, 0.09),
    rimMat
  );
  handleBar.position.set(0, 0.095, d - 0.14);
  lidPivot.add(handleBar);

  // Compute exact world center of the open bin mouth accounting for scale & placement
  const mouthWorldCenter = new THREE.Vector3(
    xPosition,
    (baseH + binH + 0.05) * uniformScale,
    zPosition
  );

  const dispose = () => {
    bumpTex.dispose();
    labelTex.dispose();
    shadowTex.dispose();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
  };

  return {
    category,
    root,
    bodyGroup,
    lidPivot,
    mouthWorldCenter,
    glowRing,
    dispose,
  };
}
