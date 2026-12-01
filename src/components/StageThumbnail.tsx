import React, { useEffect, useRef } from 'react';
import { getFighterById } from '../game/roster';
import { ARENA_H, ARENA_W, renderArenaFrame } from '../game/stageRenderer';
import { FighterRuntime, StageDefinition } from '../game/types';

interface StageThumbnailProps {
  stage: StageDefinition;
  className?: string;
}

export const StageThumbnail: React.FC<StageThumbnailProps> = ({ stage, className = '' }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const f1 = getFighterById('yazan');
    const f2 = getFighterById('kareem');
    const dummy1: FighterRuntime = {
      slot: 1,
      profile: f1,
      x: 420,
      y: 0,
      vx: 0,
      vy: 0,
      facing: 1,
      hp: f1.maxHp,
      ghostHp: f1.maxHp,
      maxHp: f1.maxHp,
      energy: 40,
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
      lastLeftTap: 0,
      lastRightTap: 0,
      afterimages: [],
      roundsWon: 0,
      damageDealt: 0,
      maxComboReached: 0,
      specialsUsed: 0,
      rageTriggered: false,
    };
    const dummy2: FighterRuntime = {
      ...dummy1,
      slot: 2,
      profile: f2,
      x: ARENA_W - 420,
      facing: -1,
    };

    ctx.save();
    ctx.scale(canvas.width / ARENA_W, canvas.height / ARENA_H);
    renderArenaFrame(ctx, stage, dummy1, dummy2, [], [], [], [], 0, 0, 0, 12);
    ctx.restore();
  }, [stage]);

  return (
    <canvas
      ref={canvasRef}
      width={320}
      height={180}
      className={`w-full aspect-video object-cover pixelated block ${className}`}
    />
  );
};
