import * as THREE from 'three';

export type GardenTheme = 'sakura' | 'voxel';

export interface GardenThemeState {
  wind: number;
  sunsetBlend: number;
  nightBlend?: number;
}

export interface GardenEnvironment {
  theme: GardenTheme;
  label: string;
  root: THREE.Group;
  update: (elapsed: number, dt: number, state: GardenThemeState) => void;
  dispose: () => void;
}

export interface GardenLights {
  hemiLight: THREE.HemisphereLight;
  sunLight: THREE.DirectionalLight;
  fog: THREE.FogExp2;
  backgroundColor: THREE.Color;
}

function hash2D(x: number, y: number, seed = 1): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

function createPixelTexture(
  drawFn: (ctx: CanvasRenderingContext2D, size: number) => void,
  size = 16,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  drawFn(ctx, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestMipmapLinearFilter;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.needsUpdate = true;
  return texture;
}

function createSkyDome(
  topHex: number,
  midHex: number,
  bottomHex: number
): {
  mesh: THREE.Mesh;
  uniforms: {
    topColor: { value: THREE.Color };
    midColor: { value: THREE.Color };
    bottomColor: { value: THREE.Color };
  };
} {
  const uniforms = {
    topColor: { value: new THREE.Color(topHex) },
    midColor: { value: new THREE.Color(midHex) },
    bottomColor: { value: new THREE.Color(bottomHex) },
  };
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(125, 28, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: `
        varying vec3 vWorldPosition;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPosition = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 bottomColor;
        varying vec3 vWorldPosition;
        void main() {
          float h = normalize(vWorldPosition).y;
          vec3 col = mix(bottomColor, midColor, smoothstep(-0.08, 0.24, h));
          col = mix(col, topColor, smoothstep(0.24, 0.85, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  return { mesh, uniforms };
}

function buildVoxelClouds(disposables: {
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
}): THREE.Group {
  const cloudGroup = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
    transparent: true,
    opacity: 0.92,
  });
  disposables.materials.push(cloudMat);

  for (let c = 0; c < 12; c++) {
    const cluster = new THREE.Group();
    const parts = 3 + Math.floor(Math.random() * 4);
    for (let p = 0; p < parts; p++) {
      const geo = new THREE.BoxGeometry(5 + Math.random() * 5, 1.4, 4 + Math.random() * 3.5);
      disposables.geometries.push(geo);
      const slab = new THREE.Mesh(geo, cloudMat);
      slab.position.set((p - parts / 2) * 3.6, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 2.2);
      cluster.add(slab);
    }
    cluster.position.set(
      (Math.random() - 0.5) * 130,
      20 + Math.random() * 14,
      -58 + Math.random() * 90
    );
    cloudGroup.add(cluster);
  }
  return cloudGroup;
}

function disposeBag(
  root: THREE.Group,
  textures: THREE.Texture[],
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[]
) {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
      if (obj.geometry) obj.geometry.dispose();
      if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
      else if (obj.material) obj.material.dispose();
    }
  });
  textures.forEach((t) => t.dispose());
  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
}

/**
 * Builds the uploaded 3D Pixelated Sakura Grove adapted around the 4-bin sorting stage.
 * Keeps the central plaza (x in [-5.2, 5.2], z in [-3.5, 4.8]) flat & clear for the bins & pedestal.
 */
function buildSakuraGarden(lights: GardenLights, isSoftwareGl: boolean): GardenEnvironment {
  const root = new THREE.Group();
  const textures: THREE.Texture[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackTex = (t: THREE.CanvasTexture) => {
    textures.push(t);
    return t;
  };
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Procedural pixel-art textures (faithful to uploaded sakura HTML)
  const tileTex = trackTex(
    createPixelTexture((ctx, s) => {
      ctx.fillStyle = '#edf0f4';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          const r = hash2D(x, y, 11);
          if (r < 0.2) ctx.fillStyle = '#d9dfe6';
          else if (r < 0.5) ctx.fillStyle = '#f6f8fa';
          else ctx.fillStyle = '#e6ebf0';
          ctx.fillRect(x, y, 1, 1);
        }
      }
      ctx.fillStyle = 'rgba(140, 150, 165, 0.45)';
      ctx.fillRect(0, s - 1, s, 1);
      ctx.fillRect(s - 1, 0, 1, s);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.fillRect(0, 0, s, 1);
      ctx.fillRect(0, 0, 1, s);
    })
  );

  const curbTex = trackTex(
    createPixelTexture((ctx, s) => {
      ctx.fillStyle = '#cfd6de';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          const r = hash2D(x, y, 22);
          ctx.fillStyle = r < 0.35 ? '#bec7d1' : r < 0.7 ? '#d7dde4' : '#e4e9ee';
          ctx.fillRect(x, y, 1, 1);
        }
      }
      ctx.fillStyle = 'rgba(90, 100, 115, 0.35)';
      ctx.fillRect(0, s - 1, s, 1);
    })
  );

  const woodTex = trackTex(
    createPixelTexture((ctx, s) => {
      const browns = ['#3b2416', '#4a2e1c', '#593822', '#2e1b10'];
      for (let x = 0; x < s; x++) {
        const colShift = hash2D(x, 0, 33);
        for (let y = 0; y < s; y++) {
          const r = hash2D(x, y, 34) * 0.6 + colShift * 0.4;
          ctx.fillStyle = browns[Math.min(3, Math.floor(r * 4))];
          ctx.fillRect(x, y, 1, 1);
        }
      }
    })
  );

  const lanternFaceTex = trackTex(
    createPixelTexture((ctx, s) => {
      ctx.fillStyle = '#3b2416';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#5a3823';
      ctx.fillRect(1, 1, s - 2, s - 2);
      for (let y = 2; y < s - 2; y++) {
        for (let x = 2; x < s - 2; x++) {
          const dist = Math.hypot(x - s / 2 + 0.5, y - s / 2 + 0.5) / (s * 0.45);
          if (dist < 0.45) ctx.fillStyle = '#fffdf0';
          else if (dist < 0.8) ctx.fillStyle = '#ffefc2';
          else ctx.fillStyle = '#f5d996';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    })
  );

  const dirtGrassSideTex = trackTex(
    createPixelTexture((ctx, s) => {
      const dirts = ['#6e4729', '#5c3a21', '#7d5231', '#4f311b'];
      const grasses = ['#5cb02d', '#4f9c24', '#6ec439', '#458a1f'];
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          const grassDepth = 3 + Math.floor(hash2D(x, 0, 55) * 3);
          if (y < grassDepth) {
            ctx.fillStyle = grasses[Math.floor(hash2D(x, y, 56) * grasses.length)];
          } else {
            ctx.fillStyle = dirts[Math.floor(hash2D(x, y, 57) * dirts.length)];
          }
          ctx.fillRect(x, y, 1, 1);
        }
      }
    })
  );

  const grassTopTex = trackTex(
    createPixelTexture(
      (ctx, s) => {
        const grasses = ['#64bd31', '#58ad28', '#73cc3d', '#4e9c22'];
        for (let y = 0; y < s; y++) {
          for (let x = 0; x < s; x++) {
            ctx.fillStyle = grasses[Math.floor(hash2D(x, y, 66) * grasses.length)];
            ctx.fillRect(x, y, 1, 1);
          }
        }
      },
      16,
      40,
      40
    )
  );

  const grassBlockTopTex = trackTex(
    createPixelTexture((ctx, s) => {
      const grasses = ['#64bd31', '#58ad28', '#73cc3d', '#4e9c22'];
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          ctx.fillStyle = grasses[Math.floor(hash2D(x, y, 66) * grasses.length)];
          ctx.fillRect(x, y, 1, 1);
        }
      }
    })
  );

  const sakuraTex = trackTex(
    createPixelTexture((ctx, s) => {
      const pinks = ['#ffc7de', '#ffa3c9', '#ff80b5', '#ffe0ee', '#f26ba2', '#e85893'];
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          if (hash2D(x, y, 77) > 0.12) {
            ctx.fillStyle = pinks[Math.floor(hash2D(x, y, 78) * pinks.length)];
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    })
  );

  const { mesh: skyMesh, uniforms: skyUniforms } = createSkyDome(0x3a8ee6, 0x88ccff, 0xeaf5ff);
  root.add(skyMesh);

  const unitBox = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const dummy = new THREE.Object3D();
  const colorTemp = new THREE.Color();

  const tileMat = trackMat(new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.78, metalness: 0.04 }));
  const curbMat = trackMat(new THREE.MeshStandardMaterial({ map: curbTex, roughness: 0.84, metalness: 0.03 }));
  const woodMat = trackMat(new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.88 }));
  const lanternGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: lanternFaceTex,
      emissive: new THREE.Color(0xffdfa0),
      emissiveIntensity: 0.55,
      roughness: 0.4,
    })
  );
  const dirtGrassMats = [
    trackMat(new THREE.MeshStandardMaterial({ map: dirtGrassSideTex, roughness: 0.92 })),
    trackMat(new THREE.MeshStandardMaterial({ map: dirtGrassSideTex, roughness: 0.92 })),
    trackMat(new THREE.MeshStandardMaterial({ map: grassBlockTopTex, roughness: 0.95 })),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.95 })),
    trackMat(new THREE.MeshStandardMaterial({ map: dirtGrassSideTex, roughness: 0.92 })),
    trackMat(new THREE.MeshStandardMaterial({ map: dirtGrassSideTex, roughness: 0.92 })),
  ];
  const sakuraMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: sakuraTex,
      alphaTest: 0.25,
      side: THREE.DoubleSide,
      roughness: 0.82,
    })
  );

  const addMatrix = (list: THREE.Matrix4[], x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
    dummy.position.set(x, y, z);
    dummy.scale.set(sx, sy, sz);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    list.push(dummy.matrix.clone());
  };

  const buildInstanced = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material | THREE.Material[],
    matrices: THREE.Matrix4[],
    receiveShadow = true,
    castShadow = false,
    colors: number[] | null = null
  ) => {
    const mesh = new THREE.InstancedMesh(geo, mat, matrices.length);
    matrices.forEach((m, i) => {
      mesh.setMatrixAt(i, m);
      if (colors) {
        colorTemp.setHex(colors[i]);
        mesh.setColorAt(i, colorTemp);
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = castShadow && !isSoftwareGl;
    mesh.receiveShadow = receiveShadow;
    root.add(mesh);
    return mesh;
  };

  // Base grass ground slightly beneath bins (y = -0.05)
  const ground = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(210, 210)),
    trackMat(new THREE.MeshStandardMaterial({ map: grassTopTex, roughness: 0.95 }))
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.05;
  ground.receiveShadow = true;
  root.add(ground);

  // Tiled stone walkway + wider plaza cleanly underneath the 4 bins & pedestal
  const pathMatrices: THREE.Matrix4[] = [];
  const curbMatrices: THREE.Matrix4[] = [];
  for (let z = -52; z <= 22; z += 1) {
    const inPlaza = z >= -3 && z <= 4;
    const xLimit = inPlaza ? 4 : 3;
    for (let x = -xLimit; x <= xLimit; x += 1) {
      addMatrix(pathMatrices, x, -0.04, z, 0.99, 0.08, 0.99);
    }
    if (!inPlaza) {
      addMatrix(curbMatrices, -3.7, 0.08, z, 0.45, 0.24, 1.0);
      addMatrix(curbMatrices, 3.7, 0.08, z, 0.45, 0.24, 1.0);
    } else {
      addMatrix(curbMatrices, -4.75, 0.08, z, 0.45, 0.24, 1.0);
      addMatrix(curbMatrices, 4.75, 0.08, z, 0.45, 0.24, 1.0);
    }
  }
  buildInstanced(unitBox, tileMat, pathMatrices, true, false);
  buildInstanced(unitBox, curbMat, curbMatrices, true, true);

  // Traditional wooden lanterns lining the avenue (kept clear of the bin plaza)
  const lanternPostMatrices: THREE.Matrix4[] = [];
  const lanternBaseMatrices: THREE.Matrix4[] = [];
  const lanternHeadMatrices: THREE.Matrix4[] = [];
  const lanternLights: THREE.PointLight[] = [];
  const lanternZPositions = [-44, -34, -24, -14, -5.2, 6.2];
  lanternZPositions.forEach((lz, i) => {
    const lxAbs = Math.abs(lz) < 8 ? 5.65 : 4.6;
    [-lxAbs, lxAbs].forEach((lx) => {
      addMatrix(lanternBaseMatrices, lx, 0.3, lz, 0.86, 0.65, 0.86);
      addMatrix(lanternPostMatrices, lx, 0.8, lz, 0.52, 0.28, 0.52);
      addMatrix(lanternPostMatrices, lx, 2.25, lz, 0.28, 2.7, 0.28);
      addMatrix(lanternHeadMatrices, lx, 3.9, lz, 0.78, 0.82, 0.78);
      addMatrix(lanternPostMatrices, lx, 4.45, lz, 1.02, 0.28, 1.02);
      addMatrix(lanternPostMatrices, lx, 4.68, lz, 0.45, 0.22, 0.45);
      if (i % 2 === 1 && !isSoftwareGl) {
        const pl = new THREE.PointLight(0xffcb7a, 0.28, 12);
        pl.position.set(lx, 3.9, lz);
        root.add(pl);
        lanternLights.push(pl);
      }
    });
  });
  buildInstanced(unitBox, woodMat, lanternPostMatrices, true, true);
  buildInstanced(unitBox, lanternGlowMat, lanternBaseMatrices, true, false);
  buildInstanced(unitBox, lanternGlowMat, lanternHeadMatrices, false, false);

  // Terraced grassy hills framing both sides
  const terrainMatrices: THREE.Matrix4[] = [];
  const terrainHeightMap = new Map<string, number>();
  for (let z = -50; z <= 22; z += 1) {
    for (let x = -28; x <= 28; x += 1) {
      const absX = Math.abs(x);
      if (absX < 7) continue;
      const baseHill = Math.max(0, (absX - 7) * 0.28);
      const wave =
        Math.sin(z * 0.08 + (x > 0 ? 1.0 : 2.5)) * 1.7 +
        Math.cos(x * 0.14 - z * 0.06) * 1.3;
      const h = Math.max(0, Math.floor(baseHill + wave));
      if (h > 0) {
        for (let y = 0; y < h; y++) {
          if (y === h - 1 || y >= h - 2 || absX === 7 || absX === 8) {
            addMatrix(terrainMatrices, x, y + 0.45, z);
          }
        }
        terrainHeightMap.set(`${x},${z}`, h);
      }
    }
  }
  buildInstanced(unitBox, dirtGrassMats, terrainMatrices, true, false);

  // Voxel Sakura trees flanking the avenue & crowning hills
  const trunkMatrices: THREE.Matrix4[] = [];
  const canopyMatrices: THREE.Matrix4[] = [];
  const canopyColors: number[] = [];
  const sakuraPalette = [0xffffff, 0xffe0ef, 0xffc2de, 0xffa8d0, 0xf7b2d9];

  const placeSakuraTree = (tx: number, tz: number, baseY: number, scale = 1) => {
    const trunkHeight = Math.floor((4 + Math.random() * 1.8) * scale);
    for (let y = 0; y < trunkHeight; y++) {
      addMatrix(trunkMatrices, tx, baseY + y + 0.45, tz, 0.92, 1.0, 0.92);
    }
    const cy = baseY + trunkHeight;
    const layers = [
      { dy: -1, r: 2.1 },
      { dy: 0, r: 2.7 },
      { dy: 1, r: 2.3 },
      { dy: 2, r: 1.4 },
      { dy: 3, r: 0.7 },
    ];
    layers.forEach((layer) => {
      const ri = Math.ceil(layer.r);
      for (let dx = -ri; dx <= ri; dx++) {
        for (let dz = -ri; dz <= ri; dz++) {
          const dist = Math.hypot(dx, dz);
          if (dist <= layer.r + (Math.random() * 0.35 - 0.15)) {
            if (Math.abs(dx) === ri && Math.abs(dz) === ri && Math.random() > 0.35) continue;
            addMatrix(canopyMatrices, tx + dx, cy + layer.dy + 0.45, tz + dz, 1.01, 1.01, 1.01);
            canopyColors.push(sakuraPalette[Math.floor(Math.random() * sakuraPalette.length)]);
          }
        }
      }
    });
  };

  [-42, -33, -24, -15, -7, 2].forEach((z) => {
    const xOff = Math.abs(z) < 9 ? 9.5 : 8.5;
    [-xOff, xOff].forEach((x) => {
      const by = terrainHeightMap.get(`${Math.round(x)},${Math.round(z)}`) || 0;
      placeSakuraTree(x, z, by, 1.0);
    });
  });

  for (let i = 0; i < 16; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const tx = side * Math.round(13 + Math.random() * 11);
    const tz = Math.round(-44 + Math.random() * 54);
    const by = terrainHeightMap.get(`${tx},${tz}`) || 0;
    placeSakuraTree(tx, tz, by, 0.9 + Math.random() * 0.3);
  }
  placeSakuraTree(0, -44, 0, 1.45);

  buildInstanced(unitBox, woodMat, trunkMatrices, true, true);
  buildInstanced(unitBox, sakuraMat, canopyMatrices, true, true, canopyColors);

  // Swaying grass blades (custom wind shader)
  const grassCount = isSoftwareGl ? 1800 : 7500;
  const bladeGeo = trackGeo(new THREE.ConeGeometry(0.11, 0.72, 3));
  bladeGeo.translate(0, 0.36, 0);
  const grassUniforms = { uTime: { value: 0 }, uWind: { value: 1.0 } };
  const grassMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: grassUniforms,
      side: THREE.DoubleSide,
      vertexShader: `
        uniform float uTime;
        uniform float uWind;
        varying float vH;
        varying vec3 vCol;
        void main() {
          vH = clamp(position.y / 0.72, 0.0, 1.0);
          vCol = instanceColor;
          vec4 wp = instanceMatrix * vec4(position, 1.0);
          float sway = sin(uTime * 2.1 + wp.x * 0.28 + wp.z * 0.22) * 0.14;
          wp.x += sway * vH * vH * uWind;
          wp.z += sway * 0.45 * vH * vH * uWind;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        varying float vH;
        varying vec3 vCol;
        void main() {
          gl_FragColor = vec4(mix(vCol * 0.65, vCol * 1.25, vH), 1.0);
        }
      `,
    })
  );
  const grassMesh = new THREE.InstancedMesh(bladeGeo, grassMat, grassCount);
  const grassPalette = [0x4ba320, 0x5cb828, 0x6dcc33, 0x428f1c];
  let gIdx = 0;
  for (let i = 0; i < grassCount; i++) {
    const gx = (Math.random() - 0.5) * 56;
    const gz = -48 + Math.random() * 68;
    if (Math.abs(gx) < 5.3 && gz > -52 && gz < 22) continue;
    const ty = terrainHeightMap.get(`${Math.round(gx)},${Math.round(gz)}`) || 0;
    dummy.position.set(gx, ty - 0.04, gz);
    dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
    dummy.scale.set(0.85, 0.65 + Math.random() * 0.85, 0.85);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(gIdx, dummy.matrix);
    colorTemp.setHex(grassPalette[Math.floor(Math.random() * grassPalette.length)]);
    grassMesh.setColorAt(gIdx, colorTemp);
    gIdx++;
  }
  grassMesh.count = gIdx;
  grassMesh.instanceMatrix.needsUpdate = true;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  root.add(grassMesh);

  // Scattered fallen pink petals
  const groundPetalMatrices: THREE.Matrix4[] = [];
  const groundPetalColors: number[] = [];
  for (let i = 0; i < (isSoftwareGl ? 160 : 480); i++) {
    const px = (Math.random() - 0.5) * 44;
    const pz = -46 + Math.random() * 66;
    const inCenter = Math.abs(px) < 4.5 && pz > -3.5 && pz < 4.5;
    const py = inCenter || Math.abs(px) < 3.8 ? 0.02 : (terrainHeightMap.get(`${Math.round(px)},${Math.round(pz)}`) || 0) + 0.01;
    dummy.position.set(px, py, pz);
    dummy.rotation.set(-Math.PI / 2, 0, Math.random() * Math.PI);
    const ps = 0.65 + Math.random() * 0.55;
    dummy.scale.set(ps, ps, 1);
    dummy.updateMatrix();
    groundPetalMatrices.push(dummy.matrix.clone());
    groundPetalColors.push([0xffb3d1, 0xffd1e3, 0xff8fbd][Math.floor(Math.random() * 3)]);
  }
  buildInstanced(
    trackGeo(new THREE.PlaneGeometry(0.24, 0.16)),
    trackMat(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })),
    groundPetalMatrices,
    false,
    false,
    groundPetalColors
  );

  // Falling & fluttering sakura petals
  const fallingCount = isSoftwareGl ? 140 : 360;
  const fallingGeo = trackGeo(new THREE.PlaneGeometry(0.2, 0.13));
  const fallingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffc0da,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
    })
  );
  const fallingPetals = new THREE.InstancedMesh(fallingGeo, fallingMat, fallingCount);
  const petalData = Array.from({ length: fallingCount }, () => ({
    x: (Math.random() - 0.5) * 48,
    y: Math.random() * 16,
    z: -42 + Math.random() * 58,
    speedY: 0.65 + Math.random() * 0.85,
    phase: Math.random() * Math.PI * 2,
    rotSpeedX: (Math.random() - 0.5) * 2.5,
    rotSpeedZ: (Math.random() - 0.5) * 2.5,
  }));
  root.add(fallingPetals);

  const cloudGroup = buildVoxelClouds({ geometries, materials });
  root.add(cloudGroup);

  // Subtle night starfield dome for Sakura Night mode
  const starCount = isSoftwareGl ? 160 : 380;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(0.18 + Math.random() * 0.82); // upper hemisphere above horizon
    const r = 108 + Math.random() * 10;
    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = r * Math.cos(phi);
    starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = trackGeo(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = trackMat(
    new THREE.PointsMaterial({
      color: 0xeaf2ff,
      size: 0.72,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
  );
  const stars = new THREE.Points(starGeo, starMat);
  root.add(stars);

  // Day <-> Sunset <-> Night interpolation scratch colors
  const cDayTop = new THREE.Color(0x3a8ee6);
  const cDayMid = new THREE.Color(0x88ccff);
  const cDayBot = new THREE.Color(0xeaf5ff);
  const cDayFog = new THREE.Color(0xd6ecff);
  const cDaySun = new THREE.Color(0xfff4d9);
  const cDayHemiSky = new THREE.Color(0xd4eeff);
  const cDayHemiGnd = new THREE.Color(0x61a636);

  const cSetTop = new THREE.Color(0x4a4e8c);
  const cSetMid = new THREE.Color(0xe88b7a);
  const cSetBot = new THREE.Color(0xffd2a6);
  const cSetFog = new THREE.Color(0xf2bda0);
  const cSetSun = new THREE.Color(0xffa76b);
  const cSetHemiSky = new THREE.Color(0xffc9a8);
  const cSetHemiGnd = new THREE.Color(0x4d382c);

  const cNightTop = new THREE.Color(0x070d21);
  const cNightMid = new THREE.Color(0x132145);
  const cNightBot = new THREE.Color(0x213157);
  const cNightFog = new THREE.Color(0x14203d);
  const cNightSun = new THREE.Color(0xbcd3ff);
  const cNightHemiSky = new THREE.Color(0x3e588f);
  const cNightHemiGnd = new THREE.Color(0x1d2b24);

  return {
    theme: 'sakura',
    label: 'Sakura Grove',
    root,
    update(elapsed, dt, state) {
      const wind = state.wind;
      const s = Math.max(0, Math.min(1, state.sunsetBlend));
      const n = Math.max(0, Math.min(1, state.nightBlend ?? 0));

      grassUniforms.uTime.value = elapsed;
      grassUniforms.uWind.value = wind;

      // Smooth Day <-> Sunset, then blend cleanly into Night mode when n > 0
      skyUniforms.topColor.value.copy(cDayTop).lerp(cSetTop, s).lerp(cNightTop, n);
      skyUniforms.midColor.value.copy(cDayMid).lerp(cSetMid, s).lerp(cNightMid, n);
      skyUniforms.bottomColor.value.copy(cDayBot).lerp(cSetBot, s).lerp(cNightBot, n);
      lights.fog.color.copy(cDayFog).lerp(cSetFog, s).lerp(cNightFog, n);
      lights.fog.density = THREE.MathUtils.lerp(0.0115, 0.0155, n);
      lights.backgroundColor.copy(lights.fog.color);

      lights.sunLight.color.copy(cDaySun).lerp(cSetSun, s).lerp(cNightSun, n);
      const daySunsetIntensity = THREE.MathUtils.lerp(1.65, 1.32, s);
      lights.sunLight.intensity = THREE.MathUtils.lerp(daySunsetIntensity, 0.62, n);
      lights.sunLight.position.set(
        THREE.MathUtils.lerp(THREE.MathUtils.lerp(18, 28, s), -14, n),
        THREE.MathUtils.lerp(THREE.MathUtils.lerp(28, 12, s), 24, n),
        THREE.MathUtils.lerp(THREE.MathUtils.lerp(14, -14, s), -18, n)
      );

      lights.hemiLight.color.copy(cDayHemiSky).lerp(cSetHemiSky, s).lerp(cNightHemiSky, n);
      lights.hemiLight.groundColor.copy(cDayHemiGnd).lerp(cSetHemiGnd, s).lerp(cNightHemiGnd, n);
      lights.hemiLight.intensity = THREE.MathUtils.lerp(
        THREE.MathUtils.lerp(0.95, 0.72, s),
        0.54,
        n
      );

      // Wooden lanterns glow bright warm amber at Sunset and especially at Night
      const baseLanternGlow = THREE.MathUtils.lerp(0.55, 1.35, s);
      lanternGlowMat.emissiveIntensity = THREE.MathUtils.lerp(baseLanternGlow, 2.05, n);
      const baseLanternLight = THREE.MathUtils.lerp(0.22, 0.95, s);
      lanternLights.forEach((pl) => {
        pl.intensity = THREE.MathUtils.lerp(baseLanternLight, 2.2, n);
      });

      // Fade stars in smoothly at Night
      starMat.opacity = n * 0.92;

      // Animate falling petals
      for (let i = 0; i < fallingCount; i++) {
        const p = petalData[i];
        p.y -= p.speedY * dt * wind;
        p.x += Math.sin(elapsed * 1.1 + p.phase) * 0.65 * dt * wind + 0.22 * dt * wind;
        p.z += Math.cos(elapsed * 0.9 + p.phase) * 0.32 * dt * wind;
        if (p.y < 0.08) {
          p.y = 14 + Math.random() * 4;
          p.x = (Math.random() - 0.5) * 48;
          p.z = -42 + Math.random() * 58;
        }
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(elapsed * p.rotSpeedX, p.phase, elapsed * p.rotSpeedZ);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        fallingPetals.setMatrixAt(i, dummy.matrix);
      }
      fallingPetals.instanceMatrix.needsUpdate = true;

      // Drift clouds slowly with wind
      cloudGroup.children.forEach((cloud, i) => {
        cloud.position.x += (0.35 + (i % 3) * 0.12) * dt * wind;
        if (cloud.position.x > 70) cloud.position.x = -70;
      });
    },
    dispose() {
      disposeBag(root, textures, geometries, materials);
    },
  };
}

/**
 * Builds the uploaded 3D Pixelated Voxel Garden Pergola adapted around the 4-bin sorting stage.
 * Leaves the central bin plaza (z in [-5, 9]) open so the camera always has a clean view of the bins.
 */
function buildVoxelGarden(lights: GardenLights, isSoftwareGl: boolean): GardenEnvironment {
  const root = new THREE.Group();
  const textures: THREE.Texture[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackTex = (t: THREE.CanvasTexture) => {
    textures.push(t);
    return t;
  };
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const stoneTex = trackTex(
    createPixelTexture((ctx, s) => {
      ctx.fillStyle = '#e5e9ee';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          const r = hash2D(x, y, 10);
          if (r < 0.25) ctx.fillStyle = '#d3dae2';
          else if (r < 0.45) ctx.fillStyle = '#f2f5f8';
          else if (r < 0.65) ctx.fillStyle = '#dde3ea';
          else ctx.fillStyle = '#e9edf2';
          ctx.fillRect(x, y, 1, 1);
        }
      }
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.fillRect(0, 0, s, 1);
      ctx.fillRect(0, 0, 1, s);
      ctx.fillStyle = 'rgba(130,145,160,0.45)';
      ctx.fillRect(0, s - 1, s, 1);
      ctx.fillRect(s - 1, 0, 1, s);
      ctx.fillStyle = 'rgba(150,162,175,0.35)';
      ctx.fillRect(0, Math.floor(s / 2), s, 1);
      ctx.fillRect(Math.floor(s / 2), 0, 1, Math.floor(s / 2));
    })
  );

  const pathTex = trackTex(
    createPixelTexture((ctx, s) => {
      ctx.fillStyle = '#eef2f6';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          const r = hash2D(x, y, 22);
          if (r < 0.2) ctx.fillStyle = '#dce3ea';
          else if (r < 0.45) ctx.fillStyle = '#f8fafc';
          else ctx.fillStyle = '#e6ecf2';
          ctx.fillRect(x, y, 1, 1);
        }
      }
      ctx.fillStyle = 'rgba(120,135,150,0.35)';
      ctx.fillRect(0, s - 1, s, 1);
      ctx.fillRect(s - 1, 0, 1, s);
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.fillRect(0, 0, s, 1);
      ctx.fillRect(0, 0, 1, s);
    })
  );

  const leafTex = trackTex(
    createPixelTexture((ctx, s) => {
      const greens = ['#3a6e1f', '#4e8f26', '#65a82e', '#7ec23b', '#2d5717'];
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          if (hash2D(x, y, 33) > 0.14) {
            ctx.fillStyle = greens[Math.floor(hash2D(x, y, 44) * greens.length)];
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    })
  );

  const vineTex = trackTex(
    createPixelTexture((ctx, s) => {
      ctx.clearRect(0, 0, s, s);
      const greens = ['#3a731c', '#539926', '#6db832', '#2b5913'];
      for (let x = 1; x < s - 1; x += 2) {
        const len = Math.floor(s * (0.55 + hash2D(x, 0, 55) * 0.45));
        for (let y = 0; y < len; y++) {
          if (hash2D(x, y, 66) > 0.22) {
            ctx.fillStyle = greens[Math.floor(hash2D(x, y, 77) * greens.length)];
            ctx.fillRect(x, y, 2, 1);
          }
        }
      }
    })
  );

  const groundTex = trackTex(
    createPixelTexture(
      (ctx, s) => {
        const greens = ['#59a828', '#4d9622', '#66b830', '#488c1e'];
        for (let y = 0; y < s; y++) {
          for (let x = 0; x < s; x++) {
            ctx.fillStyle = greens[Math.floor(hash2D(x, y, 88) * greens.length)];
            ctx.fillRect(x, y, 1, 1);
          }
        }
      },
      16,
      44,
      44
    )
  );

  const { mesh: skyMesh, uniforms: skyUniforms } = createSkyDome(0x3a92eb, 0x88ccff, 0xeaf7ff);
  root.add(skyMesh);

  const unitBox = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const dummy = new THREE.Object3D();
  const colorTemp = new THREE.Color();

  const stoneMat = trackMat(new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.78, metalness: 0.05 }));
  const pathMat = trackMat(new THREE.MeshStandardMaterial({ map: pathTex, roughness: 0.72, metalness: 0.04 }));
  const leafMat = trackMat(
    new THREE.MeshStandardMaterial({ map: leafTex, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.85 })
  );
  const leafSolidMat = trackMat(new THREE.MeshStandardMaterial({ map: leafTex, color: 0xdff5c6, roughness: 0.85 }));
  const vineMat = trackMat(
    new THREE.MeshStandardMaterial({ map: vineTex, alphaTest: 0.25, side: THREE.DoubleSide, roughness: 0.9 })
  );

  const ground = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(210, 210)),
    trackMat(new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.95 }))
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.05;
  ground.receiveShadow = true;
  root.add(ground);

  const stoneMatrices: THREE.Matrix4[] = [];
  const pathMatrices: THREE.Matrix4[] = [];
  const leafMatrices: THREE.Matrix4[] = [];
  const addBlock = (arr: THREE.Matrix4[], x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
    dummy.position.set(x, y, z);
    dummy.scale.set(sx, sy, sz);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    arr.push(dummy.matrix.clone());
  };

  // Central paved walkway & widened plaza for the 4 bins
  for (let z = -46; z <= 20; z += 1) {
    const inPlaza = z >= -3 && z <= 4;
    const xLimit = inPlaza ? 4 : 2;
    for (let x = -xLimit; x <= xLimit; x += 1) {
      addBlock(pathMatrices, x, -0.04, z, 0.99, 0.08, 0.99);
    }
    const curbX = inPlaza ? 4.65 : 2.65;
    addBlock(stoneMatrices, -curbX, 0.08, z, 0.35, 0.22, 1);
    addBlock(stoneMatrices, curbX, 0.08, z, 0.35, 0.22, 1);
  }

  // Symmetrical white stone pergola arches behind the bins (framing them beautifully!)
  const archZPositions = [-40, -32, -24, -16, -8];
  const hangingBaskets: Array<{ pivot: THREE.Group; phase: number }> = [];

  archZPositions.forEach((az, idx) => {
    for (let y = 0.5; y <= 6.5; y += 1) {
      addBlock(stoneMatrices, -5, y, az);
      addBlock(stoneMatrices, 5, y, az);
    }
    addBlock(stoneMatrices, -5, 0.5, az, 1.4, 1, 1.4);
    addBlock(stoneMatrices, 5, 0.5, az, 1.4, 1, 1.4);
    addBlock(stoneMatrices, -4, 7.5, az);
    addBlock(stoneMatrices, 4, 7.5, az);
    addBlock(stoneMatrices, -3, 8.5, az);
    addBlock(stoneMatrices, 3, 8.5, az);
    addBlock(stoneMatrices, -2, 9.2, az);
    addBlock(stoneMatrices, 2, 9.2, az);
    addBlock(stoneMatrices, -1, 9.5, az);
    addBlock(stoneMatrices, 0, 9.5, az);
    addBlock(stoneMatrices, 1, 9.5, az);

    for (let y = 1; y <= 6; y++) {
      if (hash2D(idx, y, 1) > 0.25)
        addBlock(leafMatrices, -5 + (hash2D(idx, y, 2) > 0.5 ? 0.65 : -0.65), y, az + (hash2D(idx, y, 3) - 0.5) * 0.6, 0.7, 0.9, 0.7);
      if (hash2D(idx, y, 4) > 0.25)
        addBlock(leafMatrices, 5 + (hash2D(idx, y, 5) > 0.5 ? 0.65 : -0.65), y, az + (hash2D(idx, y, 6) - 0.5) * 0.6, 0.7, 0.9, 0.7);
    }
    [-4, -3, -2, 0, 2, 3, 4].forEach((lx) => {
      if (hash2D(idx, lx, 12) > 0.2) {
        const ly = Math.abs(lx) === 4 ? 8.3 : Math.abs(lx) === 3 ? 9.3 : 10.1;
        addBlock(leafMatrices, lx, ly, az, 1.05, 0.85, 1.05);
      }
    });

    [-3.4, 3.4].forEach((bx, side) => {
      const basketPivot = new THREE.Group();
      basketPivot.position.set(bx, 7.2, az);
      const chain = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 2.2, 0.12)), leafSolidMat);
      chain.position.y = -1.1;
      basketPivot.add(chain);
      const b1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 0.95, 1.15)), leafMat);
      b1.position.y = -2.4;
      basketPivot.add(b1);
      const accentColor = [0xff5b7f, 0xffd93d, 0xb366ff][Math.floor(hash2D(idx, side, 99) * 3)];
      const flowerAccent = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.28, 0.28, 0.28)),
        trackMat(new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.6 }))
      );
      flowerAccent.position.set(0.4, -2.1, 0.45);
      basketPivot.add(flowerAccent);
      root.add(basketPivot);
      hangingBaskets.push({ pivot: basketPivot, phase: idx * 1.1 + side * 2.0 });
    });

    [-2.2, -1.0, 1.0, 2.2].forEach((vx, vi) => {
      if (hash2D(idx, vi, 30) > 0.35) {
        const vLen = 1.6 + hash2D(idx, vi, 31) * 1.8;
        const vineMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.9, vLen)), vineMat);
        vineMesh.position.set(vx, 8.8 - vLen / 2, az + 0.55);
        root.add(vineMesh);
      }
    });
  });

  // Longitudinal pergola beams behind the bins
  for (let z = -42; z <= -7; z += 1) {
    addBlock(stoneMatrices, -5, 7.0, z, 0.6, 0.6, 1.0);
    addBlock(stoneMatrices, 5, 7.0, z, 0.6, 0.6, 1.0);
    if (z % 2 === 0) {
      addBlock(stoneMatrices, -2.5, 9.6, z, 0.45, 0.45, 1.0);
      addBlock(stoneMatrices, 2.5, 9.6, z, 0.45, 0.45, 1.0);
    }
    if (hash2D(z, 1, 51) > 0.45) addBlock(leafMatrices, -5, 7.6, z, 0.9, 0.7, 0.9);
    if (hash2D(z, 2, 52) > 0.45) addBlock(leafMatrices, 5, 7.6, z, 0.9, 0.7, 0.9);
    if (hash2D(z, 3, 53) > 0.72) addBlock(leafMatrices, (hash2D(z, 4, 54) - 0.5) * 4, 9.9, z, 1.2, 0.6, 1.2);
  }

  const buildInstanced = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    matrices: THREE.Matrix4[],
    receiveShadow = true,
    castShadow = false
  ) => {
    const mesh = new THREE.InstancedMesh(geo, mat, matrices.length);
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = castShadow && !isSoftwareGl;
    mesh.receiveShadow = receiveShadow;
    root.add(mesh);
    return mesh;
  };
  buildInstanced(unitBox, stoneMat, stoneMatrices, true, true);
  buildInstanced(unitBox, pathMat, pathMatrices, true, false);
  buildInstanced(unitBox, leafMat, leafMatrices, true, true);

  // Colorful voxel flower beds flanking the walkway (outside the bin plaza)
  const flowerColors = [0xff3b3b, 0xffd926, 0xff7b24, 0xff66b2, 0xa855f7, 0xffffff];
  const stemMatrices: THREE.Matrix4[] = [];
  const headMatrices: THREE.Matrix4[] = [];
  const headColorList: number[] = [];

  for (let z = -42; z <= 12; z += 0.9) {
    const minSideX = z >= -4 && z <= 5 ? 5.2 : 3.0;
    [-1, 1].forEach((side) => {
      const count = z >= -4 && z <= 5 ? 2 : 2;
      for (let c = 0; c < count; c++) {
        const fx = side * (minSideX + Math.random() * 1.9);
        const fz = z + (Math.random() - 0.5) * 0.6;
        const fh = 0.45 + Math.random() * 0.45;
        dummy.position.set(fx, fh / 2 - 0.04, fz);
        dummy.scale.set(1, fh / 0.55, 1);
        dummy.rotation.set(0, Math.random() * 0.4, 0);
        dummy.updateMatrix();
        stemMatrices.push(dummy.matrix.clone());
        dummy.position.set(fx, fh + 0.06, fz);
        const hs = 0.85 + Math.random() * 0.45;
        dummy.scale.set(hs, hs, hs);
        dummy.rotation.set(0, Math.random() * Math.PI, 0);
        dummy.updateMatrix();
        headMatrices.push(dummy.matrix.clone());
        headColorList.push(flowerColors[Math.floor(Math.random() * flowerColors.length)]);
      }
    });
  }
  buildInstanced(
    trackGeo(new THREE.BoxGeometry(0.12, 0.55, 0.12)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x3f8f29, roughness: 0.85 })),
    stemMatrices,
    true,
    false
  );
  const headInstanced = new THREE.InstancedMesh(
    trackGeo(new THREE.BoxGeometry(0.36, 0.32, 0.36)),
    trackMat(new THREE.MeshStandardMaterial({ roughness: 0.6 })),
    headMatrices.length
  );
  headMatrices.forEach((m, i) => {
    headInstanced.setMatrixAt(i, m);
    colorTemp.setHex(headColorList[i]);
    headInstanced.setColorAt(i, colorTemp);
  });
  headInstanced.instanceMatrix.needsUpdate = true;
  if (headInstanced.instanceColor) headInstanced.instanceColor.needsUpdate = true;
  root.add(headInstanced);

  // Animated wind-swaying grass field
  const grassCount = isSoftwareGl ? 1800 : 8500;
  const bladeGeo = trackGeo(new THREE.ConeGeometry(0.11, 0.82, 3));
  bladeGeo.translate(0, 0.41, 0);
  const grassUniforms = { uTime: { value: 0 }, uWindStrength: { value: 1.0 } };
  const grassMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: grassUniforms,
      side: THREE.DoubleSide,
      vertexShader: `
        uniform float uTime;
        uniform float uWindStrength;
        varying float vHeight;
        varying vec3 vColor;
        void main() {
          vHeight = clamp(position.y / 0.82, 0.0, 1.0);
          vColor = instanceColor;
          vec4 worldPos = instanceMatrix * vec4(position, 1.0);
          float wave = sin(uTime * 2.2 + worldPos.x * 0.25 + worldPos.z * 0.22) * 0.16;
          float micro = cos(uTime * 3.8 + worldPos.x * 0.7 - worldPos.z * 0.6) * 0.06;
          worldPos.x += (wave + micro) * vHeight * vHeight * uWindStrength;
          worldPos.z += (wave * 0.5) * vHeight * vHeight * uWindStrength;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        varying float vHeight;
        varying vec3 vColor;
        void main() {
          gl_FragColor = vec4(mix(vColor * 0.68, vColor * 1.25, vHeight), 1.0);
        }
      `,
    })
  );
  const grassMesh = new THREE.InstancedMesh(bladeGeo, grassMat, grassCount);
  const grassPalette = [0x45a31c, 0x56b823, 0x67cc2b, 0x3f9119, 0x73d431];
  let gIdx = 0;
  for (let i = 0; i < grassCount; i++) {
    const gx = (Math.random() - 0.5) * 90;
    const gz = -48 + Math.random() * 72;
    if (Math.abs(gx) < (gz >= -4 && gz <= 5 ? 5.2 : 2.9)) continue;
    dummy.position.set(gx, -0.04, gz);
    dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
    dummy.scale.set(0.8 + Math.random() * 0.65, 0.7 + Math.random() * 1.0, 0.8 + Math.random() * 0.65);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(gIdx, dummy.matrix);
    colorTemp.setHex(grassPalette[Math.floor(Math.random() * grassPalette.length)]);
    grassMesh.setColorAt(gIdx, colorTemp);
    gIdx++;
  }
  grassMesh.count = gIdx;
  grassMesh.instanceMatrix.needsUpdate = true;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  root.add(grassMesh);

  // Scattered wildflowers in the grass
  const wildFlowerCount = isSoftwareGl ? 160 : 480;
  const wildFlowers = new THREE.InstancedMesh(
    trackGeo(new THREE.BoxGeometry(0.18, 0.14, 0.18)),
    trackMat(new THREE.MeshBasicMaterial()),
    wildFlowerCount
  );
  const wildPalette = [0x9c4dff, 0xb86bff, 0xffea38, 0xffc824];
  let wfIdx = 0;
  for (let i = 0; i < wildFlowerCount; i++) {
    const wx = (Math.random() - 0.5) * 76;
    const wz = -46 + Math.random() * 68;
    if (Math.abs(wx) < (wz >= -4 && wz <= 5 ? 5.5 : 3.2)) continue;
    dummy.position.set(wx, 0.22 + Math.random() * 0.18, wz);
    dummy.rotation.set(0, Math.random() * Math.PI, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    wildFlowers.setMatrixAt(wfIdx, dummy.matrix);
    colorTemp.setHex(wildPalette[Math.floor(Math.random() * wildPalette.length)]);
    wildFlowers.setColorAt(wfIdx, colorTemp);
    wfIdx++;
  }
  wildFlowers.count = wfIdx;
  wildFlowers.instanceMatrix.needsUpdate = true;
  if (wildFlowers.instanceColor) wildFlowers.instanceColor.needsUpdate = true;
  root.add(wildFlowers);

  // Floating golden pollen
  const pollenCount = isSoftwareGl ? 120 : 280;
  const pollenGeo = trackGeo(new THREE.BufferGeometry());
  const pollenPos = new Float32Array(pollenCount * 3);
  for (let i = 0; i < pollenCount; i++) {
    pollenPos[i * 3] = (Math.random() - 0.5) * 40;
    pollenPos[i * 3 + 1] = 0.5 + Math.random() * 11;
    pollenPos[i * 3 + 2] = -38 + Math.random() * 48;
  }
  pollenGeo.setAttribute('position', new THREE.BufferAttribute(pollenPos, 3));
  const pollenSystem = new THREE.Points(
    pollenGeo,
    trackMat(
      new THREE.PointsMaterial({
        color: 0xfff8b5,
        size: 0.16,
        transparent: true,
        opacity: 0.85,
      })
    )
  );
  root.add(pollenSystem);

  const cloudGroup = buildVoxelClouds({ geometries, materials });
  root.add(cloudGroup);

  // Bright day <-> Golden afternoon light interpolation
  const cDayTop = new THREE.Color(0x3a92eb);
  const cDayMid = new THREE.Color(0x88ccff);
  const cDayBot = new THREE.Color(0xeaf7ff);
  const cDayFog = new THREE.Color(0xd8f0ff);
  const cDaySun = new THREE.Color(0xfff5db);

  const cWarmTop = new THREE.Color(0x3a72c4);
  const cWarmMid = new THREE.Color(0x9bd0f0);
  const cWarmBot = new THREE.Color(0xfff0d4);
  const cWarmFog = new THREE.Color(0xf2ecd9);
  const cWarmSun = new THREE.Color(0xffdca0);

  return {
    theme: 'voxel',
    label: 'Voxel Garden',
    root,
    update(elapsed, dt, state) {
      const wind = state.wind;
      const s = Math.max(0, Math.min(1, state.sunsetBlend));

      grassUniforms.uTime.value = elapsed;
      grassUniforms.uWindStrength.value = wind;

      skyUniforms.topColor.value.copy(cDayTop).lerp(cWarmTop, s);
      skyUniforms.midColor.value.copy(cDayMid).lerp(cWarmMid, s);
      skyUniforms.bottomColor.value.copy(cDayBot).lerp(cWarmBot, s);
      lights.fog.color.copy(cDayFog).lerp(cWarmFog, s);
      lights.fog.density = 0.011;
      lights.backgroundColor.copy(lights.fog.color);
      lights.sunLight.color.copy(cDaySun).lerp(cWarmSun, s);
      lights.sunLight.intensity = THREE.MathUtils.lerp(1.65, 1.48, s);
      lights.sunLight.position.set(
        THREE.MathUtils.lerp(18, 28, s),
        THREE.MathUtils.lerp(30, 18, s),
        THREE.MathUtils.lerp(14, 6, s)
      );
      lights.hemiLight.color.setHex(0xd4eeff);
      lights.hemiLight.groundColor.setHex(0x5da832);
      lights.hemiLight.intensity = THREE.MathUtils.lerp(0.95, 0.85, s);

      hangingBaskets.forEach((b) => {
        b.pivot.rotation.z = Math.sin(elapsed * 1.4 + b.phase) * 0.048 * wind;
        b.pivot.rotation.x = Math.cos(elapsed * 1.1 + b.phase) * 0.025 * wind;
      });

      cloudGroup.children.forEach((cloud, i) => {
        cloud.position.x += (0.4 + (i % 3) * 0.14) * dt * wind;
        if (cloud.position.x > 70) cloud.position.x = -70;
      });

      const pArr = pollenGeo.attributes.position.array as Float32Array;
      for (let i = 0; i < pollenCount; i++) {
        pArr[i * 3] += Math.sin(elapsed + i) * 0.005 * wind;
        pArr[i * 3 + 1] += 0.009 * (0.6 + (i % 5) * 0.15);
        if (pArr[i * 3 + 1] > 11.5) pArr[i * 3 + 1] = 0.5;
      }
      pollenGeo.attributes.position.needsUpdate = true;
    },
    dispose() {
      disposeBag(root, textures, geometries, materials);
    },
  };
}

export function buildGardenEnvironment(
  theme: GardenTheme,
  lights: GardenLights,
  isSoftwareGl: boolean
): GardenEnvironment {
  return theme === 'sakura'
    ? buildSakuraGarden(lights, isSoftwareGl)
    : buildVoxelGarden(lights, isSoftwareGl);
}
