import { FIGHTER_ROSTER } from './roster';
import { SaveData } from './types';

const STORAGE_KEY = 'high_school_fighting_save_v1';

const BASE_UNLOCKED = FIGHTER_ROSTER.filter((f) => !f.unlockRequirement).map((f) => f.id);

export const DEFAULT_SAVE: SaveData = {
  unlockedFighterIds: BASE_UNLOCKED,
  storyCompleted: false,
  arcadeWins: 0,
  tournamentWins: 0,
  maxComboEver: 0,
  totalWins: 0,
  difficulty: 'medium',
  roundTime: 99,
  roundsToWin: 2,
  campusEventsEnabled: true,
  sfxVolume: 0.75,
  musicVolume: 0.35,
};

export function loadSaveData(): SaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const mergedUnlocked = Array.from(
      new Set([...BASE_UNLOCKED, ...(parsed.unlockedFighterIds ?? [])])
    );
    return {
      ...DEFAULT_SAVE,
      ...parsed,
      unlockedFighterIds: mergedUnlocked,
    };
  } catch {
    return { ...DEFAULT_SAVE };
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota issues safely
  }
}

export function resetSaveData(): SaveData {
  const fresh = { ...DEFAULT_SAVE, unlockedFighterIds: [...BASE_UNLOCKED] };
  persistSaveData(fresh);
  return fresh;
}
