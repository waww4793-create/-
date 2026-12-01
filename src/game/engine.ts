import { createEmptyInput, FightingAIController, InputState } from './ai';
import { arcadeAudio } from './audio';
import { getMoveSpec } from './roster';
import { ARENA_W, GROUND_Y, renderArenaFrame } from './stageRenderer';
import {
  AIDifficulty,
  CampusPickup,
  FighterAction,
  FighterProfile,
  FighterRuntime,
  FloatingCallout,
  GameMode,
  HitSpark,
  MatchHUDSnapshot,
  PracticeDummyMode,
  ProjectileEntity,
  StageDefinition,
} from './types';

export interface MatchConfig {
  mode: GameMode;
  p1: FighterProfile;
  p2: FighterProfile;
  stage: StageDefinition;
  difficulty: AIDifficulty;
  roundTime: 60 | 99;
  roundsToWin: 2 | 3;
  campusEventsEnabled: boolean;
  practiceDummyMode?: PracticeDummyMode;
}

export interface MatchSummary {
  winnerSlot: 1 | 2;
  p1Rounds: number;
  p2Rounds: number;
  p1DamageDealt: number;
  p2DamageDealt: number;
  p1MaxCombo: number;
  p2MaxCombo: number;
  p1Specials: number;
  p2Specials: number;
  perfectRounds: number;
}

const GRAVITY = 0.78;
const STAGE_LEFT_BOUND = 75;
const STAGE_RIGHT_BOUND = ARENA_W - 75;
const PUSHBOX_WIDTH = 56;

const ATTACK_ACTIONS: Set<FighterAction> = new Set([
  'jab',
  'cross',
  'heavy_punch',
  'uppercut',
  'kick',
  'roundhouse',
  'sweep',
  'air_punch',
  'air_kick',
  'throw',
  'special',
  'super',
]);

function createFighterRuntime(slot: 1 | 2, profile: FighterProfile): FighterRuntime {
  return {
    slot,
    profile,
    x: slot === 1 ? 370 : ARENA_W - 370,
    y: 0,
    vx: 0,
    vy: 0,
    facing: slot === 1 ? 1 : -1,
    hp: profile.maxHp,
    ghostHp: profile.maxHp,
    maxHp: profile.maxHp,
    energy: slot === 1 ? 35 : 35,
    guard: 100,
    action: 'idle',
    actionFrame: 0,
    stunFrames: 0,
    invulnFrames: 0,
    speedBoostFrames: 0,
    hasHitCurrentMove: false,
    comboCount: 0,
    comboTimer: 0,
    comboChainStep: 0,
    bufferedAction: null,
    lastLeftTap: -100,
    lastRightTap: -100,
    afterimages: [],
    roundsWon: 0,
    damageDealt: 0,
    maxComboReached: 0,
    specialsUsed: 0,
    rageTriggered: false,
  };
}

export class FightingMatchEngine {
  private config: MatchConfig;
  private p1: FighterRuntime;
  private p2: FighterRuntime;
  private ai = new FightingAIController();

  private projectiles: ProjectileEntity[] = [];
  private sparks: HitSpark[] = [];
  private callouts: FloatingCallout[] = [];
  private pickups: CampusPickup[] = [];
  private nextEntityId = 1;

  private roundNumber = 1;
  private timerFrames: number;
  private phase: 'INTRO' | 'FIGHTING' | 'ROUND_END' | 'MATCH_END' = 'INTRO';
  private phaseTimer = 90;
  private bannerText: string | null = 'الجولة 1';
  private bannerSubtext: string | null = 'استعد للقتال!';
  private campusEventBanner: string | null = null;
  private campusEventBannerTimer = 0;
  private nextCampusEventFrame = 540;

  private hitstopFrames = 0;
  private superFlashTimer = 0;
  private superFlashName: string | null = null;
  private koSlowMoTimer = 0;
  private p1InputHistory: string[] = [];
  private shakeIntensity = 0;
  private tick = 0;
  private perfectRounds = 0;
  private practiceIdleResetTimer = 0;

  private p1Keys = createEmptyInput();
  private p2Keys = createEmptyInput();
  private heldCodes = new Set<string>();

  private onHudUpdate: (hud: MatchHUDSnapshot) => void;
  private onMatchComplete: (summary: MatchSummary) => void;
  private matchCompleteFired = false;

  constructor(
    config: MatchConfig,
    onHudUpdate: (hud: MatchHUDSnapshot) => void,
    onMatchComplete: (summary: MatchSummary) => void
  ) {
    this.config = config;
    this.onHudUpdate = onHudUpdate;
    this.onMatchComplete = onMatchComplete;
    this.p1 = createFighterRuntime(1, config.p1);
    this.p2 = createFighterRuntime(2, config.p2);
    if (config.mode === 'practice') {
      this.p1.energy = 100;
      this.p2.energy = 100;
    }
    this.timerFrames = config.roundTime * 60;
    arcadeAudio.roundBell();
  }

  public setPracticeDummyMode(mode: PracticeDummyMode) {
    this.config.practiceDummyMode = mode;
  }

  public handleKeyDown(code: string) {
    if (this.heldCodes.has(code)) return;
    this.heldCodes.add(code);

    // P1 Controls: A, D, W, S, F, G, H, E
    if (code === 'KeyA') {
      if (this.tick - this.p1.lastLeftTap < 16) {
        this.p1Keys.dodgePressed = true;
      }
      this.p1.lastLeftTap = this.tick;
      this.p1Keys.left = true;
      this.pushInputHistory('←');
    } else if (code === 'KeyD') {
      if (this.tick - this.p1.lastRightTap < 16) {
        this.p1Keys.dodgePressed = true;
      }
      this.p1.lastRightTap = this.tick;
      this.p1Keys.right = true;
      this.pushInputHistory('→');
    } else if (code === 'KeyW') {
      this.p1Keys.up = true;
      this.p1Keys.upPressed = true;
      this.pushInputHistory('↑');
    } else if (code === 'KeyS') {
      this.p1Keys.down = true;
      this.pushInputHistory('↓');
    } else if (code === 'KeyF') {
      this.p1Keys.punch = true;
      this.p1Keys.punchPressed = true;
      this.pushInputHistory('F');
    } else if (code === 'KeyG') {
      this.p1Keys.kick = true;
      this.p1Keys.kickPressed = true;
      this.pushInputHistory('G');
    } else if (code === 'KeyH') {
      this.p1Keys.special = true;
      this.p1Keys.specialPressed = true;
      this.pushInputHistory('H');
    } else if (code === 'KeyE') {
      this.p1Keys.dodge = true;
      this.p1Keys.dodgePressed = true;
      this.pushInputHistory('E');
    }

    // P2 Controls (only in local 2P mode): Arrows + 1, 2, 3 (both top row & numpad)
    if (this.config.mode === 'versus_p2') {
      if (code === 'ArrowLeft') {
        if (this.tick - this.p2.lastLeftTap < 16) {
          this.p2Keys.dodgePressed = true;
        }
        this.p2.lastLeftTap = this.tick;
        this.p2Keys.left = true;
      } else if (code === 'ArrowRight') {
        if (this.tick - this.p2.lastRightTap < 16) {
          this.p2Keys.dodgePressed = true;
        }
        this.p2.lastRightTap = this.tick;
        this.p2Keys.right = true;
      } else if (code === 'ArrowUp') {
        this.p2Keys.up = true;
        this.p2Keys.upPressed = true;
      } else if (code === 'ArrowDown') {
        this.p2Keys.down = true;
      } else if (code === 'Digit1' || code === 'Numpad1') {
        this.p2Keys.punch = true;
        this.p2Keys.punchPressed = true;
      } else if (code === 'Digit2' || code === 'Numpad2') {
        this.p2Keys.kick = true;
        this.p2Keys.kickPressed = true;
      } else if (code === 'Digit3' || code === 'Numpad3') {
        this.p2Keys.special = true;
        this.p2Keys.specialPressed = true;
      } else if (code === 'ShiftRight' || code === 'Digit0' || code === 'Numpad0') {
        this.p2Keys.dodge = true;
        this.p2Keys.dodgePressed = true;
      }
    }
  }

  public handleKeyUp(code: string) {
    this.heldCodes.delete(code);
    if (code === 'KeyA') this.p1Keys.left = false;
    else if (code === 'KeyD') this.p1Keys.right = false;
    else if (code === 'KeyW') this.p1Keys.up = false;
    else if (code === 'KeyS') this.p1Keys.down = false;
    else if (code === 'KeyF') this.p1Keys.punch = false;
    else if (code === 'KeyG') this.p1Keys.kick = false;
    else if (code === 'KeyH') this.p1Keys.special = false;
    else if (code === 'KeyE') this.p1Keys.dodge = false;

    if (this.config.mode === 'versus_p2') {
      if (code === 'ArrowLeft') this.p2Keys.left = false;
      else if (code === 'ArrowRight') this.p2Keys.right = false;
      else if (code === 'ArrowUp') this.p2Keys.up = false;
      else if (code === 'ArrowDown') this.p2Keys.down = false;
      else if (code === 'Digit1' || code === 'Numpad1') this.p2Keys.punch = false;
      else if (code === 'Digit2' || code === 'Numpad2') this.p2Keys.kick = false;
      else if (code === 'Digit3' || code === 'Numpad3') this.p2Keys.special = false;
      else if (code === 'ShiftRight' || code === 'Digit0' || code === 'Numpad0') this.p2Keys.dodge = false;
    }
  }

  private pushInputHistory(label: string) {
    this.p1InputHistory = [label, ...this.p1InputHistory].slice(0, 8);
  }

  public triggerVirtualButton(
    slot: 1 | 2,
    action: 'left' | 'right' | 'up' | 'down' | 'punch' | 'kick' | 'special' | 'dodge' | 'throw',
    pressed: boolean
  ) {
    const target = slot === 1 ? this.p1Keys : this.p2Keys;
    if (action === 'left') target.left = pressed;
    if (action === 'right') target.right = pressed;
    if (action === 'up') {
      target.up = pressed;
      if (pressed) {
        target.upPressed = true;
        if (slot === 1) this.pushInputHistory('↑');
      }
    }
    if (action === 'down') {
      target.down = pressed;
      if (pressed && slot === 1) this.pushInputHistory('↓');
    }
    if (action === 'punch') {
      target.punch = pressed;
      if (pressed) {
        target.punchPressed = true;
        if (slot === 1) this.pushInputHistory('F');
      }
    }
    if (action === 'kick') {
      target.kick = pressed;
      if (pressed) {
        target.kickPressed = true;
        if (slot === 1) this.pushInputHistory('G');
      }
    }
    if (action === 'special') {
      target.special = pressed;
      if (pressed) {
        target.specialPressed = true;
        if (slot === 1) this.pushInputHistory('H');
      }
    }
    if (action === 'dodge') {
      target.dodge = pressed;
      if (pressed) {
        target.dodgePressed = true;
        if (slot === 1) this.pushInputHistory('E');
      }
    }
    if (action === 'throw') {
      target.punch = pressed;
      target.kick = pressed;
      if (pressed) {
        target.punchPressed = true;
        target.kickPressed = true;
        if (slot === 1) this.pushInputHistory('F+G');
      }
    }
  }

  private resetRound() {
    const p1Wins = this.p1.roundsWon;
    const p2Wins = this.p2.roundsWon;
    const p1Dmg = this.p1.damageDealt;
    const p2Dmg = this.p2.damageDealt;
    const p1Combo = this.p1.maxComboReached;
    const p2Combo = this.p2.maxComboReached;
    const p1Spec = this.p1.specialsUsed;
    const p2Spec = this.p2.specialsUsed;

    this.p1 = createFighterRuntime(1, this.config.p1);
    this.p2 = createFighterRuntime(2, this.config.p2);
    this.p1.roundsWon = p1Wins;
    this.p2.roundsWon = p2Wins;
    this.p1.damageDealt = p1Dmg;
    this.p2.damageDealt = p2Dmg;
    this.p1.maxComboReached = p1Combo;
    this.p2.maxComboReached = p2Combo;
    this.p1.specialsUsed = p1Spec;
    this.p2.specialsUsed = p2Spec;

    this.projectiles = [];
    this.sparks = [];
    this.callouts = [];
    this.pickups = [];
    this.timerFrames = this.config.roundTime * 60;
    this.phase = 'INTRO';
    this.phaseTimer = 90;
    this.bannerText = `الجولة ${this.roundNumber}`;
    this.bannerSubtext = 'استعد للقتال!';
    arcadeAudio.roundBell();
  }

  private spawnSpark(
    x: number,
    y: number,
    kind: HitSpark['kind'],
    color: string
  ) {
    this.sparks.push({
      id: this.nextEntityId++,
      x,
      y,
      kind,
      color,
      frame: 0,
      maxFrames: kind === 'special' ? 16 : 11,
      angle: Math.random() * Math.PI * 2,
    });
  }

  private spawnCallout(x: number, y: number, text: string, color: string) {
    this.callouts.push({
      id: this.nextEntityId++,
      x,
      y,
      text,
      color,
      frame: 0,
      maxFrames: 42,
    });
  }

  public stepFrame(ctx: CanvasRenderingContext2D) {
    this.tick++;

    // Super flash cinematic freeze
    if (this.superFlashTimer > 0) {
      this.superFlashTimer--;
      if (this.superFlashTimer === 0) {
        this.superFlashName = null;
      }
      this.draw(ctx);
      this.emitHud();
      return;
    }

    // Slow-Mo K.O. dramatic finish
    if (this.koSlowMoTimer > 0) {
      this.koSlowMoTimer--;
      if (this.koSlowMoTimer % 3 !== 0) {
        this.shakeIntensity = Math.max(0, this.shakeIntensity * 0.9);
        this.draw(ctx);
        this.emitHud();
        return;
      }
    }

    // Hitstop impact freeze
    if (this.hitstopFrames > 0) {
      this.hitstopFrames--;
      this.shakeIntensity = Math.max(0, this.shakeIntensity * 0.85);
      this.draw(ctx);
      this.emitHud();
      return;
    }

    // Rage Mode trigger check (HP <= 30%)
    for (const f of [this.p1, this.p2]) {
      if (!f.rageTriggered && f.hp > 0 && f.hp / f.maxHp <= 0.3) {
        f.rageTriggered = true;
        this.spawnCallout(f.x, GROUND_Y - 210, 'RAGE MODE!', '#ef4444');
      }
    }

    // Decay ghost HP bars & banners
    for (const f of [this.p1, this.p2]) {
      if (f.ghostHp > f.hp) {
        f.ghostHp = Math.max(f.hp, f.ghostHp - 3.5);
      } else {
        f.ghostHp = f.hp;
      }
      if (f.comboTimer > 0) {
        f.comboTimer--;
        if (f.comboTimer === 0) {
          f.comboCount = 0;
        }
      }
      if (f.invulnFrames > 0) f.invulnFrames--;
      if (f.speedBoostFrames > 0) f.speedBoostFrames--;
      for (const ghost of f.afterimages) {
        ghost.alpha -= 0.14;
      }
      f.afterimages = f.afterimages.filter((g) => g.alpha > 0.05);
    }

    if (this.campusEventBannerTimer > 0) {
      this.campusEventBannerTimer--;
      if (this.campusEventBannerTimer === 0) {
        this.campusEventBanner = null;
      }
    }

    // Phase state machine
    if (this.phase === 'INTRO') {
      this.phaseTimer--;
      if (this.phaseTimer === 30) {
        this.bannerText = 'FIGHT!';
        this.bannerSubtext = 'ابدأ القتال!';
        arcadeAudio.roundBell();
      }
      if (this.phaseTimer <= 0) {
        this.phase = 'FIGHTING';
        this.bannerText = null;
        this.bannerSubtext = null;
      }
      this.updatePhysicsOnly(this.p1);
      this.updatePhysicsOnly(this.p2);
    } else if (this.phase === 'FIGHTING') {
      // Round timer (infinite in Practice Mode)
      if (this.config.mode !== 'practice') {
        if (this.timerFrames > 0) {
          this.timerFrames--;
        } else {
          this.resolveTimeOver();
        }
      } else {
        // Practice Mode auto-regeneration when both fighters are idle
        if (
          this.p1.action === 'idle' &&
          this.p2.action === 'idle' &&
          this.p2.comboCount === 0
        ) {
          this.practiceIdleResetTimer++;
          if (this.practiceIdleResetTimer > 75) {
            this.p2.hp = Math.min(this.p2.maxHp, this.p2.hp + 15);
            this.p1.hp = Math.min(this.p1.maxHp, this.p1.hp + 15);
            this.p1.energy = Math.min(100, this.p1.energy + 2);
            this.p2.guard = Math.min(100, this.p2.guard + 4);
          }
        } else {
          this.practiceIdleResetTimer = 0;
        }
      }

      // Campus Events Spawner
      if (this.config.campusEventsEnabled && this.config.mode !== 'practice') {
        this.nextCampusEventFrame--;
        if (this.nextCampusEventFrame <= 0) {
          this.nextCampusEventFrame = 780 + Math.floor(Math.random() * 320);
          this.spawnCampusEvent();
        }
      }

      // Decide P2 input (AI or Local P2)
      const p2Input =
        this.config.mode === 'versus_p2'
          ? this.p2Keys
          : this.ai.decide(
              this.p2,
              this.p1,
              this.config.difficulty,
              this.config.mode === 'practice' ? this.config.practiceDummyMode ?? 'stand' : undefined
            );

      this.updateFighter(this.p1, this.p2, this.p1Keys);
      this.updateFighter(this.p2, this.p1, p2Input);

      this.resolvePushbox();
      this.resolveMeleeHit(this.p1, this.p2, p2Input);
      this.resolveMeleeHit(this.p2, this.p1, this.p1Keys);
      this.updateProjectiles(p2Input);
      this.updatePickups();

      // Check KO
      if (this.p1.hp <= 0 || this.p2.hp <= 0) {
        if (this.config.mode === 'practice') {
          this.p1.hp = Math.max(1, this.p1.hp);
          this.p2.hp = Math.max(1, this.p2.hp);
        } else {
          this.resolveKO();
        }
      }
    } else if (this.phase === 'ROUND_END') {
      this.updatePhysicsOnly(this.p1);
      this.updatePhysicsOnly(this.p2);
      this.phaseTimer--;
      if (this.phaseTimer <= 0) {
        if (
          this.p1.roundsWon >= this.config.roundsToWin ||
          this.p2.roundsWon >= this.config.roundsToWin
        ) {
          this.phase = 'MATCH_END';
          this.phaseTimer = 110;
          const winner = this.p1.roundsWon >= this.config.roundsToWin ? this.p1 : this.p2;
          const loser = winner.slot === 1 ? this.p2 : this.p1;
          winner.action = 'victory';
          winner.actionFrame = 0;
          loser.action = 'defeat';
          loser.actionFrame = 0;
          this.bannerText = `${winner.profile.nameAr} ينتصر!`;
          this.bannerSubtext = winner.profile.winQuotesAr[0];
          arcadeAudio.victoryFanfare();
        } else {
          this.roundNumber++;
          this.resetRound();
        }
      }
    } else if (this.phase === 'MATCH_END') {
      this.p1.actionFrame++;
      this.p2.actionFrame++;
      this.phaseTimer--;
      if (this.phaseTimer <= 0 && !this.matchCompleteFired) {
        this.matchCompleteFired = true;
        const winnerSlot: 1 | 2 = this.p1.roundsWon >= this.config.roundsToWin ? 1 : 2;
        this.onMatchComplete({
          winnerSlot,
          p1Rounds: this.p1.roundsWon,
          p2Rounds: this.p2.roundsWon,
          p1DamageDealt: Math.round(this.p1.damageDealt),
          p2DamageDealt: Math.round(this.p2.damageDealt),
          p1MaxCombo: this.p1.maxComboReached,
          p2MaxCombo: this.p2.maxComboReached,
          p1Specials: this.p1.specialsUsed,
          p2Specials: this.p2.specialsUsed,
          perfectRounds: this.perfectRounds,
        });
      }
    }

    // Update sparks & callouts
    for (const sp of this.sparks) sp.frame++;
    this.sparks = this.sparks.filter((s) => s.frame < s.maxFrames);
    for (const c of this.callouts) c.frame++;
    this.callouts = this.callouts.filter((c) => c.frame < c.maxFrames);

    // Clear one-shot edge triggers
    this.clearOneShotInputs(this.p1Keys);
    this.clearOneShotInputs(this.p2Keys);

    this.shakeIntensity = Math.max(0, this.shakeIntensity * 0.86);
    this.draw(ctx);
    this.emitHud();
  }

  private clearOneShotInputs(input: InputState) {
    input.punchPressed = false;
    input.kickPressed = false;
    input.specialPressed = false;
    input.dodgePressed = false;
    input.upPressed = false;
  }

  private updatePhysicsOnly(f: FighterRuntime) {
    f.actionFrame++;
    f.x += f.vx;
    f.vx *= 0.85;
    if (f.y < 0 || f.vy !== 0) {
      f.y += f.vy;
      f.vy += GRAVITY;
      if (f.y >= 0) {
        f.y = 0;
        f.vy = 0;
        if (f.action === 'jump') {
          f.action = 'idle';
          f.actionFrame = 0;
        }
      }
    }
    f.x = Math.max(STAGE_LEFT_BOUND, Math.min(STAGE_RIGHT_BOUND, f.x));
  }

  private updateFighter(f: FighterRuntime, opp: FighterRuntime, input: InputState) {
    f.actionFrame++;
    const speedMult = f.speedBoostFrames > 0 ? 1.32 : 1.0;

    // Guard regeneration when not blocking
    if (f.action !== 'guard' && f.action !== 'blockstun' && f.action !== 'guard_crush') {
      f.guard = Math.min(100, f.guard + 0.14);
    }

    // Stun / Knockdown states
    if (f.action === 'hitstun' || f.action === 'blockstun' || f.action === 'guard_crush') {
      f.stunFrames--;
      f.x += f.vx;
      f.vx *= 0.84;
      if (f.y < 0 || f.vy !== 0) {
        f.y += f.vy;
        f.vy += GRAVITY;
        if (f.y >= 0) {
          f.y = 0;
          f.vy = 0;
          if (f.action === 'hitstun' && f.stunFrames > 10) {
            f.action = 'knockdown';
            f.actionFrame = 0;
            f.stunFrames = 28;
            this.spawnSpark(f.x, GROUND_Y, 'dust', '#e2e8f0');
          }
        }
      }
      f.x = Math.max(STAGE_LEFT_BOUND, Math.min(STAGE_RIGHT_BOUND, f.x));
      if (f.stunFrames <= 0 && f.y === 0) {
        f.action = 'idle';
        f.actionFrame = 0;
      }
      return;
    }

    if (f.action === 'knockdown') {
      f.stunFrames--;
      f.x += f.vx;
      f.vx *= 0.82;
      if (f.y < 0 || f.vy !== 0) {
        f.y += f.vy;
        f.vy += GRAVITY;
        if (f.y >= 0) {
          f.y = 0;
          f.vy = 0;
          this.spawnSpark(f.x, GROUND_Y, 'dust', '#e2e8f0');
        }
      }
      f.x = Math.max(STAGE_LEFT_BOUND, Math.min(STAGE_RIGHT_BOUND, f.x));
      if (f.stunFrames <= 0 && f.y === 0) {
        f.action = 'wakeup';
        f.actionFrame = 0;
        f.invulnFrames = 18;
      }
      return;
    }

    if (f.action === 'wakeup') {
      if (f.actionFrame >= 10) {
        f.action = 'idle';
        f.actionFrame = 0;
      }
      return;
    }

    if (f.action === 'dodge') {
      if (f.actionFrame % 2 === 0) {
        f.afterimages.push({
          x: f.x,
          y: f.y,
          facing: f.facing,
          action: f.action,
          frame: f.actionFrame,
          alpha: 0.9,
        });
      }
      f.x += f.vx;
      f.vx *= 0.92;
      f.x = Math.max(STAGE_LEFT_BOUND, Math.min(STAGE_RIGHT_BOUND, f.x));
      if (f.actionFrame >= 15) {
        f.action = 'idle';
        f.actionFrame = 0;
      }
      return;
    }

    // Active attack state
    if (ATTACK_ACTIONS.has(f.action)) {
      const move = getMoveSpec(f.profile, f.action)!;
      const total = move.startup + move.active + move.recovery;

      // Spawn afterimage during special / super
      if ((f.action === 'special' || f.action === 'super') && f.actionFrame % 3 === 0) {
        f.afterimages.push({
          x: f.x,
          y: f.y,
          facing: f.facing,
          action: f.action,
          frame: f.actionFrame,
          alpha: 0.95,
        });
      }

      // Lunge forward during startup/active
      if (move.forwardLunge && f.actionFrame === move.startup) {
        f.vx = f.facing * move.forwardLunge * speedMult;
      }

      // Spawn projectile if projectile special/super
      if (move.projectileSpeed && f.actionFrame === move.startup) {
        this.projectiles.push({
          id: this.nextEntityId++,
          owner: f.slot,
          x: f.x + f.facing * 52,
          y: GROUND_Y + f.y - 84,
          vx: f.facing * move.projectileSpeed,
          radius: f.action === 'super' ? 30 : 20,
          damage: move.damage,
          chipDamage: move.chipDamage,
          guardDamage: move.guardDamage,
          hitstun: move.hitstun,
          blockstun: move.blockstun,
          knockbackX: move.knockbackX,
          color: f.profile.appearance.auraColor,
          coreColor: '#ffffff',
          life: 110,
          isSuper: f.action === 'super',
        });
      }

      // Buffer target combo inputs during active/recovery
      const inCancelWindow = f.actionFrame >= move.startup + 1 && f.actionFrame < total - 2;
      if (inCancelWindow && f.hasHitCurrentMove) {
        if (input.specialPressed && f.energy >= 35) {
          f.bufferedAction = f.energy >= 100 ? 'super' : 'special';
        } else if (input.punchPressed) {
          if (f.action === 'jab') f.bufferedAction = 'cross';
          else if (f.action === 'cross') f.bufferedAction = 'heavy_punch';
        } else if (input.kickPressed) {
          if (f.action === 'jab' || f.action === 'cross') f.bufferedAction = 'kick';
          else if (f.action === 'kick') f.bufferedAction = 'roundhouse';
        }
      }

      // Execute cancel immediately once buffered
      if (f.bufferedAction && f.actionFrame >= move.startup + 2) {
        const nextAction = f.bufferedAction;
        f.bufferedAction = null;
        this.startAttack(f, nextAction);
        return;
      }

      // Air gravity during air attacks
      if (f.y < 0 || f.vy !== 0) {
        f.x += f.vx;
        f.y += f.vy;
        f.vy += GRAVITY;
        if (f.y >= 0) {
          f.y = 0;
          f.vy = 0;
          f.vx = 0;
          f.action = 'idle';
          f.actionFrame = 0;
          return;
        }
      } else {
        f.x += f.vx;
        f.vx *= 0.82;
      }
      f.x = Math.max(STAGE_LEFT_BOUND, Math.min(STAGE_RIGHT_BOUND, f.x));

      if (f.actionFrame >= total) {
        f.action = f.y < 0 ? 'jump' : 'idle';
        f.actionFrame = 0;
        f.bufferedAction = null;
      }
      return;
    }

    // Free / Neutral states (idle, walk, crouch, guard, jump)
    if (f.y === 0) {
      f.facing = opp.x >= f.x ? 1 : -1;
    }

    // Air state
    if (f.y < 0) {
      if (input.punchPressed) {
        this.startAttack(f, 'air_punch');
        return;
      }
      if (input.kickPressed) {
        this.startAttack(f, 'air_kick');
        return;
      }
      f.x += f.vx;
      f.y += f.vy;
      f.vy += GRAVITY;
      if (f.y >= 0) {
        f.y = 0;
        f.vy = 0;
        f.vx = 0;
        f.action = 'idle';
        f.actionFrame = 0;
        this.spawnSpark(f.x, GROUND_Y, 'dust', '#cbd5e1');
      }
      f.x = Math.max(STAGE_LEFT_BOUND, Math.min(STAGE_RIGHT_BOUND, f.x));
      return;
    }

    // Grounded Dodge / Dash Roll
    if (input.dodgePressed) {
      const dir = input.left ? -1 : input.right ? 1 : -f.facing;
      f.action = 'dodge';
      f.actionFrame = 0;
      f.vx = dir * 11.5 * speedMult;
      f.invulnFrames = 13;
      arcadeAudio.dodge();
      this.spawnSpark(f.x, GROUND_Y, 'dust', '#94a3b8');
      return;
    }

    // Throw (Punch + Kick simultaneously close range)
    if ((input.punchPressed && input.kick) || (input.kickPressed && input.punch)) {
      this.startAttack(f, 'throw');
      return;
    }

    // Special / Super
    if (input.specialPressed) {
      if (f.energy >= 100) {
        this.startAttack(f, 'super');
        return;
      }
      if (f.energy >= 35) {
        this.startAttack(f, 'special');
        return;
      }
    }

    // Punch Inputs
    if (input.punchPressed) {
      const holdingFwd = (f.facing === 1 && input.right) || (f.facing === -1 && input.left);
      if (input.down) {
        this.startAttack(f, 'uppercut');
      } else if (holdingFwd) {
        this.startAttack(f, 'heavy_punch');
      } else {
        this.startAttack(f, 'jab');
      }
      return;
    }

    // Kick Inputs
    if (input.kickPressed) {
      const holdingFwd = (f.facing === 1 && input.right) || (f.facing === -1 && input.left);
      if (input.down) {
        this.startAttack(f, 'sweep');
      } else if (holdingFwd) {
        this.startAttack(f, 'roundhouse');
      } else {
        this.startAttack(f, 'kick');
      }
      return;
    }

    // Jump
    if (input.upPressed) {
      f.vy = -f.profile.jumpForce;
      f.vx = (input.right ? 1 : input.left ? -1 : 0) * f.profile.walkSpeed * 1.15 * speedMult;
      f.action = 'jump';
      f.actionFrame = 0;
      this.spawnSpark(f.x, GROUND_Y, 'dust', '#cbd5e1');
      return;
    }

    // Guard / Block (S or Down Arrow)
    if (input.down) {
      f.action = 'guard';
      f.vx = 0;
      return;
    }

    // Walk Left / Right
    if (input.left && !input.right) {
      f.vx = -f.profile.walkSpeed * (f.facing === -1 ? 1 : 0.86) * speedMult;
      f.x += f.vx;
      f.action = f.facing === -1 ? 'walk_fwd' : 'walk_back';
    } else if (input.right && !input.left) {
      f.vx = f.profile.walkSpeed * (f.facing === 1 ? 1 : 0.86) * speedMult;
      f.x += f.vx;
      f.action = f.facing === 1 ? 'walk_fwd' : 'walk_back';
    } else {
      f.vx = 0;
      if (f.action !== 'idle') {
        f.action = 'idle';
        f.actionFrame = 0;
      }
    }

    f.x = Math.max(STAGE_LEFT_BOUND, Math.min(STAGE_RIGHT_BOUND, f.x));
  }

  private startAttack(f: FighterRuntime, action: FighterAction) {
    const move = getMoveSpec(f.profile, action);
    if (!move) return;

    if (move.energyCost) {
      if (f.energy < move.energyCost) return;
      f.energy -= move.energyCost;
      f.specialsUsed++;
      if (action === 'super') {
        this.superFlashTimer = 22;
        this.superFlashName = `${f.profile.nameAr}: ${move.nameAr}`;
        arcadeAudio.superFlash();
      } else {
        arcadeAudio.special();
      }
    } else {
      arcadeAudio.whiff();
    }

    f.action = action;
    f.actionFrame = 0;
    f.hasHitCurrentMove = false;
    f.bufferedAction = null;
  }

  private resolvePushbox() {
    // Only push apart if vertically overlapping (both near ground)
    if (Math.abs(this.p1.y - this.p2.y) > 95) return;
    if (this.p1.invulnFrames > 0 || this.p2.invulnFrames > 0) return;

    const dx = this.p2.x - this.p1.x;
    const absDx = Math.abs(dx);
    if (absDx < PUSHBOX_WIDTH) {
      const overlap = (PUSHBOX_WIDTH - absDx) / 2;
      const sign = dx >= 0 ? 1 : -1;
      this.p1.x = Math.max(STAGE_LEFT_BOUND, this.p1.x - sign * overlap);
      this.p2.x = Math.min(STAGE_RIGHT_BOUND, this.p2.x + sign * overlap);
    }
  }

  private resolveMeleeHit(atk: FighterRuntime, def: FighterRuntime, defInput: InputState) {
    if (!ATTACK_ACTIONS.has(atk.action) || atk.hasHitCurrentMove) return;
    const move = getMoveSpec(atk.profile, atk.action);
    if (!move) return;

    if (atk.actionFrame < move.startup || atk.actionFrame >= move.startup + move.active) {
      return;
    }

    // Projectile specials hit via projectile entity instead of melee box
    if (move.projectileSpeed) return;

    if (def.invulnFrames > 0 || def.action === 'knockdown') return;

    // Compute attack hitbox in arena coordinates
    const hitLeft = atk.facing === 1 ? atk.x + 12 : atk.x - 12 - move.range;
    const hitRight = atk.facing === 1 ? atk.x + 12 + move.range : atk.x - 12;
    const hitCenterY = GROUND_Y + atk.y + move.heightOffset;
    const hitTop = hitCenterY - move.hitboxHeight / 2;
    const hitBottom = hitCenterY + move.hitboxHeight / 2;

    // Defender hurtbox
    const defHeight = def.action === 'crouch' || def.action === 'guard' ? 125 : 168;
    const defLeft = def.x - 32;
    const defRight = def.x + 32;
    const defBottom = GROUND_Y + def.y;
    const defTop = defBottom - defHeight;

    const overlapsX = hitRight >= defLeft && hitLeft <= defRight;
    const overlapsY = hitBottom >= defTop && hitTop <= defBottom;
    if (!overlapsX || !overlapsY) return;

    atk.hasHitCurrentMove = true;
    const contactX = atk.facing === 1 ? Math.min(hitRight, def.x) : Math.max(hitLeft, def.x);
    const contactY = Math.max(defTop + 15, Math.min(defBottom - 15, hitCenterY));

    const isCounter = ATTACK_ACTIONS.has(def.action);
    const holdingBack = (def.facing === 1 && defInput.left) || (def.facing === -1 && defInput.right);
    const isGuarding =
      !move.isUnblockable &&
      !isCounter &&
      def.y === 0 &&
      (def.action === 'guard' || def.action === 'blockstun' || (holdingBack && !move.isLow));

    if (isGuarding) {
      def.guard -= move.guardDamage;
      const chip = Math.round(move.chipDamage / def.profile.defenseMultiplier);
      def.hp = Math.max(1, def.hp - chip);
      def.vx = atk.facing * move.knockbackX * 0.55;
      atk.energy = Math.min(100, atk.energy + move.energyGain * 0.5 * atk.profile.energyGainMultiplier);
      def.energy = Math.min(100, def.energy + 4 * def.profile.energyGainMultiplier);

      if (def.guard <= 0) {
        def.guard = 100;
        def.action = 'guard_crush';
        def.actionFrame = 0;
        def.stunFrames = 42;
        this.hitstopFrames = 11;
        this.shakeIntensity = 12;
        arcadeAudio.hitHeavy();
        this.spawnSpark(contactX, contactY, 'special', '#ef4444');
        this.spawnCallout(def.x, defTop - 16, 'GUARD CRUSH!', '#ef4444');
      } else {
        def.action = 'blockstun';
        def.actionFrame = 0;
        def.stunFrames = move.blockstun;
        this.hitstopFrames = Math.max(3, Math.floor(move.hitstop * 0.6));
        this.shakeIntensity = 3;
        arcadeAudio.block();
        this.spawnSpark(contactX, contactY, 'block', '#38bdf8');
      }
      return;
    }

    // Direct Hit! (includes +15% Rage bonus when attacker HP <= 30%)
    const comboScale = Math.max(0.42, 1 - def.comboCount * 0.11);
    const counterMult = isCounter ? 1.2 : 1.0;
    const rageMult = atk.hp / atk.maxHp <= 0.3 ? 1.15 : 1.0;
    const rawDamage = move.damage * comboScale * counterMult * rageMult / def.profile.defenseMultiplier;
    const finalDamage = Math.max(12, Math.round(rawDamage));

    def.hp = Math.max(0, def.hp - finalDamage);
    atk.damageDealt += finalDamage;
    def.comboCount++;
    def.comboTimer = 46;
    if (def.comboCount > atk.maxComboReached) {
      atk.maxComboReached = def.comboCount;
    }

    atk.energy = Math.min(100, atk.energy + move.energyGain * atk.profile.energyGainMultiplier);
    def.energy = Math.min(100, def.energy + 7 * def.profile.energyGainMultiplier);

    def.vx = atk.facing * move.knockbackX;
    if (move.knockbackY < 0 || def.y < 0) {
      def.vy = move.knockbackY !== 0 ? move.knockbackY : -5.5;
    }

    if (move.causesKnockdown && def.y === 0) {
      def.action = 'knockdown';
      def.actionFrame = 0;
      def.stunFrames = 32;
    } else {
      def.action = 'hitstun';
      def.actionFrame = 0;
      def.stunFrames = move.hitstun + (isCounter ? 5 : 0);
    }

    this.hitstopFrames = move.hitstop + (isCounter ? 2 : 0);
    this.shakeIntensity = move.damage >= 100 ? 11 : 5;

    if (move.damage >= 130) {
      arcadeAudio.hitHeavy();
      this.spawnSpark(contactX, contactY, 'special', atk.profile.appearance.auraColor);
    } else if (move.damage >= 85) {
      arcadeAudio.hitHeavy();
      this.spawnSpark(contactX, contactY, 'heavy', '#f59e0b');
    } else {
      arcadeAudio.hitLight();
      this.spawnSpark(contactX, contactY, 'hit', '#fbbf24');
    }

    if (isCounter) {
      this.spawnCallout(def.x, defTop - 18, 'COUNTER!', '#fbbf24');
    } else if (def.comboCount >= 3) {
      this.spawnCallout(def.x, defTop - 18, `${def.comboCount} HITS!`, '#38bdf8');
    }
  }

  private updateProjectiles(p2Input: InputState) {
    const alive: ProjectileEntity[] = [];
    for (const p of this.projectiles) {
      p.x += p.vx;
      p.life--;
      if (p.life <= 0 || p.x < -50 || p.x > ARENA_W + 50) continue;

      const def = p.owner === 1 ? this.p2 : this.p1;
      const atk = p.owner === 1 ? this.p1 : this.p2;
      const defInput = def.slot === 1 ? this.p1Keys : p2Input;

      if (def.invulnFrames === 0 && def.action !== 'knockdown') {
        const defLeft = def.x - 30;
        const defRight = def.x + 30;
        const defBottom = GROUND_Y + def.y;
        const defTop = defBottom - 160;

        if (
          p.x + p.radius >= defLeft &&
          p.x - p.radius <= defRight &&
          p.y + p.radius >= defTop &&
          p.y - p.radius <= defBottom
        ) {
          const holdingBack = (def.facing === 1 && defInput.left) || (def.facing === -1 && defInput.right);
          const isGuarding = def.y === 0 && (def.action === 'guard' || def.action === 'blockstun' || holdingBack);

          if (isGuarding) {
            def.hp = Math.max(1, def.hp - p.chipDamage);
            def.guard = Math.max(0, def.guard - p.guardDamage);
            def.action = 'blockstun';
            def.actionFrame = 0;
            def.stunFrames = p.blockstun;
            def.vx = (p.vx >= 0 ? 1 : -1) * 7;
            arcadeAudio.block();
            this.spawnSpark(p.x, p.y, 'block', '#38bdf8');
          } else {
            const dmg = Math.round(p.damage / def.profile.defenseMultiplier);
            def.hp = Math.max(0, def.hp - dmg);
            atk.damageDealt += dmg;
            def.comboCount++;
            def.comboTimer = 46;
            if (def.comboCount > atk.maxComboReached) atk.maxComboReached = def.comboCount;
            def.action = p.isSuper ? 'knockdown' : 'hitstun';
            def.actionFrame = 0;
            def.stunFrames = p.hitstun;
            def.vx = (p.vx >= 0 ? 1 : -1) * p.knockbackX;
            if (p.isSuper) def.vy = -7;
            this.hitstopFrames = 8;
            this.shakeIntensity = p.isSuper ? 12 : 7;
            arcadeAudio.hitHeavy();
            this.spawnSpark(p.x, p.y, 'special', p.color);
          }
          continue;
        }
      }
      alive.push(p);
    }
    this.projectiles = alive;
  }

  private spawnCampusEvent() {
    const stage = this.config.stage;
    const x = 320 + Math.random() * (ARENA_W - 640);
    this.pickups.push({
      id: this.nextEntityId++,
      x,
      y: 120,
      vy: 4,
      landed: false,
      kind: stage.campusEventEffect,
      label: stage.campusEventTitle,
      value: stage.campusEventValue,
      life: 480,
    });
    this.campusEventBanner = `CAMPUS EVENT: ${stage.campusEventTitle}`;
    this.campusEventBannerTimer = 180;
  }

  private updatePickups() {
    const remaining: CampusPickup[] = [];
    for (const item of this.pickups) {
      item.life--;
      if (item.life <= 0) continue;
      if (!item.landed) {
        item.y += item.vy;
        item.vy += 0.35;
        if (item.y >= GROUND_Y) {
          item.y = GROUND_Y;
          item.vy = 0;
          item.landed = true;
        }
      }

      let claimed = false;
      for (const f of [this.p1, this.p2]) {
        if (Math.abs(f.x - item.x) < 46 && Math.abs(GROUND_Y + f.y - item.y) < 75) {
          claimed = true;
          arcadeAudio.pickup();
          if (item.kind === 'energy') {
            f.energy = Math.min(100, f.energy + item.value);
            this.spawnCallout(f.x, GROUND_Y - 190, `+${item.value} ENERGY`, '#38bdf8');
          } else if (item.kind === 'heal') {
            f.hp = Math.min(f.maxHp, f.hp + item.value);
            this.spawnCallout(f.x, GROUND_Y - 190, `+${item.value} HP`, '#22c55e');
          } else if (item.kind === 'guard') {
            f.guard = Math.min(100, f.guard + item.value);
            this.spawnCallout(f.x, GROUND_Y - 190, `+${item.value} GUARD`, '#f59e0b');
          } else if (item.kind === 'speed') {
            f.speedBoostFrames = item.value;
            this.spawnCallout(f.x, GROUND_Y - 190, 'SPEED BOOST!', '#a855f7');
          }
          break;
        }
      }
      if (!claimed) remaining.push(item);
    }
    this.pickups = remaining;
  }

  private resolveKO() {
    this.phase = 'ROUND_END';
    this.phaseTimer = 128;
    this.koSlowMoTimer = 30;
    arcadeAudio.ko();
    this.shakeIntensity = 18;

    if (this.p1.hp <= 0 && this.p2.hp <= 0) {
      this.p1.roundsWon++;
      this.p2.roundsWon++;
      this.p1.action = 'knockdown';
      this.p2.action = 'knockdown';
      this.bannerText = 'DOUBLE K.O.!';
      this.bannerSubtext = 'سقوط مزدوج!';
    } else if (this.p2.hp <= 0) {
      this.p1.roundsWon++;
      this.p2.action = 'knockdown';
      this.p2.actionFrame = 0;
      this.p2.vy = -8;
      this.p2.vx = -this.p2.facing * 9;
      if (this.p1.hp === this.p1.maxHp) {
        this.perfectRounds++;
        this.bannerText = 'PERFECT K.O.!';
      } else {
        this.bannerText = 'K.O.!';
      }
      this.bannerSubtext = `${this.p1.profile.nameAr} يحسم الجولة!`;
    } else {
      this.p2.roundsWon++;
      this.p1.action = 'knockdown';
      this.p1.actionFrame = 0;
      this.p1.vy = -8;
      this.p1.vx = -this.p1.facing * 9;
      if (this.p2.hp === this.p2.maxHp) {
        this.perfectRounds++;
        this.bannerText = 'PERFECT K.O.!';
      } else {
        this.bannerText = 'K.O.!';
      }
      this.bannerSubtext = `${this.p2.profile.nameAr} يحسم الجولة!`;
    }
  }

  private resolveTimeOver() {
    this.phase = 'ROUND_END';
    this.phaseTimer = 110;
    arcadeAudio.roundBell();
    const p1Pct = this.p1.hp / this.p1.maxHp;
    const p2Pct = this.p2.hp / this.p2.maxHp;
    this.bannerText = 'انتهى الوقت!';
    if (p1Pct > p2Pct) {
      this.p1.roundsWon++;
      this.bannerSubtext = `${this.p1.profile.nameAr} يتقدم بنسبة الصحة!`;
    } else if (p2Pct > p1Pct) {
      this.p2.roundsWon++;
      this.bannerSubtext = `${this.p2.profile.nameAr} يتقدم بنسبة الصحة!`;
    } else {
      this.p1.roundsWon++;
      this.p2.roundsWon++;
      this.bannerSubtext = 'تعادل في الجولة!';
    }
  }

  private draw(ctx: CanvasRenderingContext2D) {
    const sx = (Math.random() - 0.5) * 2 * this.shakeIntensity;
    const sy = (Math.random() - 0.5) * 2 * this.shakeIntensity;
    renderArenaFrame(
      ctx,
      this.config.stage,
      this.p1,
      this.p2,
      this.projectiles,
      this.sparks,
      this.callouts,
      this.pickups,
      sx,
      sy,
      this.superFlashTimer,
      this.tick,
      this.koSlowMoTimer
    );
  }

  private emitHud() {
    this.onHudUpdate({
      p1: {
        hp: Math.ceil(this.p1.hp),
        ghostHp: Math.ceil(this.p1.ghostHp),
        maxHp: this.p1.maxHp,
        energy: Math.floor(this.p1.energy),
        guard: Math.floor(this.p1.guard),
        roundsWon: this.p1.roundsWon,
        comboCount: this.p2.comboCount, // hits landed by P1 onto P2
        action: this.p1.action,
        speedBoost: this.p1.speedBoostFrames > 0,
        rageActive: this.p1.hp > 0 && this.p1.hp / this.p1.maxHp <= 0.3,
      },
      p2: {
        hp: Math.ceil(this.p2.hp),
        ghostHp: Math.ceil(this.p2.ghostHp),
        maxHp: this.p2.maxHp,
        energy: Math.floor(this.p2.energy),
        guard: Math.floor(this.p2.guard),
        roundsWon: this.p2.roundsWon,
        comboCount: this.p1.comboCount, // hits landed by P2 onto P1
        action: this.p2.action,
        speedBoost: this.p2.speedBoostFrames > 0,
        rageActive: this.p2.hp > 0 && this.p2.hp / this.p2.maxHp <= 0.3,
      },
      roundNumber: this.roundNumber,
      timerSeconds: this.config.mode === 'practice' ? 99 : Math.ceil(this.timerFrames / 60),
      phase: this.phase,
      bannerText: this.bannerText,
      bannerSubtext: this.bannerSubtext,
      campusEventBanner: this.campusEventBanner,
      superFlashTimer: this.superFlashTimer,
      superFlashName: this.superFlashName,
      koSlowMoTimer: this.koSlowMoTimer,
      p1InputHistory: this.p1InputHistory,
    });
  }
}
