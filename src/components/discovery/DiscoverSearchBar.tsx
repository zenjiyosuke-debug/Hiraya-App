import { memo } from 'react';
import { Search, X } from 'lucide-react';
import { NO_AUTOFILL_INPUT_PROPS } from '../../utils/noAutofillInputProps';

interface DiscoverSearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onOpenGlobalSearch: () => void;
}

export const DiscoverSearchBar = memo(function DiscoverSearchBar({
  value,
  onChange,
  onOpenGlobalSearch,
}: DiscoverSearchBarProps) {
  return (
    <div className="relative">
      <Search
        size={15}
        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#E9D5FF] pointer-events-none"
        aria-hidden="true"
      />
      <input
        type="search"
        inputMode="text"
        enterKeyHint="search"
        name="hiraya_discover_search"
        {...NO_AUTOFILL_INPUT_PROPS}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !value.trim()) {
            onOpenGlobalSearch();
          }
        }}
        placeholder="Search users, rooms, or content..."
        aria-label="Search users, rooms, or content"
        className="w-full pl-9 pr-9 py-1.5 min-h-[34px] sm:min-h-[40px] rounded-full bg-[#12052B]/84 border border-[#9333EA]/65 text-xs sm:text-sm text-[#F8F5FF] placeholder-[#DDD4F0]/90 shadow-[0_4px_16px_rgba(9,2,24,0.45),inset_0_1px_0_rgba(255,255,255,0.12)] focus:outline-none focus:border-[#F4D06F]"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search filter"
          className="absolute right-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full flex items-center justify-center text-[#C4B5FD] hover:text-[#F4D06F] cursor-pointer"
        >
          <X size={14} aria-hidden="true" />
        </button>
      )}
    </div>
  );
});
