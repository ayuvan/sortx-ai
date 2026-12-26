import { useEffect, useRef } from 'react';

/**
 * 3D-tumbling pixelated autumn leaves gently drifting across the landing page.
 * Uses crisp integer pixel-art leaf sprites with simulated 3D pitch/roll foreshortening
 * and sunlit/underside shading so the page gains seasonal warmth without hurting text readability.
 */

// 7x7 pixel-art leaf templates (1 = main blade, 2 = highlight/vein, 3 = stem)
const LEAF_PATTERNS: number[][][] = [
  // Maple leaf
  [
    [0, 0, 0, 2, 0, 0, 0],
    [0, 1, 0, 1, 0, 1, 0],
    [1, 1, 2, 2, 1, 1, 1],
    [0, 1, 1, 2, 1, 1, 0],
    [0, 0, 1, 2, 1, 0, 0],
    [0, 0, 0, 3, 0, 0, 0],
    [0, 0, 3, 0, 0, 0, 0],
  ],
  // Oak leaf
  [
    [0, 0, 1, 2, 1, 0, 0],
    [0, 1, 1, 2, 1, 1, 0],
    [0, 0, 1, 2, 1, 0, 0],
    [0, 1, 1, 2, 1, 1, 0],
    [0, 0, 1, 2, 1, 0, 0],
    [0, 0, 0, 3, 0, 0, 0],
    [0, 0, 0, 3, 0, 0, 0],
  ],
  // Birch / Ginkgo teardrop leaf
  [
    [0, 0, 0, 1, 0, 0, 0],
    [0, 0, 1, 2, 1, 0, 0],
    [0, 1, 1, 2, 1, 1, 0],
    [0, 1, 2, 2, 1, 1, 0],
    [0, 0, 1, 2, 1, 0, 0],
    [0, 0, 0, 3, 0, 0, 0],
    [0, 0, 0, 3, 0, 0, 0],
  ],
];

interface LeafPalette {
  main: string;
  highlight: string;
  underside: string;
  stem: string;
}

const AUTUMN_PALETTES: LeafPalette[] = [
  { main: '#d96b27', highlight: '#f2a444', underside: '#9e4314', stem: '#6b3216' }, // Burnt amber
  { main: '#c23b2a', highlight: '#e56b4e', underside: '#8a2219', stem: '#5c1f16' }, // Crimson maple
  { main: '#de9a26', highlight: '#f7c95c', underside: '#a66b14', stem: '#6e4714' }, // Golden ochre
  { main: '#b85023', highlight: '#df7b3e', underside: '#823212', stem: '#572512' }, // Russet sienna
  { main: '#e27d3b', highlight: '#f8b26a', underside: '#a8511e', stem: '#6d3917' }, // Warm apricot
  { main: '#967c2c', highlight: '#c9ad4a', underside: '#685419', stem: '#4a3d14' }, // Olive gold
];

interface FallingLeaf {
  x: number;
  y: number;
  depth: number;
  vx: number;
  vy: number;
  swayAmp: number;
  swayFreq: number;
  swayPhase: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  vRotX: number;
  vRotY: number;
  vRotZ: number;
  patternIdx: number;
  paletteIdx: number;
  pixelSize: number;
  alpha: number;
}

function createLeaf(width: number, height: number, randomY: boolean): FallingLeaf {
  const depth = 0.55 + Math.random() * 0.6;
  // Slightly favor left/right edges while still letting leaves drift gracefully across the whole viewport
  let x = Math.random() * width;
  if (Math.random() < 0.45) {
    x = Math.random() < 0.5 ? Math.random() * (width * 0.24) : width - Math.random() * (width * 0.24);
  }
  return {
    x,
    y: randomY ? Math.random() * height : -28 - Math.random() * 90,
    depth,
    vx: (Math.random() - 0.35) * 14 * depth,
    vy: (26 + Math.random() * 24) * depth,
    swayAmp: (16 + Math.random() * 26) * depth,
    swayFreq: 0.7 + Math.random() * 0.9,
    swayPhase: Math.random() * Math.PI * 2,
    rotX: Math.random() * Math.PI * 2,
    rotY: Math.random() * Math.PI * 2,
    rotZ: Math.random() * Math.PI * 2,
    vRotX: (Math.random() < 0.5 ? -1 : 1) * (0.9 + Math.random() * 1.4),
    vRotY: (Math.random() < 0.5 ? -1 : 1) * (0.8 + Math.random() * 1.5),
    vRotZ: (Math.random() - 0.5) * 1.2,
    patternIdx: Math.floor(Math.random() * LEAF_PATTERNS.length),
    paletteIdx: Math.floor(Math.random() * AUTUMN_PALETTES.length),
    pixelSize: Math.round((2 + depth * 1.6) * 2) / 2,
    alpha: 0.36 + depth * 0.32,
  };
}

export function AutumnLeavesOverlay() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
    };
    resize();

    const targetCount = width < 640 ? 15 : width < 1024 ? 22 : 28;
    const leaves: FallingLeaf[] = Array.from({ length: targetCount }, () =>
      createLeaf(width, height, true)
    );

    let breezeTarget = 0;
    let breeze = 0;
    let lastMouseX = width / 2;
    let lastScrollY = window.scrollY;

    const onMouseMove = (e: MouseEvent) => {
      const dx = e.clientX - lastMouseX;
      lastMouseX = e.clientX;
      breezeTarget = Math.max(-55, Math.min(55, breezeTarget + dx * 0.35));
    };

    const onScroll = () => {
      const dy = window.scrollY - lastScrollY;
      lastScrollY = window.scrollY;
      // Subtle upward/downward air current as user scrolls
      for (const leaf of leaves) {
        leaf.y -= dy * 0.08 * leaf.depth;
        if (leaf.y < -60) leaf.y = height + 30;
        if (leaf.y > height + 60) leaf.y = -30;
      }
    };

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });

    const drawLeaf = (leaf: FallingLeaf, t: number) => {
      const pattern = LEAF_PATTERNS[leaf.patternIdx];
      const palette = AUTUMN_PALETTES[leaf.paletteIdx];
      const cosX = Math.cos(leaf.rotX);
      const cosY = Math.cos(leaf.rotY);
      const scaleX = Math.max(0.22, Math.abs(cosY));
      const scaleY = Math.max(0.24, Math.abs(cosX));
      const facingFront = cosX * cosY >= 0;

      const swayOffset = Math.sin(t * leaf.swayFreq + leaf.swayPhase) * leaf.swayAmp;
      const drawX = leaf.x + swayOffset;
      const drawY = leaf.y;
      const px = leaf.pixelSize;

      ctx.save();
      ctx.globalAlpha = leaf.alpha;
      ctx.translate(drawX, drawY);
      ctx.rotate(leaf.rotZ);
      ctx.scale(scaleX, scaleY);

      const half = (pattern.length * px) / 2;
      for (let r = 0; r < pattern.length; r++) {
        const row = pattern[r];
        for (let c = 0; c < row.length; c++) {
          const cell = row[c];
          if (cell === 0) continue;
          if (cell === 3) {
            ctx.fillStyle = palette.stem;
          } else if (!facingFront) {
            ctx.fillStyle = cell === 2 ? palette.main : palette.underside;
          } else {
            ctx.fillStyle = cell === 2 ? palette.highlight : palette.main;
          }
          ctx.fillRect(
            Math.floor(c * px - half),
            Math.floor(r * px - half),
            Math.ceil(px),
            Math.ceil(px)
          );
        }
      }
      ctx.restore();
    };

    let rafId = 0;
    let lastTime = performance.now();

    if (reducedMotion) {
      ctx.clearRect(0, 0, width, height);
      for (const leaf of leaves) {
        drawLeaf(leaf, 0);
      }
    } else {
      const tick = (now: number) => {
        rafId = window.requestAnimationFrame(tick);
        if (document.hidden) {
          lastTime = now;
          return;
        }
        const dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;
        const t = now / 1000;

        breeze += (breezeTarget - breeze) * Math.min(1, dt * 3.5);
        breezeTarget *= Math.pow(0.18, dt);

        ctx.clearRect(0, 0, width, height);

        const globalGust = Math.sin(t * 0.42) * 14 + Math.sin(t * 0.95) * 6;

        for (let i = 0; i < leaves.length; i++) {
          const leaf = leaves[i];
          leaf.x += (leaf.vx + globalGust * leaf.depth + breeze * leaf.depth) * dt;
          leaf.y += leaf.vy * dt;
          leaf.rotX += leaf.vRotX * dt;
          leaf.rotY += leaf.vRotY * dt;
          leaf.rotZ += leaf.vRotZ * dt;

          if (leaf.y > height + 40) {
            leaves[i] = createLeaf(width, height, false);
          } else if (leaf.x < -55) {
            leaf.x = width + 45;
          } else if (leaf.x > width + 55) {
            leaf.x = -45;
          }

          drawLeaf(leaf, t);
        }
      };
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      data-testid="autumn-leaves-overlay"
      aria-hidden="true"
      className="fixed inset-0 z-30 pointer-events-none"
    />
  );
}
