import { useTranslation } from "react-i18next";
import { X } from "lucide-react";
import { Link } from "react-router-dom";
import PropTypes from "prop-types";
import useMediaRefresh from "../hooks/useMediaRefresh";
import Avatar from "../../../components/Avatar";
function CommentPanel({
  current,
  setComments,
  onAddComment,
  onDeleteComment,
  busy,
  text,
  setText,
  user,
  commentError,
  commentPage,
  loadMoreComments,
}) {
  const { t } = useTranslation();
  const refreshMedia = useMediaRefresh();
  return (
    <div className="fr-comment-backdrop" onClick={() => setComments(false)}>
      <section className="fr-comments" onClick={(e) => e.stopPropagation()}>
        <header>
          <div>
            <h2>
              {t("consumer.common.comments")}{" "}
              <span>{current.commentCount ?? current.comments.length}</span>
            </h2>
            <p>{t("consumer.comments.description")}</p>
          </div>
          <button
            onClick={() => setComments(false)}
            aria-label={t("consumer.common.close")}
          >
            <X />
          </button>
        </header>
        <div className="fr-comment-list">
          {commentError && <p className="fr-error">{commentError}</p>}
          {current.comments.map((c) => (
            <div className="fr-comment" key={c.id}>
              {c.authorId ? (
                <Link
                  to={
                    c.authorId === user?.id
                      ? "/profile"
                      : `/users/${encodeURIComponent(c.authorId)}`
                  }
                  aria-label={t("consumer.comments.authorProfile", {
                    name: c.author,
                  })}
                >
                  <Avatar
                    name={c.author}
                    src={c.authorAvatar}
                    onRefresh={async () =>
                      (await refreshMedia("profile", c.authorId)).avatarUrl
                    }
                  />
                </Link>
              ) : (
                <Avatar name={c.author} src={c.authorAvatar} />
              )}
              <div>
                {c.authorId ? (
                  <Link
                    to={
                      c.authorId === user?.id
                        ? "/profile"
                        : `/users/${encodeURIComponent(c.authorId)}`
                    }
                  >
                    <b>{c.author}</b>
                  </Link>
                ) : (
                  <b>{c.author}</b>
                )}
                <p>{c.text}</p>
                <small>{t("consumer.comments.justNow")}</small>
              </div>
              {c.own && (
                <button disabled={busy} onClick={() => onDeleteComment(c.id)}>
                  {t("consumer.comments.delete")}
                </button>
              )}
            </div>
          ))}
          {commentPage?.hasNext && (
            <button onClick={loadMoreComments}>
              {t("consumer.common.loadMore")}
            </button>
          )}
        </div>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!text.trim()) return;
            if (await onAddComment(text.trim())) setText("");
          }}
        >
          <input
            value={text}
            maxLength={500}
            onChange={(e) => setText(e.target.value)}
            placeholder={t("consumer.comments.placeholder")}
          />
          <button disabled={busy}>{t("consumer.comments.send")}</button>
        </form>
      </section>
    </div>
  );
}
CommentPanel.propTypes = {
  current: PropTypes.object.isRequired,
  setComments: PropTypes.func.isRequired,
  onAddComment: PropTypes.func.isRequired,
  onDeleteComment: PropTypes.func.isRequired,
  busy: PropTypes.bool,
  text: PropTypes.string.isRequired,
  setText: PropTypes.func.isRequired,
  user: PropTypes.object,
};
export default CommentPanel;
