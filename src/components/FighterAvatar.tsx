import React, { useMemo } from 'react';
import { Lock } from 'lucide-react';
import { getFighterPortraitDataUrl } from '../game/pixelRenderer';
import { FighterProfile } from '../game/types';

interface FighterAvatarProps {
  fighter: FighterProfile;
  locked?: boolean;
  size?: number;
  className?: string;
}

export const FighterAvatar: React.FC<FighterAvatarProps> = ({
  fighter,
  locked = false,
  size = 80,
  className = '',
}) => {
  const src = useMemo(() => getFighterPortraitDataUrl(fighter), [fighter]);

  return (
    <div
      className={`relative overflow-hidden bg-slate-900 select-none shrink-0 ${className}`}
      style={{ width: size, height: size }}
    >
      <img
        src={src}
        alt={fighter.nameAr}
        referrerPolicy="no-referrer"
        className={`w-full h-full object-cover pixelated transition-transform duration-150 ${
          locked ? 'brightness-[0.22] grayscale' : ''
        }`}
      />
      {locked && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/55">
          <Lock className="w-5 h-5 text-amber-400" />
        </div>
      )}
    </div>
  );
};
