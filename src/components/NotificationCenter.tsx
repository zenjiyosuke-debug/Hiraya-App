import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Megaphone,
  MessageCircle,
  MessageSquare,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type {
  MemberDirectoryProfile,
  NotificationItem,
} from '../types/community';
import {
  deleteAllNotifications,
  markAllNotificationsRead,
  markNotificationIdsRead,
} from '../services/communityService';

interface NotificationCenterProps {
  notifications: NotificationItem[];
  members?: MemberDirectoryProfile[];
  onNavigate: (section: string, targetId?: string) => void;
  variant?: 'light' | 'glass';
}

interface GroupedNotification {
  groupKey: string;
  senderUid: string;
  type: NotificationItem['type'];
  title: string;
  latestBody: string;
  count: number;
  unreadCount: number;
  linkSection: string;
  linkTargetId: string;
  latestCreatedAt: NotificationItem['createdAt'];
  ids: string[];
  unreadIds: string[];
  senderProfile?: MemberDirectoryProfile;
}

export const NotificationCenter = memo(function NotificationCenter({
  notifications,
  members = [],
  onNavigate,
  variant = 'light',
}: NotificationCenterProps) {
  const [open, setOpen] = useState(false);
  const [optimisticSeenIds, setOptimisticSeenIds] = useState<Set<string>>(
    () => new Set()
  );
  const containerRef = useRef<HTMLDivElement>(null);

  const memberMap = useMemo(() => {
    const map = new Map<string, MemberDirectoryProfile>();
    for (const m of members) {
      map.set(m.uid, m);
    }
    return map;
  }, [members]);

  // Any notification whose read === false and not yet marked seen locally contributes to icon badge
  const unreadNotifications = useMemo(
    () => notifications.filter((n) => !n.read && !optimisticSeenIds.has(n.id)),
    [notifications, optimisticSeenIds]
  );

  // Group notifications from the same person + category together into clean cards
  const groupedNotifications = useMemo<GroupedNotification[]>(() => {
    const groups = new Map<string, GroupedNotification>();

    for (const item of notifications) {
      const isLocallySeen = item.read || optimisticSeenIds.has(item.id);
      const groupKey = item.senderUid
        ? `${item.senderUid}::${item.type}`
        : item.id;

      const existing = groups.get(groupKey);
      if (!existing) {
        groups.set(groupKey, {
          groupKey,
          senderUid: item.senderUid,
          type: item.type,
          title: item.title,
          latestBody: item.body,
          count: 1,
          unreadCount: isLocallySeen ? 0 : 1,
          linkSection: item.linkSection || 'hub',
          linkTargetId: item.linkTargetId || '',
          latestCreatedAt: item.createdAt,
          ids: [item.id],
          unreadIds: isLocallySeen ? [] : [item.id],
          senderProfile: item.senderUid
            ? memberMap.get(item.senderUid)
            : undefined,
        });
      } else {
        existing.count += 1;
        if (!isLocallySeen) {
          existing.unreadCount += 1;
          existing.unreadIds.push(item.id);
        }
        existing.ids.push(item.id);
      }
    }

    return Array.from(groups.values());
  }, [notifications, optimisticSeenIds, memberMap]);

  const unreadCount = unreadNotifications.length;

  const markVisibleUnreadAsSeen = () => {
    const unread = notifications.filter((n) => !n.read);
    if (unread.length === 0) return;

    setOptimisticSeenIds((prev) => {
      const next = new Set(prev);
      for (const n of unread) {
        next.add(n.id);
      }
      return next;
    });
    markAllNotificationsRead(unread).catch(() => {});
  };

  const handleToggleOpen = () => {
    setOpen((prev) => {
      const nextOpen = !prev;
      if (nextOpen) {
        // As soon as user opens notifications, clear the badge on the notification icon
        markVisibleUnreadAsSeen();
      }
      return nextOpen;
    });
  };

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [open]);

  const handleGroupClick = (group: GroupedNotification) => {
    if (group.unreadIds.length > 0) {
      setOptimisticSeenIds((prev) => {
        const next = new Set(prev);
        for (const id of group.unreadIds) next.add(id);
        return next;
      });
      markNotificationIdsRead(group.unreadIds).catch(() => {});
    }
    setOpen(false);
    onNavigate(group.linkSection || 'hub', group.linkTargetId);
  };

  const renderIcon = (type: NotificationItem['type']) => {
    switch (type) {
      case 'approval':
        return <ShieldCheck size={14} className="text-[#059669]" />;
      case 'rejection':
        return <ShieldAlert size={14} className="text-[#DC2626]" />;
      case 'announcement':
        return <Megaphone size={14} className="text-[#D97706]" />;
      case 'direct_message':
        return <MessageSquare size={14} className="text-[#7C3AED]" />;
      case 'group_chat':
        return <MessageCircle size={14} className="text-[#DB2777]" />;
      default:
        return <Bell size={14} className="text-[#7C3AED]" />;
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggleOpen}
        aria-label="Notifications"
        aria-expanded={open}
        className={`relative inline-flex items-center justify-center w-8 h-8 transition-opacity active:scale-95 cursor-pointer shrink-0 ${
          variant === 'glass'
            ? open
              ? 'text-[#EC4899]'
              : 'text-white hover:opacity-80'
            : open
              ? 'text-[#7C3AED]'
              : 'text-[#4C1D95] hover:opacity-75'
        }`}
      >
        <Bell size={20} strokeWidth={2} aria-hidden="true" />
        {unreadCount > 0 && (
          variant === 'glass' ? (
            <span
              aria-label={`${unreadCount} unread notifications`}
              className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-[#EC4899] ring-[1.5px] ring-[#2B2440]"
            />
          ) : (
            <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-gradient-to-r from-[#EC4899] to-[#EF4444] border-2 border-white text-[9px] font-extrabold text-white flex items-center justify-center tabular-nums shadow">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )
        )}
      </button>

      {open && (
        <div className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-14 sm:top-auto sm:mt-2 sm:w-88 bg-white border border-[#E9D5FF] rounded-2xl shadow-[0_18px_42px_rgba(30,16,60,0.16)] z-50 overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[#F3EEFF] bg-[#FAF8FF] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bell size={14} className="text-[#7C3AED]" />
              <span className="text-xs font-bold uppercase tracking-wider text-[#4C1D95]">
                Notifications
              </span>
            </div>
            {notifications.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  deleteAllNotifications(notifications).catch(() => {});
                  setOpen(false);
                }}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6D28D9] hover:text-[#DB2777] cursor-pointer"
              >
                <Trash2 size={11} />
                <span>Clear all</span>
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-[#F3EEFF]">
            {groupedNotifications.length > 0 ? (
              groupedNotifications.map((group) => (
                <button
                  key={group.groupKey}
                  type="button"
                  onClick={() => handleGroupClick(group)}
                  className="w-full px-4 py-3 text-left flex items-start gap-2.5 hover:bg-[#FAF8FF] transition-colors cursor-pointer"
                >
                  {group.senderProfile?.profilePicture ? (
                    <img
                      src={group.senderProfile.profilePicture}
                      alt={group.senderProfile.displayName}
                      className="w-8 h-8 rounded-full object-cover border border-[#DDD6FE] shrink-0 mt-0.5"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-[#F5F3FF] border border-[#DDD6FE] flex items-center justify-center shrink-0 mt-0.5">
                      {renderIcon(group.type)}
                    </div>
                  )}

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-[#1E1038] truncate">
                        {group.senderProfile
                          ? `${group.senderProfile.displayName}`
                          : group.title}
                      </p>
                      {group.count > 1 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-[#F5F3FF] border border-[#DDD6FE] text-[10px] font-bold text-[#6D28D9] shrink-0 tabular-nums">
                          {group.count}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#5B4B7A] line-clamp-2">
                      {group.count > 1
                        ? `Latest: ${group.latestBody}`
                        : group.latestBody}
                    </p>
                    {group.latestCreatedAt && (
                      <p className="text-[10px] text-[#7E6FA0]">
                        {group.latestCreatedAt.toDate().toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    )}
                  </div>
                </button>
              ))
            ) : (
              <div className="px-4 py-8 text-center text-xs text-[#6B5B8E]">
                No notifications yet.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
});
