import type { UserResponse } from "../../../types/api";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAppSelector } from "../../../reduxHooks";
import { useTranslation } from "react-i18next";
import { useFeedInfiniteQuery } from "../services/consumerRtkApi";
import { uniquePages, useVideoInteractions } from "./useVideoInteractions";
import usePlaybackSource from "./usePlaybackSource";
import useFeedCommentUpdates from "./useFeedCommentUpdates";

export default function useFeed({ user, requireUser }: { user: UserResponse | null; requireUser?: (path: string) => void }) {
  const { t } = useTranslation();
  const sessionVersion = useAppSelector((state) => state.auth.sessionVersion);
  const [order, setOrder] = useState("hot"),
    [index, setIndex] = useState(0),
    [comments, setComments] = useState(false),
    [text, setText] = useState(""),
    [muted, setMuted] = useState(true),
    [playing, setPlaying] = useState(true);
  const video = useRef<HTMLVideoElement>(null),
    startY = useRef(0);
  const query = useFeedInfiniteQuery({ order, sessionVersion });
  const [waitingForNext, setWaitingForNext] = useState(false);
  const items = uniquePages(query.currentData);
  const item = items[index];
  const activeId = item?.id;
  const syncThread = comments && Boolean(user?.id);
  useFeedCommentUpdates(activeId, syncThread, sessionVersion);
  const source = usePlaybackSource(activeId);
  const interaction = useVideoInteractions({
    id: activeId,
    user,
    commentsOpen: comments,
    requireUser,
    refetchPlayback: source.refetch,
  });
  const current = item
    ? {
        ...item,
        ...(source.playback?.id === item.id ? source.playback : {}),
        videoUrl: source.media?.videoUrl,
        coverUrl: source.media?.coverUrl,
        comments: interaction.comments,
      }
    : null;
  useEffect(() => {
    if (
      item &&
      query.hasNextPage &&
      !query.isFetching &&
      !query.isFetchNextPageError &&
      index >= items.length - 2
    )
      void query.fetchNextPage();
  }, [
    item?.id,
    index,
    items.length,
    query.hasNextPage,
    query.isFetching,
    query.isFetchNextPageError,
    query.fetchNextPage,
  ]);
  const move = useCallback(
    (direction: number) => {
      if (direction < 0 || index + 1 < items.length) {
        setWaitingForNext(false);
        setIndex(Math.max(0, index + direction));
      } else if (query.hasNextPage) {
        setWaitingForNext(true);
        if (!query.isFetching) void query.fetchNextPage();
      }
    },
    [
      index,
      items.length,
      query.hasNextPage,
      query.isFetching,
      query.fetchNextPage,
    ],
  );
  useEffect(() => {
    if (!waitingForNext) return;
    if (index + 1 < items.length) {
      setIndex(index + 1);
      setWaitingForNext(false);
    } else if (!query.hasNextPage || query.isFetchNextPageError) {
      setWaitingForNext(false);
    }
  }, [
    waitingForNext,
    index,
    items.length,
    query.hasNextPage,
    query.isFetchNextPageError,
  ]);
  useEffect(() => {
    setIndex(0);
    setWaitingForNext(false);
  }, [sessionVersion]);
  useEffect(() => {
    const el = video.current;
    if (el && current?.videoUrl) el.play().catch(() => setPlaying(false));
  }, [current?.id, current?.videoUrl]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") setComments(false);
      if (
        ["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName ?? "") ||
        event.defaultPrevented
      )
        return;
      if (event.key === "ArrowDown") {
        event.preventDefault();
        move(1);
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        move(-1);
      }
    };
    const vis = () => {
      if (document.hidden) {
        video.current?.pause();
        setPlaying(false);
      }
    };
    window.addEventListener("keydown", key);
    document.addEventListener("visibilitychange", vis);
    return () => {
      window.removeEventListener("keydown", key);
      document.removeEventListener("visibilitychange", vis);
    };
  }, [move]);
  function toggle() {
    if (video.current?.paused)
      video.current
        .play()
        .then(() => setPlaying(true))
        .catch(() => setPlaying(false));
    else {
      video.current?.pause();
      setPlaying(false);
    }
  }
  return {
    ...interaction,
    order,
    selectOrder: (requested: string) => {
      setOrder(requested);
      setIndex(0);
      setWaitingForNext(false);
    },
    index,
    move,
    canMoveNext: index + 1 < items.length || Boolean(query.hasNextPage),
    fetchingNext: query.isFetchingNextPage,
    comments,
    setComments,
    text,
    setText,
    loading: query.isLoading || (query.isFetching && !query.currentData),
    error: !query.currentData ? query.error?.message || "" : "",
    muted,
    setMuted,
    playing,
    setPlaying,
    video,
    startY,
    current,
    toggle,
    onPlaying: () => {
      setPlaying(true);
      interaction.onView();
    },
    onMediaError: source.onMediaError,
    onLoadedMetadata: source.onLoadedMetadata,
    retry: () => query.refetch(),
    pageError: query.isFetchNextPageError ? query.error?.message : "",
    retryPage: () => {
      if (!query.isFetching) void query.fetchNextPage();
    },
    actionError: source.mediaError
      ? t("consumer.errors.playVideo")
      : interaction.actionError ||
        (!source.media && source.error?.message) ||
        (source.playback && !source.pending && !source.media?.videoUrl
          ? t("consumer.errors.noPlayback")
          : ""),
  };
}
