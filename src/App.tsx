import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  ChevronLeft,
  Crown,
  Download,
  Dumbbell,
  Gamepad2,
  Lock,
  RotateCcw,
  Settings,
  Shield,
  Shuffle,
  Swords,
  Trophy,
  Users,
  Volume2,
} from 'lucide-react';
import { BattleArena } from './components/BattleArena';
import { FighterAvatar } from './components/FighterAvatar';
import { FighterPreviewCanvas } from './components/FighterPreviewCanvas';
import { StageThumbnail } from './components/StageThumbnail';
import { arcadeAudio } from './game/audio';
import { MatchConfig, MatchSummary } from './game/engine';
import { FIGHTER_ROSTER, getFighterById } from './game/roster';
import { getStageById, STAGES } from './game/stages';
import { loadSaveData, persistSaveData, resetSaveData } from './game/storage';
import { STORY_CHAPTERS } from './game/storyData';
import {
  AIDifficulty,
  FighterProfile,
  GameMode,
  GameScreen,
  SaveData,
  StageDefinition,
  TournamentMatch,
} from './game/types';

const DIFFICULTY_LABELS: Record<AIDifficulty, string> = {
  easy: 'سهل',
  medium: 'متوسط',
  hard: 'صعب',
  pro: 'محترف',
};

const MODE_LABELS: Record<GameMode, { title: string; desc: string }> = {
  story: {
    title: 'طور القصة (Story Mode)',
    desc: 'خض 6 فصول مشوقة داخل أروقة الثانوية وواجه المدير في النهائي.',
  },
  arcade: {
    title: 'طور الآركيد (Arcade Mode)',
    desc: 'سلسلة من 6 مواجهات متصاعدة الصعوبة لانتزاع لقب الثانوية.',
  },
  versus_cpu: {
    title: 'مواجهة فردية (P1 vs CPU)',
    desc: 'اختر مقاتلك وخصمك والحلبة ومستوى الذكاء الاصطناعي.',
  },
  versus_p2: {
    title: 'لاعب ضد لاعب (P1 vs P2)',
    desc: 'منافسة محلية حقيقية بين لاعبين على نفس لوحة المفاتيح.',
  },
  practice: {
    title: 'طور التدريب (Practice Mode)',
    desc: 'وقت غير محدود وطاقة متجددة لتجربة الحركات والكومبوهات.',
  },
  tournament: {
    title: 'طور البطولة (Tournament Mode)',
    desc: 'بطولة إقصاء من 8 مقاتلين للفوز بكأس الثانوية الذهبي.',
  },
};

function buildArcadeLadder(playerId: string): string[] {
  const pool = FIGHTER_ROSTER.filter(
    (f) => f.id !== playerId && f.id !== 'mansoor' && f.id !== 'rami'
  ).map((f) => f.id);
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  return [...shuffled.slice(0, 4), 'rami', 'mansoor'];
}

function buildTournamentBracket(playerId: string, unlockedIds: string[]): TournamentMatch[] {
  const available = FIGHTER_ROSTER.filter(
    (f) => f.id !== playerId && unlockedIds.includes(f.id)
  ).map((f) => f.id);
  const fallbackPool = FIGHTER_ROSTER.filter((f) => f.id !== playerId).map((f) => f.id);
  const source = available.length >= 7 ? available : fallbackPool;
  const opponents = [...source].sort(() => Math.random() - 0.5).slice(0, 7);

  const stageIds = STAGES.map((s) => s.id);
  return [
    { id: 'qf1', round: 1, p1Id: playerId, p2Id: opponents[0], winnerId: null, stageId: stageIds[0] },
    { id: 'qf2', round: 1, p1Id: opponents[1], p2Id: opponents[2], winnerId: null, stageId: stageIds[1] },
    { id: 'qf3', round: 1, p1Id: opponents[3], p2Id: opponents[4], winnerId: null, stageId: stageIds[2] },
    { id: 'qf4', round: 1, p1Id: opponents[5], p2Id: opponents[6], winnerId: null, stageId: stageIds[3] },
    { id: 'sf1', round: 2, p1Id: null, p2Id: null, winnerId: null, stageId: stageIds[4] },
    { id: 'sf2', round: 2, p1Id: null, p2Id: null, winnerId: null, stageId: stageIds[5] },
    { id: 'fin', round: 3, p1Id: null, p2Id: null, winnerId: null, stageId: stageIds[6] },
  ];
}

export default function App() {
  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const [screen, setScreen] = useState<GameScreen>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('versus_cpu');

  const [p1Id, setP1Id] = useState<string>('yazan');
  const [p2Id, setP2Id] = useState<string>('kareem');
  const [selectingSlot, setSelectingSlot] = useState<1 | 2>(1);
  const [stageId, setStageId] = useState<string>('courtyard');

  // Campaign states
  const [storyChapterIdx, setStoryChapterIdx] = useState<number>(0);
  const [arcadeLadder, setArcadeLadder] = useState<string[]>([]);
  const [arcadeIdx, setArcadeIdx] = useState<number>(0);
  const [tournamentMatches, setTournamentMatches] = useState<TournamentMatch[]>([]);
  const [tournamentWon, setTournamentWon] = useState<boolean>(false);

  const [lastSummary, setLastSummary] = useState<MatchSummary | null>(null);
  const [newlyUnlocked, setNewlyUnlocked] = useState<FighterProfile[]>([]);
  const [confirmReset, setConfirmReset] = useState<boolean>(false);
  const [galleryTab, setGalleryTab] = useState<'fighters' | 'stages'>('fighters');
  const [galleryFighterId, setGalleryFighterId] = useState<string>('yazan');
  const [rosterFilter, setRosterFilter] = useState<'all' | 'school' | 'anime'>('all');

  useEffect(() => {
    arcadeAudio.setVolumes(save.sfxVolume, save.musicVolume);
    persistSaveData(save);
  }, [save]);

  const p1Fighter = useMemo(() => getFighterById(p1Id), [p1Id]);
  const p2Fighter = useMemo(() => getFighterById(p2Id), [p2Id]);
  const currentStage = useMemo(() => getStageById(stageId), [stageId]);

  const animeCount = useMemo(() => FIGHTER_ROSTER.filter((f) => f.isAnime).length, []);
  const schoolCount = FIGHTER_ROSTER.length - animeCount;
  const filteredRoster = useMemo(() => {
    if (rosterFilter === 'anime') return FIGHTER_ROSTER.filter((f) => f.isAnime);
    if (rosterFilter === 'school') return FIGHTER_ROSTER.filter((f) => !f.isAnime);
    return FIGHTER_ROSTER;
  }, [rosterFilter]);

  const unlockFighters = useCallback((idsToUnlock: string[]) => {
    setSave((prev) => {
      const additions = idsToUnlock.filter((id) => !prev.unlockedFighterIds.includes(id));
      if (additions.length === 0) return prev;
      setNewlyUnlocked(additions.map(getFighterById));
      return {
        ...prev,
        unlockedFighterIds: [...prev.unlockedFighterIds, ...additions],
      };
    });
  }, []);

  const startModeFlow = (chosenMode: GameMode) => {
    arcadeAudio.uiConfirm();
    setMode(chosenMode);
    setSelectingSlot(1);
    setNewlyUnlocked([]);
    setScreen('CHARACTER_SELECT');
  };

  const startRandomMatch = () => {
    arcadeAudio.uiConfirm();
    const unlockedPool = FIGHTER_ROSTER.filter((f) => save.unlockedFighterIds.includes(f.id));
    const pool = unlockedPool.length >= 2 ? unlockedPool : FIGHTER_ROSTER;
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    const randomP1 = shuffled[0];
    const randomP2 = shuffled[1] ?? shuffled[0];
    const randomStage = STAGES[Math.floor(Math.random() * STAGES.length)];
    setMode('versus_cpu');
    setP1Id(randomP1.id);
    setP2Id(randomP2.id);
    setStageId(randomStage.id);
    setNewlyUnlocked([]);
    setScreen('VS_SPLASH');
  };

  const handleConfirmCharacters = () => {
    arcadeAudio.uiConfirm();
    if (mode === 'story') {
      setStoryChapterIdx(0);
      const ch = STORY_CHAPTERS[0];
      setP2Id(ch.opponentId);
      setStageId(ch.stageId);
      setScreen('STORY_DIALOGUE');
    } else if (mode === 'arcade') {
      const ladder = buildArcadeLadder(p1Id);
      setArcadeLadder(ladder);
      setArcadeIdx(0);
      const firstOpp = getFighterById(ladder[0]);
      setP2Id(firstOpp.id);
      setStageId(firstOpp.homeStageId);
      setScreen('VS_SPLASH');
    } else if (mode === 'tournament') {
      const bracket = buildTournamentBracket(p1Id, save.unlockedFighterIds);
      setTournamentMatches(bracket);
      setTournamentWon(false);
      setScreen('TOURNAMENT_BRACKET');
    } else {
      setScreen('STAGE_SELECT');
    }
  };

  const handleLaunchMatch = (selectedStageId?: string) => {
    arcadeAudio.uiConfirm();
    if (selectedStageId) setStageId(selectedStageId);
    setScreen('VS_SPLASH');
  };

  const activeMatchConfig: MatchConfig = useMemo(() => {
    let effDifficulty: AIDifficulty = save.difficulty;
    if (mode === 'story') {
      effDifficulty = STORY_CHAPTERS[storyChapterIdx]?.difficulty ?? save.difficulty;
    } else if (mode === 'arcade') {
      effDifficulty =
        arcadeIdx >= 5
          ? 'hard'
          : arcadeIdx >= 3
            ? 'medium'
            : save.difficulty === 'pro'
              ? 'hard'
              : save.difficulty;
    }
    return {
      mode,
      p1: p1Fighter,
      p2: p2Fighter,
      stage: currentStage,
      difficulty: effDifficulty,
      roundTime: save.roundTime,
      roundsToWin: save.roundsToWin,
      campusEventsEnabled: save.campusEventsEnabled,
      practiceDummyMode: 'stand',
    };
  }, [mode, p1Fighter, p2Fighter, currentStage, save, storyChapterIdx, arcadeIdx]);

  const handleMatchComplete = useCallback(
    (summary: MatchSummary) => {
      setLastSummary(summary);
      setNewlyUnlocked([]);

      const unlocks: string[] = [];
      if (summary.p1MaxCombo >= 6 && !save.unlockedFighterIds.includes('mansoor')) {
        unlocks.push('mansoor');
      }

      if (summary.winnerSlot === 1) {
        setSave((prev) => ({
          ...prev,
          totalWins: prev.totalWins + 1,
          maxComboEver: Math.max(prev.maxComboEver, summary.p1MaxCombo),
        }));

        if (mode === 'story' && storyChapterIdx === STORY_CHAPTERS.length - 1) {
          setSave((prev) => ({ ...prev, storyCompleted: true }));
          if (!save.unlockedFighterIds.includes('rami')) unlocks.push('rami');
          if (!save.unlockedFighterIds.includes('mansoor')) unlocks.push('mansoor');
        }

        if (mode === 'arcade' && arcadeIdx === arcadeLadder.length - 1) {
          setSave((prev) => ({ ...prev, arcadeWins: prev.arcadeWins + 1 }));
          if (!save.unlockedFighterIds.includes('layla')) unlocks.push('layla');
          if (!save.unlockedFighterIds.includes('mansoor')) unlocks.push('mansoor');
        }

        if (mode === 'tournament') {
          // Advance tournament bracket & simulate AI-vs-AI matches in the same round
          setTournamentMatches((prev) => {
            const next = prev.map((m) => ({ ...m }));
            const activeMatch = next.find(
              (m) => (m.p1Id === p1Id || m.p2Id === p1Id) && m.winnerId === null
            );
            if (activeMatch) {
              activeMatch.winnerId = p1Id;
              const currentRound = activeMatch.round;
              // Resolve any unresolved AI matches in currentRound
              for (const m of next) {
                if (m.round === currentRound && !m.winnerId && m.p1Id && m.p2Id) {
                  const f1 = getFighterById(m.p1Id);
                  const f2 = getFighterById(m.p2Id);
                  const score1 = f1.stats.power + f1.stats.speed + Math.random() * 6;
                  const score2 = f2.stats.power + f2.stats.speed + Math.random() * 6;
                  m.winnerId = score1 >= score2 ? f1.id : f2.id;
                }
              }
              if (currentRound === 1) {
                next[4].p1Id = next[0].winnerId;
                next[4].p2Id = next[1].winnerId;
                next[5].p1Id = next[2].winnerId;
                next[5].p2Id = next[3].winnerId;
              } else if (currentRound === 2) {
                next[6].p1Id = next[4].winnerId;
                next[6].p2Id = next[5].winnerId;
              } else if (currentRound === 3) {
                setTournamentWon(true);
                setSave((s) => ({ ...s, tournamentWins: s.tournamentWins + 1 }));
                if (!save.unlockedFighterIds.includes('kaito')) {
                  unlocks.push('kaito');
                }
              }
            }
            return next;
          });
        }
      }

      if (unlocks.length > 0) {
        unlockFighters(unlocks);
      }

      setScreen('MATCH_RESULT');
    },
    [
      arcadeIdx,
      arcadeLadder.length,
      mode,
      p1Id,
      save.unlockedFighterIds,
      storyChapterIdx,
      unlockFighters,
    ]
  );

  // Auto-advance VS Splash after 2 seconds
  useEffect(() => {
    if (screen !== 'VS_SPLASH') return;
    const t = window.setTimeout(() => setScreen('FIGHTING'), 1900);
    return () => clearTimeout(t);
  }, [screen]);

  const handleToggleMute = () => {
    setSave((prev) => {
      const muted = prev.sfxVolume === 0 && prev.musicVolume === 0;
      return {
        ...prev,
        sfxVolume: muted ? 0.75 : 0,
        musicVolume: muted ? 0.35 : 0,
      };
    });
  };

  // --- SCREEN 1: TITLE MENU ---
  if (screen === 'TITLE_MENU') {
    return (
      <div className="min-h-screen bg-[#0b0f19] text-slate-100 flex flex-col">
        {/* Top Bar Contract: 3 clean zones */}
        <header className="border-b border-slate-800/90 bg-slate-950/90 px-6 py-4">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-8">
            <div className="font-display text-xl font-bold tracking-wider text-amber-400 whitespace-nowrap shrink-0">
              HIGH SCHOOL FIGHTING
            </div>

            <nav className="hidden md:flex items-center gap-6 text-sm font-bold text-slate-300">
              <button
                onClick={() => startModeFlow('story')}
                className="hover:text-amber-400 transition-colors whitespace-nowrap shrink-0"
              >
                طور القصة
              </button>
              <button
                onClick={() => startModeFlow('arcade')}
                className="hover:text-amber-400 transition-colors whitespace-nowrap shrink-0"
              >
                الآركيد
              </button>
              <button
                onClick={() => startModeFlow('tournament')}
                className="hover:text-amber-400 transition-colors whitespace-nowrap shrink-0"
              >
                البطولة
              </button>
              <button
                onClick={() => {
                  arcadeAudio.uiHover();
                  setScreen('GALLERY');
                }}
                className="hover:text-amber-400 transition-colors whitespace-nowrap shrink-0"
              >
                المقاتلون والحلبات
              </button>
            </nav>

            <button
              onClick={() => {
                arcadeAudio.uiConfirm();
                setScreen('SETTINGS');
              }}
              className="flex items-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-100 whitespace-nowrap shrink-0"
            >
              <Settings className="w-4 h-4 text-amber-400" />
              <span>الإعدادات</span>
            </button>
          </div>
        </header>

        {/* Hero Section + Mode Grid */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8 flex flex-col gap-8">
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Hero Title & Primary Action */}
            <div className="lg:col-span-6 bg-slate-900/90 border border-slate-800 p-7 flex flex-col justify-between">
              <div>
                <div className="text-xs font-bold text-amber-400 mb-2">
                  قتال ثنائي الأبعاد 1 ضد 1 · نمط Pixel Art · {FIGHTER_ROSTER.length} مقاتلاً (بينهم {animeCount} أبطال أنمي) · {STAGES.length} حلبات
                </div>
                <h1 className="text-3xl sm:text-5xl font-black text-white leading-tight text-balance">
                  معارك الثانوية الكبرى
                </h1>
                <p className="mt-4 text-slate-300 text-base leading-relaxed">
                  اختر مقاتلك من بين طلاب وأساتذة الثانوية أو أبطال الأنمي، وتنافس في الساحة والممرات والمكتبة والسطح بنظام قتال احترافي مع وضع الغضب واللحظات البطيئة وأزرار اللعب للهواتف.
                </p>

                {/* Unboxed stats */}
                <div className="mt-6 pt-5 border-t border-slate-800 flex flex-wrap items-center gap-6 text-sm text-slate-300">
                  <div>
                    <span className="text-slate-400">الشخصيات المفتوحة: </span>
                    <span className="font-mono-num font-bold text-amber-400">
                      {save.unlockedFighterIds.length}/{FIGHTER_ROSTER.length}
                    </span>
                  </div>
                  <span aria-hidden="true">·</span>
                  <div>
                    <span className="text-slate-400">الانتصارات: </span>
                    <span className="font-mono-num font-bold text-emerald-400">{save.totalWins}</span>
                  </div>
                  <span aria-hidden="true">·</span>
                  <div>
                    <span className="text-slate-400">أعلى كومبو: </span>
                    <span className="font-mono-num font-bold text-sky-400">{save.maxComboEver}</span>
                  </div>
                </div>
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <button
                  onClick={() => startModeFlow('versus_cpu')}
                  className="px-6 py-3 min-h-[44px] bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-base transition-colors flex items-center gap-2 whitespace-nowrap"
                >
                  <Swords className="w-5 h-5" />
                  <span>ابدأ القتال الآن</span>
                </button>
                <button
                  onClick={startRandomMatch}
                  className="px-5 py-3 min-h-[44px] bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/70 text-sky-200 font-bold text-base transition-colors flex items-center gap-2 whitespace-nowrap"
                >
                  <Shuffle className="w-4 h-4 text-sky-400" />
                  <span>قتال عشوائي سريع</span>
                </button>
                <button
                  onClick={() => startModeFlow('versus_p2')}
                  className="px-5 py-3 min-h-[44px] bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-bold text-base transition-colors flex items-center gap-2 whitespace-nowrap"
                >
                  <Users className="w-5 h-5 text-rose-400" />
                  <span>لاعبان على نفس الجهاز</span>
                </button>
              </div>
            </div>

            {/* Live Animated Pixel Preview Showcase */}
            <div className="lg:col-span-6 bg-slate-900 border border-slate-800 p-4 flex flex-col justify-between">
              <div className="relative overflow-hidden border border-slate-700">
                <StageThumbnail stage={STAGES[0]} />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-transparent to-transparent flex items-end justify-between p-4">
                  <div className="flex items-center gap-3">
                    <FighterAvatar fighter={FIGHTER_ROSTER[0]} size={52} className="border border-sky-400" />
                    <div>
                      <div className="font-bold text-white text-sm">{FIGHTER_ROSTER[0].nameAr} — {FIGHTER_ROSTER[0].titleAr}</div>
                      <div className="text-xs text-slate-300">{FIGHTER_ROSTER[0].styleAr}</div>
                    </div>
                  </div>
                  <span className="font-display font-bold text-amber-400 text-lg">VS</span>
                  <div className="flex items-center gap-3 flex-row-reverse text-left">
                    <FighterAvatar fighter={FIGHTER_ROSTER[1]} size={52} className="border border-rose-500" />
                    <div>
                      <div className="font-bold text-white text-sm">{FIGHTER_ROSTER[1].nameAr} — {FIGHTER_ROSTER[1].titleAr}</div>
                      <div className="text-xs text-slate-300">{FIGHTER_ROSTER[1].styleAr}</div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between text-xs text-slate-400 px-1">
                <span>أحداث الثانوية التفاعلية: {save.campusEventsEnabled ? 'مفعّلة' : 'معطّلة'}</span>
                <span>مستوى الذكاء الحالي: {DIFFICULTY_LABELS[save.difficulty]}</span>
              </div>
            </div>
          </section>

          {/* 5 Game Modes Grid */}
          <section>
            <h2 className="text-lg font-extrabold text-white mb-4">أوضاع اللعب</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {(
                [
                  { id: 'story' as GameMode, icon: BookOpen, accent: 'text-amber-400' },
                  { id: 'arcade' as GameMode, icon: Gamepad2, accent: 'text-sky-400' },
                  { id: 'versus_cpu' as GameMode, icon: Swords, accent: 'text-emerald-400' },
                  { id: 'versus_p2' as GameMode, icon: Users, accent: 'text-rose-400' },
                  { id: 'practice' as GameMode, icon: Dumbbell, accent: 'text-cyan-400' },
                  { id: 'tournament' as GameMode, icon: Trophy, accent: 'text-yellow-400' },
                ]
              ).map((item) => {
                const Icon = item.icon;
                const info = MODE_LABELS[item.id];
                return (
                  <button
                    key={item.id}
                    onClick={() => startModeFlow(item.id)}
                    className="text-right bg-slate-900 hover:bg-slate-800/90 border border-slate-800 hover:border-amber-500/70 p-5 transition-colors flex flex-col justify-between group"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <Icon className={`w-6 h-6 ${item.accent}`} />
                        <ChevronLeft className="w-4 h-4 text-slate-500 group-hover:text-amber-400 transition-colors" />
                      </div>
                      <h3 className="font-extrabold text-base text-white">{info.title}</h3>
                      <p className="mt-1.5 text-sm text-slate-400 leading-relaxed">{info.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </main>
      </div>
    );
  }

  // --- SCREEN 2: CHARACTER SELECT ---
  if (screen === 'CHARACTER_SELECT') {
    const needsP2Select = mode === 'versus_cpu' || mode === 'versus_p2' || mode === 'practice';
    const inspectedFighter = selectingSlot === 1 ? p1Fighter : p2Fighter;

    return (
      <div className="min-h-screen bg-[#0b0f19] text-slate-100 p-4 sm:p-6 flex flex-col">
        <div className="max-w-7xl w-full mx-auto flex-1 flex flex-col gap-5">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <div className="text-xs font-bold text-amber-400">{MODE_LABELS[mode].title}</div>
              <h1 className="text-2xl font-black text-white">اختيار المقاتلين</h1>
            </div>

            <div className="flex items-center gap-3">
              {needsP2Select && (
                <div className="flex items-center bg-slate-900 border border-slate-700 p-1 text-xs">
                  <button
                    onClick={() => setSelectingSlot(1)}
                    className={`px-3 py-1.5 font-bold transition-colors ${
                      selectingSlot === 1 ? 'bg-sky-500 text-slate-950' : 'text-slate-300'
                    }`}
                  >
                    اختيار P1 ({p1Fighter.nameAr})
                  </button>
                  <button
                    onClick={() => setSelectingSlot(2)}
                    className={`px-3 py-1.5 font-bold transition-colors ${
                      selectingSlot === 2 ? 'bg-rose-500 text-white' : 'text-slate-300'
                    }`}
                  >
                    اختيار P2 ({p2Fighter.nameAr})
                  </button>
                </div>
              )}

              <button
                onClick={() => setScreen('TITLE_MENU')}
                className="px-4 py-2 bg-slate-900 border border-slate-700 hover:border-slate-500 text-sm font-bold text-slate-200"
              >
                رجوع
              </button>
            </div>
          </div>

          {/* Main Split: P1 & P2 Previews + 14 Fighter Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* P1 & P2 Live Animated Preview Panel */}
            <div className="lg:col-span-5 bg-slate-900 border border-slate-800 p-5 flex flex-col justify-between">
              <div className="grid grid-cols-2 gap-3 border-b border-slate-800 pb-4">
                {/* P1 */}
                <div className="flex flex-col items-center bg-slate-950/70 border border-sky-500/40 p-2">
                  <span className="text-xs font-bold text-sky-400 self-start">اللاعب 1</span>
                  <FighterPreviewCanvas fighter={p1Fighter} facing={1} className="w-36 h-36" />
                  <div className="font-extrabold text-white text-base">{p1Fighter.nameAr}</div>
                  <div className="text-[11px] text-slate-400">{p1Fighter.titleAr}</div>
                </div>

                {/* P2 */}
                <div className="flex flex-col items-center bg-slate-950/70 border border-rose-500/40 p-2">
                  <span className="text-xs font-bold text-rose-400 self-start">
                    {mode === 'versus_p2'
                      ? 'اللاعب 2'
                      : needsP2Select
                        ? 'الخصم'
                        : 'خصوم البطولة'}
                  </span>
                  {needsP2Select ? (
                    <>
                      <FighterPreviewCanvas fighter={p2Fighter} facing={-1} className="w-36 h-36" />
                      <div className="font-extrabold text-white text-base">{p2Fighter.nameAr}</div>
                      <div className="text-[11px] text-slate-400">{p2Fighter.titleAr}</div>
                    </>
                  ) : (
                    <div className="w-36 h-36 flex items-center justify-center text-center text-xs text-slate-400 px-2">
                      يتم تحديد الخصوم تلقائياً حسب تسلسل {MODE_LABELS[mode].title}
                    </div>
                  )}
                </div>
              </div>

              {/* Inspected Fighter Details & Stats */}
              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-black text-white">
                      {inspectedFighter.nameAr} ({inspectedFighter.nameEn})
                    </h2>
                    <div className="text-xs text-amber-400 font-bold">
                      {inspectedFighter.styleAr}
                      {inspectedFighter.isAnime && (
                        <span className="text-sky-300"> · بطل أنمي</span>
                      )}
                    </div>
                  </div>
                  <div className="text-xs font-mono-num text-slate-300">
                    HP: {inspectedFighter.maxHp}
                  </div>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">{inspectedFighter.storyAr}</p>

                <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs pt-1">
                  {[
                    { label: 'السرعة', val: inspectedFighter.stats.speed, color: 'bg-sky-400' },
                    { label: 'القوة', val: inspectedFighter.stats.power, color: 'bg-rose-500' },
                    { label: 'الدفاع', val: inspectedFighter.stats.defense, color: 'bg-emerald-400' },
                    { label: 'الطاقة', val: inspectedFighter.stats.energy, color: 'bg-amber-400' },
                  ].map((st) => (
                    <div key={st.label}>
                      <div className="flex justify-between mb-1">
                        <span className="text-slate-300">{st.label}</span>
                        <span className="font-mono-num font-bold text-white">{st.val}/10</span>
                      </div>
                      <div className="h-1.5 bg-slate-800">
                        <div className={`h-full ${st.color}`} style={{ width: `${st.val * 10}%` }} />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-2 border-t border-slate-800 text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-400">الحركة الخاصة (H / 3):</span>
                    <span className="font-bold text-amber-300">{inspectedFighter.specialNameAr}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">الضربة الخارقة (100% طاقة):</span>
                    <span className="font-bold text-sky-300">{inspectedFighter.superNameAr}</span>
                  </div>
                </div>
              </div>

              <button
                onClick={handleConfirmCharacters}
                className="mt-5 w-full py-3 min-h-[44px] bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-base transition-colors"
              >
                {needsP2Select ? 'التالي: اختيار حلبة القتال' : 'تأكيد المقاتل والبدء'}
              </button>
            </div>

            {/* 20-Fighter Selection Grid */}
            <div className="lg:col-span-7 bg-slate-900 border border-slate-800 p-5 flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-base font-extrabold text-white">
                    قائمة المقاتلين ({FIGHTER_ROSTER.length} مقاتلاً)
                  </h2>
                  <span className="text-xs text-slate-400">
                    المفتوح: {save.unlockedFighterIds.length} / {FIGHTER_ROSTER.length}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center bg-slate-950 border border-slate-700 p-1 text-xs">
                    {(
                      [
                        { id: 'all' as const, label: `الكل (${FIGHTER_ROSTER.length})` },
                        { id: 'school' as const, label: `طلاب الثانوية (${schoolCount})` },
                        { id: 'anime' as const, label: `أبطال الأنمي (${animeCount})` },
                      ]
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        onClick={() => {
                          arcadeAudio.uiHover();
                          setRosterFilter(tab.id);
                        }}
                        className={`px-2.5 py-1.5 font-bold transition-colors whitespace-nowrap ${
                          rosterFilter === tab.id
                            ? 'bg-amber-500 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <button
                    onClick={() => {
                      arcadeAudio.uiHover();
                      const unlocked = filteredRoster.filter((f) =>
                        save.unlockedFighterIds.includes(f.id)
                      );
                      const pool = unlocked.length > 0 ? unlocked : FIGHTER_ROSTER;
                      const pick = pool[Math.floor(Math.random() * pool.length)];
                      if (selectingSlot === 1 || !needsP2Select) {
                        setP1Id(pick.id);
                      } else {
                        setP2Id(pick.id);
                      }
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-950 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-amber-300 whitespace-nowrap"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    <span>اختيار عشوائي</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {filteredRoster.map((fighter) => {
                  const isUnlocked = save.unlockedFighterIds.includes(fighter.id);
                  const isP1 = p1Id === fighter.id;
                  const isP2 = needsP2Select && p2Id === fighter.id;
                  return (
                    <button
                      key={fighter.id}
                      disabled={!isUnlocked}
                      onClick={() => {
                        arcadeAudio.uiHover();
                        if (selectingSlot === 1 || !needsP2Select) {
                          setP1Id(fighter.id);
                        } else {
                          setP2Id(fighter.id);
                        }
                      }}
                      className={`text-right p-2 min-h-[72px] border transition-colors flex flex-col ${
                        !isUnlocked
                          ? 'bg-slate-950/60 border-slate-800/70 opacity-75 cursor-not-allowed'
                          : isP1 && isP2
                            ? 'bg-slate-800 border-amber-400'
                            : isP1
                              ? 'bg-sky-950/50 border-sky-400'
                              : isP2
                                ? 'bg-rose-950/50 border-rose-500'
                                : 'bg-slate-950/70 border-slate-800 hover:border-slate-500'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <FighterAvatar fighter={fighter} locked={!isUnlocked} size={52} />
                        <div className="min-w-0 flex-1">
                          <div className="font-extrabold text-sm text-white truncate">
                            {fighter.nameAr}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {fighter.titleAr}
                            {fighter.isAnime && (
                              <span className="text-amber-400 font-bold"> · أنمي</span>
                            )}
                          </div>
                          {isP1 && <span className="text-[10px] font-bold text-sky-400">P1</span>}
                          {isP1 && isP2 && <span className="text-[10px] text-slate-500"> · </span>}
                          {isP2 && <span className="text-[10px] font-bold text-rose-400">P2</span>}
                        </div>
                      </div>
                      {!isUnlocked && fighter.unlockRequirement && (
                        <div className="mt-2 pt-1.5 border-t border-slate-800 text-[10px] text-amber-400 flex items-center gap-1">
                          <Lock className="w-3 h-3 shrink-0" />
                          <span className="truncate">{fighter.unlockRequirement.labelAr}</span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- SCREEN 3: STAGE SELECT (8 HIGH SCHOOL ARENAS) ---
  if (screen === 'STAGE_SELECT') {
    return (
      <div className="min-h-screen bg-[#0b0f19] text-slate-100 p-4 sm:p-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4 mb-6">
            <div>
              <div className="text-xs font-bold text-amber-400">
                {p1Fighter.nameAr} ضد {p2Fighter.nameAr}
              </div>
              <h1 className="text-2xl font-black text-white">اختر حلبة القتال داخل الثانوية</h1>
            </div>
            <div className="flex items-center gap-3">
              {mode === 'versus_cpu' && (
                <div className="flex items-center gap-1 bg-slate-900 border border-slate-700 p-1 text-xs">
                  {(['easy', 'medium', 'hard', 'pro'] as AIDifficulty[]).map((d) => (
                    <button
                      key={d}
                      onClick={() => setSave((s) => ({ ...s, difficulty: d }))}
                      className={`px-2.5 py-1 font-bold ${
                        save.difficulty === d ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
                      }`}
                    >
                      {DIFFICULTY_LABELS[d]}
                    </button>
                  ))}
                </div>
              )}
              <button
                onClick={() => setScreen('CHARACTER_SELECT')}
                className="px-4 py-2 bg-slate-900 border border-slate-700 text-sm font-bold text-slate-200"
              >
                رجوع
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {STAGES.map((st) => {
              const selected = st.id === stageId;
              return (
                <button
                  key={st.id}
                  onClick={() => {
                    setStageId(st.id);
                    handleLaunchMatch(st.id);
                  }}
                  className={`text-right bg-slate-900 border transition-colors overflow-hidden flex flex-col ${
                    selected
                      ? 'border-amber-400'
                      : 'border-slate-800 hover:border-amber-500/80'
                  }`}
                >
                  <StageThumbnail stage={st} />
                  <div className="p-3.5 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="font-extrabold text-base text-white">{st.nameAr}</div>
                      <div className="font-display text-[11px] text-amber-400">{st.nameEn}</div>
                      <p className="mt-1 text-xs text-slate-400">{st.subtitleAr}</p>
                    </div>
                    <div className="mt-3 pt-2 border-t border-slate-800 text-[11px] text-sky-300">
                      حدث الحلبة: {st.campusEventTitle}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // --- SCREEN 4: STORY DIALOGUE ---
  if (screen === 'STORY_DIALOGUE') {
    const chapter = STORY_CHAPTERS[storyChapterIdx];
    const opp = getFighterById(chapter.opponentId);
    const st = getStageById(chapter.stageId);

    return (
      <div className="min-h-screen bg-[#0b0f19] text-slate-100 p-4 sm:p-8 flex items-center justify-center">
        <div className="max-w-4xl w-full bg-slate-900 border-2 border-slate-700 overflow-hidden shadow-2xl">
          <div className="relative h-56 sm:h-64 overflow-hidden border-b border-slate-700">
            <StageThumbnail stage={st} className="h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent flex items-end justify-between p-6">
              <div>
                <div className="text-xs font-bold text-amber-400">طور القصة · {st.nameAr}</div>
                <h1 className="text-2xl sm:text-3xl font-black text-white">{chapter.titleAr}</h1>
              </div>
              <div className="flex items-center gap-3">
                <FighterAvatar fighter={p1Fighter} size={64} className="border-2 border-sky-400" />
                <span className="font-display font-bold text-amber-400">VS</span>
                <FighterAvatar fighter={opp} size={64} className="border-2 border-rose-500" />
              </div>
            </div>
          </div>

          <div className="p-6 space-y-3">
            {chapter.introLines.map((line, i) => (
              <div
                key={i}
                className={`p-3.5 border text-sm leading-relaxed ${
                  line.speaker === 'narrator'
                    ? 'bg-slate-950/70 border-slate-800 text-slate-300'
                    : line.speaker === 'player'
                      ? 'bg-sky-950/30 border-sky-700/60 text-sky-100'
                      : 'bg-rose-950/30 border-rose-700/60 text-rose-100'
                }`}
              >
                <span className="font-extrabold ml-2">
                  {line.speaker === 'narrator'
                    ? 'الراوي:'
                    : line.speaker === 'player'
                      ? `${p1Fighter.nameAr}:`
                      : `${opp.nameAr}:`}
                </span>
                <span>{line.textAr}</span>
              </div>
            ))}

            <div className="pt-4 flex items-center justify-between">
              <button
                onClick={() => setScreen('TITLE_MENU')}
                className="px-4 py-2 bg-slate-800 border border-slate-600 text-sm font-bold text-slate-200"
              >
                انسحاب للقائمة
              </button>
              <button
                onClick={() => {
                  setP2Id(chapter.opponentId);
                  setStageId(chapter.stageId);
                  handleLaunchMatch(chapter.stageId);
                }}
                className="px-6 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-base"
              >
                بدء المواجهة
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- SCREEN 5: TOURNAMENT BRACKET ---
  if (screen === 'TOURNAMENT_BRACKET') {
    const nextPlayerMatch = tournamentMatches.find(
      (m) => (m.p1Id === p1Id || m.p2Id === p1Id) && m.winnerId === null
    );
    const qf = tournamentMatches.filter((m) => m.round === 1);
    const sf = tournamentMatches.filter((m) => m.round === 2);
    const fin = tournamentMatches.find((m) => m.round === 3);

    const renderSlot = (id: string | null, winnerId: string | null) => {
      if (!id) return <div className="px-3 py-2 bg-slate-950 border border-slate-800 text-xs text-slate-500">في انتظار المتأهل</div>;
      const f = getFighterById(id);
      const isMe = id === p1Id;
      const isWinner = winnerId === id;
      return (
        <div
          className={`flex items-center justify-between px-2.5 py-1.5 border text-xs ${
            isWinner
              ? 'bg-emerald-950/50 border-emerald-500 text-white'
              : isMe
                ? 'bg-sky-950/50 border-sky-400 text-white'
                : 'bg-slate-950 border-slate-800 text-slate-300'
          }`}
        >
          <div className="flex items-center gap-2">
            <FighterAvatar fighter={f} size={26} />
            <span className="font-bold">{f.nameAr}</span>
          </div>
          {isWinner && <Crown className="w-3.5 h-3.5 text-amber-400" />}
        </div>
      );
    };

    return (
      <div className="min-h-screen bg-[#0b0f19] text-slate-100 p-4 sm:p-8">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4 mb-6">
            <div>
              <div className="text-xs font-bold text-amber-400">كأس الثانوية السنوي</div>
              <h1 className="text-2xl font-black text-white">جدول البطولة الإقصائية</h1>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setScreen('TITLE_MENU')}
                className="px-4 py-2 bg-slate-900 border border-slate-700 text-sm font-bold text-slate-200"
              >
                القائمة الرئيسية
              </button>
              {nextPlayerMatch && nextPlayerMatch.p1Id && nextPlayerMatch.p2Id && (
                <button
                  onClick={() => {
                    const opp =
                      nextPlayerMatch.p1Id === p1Id
                        ? nextPlayerMatch.p2Id!
                        : nextPlayerMatch.p1Id!;
                    setP2Id(opp);
                    setStageId(nextPlayerMatch.stageId);
                    handleLaunchMatch(nextPlayerMatch.stageId);
                  }}
                  className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm"
                >
                  خوض مباراتك التالية
                </button>
              )}
            </div>
          </div>

          {tournamentWon && (
            <div className="mb-6 bg-amber-500/15 border border-amber-400 p-5 flex items-center gap-4">
              <Trophy className="w-10 h-10 text-amber-400 shrink-0" />
              <div>
                <div className="text-lg font-black text-amber-300">
                  تهانينا! {p1Fighter.nameAr} تُوّج بطلاً لكأس الثانوية!
                </div>
                <div className="text-sm text-slate-200">
                  تم إضافة الكأس إلى سجل بطولاتك وفتح بطل البطولة السري إن لم يكن مفتوحاً.
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Quarterfinals */}
            <div className="space-y-4">
              <h2 className="text-sm font-extrabold text-slate-300">ربع النهائي</h2>
              {qf.map((m) => (
                <div key={m.id} className="bg-slate-900 border border-slate-800 p-2.5 space-y-1.5">
                  {renderSlot(m.p1Id, m.winnerId)}
                  {renderSlot(m.p2Id, m.winnerId)}
                </div>
              ))}
            </div>

            {/* Semifinals */}
            <div className="space-y-4 md:pt-14">
              <h2 className="text-sm font-extrabold text-slate-300">نصف النهائي</h2>
              {sf.map((m) => (
                <div key={m.id} className="bg-slate-900 border border-slate-800 p-2.5 space-y-1.5 mb-12">
                  {renderSlot(m.p1Id, m.winnerId)}
                  {renderSlot(m.p2Id, m.winnerId)}
                </div>
              ))}
            </div>

            {/* Final */}
            <div className="space-y-4 md:pt-32">
              <h2 className="text-sm font-extrabold text-amber-400">النهائي الكبير</h2>
              {fin && (
                <div className="bg-slate-900 border-2 border-amber-500/70 p-3 space-y-2">
                  {renderSlot(fin.p1Id, fin.winnerId)}
                  {renderSlot(fin.p2Id, fin.winnerId)}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- SCREEN 6: VS SPLASH ---
  if (screen === 'VS_SPLASH') {
    return (
      <div
        onClick={() => setScreen('FIGHTING')}
        className="min-h-screen bg-[#070a12] text-white flex flex-col items-center justify-center p-6 cursor-pointer select-none"
      >
        <div className="text-xs font-bold text-amber-400 mb-4">
          {currentStage.nameAr} · {currentStage.nameEn}
        </div>
        <div className="max-w-5xl w-full grid grid-cols-1 md:grid-cols-3 items-center gap-6 bg-slate-900/90 border-2 border-slate-700 p-8">
          <div className="flex flex-col items-center">
            <FighterPreviewCanvas fighter={p1Fighter} facing={1} action="victory" className="w-48 h-48" />
            <div className="text-2xl font-black text-sky-400 mt-2">{p1Fighter.nameAr}</div>
            <div className="text-xs text-slate-300">{p1Fighter.titleAr}</div>
          </div>

          <div className="text-center">
            <div className="font-display text-6xl font-bold text-amber-400">VS</div>
            <div className="mt-3 text-sm text-slate-300">{MODE_LABELS[mode].title}</div>
            <div className="mt-4 text-xs text-slate-400">اضغط في أي مكان للبدء فوراً</div>
          </div>

          <div className="flex flex-col items-center">
            <FighterPreviewCanvas fighter={p2Fighter} facing={-1} action="idle" className="w-48 h-48" />
            <div className="text-2xl font-black text-rose-400 mt-2">{p2Fighter.nameAr}</div>
            <div className="text-xs text-slate-300">{p2Fighter.titleAr}</div>
          </div>
        </div>
      </div>
    );
  }

  // --- SCREEN 7: FIGHTING ARENA ---
  if (screen === 'FIGHTING') {
    return (
      <BattleArena
        config={activeMatchConfig}
        sfxVolume={save.sfxVolume}
        musicVolume={save.musicVolume}
        onToggleMute={handleToggleMute}
        onMatchComplete={handleMatchComplete}
        onExitToMenu={() => setScreen('TITLE_MENU')}
      />
    );
  }

  // --- SCREEN 8: MATCH RESULT ---
  if (screen === 'MATCH_RESULT' && lastSummary) {
    const p1Won = lastSummary.winnerSlot === 1;
    const winner = p1Won ? p1Fighter : p2Fighter;

    const canAdvanceStory = mode === 'story' && p1Won && storyChapterIdx < STORY_CHAPTERS.length - 1;
    const canAdvanceArcade = mode === 'arcade' && p1Won && arcadeIdx < arcadeLadder.length - 1;

    return (
      <div className="min-h-screen bg-[#0b0f19] text-slate-100 flex items-center justify-center p-4 sm:p-8">
        <div className="max-w-3xl w-full bg-slate-900 border-2 border-slate-700 p-6 sm:p-8 shadow-2xl">
          <div className="flex flex-col sm:flex-row items-center gap-6 border-b border-slate-800 pb-6">
            <FighterAvatar
              fighter={winner}
              size={104}
              className={`border-2 ${p1Won ? 'border-sky-400' : 'border-rose-500'}`}
            />
            <div className="text-center sm:text-right flex-1">
              <div className="text-xs font-bold text-amber-400">
                {p1Won ? 'انتصار مستحق!' : 'انتهت المواجهة'}
              </div>
              <h1 className="text-3xl font-black text-white mt-1">
                {winner.nameAr} يفوز بالمباراة ({lastSummary.p1Rounds} - {lastSummary.p2Rounds})
              </h1>
              <p className="mt-2 text-sm text-slate-300">
                “{winner.winQuotesAr[0]}”
              </p>
              {mode === 'story' && p1Won && (
                <p className="mt-2 text-sm text-emerald-300">
                  {STORY_CHAPTERS[storyChapterIdx]?.winLineAr}
                </p>
              )}
            </div>
          </div>

          {newlyUnlocked.length > 0 && (
            <div className="mt-5 bg-amber-500/15 border border-amber-400 p-4 flex items-center gap-4">
              <Award className="w-8 h-8 text-amber-400 shrink-0" />
              <div>
                <div className="font-extrabold text-amber-300 text-sm">
                  تم فتح شخصية مقاتل جديدة!
                </div>
                <div className="text-sm text-white">
                  {newlyUnlocked.map((f) => `${f.nameAr} (${f.titleAr})`).join(' · ')}
                </div>
              </div>
            </div>
          )}

          {/* Tabular Match Stats */}
          <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div className="bg-slate-950 border border-slate-800 p-3">
              <div className="text-xs text-slate-400">ضرر P1</div>
              <div className="font-mono-num text-xl font-bold text-sky-400 mt-1">
                {lastSummary.p1DamageDealt}
              </div>
            </div>
            <div className="bg-slate-950 border border-slate-800 p-3">
              <div className="text-xs text-slate-400">أعلى كومبو P1</div>
              <div className="font-mono-num text-xl font-bold text-amber-400 mt-1">
                {lastSummary.p1MaxCombo}
              </div>
            </div>
            <div className="bg-slate-950 border border-slate-800 p-3">
              <div className="text-xs text-slate-400">حركات خاصة P1</div>
              <div className="font-mono-num text-xl font-bold text-emerald-400 mt-1">
                {lastSummary.p1Specials}
              </div>
            </div>
            <div className="bg-slate-950 border border-slate-800 p-3">
              <div className="text-xs text-slate-400">جولات مثالية</div>
              <div className="font-mono-num text-xl font-bold text-yellow-300 mt-1">
                {lastSummary.perfectRounds}
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
            <button
              onClick={() => setScreen('TITLE_MENU')}
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-sm font-bold text-white"
            >
              القائمة الرئيسية
            </button>

            {mode === 'tournament' && (
              <button
                onClick={() => setScreen('TOURNAMENT_BRACKET')}
                className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-sm font-black text-slate-950"
              >
                {p1Won ? 'العودة لجدول البطولة' : 'عرض نتائج البطولة'}
              </button>
            )}

            {canAdvanceStory && (
              <button
                onClick={() => {
                  const nextIdx = storyChapterIdx + 1;
                  setStoryChapterIdx(nextIdx);
                  const ch = STORY_CHAPTERS[nextIdx];
                  setP2Id(ch.opponentId);
                  setStageId(ch.stageId);
                  setScreen('STORY_DIALOGUE');
                }}
                className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-sm font-black text-slate-950"
              >
                الفصل التالي في القصة
              </button>
            )}

            {canAdvanceArcade && (
              <button
                onClick={() => {
                  const nextIdx = arcadeIdx + 1;
                  setArcadeIdx(nextIdx);
                  const nextOpp = getFighterById(arcadeLadder[nextIdx]);
                  setP2Id(nextOpp.id);
                  setStageId(nextOpp.homeStageId);
                  setScreen('VS_SPLASH');
                }}
                className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-sm font-black text-slate-950"
              >
                المواجهة التالية ({arcadeIdx + 2}/{arcadeLadder.length})
              </button>
            )}

            {mode !== 'tournament' && (
              <button
                onClick={() => setScreen('VS_SPLASH')}
                className="px-5 py-2.5 bg-sky-500 hover:bg-sky-400 text-sm font-black text-slate-950"
              >
                إعادة المباراة
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // --- SCREEN 9: GALLERY (FIGHTERS & STAGES ENCYCLOPEDIA) ---
  if (screen === 'GALLERY') {
    const selectedG = getFighterById(galleryFighterId);
    const isLocked = !save.unlockedFighterIds.includes(selectedG.id);

    return (
      <div className="min-h-screen bg-[#0b0f19] text-slate-100 p-4 sm:p-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4 mb-6">
            <div>
              <h1 className="text-2xl font-black text-white">دليل مقاتلي وحلبات الثانوية</h1>
              <div className="text-xs text-slate-400">
                {FIGHTER_ROSTER.length} شخصية مقاتلة (بينهم {animeCount} أبطال أنمي) · {STAGES.length} حلبات داخل المدرسة الثانوية
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex bg-slate-900 border border-slate-700 p-1 text-xs">
                <button
                  onClick={() => setGalleryTab('fighters')}
                  className={`px-3 py-1.5 font-bold ${
                    galleryTab === 'fighters' ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
                  }`}
                >
                  المقاتلون ({FIGHTER_ROSTER.length})
                </button>
                <button
                  onClick={() => setGalleryTab('stages')}
                  className={`px-3 py-1.5 font-bold ${
                    galleryTab === 'stages' ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
                  }`}
                >
                  الحلبات ({STAGES.length})
                </button>
              </div>
              <button
                onClick={() => setScreen('TITLE_MENU')}
                className="px-4 py-2 bg-slate-900 border border-slate-700 text-sm font-bold text-slate-200"
              >
                رجوع
              </button>
            </div>
          </div>

          {galleryTab === 'fighters' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 bg-slate-900 border border-slate-800 p-6">
                <div className="flex items-center gap-4 border-b border-slate-800 pb-4">
                  <FighterAvatar fighter={selectedG} locked={isLocked} size={88} />
                  <div>
                    <h2 className="text-xl font-black text-white">
                      {selectedG.nameAr} ({selectedG.nameEn})
                    </h2>
                    <div className="text-sm font-bold text-amber-400">
                      {selectedG.titleAr}
                      {selectedG.isAnime && <span className="text-sky-300"> · بطل أنمي</span>}
                    </div>
                    <div className="text-xs text-slate-400 mt-1">{selectedG.styleAr}</div>
                  </div>
                </div>
                <div className="flex justify-center py-4 bg-slate-950/60 my-4 border border-slate-800">
                  <FighterPreviewCanvas fighter={selectedG} facing={1} action="victory" className="w-44 h-44" />
                </div>
                <p className="text-sm text-slate-300 leading-relaxed">{selectedG.storyAr}</p>
                {isLocked && selectedG.unlockRequirement && (
                  <div className="mt-4 p-3 bg-amber-500/10 border border-amber-500/40 text-xs text-amber-300">
                    طريقة الفتح: {selectedG.unlockRequirement.labelAr}
                  </div>
                )}
              </div>

              <div className="lg:col-span-7 flex flex-col gap-3 content-start">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center bg-slate-900 border border-slate-700 p-1 text-xs">
                    {(
                      [
                        { id: 'all' as const, label: `الكل (${FIGHTER_ROSTER.length})` },
                        { id: 'school' as const, label: `طلاب الثانوية (${schoolCount})` },
                        { id: 'anime' as const, label: `أبطال الأنمي (${animeCount})` },
                      ]
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        onClick={() => setRosterFilter(tab.id)}
                        className={`px-2.5 py-1.5 font-bold ${
                          rosterFilter === tab.id ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 content-start">
                  {filteredRoster.map((f) => {
                    const locked = !save.unlockedFighterIds.includes(f.id);
                    return (
                      <button
                        key={f.id}
                        onClick={() => setGalleryFighterId(f.id)}
                        className={`p-3 border text-right flex items-center gap-3 ${
                          f.id === galleryFighterId
                            ? 'bg-slate-800 border-amber-400'
                            : 'bg-slate-900 border-slate-800 hover:border-slate-600'
                        }`}
                      >
                        <FighterAvatar fighter={f} locked={locked} size={48} />
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-white truncate">{f.nameAr}</div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {f.titleAr}
                            {f.isAnime && <span className="text-amber-400"> · أنمي</span>}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {STAGES.map((st) => (
                <div key={st.id} className="bg-slate-900 border border-slate-800 overflow-hidden">
                  <StageThumbnail stage={st} />
                  <div className="p-4">
                    <div className="font-extrabold text-base text-white">{st.nameAr}</div>
                    <div className="font-display text-xs text-amber-400">{st.nameEn}</div>
                    <p className="mt-1.5 text-xs text-slate-400">{st.subtitleAr}</p>
                    <div className="mt-2 pt-2 border-t border-slate-800 text-[11px] text-sky-300">
                      {st.campusEventTitle}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // --- SCREEN 10: SETTINGS ---
  return (
    <div className="min-h-screen bg-[#0b0f19] text-slate-100 p-4 sm:p-8 flex items-center justify-center">
      <div className="max-w-2xl w-full bg-slate-900 border border-slate-700 p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <h1 className="text-2xl font-black text-white">إعدادات اللعبة والحفظ المحلي</h1>
          <button
            onClick={() => setScreen('TITLE_MENU')}
            className="px-4 py-2 bg-slate-800 border border-slate-600 text-sm font-bold text-white"
          >
            حفظ والعودة
          </button>
        </div>

        <div className="space-y-4 text-sm">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="font-bold text-white">مستوى الذكاء الاصطناعي</div>
              <div className="text-xs text-slate-400">يحدد سرعة استجابة الخصم وقدرته على الصد والمراوغة</div>
            </div>
            <div className="flex bg-slate-950 border border-slate-700 p-1 text-xs">
              {(['easy', 'medium', 'hard', 'pro'] as AIDifficulty[]).map((d) => (
                <button
                  key={d}
                  onClick={() => setSave((s) => ({ ...s, difficulty: d }))}
                  className={`px-3 py-1.5 font-bold ${
                    save.difficulty === d ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
                  }`}
                >
                  {DIFFICULTY_LABELS[d]}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="font-bold text-white">مدة الجولة</div>
              <div className="text-xs text-slate-400">العداد الزمني لكل جولة قتالية</div>
            </div>
            <div className="flex bg-slate-950 border border-slate-700 p-1 text-xs">
              {([60, 99] as const).map((sec) => (
                <button
                  key={sec}
                  onClick={() => setSave((s) => ({ ...s, roundTime: sec }))}
                  className={`px-3 py-1.5 font-mono-num font-bold ${
                    save.roundTime === sec ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
                  }`}
                >
                  {sec} ثانية
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="font-bold text-white">عدد الجولات للفوز</div>
              <div className="text-xs text-slate-400">نظام الفوز الأفضل من 3 أو 5 جولات</div>
            </div>
            <div className="flex bg-slate-950 border border-slate-700 p-1 text-xs">
              {([2, 3] as const).map((r) => (
                <button
                  key={r}
                  onClick={() => setSave((s) => ({ ...s, roundsToWin: r }))}
                  className={`px-3 py-1.5 font-bold ${
                    save.roundsToWin === r ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
                  }`}
                >
                  {r} جولات
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="font-bold text-white">أحداث الثانوية التفاعلية (Campus Events)</div>
              <div className="text-xs text-slate-400">إسقاط مكافآت الطاقة والصحة والدفاع داخل الحلبة</div>
            </div>
            <button
              onClick={() => setSave((s) => ({ ...s, campusEventsEnabled: !s.campusEventsEnabled }))}
              className={`px-4 py-1.5 text-xs font-bold border ${
                save.campusEventsEnabled
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                  : 'bg-slate-950 border-slate-700 text-slate-400'
              }`}
            >
              {save.campusEventsEnabled ? 'مفعّلة' : 'معطّلة'}
            </button>
          </div>

          <div className="pt-2 border-t border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 font-bold text-white">
                <Volume2 className="w-4 h-4 text-sky-400" />
                <span>مستوى المؤثرات الصوتية</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={save.sfxVolume}
                onChange={(e) => setSave((s) => ({ ...s, sfxVolume: Number(e.target.value) }))}
                className="w-44 accent-amber-500"
              />
            </div>

            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 font-bold text-white">
                <Shield className="w-4 h-4 text-amber-400" />
                <span>مستوى موسيقى القتال</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={save.musicVolume}
                onChange={(e) => setSave((s) => ({ ...s, musicVolume: Number(e.target.value) }))}
                className="w-44 accent-amber-500"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-bold text-white">نسخة ملف HTML واحد (للعمل دون اتصال)</div>
              <div className="text-xs text-slate-400">حمّل اللعبة كملف HTML مستقل يعمل مباشرة على متصفحات Windows 10 دون خادم</div>
            </div>
            <a
              href="/HIGH_SCHOOL_FIGHTING.html"
              download="HIGH_SCHOOL_FIGHTING.html"
              className="flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs"
            >
              <Download className="w-4 h-4" />
              <span>تنزيل HIGH_SCHOOL_FIGHTING.html</span>
            </a>
          </div>

          <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
            <div className="text-xs text-slate-400">
              يتم حفظ جميع الإعدادات والشخصيات المفتوحة تلقائياً في المتصفح.
            </div>
            {!confirmReset ? (
              <button
                onClick={() => setConfirmReset(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-950/60 hover:bg-rose-900 border border-rose-700 text-xs font-bold text-rose-200"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>إعادة ضبط التقدم</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setSave(resetSaveData());
                    setConfirmReset(false);
                  }}
                  className="px-3 py-1.5 bg-rose-600 text-xs font-bold text-white"
                >
                  تأكيد المسح
                </button>
                <button
                  onClick={() => setConfirmReset(false)}
                  className="px-3 py-1.5 bg-slate-800 text-xs font-bold text-slate-200"
                >
                  إلغاء
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
