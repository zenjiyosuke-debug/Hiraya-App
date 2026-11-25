import { memo } from 'react';
import { Crown } from 'lucide-react';
import type { MemberDirectoryProfile } from '../../types/community';

interface CreatorAvatarItemProps {
  member: MemberDirectoryProfile;
  isLive: boolean;
  showCrown: boolean;
  onSelect: (member: MemberDirectoryProfile) => void;
}

export const CreatorAvatarItem = memo(function CreatorAvatarItem({
  member,
  isLive,
  showCrown,
  onSelect,
}: CreatorAvatarItemProps) {
  return (
    <button
      type="button"
      onClick={() => onSelect(member)}
      className="flex flex-col items-center gap-1 shrink-0 w-[62px] sm:w-[76px] group active:scale-95 transition-transform duration-75 cursor-pointer font-sans"
    >
      <div className="relative pt-1.5">
        {showCrown && (
          <span className="absolute -top-0.5 left-1/2 -translate-x-1/2 z-20 -rotate-12 text-[#FACC15] drop-shadow">
            <Crown size={14} className="fill-[#FACC15]" aria-hidden="true" />
          </span>
        )}
        <div className="p-[2px] rounded-full bg-gradient-to-tr from-[#F472B6] via-[#FACC15] to-[#A855F7] shadow-[0_0_12px_rgba(168,85,247,0.4)]">
          <img
            src={member.profilePicture || '/hiraya-emblem.svg'}
            alt={member.displayName}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="w-[52px] h-[52px] sm:w-15 sm:h-15 rounded-full object-cover border-2 border-[#070312] group-hover:scale-105 transition-transform"
          />
        </div>
        {isLive ? (
          <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-2 py-[1px] rounded-full bg-gradient-to-r from-[#FF2E63] to-[#EF4444] border border-[#070312] text-[7.5px] font-black text-white uppercase tracking-wider shadow">
            LIVE
          </span>
        ) : member.isOnline ? (
          <span
            title="Online"
            className="absolute bottom-0.5 right-0.5 w-2.5 h-2.5 rounded-full bg-[#34D399] border-2 border-[#070312]"
          />
        ) : null}
      </div>
      <span className="text-[9.5px] font-semibold text-[#F8F5FF] group-hover:text-[#F4D06F] truncate w-full text-center">
        {member.displayName}
      </span>
    </button>
  );
});
