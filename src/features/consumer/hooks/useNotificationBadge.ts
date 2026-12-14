import { useEffect } from "react";
import { useAppDispatch, useAppSelector } from "../../../reduxHooks";
import { request } from "../../../services/httpClient";
import { API_BASE_URL } from "../../../config/env";
import { notificationApi } from "../services/notificationApi";

export function useNotificationBadge(userId?: string) {
  const dispatch = useAppDispatch();
  const sessionVersion = useAppSelector((state) => state.auth.sessionVersion);
  const badge = notificationApi.useNotificationBadgeQuery(
    { sessionVersion },
    { skip: !userId },
  );
  useEffect(() => {
    if (!userId) return;
    let disposed = false;
    let socket: WebSocket | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      if (!disposed && !document.hidden)
        dispatch(notificationApi.util.invalidateTags(["Notifications"]));
    };
    async function connect() {
      try {
        const { ticket } = await request<{ ticket: string }>("/notifications/ws-ticket", {
          method: "POST",
        });
        if (disposed) return;
        const url = new URL(
          API_BASE_URL.replace(/\/$/, "") + "/notifications/ws",
          location.href,
        );
        url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
        const connection = new WebSocket(url);
        socket = connection;
        socket.onopen = () =>
          connection.send(JSON.stringify({ type: "auth", ticket }));
        socket.onmessage = refresh;
        socket.onclose = () => {
          if (!disposed) retry = setTimeout(connect, 3000);
        };
      } catch {
        if (!disposed) retry = setTimeout(connect, 10000);
      }
    }
    void connect();
    const poll = setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      disposed = true;
      clearTimeout(retry);
      clearInterval(poll);
      socket?.close();
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [dispatch, sessionVersion, userId]);
  return badge.currentData?.count ?? 0;
}
