export type GameScreen =
  | 'TITLE_MENU'
  | 'MODE_SETUP'
  | 'CHARACTER_SELECT'
  | 'STAGE_SELECT'
  | 'STORY_DIALOGUE'
  | 'TOURNAMENT_BRACKET'
  | 'VS_SPLASH'
  | 'FIGHTING'
  | 'MATCH_RESULT'
  | 'SETTINGS'
  | 'GALLERY';

export type GameMode =
  | 'story'
  | 'arcade'
  | 'versus_cpu'
  | 'versus_p2'
  | 'practice'
  | 'tournament';

export type AIDifficulty = 'easy' | 'medium' | 'hard' | 'pro';

export type PracticeDummyMode = 'stand' | 'block' | 'jump' | 'counter';

export type FighterAction =
  | 'idle'
  | 'walk_fwd'
  | 'walk_back'
  | 'crouch'
  | 'jump'
  | 'guard'
  | 'dodge'
  | 'jab'
  | 'cross'
  | 'heavy_punch'
  | 'uppercut'
  | 'kick'
  | 'roundhouse'
  | 'sweep'
  | 'air_punch'
  | 'air_kick'
  | 'throw'
  | 'special'
  | 'super'
  | 'hitstun'
  | 'blockstun'
  | 'guard_crush'
  | 'knockdown'
  | 'wakeup'
  | 'victory'
  | 'defeat';

export type HairStyle =
  | 'curly_fade'
  | 'messy_brown'
  | 'buzzcut'
  | 'spiky_up'
  | 'ponytail'
  | 'slick_back'
  | 'braids'
  | 'skater_cap'
  | 'bob_silver'
  | 'long_wild'
  | 'parted_neat'
  | 'headband_spiky'
  | 'anime_spiky_goku'
  | 'anime_blonde_spiky'
  | 'anime_white_tall'
  | 'anime_green_curly'
  | 'anime_strawhat';

export type OutfitStyle =
  | 'polo_cargo'
  | 'hoodie_lanyard'
  | 'dark_shirt'
  | 'gakuran'
  | 'varsity_jacket'
  | 'taekwondo_gi'
  | 'chef_apron'
  | 'lab_coat'
  | 'skater_open'
  | 'cardigan_tie'
  | 'leather_jacket'
  | 'street_vest'
  | 'trench_scarf'
  | 'principal_suit'
  | 'anime_orange_gi'
  | 'anime_shinobi_track'
  | 'anime_haori_check'
  | 'anime_jujutsu'
  | 'anime_hero_suit'
  | 'anime_pirate_vest';

export type AccessoryType =
  | 'none'
  | 'sunglasses'
  | 'glasses'
  | 'headband'
  | 'headphones'
  | 'lanyard'
  | 'scarf'
  | 'wraps'
  | 'watch'
  | 'badge'
  | 'blindfold'
  | 'shinobi_band'
  | 'katana_hilt';

export interface FighterAppearance {
  skinTone: string;
  skinShadow: string;
  hairColor: string;
  hairHighlight: string;
  hairStyle: HairStyle;
  outfitStyle: OutfitStyle;
  topColor: string;
  topShadow: string;
  bottomColor: string;
  bottomShadow: string;
  shoeColor: string;
  shoeAccent: string;
  accentColor: string;
  auraColor: string;
  accessory: AccessoryType;
  facialHair?: 'stubble' | 'mustache' | 'goatee' | 'none';
  bulk: number; // 0.88 slender -> 1.15 heavy
  heightScale: number; // 0.94 -> 1.06
}

export interface MoveSpec {
  id: FighterAction;
  nameAr: string;
  nameEn: string;
  startup: number;   // frames before active hitbox
  active: number;    // active hit frames
  recovery: number;  // frames after active
  damage: number;
  chipDamage: number;
  guardDamage: number;
  range: number;     // horizontal reach in arena px
  heightOffset: number; // vertical hitbox center offset from feet
  hitboxHeight: number;
  knockbackX: number;
  knockbackY: number;
  hitstun: number;
  blockstun: number;
  hitstop: number;
  isLow?: boolean;
  isOverhead?: boolean;
  isUnblockable?: boolean;
  launches?: boolean;
  causesKnockdown?: boolean;
  forwardLunge?: number;
  energyGain: number;
  energyCost?: number;
  projectileSpeed?: number;
  projectileColor?: string;
}

export interface FighterStats {
  speed: number;    // 1 - 10
  power: number;    // 1 - 10
  defense: number;  // 1 - 10
  energy: number;   // 1 - 10
}

export interface FighterProfile {
  id: string;
  nameAr: string;
  nameEn: string;
  titleAr: string;
  titleEn: string;
  styleAr: string;
  storyAr: string;
  homeStageId: string;
  specialNameAr: string;
  specialNameEn: string;
  superNameAr: string;
  superNameEn: string;
  isAnime?: boolean;
  unlockRequirement?: {
    type: 'story' | 'arcade' | 'tournament' | 'combo10';
    labelAr: string;
  };
  stats: FighterStats;
  maxHp: number;
  walkSpeed: number;
  jumpForce: number;
  damageMultiplier: number;
  defenseMultiplier: number;
  energyGainMultiplier: number;
  appearance: FighterAppearance;
  specialType: 'rush' | 'projectile' | 'uppercut' | 'slam';
  winQuotesAr: string[];
}

export interface StageDefinition {
  id: string;
  nameAr: string;
  nameEn: string;
  subtitleAr: string;
  skyTop: string;
  skyBottom: string;
  floorTop: string;
  floorBottom: string;
  accentColor: string;
  ambientLight: string;
  campusEventTitle: string;
  campusEventEffect: 'energy' | 'heal' | 'guard' | 'speed';
  campusEventValue: number;
}

export interface ProjectileEntity {
  id: number;
  owner: 1 | 2;
  x: number;
  y: number;
  vx: number;
  radius: number;
  damage: number;
  chipDamage: number;
  guardDamage: number;
  hitstun: number;
  blockstun: number;
  knockbackX: number;
  color: string;
  coreColor: string;
  life: number;
  isSuper: boolean;
}

export interface HitSpark {
  id: number;
  x: number;
  y: number;
  kind: 'hit' | 'heavy' | 'block' | 'special' | 'dust' | 'dodge';
  color: string;
  frame: number;
  maxFrames: number;
  angle: number;
}

export interface FloatingCallout {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  frame: number;
  maxFrames: number;
}

export interface CampusPickup {
  id: number;
  x: number;
  y: number;
  vy: number;
  landed: boolean;
  kind: 'energy' | 'heal' | 'guard' | 'speed';
  label: string;
  value: number;
  life: number;
}

export interface FighterRuntime {
  slot: 1 | 2;
  profile: FighterProfile;
  x: number;
  y: number; // 0 = ground, negative = air
  vx: number;
  vy: number;
  facing: 1 | -1; // 1 = right, -1 = left
  hp: number;
  ghostHp: number;
  maxHp: number;
  energy: number; // 0 - 100
  guard: number; // 0 - 100
  action: FighterAction;
  actionFrame: number;
  stunFrames: number;
  invulnFrames: number;
  speedBoostFrames: number;
  hasHitCurrentMove: boolean;
  comboCount: number;
  comboTimer: number;
  comboChainStep: number;
  bufferedAction: FighterAction | null;
  lastLeftTap: number;
  lastRightTap: number;
  afterimages: Array<{ x: number; y: number; facing: 1 | -1; action: FighterAction; frame: number; alpha: number }>;
  roundsWon: number;
  damageDealt: number;
  maxComboReached: number;
  specialsUsed: number;
  rageTriggered: boolean;
}

export interface MatchHUDSnapshot {
  p1: {
    hp: number;
    ghostHp: number;
    maxHp: number;
    energy: number;
    guard: number;
    roundsWon: number;
    comboCount: number;
    action: FighterAction;
    speedBoost: boolean;
    rageActive: boolean;
  };
  p2: {
    hp: number;
    ghostHp: number;
    maxHp: number;
    energy: number;
    guard: number;
    roundsWon: number;
    comboCount: number;
    action: FighterAction;
    speedBoost: boolean;
    rageActive: boolean;
  };
  roundNumber: number;
  timerSeconds: number;
  phase: 'INTRO' | 'FIGHTING' | 'ROUND_END' | 'MATCH_END';
  bannerText: string | null;
  bannerSubtext: string | null;
  campusEventBanner: string | null;
  superFlashTimer: number;
  superFlashName: string | null;
  koSlowMoTimer: number;
  p1InputHistory: string[];
}

export interface StoryChapter {
  id: number;
  titleAr: string;
  stageId: string;
  opponentId: string;
  difficulty: AIDifficulty;
  introLines: Array<{ speaker: 'player' | 'opponent' | 'narrator'; textAr: string }>;
  winLineAr: string;
}

export interface TournamentMatch {
  id: string;
  round: 1 | 2 | 3; // 1=QF, 2=SF, 3=Final
  p1Id: string | null;
  p2Id: string | null;
  winnerId: string | null;
  stageId: string;
}

export interface SaveData {
  unlockedFighterIds: string[];
  storyCompleted: boolean;
  arcadeWins: number;
  tournamentWins: number;
  maxComboEver: number;
  totalWins: number;
  difficulty: AIDifficulty;
  roundTime: 60 | 99;
  roundsToWin: 2 | 3;
  campusEventsEnabled: boolean;
  sfxVolume: number;
  musicVolume: number;
}
