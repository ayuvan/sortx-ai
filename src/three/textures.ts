import * as THREE from 'three';
import type { WasteCategory } from '../data/wasteCatalog';

interface LabelPalette {
  bg: string;
  accent: string;
  muted: string;
  frame: string;
  divider: string;
  title: string;
  subtitle: string;
}

const LABEL_PALETTES: Record<WasteCategory, LabelPalette> = {
  dry: {
    bg: '#14334a',
    accent: '#56a8e2',
    muted: '#a8cde6',
    frame: 'rgba(86, 168, 226, 0.35)',
    divider: 'rgba(168, 205, 230, 0.3)',
    title: 'DRY',
    subtitle: 'Paper · Plastic · Glass · Metal',
  },
  wet: {
    bg: '#123828',
    accent: '#45c78a',
    muted: '#a8dcc2',
    frame: 'rgba(69, 199, 138, 0.35)',
    divider: 'rgba(168, 220, 194, 0.3)',
    title: 'WET',
    subtitle: 'Food · Peels · Grounds · Yard',
  },
  sanitary: {
    bg: '#4b1619',
    accent: '#f06266',
    muted: '#f2b8ba',
    frame: 'rgba(240, 98, 102, 0.42)',
    divider: 'rgba(242, 184, 186, 0.3)',
    title: 'SANITARY',
    subtitle: 'Diapers · Napkins (Wrapped)',
  },
  special: {
    bg: '#14171a',
    accent: '#d5dee6',
    muted: '#a8b4bf',
    frame: 'rgba(213, 222, 230, 0.36)',
    divider: 'rgba(168, 180, 191, 0.3)',
    title: 'SPECIAL',
    subtitle: 'Batteries · Bulbs · E-Waste · Meds',
  },
};

/**
 * Generates crisp procedural CanvasTexture front signboards for all 4 bins
 * (DRY / Blue, WET / Green, SANITARY / Red, SPECIAL / Black).
 */
export function createBinLabelTexture(
  category: WasteCategory,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const width = 512;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const palette = LABEL_PALETTES[category];

  // Panel background
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, width, height);

  // Top bevel colour bar
  ctx.fillStyle = palette.accent;
  ctx.fillRect(0, 0, width, 18);

  // Hairline inset frame
  ctx.strokeStyle = palette.frame;
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 34, width - 48, height - 58);

  // Vector emblem in upper half
  ctx.save();
  ctx.translate(width / 2, 165);
  if (category === 'dry') {
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 14;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const r = 64;
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI * 2) / 3);
      ctx.beginPath();
      ctx.moveTo(-26, -r * 0.65);
      ctx.lineTo(26, -r * 0.65);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(12, -r * 0.65 - 15);
      ctx.lineTo(30, -r * 0.65);
      ctx.lineTo(12, -r * 0.65 + 15);
      ctx.stroke();
      ctx.restore();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 82, 0, Math.PI * 2);
    ctx.stroke();
  } else if (category === 'wet') {
    ctx.fillStyle = palette.accent;
    ctx.beginPath();
    ctx.moveTo(0, -68);
    ctx.bezierCurveTo(64, -36, 72, 34, 0, 70);
    ctx.bezierCurveTo(-72, 34, -64, -36, 0, -68);
    ctx.fill();

    ctx.strokeStyle = palette.bg;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 62);
    ctx.lineTo(0, -40);
    ctx.moveTo(0, 26);
    ctx.lineTo(26, 4);
    ctx.moveTo(0, 4);
    ctx.lineTo(-24, -16);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 86, 0, Math.PI * 2);
    ctx.stroke();
  } else if (category === 'sanitary') {
    // Medical/hygiene cross inside protective wrapped circle
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(0, 0, 72, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = palette.accent;
    ctx.fillRect(-16, -44, 32, 88);
    ctx.fillRect(-44, -16, 88, 32);

    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 88, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // Hazard warning diamond with exclamation mark for Special/Black bin
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 10;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -70);
    ctx.lineTo(70, 0);
    ctx.lineTo(0, 70);
    ctx.lineTo(-70, 0);
    ctx.closePath();
    ctx.stroke();

    ctx.fillStyle = '#e6b85c';
    ctx.fillRect(-7, -34, 14, 42);
    ctx.beginPath();
    ctx.arc(0, 26, 8.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Main Bin Title (sized slightly tighter for SANITARY / SPECIAL so text stays crisp inside frame)
  ctx.fillStyle = '#f3f7f4';
  const titleSize = palette.title.length > 5 ? 58 : 66;
  ctx.font = `700 ${titleSize}px "Bricolage Grotesque", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(palette.title, width / 2, 316);

  ctx.font = '600 40px "Bricolage Grotesque", system-ui, sans-serif';
  ctx.fillStyle = palette.accent;
  ctx.fillText('WASTE', width / 2, 372);

  // Divider
  ctx.fillStyle = palette.divider;
  ctx.fillRect(100, 412, width - 200, 2);

  // Subtitle
  ctx.fillStyle = palette.muted;
  ctx.font = '500 21px "DM Sans", system-ui, sans-serif';
  ctx.fillText(palette.subtitle, width / 2, 448);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, maxAnisotropy);
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a subtle radial studio floor grid & guide texture.
 */
export function createStudioFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0e1613';
  ctx.fillRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;

  const grad = ctx.createRadialGradient(cx, cy, 24, cx, cy, 460);
  grad.addColorStop(0, '#23352e');
  grad.addColorStop(0.42, '#17231e');
  grad.addColorStop(0.76, '#101916');
  grad.addColorStop(1, '#0e1613');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, 440, 0, Math.PI * 2);
  ctx.clip();

  ctx.strokeStyle = 'rgba(180, 205, 192, 0.065)';
  ctx.lineWidth = 1.5;
  const step = 64;
  for (let i = 0; i <= size; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(155, 190, 173, 0.1)';
  ctx.lineWidth = 2;
  [140, 250, 360].forEach((r) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.restore();

  const edgeFade = ctx.createRadialGradient(cx, cy, 240, cx, cy, 480);
  edgeFade.addColorStop(0, 'rgba(14, 22, 19, 0)');
  edgeFade.addColorStop(1, 'rgba(14, 22, 19, 1)');
  ctx.fillStyle = edgeFade;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

/**
 * Generates a soft radial contact shadow disc texture.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 12, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.58)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.24)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  return new THREE.CanvasTexture(canvas);
}

/**
 * Tileable micro-grain bump map for matte molded bin polymers.
 */
export function createPolymerBumpTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const imgData = ctx.createImageData(size, size);
  for (let i = 0; i < imgData.data.length; i += 4) {
    const v = 115 + Math.floor(Math.random() * 26);
    imgData.data[i] = v;
    imgData.data[i + 1] = v;
    imgData.data[i + 2] = v;
    imgData.data[i + 3] = 255;
  }
  ctx.putImageData(imgData, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}
