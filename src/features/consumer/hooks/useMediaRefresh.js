import { useCallback } from "react";
import { useSelector, useStore } from "react-redux";
import { consumerRtkApi } from "../services/consumerRtkApi";

export default function useMediaRefresh() {
  const store = useStore();
  const sessionVersion = useSelector((state) => state.auth.sessionVersion);
  return useCallback(
    async (endpoint, id) => {
      const arg =
        endpoint === "profile"
          ? { userId: id, sessionVersion }
          : { id, sessionVersion };
      const result = store.dispatch(
        consumerRtkApi.endpoints[endpoint].initiate(arg, {
          subscribe: false,
          forceRefetch: true,
        }),
      );
      try {
        return await result.unwrap();
      } finally {
        result.unsubscribe();
      }
    },
    [store, sessionVersion],
  );
}
