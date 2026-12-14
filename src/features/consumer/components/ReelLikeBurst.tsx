import { Heart } from "lucide-react";
import styles from "./ReelLikeBurst.module.css";

export default function ReelLikeBurst({ x, y, tilt, onEnd }: { x: number; y: number; tilt: number; onEnd: () => void }) {
  return (
    <div
      className={styles.burst}
      style={{
        "--tap-x": x + "px",
        "--tap-y": y + "px",
        "--tilt": tilt + "deg",
      } as React.CSSProperties}
      aria-hidden="true"
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) onEnd();
      }}
    >
      <span className={styles.ring} />
      <Heart className={styles.heart} fill="currentColor" strokeWidth={1.4} />
      <div className={styles.sparks}>
        <i />
        <i />
        <i />
        <i />
        <i />
        <i />
      </div>
    </div>
  );
}
