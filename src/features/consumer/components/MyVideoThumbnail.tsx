import { useTranslation } from "react-i18next";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Play } from "lucide-react";
import PropTypes from "prop-types";
import useMediaRefresh from "../hooks/useMediaRefresh";

export default function MyVideoThumbnail({ video, index }: { video: { id: string; title: string; coverUrl?: string }; index: number }) {
  const refreshMedia = useMediaRefresh();
  const { t } = useTranslation();
  const [coverUrl, setCoverUrl] = useState(video.coverUrl || "");
  const attemptedRefresh = useRef(false);

  useEffect(() => {
    setCoverUrl(video.coverUrl || "");
    attemptedRefresh.current = false;
  }, [video.id, video.coverUrl]);

  async function handleCoverError() {
    if (attemptedRefresh.current) {
      setCoverUrl("");
      return;
    }
    attemptedRefresh.current = true;
    try {
      const refreshed = await refreshMedia("video", video.id);
      setCoverUrl(
        refreshed && refreshed !== coverUrl
          ? refreshed
          : "",
      );
    } catch {
      setCoverUrl("");
    }
  }

  return (
    <Link
      className={`fr-thumb thumb-${index}`}
      to={`/my-videos/${encodeURIComponent(video.id)}`}
      aria-label={t("consumer.video.watchTitle", { title: video.title })}
    >
      {coverUrl && (
        <img src={coverUrl} alt="" loading="lazy" onError={handleCoverError} />
      )}
      <Play fill="currentColor" size={18} aria-hidden="true" />
    </Link>
  );
}

MyVideoThumbnail.propTypes = {
  video: PropTypes.shape({
    id: PropTypes.string.isRequired,
    title: PropTypes.string.isRequired,
    coverUrl: PropTypes.string,
  }).isRequired,
  index: PropTypes.number.isRequired,
};
