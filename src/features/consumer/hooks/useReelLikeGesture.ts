import { useRef, useState } from "react";
import useReelTap, { type TapPosition } from "./useReelTap";

export default function useReelLikeGesture({
  videoId,
  liked,
  busy,
  user,
  onLike,
  onSingleTap,
}: { videoId: string; liked: boolean; busy: boolean; user: object | null; onLike?: () => void; onSingleTap: () => void }) {
  const [effect, setEffect] = useState<(TapPosition & { id: number; videoId: string; tilt: number }) | null>(null);
  const nextId = useRef(0);
  const { cancel, ...tapHandlers } = useReelTap(
    videoId,
    onSingleTap,
    (position) => {
      if (!onLike || (busy && !liked)) return;
      if (user) {
        const id = ++nextId.current;
        setEffect({ ...position, id, videoId, tilt: id % 2 ? -13 : 13 });
      }
      if (!liked) onLike();
    },
  );

  const burst = effect?.videoId === videoId ? effect : null;
  const finish = () =>
    setEffect((active) => (active === burst ? null : active));
  return { cancel, tapHandlers, burst, finish };
}
