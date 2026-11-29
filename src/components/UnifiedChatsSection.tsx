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
    <div id="tno-messenger" className="bg-[#161423] text-white py-2.5 sm:py-4 space-y-2.5">
      {/* Unified Messenger Top Bar: Group Chat + Direct Messages inside ONE Messages hub */}
      <div className="max-w-[1000px] mx-auto px-2 sm:px-4">
        <div className="rounded-2xl bg-[#221E32] border border-white/10 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-[0_8px_24px_rgba(0,0,0,0.35)]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-full bg-gradient-to-br from-[#7C3AED] via-[#DB2777] to-[#F59E0B] text-white flex items-center justify-center shrink-0 shadow-sm">
              <MessagesSquare size={15} />
            </span>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-extrabold bg-gradient-to-r from-[#FFF7D6] via-[#FDE047] to-[#EC4899] bg-clip-text text-transparent leading-tight truncate">
                HIRAYA Messages
              </p>
              <p className="text-[10px] text-[#34D399] font-semibold flex items-center gap-1">
                <Users size={10} />
                <span>{onlineCount} online now</span>
              </p>
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Messenger Views"
            className="inline-flex items-center p-1 rounded-full bg-[#161423] border border-white/10 gap-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'chat'}
              onClick={() => onChangeTab('chat')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold active:scale-95 transition-transform duration-75 cursor-pointer ${
                activeTab === 'chat'
                  ? 'bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white shadow-sm'
                  : 'text-[#B8B2CC] hover:text-white'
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
                  ? 'bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white shadow-sm'
                  : 'text-[#B8B2CC] hover:text-white'
              }`}
            >
              <Send size={12} />
              <span>Direct Messages</span>
              {unreadDmCount > 0 && (
                <span className="min-w-[16px] h-[16px] px-1 rounded-full bg-[#EC4899] text-[9px] font-extrabold text-white flex items-center justify-center tabular-nums">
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
