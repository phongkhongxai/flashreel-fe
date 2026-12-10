import { consumerRtkApi } from "./consumerRtkApi";
import type { CommentResponse } from "../../../types/api";

type Scope = { id: string; sessionVersion: number };
export type ThreadComment = CommentResponse & {
  username?: string;
  parentCommentId?: string | null;
  replyToCommentId?: string | null;
  replyToUsername?: string;
  replyCount?: number;
  likeCount?: number;
  liked?: boolean;
  mentions?: { id: string; username: string }[];
  deleted?: boolean;
  clientMutationId?: string;
};
type Cursor = { data: ThreadComment[]; nextCursor: string | null };
type Body = {
  content: string;
  parentCommentId?: string;
  replyToCommentId?: string;
  mentionedUserIds?: string[];
  clientMutationId?: string;
};
const path = (id: string) => "/videos/" + encodeURIComponent(id) + "/comments";

export const threadApi = consumerRtkApi.injectEndpoints({
  endpoints: (build) => ({
    replies: build.infiniteQuery<
      Cursor,
      Scope & { root: string },
      string | null
    >({
      infiniteQueryOptions: {
        initialPageParam: null,
        getNextPageParam: (page) => page.nextCursor ?? undefined,
      },
      query: ({ queryArg: { id, root, sessionVersion }, pageParam }) => ({
        path: path(id) + "/" + encodeURIComponent(root) + "/replies",
        sessionVersion,
        options: { query: { cursor: pageParam } },
      }),
      providesTags: (_data, _error, { id }) => [{ type: "Thread", id }],
    }),
    commentThread: build.query<
      { root: ThreadComment; target: ThreadComment },
      Scope & { target: string }
    >({
      query: ({ id, target, sessionVersion }) => ({
        path: path(id) + "/" + encodeURIComponent(target) + "/thread",
        sessionVersion,
      }),
      providesTags: (_data, _error, { id }) => [{ type: "Thread", id }],
    }),
    mentionUsers: build.query<
      { id: string; username: string; nickname: string }[],
      Scope & { prefix: string }
    >({
      query: ({ id, prefix, sessionVersion }) => ({
        path: path(id) + "/mention-users",
        sessionVersion,
        options: { query: { prefix } },
      }),
    }),
    replyComment: build.mutation<
      ThreadComment,
      Scope & { root: string; body: Body; optimistic: ThreadComment }
    >({
      query: ({ id, sessionVersion, body }) => ({
        path: path(id),
        sessionVersion,
        options: { method: "POST", body },
      }),
      invalidatesTags: (_data, error, { id }) =>
        error
          ? []
          : [
              { type: "Thread", id },
              { type: "Comments", id },
              { type: "Video", id },
            ],
      async onQueryStarted(
        { id, root, sessionVersion, optimistic },
        { dispatch, queryFulfilled },
      ) {
        const key = { id, root, sessionVersion };
        dispatch(
          threadApi.util.updateQueryData("replies", key, (draft) => {
            draft.pages[0]?.data.unshift(optimistic);
          }),
        );
        try {
          const { data } = await queryFulfilled;
          dispatch(
            threadApi.util.updateQueryData("replies", key, (draft) => {
              for (const page of draft.pages) {
                const index = page.data.findIndex(
                  (row) => row.id === optimistic.id,
                );
                if (index !== -1) page.data[index] = data;
              }
            }),
          );
        } catch {
          dispatch(
            threadApi.util.updateQueryData("replies", key, (draft) => {
              for (const page of draft.pages)
                page.data = page.data.filter((row) => row.id !== optimistic.id);
            }),
          );
        }
      },
    }),
    editThreadComment: build.mutation<
      ThreadComment,
      Scope & { commentId: string; body: Body }
    >({
      query: ({ id, sessionVersion, commentId, body }) => ({
        path: path(id) + "/" + encodeURIComponent(commentId),
        sessionVersion,
        options: { method: "PATCH", body },
      }),
      invalidatesTags: (_data, error, { id }) =>
        error
          ? []
          : [
              { type: "Thread", id },
              { type: "Comments", id },
            ],
    }),
    likeThreadComment: build.mutation<
      { liked: boolean; likeCount: number },
      Scope & { commentId: string; liked: boolean }
    >({
      query: ({ id, sessionVersion, commentId, liked }) => ({
        path: path(id) + "/" + encodeURIComponent(commentId) + "/like",
        sessionVersion,
        options: { method: liked ? "PUT" : "DELETE" },
      }),
      invalidatesTags: (_data, error, { id }) =>
        error
          ? []
          : [
              { type: "Thread", id },
              { type: "Comments", id },
            ],
    }),
  }),
});
