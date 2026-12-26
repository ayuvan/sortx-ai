import { useCallback, useEffect, useRef, useState } from 'react';
import { Coffee, Leaf, Wind, Zap } from 'lucide-react';

type RobotMood =
  | 'sweeping'
  | 'hurrying'
  | 'heading_to_bench'
  | 'resting'
  | 'celebrating'
  | 'startled';

interface ParkLeaf {
  x: number;
  y: number;
  vx: number;
  vy: number;
  landed: boolean;
  sweptToBin: boolean;
  color: string;
  shade: string;
  size: number;
  phase: number;
}

interface Sparkle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface FloatingBubble {
  x: number;
  y: number;
  text: string;
  life: number;
  maxLife: number;
  color: string;
}

const LOGICAL_W = 360;
const LOGICAL_H = 152;
const GROUND_Y = 122;
const BIN_X = 36;
const BENCH_X = 296;

const LEAF_COLORS = [
  { color: '#d96b27', shade: '#9e4314' },
  { color: '#c23b2a', shade: '#872118' },
  { color: '#e5a32b', shade: '#a66b14' },
  { color: '#cf5826', shade: '#8a3414' },
  { color: '#eb8d44', shade: '#ad581d' },
];

const MOOD_CAPTIONS: Record<RobotMood, string> = {
  sweeping: 'Broom-Bot is sweeping fallen autumn leaves into the green compost bin.',
  hurrying: 'Leaf pile alert! Broom-Bot is sweeping up in a hurry!',
  heading_to_bench: 'Whew—heading over to the park bench for a quick breather.',
  resting: 'Taking a cozy rest on the park bench while autumn leaves drift down.',
  celebrating: 'Path spotless! Every swept leaf becomes rich organic compost.',
  startled: 'Whoa! Broom-Bot is fired up and ready to sweep!',
};

function spawnParkLeaf(x?: number, y?: number, landed = false): ParkLeaf {
  const palette = LEAF_COLORS[Math.floor(Math.random() * LEAF_COLORS.length)];
  const px = x ?? 58 + Math.random() * (LOGICAL_W - 88);
  const py = landed ? GROUND_Y + 2 + Math.random() * 14 : (y ?? 16 + Math.random() * 34);
  return {
    x: px,
    y: py,
    vx: landed ? 0 : (Math.random() - 0.5) * 14,
    vy: landed ? 0 : 12 + Math.random() * 14,
    landed,
    sweptToBin: false,
    color: palette.color,
    shade: palette.shade,
    size: Math.random() < 0.5 ? 3 : 4,
    phase: Math.random() * Math.PI * 2,
  };
}

export function AutumnParkRobotScene() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [mood, setMood] = useState<RobotMood>('sweeping');
  const [compostedCount, setCompostedCount] = useState<number>(12);

  // Mutable simulation state held inside ref for smooth 60fps canvas loop
  const simRef = useRef<{
    mood: RobotMood;
    prevMood: RobotMood;
    robotX: number;
    robotDir: 1 | -1;
    broomSwing: number;
    wheelAngle: number;
    energy: number;
    moodTimer: number;
    binLidOpen: number;
    treeShake: number;
    birdHop: number;
    leaves: ParkLeaf[];
    sparkles: Sparkle[];
    bubbles: FloatingBubble[];
    composted: number;
    leafSpawnClock: number;
  }>({
    mood: 'sweeping',
    prevMood: 'sweeping',
    robotX: 190,
    robotDir: -1,
    broomSwing: 0,
    wheelAngle: 0,
    energy: 100,
    moodTimer: 0,
    binLidOpen: 0,
    treeShake: 0,
    birdHop: 0,
    leaves: Array.from({ length: 16 }, (_, idx) =>
      spawnParkLeaf(74 + ((idx * 17) % 210), undefined, idx < 13)
    ),
    sparkles: [],
    bubbles: [],
    composted: 12,
    leafSpawnClock: 0,
  });

  const syncMood = useCallback((next: RobotMood) => {
    const sim = simRef.current;
    if (sim.mood !== next) {
      sim.prevMood = sim.mood;
      sim.mood = next;
      sim.moodTimer = 0;
      setMood(next);
    }
  }, []);

  const addBubble = useCallback((x: number, y: number, text: string, color = '#fff7e6') => {
    simRef.current.bubbles.push({
      x,
      y,
      text,
      life: 0,
      maxLife: 1.35,
      color,
    });
  }, []);

  const addSparkles = useCallback((x: number, y: number, color: string, count = 7) => {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const speed = 16 + Math.random() * 28;
      simRef.current.sparkles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 18,
        life: 0,
        maxLife: 0.65 + Math.random() * 0.35,
        color,
        size: Math.random() < 0.5 ? 2 : 3,
      });
    }
  }, []);

  const handleShakeTrees = useCallback(
    (clickX?: number) => {
      const sim = simRef.current;
      sim.treeShake = 0.65;
      const count = 10;
      for (let i = 0; i < count; i++) {
        const dropX =
          clickX !== undefined
            ? Math.max(58, Math.min(LOGICAL_W - 24, clickX + (Math.random() - 0.5) * 64))
            : 60 + Math.random() * (LOGICAL_W - 86);
        const dropY = 14 + Math.random() * 28;
        if (sim.leaves.length < 48) {
          sim.leaves.push(spawnParkLeaf(dropX, dropY, false));
        }
      }
      // If robot is resting and lots of leaves are falling, wake up in a hurry!
      if (sim.mood === 'resting' && sim.leaves.length >= 16) {
        addBubble(BENCH_X - 4, GROUND_Y - 34, '!', '#fde047');
        sim.energy = Math.max(sim.energy, 75);
        syncMood('hurrying');
      } else if (sim.mood === 'sweeping' && sim.leaves.length >= 18) {
        addBubble(sim.robotX, GROUND_Y - 34, '!!', '#fb923c');
        syncMood('hurrying');
      }
    },
    [addBubble, syncMood]
  );

  const handleHurryMode = useCallback(() => {
    const sim = simRef.current;
    // Ensure there are leaves to sweep in a hurry
    if (sim.leaves.length < 10) {
      for (let i = 0; i < 8; i++) {
        sim.leaves.push(spawnParkLeaf(88 + Math.random() * 185, 22 + Math.random() * 26, false));
      }
    }
    sim.energy = 100;
    addBubble(sim.robotX, GROUND_Y - 34, 'TURBO!', '#fbbf24');
    addSparkles(sim.robotX, GROUND_Y - 12, '#34d399', 8);
    syncMood('hurrying');
  }, [addBubble, addSparkles, syncMood]);

  const handleBenchRest = useCallback(() => {
    const sim = simRef.current;
    if (sim.mood === 'resting') {
      addBubble(BENCH_X, GROUND_Y - 36, 'Zzz', '#bae6fd');
      sim.birdHop = 0.5;
      return;
    }
    addBubble(sim.robotX, GROUND_Y - 34, 'Break~', '#a7f3d0');
    syncMood('heading_to_bench');
  }, [addBubble, syncMood]);

  const handleCanvasClick = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const lx = ((e.clientX - rect.left) / rect.width) * LOGICAL_W;
      const ly = ((e.clientY - rect.top) / rect.height) * LOGICAL_H;
      const sim = simRef.current;

      // Hit test: Green Compost Bin (left)
      if (lx >= BIN_X - 18 && lx <= BIN_X + 20 && ly >= GROUND_Y - 34 && ly <= GROUND_Y + 14) {
        sim.binLidOpen = 1;
        addSparkles(BIN_X, GROUND_Y - 24, '#34d399', 9);
        addBubble(BIN_X + 4, GROUND_Y - 38, 'COMPOST!', '#86efac');
        return;
      }

      // Hit test: Park Bench (right)
      if (lx >= BENCH_X - 24 && lx <= BENCH_X + 28 && ly >= GROUND_Y - 28 && ly <= GROUND_Y + 12) {
        handleBenchRest();
        return;
      }

      // Hit test: Broom-Bot
      const rx = sim.mood === 'resting' ? BENCH_X + 2 : sim.robotX;
      if (Math.abs(lx - rx) <= 22 && ly >= GROUND_Y - 34 && ly <= GROUND_Y + 14) {
        addSparkles(rx, GROUND_Y - 18, '#fbbf24', 8);
        if (sim.mood === 'resting') {
          sim.energy = 100;
          addBubble(rx, GROUND_Y - 36, 'Ready!', '#6ee7b7');
          syncMood('hurrying');
        } else {
          addBubble(rx, GROUND_Y - 36, '<3', '#fda4af');
          sim.energy = 100;
          syncMood('startled');
        }
        return;
      }

      // Otherwise shake trees and drop autumn leaves where clicked!
      handleShakeTrees(lx);
    },
    [addBubble, addSparkles, handleBenchRest, handleShakeTrees, syncMood]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = LOGICAL_W;
    canvas.height = LOGICAL_H;
    ctx.imageSmoothingEnabled = false;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let lastTime = performance.now();

    const drawRect = (x: number, y: number, w: number, h: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };

    const drawPixelTree = (cx: number, baseY: number, scale: number, shakeX: number, tint: 'amber' | 'crimson') => {
      // Trunk
      const tw = 9 * scale;
      const th = 44 * scale;
      drawRect(cx - tw / 2, baseY - th, tw, th, '#523424');
      drawRect(cx - tw / 2, baseY - th, 3 * scale, th, '#6b4530');
      drawRect(cx + tw / 2 - 2 * scale, baseY - th, 2 * scale, th, '#3b2418');

      // Pixel voxel canopy layers
      const colors =
        tint === 'amber'
          ? ['#9c3f18', '#c85c22', '#e08b2a', '#f2bd46']
          : ['#7d1f1a', '#b33426', '#d85b2c', '#ed943c'];
      const sx = Math.round(shakeX);

      drawRect(cx - 32 * scale + sx, baseY - 62 * scale, 64 * scale, 22 * scale, colors[0]);
      drawRect(cx - 28 * scale + sx, baseY - 76 * scale, 56 * scale, 24 * scale, colors[1]);
      drawRect(cx - 20 * scale + sx, baseY - 88 * scale, 40 * scale, 18 * scale, colors[2]);
      // Sunlit pixel clusters
      drawRect(cx - 14 * scale + sx, baseY - 84 * scale, 12 * scale, 6 * scale, colors[3]);
      drawRect(cx + 6 * scale + sx, baseY - 74 * scale, 14 * scale, 7 * scale, colors[3]);
      drawRect(cx - 22 * scale + sx, baseY - 68 * scale, 10 * scale, 6 * scale, colors[2]);
    };

    const drawCompostBin = (lidOpen: number) => {
      const bx = BIN_X - 12;
      const by = GROUND_Y - 24;
      // Ground shadow
      drawRect(bx - 2, GROUND_Y + 3, 28, 4, 'rgba(19, 32, 26, 0.22)');
      // Main emerald green bin body
      drawRect(bx, by, 24, 28, '#1b6b4a');
      drawRect(bx + 2, by + 2, 5, 24, '#24875e');
      drawRect(bx + 19, by + 2, 5, 24, '#134e35');
      // Subtle rim & pixel leaf emblem
      drawRect(bx - 1, by, 26, 3, '#103f2b');
      drawRect(bx + 9, by + 11, 6, 6, '#e6f2ec');
      drawRect(bx + 10, by + 12, 4, 4, '#34b17a');
      drawRect(bx + 11, by + 16, 2, 3, '#e6f2ec');

      // Hinged pixel lid (pops upward & tilts when leaves enter)
      const lift = Math.round(lidOpen * 8);
      ctx.save();
      ctx.translate(bx, by - lift);
      ctx.rotate(-lidOpen * 0.48);
      drawRect(-2, -4, 28, 5, '#15553a');
      drawRect(7, -7, 10, 3, '#258c61');
      ctx.restore();
    };

    const drawLamppost = (x: number, t: number) => {
      drawRect(x - 3, GROUND_Y + 1, 8, 3, 'rgba(19, 32, 26, 0.2)');
      drawRect(x - 2, GROUND_Y - 4, 6, 6, '#26332d');
      drawRect(x, GROUND_Y - 56, 2, 52, '#2d3d36');
      drawRect(x - 4, GROUND_Y - 60, 10, 4, '#1f2b26');
      // Glowing lantern head
      const glow = 0.2 + Math.sin(t * 2.4) * 0.05;
      ctx.fillStyle = `rgba(251, 191, 36, ${glow.toFixed(2)})`;
      ctx.fillRect(Math.round(x - 12), Math.round(GROUND_Y - 78), 26, 24);
      drawRect(x - 4, GROUND_Y - 70, 10, 10, '#fde68a');
      drawRect(x - 2, GROUND_Y - 68, 6, 6, '#fffbeb');
      drawRect(x - 5, GROUND_Y - 73, 12, 3, '#1f2b26');
      drawRect(x - 2, GROUND_Y - 76, 6, 3, '#1f2b26');
    };

    const drawParkBench = (birdHop: number, robotResting: boolean) => {
      const bx = BENCH_X - 24;
      const by = GROUND_Y - 16;
      // Ground shadow
      drawRect(bx - 2, GROUND_Y + 3, 54, 4, 'rgba(19, 32, 26, 0.22)');
      // Wrought-iron legs
      drawRect(bx + 3, by + 6, 3, 13, '#27332d');
      drawRect(bx + 44, by + 6, 3, 13, '#27332d');
      drawRect(bx + 3, by - 8, 2, 16, '#27332d');
      drawRect(bx + 45, by - 8, 2, 16, '#27332d');
      // Backrest oak slats
      drawRect(bx, by - 9, 50, 4, '#a66534');
      drawRect(bx, by - 9, 50, 1, '#c9844b');
      drawRect(bx, by - 3, 50, 4, '#94572a');
      drawRect(bx, by - 3, 50, 1, '#b8743d');
      // Seat oak planks
      drawRect(bx - 2, by + 4, 54, 5, '#b36f39');
      drawRect(bx - 2, by + 4, 54, 2, '#d49054');
      // Armrests
      drawRect(bx - 1, by + 1, 5, 3, '#1f2a24');
      drawRect(bx + 46, by + 1, 5, 3, '#1f2a24');

      // Cute perched autumn robin on left bench corner
      const hopY = Math.round(Math.sin(birdHop * Math.PI) * 5);
      const birdX = bx + 4;
      const birdY = by - 14 - hopY;
      drawRect(birdX, birdY, 6, 5, '#7c482b');
      drawRect(birdX + 1, birdY + 2, 4, 3, '#e05a33'); // orange breast
      drawRect(birdX + 5, birdY + 1, 2, 1, '#f59e0b'); // beak
      drawRect(birdX + 4, birdY + 1, 1, 1, '#111827'); // eye
      if (!robotResting) {
        drawRect(birdX - 2, birdY + 3, 2, 1, '#5c331c'); // tail
      }
    };

    const drawRobot = (
      x: number,
      y: number,
      dir: 1 | -1,
      currentMood: RobotMood,
      swing: number,
      wheel: number,
      t: number
    ) => {
      const bob =
        currentMood === 'resting'
          ? Math.sin(t * 2.2) * 0.6
          : currentMood === 'celebrating'
            ? -Math.abs(Math.sin(t * 9)) * 7
            : currentMood === 'startled'
              ? -Math.abs(Math.sin(t * 14)) * 6
              : Math.abs(Math.sin(wheel * 2)) * 1.4;

      const rx = Math.round(x);
      const ry = Math.round(y + bob);

      // Speed lines when hurrying!
      if (currentMood === 'hurrying') {
        const trailDir = -dir;
        drawRect(rx + trailDir * 16, ry - 14, 7, 1, 'rgba(255, 255, 255, 0.72)');
        drawRect(rx + trailDir * 20, ry - 9, 10, 1, 'rgba(255, 255, 255, 0.58)');
        drawRect(rx + trailDir * 15, ry - 4, 6, 1, 'rgba(255, 255, 255, 0.45)');
      }

      // Shadow
      if (currentMood !== 'resting') {
        drawRect(rx - 10, GROUND_Y + 3, 20, 3, 'rgba(19, 32, 26, 0.24)');
      }

      // Wheels / treads
      if (currentMood !== 'resting') {
        drawRect(rx - 8, ry - 1, 16, 5, '#1e2924');
        const treadShift = Math.floor(wheel * 3) % 3;
        drawRect(rx - 6 + treadShift, ry + 1, 2, 2, '#52685e');
        drawRect(rx + treadShift, ry + 1, 2, 2, '#52685e');
        drawRect(rx + 4 - treadShift, ry + 1, 2, 2, '#52685e');
      } else {
        // Dangling little wheel-feet sitting on bench
        drawRect(rx - 6, ry + 1, 4, 4, '#1e2924');
        drawRect(rx + 2, ry + 1, 4, 4, '#1e2924');
      }

      // Torso (cream & Data Dynamos emerald)
      drawRect(rx - 9, ry - 14, 18, 13, '#edf3ee');
      drawRect(rx - 9, ry - 14, 3, 13, '#ffffff');
      drawRect(rx + 6, ry - 14, 3, 13, '#cbd8ce');
      // Emerald eco-chest belt & emblem
      drawRect(rx - 9, ry - 7, 18, 4, '#1b6b4a');
      drawRect(rx - 2, ry - 6, 4, 2, '#6ee7b7');

      // Head + glowing dark visor
      drawRect(rx - 10, ry - 25, 20, 11, '#1b6b4a');
      drawRect(rx - 9, ry - 26, 18, 2, '#288f64');
      drawRect(rx - 8, ry - 23, 16, 7, '#0f1c17');

      // Antenna with glowing emerald tip
      drawRect(rx - 1, ry - 30, 2, 4, '#1b6b4a');
      const tipColor =
        currentMood === 'hurrying'
          ? '#fbbf24'
          : currentMood === 'resting'
            ? '#7dd3fc'
            : '#4ade80';
      drawRect(rx - 2, ry - 32, 4, 2, tipColor);

      // Expressive pixel visor eyes
      const eyeShift = currentMood === 'resting' ? 0 : dir;
      if (currentMood === 'resting') {
        // Peaceful sleeping arcs `- -`
        drawRect(rx - 5, ry - 19, 3, 1, '#7dd3fc');
        drawRect(rx + 2, ry - 19, 3, 1, '#7dd3fc');
      } else if (currentMood === 'hurrying') {
        // Determined slanted eyes `> <` + forehead sweat drop!
        drawRect(rx - 5 + eyeShift, ry - 21, 3, 2, '#fde047');
        drawRect(rx - 4 + eyeShift, ry - 19, 2, 1, '#fde047');
        drawRect(rx + 2 + eyeShift, ry - 21, 3, 2, '#fde047');
        drawRect(rx + 2 + eyeShift, ry - 19, 2, 1, '#fde047');
        // Animated sweat drop
        const dropY = Math.floor((t * 10) % 4);
        drawRect(rx + 8, ry - 25 + dropY, 2, 3, '#7dd3fc');
      } else if (currentMood === 'celebrating' || currentMood === 'startled') {
        // Happy `^ ^` eyes
        drawRect(rx - 5, ry - 21, 3, 1, '#6ee7b7');
        drawRect(rx - 6, ry - 20, 1, 1, '#6ee7b7');
        drawRect(rx - 2, ry - 20, 1, 1, '#6ee7b7');
        drawRect(rx + 2, ry - 21, 3, 1, '#6ee7b7');
        drawRect(rx + 1, ry - 20, 1, 1, '#6ee7b7');
        drawRect(rx + 5, ry - 20, 1, 1, '#6ee7b7');
      } else {
        // Cheerful glowing cyan-mint eyes (with periodic blink)
        const blinking = Math.floor(t * 2.5) % 9 === 0 && (t * 2.5) % 1 < 0.16;
        if (blinking) {
          drawRect(rx - 5 + eyeShift, ry - 19, 3, 1, '#6ee7b7');
          drawRect(rx + 2 + eyeShift, ry - 19, 3, 1, '#6ee7b7');
        } else {
          drawRect(rx - 5 + eyeShift, ry - 21, 3, 3, '#6ee7b7');
          drawRect(rx + 2 + eyeShift, ry - 21, 3, 3, '#6ee7b7');
        }
      }

      // Broom / Tea Mug
      if (currentMood === 'resting') {
        // Warm mug held by resting robot
        drawRect(rx - 12, ry - 11, 5, 5, '#fef3c7');
        drawRect(rx - 13, ry - 10, 1, 3, '#fef3c7');
        // Rising pixel steam
        const st = Math.floor(t * 4) % 4;
        drawRect(rx - 11, ry - 14 - st, 1, 2, 'rgba(255,255,255,0.7)');
        drawRect(rx - 9, ry - 16 - ((st + 2) % 4), 1, 2, 'rgba(255,255,255,0.55)');

        // Push-broom leaning neatly against the right side of the bench
        const leanX = BENCH_X + 24;
        ctx.save();
        ctx.translate(leanX, GROUND_Y + 2);
        ctx.rotate(0.24);
        drawRect(-1, -24, 2, 22, '#9a6234');
        drawRect(-5, -4, 10, 3, '#5c381c');
        drawRect(-6, -1, 12, 4, '#e2b144');
        ctx.restore();
      } else {
        // Articulated arm & sweeping push broom!
        const sweepAngle =
          currentMood === 'celebrating'
            ? -2.1 + Math.sin(t * 14) * 0.4
            : dir * (0.38 + Math.sin(swing) * (currentMood === 'hurrying' ? 0.62 : 0.42));

        ctx.save();
        ctx.translate(rx + dir * 7, ry - 10);
        ctx.rotate(sweepAngle);
        // Handle
        drawRect(-1, -6, 2, 24, '#9a6234');
        // Broom head
        drawRect(-6, 15, 12, 3, '#5c381c');
        // Straw bristles
        drawRect(-7, 18, 14, 5, '#e2b144');
        drawRect(-5, 20, 2, 3, '#b88622');
        drawRect(0, 20, 2, 3, '#b88622');
        drawRect(4, 20, 2, 3, '#b88622');
        ctx.restore();
      }
    };

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      if (document.hidden) {
        lastTime = now;
        return;
      }

      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const t = now / 1000;
      const sim = simRef.current;

      if (!reducedMotion) {
        sim.moodTimer += dt;
        sim.binLidOpen = Math.max(0, sim.binLidOpen - dt * 2.2);
        sim.treeShake = Math.max(0, sim.treeShake - dt * 1.6);
        sim.birdHop = Math.max(0, sim.birdHop - dt * 2.4);

        // Gentle autonomous autumn leaf drops from the park trees
        sim.leafSpawnClock += dt;
        const spawnInterval = sim.mood === 'resting' ? 1.15 : 1.85;
        if (sim.leafSpawnClock >= spawnInterval) {
          sim.leafSpawnClock = 0;
          if (sim.leaves.length < 34) {
            sim.leaves.push(spawnParkLeaf());
          }
        }

        // Update falling & swept park leaves
        const remainingLeaves: ParkLeaf[] = [];
        for (const leaf of sim.leaves) {
          if (!leaf.landed) {
            leaf.x += (leaf.vx + Math.sin(t * 2.4 + leaf.phase) * 10) * dt;
            leaf.y += leaf.vy * dt;
            if (leaf.y >= GROUND_Y + 2 + ((leaf.phase * 10) % 12)) {
              leaf.y = GROUND_Y + 2 + ((leaf.phase * 10) % 12);
              leaf.landed = true;
              leaf.vx = 0;
              leaf.vy = 0;
            }
          } else {
            leaf.x += leaf.vx * dt;
            leaf.y += leaf.vy * dt;
            leaf.vx *= Math.pow(0.06, dt);
            if (leaf.y < GROUND_Y + 2) {
              leaf.vy += 120 * dt;
            } else if (leaf.vy > 0) {
              leaf.y = GROUND_Y + 2 + ((leaf.phase * 7) % 10);
              leaf.vy = 0;
            }
          }

          // Check if leaf reached the green compost bin!
          if (leaf.x <= BIN_X + 12) {
            sim.binLidOpen = 1;
            sim.composted += 1;
            setCompostedCount(sim.composted);
            addSparkles(BIN_X, GROUND_Y - 16, '#4ade80', 4);
            continue;
          }
          leaf.x = Math.min(LOGICAL_W - 14, leaf.x);
          remainingLeaves.push(leaf);
        }
        sim.leaves = remainingLeaves;

        // Robot state machine
        const landedLeaves = sim.leaves.filter((l) => l.landed);
        let rightmostLeafX = 0;
        for (const l of landedLeaves) {
          if (l.x > rightmostLeafX) rightmostLeafX = l.x;
        }

        if (sim.mood === 'startled') {
          if (sim.moodTimer > 0.55) {
            syncMood('hurrying');
          }
        } else if (sim.mood === 'celebrating') {
          if (sim.moodTimer > 2.2) {
            syncMood('heading_to_bench');
          }
        } else if (sim.mood === 'heading_to_bench') {
          const targetX = BENCH_X - 4;
          const dx = targetX - sim.robotX;
          if (Math.abs(dx) < 3) {
            sim.robotX = targetX;
            sim.birdHop = 1;
            addBubble(BENCH_X, GROUND_Y - 36, 'Ah~', '#bae6fd');
            syncMood('resting');
          } else {
            sim.robotDir = dx > 0 ? 1 : -1;
            sim.robotX += sim.robotDir * 44 * dt;
            sim.wheelAngle += dt * 7;
          }
        } else if (sim.mood === 'resting') {
          sim.energy = Math.min(100, sim.energy + dt * 11);
          // Occasional sleepy pixel Zzz bubbles
          if (Math.floor((sim.moodTimer - dt) * 0.7) < Math.floor(sim.moodTimer * 0.7)) {
            addBubble(BENCH_X + 4, GROUND_Y - 36, Math.random() < 0.5 ? 'z' : 'Z', '#bae6fd');
          }
          // Wake up when fully recharged OR if too many leaves pile up!
          if ((sim.energy >= 100 && landedLeaves.length >= 6) || landedLeaves.length >= 22) {
            addBubble(BENCH_X, GROUND_Y - 36, landedLeaves.length >= 18 ? '!' : 'Back!', '#fde047');
            syncMood(landedLeaves.length >= 16 ? 'hurrying' : 'sweeping');
          }
        } else {
          // Sweeping or Hurrying!
          const isHurry = sim.mood === 'hurrying';
          const speed = isHurry ? 82 : 42;
          sim.broomSwing += dt * (isHurry ? 16 : 8.5);
          sim.wheelAngle += dt * (isHurry ? 14 : 7);
          sim.energy = Math.max(0, sim.energy - dt * (isHurry ? 5.2 : 3.2));

          if (!isHurry && landedLeaves.length >= 18) {
            addBubble(sim.robotX, GROUND_Y - 34, 'Hurry!', '#fbbf24');
            syncMood('hurrying');
          } else if (landedLeaves.length === 0 && sim.leaves.length <= 2) {
            addBubble(sim.robotX, GROUND_Y - 36, 'Clean!', '#6ee7b7');
            addSparkles(sim.robotX, GROUND_Y - 18, '#fbbf24', 10);
            syncMood('celebrating');
          } else if (sim.energy <= 4 && landedLeaves.length < 22) {
            addBubble(sim.robotX, GROUND_Y - 34, 'Tired~', '#bae6fd');
            syncMood('heading_to_bench');
          } else {
            // Patrol: move behind the rightmost leaf, then sweep leftward toward the green compost bin!
            if (sim.robotDir === 1) {
              const targetX = Math.min(BENCH_X - 28, Math.max(120, rightmostLeafX + 18));
              sim.robotX += speed * dt;
              if (sim.robotX >= targetX) {
                sim.robotDir = -1;
              }
            } else {
              sim.robotX -= speed * dt;
              // Push leaves ahead of the broom leftward into the green compost bin!
              for (const leaf of sim.leaves) {
                if (leaf.landed && leaf.x <= sim.robotX + 6 && leaf.x >= sim.robotX - 28) {
                  leaf.vx = isHurry ? -135 : -78;
                  leaf.vy = -(12 + Math.random() * 18);
                  if (Math.random() < 0.12) {
                    addSparkles(leaf.x, leaf.y, '#f59e0b', 1);
                  }
                }
              }
              if (sim.robotX <= BIN_X + 26) {
                sim.robotDir = 1;
              }
            }
          }
        }

        // Update sparkles & bubbles
        sim.sparkles = sim.sparkles.filter((sp) => {
          sp.life += dt;
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          sp.vy += 45 * dt;
          return sp.life < sp.maxLife;
        });

        sim.bubbles = sim.bubbles.filter((b) => {
          b.life += dt;
          b.y -= 12 * dt;
          return b.life < b.maxLife;
        });
      }

      // ── RENDER PIXELATED AUTUMN PARK ──
      // Golden afternoon sky bands (pixel-banded gradient)
      drawRect(0, 0, LOGICAL_W, 34, '#e8efe8');
      drawRect(0, 34, LOGICAL_W, 28, '#f0ecdc');
      drawRect(0, 62, LOGICAL_W, 26, '#f6e4c4');
      drawRect(0, 88, LOGICAL_W, 22, '#f3d4a3');

      // Soft warm sun glow behind distant park hills
      drawRect(170, 56, 28, 28, 'rgba(255, 243, 196, 0.55)');
      drawRect(176, 62, 16, 16, '#fff8dc');

      // Drifting pixel clouds
      const cloud1X = ((t * 5) % (LOGICAL_W + 60)) - 40;
      const cloud2X = ((t * 3.4 + 190) % (LOGICAL_W + 70)) - 45;
      drawRect(cloud1X, 16, 26, 6, 'rgba(255,255,255,0.75)');
      drawRect(cloud1X + 5, 12, 16, 5, 'rgba(255,255,255,0.82)');
      drawRect(cloud2X, 28, 32, 6, 'rgba(255,255,255,0.68)');
      drawRect(cloud2X + 7, 24, 18, 5, 'rgba(255,255,255,0.76)');

      // Distant autumn hills
      drawRect(0, 92, LOGICAL_W, 22, '#c5cfba');
      drawRect(22, 86, 98, 12, '#b6c5a9');
      drawRect(185, 84, 130, 14, '#b6c5a9');
      drawRect(0, 102, LOGICAL_W, 14, '#7d9b76');

      // Autumn trees (left and right park groves)
      const shakeOffset = Math.sin(t * 42) * sim.treeShake * 3.5;
      drawPixelTree(88, 114, 0.85, shakeOffset * 0.7, 'crimson');
      drawPixelTree(244, 113, 0.78, -shakeOffset * 0.6, 'amber');
      drawPixelTree(16, 118, 1.05, shakeOffset, 'amber');
      drawPixelTree(342, 118, 1.0, -shakeOffset, 'crimson');

      // Lush park lawn & stone walkway
      drawRect(0, 110, LOGICAL_W, 12, '#628459');
      drawRect(0, 114, LOGICAL_W, 4, '#54734b');
      // Warm flagstone park path where leaves land & Broom-Bot sweeps
      drawRect(0, 118, LOGICAL_W, 26, '#d9cfc0');
      drawRect(0, 118, LOGICAL_W, 2, '#b8ab98');
      drawRect(0, 142, LOGICAL_W, 10, '#5a7852');
      // Subtle pixel paving stones
      for (let sx = 12; sx < LOGICAL_W; sx += 38) {
        drawRect(sx, 126, 22, 1, '#c7bba8');
        drawRect(sx + 16, 134, 18, 1, '#c7bba8');
      }

      // Park props: lamppost, green compost bin, park bench
      drawLamppost(148, t);
      drawCompostBin(sim.binLidOpen);
      drawParkBench(sim.birdHop, sim.mood === 'resting');

      // Fallen & tumbling park leaves
      for (const leaf of sim.leaves) {
        drawRect(leaf.x, leaf.y, leaf.size, leaf.size - 1, leaf.color);
        drawRect(leaf.x + 1, leaf.y + leaf.size - 2, Math.max(1, leaf.size - 2), 1, leaf.shade);
      }

      // Broom-Bot (either seated on the park bench or sweeping along the path!)
      if (sim.mood === 'resting') {
        drawRobot(BENCH_X + 2, GROUND_Y - 12, -1, sim.mood, sim.broomSwing, sim.wheelAngle, t);
      } else {
        drawRobot(sim.robotX, GROUND_Y, sim.robotDir, sim.mood, sim.broomSwing, sim.wheelAngle, t);
      }

      // Sparkles
      for (const sp of sim.sparkles) {
        ctx.globalAlpha = Math.max(0, 1 - sp.life / sp.maxLife);
        drawRect(sp.x, sp.y, sp.size, sp.size, sp.color);
      }
      ctx.globalAlpha = 1;

      // Pixel speech / reaction bubbles
      ctx.font = 'bold 7px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      for (const b of sim.bubbles) {
        const alpha = Math.max(0, 1 - b.life / b.maxLife);
        ctx.globalAlpha = alpha;
        const w = Math.max(16, b.text.length * 5 + 8);
        drawRect(b.x - w / 2, b.y - 8, w, 10, 'rgba(15, 28, 23, 0.82)');
        ctx.fillStyle = b.color;
        ctx.fillText(b.text, Math.round(b.x), Math.round(b.y - 1));
      }
      ctx.globalAlpha = 1;
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [addBubble, addSparkles, syncMood]);

  return (
    <section
      data-testid="autumn-park-robot-section"
      aria-label="Interactive autumn park leaf-sweeping robot"
      className="relative z-10 bg-[#ebf0e9]"
    >
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 md:px-10 pt-2 pb-10 sm:pb-12">
        <div className="rounded-xl overflow-hidden border border-[var(--color-line)] bg-[var(--color-surface)]">
          {/* Interactive Pixelated Autumn Park Canvas */}
          <div className="relative w-full aspect-[360/152] bg-[#e8efe8] overflow-hidden">
            <canvas
              ref={canvasRef}
              data-testid="autumn-park-canvas"
              onClick={handleCanvasClick}
              title="Click the trees to drop autumn leaves, click Broom-Bot to wake or boost it, or click the park bench for a rest!"
              className="w-full h-full block cursor-pointer"
              style={{ imageRendering: 'pixelated' }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-black/[0.06]"
            />

            {/* Subtle top-left compost tally */}
            <div className="pointer-events-none absolute top-2.5 left-2.5 sm:top-4 sm:left-4 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#101a16]/75 backdrop-blur-sm text-white text-[11px] font-mono tabular-nums">
              <Leaf className="w-3.5 h-3.5 text-[#52c790]" />
              <span data-testid="park-compost-count">{compostedCount} leaves composted</span>
            </div>

            {/* Subtle top-right interactive hint */}
            <div className="pointer-events-none hidden sm:inline-flex items-center gap-1.5 absolute top-4 right-4 px-2.5 py-1 rounded-lg bg-[#101a16]/60 backdrop-blur-sm text-white/90 text-[11px]">
              <span>Click sky, robot, bin, or park bench to interact</span>
            </div>
          </div>

          {/* Grounded Interactive Controls Strip */}
          <div className="px-4 sm:px-6 py-3.5 bg-[var(--color-canvas)] border-t border-[var(--color-line)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-2.5 min-w-0">
              <span
                className={`w-2 h-2 rounded-full shrink-0 mt-1 sm:mt-0 ${
                  mood === 'hurrying'
                    ? 'bg-[#d96b27]'
                    : mood === 'resting'
                      ? 'bg-[#4695cf]'
                      : 'bg-[var(--color-wet)]'
                }`}
              />
              <p
                data-testid="park-robot-status"
                data-mood={mood}
                className="text-xs sm:text-sm leading-snug text-[var(--color-ink-muted)]"
              >
                {MOOD_CAPTIONS[mood]}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                data-testid="park-shake-trees-btn"
                onClick={() => handleShakeTrees()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] text-[var(--color-ink)] hover:border-[#d96b27]/50 hover:bg-[#fdf5ee] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Wind className="w-3.5 h-3.5 text-[#c25b22]" />
                <span>Drop Leaves</span>
              </button>

              <button
                type="button"
                data-testid="park-hurry-btn"
                onClick={handleHurryMode}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                  mood === 'hurrying'
                    ? 'border-[#d96b27] bg-[#d96b27] text-white'
                    : 'border-[var(--color-line)] bg-[var(--color-surface)] text-[var(--color-ink)] hover:border-[var(--color-wet)]/50 hover:bg-[var(--color-wet-soft)]'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Hurry Sweep</span>
              </button>

              <button
                type="button"
                data-testid="park-rest-btn"
                onClick={handleBenchRest}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                  mood === 'resting' || mood === 'heading_to_bench'
                    ? 'border-[var(--color-dry)] bg-[var(--color-dry)] text-white'
                    : 'border-[var(--color-line)] bg-[var(--color-surface)] text-[var(--color-ink)] hover:border-[var(--color-dry)]/50 hover:bg-[var(--color-dry-soft)]'
                }`}
              >
                <Coffee className="w-3.5 h-3.5" />
                <span>Bench Rest</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
