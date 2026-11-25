import { memo, useMemo } from 'react';
import { MessagesSquare, Send, Users } from 'lucide-react';
import type {
  Conversation,
  GroupMessage,
  MemberDirectoryProfile,
  UserAccount,
} from '../types/community';
import type { LightboxImage } from '../utils/lightbox';
import { GroupChatSection } from './GroupChatSection';
import { DirectMessagesSection } from './DirectMessagesSection';

interface UnifiedChatsSectionProps {
  activeTab: 'chat' | 'messages';
  onChangeTab: (tab: 'chat' | 'messages') => void;
  myAccount: UserAccount | null;
  isAdmin: boolean;
  groupMessages: GroupMessage[];
  members: MemberDirectoryProfile[];
  groupChatLimit: number;
  onLoadOlderGroup: () => void;
  conversations: Conversation[];
  activeConversationId: string | null;
  onSelectConversation: (conversationId: string | null) => void;
  onStartChatWithMember: (member: MemberDirectoryProfile) => Promise<void>;
  onOpenAuth: () => void;
  onEnlargeImage: (img: LightboxImage) => void;
  onSelectMemberByUid: (uid: string) => void;
}

export const UnifiedChatsSection = memo(function UnifiedChatsSection({
  activeTab,
  onChangeTab,
  myAccount,
  isAdmin,
  groupMessages,
  members,
  groupChatLimit,
  onLoadOlderGroup,
  conversations,
  activeConversationId,
  onSelectConversation,
  onStartChatWithMember,
  onOpenAuth,
  onEnlargeImage,
  onSelectMemberByUid,
}: UnifiedChatsSectionProps) {
  const unreadDmCount = useMemo(() => {
    if (!myAccount) return 0;
    return conversations.reduce(
      (sum, c) => sum + (c.unreadCounts?.[myAccount.uid] ?? 0),
      0
    );
  }, [conversations, myAccount]);

  const onlineCount = useMemo(
    () => members.filter((m) => m.isOnline).length,
    [members]
  );

  return (
    <div id="tno-messenger" className="py-2.5 sm:py-4 space-y-2.5">
      {/* Unified Messenger Top Bar: Group Chat + Direct Messages inside ONE Messages hub */}
      <div className="max-w-[1000px] mx-auto px-2 sm:px-4">
        <div className="rounded-2xl bg-[#100626] border border-[#3B1768] px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-[0_8px_24px_rgba(7,3,18,0.65)]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-full bg-gradient-to-b from-[#7C3AED] to-[#4C1D95] border border-[#F4D06F]/60 text-[#FFF7D6] flex items-center justify-center shrink-0">
              <MessagesSquare size={15} />
            </span>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-extrabold tno-gold-shimmer leading-tight truncate">
                HIRAYA Messages
              </p>
              <p className="text-[10px] text-[#34D399] font-medium flex items-center gap-1">
                <Users size={10} />
                <span>{onlineCount} online now</span>
              </p>
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Messenger Views"
            className="inline-flex items-center p-1 rounded-full bg-[#090318] border border-[#3B1768] gap-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'chat'}
              onClick={() => onChangeTab('chat')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold active:scale-95 transition-transform duration-75 cursor-pointer ${
                activeTab === 'chat'
                  ? 'tno-nav-active text-white shadow-[0_0_10px_rgba(124,58,237,0.45)]'
                  : 'text-[#DDD4F0] hover:text-[#F4D06F]'
              }`}
            >
              <MessagesSquare size={12} />
              <span>Group Chat</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'messages'}
              onClick={() => onChangeTab('messages')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold active:scale-95 transition-transform duration-75 cursor-pointer ${
                activeTab === 'messages'
                  ? 'tno-nav-active text-white shadow-[0_0_10px_rgba(124,58,237,0.45)]'
                  : 'text-[#DDD4F0] hover:text-[#F4D06F]'
              }`}
            >
              <Send size={12} />
              <span>Direct Messages</span>
              {unreadDmCount > 0 && (
                <span className="min-w-[16px] h-[16px] px-1 rounded-full bg-[#EF4444] text-[9px] font-extrabold text-white flex items-center justify-center tabular-nums">
                  {unreadDmCount > 99 ? '99+' : unreadDmCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {activeTab === 'chat' ? (
        <GroupChatSection
          embedded
          myAccount={myAccount}
          isAdmin={isAdmin}
          messages={groupMessages}
          members={members}
          currentLimit={groupChatLimit}
          onLoadOlder={onLoadOlderGroup}
          onOpenAuth={onOpenAuth}
          onEnlargeImage={onEnlargeImage}
          onSelectMemberByUid={onSelectMemberByUid}
        />
      ) : (
        <DirectMessagesSection
          embedded
          myAccount={myAccount}
          isAdmin={isAdmin}
          members={members}
          conversations={conversations}
          activeConversationId={activeConversationId}
          onSelectConversation={onSelectConversation}
          onStartChatWithMember={onStartChatWithMember}
          onOpenAuth={onOpenAuth}
          onEnlargeImage={onEnlargeImage}
          onSwitchToGroupChat={() => onChangeTab('chat')}
          groupOnlineCount={onlineCount}
        />
      )}
    </div>
  );
});
