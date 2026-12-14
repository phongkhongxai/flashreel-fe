import type { UserResponse } from "../../../types/api";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import usePlaybackSource from "./usePlaybackSource";
import { useVideoInteractions } from "./useVideoInteractions";

export default function usePublicVideo(
  id: string | undefined,
  user: UserResponse | null,
  targetComment: string | null,
  ownerView = false,
  keepCommentsOpen = false,
) {
  const { t } = useTranslation();
  const [commentsOpen, setCommentsOpen] = useState(Boolean(targetComment));
  const [draft, setDraft] = useState({ id, targetComment, text: "" });
  const text =
    draft.id === id && draft.targetComment === targetComment ? draft.text : "";
  const setText = (value: string) =>
    setDraft((current) =>
      current.id === id && current.targetComment === targetComment
        ? { ...current, text: value }
        : current,
    );
  const source = usePlaybackSource(id);
  const stream = source.playback?.streamUrl;
  const canInteract = Boolean(
    source.playback && (ownerView ? stream : stream !== null),
  );
  const interaction = useVideoInteractions({
    id,
    user,
    commentsOpen: commentsOpen && canInteract,
    refetchPlayback: source.refetch,
  });
  useEffect(() => {
    if (!keepCommentsOpen || targetComment)
      setCommentsOpen(Boolean(targetComment));
    setDraft({ id, targetComment, text: "" });
  }, [id, targetComment, keepCommentsOpen]);
  useEffect(() => {
    const close = (event: KeyboardEvent) => {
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
    canInteract,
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
