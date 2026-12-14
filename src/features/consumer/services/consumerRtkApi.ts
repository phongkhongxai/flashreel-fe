import { createApi } from "@reduxjs/toolkit/query/react";
import type { BaseQueryFn } from "@reduxjs/toolkit/query";
import { request } from "../../../services/httpClient";
import type { RequestOptions } from "../../../services/httpClient";
import { tokenStore } from "../../../auth/tokenStore";
import type {
  ApiError,
  CursorPage,
  VideoResponse,
  VideoPlaybackResponse,
  CommentResponse,
  UserResponse,
} from "../../../types/api";

type Scope = { sessionVersion: number };
type VideoArg = Scope & { id: string };
type Page<T> = CursorPage<T>;
export type ConsumerVideo<T extends VideoResponse | VideoPlaybackResponse = VideoResponse> = T & {
  author: string;
  likes: number;
  views: number;
  liked: boolean;
  followed: boolean;
  color: string;
  reason: string;
  comments: never[];
  commentCount: number;
};
type QueryRequest = {
  path: string;
  options?: RequestOptions;
  sessionVersion: number;
};
type QueryError = { status?: number; code?: number; message: string };

export function mapVideo<T extends VideoResponse | VideoPlaybackResponse>(
  v: T,
): ConsumerVideo<T> {
  const playback = v as VideoPlaybackResponse;
  return {
    ...v,
    author: v.authorNickname || "FlashReel",
    likes: v.likeCount || 0,
    views: v.viewCount || 0,
    liked: !!playback.liked,
    followed: !!playback.followingAuthor,
    color: "#92545c",
    reason: (v as VideoResponse).rejectReason || "",
    comments: [],
    commentCount: v.commentCount || 0,
  };
}
const enc = encodeURIComponent;
const baseQuery: BaseQueryFn<QueryRequest, unknown, QueryError> = async ({
  path,
  options,
  sessionVersion,
}) => {
  try {
    if (sessionVersion !== tokenStore.getGeneration())
      return { error: { message: "Session changed" } };
    const data = await request(path, options);
    if (sessionVersion !== tokenStore.getGeneration())
      return { error: { message: "Session changed" } };
    return { data: data === undefined ? null : data };
  } catch (caught) {
    const error = caught as ApiError;
    return {
      error: {
        ...(error.status !== undefined && { status: error.status }),
        ...(error.code !== undefined && { code: error.code }),
        message: error.message || "Request failed",
      },
    };
  }
};

const nextPage = (lastPage: Page<unknown>) =>
  lastPage.hasNext && lastPage.nextCursor ? lastPage.nextCursor : undefined;
const infiniteOptions = {
  initialPageParam: null as string | null,
  getNextPageParam: nextPage,
};
const listTags = (
  _result: { pages: Page<ConsumerVideo>[] } | undefined,
  type: "Feed" | "MyVideos" | "UserVideos",
  id: string,
) => [{ type, id }];

export const consumerRtkApi = createApi({
  reducerPath: "consumerApi",
  baseQuery,
  tagTypes: [
    "Feed",
    "MyVideos",
    "UserVideos",
    "Video",
    "Comments",
    "Profile",
    "Follow",
    "Notifications",
    "Thread",
    "SearchReel",
  ],
  keepUnusedDataFor: 60,
  endpoints: (build) => ({
    chatSettings: build.query<{ privacy: string }, Scope>({
      query: ({ sessionVersion }) => ({
        path: "/chat/settings",
        sessionVersion,
      }),
    }),
    feed: build.infiniteQuery<
      Page<ConsumerVideo>,
      Scope & { order: string },
      string | null
    >({
      infiniteQueryOptions: infiniteOptions,
      query: ({ queryArg, pageParam }) => ({
        path:
          queryArg.order === "hot"
            ? "/videos/feed/cursor"
            : "/videos/latest/cursor",
        options: { auth: false, query: { cursor: pageParam, size: 10 } },
        sessionVersion: queryArg.sessionVersion,
      }),
      transformResponse: (page: Page<VideoResponse>) => ({
        ...page,
        data: page.data.map(mapVideo),
      }),
      providesTags: (result, _error, arg) =>
        listTags(result, "Feed", arg.order),
    }),
    myVideos: build.infiniteQuery<
      Page<ConsumerVideo>,
      Scope & { status: string },
      string | null
    >({
      infiniteQueryOptions: infiniteOptions,
      query: ({ queryArg, pageParam }) => ({
        path: "/videos/my/cursor",
        options: {
          query: {
            status: queryArg.status === "ALL" ? undefined : queryArg.status,
            cursor: pageParam,
            size: 20,
          },
        },
        sessionVersion: queryArg.sessionVersion,
      }),
      transformResponse: (page: Page<VideoResponse>) => ({
        ...page,
        data: page.data.map(mapVideo),
      }),
      providesTags: (result) => listTags(result, "MyVideos", "LIST"),
    }),
    userVideos: build.infiniteQuery<
      Page<ConsumerVideo>,
      Scope & { userId: string },
      string | null
    >({
      infiniteQueryOptions: infiniteOptions,
      query: ({ queryArg, pageParam }) => ({
        path: `/videos/users/${enc(queryArg.userId)}/cursor`,
        options: { auth: false, query: { cursor: pageParam, size: 18 } },
        sessionVersion: queryArg.sessionVersion,
      }),
      transformResponse: (page: Page<VideoResponse>) => ({
        ...page,
        data: page.data.map(mapVideo),
      }),
      providesTags: (result, _error, arg) =>
        listTags(result, "UserVideos", arg.userId),
    }),
    comments: build.infiniteQuery<
      Page<CommentResponse>,
      VideoArg,
      string | null
    >({
      infiniteQueryOptions: infiniteOptions,
      query: ({ queryArg, pageParam }) => ({
        path: `/videos/${enc(queryArg.id)}/comments/cursor`,
        options: { query: { cursor: pageParam, size: 20, threaded: true } },
        sessionVersion: queryArg.sessionVersion,
      }),
      providesTags: (_result, _error, arg) => [
        { type: "Comments", id: arg.id },
      ],
    }),
    playback: build.query<ConsumerVideo<VideoPlaybackResponse>, VideoArg>({
      query: (arg) => ({
        path: `/videos/${enc(arg.id)}/playback`,
        sessionVersion: arg.sessionVersion,
      }),
      transformResponse: (video: VideoPlaybackResponse) => mapVideo(video),
      providesTags: (_result, _error, arg) => [{ type: "Video", id: arg.id }],
    }),
    video: build.query<ConsumerVideo, VideoArg>({
      query: (arg) => ({
        path: `/videos/${enc(arg.id)}`,
        sessionVersion: arg.sessionVersion,
      }),
      transformResponse: (video: VideoResponse) => mapVideo(video),
      providesTags: (_result, _error, arg) => [{ type: "Video", id: arg.id }],
    }),
    profile: build.query<UserResponse, Scope & { userId: string }>({
      query: (arg) => ({
        path: `/users/${enc(arg.userId)}`,
        sessionVersion: arg.sessionVersion,
      }),
      providesTags: (_result, _error, arg) => [
        { type: "Profile", id: arg.userId },
      ],
    }),
    myProfile: build.query<UserResponse, Scope>({
      query: (arg) => ({
        path: "/users/me/profile",
        sessionVersion: arg.sessionVersion,
      }),
      providesTags: [{ type: "Profile", id: "ME" }],
    }),
    followStatus: build.query<
      { following: boolean },
      Scope & { userId: string }
    >({
      query: (arg) => ({
        path: `/users/${enc(arg.userId)}/follow`,
        sessionVersion: arg.sessionVersion,
      }),
      providesTags: (_result, _error, arg) => [
        { type: "Follow", id: arg.userId },
      ],
    }),
    like: build.mutation<
      { videoId: string; liked: boolean; likeCount: number },
      VideoArg & { liked: boolean }
    >({
      query: (arg) => ({
        path: `/videos/${enc(arg.id)}/like`,
        options: { method: arg.liked ? "POST" : "DELETE" },
        sessionVersion: arg.sessionVersion,
      }),
      invalidatesTags: (_result, error, arg) => error ? [] : [{ type: "SearchReel", id: arg.id }],
      async onQueryStarted(arg, { dispatch, getState, queryFulfilled }) {
        if (arg.sessionVersion !== tokenStore.getGeneration()) return;
        const key = `${arg.sessionVersion}:like:${arg.id}`;
        const pending = beginInteraction(getState, key);
        const optimistic = patchVideos(dispatch, getState, (video) => {
          if (video.id !== arg.id || video.liked === arg.liked) return;
          const count = Math.max(
            0,
            (video.likeCount ?? video.likes ?? 0) + (arg.liked ? 1 : -1),
          );
          video.liked = arg.liked;
          video.likes = video.likeCount = count;
        });
        try {
          const { data } = await queryFulfilled;
          if (
            pending.overlap ||
            arg.sessionVersion !== tokenStore.getGeneration()
          )
            return;
          patchVideos(dispatch, getState, (video) => {
            if (video.id === arg.id) {
              video.liked = data.liked;
              video.likes = data.likeCount;
              video.likeCount = data.likeCount;
            }
          });
        } catch {
          if (
            !pending.overlap &&
            arg.sessionVersion === tokenStore.getGeneration()
          )
            optimistic.forEach(({ undo }) => undo());
        } finally {
          if (
            pending.finish() &&
            arg.sessionVersion === tokenStore.getGeneration()
          )
            dispatch(consumerRtkApi.util.invalidateTags([...videoTags]));
        }
      },
    }),
    follow: build.mutation<
      void,
      Scope & { userId: string; following: boolean }
    >({
      query: (arg) => ({
        path: `/users/${enc(arg.userId)}/follow`,
        options: { method: arg.following ? "POST" : "DELETE" },
        sessionVersion: arg.sessionVersion,
      }),
      invalidatesTags: (_result, error, arg) =>
        error
          ? []
          : [
              { type: "Follow", id: arg.userId },
              { type: "Profile", id: arg.userId },
              { type: "Profile", id: "ME" },
            ],
      async onQueryStarted(arg, { dispatch, getState, queryFulfilled }) {
        if (arg.sessionVersion !== tokenStore.getGeneration()) return;
        const key = `${arg.sessionVersion}:follow:${arg.userId}`;
        const pending = beginInteraction(getState, key);
        const apply = () => [
          ...patchVideos(dispatch, getState, (video) => {
            if (video.authorId === arg.userId) {
              video.followed = arg.following;
              video.followingAuthor = arg.following;
            }
          }),
          dispatch(
            consumerRtkApi.util.updateQueryData(
              "followStatus",
              { userId: arg.userId, sessionVersion: arg.sessionVersion },
              (draft) => {
                draft.following = arg.following;
              },
            ),
          ),
        ];
        const optimistic = apply();
        try {
          await queryFulfilled;
          if (
            !pending.overlap &&
            arg.sessionVersion === tokenStore.getGeneration()
          )
            apply();
        } catch {
          if (
            !pending.overlap &&
            arg.sessionVersion === tokenStore.getGeneration()
          )
            optimistic.forEach(({ undo }) => undo());
        } finally {
          if (
            pending.finish() &&
            arg.sessionVersion === tokenStore.getGeneration()
          )
            dispatch(
              consumerRtkApi.util.invalidateTags([
                ...videoTags,
                { type: "Follow", id: arg.userId },
              ]),
            );
        }
      },
    }),
    addComment: build.mutation<CommentResponse, VideoArg & { content: string; mentionedUserIds?: string[] }>(
      {
        query: (arg) => ({
          path: `/videos/${enc(arg.id)}/comments`,
          options: { method: "POST", body: { content: arg.content, mentionedUserIds: arg.mentionedUserIds } },
          sessionVersion: arg.sessionVersion,
        }),
        invalidatesTags: (_result, error, arg) =>
          error
            ? []
            : [
                { type: "Comments", id: arg.id },
                { type: "Video", id: arg.id },
              ],
        async onQueryStarted(arg, { dispatch, getState, queryFulfilled }) {
          try {
            await queryFulfilled;
            if (arg.sessionVersion !== tokenStore.getGeneration()) return;
            patchVideos(
              dispatch,
              getState,
              (video) => {
                if (video.id === arg.id)
                  video.commentCount = (video.commentCount || 0) + 1;
              },
              true,
            );
          } catch {
            /* mutation error is reported by the caller */
          }
        },
      },
    ),
    deleteComment: build.mutation<void, VideoArg & { commentId: string }>({
      query: (arg) => ({
        path: `/videos/${enc(arg.id)}/comments/${enc(arg.commentId)}`,
        options: { method: "DELETE" },
        sessionVersion: arg.sessionVersion,
      }),
      invalidatesTags: (_result, error, arg) =>
        error
          ? []
          : [
              { type: "Comments", id: arg.id },
                { type: "Thread", id: arg.id },
              { type: "Video", id: arg.id },
            ],
      async onQueryStarted(arg, { dispatch, getState, queryFulfilled }) {
        try {
          await queryFulfilled;
          if (arg.sessionVersion !== tokenStore.getGeneration()) return;
          patchVideos(
            dispatch,
            getState,
            (video) => {
              if (video.id === arg.id)
                video.commentCount = Math.max(0, (video.commentCount || 0) - 1);
            },
            true,
          );
        } catch {
          /* mutation error is reported by the caller */
        }
      },
    }),
    recordView: build.mutation<void, VideoArg>({
      query: (arg) => ({
        path: `/videos/${enc(arg.id)}/view`,
        options: { method: "POST", auth: false, responseType: "void" },
        sessionVersion: arg.sessionVersion,
      }),
    }),
  }),
});

const videoTags = ["Feed", "MyVideos", "UserVideos", "Video"] as const;
const activeInteractions = new WeakMap<
  () => unknown,
  Map<string, { count: number; overlap: boolean }>
>();

function beginInteraction(getState: () => unknown, key: string) {
  let entries = activeInteractions.get(getState);
  if (!entries) {
    entries = new Map();
    activeInteractions.set(getState, entries);
  }
  const matching = entries.get(key) ?? { count: 0, overlap: false };
  matching.count++;
  matching.overlap ||= matching.count > 1;
  entries.set(key, matching);
  return {
    get overlap() {
      return matching.overlap;
    },
    finish() {
      if (--matching.count !== 0) return false;
      entries.delete(key);
      // Concurrent mutations can settle out of order. Reconcile with the server
      // once both finish instead of undoing a patch from a newer click.
      return matching.overlap;
    },
  };
}

// Patch every cached representation without replacing signed media URLs.
export function patchVideos(
  dispatch: any,
  getState: () => any,
  update: (video: any) => void,
  listsOnly = false,
) {
  const entries = consumerRtkApi.util.selectInvalidatedBy(getState(), [
    ...videoTags,
  ]);
  const changes: { undo: () => void }[] = [];
  for (const entry of entries) {
    if (
      !["feed", "myVideos", "userVideos", "playback", "video"].includes(
        entry.endpointName,
      )
    )
      continue;
    if (listsOnly && ["playback", "video"].includes(entry.endpointName))
      continue;
    changes.push(
      dispatch(
        consumerRtkApi.util.updateQueryData(
          entry.endpointName as any,
          entry.originalArgs,
          (draft: any) => {
            if (draft.pages)
              draft.pages.forEach((page: any) => page.data.forEach(update));
            else update(draft);
          },
        ),
      ),
    );
  }
  return changes;
}

export const {
  useFeedInfiniteQuery,
  useMyVideosInfiniteQuery,
  useUserVideosInfiniteQuery,
  useCommentsInfiniteQuery,
  usePlaybackQuery,
  useVideoQuery,
  useProfileQuery,
  useMyProfileQuery,
  useFollowStatusQuery,
  useLikeMutation,
  useFollowMutation,
  useAddCommentMutation,
  useDeleteCommentMutation,
  useRecordViewMutation,
} = consumerRtkApi;
