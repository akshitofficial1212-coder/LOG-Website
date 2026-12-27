import React from 'react';

/**
 * Uploaded neon-lime LOG brand logo with crisp dark outline shadow (.log-logo-mark)
 * so it stays legible across light cream, dark, and starry storybook surfaces.
 */
export const LogWordmark: React.FC<{ className?: string }> = ({ className = 'h-8 w-auto' }) => (
  <img
    src="/assets/aistudio/media_a97367a786ce2c2a3b3bde60d640a5a9__1__a97367a7.png"
    alt="LOG"
    width={634}
    height={233}
    decoding="async"
    draggable={false}
    className={`log-logo-mark inline-block object-contain select-none pointer-events-none shrink-0 ${className}`}
  />
);
