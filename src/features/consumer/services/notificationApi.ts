import { consumerRtkApi } from "./consumerRtkApi";

type Scope = { sessionVersion: number };
export type Destination = {
  type: "chat" | "profile" | "own-video" | "reel";
  id: string;
  authorId?: string;
  commentId?: string;
  thumbnail?: string;
};
export type Entry = {
  id: string;
  kind: string;
  content: string | null;
  createdAt: string;
  readAt: string | null;
  actor: {
    id: string;
    nickname: string;
    username: string;
    avatarUrl: string | null;
  } | null;
  destination: Destination | null;
  unavailable: boolean;
};
type NotificationPage = {
  data: Entry[];
  nextCursor: string | null;
  hasNext: boolean;
};

export const notificationApi = consumerRtkApi.injectEndpoints({
  endpoints: (build) => ({
    notifications: build.infiniteQuery<
      NotificationPage,
      Scope & { category: string },
      string | null
    >({
      infiniteQueryOptions: {
        initialPageParam: null,
        getNextPageParam: (page) => page.nextCursor ?? undefined,
      },
      query: ({ queryArg, pageParam }) => ({
        path: "/notifications",
        sessionVersion: queryArg.sessionVersion,
        options: { query: { category: queryArg.category, cursor: pageParam } },
      }),
      providesTags: ["Notifications"],
    }),
    notificationBadge: build.query<{ count: number }, Scope>({
      query: ({ sessionVersion }) => ({
        path: "/notifications/unread-count",
        sessionVersion,
      }),
      providesTags: ["Notifications"],
    }),
    readNotification: build.mutation<
      {
        readAt: string;
        destination: Destination | null;
        unavailable?: boolean;
      },
      Scope & { id?: string; unread?: boolean }
    >({
      query: ({ id, sessionVersion }) => ({
        path: id
          ? "/notifications/" + encodeURIComponent(id) + "/read"
          : "/notifications/read-all",
        sessionVersion,
        options: { method: "PATCH" },
      }),
      invalidatesTags: ["Notifications"],
      async onQueryStarted(
        { id, unread, sessionVersion },
        { dispatch, getState, queryFulfilled },
      ) {
        const now = new Date().toISOString();
        const args = notificationApi.util.selectCachedArgsForQuery(
          getState(),
          "notifications",
        );
        const changes = args
          .filter((arg) => arg.sessionVersion === sessionVersion)
          .map((arg) =>
            dispatch(
              notificationApi.util.updateQueryData(
                "notifications",
                arg,
                (data) => {
                  for (const page of data.pages)
                    for (const row of page.data)
                      if (!row.readAt && (!id || row.id === id))
                        row.readAt = now;
                },
              ),
            ),
          );
        const badge = dispatch(
          notificationApi.util.updateQueryData(
            "notificationBadge",
            { sessionVersion },
            (data) => {
              data.count = id
                ? Math.max(0, data.count - Number(Boolean(unread)))
                : 0;
            },
          ),
        );
        try {
          await queryFulfilled;
        } catch {
          for (const change of changes) change.undo();
          badge.undo();
          dispatch(notificationApi.util.invalidateTags(["Notifications"]));
        }
      },
    }),
  }),
});
