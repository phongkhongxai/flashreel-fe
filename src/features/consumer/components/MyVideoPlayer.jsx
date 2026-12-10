import { useTranslation } from "react-i18next";
import { useRef } from "react";
import { useSelector } from "react-redux";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useRecordViewMutation } from "../services/consumerRtkApi";
import usePlaybackSource from "../hooks/usePlaybackSource";
import PropTypes from "prop-types";
import { trackViewOnce } from "../utils/trackViewOnce";

export default function MyVideoPlayer({ publicProfile = false }) {
  const { t } = useTranslation();
  const { id, userId } = useParams();
  const sessionVersion = useSelector((state) => state.auth.sessionVersion);
  const source = usePlaybackSource(id);
  const [recordView] = useRecordViewMutation();
  const viewed = useRef(new Set());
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
        <video
          key={id}
          className="fr-my-video-player"
          src={source.media?.videoUrl}
          poster={source.media?.coverUrl || undefined}
          controls
          autoPlay
          playsInline
          onError={source.onMediaError}
          onPlaying={() => {
            if (publicProfile)
              trackViewOnce(id, viewed.current, {
                recordView: () => recordView({ id, sessionVersion }).unwrap(),
                playback: async () => (await source.refetch()).data,
              }).catch(() => {});
          }}
          onLoadedMetadata={source.onLoadedMetadata}
        >
          {t("consumer.video.unsupported")}
        </video>
      )}
    </div>
  );
}
MyVideoPlayer.propTypes = { publicProfile: PropTypes.bool };
