import type { UserResponse } from "../../../types/api";
import { useTranslation } from "react-i18next";
import Reel from "./Reel";
import CommentPanel from "./CommentPanel";
import useFeed from "../hooks/useFeed";
import { Plus } from "lucide-react";
import PropTypes from "prop-types";
function Feed({ user, requireUser, chatEnabled }: { user: UserResponse | null; requireUser: (path: string) => void; chatEnabled: boolean }) {
  const { t } = useTranslation();
  const {
    order,
    selectOrder,
    index,
    move,
    canMoveNext,
    fetchingNext,
    comments,
    setComments,
    text,
    setText,
    loading,
    error,
    muted,
    setMuted,
    playing,
    video,
    startY,
    current,
    onLike,
    onFollow,
    onAddComment,
    onDeleteComment,
    busy,
    toggle,
    onPlaying,
    onMediaError,
    onLoadedMetadata,
    commentError,
    actionError,
    commentPage,
    loadMoreComments,
    retry,
    pageError,
    retryPage,
  } = useFeed({
    user,
    requireUser,
  });
  return (
    <div className="fr-feed">
      {actionError && (
        <p className="fr-error" role="alert">
          {actionError}
        </p>
      )}
      {pageError && (
        <p className="fr-error" role="alert">
          {pageError}{" "}
          <button onClick={retryPage}>{t("consumer.common.retry")}</button>
        </p>
      )}
      <div className="fr-feed-top">
        <div>
          <span className="fr-eyebrow">{t("consumer.feed.forYou")}</span>
          <h1>{t("consumer.feed.explore")}</h1>
          <p>{t("consumer.feed.description")}</p>
        </div>
        <div className="fr-tabs">
          <button
            className={order === "hot" ? "selected" : ""}
            onClick={() => selectOrder("hot")}
          >
            {t("consumer.feed.trending")}
          </button>
          <button
            className={order === "latest" ? "selected" : ""}
            onClick={() => selectOrder("latest")}
          >
            {t("consumer.feed.latest")}
          </button>
        </div>
        <div className="fr-top-actions">
          <span className="fr-live-dot" />
          {t("consumer.feed.watchTogether")}{" "}
          <button onClick={() => requireUser("/upload")}>
            <Plus size={17} />
            {t("consumer.feed.create")}
          </button>
        </div>
      </div>
      <div className="fr-view-area">
        {loading ? (
          <div className="fr-feed-message">
            {t("consumer.common.loadingVideos")}
          </div>
        ) : error ? (
          <div className="fr-feed-message">
            {error}
            <button onClick={retry}>{t("consumer.common.retry")}</button>
          </div>
        ) : !current ? (
          <div className="fr-feed-message">{t("consumer.common.noVideos")}</div>
        ) : (
          <>
            <Reel
              current={current}
              startY={startY}
              onMove={move}
              canMoveNext={canMoveNext}
              video={video}
              muted={muted}
              toggle={toggle}
              onLike={onLike}
              onFollow={onFollow}
              busy={busy}
              index={index}
              setMuted={setMuted}
              playing={playing}
              setComments={setComments}
              comments={comments}
              onPlaying={onPlaying}
              onMediaError={onMediaError}
              onLoadedMetadata={onLoadedMetadata}
              user={user}
              chatEnabled={chatEnabled}
            />
            {comments && (
              <CommentPanel
                key={current.id}
                current={current}
                setComments={setComments}
                onAddComment={onAddComment}
                onDeleteComment={onDeleteComment}
                busy={busy}
                text={text}
                setText={setText}
                user={user}
                commentError={commentError}
                commentPage={commentPage}
                loadMoreComments={loadMoreComments}
              />
            )}
          </>
        )}
      </div>
      <div className="fr-feed-foot">
        <span>{t("consumer.feed.daily")}</span>
        <span role={fetchingNext ? "status" : undefined}>{t(fetchingNext ? "consumer.common.loadingVideos" : "consumer.feed.scroll")}</span>
      </div>
    </div>
  );
}
Feed.propTypes = {
  user: PropTypes.object,
  requireUser: PropTypes.func,
};
export default Feed;
