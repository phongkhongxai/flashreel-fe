import type { TFunction } from "i18next";
import type { VideoReviewResponse, VideoStatus } from "../types/api";

export type ReviewVideo = {
  id: string;
  title?: string;
  titleKey?: string;
  author: string;
  authorAvatar?: string;
  email: string;
  uploadedAt: string;
  status: VideoStatus | "UNDER_REVIEW" | "DELETED";
  file: string;
  duration: string;
  views: number;
  likes: number;
  comments?: number;
  palette: string;
  videoPreviewUrl?: string;
  coverUrl?: string;
  rejectionReasonKey?: string;
  rejectionReason?: string;
};
export type ReviewMode = "review" | "preview";
import { getApiBaseUrl } from "../config/env";
import { statusToApi } from "../constants/reviewConfig";
export function mapReviewVideo(
  video: VideoReviewResponse,
  index: number,
): ReviewVideo {
  return {
    id: video.id,
    title: video.title || video.id,
    author: video.authorNickname || video.authorEmail || "",
    authorAvatar: video.authorAvatar || "",
    email: video.authorEmail || "",
    uploadedAt: video.uploadTime || "",
    status: statusToApi[video.status] || video.status,
    file: video.videoPreviewUrl || video.coverUrl || "Video",
    duration: "--:--",
    views: video.viewCount || 0,
    likes: video.likeCount || 0,
    comments: video.commentCount || 0,
    palette: ["night", "green", "rose"][index % 3],
    videoPreviewUrl: video.videoPreviewUrl,
    coverUrl: video.coverUrl,
  };
}
export function createEmptyVideo(t: TFunction): ReviewVideo {
  return {
    id: "",
    title: t("table.empty"),
    author: "",
    email: "",
    uploadedAt: "",
    status: "REVIEWING",
    file: "",
    duration: "--:--",
    views: 0,
    likes: 0,
    comments: 0,
    palette: "night",
  };
}
export function getVideoTitle(video: ReviewVideo, t: TFunction) {
  if (video.title) return video.title;
  if (video.titleKey) return t(video.titleKey);
  return video.id || "";
}
export function resolveMediaUrl(url?: string | null) {
  if (!url) return "";
  if (
    /^(https?:)?\/\//i.test(url) ||
    url.startsWith("blob:") ||
    url.startsWith("data:")
  ) {
    return url;
  }
  return new URL(
    url.replace(/^\/+/, ""),
    `${getApiBaseUrl().replace(/\/+$/, "")}/`,
  ).toString();
}
