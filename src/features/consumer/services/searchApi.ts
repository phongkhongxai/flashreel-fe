import type { CursorPage } from "../../../types/api";
import { consumerRtkApi } from "./consumerRtkApi";

export const searchCategories = [
  "reels",
  "hashtags",
  "users",
  "sounds",
] as const;
export type SearchCategory = (typeof searchCategories)[number];
export type SearchTab = "all" | SearchCategory;

export type SearchHit =
  | {
      type: "reels";
      id: string;
      title: string;
      authorId: string;
      authorUsername: string;
      authorAvatar: string | null;
      likeCount: number;
      liked: boolean;
      coverUrl: string | null;
      views: number;
    }
  | { type: "hashtags"; id: string; name: string; reelCount: number }
  | {
      type: "users";
      id: string;
      username: string;
      nickname: string;
      avatarUrl: string | null;
    }
  | { type: "sounds"; id: string; title: string; durationSeconds: number };

type SearchPage = CursorPage<SearchHit>;
type SearchScope = { q: string; sessionVersion: number };
type SearchArgs = SearchScope & {
  type: SearchCategory;
  hashtag?: string;
  soundId?: string;
};

function reelTags(items: SearchHit[] = []) {
  return items.flatMap((item) =>
    item.type === "reels" ? [{ type: "SearchReel" as const, id: item.id }] : [],
  );
}

export const searchApi = consumerRtkApi.injectEndpoints({
  endpoints: (build) => ({
    searchOverview: build.query<
      { groups: Record<SearchCategory, SearchPage> },
      SearchScope
    >({
      query: ({ q, sessionVersion }) => ({
        path: "/search",
        options: { query: { q, type: "all" } },
        sessionVersion,
      }),
      providesTags: (result) => reelTags(result?.groups.reels.data),
    }),
    searchResults: build.infiniteQuery<SearchPage, SearchArgs, string | null>({
      infiniteQueryOptions: {
        initialPageParam: null,
        getNextPageParam: (page) => page.nextCursor ?? undefined,
      },
      query: ({ queryArg: { sessionVersion, ...query }, pageParam }) => ({
        path: "/search",
        options: { query: { ...query, cursor: pageParam } },
        sessionVersion,
      }),
      providesTags: (result) =>
        reelTags(result?.pages.flatMap((page) => page.data)),
    }),
  }),
});
