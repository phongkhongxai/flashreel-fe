import { useState } from "react";
import { useAppSelector } from "../../../reduxHooks";
import { useMyVideosInfiniteQuery } from "../services/consumerRtkApi";
import { uniquePages } from "./useVideoInteractions";
export default function useMyVideos() {
  const [filter, setFilter] = useState("ALL");
  const { sessionVersion, isAuthenticated } = useAppSelector(
    (state) => state.auth,
  );
  const query = useMyVideosInfiniteQuery(
    { status: filter, sessionVersion },
    { skip: !isAuthenticated },
  );
  return {
    items: uniquePages(query.currentData),
    filter,
    setFilter,
    page: { hasNext: Boolean(query.hasNextPage) },
    loading: query.isLoading || (query.isFetching && !query.currentData),
    loadingMore: query.isFetchingNextPage,
    retry: () =>
      query.isFetchNextPageError ? query.fetchNextPage() : query.refetch(),
    error: query.error?.message || "",
    loadMore: () => {
      if (query.hasNextPage && !query.isFetchingNextPage) query.fetchNextPage();
    },
  };
}
