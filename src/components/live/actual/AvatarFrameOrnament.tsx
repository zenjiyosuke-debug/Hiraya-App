import { memo, type ReactNode } from 'react';

interface AvatarFrameOrnamentProps {
  frameId?: string | null;
  compact?: boolean;
  children: ReactNode;
}

/**
 * Plain circular avatar wrapper — keeps stage avatars clean without ornate wings, crowns, or heavy rings.
 */
export const AvatarFrameOrnament = memo(function AvatarFrameOrnament({
  children,
}: AvatarFrameOrnamentProps) {
  return <div className="relative inline-flex items-center justify-center shrink-0 rounded-full">{children}</div>;
});

/**
 * Plain seat box wrapper — returns null so all stage seat boxes remain clean and border-plain.
 */
export const SeatBoxFrameCorners = memo(function SeatBoxFrameCorners(_props: {
  frameId?: string | null;
  compact?: boolean;
}) {
  return null;
});
