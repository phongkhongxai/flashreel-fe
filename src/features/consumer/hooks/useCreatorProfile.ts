import { requestErrorDetails } from "../../../utils/requestError";
import { useRef, useState } from "react";
import { useAppSelector } from "../../../reduxHooks";
import { useTranslation } from "react-i18next";
import {
  useProfileQuery,
  useUserVideosInfiniteQuery,
  useFollowStatusQuery,
  useFollowMutation,
} from "../services/consumerRtkApi";
import { uniquePages } from "./useVideoInteractions";

export default function useCreatorProfile(userId: string | undefined, viewerId?: string) {
  const { t } = useTranslation();
  const { sessionVersion, isAuthenticated } = useAppSelector(
    (state) => state.auth,
  );
  const profileQuery = useProfileQuery(
    { userId: userId ?? "", sessionVersion },
    { skip: !userId || !isAuthenticated },
  );
  const videoQuery = useUserVideosInfiniteQuery(
    { userId: userId ?? "", sessionVersion },
    { skip: !userId || !isAuthenticated },
  );
  const followQuery = useFollowStatusQuery(
    { userId: userId ?? "", sessionVersion },
    { skip: !userId || !isAuthenticated || viewerId === userId },
  );
  const [follow] = useFollowMutation();
  const [followingBusy, setFollowingBusy] = useState(false),
    [followError, setFollowError] = useState("");
  const lock = useRef(false);
  async function toggleFollow() {
    if (!userId || lock.current || followQuery.currentData?.following === undefined)
      return;
    lock.current = true;
    setFollowingBusy(true);
    setFollowError("");
    try {
      await follow({
        userId,
        following: !followQuery.currentData.following,
        sessionVersion,
      }).unwrap();
    } catch (error) {
      setFollowError(requestErrorDetails(error).message || t("consumer.errors.follow"));
    } finally {
      lock.current = false;
      setFollowingBusy(false);
    }
  }
  return {
    profile: profileQuery.currentData,
    items: uniquePages(videoQuery.currentData),
    page: {
      hasNext: Boolean(videoQuery.hasNextPage),
      nextCursor: videoQuery.currentData?.pages.at(-1)?.nextCursor,
    },
    loading:
      profileQuery.isLoading ||
      (profileQuery.isFetching && !profileQuery.currentData),
    videosLoading:
      videoQuery.isLoading ||
      (videoQuery.isFetching && !videoQuery.currentData),
    loadingMore: videoQuery.isFetchingNextPage,
    error: profileQuery.error?.message || "",
    videoError: videoQuery.error?.message || "",
    following: followQuery.currentData?.following ?? null,
    followingBusy,
    followError: followError || followQuery.error?.message || "",
    loadMore: () => {
      if (videoQuery.hasNextPage && !videoQuery.isFetchingNextPage)
        videoQuery.fetchNextPage();
    },
    toggleFollow,
    retry: () => {
      profileQuery.refetch();
      videoQuery.refetch();
      if (viewerId !== userId) followQuery.refetch();
    },
  };
}
