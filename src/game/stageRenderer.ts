import {
  CampusPickup,
  FighterRuntime,
  FloatingCallout,
  HitSpark,
  ProjectileEntity,
  StageDefinition,
} from './types';
import { getFighterSprite } from './pixelRenderer';

export const ARENA_W = 1280;
export const ARENA_H = 720;
export const GROUND_Y = 602;

const staticStageCache = new Map<string, HTMLCanvasElement>();

function pxRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawSchoolBuildingBackdrop(ctx: CanvasRenderingContext2D, wallColor: string, trimColor: string) {
  // Main 2-story school facade
  pxRect(ctx, 180, 175, 920, 290, wallColor);
  pxRect(ctx, 170, 165, 940, 14, trimColor);
  pxRect(ctx, 510, 130, 260, 45, trimColor);
  // Clock on pediment
  pxRect(ctx, 622, 136, 36, 36, '#0f172a');
  pxRect(ctx, 626, 140, 28, 28, '#f8fafc');
  pxRect(ctx, 639, 145, 2, 10, '#0f172a');
  pxRect(ctx, 639, 153, 8, 2, '#dc2626');

  // Windows grid
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 10; col++) {
      if (col >= 4 && col <= 5 && row === 1) continue; // main entrance gap
      const wx = 215 + col * 86;
      const wy = 205 + row * 95;
      pxRect(ctx, wx, wy, 56, 62, '#1e293b');
      pxRect(ctx, wx + 4, wy + 4, 48, 54, '#38bdf8');
      pxRect(ctx, wx + 4, wy + 4, 16, 54, '#7dd3fc');
      pxRect(ctx, wx + 26, wy + 4, 3, 54, '#1e293b');
      pxRect(ctx, wx + 4, wy + 30, 48, 3, '#1e293b');
    }
  }

  // Grand double entrance doors & steps
  pxRect(ctx, 540, 295, 200, 170, '#0f172a');
  pxRect(ctx, 550, 305, 86, 160, '#0284c7');
  pxRect(ctx, 644, 305, 86, 160, '#0284c7');
  for (let s = 0; s < 4; s++) {
    pxRect(ctx, 500 - s * 16, 465 + s * 10, 280 + s * 32, 10, s % 2 === 0 ? '#cbd5e1' : '#94a3b8');
  }
}

function getStaticStageLayer(stage: StageDefinition): HTMLCanvasElement {
  const cached = staticStageCache.get(stage.id);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = ARENA_W;
  c.height = ARENA_H;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  // Sky / Ceiling gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  skyGrad.addColorStop(0, stage.skyTop);
  skyGrad.addColorStop(1, stage.skyBottom);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, ARENA_W, GROUND_Y);

  switch (stage.id) {
    case 'courtyard': {
      // Distant trees & bushes
      pxRect(ctx, 0, 380, ARENA_W, 130, '#166534');
      drawSchoolBuildingBackdrop(ctx, '#e2c097', '#92400e');
      // Bulletin board left
      pxRect(ctx, 40, 305, 210, 155, '#78350f');
      pxRect(ctx, 52, 317, 186, 131, '#d6b384');
      pxRect(ctx, 64, 330, 50, 40, '#f8fafc');
      pxRect(ctx, 124, 330, 50, 40, '#fef08a');
      pxRect(ctx, 184, 330, 44, 40, '#bae6fd');
      pxRect(ctx, 64, 382, 100, 48, '#fed7aa');
      // Benches & flowerbeds
      pxRect(ctx, 30, 465, 250, 40, '#15803d');
      pxRect(ctx, 990, 465, 260, 40, '#15803d');
      pxRect(ctx, 995, 445, 190, 14, '#92400e');
      pxRect(ctx, 1005, 459, 10, 22, '#451a03');
      pxRect(ctx, 1165, 459, 10, 22, '#451a03');
      break;
    }
    case 'hallways': {
      // Ceiling panels & fluorescent lights
      pxRect(ctx, 0, 0, ARENA_W, 120, '#0f172a');
      for (let lx = 120; lx < ARENA_W; lx += 280) {
        pxRect(ctx, lx, 68, 150, 18, '#e0f2fe');
      }
      // Hallway wall
      pxRect(ctx, 0, 120, ARENA_W, 385, '#334155');
      pxRect(ctx, 0, 330, ARENA_W, 12, '#1e293b');
      // Lockers row left & right
      for (let i = 0; i < 8; i++) {
        const lx = 40 + i * 54;
        pxRect(ctx, lx, 220, 50, 285, '#1d4ed8');
        pxRect(ctx, lx + 4, 224, 42, 277, '#2563eb');
        pxRect(ctx, lx + 12, 240, 26, 6, '#0f172a');
        pxRect(ctx, lx + 12, 252, 26, 6, '#0f172a');
        pxRect(ctx, lx + 38, 350, 5, 16, '#94a3b8');
      }
      // Classroom Double Doors Center
      pxRect(ctx, 530, 195, 220, 310, '#1e293b');
      pxRect(ctx, 545, 210, 90, 295, '#78350f');
      pxRect(ctx, 645, 210, 90, 295, '#78350f');
      pxRect(ctx, 565, 235, 50, 90, '#38bdf8');
      pxRect(ctx, 665, 235, 50, 90, '#38bdf8');
      // Trophy case right
      pxRect(ctx, 810, 200, 420, 305, '#1e293b');
      pxRect(ctx, 825, 215, 390, 190, '#0f172a');
      for (let t = 0; t < 4; t++) {
        pxRect(ctx, 870 + t * 90, 280, 34, 48, '#fbbf24');
        pxRect(ctx, 862 + t * 90, 270, 50, 14, '#f59e0b');
      }
      break;
    }
    case 'classroom': {
      // Back wall
      pxRect(ctx, 0, 0, ARENA_W, 505, '#fef3c7');
      pxRect(ctx, 0, 410, ARENA_W, 95, '#d97706');
      // Windows on left
      for (let w = 0; w < 2; w++) {
        const wx = 45 + w * 185;
        pxRect(ctx, wx, 85, 155, 250, '#78350f');
        pxRect(ctx, wx + 10, 95, 135, 230, '#bae6fd');
        pxRect(ctx, wx + 74, 95, 8, 230, '#78350f');
        pxRect(ctx, wx + 10, 200, 135, 8, '#78350f');
      }
      // Giant Chalkboard
      pxRect(ctx, 430, 95, 540, 250, '#78350f');
      pxRect(ctx, 446, 111, 508, 218, '#14532d');
      pxRect(ctx, 446, 329, 508, 16, '#92400e');
      // Chalk text & geometry lines
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = 'bold 20px monospace';
      ctx.fillText('E = mc²   |   F = m·a', 480, 165);
      ctx.fillText('ROUND 1: NO EXCUSES!', 480, 225);
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.7)';
      ctx.lineWidth = 3;
      ctx.strokeRect(770, 155, 120, 110);
      // School clock & world map
      pxRect(ctx, 1020, 100, 210, 160, '#1e293b');
      pxRect(ctx, 1032, 112, 186, 136, '#38bdf8');
      pxRect(ctx, 1055, 135, 55, 45, '#22c55e');
      pxRect(ctx, 1135, 145, 65, 60, '#22c55e');
      // Student Desks in midground
      for (let d = 0; d < 5; d++) {
        const dx = 120 + d * 235;
        pxRect(ctx, dx, 440, 140, 16, '#b45309');
        pxRect(ctx, dx + 14, 456, 12, 52, '#334155');
        pxRect(ctx, dx + 114, 456, 12, 52, '#334155');
      }
      break;
    }
    case 'gym': {
      pxRect(ctx, 0, 0, ARENA_W, 505, '#1e293b');
      // Championship banners
      const bannerColors = ['#dc2626', '#2563eb', '#f59e0b', '#16a34a'];
      for (let i = 0; i < 4; i++) {
        pxRect(ctx, 130 + i * 290, 40, 110, 140, bannerColors[i]);
        pxRect(ctx, 142 + i * 290, 55, 86, 14, '#f8fafc');
      }
      // Bleachers
      for (let tier = 0; tier < 5; tier++) {
        pxRect(ctx, 60, 280 + tier * 44, 1160, 32, tier % 2 === 0 ? '#78350f' : '#92400e');
      }
      // Basketball Hoops Left & Right
      pxRect(ctx, 70, 180, 16, 325, '#475569');
      pxRect(ctx, 86, 180, 90, 68, '#f8fafc');
      pxRect(ctx, 104, 196, 54, 38, '#dc2626');
      pxRect(ctx, 1194, 180, 16, 325, '#475569');
      pxRect(ctx, 1104, 180, 90, 68, '#f8fafc');
      pxRect(ctx, 1122, 196, 54, 38, '#dc2626');
      break;
    }
    case 'library': {
      pxRect(ctx, 0, 0, ARENA_W, 505, '#291a14');
      // Tall bookshelves
      for (let s = 0; s < 5; s++) {
        const bx = 55 + s * 245;
        pxRect(ctx, bx, 70, 210, 435, '#451a03');
        pxRect(ctx, bx + 12, 85, 186, 405, '#1c0f07');
        for (let shelf = 0; shelf < 5; shelf++) {
          const sy = 155 + shelf * 75;
          pxRect(ctx, bx + 12, sy, 186, 10, '#78350f');
          for (let b = 0; b < 11; b++) {
            const bookColors = ['#dc2626', '#2563eb', '#16a34a', '#d97706', '#7c3aed', '#0d9488'];
            const bh = 42 + ((b * 7 + shelf * 5) % 18);
            pxRect(ctx, bx + 18 + b * 16, sy - bh, 13, bh, bookColors[(b + shelf + s) % bookColors.length]);
          }
        }
      }
      // Reading tables with green banker lamps
      for (let t = 0; t < 2; t++) {
        const tx = 210 + t * 590;
        pxRect(ctx, tx, 450, 270, 18, '#78350f');
        pxRect(ctx, tx + 24, 468, 16, 42, '#451a03');
        pxRect(ctx, tx + 230, 468, 16, 42, '#451a03');
        pxRect(ctx, tx + 115, 422, 40, 14, '#15803d');
        pxRect(ctx, tx + 131, 436, 8, 14, '#fbbf24');
      }
      break;
    }
    case 'sports_field': {
      // School building silhouette in distance (homage to user image 4)
      pxRect(ctx, 140, 260, 1000, 175, '#d6b384');
      pxRect(ctx, 130, 250, 1020, 14, '#92400e');
      for (let col = 0; col < 14; col++) {
        pxRect(ctx, 175 + col * 68, 285, 42, 48, '#0284c7');
        pxRect(ctx, 175 + col * 68, 355, 42, 48, '#0284c7');
      }
      // Track & fence
      pxRect(ctx, 0, 435, ARENA_W, 70, '#b91c1c');
      pxRect(ctx, 0, 455, ARENA_W, 4, '#f8fafc');
      pxRect(ctx, 0, 482, ARENA_W, 4, '#f8fafc');
      // Goalposts left & right
      pxRect(ctx, 40, 320, 14, 185, '#f8fafc');
      pxRect(ctx, 1226, 320, 14, 185, '#f8fafc');
      // Floodlights
      pxRect(ctx, 160, 90, 14, 345, '#475569');
      pxRect(ctx, 130, 70, 74, 36, '#1e293b');
      pxRect(ctx, 138, 78, 58, 20, '#fef08a');
      pxRect(ctx, 1106, 90, 14, 345, '#475569');
      pxRect(ctx, 1076, 70, 74, 36, '#1e293b');
      pxRect(ctx, 1084, 78, 58, 20, '#fef08a');
      break;
    }
    case 'rooftop': {
      // Sun disc on horizon
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(640, 340, 92, 0, Math.PI * 2);
      ctx.fill();
      // City skyline silhouettes
      const buildings = [80, 140, 110, 190, 130, 220, 160, 140, 200, 120, 170, 110];
      for (let i = 0; i < buildings.length; i++) {
        pxRect(ctx, i * 110, 435 - buildings[i], 96, buildings[i] + 10, '#312e81');
      }
      // Chain-link fence & concrete parapet
      pxRect(ctx, 0, 455, ARENA_W, 55, '#64748b');
      pxRect(ctx, 0, 450, ARENA_W, 8, '#94a3b8');
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.32)';
      ctx.lineWidth = 2;
      for (let fx = 0; fx < ARENA_W; fx += 24) {
        ctx.beginPath();
        ctx.moveTo(fx, 320);
        ctx.lineTo(fx + 24, 450);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(fx + 24, 320);
        ctx.lineTo(fx, 450);
        ctx.stroke();
      }
      // Water tower & AC units
      pxRect(ctx, 80, 220, 110, 100, '#475569');
      pxRect(ctx, 96, 320, 14, 135, '#334155');
      pxRect(ctx, 160, 320, 14, 135, '#334155');
      pxRect(ctx, 1040, 360, 160, 95, '#94a3b8');
      pxRect(ctx, 1060, 375, 58, 58, '#1e293b');
      break;
    }
    case 'cafeteria': {
      pxRect(ctx, 0, 0, ARENA_W, 505, '#fef3c7');
      pxRect(ctx, 0, 350, ARENA_W, 155, '#f59e0b');
      // Serving counter & menu board
      pxRect(ctx, 260, 115, 760, 120, '#14532d');
      pxRect(ctx, 272, 127, 736, 96, '#064e3b');
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 22px monospace';
      ctx.fillText('CAFETERIA MENU  |  SANDWICH  JUICE  SPECIAL', 325, 182);
      // Vending machines left
      pxRect(ctx, 50, 220, 130, 285, '#dc2626');
      pxRect(ctx, 64, 238, 102, 130, '#bae6fd');
      pxRect(ctx, 64, 395, 102, 42, '#0f172a');
      // Counter
      pxRect(ctx, 260, 355, 760, 150, '#94a3b8');
      pxRect(ctx, 250, 345, 780, 18, '#e2e8f0');
      // Lunch tables
      pxRect(ctx, 1060, 420, 180, 18, '#f8fafc');
      pxRect(ctx, 1080, 438, 16, 68, '#475569');
      pxRect(ctx, 1200, 438, 16, 68, '#475569');
      break;
    }
  }

  // Floor plane with perspective tile lines
  const floorGrad = ctx.createLinearGradient(0, 505, 0, ARENA_H);
  floorGrad.addColorStop(0, stage.floorTop);
  floorGrad.addColorStop(1, stage.floorBottom);
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, 505, ARENA_W, ARENA_H - 505);
  pxRect(ctx, 0, 502, ARENA_W, 6, 'rgba(0,0,0,0.35)');

  // Perspective floor grid lines
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.16)';
  ctx.lineWidth = 2;
  for (let i = -8; i <= 8; i++) {
    ctx.beginPath();
    ctx.moveTo(ARENA_W / 2 + i * 85, 505);
    ctx.lineTo(ARENA_W / 2 + i * 165, ARENA_H);
    ctx.stroke();
  }
  for (let y = 535; y < ARENA_H; y += 38) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(ARENA_W, y);
    ctx.stroke();
  }

  // Ambient lighting tint
  ctx.fillStyle = stage.ambientLight;
  ctx.fillRect(0, 0, ARENA_W, ARENA_H);

  staticStageCache.set(stage.id, c);
  return c;
}

function drawAnimatedStageProps(
  ctx: CanvasRenderingContext2D,
  stage: StageDefinition,
  tick: number
) {
  if (stage.id === 'courtyard') {
    // Swaying palm trees & cheering background students
    const sway = Math.round(Math.sin(tick * 0.04) * 5);
    for (const px of [375, 895]) {
      pxRect(ctx, px, 220, 18, 260, '#92400e');
      ctx.fillStyle = '#16a34a';
      for (let f = -2; f <= 2; f++) {
        ctx.fillRect(px - 45 + f * 22 + sway, 195 + Math.abs(f) * 8, 38, 14);
      }
    }
    // Cheering spectators on right bench
    const bounce = Math.round(Math.abs(Math.sin(tick * 0.12)) * 5);
    for (let s = 0; s < 3; s++) {
      const sx = 1015 + s * 58;
      const sy = 412 - (s % 2 === 0 ? bounce : 0);
      pxRect(ctx, sx, sy, 22, 32, s === 0 ? '#dc2626' : s === 1 ? '#2563eb' : '#f59e0b');
      pxRect(ctx, sx + 4, sy - 16, 14, 15, '#d49a6a');
      pxRect(ctx, sx + 4, sy - 19, 14, 6, '#1e293b');
    }
  } else if (stage.id === 'rooftop') {
    // Drifting clouds & fluttering flag
    const cx = (tick * 0.6) % (ARENA_W + 200) - 100;
    pxRect(ctx, cx, 95, 130, 26, 'rgba(255,255,255,0.4)');
    pxRect(ctx, cx + 25, 80, 75, 18, 'rgba(255,255,255,0.45)');
    const wave = Math.round(Math.sin(tick * 0.15) * 4);
    pxRect(ctx, 1140, 250, 6, 200, '#e2e8f0');
    pxRect(ctx, 1146, 255 + wave, 64, 34, '#f59e0b');
  } else if (stage.id === 'gym') {
    // Scoreboard blinking LED
    pxRect(ctx, 540, 70, 200, 76, '#0f172a');
    pxRect(ctx, 548, 78, 184, 60, '#1e293b');
    ctx.fillStyle = tick % 60 < 45 ? '#ef4444' : '#fbbf24';
    ctx.font = 'bold 26px monospace';
    ctx.fillText('HOME  88 : 88  VIS', 562, 117);
  } else if (stage.id === 'library') {
    // Floating sunbeam dust motes
    ctx.fillStyle = 'rgba(253, 224, 71, 0.35)';
    for (let i = 0; i < 14; i++) {
      const mx = (i * 97 + tick * 0.3) % ARENA_W;
      const my = 120 + ((i * 53 + Math.sin(tick * 0.03 + i) * 24) % 360);
      ctx.fillRect(mx, my, 4, 4);
    }
  } else if (stage.id === 'sports_field') {
    // Drifting clouds
    const cx = (tick * 0.45) % (ARENA_W + 220) - 110;
    pxRect(ctx, cx, 75, 160, 30, 'rgba(255,255,255,0.7)');
    pxRect(ctx, cx + 30, 56, 90, 22, 'rgba(255,255,255,0.85)');
  }

  // Atmospheric epic lighting & floating particles across stages
  if (stage.id === 'courtyard' || stage.id === 'sports_field') {
    // Drifting cherry-blossom / golden petals
    for (let i = 0; i < 16; i++) {
      const px = (i * 113 + tick * (1.2 + (i % 3) * 0.4)) % (ARENA_W + 40) - 20;
      const py = ((i * 67 + tick * 0.9 + Math.sin(tick * 0.05 + i) * 20) % 520);
      pxRect(ctx, px, py, 6, 4, stage.id === 'courtyard' ? '#fda4af' : '#fef08a');
    }
  } else if (stage.id === 'rooftop') {
    // Sunset light beams & wind streaks
    ctx.fillStyle = 'rgba(251, 146, 60, 0.14)';
    ctx.beginPath();
    ctx.moveTo(640, 260);
    ctx.lineTo(140, GROUND_Y);
    ctx.lineTo(1140, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    for (let i = 0; i < 6; i++) {
      const wx = ((tick * 6 + i * 240) % (ARENA_W + 200)) - 200;
      ctx.fillRect(wx, 180 + i * 48, 85, 2);
    }
  } else if (stage.id === 'gym' || stage.id === 'cafeteria') {
    // Dramatic overhead spotlight beams
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    for (const sx of [340, 640, 940]) {
      ctx.beginPath();
      ctx.moveTo(sx - 30, 0);
      ctx.lineTo(sx + 30, 0);
      ctx.lineTo(sx + 160, GROUND_Y);
      ctx.lineTo(sx - 160, GROUND_Y);
      ctx.closePath();
      ctx.fill();
    }
  } else if (stage.id === 'hallways' || stage.id === 'classroom') {
    // Diagonal window sun shafts
    ctx.fillStyle = 'rgba(254, 240, 138, 0.08)';
    for (const wx of [180, 480, 820]) {
      ctx.beginPath();
      ctx.moveTo(wx, 80);
      ctx.lineTo(wx + 110, 80);
      ctx.lineTo(wx + 280, GROUND_Y);
      ctx.lineTo(wx + 110, GROUND_Y);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawAnimeSpeedLines(ctx: CanvasRenderingContext2D, tick: number, color: string) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  const cx = ARENA_W / 2;
  const cy = ARENA_H / 2 - 40;
  for (let i = 0; i < 28; i++) {
    const angle = (i / 28) * Math.PI * 2 + (tick % 3) * 0.04;
    const inner = 260 + ((i * 37) % 120);
    const outer = 780;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
    ctx.lineTo(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer);
    ctx.stroke();
  }
  ctx.restore();
}

export function renderArenaFrame(
  ctx: CanvasRenderingContext2D,
  stage: StageDefinition,
  p1: FighterRuntime,
  p2: FighterRuntime,
  projectiles: ProjectileEntity[],
  sparks: HitSpark[],
  callouts: FloatingCallout[],
  pickups: CampusPickup[],
  shakeX: number,
  shakeY: number,
  superFlashTimer: number,
  tick: number,
  koSlowMoTimer = 0
) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // Dynamic fighting camera zoom based on fighter distance + super/KO drama
  const dist = Math.abs(p1.x - p2.x);
  let targetZoom = dist < 320 ? 1.09 : dist < 520 ? 1.04 : 1.0;
  if (superFlashTimer > 0 || koSlowMoTimer > 0) {
    targetZoom = 1.13;
  }
  const midX = Math.max(ARENA_W * 0.34, Math.min(ARENA_W * 0.66, (p1.x + p2.x) / 2));
  const midY = GROUND_Y - 120;

  ctx.translate(ARENA_W / 2 + Math.round(shakeX), ARENA_H / 2 + Math.round(shakeY));
  ctx.scale(targetZoom, targetZoom);
  ctx.translate(-midX + (midX - ARENA_W / 2) * 0.35, -(midY - ARENA_H / 2) * 0.25 - ARENA_H / 2);

  // 1. Static stage layer
  ctx.drawImage(getStaticStageLayer(stage), 0, 0);

  // 2. Animated stage props & atmospheric light/particles
  drawAnimatedStageProps(ctx, stage, tick);

  // 3. Super Flash / K.O. dramatic dark freeze + anime speed lines
  if (superFlashTimer > 0) {
    ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
    ctx.fillRect(0, 0, ARENA_W, ARENA_H);
    drawAnimeSpeedLines(ctx, tick, 'rgba(250, 204, 21, 0.45)');
  } else if (koSlowMoTimer > 0) {
    ctx.fillStyle = koSlowMoTimer > 18 ? 'rgba(255, 255, 255, 0.25)' : 'rgba(127, 29, 29, 0.24)';
    ctx.fillRect(0, 0, ARENA_W, ARENA_H);
    drawAnimeSpeedLines(ctx, tick, 'rgba(248, 113, 113, 0.5)');
  }

  // 4. Campus Pickups
  for (const item of pickups) {
    const pulse = Math.sin(tick * 0.18) * 4;
    ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
    ctx.beginPath();
    ctx.arc(item.x, item.y - 20, 30 + pulse, 0, Math.PI * 2);
    ctx.fill();

    pxRect(ctx, item.x - 16, item.y - 36, 32, 32, '#1e293b');
    pxRect(
      ctx,
      item.x - 13,
      item.y - 33,
      26,
      26,
      item.kind === 'heal'
        ? '#22c55e'
        : item.kind === 'energy'
          ? '#38bdf8'
          : item.kind === 'guard'
            ? '#f59e0b'
            : '#a855f7'
    );
    pxRect(ctx, item.x - 9, item.y - 29, 18, 6, '#ffffff');
  }

  // 5. Fighter Ground Shadows
  for (const f of [p1, p2]) {
    const airFactor = Math.max(0.45, 1 + f.y / 320);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(f.x, GROUND_Y + 4, 46 * airFactor, 12 * airFactor, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 6. Fighters + Rage Aura + Afterimages
  const drawOrder = p1.action === 'hitstun' && p2.action !== 'hitstun' ? [p1, p2] : [p2, p1];
  for (const f of drawOrder) {
    // RAGE AURA when HP <= 30%
    if (f.hp > 0 && f.hp / f.maxHp <= 0.3) {
      const flicker = Math.sin(tick * 0.45 + f.slot) * 6;
      ctx.fillStyle = 'rgba(239, 68, 68, 0.24)';
      ctx.beginPath();
      ctx.ellipse(f.x, GROUND_Y + f.y - 82, 54 + flicker, 94 + flicker, 0, 0, Math.PI * 2);
      ctx.fill();
      for (let flame = 0; flame < 5; flame++) {
        const fx = f.x - 28 + flame * 14 + Math.sin(tick * 0.3 + flame) * 4;
        const fy = GROUND_Y + f.y - ((tick * 4 + flame * 35) % 145);
        pxRect(ctx, fx, fy, 6, 10, flame % 2 === 0 ? '#f97316' : '#facc15');
      }
    }

    // Afterimages for dodge / special / super
    for (const ghost of f.afterimages) {
      const sprite = getFighterSprite(f.profile, ghost.action, ghost.frame);
      ctx.save();
      ctx.globalAlpha = ghost.alpha * 0.45;
      ctx.translate(Math.round(ghost.x), Math.round(GROUND_Y + ghost.y));
      ctx.scale(ghost.facing * 2.55, 2.55);
      ctx.drawImage(sprite, -48, -98);
      ctx.restore();
    }

    const sprite = getFighterSprite(f.profile, f.action, f.actionFrame);
    ctx.save();
    if (f.invulnFrames > 0 && Math.floor(tick / 2) % 2 === 0) {
      ctx.globalAlpha = 0.65;
    }
    if (f.speedBoostFrames > 0) {
      ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
      ctx.beginPath();
      ctx.ellipse(f.x, GROUND_Y + f.y - 80, 48, 86, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.translate(Math.round(f.x), Math.round(GROUND_Y + f.y));
    ctx.scale(f.facing * 2.55, 2.55);
    ctx.drawImage(sprite, -48, -98);
    ctx.restore();

    // Crisp P1 / P2 indicator arrow above head
    const tagY = Math.round(GROUND_Y + f.y - 235);
    ctx.fillStyle = f.slot === 1 ? '#38bdf8' : '#ef4444';
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(f.slot === 1 ? 'P1' : 'P2', f.x, tagY);
    ctx.beginPath();
    ctx.moveTo(f.x - 6, tagY + 4);
    ctx.lineTo(f.x + 6, tagY + 4);
    ctx.lineTo(f.x, tagY + 11);
    ctx.closePath();
    ctx.fill();
  }

  // 7. Energy Projectiles
  for (const proj of projectiles) {
    ctx.save();
    ctx.fillStyle = proj.color;
    ctx.beginPath();
    ctx.arc(proj.x, proj.y, proj.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = proj.coreColor;
    ctx.beginPath();
    ctx.arc(proj.x, proj.y, proj.radius * 0.52, 0, Math.PI * 2);
    ctx.fill();
    const dir = proj.vx >= 0 ? -1 : 1;
    pxRect(ctx, proj.x + dir * proj.radius, proj.y - 6, dir * 24, 12, proj.color);
    ctx.restore();
  }

  // 8. Hit Sparks & Dust
  for (const sp of sparks) {
    const progress = sp.frame / sp.maxFrames;
    const alpha = 1 - progress;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(sp.x, sp.y);
    ctx.rotate(sp.angle);
    if (sp.kind === 'block') {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 14 + progress * 28, -0.9, 0.9);
      ctx.stroke();
    } else if (sp.kind === 'dust') {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(-10 - progress * 16, -6, 12, 8);
      ctx.fillRect(6 + progress * 16, -8, 10, 6);
    } else {
      const size = sp.kind === 'special' ? 48 : sp.kind === 'heavy' ? 36 : 24;
      ctx.fillStyle = sp.color;
      ctx.fillRect(-size * (1 - progress * 0.3), -4, size * 2 * (1 - progress * 0.3), 8);
      ctx.fillRect(-4, -size * (1 - progress * 0.3), 8, size * 2 * (1 - progress * 0.3));
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-8, -8, 16, 16);
    }
    ctx.restore();
  }

  // 9. Floating Combat Callouts
  for (const callout of callouts) {
    const alpha = 1 - callout.frame / callout.maxFrames;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '900 20px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#09090b';
    ctx.fillText(callout.text, callout.x + 2, callout.y - callout.frame * 0.7 + 2);
    ctx.fillStyle = callout.color;
    ctx.fillText(callout.text, callout.x, callout.y - callout.frame * 0.7);
    ctx.restore();
  }

  ctx.restore();

  // Subtle cinematic edge vignette for epic mood
  const vig = ctx.createRadialGradient(
    ARENA_W / 2,
    ARENA_H / 2,
    ARENA_W * 0.35,
    ARENA_W / 2,
    ARENA_H / 2,
    ARENA_W * 0.72
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(2,6,23,0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, ARENA_W, ARENA_H);
}
