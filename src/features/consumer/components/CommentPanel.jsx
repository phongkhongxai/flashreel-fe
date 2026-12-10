import { useEffect, useRef, useState } from "react";
import { Heart, X } from "lucide-react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import Avatar from "../../../components/Avatar";
import { threadApi } from "../services/threadApi";
import "./CommentThread.css";

const userPath = (id) => "/users/" + encodeURIComponent(id);
const usernamePattern =
  /(^|[^\p{L}\p{N}_.@-])@([\p{L}\p{N}_.-]+)/gu;
function tokens(content) {
  return [...content.matchAll(usernamePattern)].map((match) => {
    const name = match[2];
    const start = match.index + match[1].length;
    return { name, start, end: start + name.length + 1 };
  });
}
function MentionText({ content, mentions }) {
  const byName = new Map(
    (mentions ?? []).map(({ id, username }) => [username.toLowerCase(), id]),
  );
  const pieces = [];
  let end = 0;
  for (const match of tokens(content)) {
    const id = byName.get(match.name.toLowerCase());
    if (!id) continue;
    pieces.push(
      content.slice(end, match.start),
      <Link className="fr-mention" key={match.start} to={userPath(id)}>
        {content.slice(match.start, match.end)}
      </Link>,
    );
    end = match.end;
  }
  return (
    <>
      {pieces}
      {content.slice(end)}
    </>
  );
}

function CommentRow({
  row,
  user,
  target,
  pending,
  onReply,
  onEdit,
  onDelete,
  onLike,
  onRetry,
}) {
  const { t } = useTranslation();
  const content = row.content ?? row.text ?? "";
  const name = row.authorNickname ?? row.author ?? row.username;
  const own = row.authorId === user?.id;
  return (
    <article
      id={"comment-" + row.id}
      className="fr-comment fr-thread-row"
      data-highlight={target === row.id}
      tabIndex={target === row.id ? -1 : undefined}
    >
      {row.deleted ? (
        <p>{t("notifications.deletedComment")}</p>
      ) : (
        <>
          {row.authorId ? (
            <Link to={userPath(row.authorId)} aria-label={name}>
              <Avatar name={name} src={row.authorAvatar ?? row.avatarUrl} />
            </Link>
          ) : (
            <Avatar name={name} />
          )}
          <div>
            <b>{name}</b>
            {row.replyToUsername && (
              <small className="fr-reply-to">
                {t("notifications.replyTo", { name: row.replyToUsername })}
              </small>
            )}
            <p>
              <MentionText content={content} mentions={row.mentions} />
            </p>
            <small>
              {row.createdAt
                ? new Date(row.createdAt).toLocaleDateString()
                : t("consumer.comments.justNow")}
            </small>
            {pending ? (
              <small role="status">
                {t(
                  pending.failed
                    ? "notifications.failed"
                    : "notifications.sending",
                )}
              </small>
            ) : (
              <div className="fr-thread-actions">
                {user && (
                  <button
                    type="button"
                    aria-pressed={!!row.liked}
                    aria-label={t("consumer.common.like")}
                    onClick={() => onLike(row)}
                  >
                    <Heart
                      size={14}
                      fill={row.liked ? "currentColor" : "none"}
                    />
                    {row.likeCount || 0}
                  </button>
                )}
                {user && (
                  <button type="button" onClick={() => onReply(row)}>
                    {t("notifications.reply")}
                  </button>
                )}
                {own && (
                  <button type="button" onClick={() => onEdit(row)}>
                    {t("notifications.edit")}
                  </button>
                )}
                {own && (
                  <button type="button" onClick={() => onDelete(row.id)}>
                    {t("consumer.comments.delete")}
                  </button>
                )}
              </div>
            )}
            {pending?.failed && (
              <button type="button" onClick={onRetry}>
                {t("consumer.common.retry")}
              </button>
            )}
          </div>
        </>
      )}
    </article>
  );
}

function Thread({
  scope,
  root,
  target,
  targetRow,
  expanded,
  toggle,
  drafts,
  ...actions
}) {
  const { t } = useTranslation();
  const query = threadApi.useRepliesInfiniteQuery(
    { ...scope, root: root.id },
    { skip: !expanded, refetchOnMountOrArgChange: true },
  );
  const rows = new Map();
  if (targetRow?.parentCommentId === root.id) rows.set(targetRow.id, targetRow);
  for (const page of query.currentData?.pages ?? [])
    for (const row of page.data) rows.set(row.id, row);
  for (const draft of drafts)
    if (!rows.has(draft.optimistic.id))
      rows.set(draft.optimistic.id, draft.optimistic);
  const confirmed = new Set(
    [...rows.values()]
      .filter((row) => row.clientMutationId && row.id !== row.clientMutationId)
      .map((row) => row.clientMutationId),
  );
  const replies = [...rows.values()]
    .filter((row) => !confirmed.has(row.id))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return (
    <div className="fr-comment-thread">
      <CommentRow {...actions} row={root} target={target} />
      {(root.replyCount > 0 || expanded || drafts.length > 0) && (
        <button
          className="fr-thread-control"
          type="button"
          aria-expanded={expanded}
          onClick={toggle}
        >
          {expanded
            ? t("notifications.hideReplies")
            : t("notifications.viewReplies", { count: root.replyCount })}
        </button>
      )}
      {expanded && (
        <div className="fr-thread-replies">
          {query.isFetching && !query.currentData && (
            <small role="status">{t("notifications.loading")}</small>
          )}
          {query.isError && (
            <button
              type="button"
              onClick={() =>
                query.isFetchNextPageError
                  ? query.fetchNextPage()
                  : query.refetch()
              }
            >
              {t("consumer.common.retry")}
            </button>
          )}
          {replies.map((row) => {
            const pending = drafts.find(
              (draft) => !draft.committed && draft.optimistic.id === row.id,
            );
            return (
              <CommentRow
                {...actions}
                row={row}
                target={target}
                key={row.id}
                pending={pending}
                onRetry={() => actions.retry(pending)}
              />
            );
          })}
          {query.hasNextPage && (
            <button
              type="button"
              disabled={query.isFetchingNextPage}
              onClick={() => query.fetchNextPage()}
            >
              {t("consumer.common.loadMore")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default function CommentPanel({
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
  targetComment,
}) {
  const { t } = useTranslation();
  const sessionVersion = useSelector((state) => state.auth.sessionVersion);
  const scope = { id: current.id, sessionVersion };
  const input = useRef(null);
  const [expanded, setExpanded] = useState({});
  const [reply, setReply] = useState(null);
  const [edit, setEdit] = useState(null);
  const [mentioned, setMentioned] = useState([]);
  const [drafts, setDrafts] = useState([]);
  const [token, setToken] = useState(null);
  const [prefix, setPrefix] = useState("");
  const [highlight, setHighlight] = useState(0);
  const [error, setError] = useState("");
  const [sendReply] = threadApi.useReplyCommentMutation();
  const [editComment] = threadApi.useEditThreadCommentMutation();
  const [like] = threadApi.useLikeThreadCommentMutation();
  const [sending, setSending] = useState(false);
  const target = threadApi.useCommentThreadQuery(
    { ...scope, target: targetComment },
    { skip: !targetComment || !user },
  );
  const suggestions = threadApi.useMentionUsersQuery(
    { ...scope, prefix },
    { skip: !prefix || !token || !user },
  );
  const options =
    token?.prefix === prefix ? (suggestions.currentData ?? []) : [];

  useEffect(() => {
    setHighlight(0);
    const timer = setTimeout(() => setPrefix(token?.prefix ?? ""), 250);
    return () => clearTimeout(timer);
  }, [token?.prefix]);
  useEffect(() => {
    if (!target.currentData) return;
    const frame = requestAnimationFrame(() => {
      const element = document.getElementById("comment-" + targetComment);
      element?.scrollIntoView?.({ block: "center" });
      element?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [targetComment, target.currentData]);

  function typing(event) {
    const value = event.target.value;
    setText(value);
    const caret = event.target.selectionStart;
    const fragment = value
      .slice(0, caret)
      .match(/(?:^|[^\p{L}\p{N}_.@-])@([\p{L}\p{N}_.-]{0,50})$/u);
    setToken(
      fragment
        ? { prefix: fragment[1], start: caret - fragment[1].length - 1, caret }
        : null,
    );
  }
  function choose(person) {
    if (!token) return;
    const selected = [
      ...mentioned.filter((entry) => entry.id !== person.id),
      person,
    ];
    const names = new Set(tokens(text).map(({ name }) => name.toLowerCase()));
    const count = selected.filter(
      ({ username }) =>
        username.toLowerCase() === person.username.toLowerCase() ||
        names.has(username.toLowerCase()),
    ).length;
    if (count > 10) {
      setError(t("notifications.mentionLimit"));
      return;
    }
    const replacement = "@" + person.username + " ";
    const suffix = text.slice(token.caret).replace(/^[\p{L}\p{N}_.-]*/u, "");
    setText(text.slice(0, token.start) + replacement + suffix);
    setMentioned(selected);
    setToken(null);
    setError("");
    requestAnimationFrame(() => {
      input.current?.focus();
      input.current?.setSelectionRange(
        token.start + replacement.length,
        token.start + replacement.length,
      );
    });
  }
  function reset() {
    setReply(null);
    setEdit(null);
    setText("");
    setMentioned([]);
    setToken(null);
  }
  async function deliver(draft) {
    setDrafts((rows) => [
      ...rows.filter((row) => row.optimistic.id !== draft.optimistic.id),
      { ...draft, failed: false },
    ]);
    try {
      const committed = await sendReply(draft).unwrap();
      setDrafts((rows) =>
        rows.map((row) =>
          row.optimistic.id === draft.optimistic.id
            ? { ...row, optimistic: committed, committed: true }
            : row,
        ),
      );
    } catch {
      setDrafts((rows) =>
        rows.map((row) =>
          row.optimistic.id === draft.optimistic.id
            ? { ...row, failed: true }
            : row,
        ),
      );
    }
  }
  async function submit(event) {
    event.preventDefault();
    const content = text.trim();
    if (!content || sending || busy) return;
    const names = new Set(
      tokens(content).map(({ name }) => name.toLowerCase()),
    );
    const mentions = mentioned.filter((person) =>
      names.has(person.username.toLowerCase()),
    );
    if (mentions.length > 10) {
      setError(t("notifications.mentionLimit"));
      return;
    }
    const mentionedUserIds = mentions.map(({ id }) => id);
    setError("");
    if (reply && user) {
      const id = crypto.randomUUID();
      const root = reply.parentCommentId ?? reply.id;
      setExpanded((rows) => ({ ...rows, [root]: true }));
      const body = {
        content,
        mentionedUserIds,
        clientMutationId: id,
        parentCommentId: root,
        replyToCommentId: reply.id,
      };
      void deliver({
        ...scope,
        root,
        body,
        optimistic: {
          id,
          videoId: current.id,
          authorId: user.id,
          authorNickname: user.nickname ?? user.username,
          authorAvatar: user.avatarUrl,
          username: user.username,
          content,
          mentions,
          parentCommentId: root,
          replyToUsername: reply.username,
          clientMutationId: id,
          createdAt: new Date().toISOString(),
        },
      });
      reset();
      return;
    }
    setSending(true);
    try {
      if (edit) {
        await editComment({
          ...scope,
          commentId: edit.id,
          body: { content, mentionedUserIds },
        }).unwrap();
        reset();
      } else if (
        await onAddComment(
          content,
          mentionedUserIds.length ? mentionedUserIds : undefined,
        )
      )
        reset();
    } catch {
      setError(t("notifications.failed"));
    } finally {
      setSending(false);
    }
  }

  const roots = new Map((current.comments ?? []).map((row) => [row.id, row]));
  if (target.currentData)
    roots.set(target.currentData.root.id, target.currentData.root);
  const actions = {
    user,
    onReply: (row) => {
      setEdit(null);
      setReply(row);
      input.current?.focus();
    },
    onEdit: (row) => {
      setReply(null);
      setEdit(row);
      setText(row.content ?? row.text);
      setMentioned(row.mentions ?? []);
      input.current?.focus();
    },
    onDelete: async (id) => {
      if (await onDeleteComment(id))
        setDrafts((rows) => rows.filter((row) => row.optimistic.id !== id));
    },
    onLike: (row) =>
      like({ ...scope, commentId: row.id, liked: !row.liked })
        .unwrap()
        .catch(() => setError(t("notifications.failed"))),
    retry: deliver,
  };
  return (
    <div className="fr-comment-backdrop" onClick={() => setComments(false)}>
      <section
        className="fr-comments"
        onClick={(event) => event.stopPropagation()}
      >
        <header>
          <div>
            <h2>
              {t("consumer.common.comments")}{" "}
              <span>{current.commentCount ?? roots.size}</span>
            </h2>
            <p>{t("consumer.comments.description")}</p>
          </div>
          <button
            type="button"
            onClick={() => setComments(false)}
            aria-label={t("consumer.common.close")}
          >
            <X />
          </button>
        </header>
        <div className="fr-comment-list">
          {(commentError || error || target.isError) && (
            <p className="fr-error" role="alert">
              {commentError || error || t("notifications.unavailable")}
            </p>
          )}
          {[...roots.values()].map((row) => (
            <Thread
              key={row.id}
              {...actions}
              scope={scope}
              root={row}
              expanded={
                expanded[row.id] ??
                (target.currentData?.root.id === row.id &&
                  !!target.currentData.target.parentCommentId)
              }
              toggle={() =>
                setExpanded((entries) => ({
                  ...entries,
                  [row.id]: !(
                    entries[row.id] ??
                    !!(
                      target.currentData?.root.id === row.id &&
                      target.currentData.target.parentCommentId
                    )
                  ),
                }))
              }
              drafts={drafts.filter((draft) => draft.root === row.id)}
              target={targetComment}
              targetRow={target.currentData?.target}
            />
          ))}
          {commentPage?.hasNext && (
            <button type="button" onClick={loadMoreComments}>
              {t("consumer.common.loadMore")}
            </button>
          )}
        </div>
        <form onSubmit={submit}>
          {(reply || edit) && (
            <div className="fr-comment-context">
              <span>
                {reply
                  ? t("notifications.replying", {
                      name:
                        reply.username || reply.authorNickname || reply.author,
                    })
                  : t("notifications.edit")}
              </span>
              <button
                type="button"
                onClick={reset}
                aria-label={t("chat.cancel")}
              >
                <X size={16} />
              </button>
            </div>
          )}
          <input
            ref={input}
            value={text}
            maxLength={500}
            onChange={typing}
            placeholder={t("consumer.comments.placeholder")}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={!!options.length}
            aria-controls={
              options.length ? "comment-mention-options" : undefined
            }
            aria-activedescendant={
              options.length ? "comment-mention-" + highlight : undefined
            }
            onKeyDown={(event) => {
              if (!options.length) return;
              if (event.key === "Escape") {
                setToken(null);
                event.stopPropagation();
              }
              if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                event.preventDefault();
                setHighlight(
                  (value) =>
                    (value +
                      (event.key === "ArrowDown" ? 1 : options.length - 1)) %
                    options.length,
                );
              }
              if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                event.preventDefault();
                choose(options[highlight] ?? options[0]);
              }
            }}
          />
          <button disabled={busy || sending}>
            {t("consumer.comments.send")}
          </button>
          {options.length > 0 && (
            <div
              id="comment-mention-options"
              className="fr-mention-options"
              role="listbox"
            >
              {options.map((person, index) => (
                <button
                  type="button"
                  key={person.id}
                  id={"comment-mention-" + index}
                  role="option"
                  aria-selected={index === highlight}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => choose(person)}
                >
                  @{person.username}
                </button>
              ))}
            </div>
          )}
        </form>
      </section>
    </div>
  );
}
