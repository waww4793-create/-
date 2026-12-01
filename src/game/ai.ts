import { AIDifficulty, FighterRuntime, PracticeDummyMode } from './types';

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  punch: boolean;
  kick: boolean;
  special: boolean;
  dodge: boolean;
  punchPressed: boolean;
  kickPressed: boolean;
  specialPressed: boolean;
  dodgePressed: boolean;
  upPressed: boolean;
}

export function createEmptyInput(): InputState {
  return {
    left: false,
    right: false,
    up: false,
    down: false,
    punch: false,
    kick: false,
    special: false,
    dodge: false,
    punchPressed: false,
    kickPressed: false,
    specialPressed: false,
    dodgePressed: false,
    upPressed: false,
  };
}

export class FightingAIController {
  private reactionCooldown = 0;
  private currentPlan: 'approach' | 'retreat' | 'pressure' | 'guard' | 'anti_air' | 'poke' = 'approach';
  private planTimer = 0;
  private lastPlayerAttack = '';
  private playerBlockCount = 0;
  private playerJumpCount = 0;
  private comboStep = 0;

  public decide(
    ai: FighterRuntime,
    player: FighterRuntime,
    difficulty: AIDifficulty,
    practiceDummyMode?: PracticeDummyMode
  ): InputState {
    const out = createEmptyInput();

    if (practiceDummyMode) {
      if (practiceDummyMode === 'block') {
        out.down = true;
      } else if (practiceDummyMode === 'jump' && ai.y === 0) {
        out.up = true;
        out.upPressed = true;
      } else if (practiceDummyMode === 'counter' && ai.action === 'blockstun') {
        out.punch = true;
        out.punchPressed = true;
      }
      return out;
    }

    // Track player tendencies so AI adapts instead of repeating the same move
    if (player.action === 'guard') this.playerBlockCount++;
    else if (this.playerBlockCount > 0) this.playerBlockCount = Math.max(0, this.playerBlockCount - 0.25);

    if (player.y < -15) this.playerJumpCount++;
    else if (this.playerJumpCount > 0) this.playerJumpCount = Math.max(0, this.playerJumpCount - 0.2);

    const cfg = {
      easy: { reactDelay: 18, blockChance: 0.22, dodgeChance: 0.08, comboChance: 0.25, specialChance: 0.2, aggro: 0.42 },
      medium: { reactDelay: 11, blockChance: 0.48, dodgeChance: 0.22, comboChance: 0.55, specialChance: 0.45, aggro: 0.62 },
      hard: { reactDelay: 6, blockChance: 0.72, dodgeChance: 0.42, comboChance: 0.78, specialChance: 0.68, aggro: 0.78 },
      pro: { reactDelay: 2, blockChance: 0.88, dodgeChance: 0.62, comboChance: 0.92, specialChance: 0.85, aggro: 0.9 },
    }[difficulty];

    const dist = Math.abs(player.x - ai.x);
    const dirToPlayer = player.x >= ai.x ? 1 : -1;
    const moveToward = (input: InputState) => {
      if (dirToPlayer > 0) input.right = true;
      else input.left = true;
    };
    const moveAway = (input: InputState) => {
      if (dirToPlayer > 0) input.left = true;
      else input.right = true;
    };

    // Combo follow-up while already in an attack window
    if (
      (ai.action === 'jab' || ai.action === 'cross' || ai.action === 'kick') &&
      ai.actionFrame >= 6 &&
      ai.actionFrame <= 11 &&
      dist < 115
    ) {
      if (Math.random() < cfg.comboChance) {
        if (ai.action === 'jab') {
          out.punch = true;
          out.punchPressed = true;
          return out;
        }
        if (ai.action === 'cross') {
          if (ai.energy >= 35 && Math.random() < cfg.specialChance) {
            out.special = true;
            out.specialPressed = true;
          } else {
            out.kick = true;
            out.kickPressed = true;
          }
          return out;
        }
        if (ai.action === 'kick' && Math.random() < 0.65) {
          out.kick = true;
          out.kickPressed = true;
          return out;
        }
      }
    }

    if (this.reactionCooldown > 0) {
      this.reactionCooldown--;
      if (this.currentPlan === 'approach') moveToward(out);
      else if (this.currentPlan === 'retreat') moveAway(out);
      else if (this.currentPlan === 'guard') out.down = true;
      return out;
    }

    const playerAttacking = [
      'jab',
      'cross',
      'heavy_punch',
      'uppercut',
      'kick',
      'roundhouse',
      'sweep',
      'air_punch',
      'air_kick',
      'special',
      'super',
    ].includes(player.action);

    // Defensive / Evasive reaction when player attacks nearby
    if (playerAttacking && dist < 145) {
      this.reactionCooldown = cfg.reactDelay;
      if (player.action !== this.lastPlayerAttack && Math.random() < cfg.dodgeChance && ai.y === 0) {
        this.lastPlayerAttack = player.action;
        out.dodge = true;
        out.dodgePressed = true;
        moveAway(out);
        return out;
      }
      if (Math.random() < cfg.blockChance) {
        this.currentPlan = 'guard';
        out.down = true;
        return out;
      }
    }

    // Anti-air reaction if player jumps in
    if (player.y < -35 && dist < 120 && Math.random() < cfg.blockChance) {
      this.reactionCooldown = cfg.reactDelay + 4;
      moveToward(out);
      out.punch = true;
      out.punchPressed = true; // Uppercut / anti-air
      return out;
    }

    if (this.planTimer > 0) {
      this.planTimer--;
    } else {
      this.planTimer = 14 + Math.floor(Math.random() * 18);
      if (dist > 220) {
        this.currentPlan = ai.profile.specialType === 'projectile' && ai.energy >= 35 && Math.random() < 0.45
          ? 'poke'
          : 'approach';
      } else if (dist > 105) {
        this.currentPlan = Math.random() < cfg.aggro ? 'approach' : 'poke';
      } else {
        this.currentPlan = Math.random() < cfg.aggro ? 'pressure' : 'retreat';
      }
    }

    // Execute active plan
    if (this.currentPlan === 'approach') {
      moveToward(out);
      if (dist > 150 && dist < 240 && Math.random() < 0.04 * cfg.aggro && ai.y === 0) {
        out.up = true;
        out.upPressed = true;
      } else if (dist < 135 && Math.random() < 0.14 * cfg.aggro) {
        out.kick = true;
        out.kickPressed = true;
        this.reactionCooldown = cfg.reactDelay;
      }
      if (ai.y < -25 && dist < 110 && Math.random() < 0.35) {
        out.kick = true;
        out.kickPressed = true;
      }
    } else if (this.currentPlan === 'poke') {
      if (ai.energy >= 100 && dist < 260 && Math.random() < cfg.specialChance * 0.5) {
        out.special = true;
        out.specialPressed = true;
        this.reactionCooldown = cfg.reactDelay + 8;
        return out;
      }
      if (ai.profile.specialType === 'projectile' && ai.energy >= 35 && dist > 160 && Math.random() < 0.25) {
        out.special = true;
        out.specialPressed = true;
        this.reactionCooldown = cfg.reactDelay + 12;
        return out;
      }
      if (dist < 125) {
        moveToward(out);
        out.kick = true;
        out.kickPressed = true;
        this.reactionCooldown = cfg.reactDelay + 6;
      } else {
        moveToward(out);
      }
    } else if (this.currentPlan === 'pressure') {
      // Punish excessive player blocking with throw or low sweep!
      if (this.playerBlockCount > 16 && dist < 72 && Math.random() < 0.5) {
        out.punch = true;
        out.kick = true;
        out.punchPressed = true;
        out.kickPressed = true;
        this.reactionCooldown = cfg.reactDelay + 8;
        return out;
      }

      if (ai.energy >= 100 && dist < 150 && Math.random() < cfg.specialChance * 0.65) {
        out.special = true;
        out.specialPressed = true;
        this.reactionCooldown = cfg.reactDelay + 10;
        return out;
      }

      if (ai.energy >= 35 && dist < 125 && Math.random() < cfg.specialChance * 0.35) {
        out.special = true;
        out.specialPressed = true;
        this.reactionCooldown = cfg.reactDelay + 8;
        return out;
      }

      this.comboStep = (this.comboStep + 1) % 4;
      if (dist < 90) {
        if (this.comboStep === 0) {
          out.punch = true;
          out.punchPressed = true;
        } else if (this.comboStep === 1) {
          moveToward(out);
          out.punch = true;
          out.punchPressed = true;
        } else if (this.comboStep === 2) {
          out.down = true;
          out.kick = true;
          out.kickPressed = true; // sweep mixup
        } else {
          out.kick = true;
          out.kickPressed = true;
        }
        this.reactionCooldown = cfg.reactDelay + 4;
      } else {
        moveToward(out);
      }
    } else if (this.currentPlan === 'retreat') {
      moveAway(out);
      if (dist < 75 && Math.random() < cfg.dodgeChance * 0.4) {
        out.dodge = true;
        out.dodgePressed = true;
      }
    }

    return out;
  }
}
