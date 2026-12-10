import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import usePlaybackSource from "./usePlaybackSource";
import { useVideoInteractions } from "./useVideoInteractions";

export default function usePublicVideo(id, user, targetComment) {
  const { t } = useTranslation();
  const [commentsOpen, setCommentsOpen] = useState(Boolean(targetComment)),
    [text, setText] = useState("");
  const source = usePlaybackSource(id);
  const interaction = useVideoInteractions({
    id,
    user,
    commentsOpen,
    refetchPlayback: source.refetch,
  });
  useEffect(() => {
    setCommentsOpen(Boolean(targetComment));
    setText("");
  }, [id, targetComment]);
  useEffect(() => {
    const close = (event) => {
      if (event.key === "Escape") setCommentsOpen(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  const video = source.playback
    ? {
        ...source.playback,
        videoUrl: source.media?.videoUrl,
        coverUrl: source.media?.coverUrl,
        comments: interaction.comments,
      }
    : null;
  return {
    video,
    loading: source.pending,
    error: source.mediaError
      ? t("consumer.errors.playVideo")
      : (!source.media && source.error?.message) ||
        (!source.pending && video && !video.videoUrl
          ? t("consumer.errors.noPlayback")
          : ""),
    commentsOpen,
    setCommentsOpen,
    text,
    setText,
    ...interaction,
    page: interaction.commentPage,
    onPlaying: interaction.onView,
    onMediaError: source.onMediaError,
    onLoadedMetadata: source.onLoadedMetadata,
    retry: source.retry,
  };
}
