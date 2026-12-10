import { consumerRtkApi } from "../../consumer/services/consumerRtkApi";

export const adminSessionApi = consumerRtkApi.injectEndpoints({
  endpoints: (build) => ({
    adminSession: build.query<
      { authorized: boolean },
      { sessionVersion: number; route: string; revision: number }
    >({
      query: ({ sessionVersion }) => ({
        path: "/auth/admin/session",
        sessionVersion,
      }),
      keepUnusedDataFor: 0,
    }),
  }),
});
