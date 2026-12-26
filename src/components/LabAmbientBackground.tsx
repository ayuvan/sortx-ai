import React from 'react';

interface GlowingParticle {
  id: string;
  left: string;
  top: string;
  size: number;
  durationSec: number;
  delaySec: number;
  opacity: number;
  variant: 'a' | 'b';
}

interface FloatingLeaf {
  id: string;
  left: string;
  top: string;
  size: number;
  rotateDeg: number;
  durationSec: number;
  delaySec: number;
  opacity: number;
}

const GLOW_PARTICLES: readonly GlowingParticle[] = [
  { id: 'p1', left: '6%', top: '18%', size: 3, durationSec: 22, delaySec: -4, opacity: 0.42, variant: 'a' },
  { id: 'p2', left: '14%', top: '62%', size: 2.5, durationSec: 27, delaySec: -11, opacity: 0.34, variant: 'b' },
  { id: 'p3', left: '23%', top: '34%', size: 2, durationSec: 25, delaySec: -7, opacity: 0.28, variant: 'a' },
  { id: 'p4', left: '31%', top: '82%', size: 3.5, durationSec: 30, delaySec: -15, opacity: 0.36, variant: 'b' },
  { id: 'p5', left: '42%', top: '24%', size: 2, durationSec: 24, delaySec: -2, opacity: 0.26, variant: 'a' },
  { id: 'p6', left: '53%', top: '71%', size: 2.5, durationSec: 29, delaySec: -19, opacity: 0.3, variant: 'b' },
  { id: 'p7', left: '64%', top: '42%', size: 2, durationSec: 26, delaySec: -9, opacity: 0.28, variant: 'a' },
  { id: 'p8', left: '72%', top: '16%', size: 3, durationSec: 23, delaySec: -6, opacity: 0.4, variant: 'b' },
  { id: 'p9', left: '81%', top: '58%', size: 3.5, durationSec: 31, delaySec: -14, opacity: 0.38, variant: 'a' },
  { id: 'p10', left: '90%', top: '28%', size: 2.5, durationSec: 21, delaySec: -3, opacity: 0.44, variant: 'b' },
  { id: 'p11', left: '94%', top: '76%', size: 3, durationSec: 28, delaySec: -17, opacity: 0.36, variant: 'a' },
  { id: 'p12', left: '11%', top: '88%', size: 2.5, durationSec: 26, delaySec: -8, opacity: 0.32, variant: 'b' },
  { id: 'p13', left: '48%', top: '51%', size: 2, durationSec: 32, delaySec: -21, opacity: 0.24, variant: 'a' },
  { id: 'p14', left: '86%', top: '90%', size: 2.5, durationSec: 24, delaySec: -12, opacity: 0.32, variant: 'b' },
];

const BOTANICAL_LEAVES: readonly FloatingLeaf[] = [
  { id: 'l1', left: '4%', top: '30%', size: 34, rotateDeg: -24, durationSec: 34, delaySec: -6, opacity: 0.14 },
  { id: 'l2', left: '91%', top: '22%', size: 30, rotateDeg: 32, durationSec: 38, delaySec: -18, opacity: 0.13 },
  { id: 'l3', left: '8%', top: '76%', size: 28, rotateDeg: 18, durationSec: 36, delaySec: -11, opacity: 0.12 },
  { id: 'l4', left: '88%', top: '68%', size: 38, rotateDeg: -36, durationSec: 42, delaySec: -25, opacity: 0.14 },
  { id: 'l5', left: '47%', top: '86%', size: 26, rotateDeg: 12, durationSec: 40, delaySec: -14, opacity: 0.1 },
];

/**
 * Pure-CSS futuristic AI-meets-nature ambient laboratory background for the 4-Bin Lab.
 * Sits strictly behind all UI layers (z-0, pointer-events-none) and honors prefers-reduced-motion.
 */
export function LabAmbientBackground() {
  return (
    <div
      aria-hidden="true"
      data-testid="lab-ambient-background"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none"
    >
      {/* 1. Deep charcoal-green & dark emerald layered base */}
      <div className="lab-bg-base absolute inset-0" />

      {/* 2. Soft ambient depth lighting orbs */}
      <div className="lab-bg-glow-top absolute -top-[18%] -left-[12%] w-[62vw] h-[62vw] max-w-[820px] max-h-[820px] rounded-full" />
      <div className="lab-bg-glow-bottom absolute -bottom-[22%] -right-[10%] w-[58vw] h-[58vw] max-w-[780px] max-h-[780px] rounded-full" />

      {/* 3. Subtle architectural AI laboratory coordinate grid */}
      <div className="lab-bg-grid absolute inset-0" />

      {/* 4. Soft flowing emerald gradient waves */}
      <svg
        className="lab-bg-wave-a absolute -left-[25%] top-[24%] w-[150%] h-[42vh] min-h-[260px]"
        viewBox="0 0 1600 320"
        preserveAspectRatio="none"
        fill="none"
      >
        <defs>
          <linearGradient id="labWaveGradA" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#1b6b4a" stopOpacity="0" />
            <stop offset="28%" stopColor="#2aa872" stopOpacity="0.14" />
            <stop offset="56%" stopColor="#34c788" stopOpacity="0.09" />
            <stop offset="82%" stopColor="#1a7d5c" stopOpacity="0.13" />
            <stop offset="100%" stopColor="#1b6b4a" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M0 164 C 240 88, 460 232, 760 156 C 1060 80, 1320 218, 1600 140 L 1600 320 L 0 320 Z"
          fill="url(#labWaveGradA)"
        />
        <path
          d="M0 164 C 240 88, 460 232, 760 156 C 1060 80, 1320 218, 1600 140"
          stroke="rgba(110, 231, 183, 0.14)"
          strokeWidth="1.2"
        />
      </svg>

      <svg
        className="lab-bg-wave-b absolute -left-[25%] bottom-[4%] w-[150%] h-[38vh] min-h-[240px]"
        viewBox="0 0 1600 320"
        preserveAspectRatio="none"
        fill="none"
      >
        <defs>
          <linearGradient id="labWaveGradB" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#135c43" stopOpacity="0" />
            <stop offset="30%" stopColor="#228c65" stopOpacity="0.12" />
            <stop offset="65%" stopColor="#3ec48f" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#135c43" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M0 190 C 310 116, 540 248, 860 174 C 1180 100, 1380 220, 1600 160 L 1600 320 L 0 320 Z"
          fill="url(#labWaveGradB)"
        />
        <path
          d="M0 190 C 310 116, 540 248, 860 174 C 1180 100, 1380 220, 1600 160"
          stroke="rgba(92, 214, 157, 0.11)"
          strokeWidth="1"
        />
      </svg>

      {/* 5. Tiny connected AI particle constellations (left & right breathing margins) */}
      <svg
        className="lab-bg-constellation-a absolute left-[1.5%] top-[22%] w-[280px] h-[360px] hidden sm:block"
        viewBox="0 0 280 360"
        fill="none"
      >
        <g stroke="rgba(110, 231, 183, 0.14)" strokeWidth="0.8">
          <line x1="42" y1="54" x2="124" y2="96" />
          <line x1="124" y1="96" x2="88" y2="188" />
          <line x1="124" y1="96" x2="212" y2="148" />
          <line x1="88" y1="188" x2="176" y2="254" />
          <line x1="212" y1="148" x2="176" y2="254" />
          <line x1="88" y1="188" x2="36" y2="286" />
          <line x1="36" y1="286" x2="176" y2="254" />
        </g>
        {[
          { cx: 42, cy: 54, r: 2.2 },
          { cx: 124, cy: 96, r: 2.8 },
          { cx: 212, cy: 148, r: 2.0 },
          { cx: 88, cy: 188, r: 2.4 },
          { cx: 176, cy: 254, r: 2.6 },
          { cx: 36, cy: 286, r: 1.9 },
        ].map((node, i) => (
          <g key={i}>
            <circle cx={node.cx} cy={node.cy} r={node.r * 3.2} fill="rgba(82, 199, 144, 0.12)" />
            <circle cx={node.cx} cy={node.cy} r={node.r} fill="rgba(143, 229, 188, 0.55)" />
          </g>
        ))}
      </svg>

      <svg
        className="lab-bg-constellation-b absolute right-[1.5%] top-[44%] w-[290px] h-[340px] hidden sm:block"
        viewBox="0 0 290 340"
        fill="none"
      >
        <g stroke="rgba(110, 231, 183, 0.13)" strokeWidth="0.8">
          <line x1="234" y1="42" x2="152" y2="98" />
          <line x1="152" y1="98" x2="226" y2="174" />
          <line x1="152" y1="98" x2="72" y2="158" />
          <line x1="72" y1="158" x2="146" y2="246" />
          <line x1="226" y1="174" x2="146" y2="246" />
          <line x1="226" y1="174" x2="256" y2="282" />
          <line x1="146" y1="246" x2="256" y2="282" />
        </g>
        {[
          { cx: 234, cy: 42, r: 2.1 },
          { cx: 152, cy: 98, r: 2.7 },
          { cx: 72, cy: 158, r: 2.0 },
          { cx: 226, cy: 174, r: 2.5 },
          { cx: 146, cy: 246, r: 2.3 },
          { cx: 256, cy: 282, r: 1.9 },
        ].map((node, i) => (
          <g key={i}>
            <circle cx={node.cx} cy={node.cy} r={node.r * 3.2} fill="rgba(82, 199, 144, 0.11)" />
            <circle cx={node.cx} cy={node.cy} r={node.r} fill="rgba(143, 229, 188, 0.5)" />
          </g>
        ))}
      </svg>

      {/* 6. Subtle AI optical scanning beams */}
      <div className="lab-bg-scan-primary absolute inset-x-0 top-0 h-[110px]" />
      <div className="lab-bg-scan-secondary absolute inset-x-0 top-0 h-[84px]" />

      {/* 7. Slow drifting glowing emerald particles */}
      {GLOW_PARTICLES.map((p) => (
        <span
          key={p.id}
          className={
            p.variant === 'a'
              ? 'lab-bg-particle-a absolute rounded-full'
              : 'lab-bg-particle-b absolute rounded-full'
          }
          style={{
            left: p.left,
            top: p.top,
            width: `${p.size}px`,
            height: `${p.size}px`,
            opacity: p.opacity,
            animationDuration: `${p.durationSec}s`,
            animationDelay: `${p.delaySec}s`,
          }}
        />
      ))}

      {/* 8. Occasional translucent botanical leaf silhouettes */}
      {BOTANICAL_LEAVES.map((leaf) => (
        <svg
          key={leaf.id}
          viewBox="0 0 36 36"
          fill="none"
          className="lab-bg-leaf absolute"
          style={{
            left: leaf.left,
            top: leaf.top,
            width: `${leaf.size}px`,
            height: `${leaf.size}px`,
            opacity: leaf.opacity,
            animationDuration: `${leaf.durationSec}s`,
            animationDelay: `${leaf.delaySec}s`,
            ['--leaf-rot' as string]: `${leaf.rotateDeg}deg`,
          }}
        >
          <path
            d="M30 6 C 17 6, 8 14, 7 29 C 22 28, 30 19, 30 6 Z"
            fill="rgba(104, 214, 162, 0.55)"
            stroke="rgba(154, 240, 200, 0.65)"
            strokeWidth="0.9"
          />
          <path
            d="M7 29 C 14 22, 21 15, 29 7"
            stroke="rgba(196, 250, 224, 0.6)"
            strokeWidth="0.85"
            strokeLinecap="round"
          />
        </svg>
      ))}
    </div>
  );
}
