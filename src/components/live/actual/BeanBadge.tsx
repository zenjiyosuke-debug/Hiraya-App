import { memo } from 'react';

export function formatBeanCount(value: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(value) ? value : 0));
  if (safe >= 1_000_000) {
    return `${(safe / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (safe >= 1_000) {
    return `${(safe / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return String(safe);
}

export const BeanIcon = memo(function BeanIcon({
  size = 10,
  className = '',
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <path
        d="M17.8 4.4C14.3 2.1 8.5 3.6 5.4 8.2C2.3 12.8 2.9 18.6 6.4 20.8C9.9 23 15.2 21.1 18.4 16.5C21.6 11.9 21.3 6.7 17.8 4.4Z"
        fill="#F59E0B"
        stroke="#FEF3C7"
        strokeWidth="1.5"
      />
      <path
        d="M15.4 6.6C13.7 9.4 12.6 11.9 9.2 17.2"
        stroke="#78350F"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <ellipse
        cx="9.5"
        cy="8.3"
        rx="2.1"
        ry="1.1"
        transform="rotate(-32 9.5 8.3)"
        fill="#FDE68A"
        opacity="0.85"
      />
    </svg>
  );
});

export const SeatBeansPill = memo(function SeatBeansPill({
  count = 0,
  compact = false,
  className = '',
}: {
  count?: number;
  compact?: boolean;
  className?: string;
}) {
  return (
    <span
      title={`${Math.max(0, Math.floor(count)).toLocaleString()} Beans`}
      className={`inline-flex items-center gap-0.5 rounded-full bg-black/62 border border-[#F59E0B]/45 text-[#FDE68A] font-extrabold tabular-nums leading-none shrink-0 ${
        compact ? 'px-1 h-3.5 text-[7.5px]' : 'px-1.5 h-4 text-[8.5px]'
      } ${className}`}
    >
      <BeanIcon size={compact ? 8 : 9} />
      <span>{formatBeanCount(count)}</span>
    </span>
  );
});
