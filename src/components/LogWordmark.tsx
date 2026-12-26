import React from 'react';

/**
 * Typographic LOG wordmark: Fraunces, inherits the text colour, sun-gold full stop.
 * Replaces the neon graffiti PNG so the brand matches the warm storybook palette.
 */
export const LogWordmark: React.FC<{ className?: string }> = ({ className = '' }) => (
  <span
    aria-label="LOG"
    role="img"
    className={`inline-flex items-baseline font-storybook font-black tracking-tight leading-none select-none ${className}`}
  >
    LOG
    <span className="text-[#B45309] dark:text-sun-gold" aria-hidden="true">
      .
    </span>
  </span>
);
