import { useTranslation } from "react-i18next";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Play } from "lucide-react";
import PropTypes from "prop-types";
import useMediaRefresh from "../hooks/useMediaRefresh";
import { fmt } from "../utils/formatCount";
import styles from "./CreatorProfile.module.css";
export default function CreatorVideoCard({
  video,
  userId,
  to,
  metadata,
}: {
  video: { id: string; title: string; coverUrl?: string; views: number };
  userId: string;
  to?: string;
  metadata?: ReactNode;
}) {
  const refreshMedia = useMediaRefresh();
  const { t } = useTranslation();
  const [cover, setCover] = useState(video.coverUrl || "");
  const refreshed = useRef(false);
  useEffect(() => {
    setCover(video.coverUrl || "");
    refreshed.current = false;
  }, [video.id, video.coverUrl]);
  async function onError() {
    if (refreshed.current) {
      setCover("");
      return;
    }
    refreshed.current = true;
    try {
      const next = await refreshMedia("video", video.id);
      setCover(next && next !== cover ? next : "");
    } catch {
      setCover("");
    }
  }
  return (
    <Link
      className={styles.videoCard}
      to={
        to ??
        `/users/${encodeURIComponent(userId)}/video/${encodeURIComponent(video.id)}`
      }
      aria-label={t("consumer.video.watchTitle", { title: video.title })}
    >
      <div className={styles.cover}>
        {cover && <img src={cover} alt="" loading="lazy" onError={onError} />}
        <span className={styles.views}>
          <Play size={13} fill="currentColor" aria-hidden="true" />{" "}
          {fmt(video.views)}
        </span>
      </div>
      <span className={styles.videoTitle}>{video.title}</span>
      {metadata}
    </Link>
  );
}
CreatorVideoCard.propTypes = {
  video: PropTypes.shape({
    id: PropTypes.string.isRequired,
    title: PropTypes.string.isRequired,
    coverUrl: PropTypes.string,
    views: PropTypes.number,
  }).isRequired,
  userId: PropTypes.string.isRequired,
};
