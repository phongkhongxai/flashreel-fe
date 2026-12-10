import { useRef, useState } from "react";
import useReelTap from "./useReelTap";

export default function useReelLikeGesture({
  videoId,
  liked,
  busy,
  user,
  onLike,
  onSingleTap,
}) {
  const [effect, setEffect] = useState(null);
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
