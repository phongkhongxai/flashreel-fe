import type { UserResponse } from "../../../types/api";
import { useTranslation } from "react-i18next";
import { useEffect, useRef } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Eye, Heart, MessageCircle, Send } from "lucide-react";
import PropTypes from "prop-types";
import CommentPanel from "./CommentPanel";
import ReelVideoSurface from "./ReelVideoSurface";
import usePublicVideo from "../hooks/usePublicVideo";
import { fmt } from "../utils/formatCount";
import styles from "./PublicVideoPlayer.module.css";

export default function PublicVideoPlayer({
  user,
  chatEnabled,
  ownerView = false,
  keepCommentsOpen = false,
  backTo,
}: {
  user: UserResponse | null;
  chatEnabled: boolean;
  ownerView?: boolean;
  keepCommentsOpen?: boolean;
  backTo?: string;
}) {
  const { t } = useTranslation();
  const { id, userId } = useParams();
  const [query] = useSearchParams();
  const targetComment = query.get("comment");
  const state = usePublicVideo(
    id,
    user,
    targetComment,
    ownerView,
    keepCommentsOpen,
  );
  const player = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const pauseWhenHidden = () => {
      if (document.hidden) player.current?.pause();
    };
    document.addEventListener("visibilitychange", pauseWhenHidden);
    return () =>
      document.removeEventListener("visibilitychange", pauseWhenHidden);
  }, []);
  const { video } = state;
  const playable = video?.videoUrl && !state.error;
  const showComments =
    id &&
    state.commentsOpen &&
    ((playable && state.canInteract) || (keepCommentsOpen && state.loading));
  return (
    <div className="fr-page">
      <Link
        className="fr-back"
        to={
          backTo ??
          (ownerView
            ? "/my-videos"
            : `/users/${encodeURIComponent(userId ?? "")}`)
        }
      >
        <ArrowLeft size={16} />
        {t(
          backTo
            ? "reelSearch.backToResults"
            : ownerView
              ? "consumer.common.myVideos"
              : "consumer.common.creatorProfile",
        )}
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
      {(playable || showComments) && (
        <div className={styles.layout}>
          <div>
            {video?.videoUrl && !state.error ? (
              <>
                <ReelVideoSurface
                  playerRef={player}
                  videoId={id ?? ""}
                  user={user}
                  liked={video.liked}
                  busy={state.busy}
                  onLike={
                    state.canInteract
                      ? () => state.onLike(video, true)
                      : undefined
                  }
                  src={video.videoUrl}
                  poster={video.coverUrl || undefined}
                  autoPlay
                  muted={!ownerView}
                  onPlaying={ownerView ? undefined : state.onPlaying}
                  onError={state.onMediaError}
                  onLoadedMetadata={state.onLoadedMetadata}
                >
                  {t("consumer.video.unsupported")}
                </ReelVideoSurface>
                <div className={styles.metadata}>
                  <span
                    aria-label={t("consumer.video.views", {
                      views: fmt(video.views),
                    })}
                  >
                    <Eye size={19} /> {fmt(video.views)}
                  </span>
                  {state.canInteract && (
                    <>
                      <button
                        type="button"
                        disabled={state.busy}
                        aria-pressed={video.liked}
                        aria-label={
                          t("consumer.common.like") + " · " + fmt(video.likes)
                        }
                        onClick={() => state.onLike(video)}
                      >
                        <Heart
                          size={19}
                          aria-hidden
                          fill={video.liked ? "currentColor" : "none"}
                        />
                        {fmt(video.likes)}
                      </button>
                      <button
                        type="button"
                        aria-expanded={state.commentsOpen}
                        aria-label={
                          t("consumer.common.comments") +
                          " · " +
                          fmt(video.commentCount)
                        }
                        onClick={() =>
                          state.setCommentsOpen(!state.commentsOpen)
                        }
                      >
                        <MessageCircle size={19} aria-hidden />
                        {fmt(video.commentCount)}
                      </button>
                      {chatEnabled && (
                        <Link
                          className={styles.share}
                          to={"/messages?reel=" + encodeURIComponent(video.id)}
                          aria-label={t("chat.share")}
                          title={t("chat.share")}
                        >
                          <Send size={18} aria-hidden />
                        </Link>
                      )}
                    </>
                  )}
                </div>
                {ownerView && !state.canInteract && (
                  <p className={styles.approvalHint}>
                    {t("consumer.video.interactionsAfterApproval")}
                  </p>
                )}
                {state.actionError && (
                  <p className="fr-error" role="alert">
                    {state.actionError}
                  </p>
                )}
              </>
            ) : (
              <div className={styles.loadingReel} aria-hidden />
            )}
          </div>
          {showComments && (
            <CommentPanel
              key={id}
              targetComment={targetComment ?? undefined}
              current={{
                id,
                commentCount: video?.commentCount,
                comments: state.comments,
              }}
              loading={state.loading || state.commentsLoading}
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
