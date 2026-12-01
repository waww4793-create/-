import React, { useEffect, useRef } from 'react';
import { getFighterSprite } from '../game/pixelRenderer';
import { FighterAction, FighterProfile } from '../game/types';

interface FighterPreviewCanvasProps {
  fighter: FighterProfile;
  facing?: 1 | -1;
  action?: FighterAction;
  className?: string;
}

export const FighterPreviewCanvas: React.FC<FighterPreviewCanvasProps> = ({
  fighter,
  facing = 1,
  action = 'idle',
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let rafId = 0;
    let frame = 0;

    const render = () => {
      frame++;
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.imageSmoothingEnabled = false;

          // Ground shadow
          ctx.fillStyle = 'rgba(0,0,0,0.45)';
          ctx.beginPath();
          ctx.ellipse(canvas.width / 2, canvas.height - 20, 48, 11, 0, 0, Math.PI * 2);
          ctx.fill();

          const sprite = getFighterSprite(fighter, action, frame);
          ctx.save();
          ctx.translate(canvas.width / 2, canvas.height - 22);
          ctx.scale(facing * 2.4, 2.4);
          ctx.drawImage(sprite, -48, -98);
          ctx.restore();
        }
      }
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [fighter, facing, action]);

  return (
    <canvas
      ref={canvasRef}
      width={240}
      height={240}
      className={`pixelated block ${className}`}
    />
  );
};
