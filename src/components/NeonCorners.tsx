import { memo } from 'react';

interface NeonCornersProps {
  tone?: 'gold' | 'crimson';
}

export const NeonCorners = memo(function NeonCorners({
  tone = 'crimson',
}: NeonCornersProps) {
  const borderClass =
    tone === 'gold'
      ? 'border-[#D4AF37]/80'
      : 'border-[#DC2626]/70 group-hover:border-[#D4AF37]/80 transition-colors duration-100';

  return (
    <div
      aria-hidden="true"
      className="tno-neon-blink pointer-events-none absolute inset-0"
    >
      <span
        className={`absolute top-2 left-2 w-2.5 h-2.5 sm:w-3 sm:h-3 border-t-[1.5px] border-l-[1.5px] rounded-tl-[4px] ${borderClass}`}
      />
      <span
        className={`absolute top-2 right-2 w-2.5 h-2.5 sm:w-3 sm:h-3 border-t-[1.5px] border-r-[1.5px] rounded-tr-[4px] ${borderClass}`}
      />
      <span
        className={`absolute bottom-2 left-2 w-2.5 h-2.5 sm:w-3 sm:h-3 border-b-[1.5px] border-l-[1.5px] rounded-bl-[4px] ${borderClass}`}
      />
      <span
        className={`absolute bottom-2 right-2 w-2.5 h-2.5 sm:w-3 sm:h-3 border-b-[1.5px] border-r-[1.5px] rounded-br-[4px] ${borderClass}`}
      />
    </div>
  );
});
