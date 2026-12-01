import { FighterAction, FighterAppearance, FighterProfile } from './types';

const SPRITE_W = 112;
const SPRITE_H = 112;
const FOOT_X = 48;
const FOOT_Y = 98;

const spriteCache = new Map<string, HTMLCanvasElement>();
const portraitCache = new Map<string, string>();

interface PoseAngles {
  bodyOffsetX: number;
  bodyOffsetY: number;
  torsoTilt: number; // radians
  headOffsetX: number;
  headOffsetY: number;
  frontShoulder: [number, number]; // dx, dy from shoulder
  frontHand: [number, number];
  backShoulder: [number, number];
  backHand: [number, number];
  frontKnee: [number, number];
  frontFoot: [number, number];
  backKnee: [number, number];
  backFoot: [number, number];
  punchSize?: number;
  kickSize?: number;
  crouchFactor?: number;
  knockdown?: boolean;
  scarfWave?: number;
}

function getPose(action: FighterAction, frame: number): PoseAngles {
  const t = frame * 0.22;
  const bob = Math.round(Math.sin(t) * 1.5);

  switch (action) {
    case 'idle':
      return {
        bodyOffsetX: 0,
        bodyOffsetY: bob,
        torsoTilt: 0.06,
        headOffsetX: 1,
        headOffsetY: bob,
        backShoulder: [7, 5],
        backHand: [15, -3 + Math.round(Math.cos(t) * 1.5)],
        frontShoulder: [-4, 7],
        frontHand: [11, 2 - Math.round(Math.sin(t) * 1.5)],
        backKnee: [7, 13],
        backFoot: [12, 26],
        frontKnee: [-6, 13],
        frontFoot: [-11, 26],
        scarfWave: Math.sin(t * 1.2) * 3,
      };
    case 'walk_fwd': {
      const s = Math.sin(frame * 0.35);
      const c = Math.cos(frame * 0.35);
      return {
        bodyOffsetX: 1,
        bodyOffsetY: Math.abs(Math.round(c * 2)) - 1,
        torsoTilt: 0.14,
        headOffsetX: 2,
        headOffsetY: Math.abs(Math.round(c * 2)) - 1,
        backShoulder: [6, 6],
        backHand: [14, -1 + Math.round(s * 3)],
        frontShoulder: [-4, 7],
        frontHand: [10, 3 - Math.round(s * 3)],
        backKnee: [Math.round(s * 9) + 2, 13],
        backFoot: [Math.round(s * 13) + 2, 26 - Math.max(0, Math.round(c * 4))],
        frontKnee: [Math.round(-s * 9) - 2, 13],
        frontFoot: [Math.round(-s * 13) - 2, 26 - Math.max(0, Math.round(-c * 4))],
        scarfWave: -4 + Math.sin(frame * 0.4) * 3,
      };
    }
    case 'walk_back': {
      const s = Math.sin(frame * 0.32);
      const c = Math.cos(frame * 0.32);
      return {
        bodyOffsetX: -1,
        bodyOffsetY: Math.abs(Math.round(c * 1.5)),
        torsoTilt: -0.05,
        headOffsetX: 0,
        headOffsetY: Math.abs(Math.round(c * 1.5)),
        backShoulder: [6, 5],
        backHand: [14, -3],
        frontShoulder: [-3, 7],
        frontHand: [11, 1],
        backKnee: [Math.round(-s * 8) + 2, 13],
        backFoot: [Math.round(-s * 12) + 2, 26 - Math.max(0, Math.round(c * 3))],
        frontKnee: [Math.round(s * 8) - 2, 13],
        frontFoot: [Math.round(s * 12) - 2, 26 - Math.max(0, Math.round(-c * 3))],
        scarfWave: 3 + Math.sin(frame * 0.4) * 2,
      };
    }
    case 'crouch':
      return {
        bodyOffsetX: 0,
        bodyOffsetY: 12,
        torsoTilt: 0.2,
        headOffsetX: 2,
        headOffsetY: 11,
        backShoulder: [7, 4],
        backHand: [14, -1],
        frontShoulder: [-3, 6],
        frontHand: [10, 2],
        backKnee: [11, 7],
        backFoot: [12, 14],
        frontKnee: [-4, 8],
        frontFoot: [-11, 14],
        crouchFactor: 1,
      };
    case 'guard':
    case 'blockstun':
      return {
        bodyOffsetX: action === 'blockstun' ? -3 : -1,
        bodyOffsetY: 5,
        torsoTilt: -0.08,
        headOffsetX: -1,
        headOffsetY: 5,
        backShoulder: [6, 2],
        backHand: [11, -10],
        frontShoulder: [2, 4],
        frontHand: [12, -8],
        backKnee: [8, 11],
        backFoot: [13, 21],
        frontKnee: [-6, 11],
        frontFoot: [-12, 21],
      };
    case 'jump':
      return {
        bodyOffsetX: 0,
        bodyOffsetY: -4,
        torsoTilt: 0.1,
        headOffsetX: 1,
        headOffsetY: -5,
        backShoulder: [6, 3],
        backHand: [13, -7],
        frontShoulder: [-5, 4],
        frontHand: [9, -3],
        backKnee: [9, 8],
        backFoot: [6, 18],
        frontKnee: [-4, 10],
        frontFoot: [-10, 20],
        scarfWave: -6,
      };
    case 'dodge':
      return {
        bodyOffsetX: 4,
        bodyOffsetY: 10,
        torsoTilt: 0.42,
        headOffsetX: 6,
        headOffsetY: 9,
        backShoulder: [4, 4],
        backHand: [-8, 8],
        frontShoulder: [6, 5],
        frontHand: [14, 2],
        backKnee: [-10, 10],
        backFoot: [-18, 17],
        frontKnee: [10, 8],
        frontFoot: [14, 17],
        scarfWave: -8,
      };
    case 'jab': {
      const ext = frame < 3 ? 0.4 : frame < 8 ? 1 : 0.3;
      return {
        bodyOffsetX: Math.round(ext * 4),
        bodyOffsetY: 1,
        torsoTilt: 0.16 * ext,
        headOffsetX: Math.round(ext * 3),
        headOffsetY: 1,
        backShoulder: [5, 6],
        backHand: [9, 3],
        frontShoulder: [4, 5],
        frontHand: [Math.round(12 + ext * 19), 0],
        backKnee: [8, 13],
        backFoot: [12, 25],
        frontKnee: [-6, 13],
        frontFoot: [-12, 25],
        punchSize: ext > 0.7 ? 1.2 : 1,
      };
    }
    case 'cross':
    case 'heavy_punch': {
      const isHeavy = action === 'heavy_punch';
      const ext = frame < (isHeavy ? 8 : 5) ? -0.3 : frame < (isHeavy ? 17 : 12) ? 1.15 : 0.3;
      return {
        bodyOffsetX: Math.round(ext * 6),
        bodyOffsetY: 2,
        torsoTilt: 0.28 * ext,
        headOffsetX: Math.round(ext * 5),
        headOffsetY: 2,
        backShoulder: [6, 5],
        backHand: [Math.round(14 + ext * (isHeavy ? 25 : 21)), -1],
        frontShoulder: [-5, 7],
        frontHand: [-6, 5],
        backKnee: [10, 13],
        backFoot: [16, 24],
        frontKnee: [-8, 13],
        frontFoot: [-16, 24],
        punchSize: ext > 0.7 ? (isHeavy ? 1.55 : 1.3) : 1,
      };
    }
    case 'uppercut': {
      const ext = frame < 6 ? 0.1 : frame < 16 ? 1 : 0.3;
      return {
        bodyOffsetX: Math.round(ext * 5),
        bodyOffsetY: Math.round(-ext * 7),
        torsoTilt: -0.18 * ext,
        headOffsetX: Math.round(ext * 4),
        headOffsetY: Math.round(-ext * 7),
        backShoulder: [5, 6],
        backHand: [10, 4],
        frontShoulder: [4, 2],
        frontHand: [Math.round(14 + ext * 10), Math.round(2 - ext * 24)],
        backKnee: [8, 13],
        backFoot: [12, 27],
        frontKnee: [-5, 13],
        frontFoot: [-11, 27],
        punchSize: ext > 0.7 ? 1.5 : 1,
      };
    }
    case 'kick': {
      const ext = frame < 5 ? 0.3 : frame < 11 ? 1 : 0.3;
      return {
        bodyOffsetX: Math.round(ext * 3),
        bodyOffsetY: 0,
        torsoTilt: -0.22 * ext,
        headOffsetX: Math.round(-ext * 2),
        headOffsetY: 0,
        backShoulder: [5, 5],
        backHand: [10, -2],
        frontShoulder: [-6, 6],
        frontHand: [-10, 3],
        backKnee: [-4, 13],
        backFoot: [-7, 26],
        frontKnee: [Math.round(12 * ext), Math.round(6 - ext * 8)],
        frontFoot: [Math.round(10 + ext * 22), Math.round(16 - ext * 16)],
        kickSize: ext > 0.7 ? 1.25 : 1,
      };
    }
    case 'roundhouse': {
      const ext = frame < 9 ? 0.2 : frame < 18 ? 1.1 : 0.3;
      return {
        bodyOffsetX: Math.round(ext * 5),
        bodyOffsetY: -2,
        torsoTilt: -0.35 * ext,
        headOffsetX: Math.round(-ext * 4),
        headOffsetY: -2,
        backShoulder: [4, 4],
        backHand: [9, -4],
        frontShoulder: [-6, 5],
        frontHand: [-12, 1],
        backKnee: [-4, 14],
        backFoot: [-6, 28],
        frontKnee: [Math.round(14 * ext), Math.round(2 - ext * 10)],
        frontFoot: [Math.round(12 + ext * 26), Math.round(10 - ext * 18)],
        kickSize: ext > 0.7 ? 1.5 : 1,
      };
    }
    case 'sweep': {
      const ext = frame < 7 ? 0.2 : frame < 15 ? 1 : 0.3;
      return {
        bodyOffsetX: Math.round(ext * 4),
        bodyOffsetY: 14,
        torsoTilt: -0.4 * ext,
        headOffsetX: Math.round(-ext * 3),
        headOffsetY: 13,
        backShoulder: [4, 4],
        backHand: [-10, 9],
        frontShoulder: [-5, 5],
        frontHand: [8, 8],
        backKnee: [-6, 7],
        backFoot: [-10, 12],
        frontKnee: [Math.round(12 * ext), 8],
        frontFoot: [Math.round(10 + ext * 24), 12],
        kickSize: ext > 0.7 ? 1.3 : 1,
        crouchFactor: 1,
      };
    }
    case 'air_punch':
      return {
        bodyOffsetX: 3,
        bodyOffsetY: -3,
        torsoTilt: 0.22,
        headOffsetX: 3,
        headOffsetY: -4,
        backShoulder: [6, 4],
        backHand: [10, -2],
        frontShoulder: [4, 5],
        frontHand: [26, 2],
        backKnee: [4, 10],
        backFoot: [2, 20],
        frontKnee: [-6, 10],
        frontFoot: [-12, 18],
        punchSize: 1.3,
      };
    case 'air_kick':
      return {
        bodyOffsetX: 2,
        bodyOffsetY: -3,
        torsoTilt: -0.28,
        headOffsetX: -2,
        headOffsetY: -4,
        backShoulder: [4, 4],
        backHand: [9, -3],
        frontShoulder: [-6, 5],
        frontHand: [-11, 2],
        backKnee: [-4, 10],
        backFoot: [-9, 19],
        frontKnee: [14, 6],
        frontFoot: [30, 8],
        kickSize: 1.35,
      };
    case 'throw': {
      const ext = frame < 5 ? 0.4 : 1;
      return {
        bodyOffsetX: Math.round(ext * 6),
        bodyOffsetY: 2,
        torsoTilt: 0.25,
        headOffsetX: 4,
        headOffsetY: 2,
        backShoulder: [7, 5],
        backHand: [Math.round(14 + ext * 12), -3],
        frontShoulder: [4, 6],
        frontHand: [Math.round(14 + ext * 12), 2],
        backKnee: [10, 12],
        backFoot: [15, 24],
        frontKnee: [-8, 12],
        frontFoot: [-14, 24],
      };
    }
    case 'special':
    case 'super': {
      const isSuper = action === 'super';
      const charge = frame < (isSuper ? 10 : 8);
      if (charge) {
        return {
          bodyOffsetX: -4,
          bodyOffsetY: 4,
          torsoTilt: -0.18,
          headOffsetX: -2,
          headOffsetY: 4,
          backShoulder: [-4, 6],
          backHand: [-10, 2],
          frontShoulder: [-2, 7],
          frontHand: [-7, 4],
          backKnee: [8, 12],
          backFoot: [12, 22],
          frontKnee: [-8, 12],
          frontFoot: [-14, 22],
          scarfWave: 5,
        };
      }
      return {
        bodyOffsetX: 9,
        bodyOffsetY: 1,
        torsoTilt: 0.34,
        headOffsetX: 8,
        headOffsetY: 1,
        backShoulder: [8, 4],
        backHand: [32, -2],
        frontShoulder: [6, 6],
        frontHand: [28, 2],
        backKnee: [12, 12],
        backFoot: [18, 25],
        frontKnee: [-10, 12],
        frontFoot: [-18, 25],
        punchSize: isSuper ? 1.8 : 1.5,
        scarfWave: -9,
      };
    }
    case 'hitstun':
    case 'guard_crush':
      return {
        bodyOffsetX: -5,
        bodyOffsetY: 2,
        torsoTilt: -0.32,
        headOffsetX: -6,
        headOffsetY: 1,
        backShoulder: [5, 4],
        backHand: [8, -8],
        frontShoulder: [-5, 6],
        frontHand: [-12, -2],
        backKnee: [7, 12],
        backFoot: [10, 24],
        frontKnee: [-7, 12],
        frontFoot: [-13, 24],
      };
    case 'knockdown':
    case 'defeat':
      return {
        bodyOffsetX: -8,
        bodyOffsetY: 24,
        torsoTilt: -1.35,
        headOffsetX: -24,
        headOffsetY: 22,
        backShoulder: [-14, 16],
        backHand: [-20, 24],
        frontShoulder: [-10, 18],
        frontHand: [-4, 25],
        backKnee: [8, 20],
        backFoot: [22, 24],
        frontKnee: [6, 22],
        frontFoot: [20, 26],
        knockdown: true,
      };
    case 'wakeup':
      return {
        bodyOffsetX: -2,
        bodyOffsetY: 12,
        torsoTilt: 0.22,
        headOffsetX: 0,
        headOffsetY: 11,
        backShoulder: [6, 5],
        backHand: [10, 8],
        frontShoulder: [-3, 6],
        frontHand: [-8, 12],
        backKnee: [8, 7],
        backFoot: [10, 14],
        frontKnee: [-5, 8],
        frontFoot: [-10, 14],
      };
    case 'victory': {
      const lift = Math.min(1, frame / 10);
      return {
        bodyOffsetX: 0,
        bodyOffsetY: Math.round(Math.sin(frame * 0.18)),
        torsoTilt: -0.05,
        headOffsetX: 0,
        headOffsetY: Math.round(Math.sin(frame * 0.18)),
        backShoulder: [6, 4],
        backHand: [10, Math.round(-4 - lift * 16)],
        frontShoulder: [-5, 6],
        frontHand: [-8, 1],
        backKnee: [7, 13],
        backFoot: [11, 26],
        frontKnee: [-6, 13],
        frontFoot: [-11, 26],
        scarfWave: Math.sin(frame * 0.25) * 4,
      };
    }
  }
}

function drawPixelLine(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  thickness: number,
  color: string,
  shadowColor?: string
) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const steps = Math.max(Math.abs(dx), Math.abs(dy), 1);
  const r = Math.max(1, Math.round(thickness / 2));

  for (let i = 0; i <= steps; i++) {
    const px = Math.round(x0 + (dx * i) / steps);
    const py = Math.round(y0 + (dy * i) / steps);
    if (shadowColor) {
      ctx.fillStyle = shadowColor;
      ctx.fillRect(px - r, py - r, thickness, thickness);
      ctx.fillStyle = color;
      ctx.fillRect(px - r, py - r, Math.max(1, thickness - 1), Math.max(1, thickness - 1));
    } else {
      ctx.fillStyle = color;
      ctx.fillRect(px - r, py - r, thickness, thickness);
    }
  }
}

function drawSneaker(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  app: FighterAppearance,
  scaleX: number
) {
  const px = Math.round(x);
  const py = Math.round(y);
  // Sole
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(px - 3, py + 1, 9 * scaleX, 2);
  // Main shoe body
  ctx.fillStyle = app.shoeColor;
  ctx.fillRect(px - 3, py - 2, 8, 3);
  ctx.fillRect(px + 2, py - 1, 4, 2);
  // Accent stripe
  ctx.fillStyle = app.shoeAccent;
  ctx.fillRect(px - 1, py - 1, 4, 1);
  // Toe cap
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(px + 4, py, 2, 1);
}

function drawFist(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  app: FighterAppearance,
  sizeMult = 1
) {
  const s = Math.round(4 * sizeMult);
  const px = Math.round(x - s / 2);
  const py = Math.round(y - s / 2);
  if (app.accessory === 'wraps') {
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(px, py, s, s);
    ctx.fillStyle = app.accentColor;
    ctx.fillRect(px, py + s - 1, s, 1);
  } else {
    ctx.fillStyle = app.skinShadow;
    ctx.fillRect(px, py, s, s);
    ctx.fillStyle = app.skinTone;
    ctx.fillRect(px, py, Math.max(2, s - 1), Math.max(2, s - 1));
  }
}

function drawTorso(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  app: FighterAppearance
) {
  const x = Math.round(cx - w / 2);
  const y = Math.round(cy);

  // Base torso shadow + lit front
  ctx.fillStyle = app.topShadow;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = app.topColor;
  ctx.fillRect(x + 1, y, w - 2, h - 1);

  switch (app.outfitStyle) {
    case 'polo_cargo':
      // Collar & placket
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 3, y - 1, 7, 3);
      ctx.fillStyle = app.topShadow;
      ctx.fillRect(cx + 1, y + 2, 2, 6);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx + 1, y + 3, 1, 1);
      ctx.fillRect(cx + 1, y + 6, 1, 1);
      break;
    case 'hoodie_lanyard':
      // Hood fold & drawstrings & student ID lanyard
      ctx.fillStyle = app.topShadow;
      ctx.fillRect(x, y, w, 3);
      ctx.fillStyle = app.accentColor;
      ctx.fillRect(cx - 1, y + 2, 1, 9);
      ctx.fillRect(cx + 2, y + 2, 1, 9);
      // ID Card
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(cx, y + 10, 4, 5);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(cx + 1, y + 11, 2, 2);
      break;
    case 'gakuran':
      // Stiff collar & gold buttons
      ctx.fillStyle = '#111827';
      ctx.fillRect(cx - 3, y - 2, 7, 3);
      ctx.fillStyle = '#fbbf24';
      for (let by = 3; by <= 15; by += 4) {
        ctx.fillRect(cx + 1, y + by, 1, 2);
      }
      break;
    case 'varsity_jacket':
      // White sleeves / chest stripe / varsity V
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(cx - 2, y + 4, 3, 4);
      ctx.fillStyle = app.accentColor;
      ctx.fillRect(x, y + h - 3, w, 2);
      ctx.fillRect(cx - 3, y, 6, 2);
      break;
    case 'taekwondo_gi':
      // V-neck lapel & black belt
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(cx - 2, y, 5, 5);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(cx - 1, y + 1, 3, 3);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x - 1, y + h - 4, w + 2, 3);
      ctx.fillRect(cx + 2, y + h - 2, 3, 4);
      break;
    case 'chef_apron':
      // Striped shirt + white apron
      ctx.fillStyle = '#334155';
      ctx.fillRect(x + 1, y + 2, w - 2, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + 2, y + 4, w - 4, h + 3);
      ctx.fillStyle = app.accentColor;
      ctx.fillRect(cx - 2, y + 9, 5, 3);
      break;
    case 'lab_coat':
      // Tie + open white coat
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(cx - 2, y, 5, h);
      ctx.fillStyle = app.accentColor;
      ctx.fillRect(cx, y + 1, 2, 10);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(x, y, 4, h + 4);
      ctx.fillRect(x + w - 4, y, 4, h + 4);
      break;
    case 'skater_open':
      // Graphic tee under open overshirt
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(cx - 2, y + 1, 5, h - 1);
      ctx.fillStyle = app.accentColor;
      ctx.fillRect(cx - 1, y + 5, 3, 4);
      break;
    case 'cardigan_tie':
      // White shirt + ribbon/tie inside cardigan
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(cx - 2, y, 5, 8);
      ctx.fillStyle = app.accentColor;
      ctx.fillRect(cx, y + 2, 2, 6);
      break;
    case 'leather_jacket':
      // Diagonal zipper + lapels
      ctx.fillStyle = '#3f3f46';
      ctx.fillRect(cx - 3, y, 3, 6);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(cx + 1, y + 3, 1, h - 5);
      break;
    case 'trench_scarf':
      // Long coat tails
      ctx.fillStyle = app.topShadow;
      ctx.fillRect(x - 1, y + h - 2, w + 2, 7);
      ctx.fillStyle = app.accentColor;
      ctx.fillRect(cx - 3, y - 1, 7, 4);
      break;
    case 'principal_suit':
      // White shirt V + Gold tie + Gold lapel pin
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(cx - 2, y, 5, 8);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(cx, y + 1, 2, 10);
      ctx.fillRect(x + 2, y + 4, 2, 2);
      break;
    case 'anime_orange_gi':
      // Blue undershirt V + blue waist sash
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(cx - 2, y, 5, 5);
      ctx.fillRect(x - 1, y + h - 4, w + 2, 3);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(cx - 3, y + 7, 3, 3);
      break;
    case 'anime_shinobi_track':
      // Black shoulder yoke + white high collar + spiral emblem
      ctx.fillStyle = '#18181b';
      ctx.fillRect(x, y, w, 5);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(cx - 3, y - 2, 6, 3);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(cx - 1, y + 9, 3, 3);
      break;
    case 'anime_haori_check':
      // Green/black checkerboard haori over gakuran
      ctx.fillStyle = '#111827';
      ctx.fillRect(cx - 2, y, 5, h);
      for (let gy = 0; gy < h; gy += 4) {
        for (let gx = 0; gx < w; gx += 4) {
          if (((gx + gy) / 4) % 2 === 0) {
            ctx.fillStyle = '#09090b';
            ctx.fillRect(x + gx, y + gy, 3, 3);
          }
        }
      }
      break;
    case 'anime_jujutsu':
      // High collar + gold button
      ctx.fillStyle = '#09091a';
      ctx.fillRect(cx - 4, y - 3, 8, 4);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(cx + 1, y + 4, 2, 2);
      break;
    case 'anime_hero_suit':
      // Dark stripes + red belt + metal mask collar
      ctx.fillStyle = '#09090b';
      ctx.fillRect(cx - 3, y, 2, h);
      ctx.fillRect(cx + 2, y, 2, h);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(cx - 3, y - 1, 7, 3);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(x, y + h - 4, w, 3);
      break;
    case 'anime_pirate_vest':
      // Open red vest showing chest + X scar + yellow sash
      ctx.fillStyle = app.skinTone;
      ctx.fillRect(cx - 2, y + 1, 5, h - 4);
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(cx - 1, y + 5, 3, 1);
      ctx.fillRect(cx, y + 4, 1, 3);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(x - 1, y + h - 4, w + 2, 3);
      break;
    default:
      // dark_shirt / street_vest
      ctx.fillStyle = app.topShadow;
      ctx.fillRect(cx - 3, y - 1, 6, 3);
      ctx.fillStyle = app.accentColor;
      ctx.fillRect(x + 2, y + 4, 3, 2);
      break;
  }
}

function drawHead(
  ctx: CanvasRenderingContext2D,
  hx: number,
  hy: number,
  app: FighterAppearance
) {
  const x = Math.round(hx - 6);
  const y = Math.round(hy - 13);

  // Neck
  ctx.fillStyle = app.skinShadow;
  ctx.fillRect(hx - 2, hy - 2, 5, 4);

  // Face base
  ctx.fillStyle = app.skinShadow;
  ctx.fillRect(x, y, 12, 12);
  ctx.fillStyle = app.skinTone;
  ctx.fillRect(x + 1, y, 11, 11);
  // Chin contour
  ctx.fillRect(x + 2, y + 11, 8, 1);

  // Ear
  ctx.fillStyle = app.skinShadow;
  ctx.fillRect(x, y + 4, 2, 4);

  // Facial hair
  if (app.facialHair === 'mustache') {
    ctx.fillStyle = app.hairColor;
    ctx.fillRect(x + 6, y + 8, 5, 1);
  } else if (app.facialHair === 'goatee') {
    ctx.fillStyle = app.hairColor;
    ctx.fillRect(x + 5, y + 8, 6, 4);
    ctx.fillStyle = app.skinTone;
    ctx.fillRect(x + 7, y + 9, 3, 1);
  } else if (app.facialHair === 'stubble') {
    ctx.fillStyle = app.skinShadow;
    ctx.fillRect(x + 4, y + 9, 7, 2);
  }

  // Eyes / Glasses / Sunglasses / Blindfold
  if (app.accessory === 'sunglasses' || app.accessory === 'blindfold') {
    ctx.fillStyle = '#09090b';
    ctx.fillRect(x + 3, y + 3, 9, 4);
    if (app.accessory === 'sunglasses') {
      ctx.fillStyle = '#64748b';
      ctx.fillRect(x + 5, y + 4, 2, 1);
      ctx.fillRect(x + 9, y + 4, 2, 1);
    }
  } else {
    // Eyebrow & intense eye
    ctx.fillStyle = app.hairColor;
    ctx.fillRect(x + 5, y + 3, 6, 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + 6, y + 5, 4, 2);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x + 8, y + 5, 2, 2);

    if (app.accessory === 'glasses') {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(x + 5, y + 4, 6, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + 6, y + 5, 2, 1);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x + 9, y + 5, 1, 2);
    }
  }

  // Mouth
  ctx.fillStyle = '#7c2d12';
  ctx.fillRect(x + 7, y + 9, 3, 1);

  // Hair Styles
  ctx.fillStyle = app.hairColor;
  switch (app.hairStyle) {
    case 'buzzcut':
      ctx.fillRect(x, y - 2, 12, 4);
      ctx.fillRect(x - 1, y, 3, 5);
      ctx.fillStyle = app.hairHighlight;
      ctx.fillRect(x + 2, y - 2, 6, 1);
      break;
    case 'curly_fade':
      ctx.fillRect(x - 1, y - 4, 13, 6);
      ctx.fillRect(x + 1, y - 5, 9, 2);
      ctx.fillRect(x - 1, y + 1, 3, 4);
      ctx.fillStyle = app.hairHighlight;
      ctx.fillRect(x + 2, y - 4, 3, 2);
      ctx.fillRect(x + 7, y - 3, 3, 2);
      break;
    case 'messy_brown':
      ctx.fillRect(x - 1, y - 3, 13, 5);
      ctx.fillRect(x + 4, y + 1, 8, 3); // bangs over brow
      ctx.fillRect(x - 2, y, 4, 6);
      ctx.fillStyle = app.hairHighlight;
      ctx.fillRect(x + 2, y - 2, 7, 2);
      break;
    case 'spiky_up':
    case 'headband_spiky':
      ctx.fillRect(x - 1, y - 3, 12, 4);
      ctx.fillRect(x, y - 6, 3, 3);
      ctx.fillRect(x + 4, y - 7, 4, 4);
      ctx.fillRect(x + 9, y - 5, 3, 3);
      ctx.fillStyle = app.hairHighlight;
      ctx.fillRect(x + 5, y - 6, 2, 2);
      break;
    case 'anime_spiky_goku':
      ctx.fillRect(x - 2, y - 4, 14, 5);
      ctx.fillRect(x - 5, y - 5, 5, 4);
      ctx.fillRect(x - 4, y - 9, 5, 5);
      ctx.fillRect(x + 2, y - 10, 5, 6);
      ctx.fillRect(x + 8, y - 7, 5, 4);
      ctx.fillStyle = app.hairHighlight;
      ctx.fillRect(x + 3, y - 8, 2, 3);
      break;
    case 'anime_blonde_spiky':
      ctx.fillRect(x - 2, y - 4, 14, 5);
      ctx.fillRect(x - 3, y - 7, 4, 4);
      ctx.fillRect(x + 2, y - 8, 5, 4);
      ctx.fillRect(x + 8, y - 6, 5, 3);
      ctx.fillStyle = app.hairHighlight;
      ctx.fillRect(x + 3, y - 7, 3, 2);
      break;
    case 'anime_white_tall':
      ctx.fillRect(x - 1, y - 7, 13, 8);
      ctx.fillRect(x + 1, y - 10, 3, 4);
      ctx.fillRect(x + 5, y - 11, 4, 5);
      ctx.fillRect(x + 10, y - 8, 3, 4);
      ctx.fillStyle = app.hairHighlight;
      ctx.fillRect(x + 6, y - 9, 2, 3);
      break;
    case 'anime_green_curly':
      ctx.fillRect(x - 2, y - 5, 15, 7);
      ctx.fillRect(x + 1, y - 7, 10, 3);
      ctx.fillRect(x - 2, y + 1, 3, 5);
      ctx.fillStyle = app.hairHighlight;
      ctx.fillRect(x + 2, y - 5, 4, 2);
      ctx.fillRect(x + 8, y - 4, 3, 2);
      break;
    case 'anime_strawhat':
      // Black messy hair beneath strawhat
      ctx.fillRect(x - 1, y, 12, 3);
      // Wide yellow straw hat + red ribbon
      ctx.fillStyle = '#facc15';
      ctx.fillRect(x - 5, y - 2, 21, 3);
      ctx.fillRect(x - 1, y - 6, 13, 5);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(x - 1, y - 3, 13, 2);
      break;
    case 'ponytail':
      ctx.fillRect(x - 1, y - 3, 12, 4);
      ctx.fillRect(x - 6, y - 1, 6, 5);
      ctx.fillRect(x - 8, y + 2, 5, 7);
      ctx.fillStyle = app.accentColor;
      ctx.fillRect(x - 2, y, 2, 2);
      break;
    case 'braids':
      ctx.fillRect(x - 1, y - 3, 13, 4);
      ctx.fillRect(x - 3, y + 1, 3, 12);
      ctx.fillRect(x + 1, y + 1, 2, 10);
      ctx.fillStyle = app.hairHighlight;
      ctx.fillRect(x + 2, y - 2, 7, 1);
      break;
    case 'skater_cap':
      ctx.fillStyle = app.accentColor;
      ctx.fillRect(x - 1, y - 4, 12, 4);
      ctx.fillRect(x - 6, y - 1, 6, 2); // backwards brim
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x + 3, y - 3, 4, 2);
      break;
    case 'bob_silver':
      ctx.fillRect(x - 2, y - 3, 14, 5);
      ctx.fillRect(x - 2, y + 1, 4, 8);
      ctx.fillStyle = app.hairHighlight;
      ctx.fillRect(x + 7, y - 2, 5, 4);
      break;
    case 'long_wild':
      ctx.fillRect(x - 2, y - 4, 14, 5);
      ctx.fillRect(x - 5, y, 5, 11);
      ctx.fillRect(x + 6, y + 1, 6, 3);
      ctx.fillStyle = app.hairHighlight;
      ctx.fillRect(x + 1, y - 3, 6, 2);
      break;
    case 'slick_back':
    case 'parted_neat':
    default:
      ctx.fillRect(x - 1, y - 3, 12, 4);
      ctx.fillRect(x - 1, y + 1, 3, 4);
      ctx.fillStyle = app.hairHighlight;
      ctx.fillRect(x + 2, y - 2, 6, 1);
      break;
  }

  // Headband / Shinobi Band / Headphones overlays
  if (app.accessory === 'headband') {
    ctx.fillStyle = app.accentColor;
    ctx.fillRect(x - 1, y + 1, 13, 2);
    ctx.fillRect(x - 5, y + 2, 4, 2);
  } else if (app.accessory === 'shinobi_band') {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x - 1, y, 13, 3);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(x + 5, y, 5, 2);
  } else if (app.accessory === 'headphones') {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x + 1, y - 5, 8, 2);
    ctx.fillStyle = app.accentColor;
    ctx.fillRect(x - 1, y + 2, 4, 6);
  }
}

function applyPixelOutline(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const img = ctx.getImageData(0, 0, w, h);
  const data = img.data;
  const copy = new Uint8ClampedArray(data);

  const isOpaque = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    return copy[(y * w + x) * 4 + 3] > 60;
  };

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = (y * w + x) * 4;
      if (copy[idx + 3] <= 60) {
        if (
          isOpaque(x - 1, y) ||
          isOpaque(x + 1, y) ||
          isOpaque(x, y - 1) ||
          isOpaque(x, y + 1)
        ) {
          data[idx] = 16;
          data[idx + 1] = 12;
          data[idx + 2] = 24;
          data[idx + 3] = 255;
        }
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

export function getFighterSprite(
  fighter: FighterProfile,
  action: FighterAction,
  actionFrame: number
): HTMLCanvasElement {
  // Quantize animation frames for efficient memory + snappy 15-20fps pixel-art cadence
  const quantized =
    action === 'idle' || action === 'victory'
      ? Math.floor(actionFrame / 4) % 8
      : action === 'walk_fwd' || action === 'walk_back'
        ? Math.floor(actionFrame / 3) % 8
        : Math.floor(actionFrame / 2);

  const key = `${fighter.id}:${action}:${quantized}`;
  const cached = spriteCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = SPRITE_W;
  canvas.height = SPRITE_H;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const pose = getPose(action, quantized * 2);
  const app = fighter.appearance;
  const torsoW = Math.round(14 * app.bulk);
  const torsoH = Math.round(22 * app.heightScale);
  const legThickness = Math.round(6 * app.bulk);
  const armThickness = Math.round(4 * app.bulk);

  const hipX = FOOT_X + pose.bodyOffsetX;
  const hipY = FOOT_Y - 26 + pose.bodyOffsetY;
  const shoulderX = Math.round(hipX + Math.sin(pose.torsoTilt) * 14);
  const shoulderY = Math.round(hipY - Math.cos(pose.torsoTilt) * torsoH);

  // 1. Back Leg
  drawPixelLine(
    ctx,
    hipX + 3,
    hipY,
    hipX + pose.backKnee[0],
    hipY + pose.backKnee[1],
    legThickness,
    app.bottomShadow
  );
  drawPixelLine(
    ctx,
    hipX + pose.backKnee[0],
    hipY + pose.backKnee[1],
    hipX + pose.backFoot[0],
    hipY + pose.backFoot[1],
    legThickness - 1,
    app.bottomShadow
  );
  drawSneaker(ctx, hipX + pose.backFoot[0], hipY + pose.backFoot[1], app, 1);

  // 2. Back Arm
  drawPixelLine(
    ctx,
    shoulderX + pose.backShoulder[0],
    shoulderY + pose.backShoulder[1],
    shoulderX + pose.backHand[0],
    shoulderY + pose.backHand[1],
    armThickness,
    app.outfitStyle === 'polo_cargo' || app.outfitStyle === 'dark_shirt' ? app.skinShadow : app.topShadow
  );
  drawFist(ctx, shoulderX + pose.backHand[0], shoulderY + pose.backHand[1], app, pose.punchSize || 1);

  // 3. Flowing scarf if equipped
  if (app.accessory === 'scarf') {
    const wave = pose.scarfWave || 0;
    drawPixelLine(
      ctx,
      shoulderX - 2,
      shoulderY + 1,
      shoulderX - 18,
      shoulderY + 5 + wave,
      4,
      app.accentColor,
      '#991b1b'
    );
  }

  // 4. Front Leg (or kicking leg)
  drawPixelLine(
    ctx,
    hipX - 2,
    hipY,
    hipX + pose.frontKnee[0],
    hipY + pose.frontKnee[1],
    legThickness,
    app.bottomColor,
    app.bottomShadow
  );
  drawPixelLine(
    ctx,
    hipX + pose.frontKnee[0],
    hipY + pose.frontKnee[1],
    hipX + pose.frontFoot[0],
    hipY + pose.frontFoot[1],
    legThickness - 1,
    app.bottomColor,
    app.bottomShadow
  );
  drawSneaker(
    ctx,
    hipX + pose.frontFoot[0],
    hipY + pose.frontFoot[1],
    app,
    pose.kickSize ? 1.2 : 1
  );

  // 5. Torso
  drawTorso(ctx, Math.round((hipX + shoulderX) / 2), shoulderY, torsoW, torsoH, app);

  // 6. Head
  const headX = Math.round(shoulderX + pose.headOffsetX);
  const headY = Math.round(shoulderY - 1);
  drawHead(ctx, headX, headY, app);

  // 7. Front Arm
  const sleeveColor =
    app.outfitStyle === 'polo_cargo' ||
    app.outfitStyle === 'dark_shirt' ||
    app.outfitStyle === 'street_vest' ||
    app.outfitStyle === 'anime_orange_gi' ||
    app.outfitStyle === 'anime_pirate_vest'
      ? app.skinTone
      : app.outfitStyle === 'varsity_jacket'
        ? '#f8fafc'
        : app.topColor;
  drawPixelLine(
    ctx,
    shoulderX + pose.frontShoulder[0],
    shoulderY + pose.frontShoulder[1],
    shoulderX + pose.frontHand[0],
    shoulderY + pose.frontHand[1],
    armThickness,
    sleeveColor,
    app.topShadow
  );
  drawFist(ctx, shoulderX + pose.frontHand[0], shoulderY + pose.frontHand[1], app, pose.punchSize || 1);

  // 8. Guard Shield Visual
  if (action === 'guard' || action === 'blockstun') {
    ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.fillRect(shoulderX + 12, shoulderY - 12, 4, 34);
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(shoulderX + 14, shoulderY - 10, 1, 30);
  }

  // 9. Special / Super energy flare on fist
  if ((action === 'special' || action === 'super') && quantized >= 3) {
    ctx.fillStyle = app.auraColor;
    ctx.fillRect(shoulderX + pose.backHand[0] - 4, shoulderY + pose.backHand[1] - 4, 10, 10);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(shoulderX + pose.backHand[0] - 2, shoulderY + pose.backHand[1] - 2, 5, 5);
  }

  // 10. Crisp 1px Arcade Pixel Outline Pass
  applyPixelOutline(ctx, SPRITE_W, SPRITE_H);

  // Keep cache bounded cleanly for 8GB RAM laptops
  if (spriteCache.size > 1600) {
    spriteCache.clear();
  }
  spriteCache.set(key, canvas);
  return canvas;
}

export function getFighterPortraitDataUrl(fighter: FighterProfile): string {
  const cached = portraitCache.get(fighter.id);
  if (cached) return cached;

  const size = 56;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const app = fighter.appearance;

  // Dramatic diagonal arcade portrait background
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#0f172a');
  grad.addColorStop(1, '#1e293b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Accent burst rays
  ctx.fillStyle = app.accentColor;
  ctx.globalAlpha = 0.25;
  ctx.beginPath();
  ctx.moveTo(0, size);
  ctx.lineTo(size, 0);
  ctx.lineTo(size, 22);
  ctx.lineTo(22, size);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  // Bust Canvas (outlined separately before compositing onto background)
  const bust = document.createElement('canvas');
  bust.width = size;
  bust.height = size;
  const bctx = bust.getContext('2d')!;
  bctx.imageSmoothingEnabled = false;

  // Shoulders & Outfit
  bctx.fillStyle = app.topShadow;
  bctx.fillRect(10, 38, 36, 18);
  bctx.fillStyle = app.topColor;
  bctx.fillRect(12, 38, 32, 18);

  if (app.outfitStyle === 'polo_cargo' || app.outfitStyle === 'cardigan_tie') {
    bctx.fillStyle = '#ffffff';
    bctx.fillRect(21, 36, 14, 7);
    bctx.fillStyle = app.accentColor;
    bctx.fillRect(26, 40, 4, 14);
  } else if (app.outfitStyle === 'gakuran' || app.outfitStyle === 'principal_suit') {
    bctx.fillStyle = app.outfitStyle === 'principal_suit' ? '#f8fafc' : '#111827';
    bctx.fillRect(22, 36, 12, 10);
    bctx.fillStyle = '#fbbf24';
    bctx.fillRect(27, 39, 2, 14);
  } else if (app.outfitStyle === 'hoodie_lanyard') {
    bctx.fillStyle = app.accentColor;
    bctx.fillRect(22, 38, 2, 16);
    bctx.fillRect(32, 38, 2, 16);
  }

  // Neck
  bctx.fillStyle = app.skinShadow;
  bctx.fillRect(22, 31, 12, 9);

  // Head
  bctx.fillStyle = app.skinShadow;
  bctx.fillRect(17, 13, 22, 21);
  bctx.fillStyle = app.skinTone;
  bctx.fillRect(19, 13, 19, 19);
  bctx.fillRect(21, 32, 14, 2);

  // Facial Hair
  if (app.facialHair === 'mustache') {
    bctx.fillStyle = app.hairColor;
    bctx.fillRect(25, 27, 9, 2);
  } else if (app.facialHair === 'goatee') {
    bctx.fillStyle = app.hairColor;
    bctx.fillRect(23, 27, 11, 7);
    bctx.fillStyle = app.skinTone;
    bctx.fillRect(26, 28, 5, 2);
  } else if (app.facialHair === 'stubble') {
    bctx.fillStyle = app.skinShadow;
    bctx.fillRect(21, 28, 15, 4);
  }

  // Eyes / Glasses / Blindfold
  if (app.accessory === 'sunglasses' || app.accessory === 'blindfold') {
    bctx.fillStyle = '#09090b';
    bctx.fillRect(19, 19, 19, 6);
    if (app.accessory === 'sunglasses') {
      bctx.fillStyle = '#94a3b8';
      bctx.fillRect(22, 21, 4, 1);
      bctx.fillRect(31, 21, 4, 1);
    }
  } else {
    bctx.fillStyle = app.hairColor;
    bctx.fillRect(21, 19, 5, 2);
    bctx.fillRect(31, 19, 5, 2);
    bctx.fillStyle = '#ffffff';
    bctx.fillRect(22, 21, 4, 3);
    bctx.fillRect(31, 21, 4, 3);
    bctx.fillStyle = '#0f172a';
    bctx.fillRect(24, 21, 2, 3);
    bctx.fillRect(33, 21, 2, 3);
    if (app.accessory === 'glasses') {
      bctx.fillStyle = '#38bdf8';
      bctx.fillRect(20, 20, 7, 5);
      bctx.fillRect(30, 20, 7, 5);
      bctx.fillRect(27, 22, 3, 1);
      bctx.fillStyle = '#ffffff';
      bctx.fillRect(22, 21, 2, 2);
      bctx.fillRect(32, 21, 2, 2);
    }
  }

  // Mouth
  bctx.fillStyle = '#7c2d12';
  bctx.fillRect(26, 29, 6, 1);

  // Hair
  bctx.fillStyle = app.hairColor;
  if (app.hairStyle === 'buzzcut') {
    bctx.fillRect(17, 9, 22, 6);
    bctx.fillRect(16, 12, 3, 9);
  } else if (app.hairStyle === 'curly_fade' || app.hairStyle === 'anime_green_curly') {
    bctx.fillRect(15, 7, 25, 9);
    bctx.fillRect(18, 5, 19, 3);
    bctx.fillStyle = app.hairHighlight;
    bctx.fillRect(20, 7, 4, 3);
    bctx.fillRect(29, 8, 5, 3);
  } else if (app.hairStyle === 'messy_brown') {
    bctx.fillRect(15, 8, 26, 8);
    bctx.fillRect(20, 14, 17, 5);
    bctx.fillStyle = app.hairHighlight;
    bctx.fillRect(19, 10, 14, 3);
  } else if (
    app.hairStyle === 'spiky_up' ||
    app.hairStyle === 'headband_spiky' ||
    app.hairStyle === 'anime_spiky_goku' ||
    app.hairStyle === 'anime_blonde_spiky' ||
    app.hairStyle === 'anime_white_tall'
  ) {
    bctx.fillRect(15, 7, 26, 8);
    bctx.fillRect(16, 3, 6, 6);
    bctx.fillRect(24, 1, 8, 8);
    bctx.fillRect(34, 4, 6, 6);
    bctx.fillStyle = app.hairHighlight;
    bctx.fillRect(26, 3, 4, 3);
  } else if (app.hairStyle === 'anime_strawhat') {
    bctx.fillRect(16, 12, 24, 4);
    bctx.fillStyle = '#facc15';
    bctx.fillRect(9, 10, 38, 5);
    bctx.fillRect(15, 4, 26, 7);
    bctx.fillStyle = '#dc2626';
    bctx.fillRect(15, 8, 26, 3);
  } else if (app.hairStyle === 'skater_cap') {
    bctx.fillStyle = app.accentColor;
    bctx.fillRect(15, 7, 25, 8);
    bctx.fillRect(9, 12, 9, 3);
  } else if (app.hairStyle === 'ponytail' || app.hairStyle === 'braids' || app.hairStyle === 'long_wild') {
    bctx.fillRect(15, 8, 26, 8);
    bctx.fillRect(13, 15, 5, 20);
    bctx.fillRect(37, 15, 4, 14);
  } else {
    bctx.fillRect(16, 8, 24, 7);
    bctx.fillStyle = app.hairHighlight;
    bctx.fillRect(20, 10, 12, 2);
  }

  if (app.accessory === 'headband') {
    bctx.fillStyle = app.accentColor;
    bctx.fillRect(16, 14, 24, 3);
  } else if (app.accessory === 'shinobi_band') {
    bctx.fillStyle = '#1e293b';
    bctx.fillRect(16, 13, 24, 4);
    bctx.fillStyle = '#cbd5e1';
    bctx.fillRect(23, 13, 10, 3);
  } else if (app.accessory === 'headphones') {
    bctx.fillStyle = '#0f172a';
    bctx.fillRect(15, 16, 4, 10);
    bctx.fillRect(37, 16, 4, 10);
    bctx.fillStyle = app.accentColor;
    bctx.fillRect(15, 18, 3, 6);
    bctx.fillRect(38, 18, 3, 6);
  }

  applyPixelOutline(bctx, size, size);
  ctx.drawImage(bust, 0, 0);

  // Crisp pixel frame border
  ctx.strokeStyle = app.accentColor;
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, size - 2, size - 2);

  const url = canvas.toDataURL('image/png');
  portraitCache.set(fighter.id, url);
  return url;
}
