import React from 'react';
import { MASCOTS, type MascotKind } from '../../lib/mascots';

export type MascotMood = 'idle' | 'talk' | 'point' | 'cheer';

interface MascotProps {
  kind: MascotKind;
  mood?: MascotMood;
  size?: number;
  perched?: boolean;
  className?: string;
}

export const Mascot: React.FC<MascotProps> = ({
  kind,
  mood = 'idle',
  size = 140,
  perched = false,
  className = '',
}) => {
  const spec = MASCOTS[kind];
  return (
    <img
      src={spec.src}
      alt={spec.name}
      width={size}
      height={Math.round(size * spec.ratio)}
      draggable={false}
      loading="lazy"
      decoding="async"
      className={`mascot mascot--${mood}${perched ? ' mascot--perched' : ''} block select-none pointer-events-none ${className}`}
    />
  );
};
