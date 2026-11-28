import { memo, useCallback, useMemo, useState } from 'react';
import {
  ChevronRight,
  Flame,
  Mic,
  Star,
  Video,
} from 'lucide-react';
import type {
  FollowRelation,
  LiveRoom,
  MemberDirectoryProfile,
  UserAccount,
} from '../types/community';
import { toggleFollowUser } from '../services/communityService';
import { DiscoverSearchBar } from './discovery/DiscoverSearchBar';
import {
  DiscoverHeroBanner,
  type HeroSlideItem,
} from './discovery/DiscoverHeroBanner';
import { LiveStreamCard } from './discovery/LiveStreamCard';
import { VoiceRoomCard } from './discovery/VoiceRoomCard';
import { VideoRoomCard } from './discovery/VideoRoomCard';
import { CreatorAvatarItem } from './discovery/CreatorAvatarItem';

export type DiscoveryTargetRoute =
  | 'home'
  | 'live'
  | 'voice'
  | 'video'
  | 'messages'
  | 'community'
  | 'wallet'
  | 'events'
  | 'profile'
  | 'settings';

interface DiscoveryHomeSectionProps {
  myAccount: UserAccount | null;
  liveRooms: LiveRoom[];
  members: MemberDirectoryProfile[];
  follows: FollowRelation[];
  onNavigate: (target: DiscoveryTargetRoute) => void;
  onOpenSearch: () => void;
  onOpenRoom: (roomId: string, preferredMode?: 'live' | 'voice' | 'video') => void;
  onOpenGoLive: (preferredMode?: 'standard_live' | 'voice' | 'video') => void;
  onOpenMemberProfile: (member: MemberDirectoryProfile) => void;
}

function formatCompactCount(num: number): string {
  if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
  if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
  return String(num);
}

export const DiscoveryHomeSection = memo(function DiscoveryHomeSection({
  myAccount,
  liveRooms,
  members,
  follows,
  onNavigate,
  onOpenSearch,
  onOpenRoom,
  onOpenGoLive,
  onOpenMemberProfile,
}: DiscoveryHomeSectionProps) {
  const [filterQuery, setFilterQuery] = useState('');
  const [followBusyUid, setFollowBusyUid] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  const followingSet = useMemo(() => {
    const set = new Set<string>();
    if (!myAccount) return set;
    for (const f of follows) {
      if (f.followerUid === myAccount.uid) {
        set.add(f.targetUid);
      }
    }
    return set;
  }, [follows, myAccount]);

  const followerCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const f of follows) {
      counts[f.targetUid] = (counts[f.targetUid] ?? 0) + 1;
    }
    return counts;
  }, [follows]);

  const activeHostUids = useMemo(() => {
    const set = new Set<string>();
    for (const r of liveRooms) {
      if (r.isActive) set.add(r.hostUid);
    }
    return set;
  }, [liveRooms]);

  const normalizedQuery = filterQuery.trim().toLowerCase();

  const trendingLiveStreams = useMemo(() => {
    return liveRooms
      .filter(
        (r) =>
          r.isActive &&
          r.roomType !== 'voice' &&
          r.roomType !== 'video' &&
          (!normalizedQuery ||
            r.title.toLowerCase().includes(normalizedQuery) ||
            r.hostName.toLowerCase().includes(normalizedQuery) ||
            (r.category ?? '').toLowerCase().includes(normalizedQuery))
      )
      .sort((a, b) => {
        const heatDiff = (b.heatScore ?? 0) - (a.heatScore ?? 0);
        if (heatDiff !== 0) return heatDiff;
        return (b.diamondScore ?? 0) - (a.diamondScore ?? 0);
      });
  }, [liveRooms, normalizedQuery]);

  const activeVoiceRooms = useMemo(() => {
    return liveRooms.filter(
      (r) =>
        r.isActive &&
        r.roomType === 'voice' &&
        (!normalizedQuery ||
          r.title.toLowerCase().includes(normalizedQuery) ||
          r.hostName.toLowerCase().includes(normalizedQuery))
    );
  }, [liveRooms, normalizedQuery]);

  const activeVideoRooms = useMemo(() => {
    return liveRooms.filter(
      (r) =>
        r.isActive &&
        r.roomType === 'video' &&
        (!normalizedQuery ||
          r.title.toLowerCase().includes(normalizedQuery) ||
          r.hostName.toLowerCase().includes(normalizedQuery))
    );
  }, [liveRooms, normalizedQuery]);

  const recommendedCreators = useMemo(() => {
    return members
      .filter((m) => m.accountStatus === 'approved' && m.uid !== myAccount?.uid)
      .filter(
        (m) =>
          !normalizedQuery ||
          m.displayName.toLowerCase().includes(normalizedQuery) ||
          m.username.toLowerCase().includes(normalizedQuery) ||
          m.bigoId.toLowerCase().includes(normalizedQuery)
      )
      .sort((a, b) => {
        const scoreA =
          (activeHostUids.has(a.uid) ? 10 : 0) +
          (a.isOnline ? 4 : 0) +
          (a.isVerifiedBadge ? 3 : 0) +
          (a.isCreatorBadge ? 2 : 0) +
          (a.vipLevel ?? 0) * 0.2 +
          (followerCounts[a.uid] ?? 0) * 0.1;
        const scoreB =
          (activeHostUids.has(b.uid) ? 10 : 0) +
          (b.isOnline ? 4 : 0) +
          (b.isVerifiedBadge ? 3 : 0) +
          (b.isCreatorBadge ? 2 : 0) +
          (b.vipLevel ?? 0) * 0.2 +
          (followerCounts[b.uid] ?? 0) * 0.1;
        return scoreB - scoreA;
      })
      .slice(0, 10);
  }, [members, myAccount?.uid, normalizedQuery, activeHostUids, followerCounts]);

  const heroSlides = useMemo<HeroSlideItem[]>(
    () => [
      {
        id: 'hiraya-party',
        eyebrow: 'HIRAYA',
        headlinePrimary: 'Dream Big',
        headlineSecondary: 'Shine Brighter',
        cta: 'Join the Live Party',
        isPrimaryArtwork: true,
        artworkWebp: '/assets/optimized/hiraya-hero-banner-v2.webp',
        artworkFallback:
          '/assets/aistudio/file_0000000050648211bf3b861936179759_db05eb74.png',
        artworkAlt: 'HIRAYA — Live · Connect · Shine — Join the Live Party',
        artworkObjPosClass: 'object-[50%_10%]',
        artworkMaxWidthClass: 'sm:max-w-[780px] lg:max-w-[880px]',
        action: () => {
          const topRoom = trendingLiveStreams[0];
          if (topRoom) onOpenRoom(topRoom.id, 'live');
          else onOpenGoLive('standard_live');
        },
      },
      {
        id: 'hiraya-find-room',
        eyebrow: 'HIRAYA',
        headlinePrimary: 'Find Room & Make Friends',
        headlineSecondary: 'Discover · Join · Connect',
        cta: 'Discover Rooms',
        artworkWebp: '/assets/optimized/hiraya-hero-banner-slide2.webp',
        artworkFallback:
          '/assets/aistudio/file_00000000ce1882118be287d03a5918c4_aadda02a.png',
        artworkAlt: 'HIRAYA — Find Room & Make Friends · Discover Join Connect',
        artworkObjPosClass: 'object-[50%_20%]',
        artworkMaxWidthClass: 'sm:max-w-[460px] lg:max-w-[520px]',
        action: () => onNavigate('live'),
      },
      {
        id: 'hiraya-gifts',
        eyebrow: 'GIFTS',
        headlinePrimary: 'Show Your Love & Support',
        headlineSecondary: 'Crown · Love Heart · Bunny · Dream Castle',
        cta: 'Explore Gifts',
        artworkWebp: '/assets/optimized/hiraya-hero-banner-slide3.webp',
        artworkFallback:
          '/assets/aistudio/file_00000000826882118197566cea90a0fe_2152bb33.png',
        artworkAlt: 'HIRAYA Gifts — Show Your Love & Support',
        artworkObjPosClass: 'object-[50%_22%]',
        artworkMaxWidthClass: 'sm:max-w-[460px] lg:max-w-[520px]',
        action: () => onNavigate('events'),
      },
      {
        id: 'hiraya-recharge',
        eyebrow: 'HIRAYA DIAMOND RECHARGE',
        headlinePrimary: 'Top Up Your Diamonds and Enjoy More!',
        headlineSecondary: 'Fast & Secure · Easy Process',
        cta: 'Recharge Now',
        artworkWebp: '/assets/optimized/hiraya-hero-banner-slide4.webp',
        artworkFallback:
          '/assets/aistudio/file_0000000046c882118d0beb8224b91d8f_c0c2a2cb.png',
        artworkAlt: 'HIRAYA Diamond Recharge — Top Up Your Diamonds and Enjoy More!',
        artworkObjPosClass: 'object-[50%_24%]',
        artworkMaxWidthClass: 'sm:max-w-[460px] lg:max-w-[520px]',
        action: () => onNavigate('wallet'),
      },
    ],
    [trendingLiveStreams, onOpenRoom, onOpenGoLive, onNavigate]
  );

  const spotlightImageUrl =
    trendingLiveStreams[0]?.hostAvatar ||
    recommendedCreators[0]?.profilePicture ||
    myAccount?.profilePicture ||
    '/hiraya-emblem.svg';

  const handleOpenLiveRoom = useCallback(
    (roomId: string) => onOpenRoom(roomId, 'live'),
    [onOpenRoom]
  );
  const handleOpenVoiceRoom = useCallback(
    (roomId: string) => onOpenRoom(roomId, 'voice'),
    [onOpenRoom]
  );
  const handleOpenVideoRoom = useCallback(
    (roomId: string) => onOpenRoom(roomId, 'video'),
    [onOpenRoom]
  );
  const handleBannerGoLive = useCallback(
    () => onOpenGoLive('standard_live'),
    [onOpenGoLive]
  );

  const handleToggleFollow = useCallback(
    async (targetUid: string) => {
      if (!myAccount) {
        setStatusError('Sign in to follow HIRAYA creators.');
        return;
      }
      if (targetUid === myAccount.uid) return;
      setStatusError(null);
      setFollowBusyUid(targetUid);
      try {
        await toggleFollowUser(
          myAccount,
          targetUid,
          followingSet.has(targetUid)
        );
      } catch (err) {
        setStatusError(
          err instanceof Error ? err.message : 'Unable to update follow status.'
        );
      } finally {
        setFollowBusyUid(null);
      }
    },
    [myAccount, followingSet]
  );

  return (
    <section id="discovery-home" className="pb-3 overflow-x-clip">
      {/* 1 & 2. Full-Width Sliding Hero Banner Extended Flush to Top with Search Bar Overlay */}
      <DiscoverHeroBanner
        slides={heroSlides}
        spotlightImageUrl={spotlightImageUrl}
        hasLiveStream={trendingLiveStreams.length > 0}
        onOpenGoLive={handleBannerGoLive}
        searchOverlay={
          <DiscoverSearchBar
            value={filterQuery}
            onChange={setFilterQuery}
            onOpenGlobalSearch={onOpenSearch}
          />
        }
      />

      <div className="max-w-[1140px] mx-auto px-2.5 sm:px-5 pt-2 sm:pt-3.5 space-y-2 sm:space-y-3.5">
        {statusError && (
          <div className="rounded-xl bg-[#2A0A1E] border border-[#EF4444]/60 px-3 py-1.5 text-[11px] text-[#FECACA]">
            {statusError}
          </div>
        )}

        {/* 3. Trending Live Streams */}
        <div className="space-y-1.5 font-sans">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Flame size={16} className="text-[#FB923C]" aria-hidden="true" />
              <h2 className="font-sans text-[13.5px] sm:text-base font-bold text-white tracking-tight">
                Trending Live Streams
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('live')}
              className="inline-flex items-center gap-0.5 text-[11px] sm:text-xs font-medium text-[#E9D5FF] hover:text-[#F4D06F] min-h-[26px] cursor-pointer"
            >
              <span>See All</span>
              <ChevronRight size={13} aria-hidden="true" />
            </button>
          </div>

          {trendingLiveStreams.length > 0 ? (
            <div className="flex gap-2 overflow-x-auto no-scrollbar snap-x pb-0.5 md:grid md:grid-cols-4 lg:grid-cols-5 md:overflow-visible">
              {trendingLiveStreams.slice(0, 10).map((room) => (
                <LiveStreamCard
                  key={room.id}
                  room={room}
                  isMe={myAccount?.uid === room.hostUid}
                  isFollowing={followingSet.has(room.hostUid)}
                  isBusy={followBusyUid === room.hostUid}
                  compactCountText={formatCompactCount(room.diamondScore ?? 0)}
                  onOpenRoom={handleOpenLiveRoom}
                  onToggleFollow={handleToggleFollow}
                />
              ))}
            </div>
          ) : (
            <p className="py-1 text-center text-[11px] sm:text-xs font-medium text-[#D8B4FE]/90">
              Walang available na naka-live sa ngayon.
            </p>
          )}
        </div>

        {/* 4. Active Voice Rooms */}
        <div className="space-y-1.5 font-sans">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Mic size={16} className="text-[#E879F9]" aria-hidden="true" />
              <h2 className="font-sans text-[13.5px] sm:text-base font-bold text-white tracking-tight">
                Active Voice Rooms
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('voice')}
              className="inline-flex items-center gap-0.5 text-[11px] sm:text-xs font-medium text-[#E9D5FF] hover:text-[#F4D06F] min-h-[26px] cursor-pointer"
            >
              <span>See All</span>
              <ChevronRight size={13} aria-hidden="true" />
            </button>
          </div>

          {activeVoiceRooms.length > 0 ? (
            <div className="flex gap-2 overflow-x-auto no-scrollbar snap-x pb-0.5 md:grid md:grid-cols-2 md:overflow-visible">
              {activeVoiceRooms.slice(0, 6).map((room, idx) => (
                <VoiceRoomCard
                  key={room.id}
                  room={room}
                  accentIndex={idx}
                  onOpenRoom={handleOpenVoiceRoom}
                />
              ))}
            </div>
          ) : (
            <p className="py-1 text-center text-[11px] sm:text-xs font-medium text-[#D8B4FE]/90">
              Walang available na Voice Room sa ngayon.
            </p>
          )}
        </div>

        {/* 5. Active Video Rooms */}
        <div className="hiraya-perf-section space-y-1.5 font-sans">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Video
                size={16}
                className="text-[#F472B6] fill-[#F472B6]/40"
                aria-hidden="true"
              />
              <h2 className="font-sans text-[13.5px] sm:text-base font-bold text-white tracking-tight">
                Active Video Rooms
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('video')}
              className="inline-flex items-center gap-0.5 text-[11px] sm:text-xs font-medium text-[#E9D5FF] hover:text-[#F4D06F] min-h-[26px] cursor-pointer"
            >
              <span>See All</span>
              <ChevronRight size={13} aria-hidden="true" />
            </button>
          </div>

          {activeVideoRooms.length > 0 ? (
            <div className="flex gap-2 overflow-x-auto no-scrollbar snap-x pb-0.5 md:grid md:grid-cols-3 md:overflow-visible">
              {activeVideoRooms.slice(0, 6).map((room) => (
                <VideoRoomCard
                  key={room.id}
                  room={room}
                  onOpenRoom={handleOpenVideoRoom}
                />
              ))}
            </div>
          ) : (
            <p className="py-1 text-center text-[11px] sm:text-xs font-medium text-[#D8B4FE]/90">
              Walang available na Video Room sa ngayon.
            </p>
          )}
        </div>

        {/* 6. Recommended Creators */}
        <div className="hiraya-perf-section space-y-1.5 font-sans">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Star
                size={16}
                className="text-[#FACC15] fill-[#FACC15]"
                aria-hidden="true"
              />
              <h2 className="font-sans text-[13.5px] sm:text-base font-bold text-white tracking-tight">
                Recommended Creators
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('events')}
              className="inline-flex items-center gap-0.5 text-[11px] sm:text-xs font-medium text-[#E9D5FF] hover:text-[#F4D06F] min-h-[26px] cursor-pointer"
            >
              <span>See All</span>
              <ChevronRight size={13} aria-hidden="true" />
            </button>
          </div>

          {recommendedCreators.length > 0 ? (
            <div className="flex gap-2 sm:gap-3 overflow-x-auto no-scrollbar pb-1">
              {recommendedCreators.map((member, idx) => (
                <CreatorAvatarItem
                  key={member.uid}
                  member={member}
                  isLive={activeHostUids.has(member.uid)}
                  showCrown={
                    idx < 3 ||
                    Boolean(member.isCreatorBadge) ||
                    (member.vipLevel ?? 0) >= 3
                  }
                  onSelect={onOpenMemberProfile}
                />
              ))}
            </div>
          ) : (
            <p className="py-1 text-center text-[11px] sm:text-xs font-medium text-[#D8B4FE]/90">
              Walang available na creator sa ngayon.
            </p>
          )}
        </div>
      </div>
    </section>
  );
});
