import { useRef, type ComponentPropsWithoutRef, type RefObject } from "react";
import useReelLikeGesture from "../hooks/useReelLikeGesture";
import ReelLikeBurst from "./ReelLikeBurst";
import styles from "./ReelVideoSurface.module.css";

export default function ReelVideoSurface({
  playerRef,
  videoId,
  user,
  liked,
  busy,
  onLike,
  ...videoProps
}: ComponentPropsWithoutRef<"video"> & { playerRef?: RefObject<HTMLVideoElement | null>; videoId: string; user: object | null; liked: boolean; busy: boolean; onLike?: () => void }) {
  const localPlayer = useRef<HTMLVideoElement>(null);
  const player = playerRef ?? localPlayer;
  const { cancel, tapHandlers, burst, finish } = useReelLikeGesture({
    videoId,
    liked,
    busy,
    user,
    onLike,
    onSingleTap: () => {
      const video = player.current;
      if (!video) return;
      if (video.paused) void video.play().catch(() => {});
      else video.pause();
    },
  });

  return (
    <div className={styles.player} {...tapHandlers} onPointerCancel={cancel}>
      <video
        className="fr-my-video-player"
        ref={player}
        controls
        playsInline
        {...videoProps}
      />
      {onLike && (
        <div
          className={styles.gestureSurface}
          data-reel-tap-surface
          aria-hidden="true"
        />
      )}
      {burst && <ReelLikeBurst key={burst.id} {...burst} onEnd={finish} />}
    </div>
  );
}
