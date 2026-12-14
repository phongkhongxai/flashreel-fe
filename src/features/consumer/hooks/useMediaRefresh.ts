import { useCallback } from "react";
import { useAppSelector, useAppStore } from "../../../reduxHooks";
import { consumerRtkApi } from "../services/consumerRtkApi";

export default function useMediaRefresh() {
  const store = useAppStore();
  const sessionVersion = useAppSelector((state) => state.auth.sessionVersion);
  return useCallback(
    async (endpoint: "profile" | "playback" | "video", id: string) => {
      const options = { subscribe: false, forceRefetch: true };
      const endpoints = consumerRtkApi.endpoints;
      if (endpoint === "profile") {
        const result = store.dispatch(
          endpoints.profile.initiate({ userId: id, sessionVersion }, options),
        );
        try {
          return (await result.unwrap()).avatarUrl;
        } finally {
          result.unsubscribe();
        }
      }
      const arg = { id, sessionVersion };
      const result =
        endpoint === "playback"
          ? store.dispatch(endpoints.playback.initiate(arg, options))
          : store.dispatch(endpoints.video.initiate(arg, options));
      try {
        const video = await result.unwrap();
        if (endpoint === "playback")
          return "authorAvatar" in video ? video.authorAvatar : undefined;
        return video.coverUrl;
      } finally {
        result.unsubscribe();
      }
    },
    [store, sessionVersion],
  );
}
