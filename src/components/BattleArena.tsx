import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Flame,
  Gamepad2,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { arcadeAudio } from '../game/audio';
import { FightingMatchEngine, MatchConfig, MatchSummary } from '../game/engine';
import { ARENA_H, ARENA_W } from '../game/stageRenderer';
import { MatchHUDSnapshot, PracticeDummyMode } from '../game/types';
import { FighterAvatar } from './FighterAvatar';

interface BattleArenaProps {
  config: MatchConfig;
  sfxVolume: number;
  musicVolume: number;
  onToggleMute: () => void;
  onMatchComplete: (summary: MatchSummary) => void;
  onExitToMenu: () => void;
}

type TouchAction =
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'punch'
  | 'kick'
  | 'special'
  | 'dodge'
  | 'throw';

function getComboRank(hits: number): string {
  if (hits >= 8) return 'LEGENDARY!!';
  if (hits >= 5) return 'AMAZING!';
  if (hits >= 3) return 'GREAT!';
  return 'GOOD!';
}

export const BattleArena: React.FC<BattleArenaProps> = ({
  config,
  sfxVolume,
  musicVolume,
  onToggleMute,
  onMatchComplete,
  onExitToMenu,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<FightingMatchEngine | null>(null);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const [dummyMode, setDummyMode] = useState<PracticeDummyMode>(config.practiceDummyMode ?? 'stand');
  const [showTouchPad, setShowTouchPad] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 1024;
  });
  const [activeTouchBtns, setActiveTouchBtns] = useState<Record<string, boolean>>({});

  const [hud, setHud] = useState<MatchHUDSnapshot>({
    p1: {
      hp: config.p1.maxHp,
      ghostHp: config.p1.maxHp,
      maxHp: config.p1.maxHp,
      energy: 35,
      guard: 100,
      roundsWon: 0,
      comboCount: 0,
      action: 'idle',
      speedBoost: false,
      rageActive: false,
    },
    p2: {
      hp: config.p2.maxHp,
      ghostHp: config.p2.maxHp,
      maxHp: config.p2.maxHp,
      energy: 35,
      guard: 100,
      roundsWon: 0,
      comboCount: 0,
      action: 'idle',
      speedBoost: false,
      rageActive: false,
    },
    roundNumber: 1,
    timerSeconds: config.roundTime,
    phase: 'INTRO',
    bannerText: 'الجولة 1',
    bannerSubtext: 'استعد للقتال!',
    campusEventBanner: null,
    superFlashTimer: 0,
    superFlashName: null,
    koSlowMoTimer: 0,
    p1InputHistory: [],
  });

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    const engine = new FightingMatchEngine(config, setHud, onMatchComplete);
    engineRef.current = engine;
    arcadeAudio.startBattleMusic();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        setPaused((prev) => !prev);
        return;
      }
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (!pausedRef.current) {
        engine.handleKeyDown(e.code);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      engine.handleKeyUp(e.code);
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);

    let rafId = 0;
    let lastTime = performance.now();
    let accumulator = 0;
    const STEP_MS = 1000 / 60;

    const loop = (now: number) => {
      const delta = Math.min(50, now - lastTime);
      lastTime = now;
      if (!pausedRef.current) {
        accumulator += delta;
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (ctx) {
          let subSteps = 0;
          while (accumulator >= STEP_MS && subSteps < 3) {
            engine.stepFrame(ctx);
            accumulator -= STEP_MS;
            subSteps++;
          }
        }
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      arcadeAudio.stopMusic();
    };
  }, [config, onMatchComplete]);

  const handleDummyChange = (mode: PracticeDummyMode) => {
    setDummyMode(mode);
    engineRef.current?.setPracticeDummyMode(mode);
  };

  const handleRestartMatch = () => {
    setPaused(false);
    const engine = new FightingMatchEngine(config, setHud, onMatchComplete);
    engineRef.current = engine;
  };

  const bindTouch = (slot: 1 | 2, action: TouchAction) => {
    const key = `${slot}:${action}`;
    return {
      onPointerDown: (e: React.PointerEvent) => {
        e.preventDefault();
        try {
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        } catch {
          // Ignore pointer capture errors
        }
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          try {
            navigator.vibrate(12);
          } catch {
            // Ignore vibration errors
          }
        }
        setActiveTouchBtns((prev) => ({ ...prev, [key]: true }));
        engineRef.current?.triggerVirtualButton(slot, action, true);
      },
      onPointerUp: (e: React.PointerEvent) => {
        e.preventDefault();
        setActiveTouchBtns((prev) => ({ ...prev, [key]: false }));
        engineRef.current?.triggerVirtualButton(slot, action, false);
      },
      onPointerCancel: () => {
        setActiveTouchBtns((prev) => ({ ...prev, [key]: false }));
        engineRef.current?.triggerVirtualButton(slot, action, false);
      },
    };
  };

  const p1HpPct = Math.max(0, Math.min(100, (hud.p1.hp / hud.p1.maxHp) * 100));
  const p1GhostPct = Math.max(0, Math.min(100, (hud.p1.ghostHp / hud.p1.maxHp) * 100));
  const p2HpPct = Math.max(0, Math.min(100, (hud.p2.hp / hud.p2.maxHp) * 100));
  const p2GhostPct = Math.max(0, Math.min(100, (hud.p2.ghostHp / hud.p2.maxHp) * 100));

  const isMuted = sfxVolume === 0 && musicVolume === 0;

  return (
    <div className="min-h-screen bg-[#080b14] flex flex-col items-center justify-between sm:justify-center p-1.5 sm:p-4 select-none touch-manipulation">
      {/* Top Arena Controls Strip */}
      <div className="w-full max-w-[1280px] flex flex-wrap items-center justify-between mb-1.5 sm:mb-2 px-1 gap-2">
        <div className="flex items-center gap-2 sm:gap-3 text-xs text-slate-300">
          <span className="font-bold text-amber-400">{config.stage.nameAr}</span>
          <span aria-hidden="true" className="hidden sm:inline">·</span>
          <span className="hidden sm:inline">{config.stage.nameEn}</span>
          {config.mode === 'practice' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-sky-400 font-semibold">طور التدريب</span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {config.mode === 'practice' && (
            <div className="flex items-center gap-1 bg-slate-900 border border-slate-700 rounded p-0.5 text-[11px] sm:text-xs">
              {(
                [
                  { id: 'stand', label: 'ثابت' },
                  { id: 'block', label: 'صد مستمر' },
                  { id: 'jump', label: 'قفز' },
                  { id: 'counter', label: 'رد فوري' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  onClick={() => handleDummyChange(item.id)}
                  className={`px-2 py-1 rounded transition-colors whitespace-nowrap ${
                    dummyMode === item.id
                      ? 'bg-amber-500 text-slate-950 font-bold'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}

          <button
            onClick={() => setShowTouchPad((v) => !v)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs border rounded whitespace-nowrap font-bold ${
              showTouchPad
                ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-slate-500'
            }`}
          >
            <Gamepad2 className="w-3.5 h-3.5" />
            <span>أزرار الهاتف</span>
          </button>

          <button
            onClick={onToggleMute}
            aria-label="كتم أو تفعيل الصوت"
            className="p-1.5 bg-slate-900 border border-slate-700 rounded hover:border-slate-500 text-slate-200"
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            onClick={() => setPaused((p) => !p)}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-bold bg-slate-900 border border-slate-700 rounded hover:border-amber-400 text-slate-100 whitespace-nowrap"
          >
            {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            <span>{paused ? 'متابعة' : 'إيقاف'}</span>
          </button>
        </div>
      </div>

      {/* Main 16:9 Fighting Viewport */}
      <div className="relative w-full max-w-[1280px] aspect-video bg-black border-2 border-slate-700 shadow-2xl overflow-hidden">
        <canvas
          ref={canvasRef}
          width={ARENA_W}
          height={ARENA_H}
          className="w-full h-full block pixelated"
        />

        {/* ARCADE FIGHTING HUD OVERLAY (Forced LTR for symmetric P1 Left / P2 Right fighting bars) */}
        <div dir="ltr" className="absolute inset-x-0 top-0 p-2 sm:p-4 pointer-events-none">
          <div className="flex items-start justify-between gap-2 sm:gap-3">
            {/* PLAYER 1 HUD (LEFT) */}
            <div className="flex-1 flex items-start gap-1.5 sm:gap-2.5 min-w-0">
              <div
                className={`border-2 bg-slate-950 shadow-lg shrink-0 ${
                  hud.p1.rageActive ? 'border-red-500' : 'border-sky-400'
                }`}
              >
                <FighterAvatar fighter={config.p1} size={46} className="sm:w-[58px] sm:h-[58px]" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-0.5 sm:mb-1">
                  <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                    <span className="font-display font-bold text-xs sm:text-base tracking-wide text-white drop-shadow truncate">
                      {config.p1.nameEn}
                    </span>
                    <span className="hidden sm:inline text-xs text-sky-300 font-bold">
                      {config.p1.nameAr}
                    </span>
                    {hud.p1.rageActive && (
                      <span className="flex items-center gap-0.5 text-[10px] font-display font-bold text-red-400">
                        <Flame className="w-3 h-3" /> RAGE
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {Array.from({ length: config.roundsToWin }).map((_, idx) => (
                      <span
                        key={idx}
                        className={`w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 rotate-45 border border-slate-950 ${
                          idx < hud.p1.roundsWon ? 'bg-amber-400' : 'bg-slate-800/80'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                {/* Segmented Health Bar P1 */}
                <div
                  className={`relative h-4 sm:h-6 bg-slate-950/90 border-2 overflow-hidden ${
                    hud.p1.rageActive ? 'border-red-400' : 'border-slate-200'
                  }`}
                >
                  <div
                    className="absolute inset-y-0 left-0 bg-rose-500 transition-all duration-150"
                    style={{ width: `${p1GhostPct}%` }}
                  />
                  <div
                    className={`absolute inset-y-0 left-0 transition-all duration-75 ${
                      p1HpPct > 45
                        ? 'bg-emerald-500'
                        : p1HpPct > 22
                          ? 'bg-amber-400'
                          : 'bg-red-600'
                    }`}
                    style={{ width: `${p1HpPct}%` }}
                  />
                  <div className="absolute inset-0 grid grid-cols-10 pointer-events-none">
                    {Array.from({ length: 10 }).map((_, i) => (
                      <div key={i} className="border-r border-slate-950/35 h-full" />
                    ))}
                  </div>
                  <span className="absolute inset-y-0 left-1.5 sm:left-2 flex items-center font-mono-num text-[10px] sm:text-[11px] font-bold text-white drop-shadow">
                    {hud.p1.hp}
                  </span>
                </div>

                {/* Guard + Energy Bars P1 */}
                <div className="mt-1 flex items-center gap-1.5 sm:gap-2">
                  <div className="w-16 sm:w-32">
                    <div className="hidden sm:flex items-center justify-between text-[10px] font-mono-num text-sky-300 font-bold mb-0.5">
                      <span>GUARD</span>
                      <span>{hud.p1.guard}%</span>
                    </div>
                    <div className="h-1.5 bg-slate-950/90 border border-slate-600">
                      <div className="h-full bg-sky-400" style={{ width: `${hud.p1.guard}%` }} />
                    </div>
                  </div>
                  <div className="flex-1">
                    <div className="hidden sm:flex items-center justify-between text-[10px] font-mono-num font-bold mb-0.5">
                      <span className={hud.p1.energy >= 100 ? 'text-amber-300' : 'text-amber-400'}>
                        {hud.p1.energy >= 100 ? 'MAX SUPER!' : 'ENERGY'}
                      </span>
                      <span className="text-slate-200">{hud.p1.energy}/100</span>
                    </div>
                    <div className="h-1.5 sm:h-2 bg-slate-950/90 border border-slate-600">
                      <div
                        className={`h-full transition-all duration-75 ${
                          hud.p1.energy >= 100
                            ? 'bg-amber-300'
                            : hud.p1.energy >= 35
                              ? 'bg-amber-500'
                              : 'bg-amber-700'
                        }`}
                        style={{ width: `${hud.p1.energy}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* CENTER TIMER & ROUND */}
            <div className="flex flex-col items-center shrink-0 px-0.5 sm:px-2">
              <div className="bg-slate-950/95 border-2 border-amber-400 px-2 sm:px-4 py-0.5 sm:py-1 text-center shadow-lg">
                <div className="font-mono-num text-lg sm:text-4xl font-bold leading-none text-white">
                  {config.mode === 'practice' ? '∞' : String(hud.timerSeconds).padStart(2, '0')}
                </div>
              </div>
              <div className="mt-0.5 sm:mt-1 px-1.5 sm:px-2 py-0.5 bg-slate-950/85 border border-slate-700 font-display text-[9px] sm:text-[11px] font-bold tracking-wider text-amber-300">
                ROUND {hud.roundNumber}
              </div>
            </div>

            {/* PLAYER 2 HUD (RIGHT) */}
            <div className="flex-1 flex items-start gap-1.5 sm:gap-2.5 flex-row-reverse min-w-0">
              <div
                className={`border-2 bg-slate-950 shadow-lg shrink-0 ${
                  hud.p2.rageActive ? 'border-red-500' : 'border-rose-500'
                }`}
              >
                <FighterAvatar fighter={config.p2} size={46} className="sm:w-[58px] sm:h-[58px]" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-0.5 sm:mb-1 flex-row-reverse">
                  <div className="flex items-center gap-1.5 sm:gap-2 flex-row-reverse min-w-0">
                    <span className="font-display font-bold text-xs sm:text-base tracking-wide text-white drop-shadow truncate">
                      {config.p2.nameEn}
                    </span>
                    <span className="hidden sm:inline text-xs text-rose-300 font-bold">
                      {config.p2.nameAr}
                    </span>
                    {hud.p2.rageActive && (
                      <span className="flex items-center gap-0.5 text-[10px] font-display font-bold text-red-400">
                        <Flame className="w-3 h-3" /> RAGE
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {Array.from({ length: config.roundsToWin }).map((_, idx) => (
                      <span
                        key={idx}
                        className={`w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 rotate-45 border border-slate-950 ${
                          idx < hud.p2.roundsWon ? 'bg-amber-400' : 'bg-slate-800/80'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                {/* Segmented Health Bar P2 */}
                <div
                  className={`relative h-4 sm:h-6 bg-slate-950/90 border-2 overflow-hidden ${
                    hud.p2.rageActive ? 'border-red-400' : 'border-slate-200'
                  }`}
                >
                  <div
                    className="absolute inset-y-0 right-0 bg-rose-500 transition-all duration-150"
                    style={{ width: `${p2GhostPct}%` }}
                  />
                  <div
                    className={`absolute inset-y-0 right-0 transition-all duration-75 ${
                      p2HpPct > 45
                        ? 'bg-emerald-500'
                        : p2HpPct > 22
                          ? 'bg-amber-400'
                          : 'bg-red-600'
                    }`}
                    style={{ width: `${p2HpPct}%` }}
                  />
                  <div className="absolute inset-0 grid grid-cols-10 pointer-events-none">
                    {Array.from({ length: 10 }).map((_, i) => (
                      <div key={i} className="border-r border-slate-950/35 h-full" />
                    ))}
                  </div>
                  <span className="absolute inset-y-0 right-1.5 sm:right-2 flex items-center font-mono-num text-[10px] sm:text-[11px] font-bold text-white drop-shadow">
                    {hud.p2.hp}
                  </span>
                </div>

                {/* Guard + Energy Bars P2 */}
                <div className="mt-1 flex items-center gap-1.5 sm:gap-2 flex-row-reverse">
                  <div className="w-16 sm:w-32">
                    <div className="hidden sm:flex items-center justify-between text-[10px] font-mono-num text-sky-300 font-bold mb-0.5 flex-row-reverse">
                      <span>GUARD</span>
                      <span>{hud.p2.guard}%</span>
                    </div>
                    <div className="h-1.5 bg-slate-950/90 border border-slate-600">
                      <div className="h-full bg-sky-400 ml-auto" style={{ width: `${hud.p2.guard}%` }} />
                    </div>
                  </div>
                  <div className="flex-1">
                    <div className="hidden sm:flex items-center justify-between text-[10px] font-mono-num font-bold mb-0.5 flex-row-reverse">
                      <span className={hud.p2.energy >= 100 ? 'text-amber-300' : 'text-amber-400'}>
                        {hud.p2.energy >= 100 ? 'MAX SUPER!' : 'ENERGY'}
                      </span>
                      <span className="text-slate-200">{hud.p2.energy}/100</span>
                    </div>
                    <div className="h-1.5 sm:h-2 bg-slate-950/90 border border-slate-600">
                      <div
                        className={`h-full ml-auto transition-all duration-75 ${
                          hud.p2.energy >= 100
                            ? 'bg-amber-300'
                            : hud.p2.energy >= 35
                              ? 'bg-amber-500'
                              : 'bg-amber-700'
                        }`}
                        style={{ width: `${hud.p2.energy}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* CAMPUS EVENT TICKER */}
          {hud.campusEventBanner && (
            <div className="mt-1.5 sm:mt-2 flex justify-center">
              <div
                dir="rtl"
                className="bg-slate-950/90 border border-amber-400 px-3 py-0.5 sm:px-4 sm:py-1 text-[11px] sm:text-sm font-bold text-amber-300 shadow-lg"
              >
                {hud.campusEventBanner}
              </div>
            </div>
          )}

          {/* LIVE COMBO COUNTERS WITH RANK */}
          <div className="mt-2 sm:mt-4 flex justify-between px-1 sm:px-2">
            <div>
              {hud.p1.comboCount >= 2 && (
                <div className="bg-slate-950/85 border border-sky-400 px-2.5 py-1">
                  <div className="font-display text-lg sm:text-2xl font-bold text-sky-300 leading-none">
                    {hud.p1.comboCount} HITS!
                  </div>
                  <div className="font-display text-[10px] sm:text-xs font-bold text-amber-300">
                    {getComboRank(hud.p1.comboCount)}
                  </div>
                </div>
              )}
            </div>
            <div>
              {hud.p2.comboCount >= 2 && (
                <div className="bg-slate-950/85 border border-rose-500 px-2.5 py-1">
                  <div className="font-display text-lg sm:text-2xl font-bold text-rose-400 leading-none">
                    {hud.p2.comboCount} HITS!
                  </div>
                  <div className="font-display text-[10px] sm:text-xs font-bold text-amber-300">
                    {getComboRank(hud.p2.comboCount)}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* PRACTICE INPUT HISTORY OVERLAY */}
        {config.mode === 'practice' && hud.p1InputHistory.length > 0 && (
          <div
            dir="ltr"
            className="absolute bottom-2 left-2 bg-slate-950/85 border border-slate-700 px-2.5 py-1 flex items-center gap-1.5 pointer-events-none"
          >
            <span className="text-[10px] text-slate-400 font-bold">INPUTS:</span>
            {hud.p1InputHistory.map((inp, idx) => (
              <span
                key={idx}
                className={`font-mono-num text-xs font-bold px-1.5 py-0.5 ${
                  idx === 0 ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-200'
                }`}
              >
                {inp}
              </span>
            ))}
          </div>
        )}

        {/* SUPER FLASH OVERLAY */}
        {hud.superFlashTimer > 0 && hud.superFlashName && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="w-full bg-amber-500/95 border-y-4 border-white py-2 sm:py-3 text-center shadow-2xl">
              <div className="font-display text-xl sm:text-4xl font-bold text-slate-950 tracking-wider">
                {hud.superFlashName}
              </div>
            </div>
          </div>
        )}

        {/* ROUND START / KO / VICTORY CENTER BANNER */}
        {hud.bannerText && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="bg-slate-950/90 border-2 border-amber-400 px-5 py-3 sm:px-8 sm:py-4 text-center shadow-2xl">
              <div className="font-display text-3xl sm:text-6xl font-bold text-amber-400 tracking-wide">
                {hud.bannerText}
              </div>
              {hud.bannerSubtext && (
                <div className="mt-1 text-xs sm:text-lg font-bold text-white">
                  {hud.bannerSubtext}
                </div>
              )}
            </div>
          </div>
        )}

        {/* PAUSE MODAL */}
        {paused && (
          <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-20">
            <div className="w-full max-w-2xl bg-slate-900 border-2 border-slate-600 p-4 sm:p-6 shadow-2xl max-h-full overflow-y-auto">
              <div className="flex items-center justify-between border-b border-slate-700 pb-3 mb-4">
                <h2 className="text-lg sm:text-xl font-extrabold text-amber-400">
                  إيقاف مؤقت — قائمة القتال
                </h2>
                <span className="text-xs text-slate-400">Esc أو P للمتابعة</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-5 text-sm">
                <div className="bg-slate-950/70 border border-slate-800 p-3.5">
                  <div className="font-bold text-sky-400 mb-2">حركات اللاعب الأول (P1)</div>
                  <ul className="space-y-1.5 text-xs text-slate-300">
                    <li className="flex justify-between">
                      <span>حركة يمين / يسار</span>
                      <span className="font-mono-num text-white">A / D</span>
                    </li>
                    <li className="flex justify-between">
                      <span>قفز / ضربات جوية</span>
                      <span className="font-mono-num text-white">W ثم F أو G</span>
                    </li>
                    <li className="flex justify-between">
                      <span>صد / دفاع</span>
                      <span className="font-mono-num text-white">S</span>
                    </li>
                    <li className="flex justify-between">
                      <span>مراوغة سريعة</span>
                      <span className="font-mono-num text-white">E أو نقر مزدوج</span>
                    </li>
                    <li className="flex justify-between">
                      <span>كومبو اللكمات</span>
                      <span className="font-mono-num text-white">F ← F ← F</span>
                    </li>
                    <li className="flex justify-between">
                      <span>ركلة دائرية / كنس سفلي</span>
                      <span className="font-mono-num text-white">G / S+G</span>
                    </li>
                    <li className="flex justify-between">
                      <span>إمساك يكسر الصد</span>
                      <span className="font-mono-num text-white">F + G معاً</span>
                    </li>
                    <li className="flex justify-between">
                      <span>خاصة (35%) / خارقة (100%)</span>
                      <span className="font-mono-num text-amber-300">H</span>
                    </li>
                  </ul>
                </div>

                <div className="bg-slate-950/70 border border-slate-800 p-3.5">
                  <div className="font-bold text-rose-400 mb-2">حركات اللاعب الثاني (P2)</div>
                  <ul className="space-y-1.5 text-xs text-slate-300">
                    <li className="flex justify-between">
                      <span>حركة يمين / يسار</span>
                      <span className="font-mono-num text-white">الأسهم ← / →</span>
                    </li>
                    <li className="flex justify-between">
                      <span>قفز / ضربات جوية</span>
                      <span className="font-mono-num text-white">السهم ↑ ثم 1 أو 2</span>
                    </li>
                    <li className="flex justify-between">
                      <span>صد / دفاع</span>
                      <span className="font-mono-num text-white">السهم ↓</span>
                    </li>
                    <li className="flex justify-between">
                      <span>لكمة / ركلة</span>
                      <span className="font-mono-num text-white">1 / 2</span>
                    </li>
                    <li className="flex justify-between">
                      <span>حركة خاصة / خارقة</span>
                      <span className="font-mono-num text-amber-300">3</span>
                    </li>
                  </ul>
                  <div className="mt-3 pt-2 border-t border-slate-800 text-xs text-amber-300">
                    <div>خاصة {config.p1.nameAr}: {config.p1.specialNameAr}</div>
                    <div>خارقة {config.p1.nameAr}: {config.p1.superNameAr}</div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3">
                <button
                  onClick={handleRestartMatch}
                  className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-sm font-bold text-white"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>إعادة الجولة</span>
                </button>
                <button
                  onClick={onExitToMenu}
                  className="px-4 py-2 bg-rose-700 hover:bg-rose-600 text-sm font-bold text-white"
                >
                  العودة للقائمة
                </button>
                <button
                  onClick={() => setPaused(false)}
                  className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-sm font-extrabold text-slate-950"
                >
                  متابعة القتال
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* MOBILE & TOUCH ARCADE CONTROLLER (Multi-touch D-Pad + Action Buttons) */}
      {showTouchPad && (
        <div
          dir="ltr"
          className="w-full max-w-[1280px] mt-2 bg-slate-900/95 border border-slate-700 p-3 sm:p-4 flex items-center justify-between gap-4 touch-none select-none"
        >
          {/* LEFT: D-PAD MOVEMENT & GUARD */}
          <div className="grid grid-cols-3 gap-1.5 w-[168px] sm:w-[192px] shrink-0">
            <div />
            <button
              type="button"
              {...bindTouch(1, 'up')}
              aria-label="قفز"
              className={`h-12 sm:h-14 border-2 flex flex-col items-center justify-center font-bold transition-transform touch-none ${
                activeTouchBtns['1:up']
                  ? 'bg-sky-500 border-white text-slate-950 scale-95'
                  : 'bg-slate-800 border-slate-600 text-white'
              }`}
            >
              <ArrowUp className="w-5 h-5" />
              <span className="text-[10px]">قفز</span>
            </button>
            <div />

            <button
              type="button"
              {...bindTouch(1, 'left')}
              aria-label="يسار"
              className={`h-12 sm:h-14 border-2 flex items-center justify-center font-bold transition-transform touch-none ${
                activeTouchBtns['1:left']
                  ? 'bg-sky-500 border-white text-slate-950 scale-95'
                  : 'bg-slate-800 border-slate-600 text-white'
              }`}
            >
              <ArrowLeft className="w-6 h-6" />
            </button>

            <button
              type="button"
              {...bindTouch(1, 'down')}
              aria-label="صد"
              className={`h-12 sm:h-14 border-2 flex flex-col items-center justify-center font-bold transition-transform touch-none ${
                activeTouchBtns['1:down']
                  ? 'bg-sky-400 border-white text-slate-950 scale-95'
                  : 'bg-sky-950/70 border-sky-500 text-sky-200'
              }`}
            >
              <Shield className="w-4 h-4" />
              <span className="text-[10px]">صد</span>
            </button>

            <button
              type="button"
              {...bindTouch(1, 'right')}
              aria-label="يمين"
              className={`h-12 sm:h-14 border-2 flex items-center justify-center font-bold transition-transform touch-none ${
                activeTouchBtns['1:right']
                  ? 'bg-sky-500 border-white text-slate-950 scale-95'
                  : 'bg-slate-800 border-slate-600 text-white'
              }`}
            >
              <ArrowRight className="w-6 h-6" />
            </button>

            <div />
            <button
              type="button"
              {...bindTouch(1, 'down')}
              aria-label="انخفاض"
              className={`h-10 sm:h-11 border flex items-center justify-center text-[10px] font-bold touch-none ${
                activeTouchBtns['1:down']
                  ? 'bg-sky-400 border-white text-slate-950'
                  : 'bg-slate-950 border-slate-700 text-slate-400'
              }`}
            >
              <ArrowDown className="w-4 h-4" />
            </button>
            <div />
          </div>

          {/* CENTER HELPER (hidden on narrow phones) */}
          <div className="hidden md:flex flex-col items-center text-center text-xs text-slate-400 px-2">
            <span className="font-bold text-slate-200">لوحة التحكم اللمسية</span>
            <span className="mt-1">اضغط زر الصد باستمرار للدفاع، واستخدم الخاصة عند امتلاء 35% من الطاقة</span>
          </div>

          {/* RIGHT: ARCADE ATTACK BUTTONS */}
          <div className="grid grid-cols-3 gap-2 shrink-0">
            <button
              type="button"
              {...bindTouch(1, 'dodge')}
              className={`h-12 sm:h-14 px-3 sm:px-4 border-2 flex flex-col items-center justify-center font-bold transition-transform touch-none ${
                activeTouchBtns['1:dodge']
                  ? 'bg-emerald-400 border-white text-slate-950 scale-95'
                  : 'bg-slate-800 border-emerald-500/70 text-emerald-300'
              }`}
            >
              <Wind className="w-4 h-4" />
              <span className="text-[11px]">مراوغة</span>
            </button>

            <button
              type="button"
              {...bindTouch(1, 'throw')}
              className={`h-12 sm:h-14 px-3 sm:px-4 border-2 flex flex-col items-center justify-center font-bold transition-transform touch-none ${
                activeTouchBtns['1:throw']
                  ? 'bg-violet-400 border-white text-slate-950 scale-95'
                  : 'bg-slate-800 border-violet-500/70 text-violet-300'
              }`}
            >
              <span className="text-xs font-extrabold">F+G</span>
              <span className="text-[11px]">إمساك</span>
            </button>

            <button
              type="button"
              {...bindTouch(1, 'special')}
              className={`h-12 sm:h-14 px-3 sm:px-4 border-2 flex flex-col items-center justify-center font-black transition-transform touch-none ${
                hud.p1.energy >= 100
                  ? 'bg-amber-400 border-white text-slate-950 shadow-lg'
                  : hud.p1.energy >= 35
                    ? 'bg-amber-500 border-amber-200 text-slate-950'
                    : 'bg-slate-950 border-slate-700 text-slate-500'
              } ${activeTouchBtns['1:special'] ? 'scale-95' : ''}`}
            >
              <Sparkles className="w-4 h-4" />
              <span className="text-[11px]">
                {hud.p1.energy >= 100 ? 'خارقة!' : 'خاصة'}
              </span>
            </button>

            <button
              type="button"
              {...bindTouch(1, 'punch')}
              className={`col-span-1 h-14 sm:h-16 px-4 border-2 flex flex-col items-center justify-center font-black transition-transform touch-none ${
                activeTouchBtns['1:punch']
                  ? 'bg-rose-400 border-white text-slate-950 scale-95'
                  : 'bg-rose-600 border-rose-300 text-white'
              }`}
            >
              <Swords className="w-5 h-5" />
              <span className="text-xs">لكمة</span>
            </button>

            <button
              type="button"
              {...bindTouch(1, 'kick')}
              className={`col-span-2 h-14 sm:h-16 px-4 border-2 flex flex-col items-center justify-center font-black transition-transform touch-none ${
                activeTouchBtns['1:kick']
                  ? 'bg-amber-300 border-white text-slate-950 scale-95'
                  : 'bg-sky-600 border-sky-300 text-white'
              }`}
            >
              <span className="font-display text-sm font-bold">KICK</span>
              <span className="text-xs">ركلة / كنس</span>
            </button>
          </div>
        </div>
      )}

      {/* Desktop Keyboard Reference Strip (when Touch Pad is hidden) */}
      {!showTouchPad && (
        <div className="w-full max-w-[1280px] mt-2 bg-slate-900/90 border border-slate-800 p-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3 text-slate-300">
            <span className="font-bold text-sky-400">P1:</span>
            <span>حركة <kbd className="px-1.5 py-0.5 bg-slate-800 border border-slate-600 font-mono-num text-white">A/D</kbd></span>
            <span>قفز <kbd className="px-1.5 py-0.5 bg-slate-800 border border-slate-600 font-mono-num text-white">W</kbd></span>
            <span>صد <kbd className="px-1.5 py-0.5 bg-slate-800 border border-slate-600 font-mono-num text-white">S</kbd></span>
            <span>مراوغة <kbd className="px-1.5 py-0.5 bg-slate-800 border border-slate-600 font-mono-num text-white">E</kbd></span>
            <span>لكمة <kbd className="px-1.5 py-0.5 bg-slate-800 border border-slate-600 font-mono-num text-white">F</kbd></span>
            <span>ركلة <kbd className="px-1.5 py-0.5 bg-slate-800 border border-slate-600 font-mono-num text-white">G</kbd></span>
            <span>خاصة <kbd className="px-1.5 py-0.5 bg-amber-500/20 border border-amber-400 font-mono-num text-amber-300">H</kbd></span>
          </div>

          {config.mode === 'versus_p2' && (
            <div className="flex flex-wrap items-center gap-3 text-slate-300">
              <span className="font-bold text-rose-400">P2:</span>
              <span>حركة <kbd className="px-1.5 py-0.5 bg-slate-800 border border-slate-600 font-mono-num text-white">←/→</kbd></span>
              <span>قفز <kbd className="px-1.5 py-0.5 bg-slate-800 border border-slate-600 font-mono-num text-white">↑</kbd></span>
              <span>صد <kbd className="px-1.5 py-0.5 bg-slate-800 border border-slate-600 font-mono-num text-white">↓</kbd></span>
              <span>لكمة <kbd className="px-1.5 py-0.5 bg-slate-800 border border-slate-600 font-mono-num text-white">1</kbd></span>
              <span>ركلة <kbd className="px-1.5 py-0.5 bg-slate-800 border border-slate-600 font-mono-num text-white">2</kbd></span>
              <span>خاصة <kbd className="px-1.5 py-0.5 bg-amber-500/20 border border-amber-400 font-mono-num text-amber-300">3</kbd></span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
