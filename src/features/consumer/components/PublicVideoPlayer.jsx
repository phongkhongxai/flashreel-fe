import { useTranslation } from "react-i18next";
import { useEffect, useRef } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Eye, Heart, MessageCircle } from "lucide-react";
import PropTypes from "prop-types";
import CommentPanel from "./CommentPanel";
import ReelVideoSurface from "./ReelVideoSurface";
import usePublicVideo from "../hooks/usePublicVideo";
import { fmt } from "../utils/formatCount";
import styles from "./PublicVideoPlayer.module.css";

export default function PublicVideoPlayer({ user, chatEnabled }) {
  const { t } = useTranslation();
  const { id, userId } = useParams();
  const [query] = useSearchParams();
  const targetComment = query.get("comment");
  const state = usePublicVideo(id, user, targetComment);
  const player = useRef(null);
  useEffect(() => {
    const pauseWhenHidden = () => {
      if (document.hidden) player.current?.pause();
    };
    document.addEventListener("visibilitychange", pauseWhenHidden);
    return () =>
      document.removeEventListener("visibilitychange", pauseWhenHidden);
  }, []);
  const { video } = state;
  return (
    <div className="fr-page">
      <Link className="fr-back" to={`/users/${encodeURIComponent(userId)}`}>
        <ArrowLeft size={16} />
        {t("consumer.common.creatorProfile")}
      </Link>
      <h1>{video?.title || t("consumer.common.watch")}</h1>
      {state.loading && (
        <p role="status">{t("consumer.common.loadingVideos")}</p>
      )}
      {state.error && (
        <div role="alert">
          <p className="fr-error">
            {query.has("notification") || targetComment
              ? t("notifications.unavailable")
              : state.error}
          </p>
          <button className="fr-outline" onClick={state.retry}>
            {t("consumer.common.retry")}
          </button>
        </div>
      )}
      {video?.videoUrl && !state.error && (
        <div className={styles.layout}>
          <div>
            <ReelVideoSurface
              playerRef={player}
              videoId={id}
              user={user}
              liked={video.liked}
              busy={state.busy}
              onLike={() => state.onLike(video, true)}
              src={video.videoUrl}
              poster={video.coverUrl || undefined}
              autoPlay
              muted
              onPlaying={state.onPlaying}
              onError={state.onMediaError}
              onLoadedMetadata={state.onLoadedMetadata}
            >
              {t("consumer.video.unsupported")}
            </ReelVideoSurface>
            <div className={styles.metadata}>
              {chatEnabled && (
                <Link to={"/messages?reel=" + encodeURIComponent(id)}>
                  {t("chat.share")}
                </Link>
              )}
              <span
                aria-label={t("consumer.video.views", {
                  views: fmt(video.views),
                })}
              >
                <Eye size={19} /> {fmt(video.views)}
              </span>
              <button
                disabled={state.busy}
                aria-pressed={video.liked}
                onClick={() => state.onLike(video)}
              >
                <Heart size={19} fill={video.liked ? "currentColor" : "none"} />{" "}
                {fmt(video.likes)} <span>{t("consumer.common.like")}</span>
              </button>
              <button
                aria-expanded={state.commentsOpen}
                onClick={() => state.setCommentsOpen(!state.commentsOpen)}
              >
                <MessageCircle size={19} /> {fmt(video.commentCount)}{" "}
                <span>{t("consumer.common.comments")}</span>
              </button>
            </div>
            {state.actionError && (
              <p className="fr-error" role="alert">
                {state.actionError}
              </p>
            )}
          </div>
          {state.commentsOpen && (
            <CommentPanel
              key={id}
              targetComment={targetComment}
              current={video}
              setComments={state.setCommentsOpen}
              onAddComment={state.onAddComment}
              onDeleteComment={state.onDeleteComment}
              busy={state.busy}
              text={state.text}
              setText={state.setText}
              user={user}
              commentError={state.commentError}
              commentPage={state.page}
              loadMoreComments={state.loadMoreComments}
            />
          )}
        </div>
      )}
    </div>
  );
}
PublicVideoPlayer.propTypes = { user: PropTypes.object };
