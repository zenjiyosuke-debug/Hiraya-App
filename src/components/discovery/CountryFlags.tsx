import { memo, useId } from 'react';

export interface CountryRegionItem {
  id: string;
  label: string;
  code: string;
  regionKeywords: string[];
}

export const EXPLORE_COUNTRIES_PAGE_1: readonly CountryRegionItem[] = [
  { id: 'PH', label: 'Philippines', code: 'PH', regionKeywords: ['ph', 'philippines', 'pilipinas', 'manila', 'ncr', 'cebu', 'davao', 'luzon', 'visayas', 'mindanao', 'quezon', 'makati', 'cavite', 'dasmarinas', 'dasma', 'laguna', 'bulacan', 'batangas', 'rizal', 'pampanga', 'baguio', 'iloilo', 'bacolod'] },
  { id: 'SA', label: 'Saudi Arabia', code: 'SA', regionKeywords: ['sa', 'saudi', 'riyadh', 'jeddah', 'middle east', 'me'] },
  { id: 'JP', label: 'Japan', code: 'JP', regionKeywords: ['jp', 'japan', 'tokyo', 'osaka'] },
  { id: 'NZ', label: 'New Zealand', code: 'NZ', regionKeywords: ['nz', 'new zealand', 'auckland', 'anz'] },
  { id: 'TH', label: 'Thailand', code: 'TH', regionKeywords: ['th', 'thailand', 'bangkok'] },
  { id: 'LA', label: 'Laos', code: 'LA', regionKeywords: ['la', 'laos', 'vientiane'] },
  { id: 'KR', label: 'Korea', code: 'KR', regionKeywords: ['kr', 'korea', 'seoul'] },
  { id: 'KH', label: 'Cambodia', code: 'KH', regionKeywords: ['kh', 'cambodia', 'phnom penh'] },
];

export const EXPLORE_COUNTRIES_PAGE_2: readonly CountryRegionItem[] = [
  { id: 'US', label: 'USA', code: 'US', regionKeywords: ['us', 'usa', 'america', 'new york', 'california'] },
  { id: 'SG', label: 'Singapore', code: 'SG', regionKeywords: ['sg', 'singapore', 'sea'] },
  { id: 'AE', label: 'UAE', code: 'AE', regionKeywords: ['ae', 'uae', 'dubai', 'abu dhabi'] },
  { id: 'AU', label: 'Australia', code: 'AU', regionKeywords: ['au', 'australia', 'sydney', 'melbourne', 'anz'] },
  { id: 'MY', label: 'Malaysia', code: 'MY', regionKeywords: ['my', 'malaysia', 'kuala lumpur'] },
  { id: 'CA', label: 'Canada', code: 'CA', regionKeywords: ['ca', 'canada', 'toronto', 'vancouver'] },
  { id: 'GB', label: 'UK', code: 'GB', regionKeywords: ['gb', 'uk', 'london', 'britain'] },
  { id: 'GLOBAL', label: 'Global', code: 'GLOBAL', regionKeywords: ['global', 'all', 'international'] },
];

export const ALL_EXPLORE_COUNTRIES: readonly CountryRegionItem[] = [
  ...EXPLORE_COUNTRIES_PAGE_1,
  ...EXPLORE_COUNTRIES_PAGE_2,
];

export const CountryFlagSvg = memo(function CountryFlagSvg({
  code,
  className = 'w-12 h-8',
}: {
  code: string;
  className?: string;
}) {
  const uid = useId();
  const upper = code.toUpperCase();

  if (upper === 'PH') {
    return (
      <svg viewBox="0 0 60 40" className={className} aria-hidden="true">
        <rect width="60" height="20" fill="#0038A8" />
        <rect y="20" width="60" height="20" fill="#CE1126" />
        <polygon points="0,0 28,20 0,40" fill="#FFFFFF" />
        <circle cx="10" cy="20" r="4.5" fill="#FCD116" />
        <circle cx="4" cy="9" r="1.4" fill="#FCD116" />
        <circle cx="4" cy="31" r="1.4" fill="#FCD116" />
        <circle cx="21" cy="20" r="1.4" fill="#FCD116" />
      </svg>
    );
  }

  if (upper === 'SA') {
    return (
      <svg viewBox="0 0 60 40" className={className} aria-hidden="true">
        <rect width="60" height="40" fill="#006C35" />
        <path d="M16 16h28M19 20h22" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M15 27h28l3-2" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" fill="none" />
      </svg>
    );
  }

  if (upper === 'JP') {
    return (
      <svg viewBox="0 0 60 40" className={className} aria-hidden="true">
        <rect width="60" height="40" fill="#FFFFFF" />
        <circle cx="30" cy="20" r="10" fill="#BC002D" />
      </svg>
    );
  }

  if (upper === 'NZ' || upper === 'AU') {
    return (
      <svg viewBox="0 0 60 40" className={className} aria-hidden="true">
        <rect width="60" height="40" fill="#012169" />
        <rect width="28" height="20" fill="#012169" />
        <path d="M0 0L28 20M28 0L0 20" stroke="#FFFFFF" strokeWidth="3.5" />
        <path d="M0 0L28 20M28 0L0 20" stroke="#C8102E" strokeWidth="1.8" />
        <path d="M14 0V20M0 10H28" stroke="#FFFFFF" strokeWidth="5.5" />
        <path d="M14 0V20M0 10H28" stroke="#C8102E" strokeWidth="3.2" />
        <circle cx="45" cy="11" r="2" fill={upper === 'NZ' ? '#C8102E' : '#FFFFFF'} stroke="#FFFFFF" strokeWidth="0.7" />
        <circle cx="52" cy="18" r="1.8" fill={upper === 'NZ' ? '#C8102E' : '#FFFFFF'} stroke="#FFFFFF" strokeWidth="0.7" />
        <circle cx="39" cy="19" r="1.8" fill={upper === 'NZ' ? '#C8102E' : '#FFFFFF'} stroke="#FFFFFF" strokeWidth="0.7" />
        <circle cx="45" cy="30" r="2.2" fill={upper === 'NZ' ? '#C8102E' : '#FFFFFF'} stroke="#FFFFFF" strokeWidth="0.7" />
      </svg>
    );
  }

  if (upper === 'TH') {
    return (
      <svg viewBox="0 0 60 40" className={className} aria-hidden="true">
        <rect width="60" height="40" fill="#A51931" />
        <rect y="6.5" width="60" height="27" fill="#F4F5F8" />
        <rect y="13" width="60" height="14" fill="#2D2A4A" />
      </svg>
    );
  }

  if (upper === 'LA') {
    return (
      <svg viewBox="0 0 60 40" className={className} aria-hidden="true">
        <rect width="60" height="40" fill="#CE1126" />
        <rect y="10" width="60" height="20" fill="#002868" />
        <circle cx="30" cy="20" r="7" fill="#FFFFFF" />
      </svg>
    );
  }

  if (upper === 'KR') {
    return (
      <svg viewBox="0 0 60 40" className={className} aria-hidden="true">
        <rect width="60" height="40" fill="#FFFFFF" />
        <circle cx="30" cy="20" r="8.5" fill="#CD2E3A" />
        <path d="M21.5 20a8.5 8.5 0 0 0 17 0a4.25 4.25 0 0 1-8.5 0a4.25 4.25 0 0 0-8.5 0Z" fill="#0047A0" />
        <g stroke="#111111" strokeWidth="1.6">
          <path d="M12 10l5-4M14 12l5-4M16 14l5-4" />
          <path d="M43 6l5 4M41 8l5 4M39 10l5 4" />
          <path d="M12 30l5 4M14 28l5 4M16 26l5 4" />
          <path d="M43 34l5-4M41 32l5-4M39 30l5-4" />
        </g>
      </svg>
    );
  }

  if (upper === 'KH') {
    return (
      <svg viewBox="0 0 60 40" className={className} aria-hidden="true">
        <rect width="60" height="40" fill="#032EA1" />
        <rect y="10" width="60" height="20" fill="#E00025" />
        <path d="M20 26h20v-4h-3v-5l-3 2-4-6-4 6-3-2v5h-3v4Z" fill="#FFFFFF" />
      </svg>
    );
  }

  if (upper === 'US') {
    return (
      <svg viewBox="0 0 60 40" className={className} aria-hidden="true">
        <rect width="60" height="40" fill="#FFFFFF" />
        <rect y="0" width="60" height="5.7" fill="#B22234" />
        <rect y="11.4" width="60" height="5.7" fill="#B22234" />
        <rect y="22.8" width="60" height="5.7" fill="#B22234" />
        <rect y="34.2" width="60" height="5.8" fill="#B22234" />
        <rect width="26" height="22.8" fill="#3C3B6E" />
        <circle cx="7" cy="6" r="1.3" fill="#FFFFFF" />
        <circle cx="13" cy="6" r="1.3" fill="#FFFFFF" />
        <circle cx="19" cy="6" r="1.3" fill="#FFFFFF" />
        <circle cx="10" cy="11" r="1.3" fill="#FFFFFF" />
        <circle cx="16" cy="11" r="1.3" fill="#FFFFFF" />
        <circle cx="7" cy="16" r="1.3" fill="#FFFFFF" />
        <circle cx="13" cy="16" r="1.3" fill="#FFFFFF" />
        <circle cx="19" cy="16" r="1.3" fill="#FFFFFF" />
      </svg>
    );
  }

  if (upper === 'SG') {
    return (
      <svg viewBox="0 0 60 40" className={className} aria-hidden="true">
        <rect width="60" height="20" fill="#EF3340" />
        <rect y="20" width="60" height="20" fill="#FFFFFF" />
        <circle cx="14" cy="10" r="5.5" fill="#FFFFFF" />
        <circle cx="16.2" cy="10" r="4.8" fill="#EF3340" />
        <circle cx="19.5" cy="7" r="1" fill="#FFFFFF" />
        <circle cx="22" cy="10" r="1" fill="#FFFFFF" />
        <circle cx="19.5" cy="13" r="1" fill="#FFFFFF" />
      </svg>
    );
  }

  if (upper === 'AE') {
    return (
      <svg viewBox="0 0 60 40" className={className} aria-hidden="true">
        <rect x="15" y="0" width="45" height="13.3" fill="#00732F" />
        <rect x="15" y="13.3" width="45" height="13.4" fill="#FFFFFF" />
        <rect x="15" y="26.7" width="45" height="13.3" fill="#000000" />
        <rect width="15" height="40" fill="#FF0000" />
      </svg>
    );
  }

  if (upper === 'MY') {
    return (
      <svg viewBox="0 0 60 40" className={className} aria-hidden="true">
        <rect width="60" height="40" fill="#FFFFFF" />
        <rect y="0" width="60" height="5.7" fill="#CC0001" />
        <rect y="11.4" width="60" height="5.7" fill="#CC0001" />
        <rect y="22.8" width="60" height="5.7" fill="#CC0001" />
        <rect y="34.2" width="60" height="5.8" fill="#CC0001" />
        <rect width="28" height="22.8" fill="#010066" />
        <circle cx="13" cy="11.4" r="6" fill="#FFCC00" />
        <circle cx="15" cy="11.4" r="5" fill="#010066" />
        <circle cx="19" cy="11.4" r="2.2" fill="#FFCC00" />
      </svg>
    );
  }

  if (upper === 'CA') {
    return (
      <svg viewBox="0 0 60 40" className={className} aria-hidden="true">
        <rect width="60" height="40" fill="#FF0000" />
        <rect x="15" width="30" height="40" fill="#FFFFFF" />
        <polygon points="30,10 33,17 39,16 35,21 38,26 31,25 30,31 29,25 22,26 25,21 21,16 27,17" fill="#FF0000" />
      </svg>
    );
  }

  if (upper === 'GB') {
    return (
      <svg viewBox="0 0 60 40" className={className} aria-hidden="true">
        <rect width="60" height="40" fill="#012169" />
        <path d="M0 0L60 40M60 0L0 40" stroke="#FFFFFF" strokeWidth="6" />
        <path d="M0 0L60 40M60 0L0 40" stroke="#C8102E" strokeWidth="3" />
        <path d="M30 0V40M0 20H60" stroke="#FFFFFF" strokeWidth="10" />
        <path d="M30 0V40M0 20H60" stroke="#C8102E" strokeWidth="6" />
      </svg>
    );
  }

  const gradId = `globalFlagGrad-${uid}`;

  return (
    <svg viewBox="0 0 60 40" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="60" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4F46E5" />
          <stop offset="100%" stopColor="#0EA5E9" />
        </linearGradient>
      </defs>
      <rect width="60" height="40" fill={`url(#${gradId})`} />
      <circle cx="30" cy="20" r="11" fill="none" stroke="#FFFFFF" strokeWidth="1.8" />
      <ellipse cx="30" cy="20" rx="5.5" ry="11" fill="none" stroke="#FFFFFF" strokeWidth="1.5" />
      <line x1="19" y1="20" x2="41" y2="20" stroke="#FFFFFF" strokeWidth="1.5" />
    </svg>
  );
});

export function inferCountryCodeForCard(regionId?: string, regionLabel?: string): {
  code: string;
  label: string;
} {
  const raw = `${regionId || ''} ${regionLabel || ''}`.toLowerCase();
  if (raw.includes('japan') || raw.includes('tokyo') || raw.includes('jp')) {
    return { code: 'JP', label: 'Japan' };
  }
  if (raw.includes('korea') || raw.includes('seoul') || raw.includes('kr')) {
    return { code: 'KR', label: 'Korea' };
  }
  if (raw.includes('saudi') || raw.includes('riyadh') || raw.includes('me')) {
    return { code: 'SA', label: 'Saudi Arabia' };
  }
  if (raw.includes('singapore') || raw.includes('sg')) {
    return { code: 'SG', label: 'Singapore' };
  }
  if (raw.includes('usa') || raw.includes('america') || raw.includes('us')) {
    return { code: 'US', label: 'USA' };
  }
  if (raw.includes('thailand') || raw.includes('th')) {
    return { code: 'TH', label: 'Thailand' };
  }
  if (raw.includes('global') || raw.includes('world')) {
    return { code: 'GLOBAL', label: 'Global' };
  }
  return { code: 'PH', label: 'Philippines' };
}
