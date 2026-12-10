import { useRef, useState } from "react";
import { useSelector, useStore } from "react-redux";
import { useTranslation } from "react-i18next";
import {
  useCommentsInfiniteQuery,
  useLikeMutation,
  useFollowMutation,
  useAddCommentMutation,
  useDeleteCommentMutation,
  useRecordViewMutation,
  patchVideos,
} from "../services/consumerRtkApi";
import { trackViewOnce } from "../utils/trackViewOnce";
import { tokenStore } from "../../../auth/tokenStore";

export function uniquePages(data) {
  const seen = new Set();
  return (data?.pages || [])
    .flatMap((page) => page.data)
    .filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
}

export function useVideoInteractions({
  id,
  user,
  commentsOpen,
  requireUser,
  refetchPlayback,
}) {
  const { t } = useTranslation();
  const sessionVersion = useSelector((state) => state.auth.sessionVersion);
  const store = useStore();
  const commentsQuery = useCommentsInfiniteQuery(
    { id, sessionVersion },
    { skip: !id || !user || !commentsOpen, refetchOnMountOrArgChange: true },
  );
  const [like] = useLikeMutation();
  const [follow] = useFollowMutation();
  const [addComment] = useAddCommentMutation();
  const [deleteComment] = useDeleteCommentMutation();
  const [recordView] = useRecordViewMutation();
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [localCommentError, setCommentError] = useState("");
  const lock = useRef(false);
  const viewed = useRef(new Set());
  const comments = uniquePages(commentsQuery.currentData).map((c) => ({
    ...c,
    id: c.id,
    authorId: c.authorId,
    author: c.authorNickname || "FlashReel",
    authorAvatar: c.authorAvatar,
    text: c.content,
    own: c.authorId === user?.id,
  }));
  async function run(action, comment = false) {
    if (!user) {
      requireUser?.("/");
      return false;
    }
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    setActionError("");
    setCommentError("");
    try {
      await action();
      return true;
    } catch (error) {
      const message = error?.message || t("consumer.errors.action");
      if (comment) setCommentError(message);
      else setActionError(message);
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return {
    comments,
    busy,
    actionError,
    commentError:
      !user && commentsOpen
        ? t("consumer.comments.loginRequired")
        : localCommentError || commentsQuery.error?.message || "",
    commentPage: { hasNext: Boolean(commentsQuery.hasNextPage) },
    loadMoreComments: () => {
      if (commentsQuery.hasNextPage && !commentsQuery.isFetchingNextPage)
        commentsQuery.fetchNextPage();
    },
    onLike: (video, liked = !video.liked) =>
      run(() =>
        like({ id: video.id, liked, sessionVersion }).unwrap(),
      ),
    onFollow: (video) =>
      run(() =>
        follow({
          userId: video.authorId,
          following: !video.followed,
          sessionVersion,
        }).unwrap(),
      ),
    onAddComment: (content, mentionedUserIds) =>
      run(() => addComment({ id, content, mentionedUserIds, sessionVersion }).unwrap(), true),
    onDeleteComment: (commentId) =>
      run(
        () => deleteComment({ id, commentId, sessionVersion }).unwrap(),
        true,
      ),
    onView: () => {
      if (!id) return;
      trackViewOnce(id, viewed.current, {
        recordView: () => recordView({ id, sessionVersion }).unwrap(),
        playback: async () => {
          const result = await refetchPlayback();
          return result.data;
        },
      })
        .then((views) => {
          if (
            views === undefined ||
            sessionVersion !== tokenStore.getGeneration()
          )
            return;
          patchVideos(store.dispatch, store.getState, (video) => {
            if (video.id === id) {
              video.views = Math.max(video.views || 0, views);
              video.viewCount = video.views;
            }
          });
        })
        .catch(() => {});
    },
  };
}
