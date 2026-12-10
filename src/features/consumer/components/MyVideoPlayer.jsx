import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import usePlaybackSource from "../hooks/usePlaybackSource";
import { useVideoInteractions } from "../hooks/useVideoInteractions";
import PropTypes from "prop-types";
import ReelVideoSurface from "./ReelVideoSurface";

export default function MyVideoPlayer({ publicProfile = false }) {
  const { t } = useTranslation();
  const { id, userId } = useParams();
  const user = useSelector((state) => state.auth.user);
  const source = usePlaybackSource(id);
  const interaction = useVideoInteractions({
    id,
    user,
    commentsOpen: false,
    refetchPlayback: source.refetch,
  });
  const playback = source.playback;
  const error = source.mediaError
    ? t("consumer.errors.playVideo")
    : (!source.media && source.error?.message) ||
      (!source.pending && playback && !source.media?.videoUrl
        ? t("consumer.errors.noPlayback")
        : "");

  return (
    <div className="fr-page">
      <Link
        className="fr-back"
        to={
          publicProfile ? `/users/${encodeURIComponent(userId)}` : "/my-videos"
        }
      >
        <ArrowLeft size={16} />{" "}
        {publicProfile
          ? t("consumer.common.creatorProfile")
          : t("consumer.common.myVideos")}
      </Link>
      <h1>{playback?.title || t("consumer.common.watch")}</h1>
      {source.pending && <p>{t("consumer.common.loadingVideos")}</p>}
      {error && (
        <div role="alert">
          <p className="fr-error">{error}</p>
          <button className="fr-outline" onClick={source.retry}>
            {t("consumer.common.retry")}
          </button>
        </div>
      )}
      {playback && source.media?.videoUrl && !error && (
        <ReelVideoSurface
          key={id}
          videoId={id}
          user={user}
          liked={playback.liked}
          busy={interaction.busy}
          onLike={
            playback.streamUrl
              ? () => interaction.onLike(playback, true)
              : undefined
          }
          src={source.media?.videoUrl}
          poster={source.media?.coverUrl || undefined}
          autoPlay
          onError={source.onMediaError}
          onPlaying={publicProfile ? interaction.onView : undefined}
          onLoadedMetadata={source.onLoadedMetadata}
        >
          {t("consumer.video.unsupported")}
        </ReelVideoSurface>
      )}
      {interaction.actionError && (
        <p className="fr-error" role="alert">
          {interaction.actionError}
        </p>
      )}
    </div>
  );
}
MyVideoPlayer.propTypes = { publicProfile: PropTypes.bool };
