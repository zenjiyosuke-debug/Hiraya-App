import { memo, useState } from 'react';
import { Crown, Shuffle, Swords, Users, X, Zap } from 'lucide-react';
import type { LiveRoom } from '../../../types/community';

interface LivePkBattleModalProps {
  open: boolean;
  activeRoom: LiveRoom;
  rooms: LiveRoom[];
  pkBusy: boolean;
  onClose: () => void;
  onChallengePk: (targetRoom: LiveRoom) => void;
  onRandomPkMatch?: () => Promise<void> | void;
}

type PkMainTab = 'match' | 'multi_pk';
type PkModeId = 'room_pk' | 'guest_arena' | 'team_pk';
type PkScreenLayout = 'shared' | 'split';

export const LivePkBattleModal = memo(function LivePkBattleModal({
  open,
  activeRoom,
  rooms,
  pkBusy,
  onClose,
  onChallengePk,
  onRandomPkMatch,
}: LivePkBattleModalProps) {
  const [mainTab, setMainTab] = useState<PkMainTab>('match');
  const [pkMode, setPkMode] = useState<PkModeId>('room_pk');
  const [screenLayout, setScreenLayout] = useState<PkScreenLayout>('shared');

  if (!open) return null;

  const challengeableRooms = rooms.filter((r) => r.id !== activeRoom.id);

  const handleRandomPk = () => {
    if (pkBusy) return;
    if (onRandomPkMatch) {
      void onRandomPkMatch();
      return;
    }
    if (challengeableRooms.length === 0) return;
    const randomIdx = Math.floor(Math.random() * challengeableRooms.length);
    const chosen = challengeableRooms[randomIdx] ?? challengeableRooms[0];
    if (chosen) {
      onChallengePk(chosen);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="HIRAYA PK Battle"
      onClick={onClose}
      className="fixed inset-0 z-[72] bg-black/55 flex items-end justify-center p-0 sm:p-3"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[500px] max-h-[78vh] rounded-t-3xl sm:rounded-3xl bg-white text-[#1E103C] border-t sm:border border-[#EDE9FE] shadow-[0_-12px_36px_rgba(30,16,60,0.2)] flex flex-col overflow-hidden"
      >
        {/* Top Tabs Header matching video 02:06–02:32 */}
        <div className="px-4 pt-3 pb-0 border-b border-[#EDE9FE] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setMainTab('match')}
              className={`relative pb-2.5 text-[13px] font-extrabold cursor-pointer transition-colors ${
                mainTab === 'match'
                  ? 'text-[#1E103C]'
                  : 'text-slate-400 hover:text-[#6D28D9]'
              }`}
            >
              Match
              {mainTab === 'match' && (
                <span className="absolute left-1/2 -translate-x-1/2 bottom-0 w-7 h-[3px] rounded-full bg-[#7C3AED]" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setMainTab('multi_pk')}
              className={`relative pb-2.5 text-[13px] font-extrabold cursor-pointer transition-colors ${
                mainTab === 'multi_pk'
                  ? 'text-[#1E103C]'
                  : 'text-slate-400 hover:text-[#6D28D9]'
              }`}
            >
              Multi-live PK
              {mainTab === 'multi_pk' && (
                <span className="absolute left-1/2 -translate-x-1/2 bottom-0 w-7 h-[3px] rounded-full bg-[#7C3AED]" />
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close PK dialog"
            className="w-8 h-8 mb-1.5 rounded-full bg-[#F5F2FA] hover:bg-[#EDE9FE] text-slate-600 flex items-center justify-center cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-3.5 no-scrollbar">
          {/* PK Mode Cards (Room PK · Guest Arena · Team PK) */}
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                {
                  id: 'room_pk',
                  label: 'Room PK',
                  sub: '1v1 Battle',
                  Icon: Swords,
                },
                {
                  id: 'guest_arena',
                  label: 'Guest Arena',
                  sub: 'Top Gifter',
                  Icon: Crown,
                },
                {
                  id: 'team_pk',
                  label: 'Team PK',
                  sub: 'Squad Clash',
                  Icon: Users,
                },
              ] as const
            ).map(({ id, label, sub, Icon }) => {
              const active = pkMode === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPkMode(id)}
                  className={`p-2.5 rounded-2xl border text-left cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#F3EEFF] border-[#7C3AED] shadow-sm'
                      : 'bg-[#FAF8FE] border-[#EDE9FE] hover:border-[#DDD6FE]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className={`w-7 h-7 rounded-full flex items-center justify-center ${
                        active
                          ? 'bg-[#7C3AED] text-white'
                          : 'bg-white border border-[#EDE9FE] text-[#6D28D9]'
                      }`}
                    >
                      <Icon size={13} />
                    </span>
                    {active && (
                      <span className="w-2 h-2 rounded-full bg-[#7C3AED]" />
                    )}
                  </div>
                  <p className="text-[11px] font-extrabold text-[#1E103C] truncate">
                    {label}
                  </p>
                  <p className="text-[9.5px] font-semibold text-slate-500 truncate">
                    {sub}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Screen Layout Toggle + Random PK Bar */}
          <div className="rounded-2xl bg-[#FAF8FE] border border-[#EDE9FE] p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold text-[#1E103C]">
                Battle Layout
              </span>
              <div className="inline-flex items-center p-0.5 rounded-full bg-white border border-[#EDE9FE]">
                <button
                  type="button"
                  onClick={() => setScreenLayout('shared')}
                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer transition-colors ${
                    screenLayout === 'shared'
                      ? 'bg-[#7C3AED] text-white'
                      : 'text-slate-500 hover:text-[#6D28D9]'
                  }`}
                >
                  Shared Screen
                </button>
                <button
                  type="button"
                  onClick={() => setScreenLayout('split')}
                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer transition-colors ${
                    screenLayout === 'split'
                      ? 'bg-[#7C3AED] text-white'
                      : 'text-slate-500 hover:text-[#6D28D9]'
                  }`}
                >
                  Split Screen
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2.5 pt-0.5">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-9 h-9 rounded-full bg-[#EDE9FE] text-[#6D28D9] flex items-center justify-center shrink-0">
                  <Shuffle size={16} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-[#1E103C]">
                    Random PK Match (3 Min)
                  </p>
                  <p className="text-[10px] text-slate-500 truncate">
                    {mainTab === 'multi_pk'
                      ? 'Multi-live stage battle with live rooms'
                      : 'Instant 3-minute diamond showdown'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={pkBusy || (!onRandomPkMatch && challengeableRooms.length === 0)}
                onClick={handleRandomPk}
                className="h-9 px-4 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#9333EA] text-[11px] font-extrabold text-white flex items-center gap-1 cursor-pointer disabled:opacity-45 shrink-0 shadow-[0_6px_14px_rgba(124,58,237,0.28)]"
              >
                <Zap size={12} />
                <span>{pkBusy ? 'Matching...' : 'Start'}</span>
              </button>
            </div>
          </div>

          {/* Friends / Active Live Rooms */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-0.5">
              <p className="text-[11px] font-extrabold text-[#1E103C]">
                Active Live Rooms ({challengeableRooms.length})
              </p>
              <span className="text-[10px] font-semibold text-slate-400">
                Tap Challenge to invite
              </span>
            </div>

            {challengeableRooms.length === 0 ? (
              <div className="rounded-2xl bg-[#FAF8FE] border border-[#EDE9FE] py-7 px-4 text-center space-y-1.5">
                <Swords size={22} className="mx-auto text-[#7C3AED]/60" />
                <p className="text-xs font-bold text-[#1E103C]">
                  No other live rooms active right now
                </p>
                <p className="text-[11px] text-slate-500">
                  When another host goes live, you can challenge them to a 3-minute PK battle here.
                </p>
              </div>
            ) : (
              <div className="space-y-1.5">
                {challengeableRooms.slice(0, 12).map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-2xl bg-white border border-[#EDE9FE] hover:border-[#C084FC] transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={r.hostAvatar || '/hiraya-emblem.svg'}
                        alt={r.hostName}
                        className="w-10 h-10 rounded-full object-cover border border-[#DDD6FE] shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-[#1E103C] truncate">
                          {r.hostName}
                        </p>
                        <p className="text-[10.5px] text-slate-500 truncate">
                          {r.title || 'Live Room'} · {r.category || 'Just Chatting'}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={pkBusy}
                      onClick={() => onChallengePk(r)}
                      className="h-8 px-3.5 rounded-full bg-[#F3EEFF] hover:bg-[#7C3AED] text-[#6D28D9] hover:text-white border border-[#DDD6FE] text-[10.5px] font-extrabold cursor-pointer disabled:opacity-50 transition-colors shrink-0"
                    >
                      Challenge
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});
