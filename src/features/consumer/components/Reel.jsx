import { useTranslation } from "react-i18next";
import Avatar from "../../../components/Avatar";
import { Link, useNavigate } from "react-router-dom";
import { Heart } from "lucide-react";
import { MessageCircle } from "lucide-react";
import { Send } from "lucide-react";
import { Eye } from "lucide-react";
import { Volume2 } from "lucide-react";
import { VolumeX } from "lucide-react";
import { Play } from "lucide-react";
import { ChevronUp } from "lucide-react";
import { ChevronDown } from "lucide-react";
import useMediaRefresh from "../hooks/useMediaRefresh";
import { fmt } from "../utils/formatCount.js";
import PropTypes from "prop-types";
function Reel({
  current,
  startY,
  onMove,
  canMoveNext,
  video,
  muted,
  toggle,
  onLike,
  onFollow,
  busy,
  setPlaying,
  index,
  setMuted,
  playing,
  setComments,
  comments,
  onPlaying,
  onMediaError,
  onLoadedMetadata,
  user,
  chatEnabled,
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const refreshMedia = useMediaRefresh();
  return (
    <div className="fr-reel-wrap">
      <div
        className="fr-reel"
        data-color={current.color}
        onTouchStart={(e) => (startY.current = e.touches[0].clientY)}
        onTouchEnd={(e) => {
          let d = e.changedTouches[0].clientY - startY.current;
          if (Math.abs(d) > 60) onMove(d < 0 ? 1 : -1);
        }}
        onWheel={(e) => {
          if (Math.abs(e.deltaY) > 30) onMove(e.deltaY > 0 ? 1 : -1);
        }}
      >
        <video
          ref={video}
          src={current.videoUrl}
          poster={current.coverUrl || undefined}
          muted={muted}
          loop
          playsInline
          onClick={toggle}
          onDoubleClick={() => {
            if (!current.liked && !busy) onLike(current);
          }}
          onPlaying={onPlaying}
          onError={onMediaError}
          onLoadedMetadata={onLoadedMetadata}
        />
        <div className="fr-reel-art" hidden>
          <div className="fr-art-orb" />
          <div className="fr-art-line" />
          <span>FLASHREEL / {String(index + 1).padStart(2, "0")}</span>
          <strong>{t("consumer.video.littleMoments")}</strong>
          <em>{t("consumer.video.bigStories")}</em>
        </div>
        <div className="fr-reel-shade" />
        <div className="fr-reel-header">
          <span className="fr-reel-tag">
            ✦ &nbsp; {t("consumer.feed.forYou")}
          </span>
          <button
            onClick={() => setMuted(!muted)}
            aria-label={
              muted ? t("consumer.video.unmute") : t("consumer.video.mute")
            }
          >
            {muted ? <VolumeX size={19} /> : <Volume2 size={19} />}
          </button>
        </div>
        <div
          className="fr-view-count"
          aria-label={t("consumer.video.views", { views: fmt(current.views) })}
        >
          <Eye size={15} aria-hidden="true" />{" "}
          {t("consumer.video.views", { views: fmt(current.views) })}
        </div>
        <button
          className={"fr-play " + (playing ? "is-playing" : "")}
          onClick={toggle}
          aria-label={
            playing ? t("consumer.video.pause") : t("consumer.video.play")
          }
        >
          <Play fill="currentColor" />
        </button>
        <div className="fr-reel-caption">
          <div className="fr-author">
            {current.authorId ? (
              <Link
                className="fr-author-profile"
                to={
                  user
                    ? user.id === current.authorId
                      ? "/profile"
                      : `/users/${encodeURIComponent(current.authorId)}`
                    : "/login"
                }
                state={
                  user
                    ? undefined
                    : { from: `/users/${encodeURIComponent(current.authorId)}` }
                }
                aria-label={t("consumer.comments.authorProfile", {
                  name: current.author,
                })}
              >
                <Avatar
                  key={current.id}
                  name={current.author}
                  src={current.authorAvatar}
                  onRefresh={async () =>
                    (await refreshMedia("playback", current.id)).authorAvatar
                  }
                />
                <div>
                  <b>{current.author}</b>
                  <small>
                    @{current.author.toLowerCase().replaceAll(" ", "")}
                  </small>
                </div>
              </Link>
            ) : (
              <>
                <Avatar
                  key={current.id}
                  name={current.author}
                  src={current.authorAvatar}
                  onRefresh={async () =>
                    (await refreshMedia("playback", current.id)).authorAvatar
                  }
                />
                <div>
                  <b>{current.author}</b>
                </div>
              </>
            )}
            {user?.id !== current.authorId && (
              <button disabled={busy} onClick={() => onFollow(current)}>
                {current.followed
                  ? t("consumer.common.following")
                  : t("consumer.common.follow")}
              </button>
            )}
          </div>
          <p>{current.title}</p>
          <span>
            {t("consumer.video.originalSound", { name: current.author })}
          </span>
        </div>
      </div>
      <div className="fr-actions">
        <button
          disabled={busy}
          onClick={() => onLike(current)}
          aria-label={t("consumer.common.like")}
        >
          <span className={current.liked ? "liked" : ""}>
            <Heart fill={current.liked ? "currentColor" : "none"} />
          </span>
          <small>{fmt(current.likes)}</small>
        </button>
        <button
          onClick={() => setComments(!comments)}
          aria-label={t("consumer.common.comments")}
        >
          <span>
            <MessageCircle />
          </span>
          <small>{current.commentCount ?? current.comments.length}</small>
        </button>
        <div className="fr-action-divider" />
        {chatEnabled && <button onClick={() => navigate("/messages?reel=" + encodeURIComponent(current.id))} aria-label={t("chat.share")}>
          <span><Send /></span>
        </button>}
        <button
          onClick={() => onMove(-1)}
          disabled={index === 0}
          aria-label={t("consumer.video.previous")}
        >
          <span>
            <ChevronUp />
          </span>
        </button>
        <button
          onClick={() => onMove(1)}
          disabled={!canMoveNext}
          aria-label={t("consumer.video.next")}
        >
          <span>
            <ChevronDown />
          </span>
        </button>
      </div>
    </div>
  );
}
Reel.propTypes = {
  current: PropTypes.object,
  startY: PropTypes.object,
  onMove: PropTypes.func,
  canMoveNext: PropTypes.bool,
  video: PropTypes.object,
  muted: PropTypes.bool,
  toggle: PropTypes.func,
  onLike: PropTypes.func,
  onFollow: PropTypes.func,
  busy: PropTypes.bool,
  setPlaying: PropTypes.func,
  index: PropTypes.number,
  setMuted: PropTypes.func,
  playing: PropTypes.bool,
  setComments: PropTypes.func,
  comments: PropTypes.bool,
};
export default Reel;
