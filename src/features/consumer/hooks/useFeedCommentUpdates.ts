import { useEffect, useRef } from "react";
import { useAppDispatch } from "../../../reduxHooks";
import { API_BASE_URL } from "../../../config/env";
import { consumerRtkApi } from "../services/consumerRtkApi";

export default function useFeedCommentUpdates(
  videoId: string | undefined,
  syncThread: boolean,
  sessionVersion: number,
) {
  const dispatch = useAppDispatch();
  const active = useRef({ videoId, syncThread });
  const watch = useRef<(() => void) | null>(null);

  useEffect(() => {
    active.current = { videoId, syncThread };
  }, [videoId, syncThread]);

  useEffect(() => {
    if (!API_BASE_URL) return;
    const url = new URL(
      API_BASE_URL.replace(/\/$/, "") + "/videos/comments/ws",
      window.location.href,
    );
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    let socket: WebSocket | undefined;
    let acknowledged: string | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let batch: ReturnType<typeof setTimeout> | undefined;
    let watchdog: ReturnType<typeof setTimeout> | undefined;
    let delay = 1000;

    function refresh() {
      const { videoId: id, syncThread } = active.current;
      if (!id || document.hidden) return;
      const tags: { type: "Video" | "Comments" | "Thread"; id: string }[] = [{ type: "Video", id }];
      if (syncThread)
        tags.push({ type: "Comments", id }, { type: "Thread", id });
      dispatch(consumerRtkApi.util.invalidateTags(tags));
    }

    function close() {
      const current = socket;
      socket = undefined;
      acknowledged = undefined;
      clearTimeout(retry);
      clearTimeout(batch);
      clearTimeout(watchdog);
      batch = undefined;
      current?.close();
    }

    function connect() {
      if (socket || !active.current.videoId || document.hidden) return;
      const current = new WebSocket(url);
      socket = current;
      watchdog = setTimeout(() => current.close(), 5000);
      current.onopen = () => {
        if (socket === current) sendWatch();
      };
      current.onmessage = (event) => {
        if (socket !== current) return;
        let frame;
        try {
          frame = JSON.parse(event.data);
        } catch {
          return;
        }
        const expected = active.current.videoId?.toLowerCase();
        if (!expected || frame?.videoId !== expected) return;
        if (frame.type === "watching") {
          clearTimeout(watchdog);
          acknowledged = expected;
          delay = 1000;
          refresh();
        } else if (frame.type === "change" && !batch) {
          batch = setTimeout(() => {
            batch = undefined;
            if (active.current.videoId?.toLowerCase() === expected) refresh();
          }, 80);
        }
      };
      current.onclose = () => {
        if (socket !== current) return;
        close();
        retry = setTimeout(connect, delay);
        delay = Math.min(delay * 2, 15000);
      };
    }

    function sendWatch() {
      if (document.hidden) return;
      const id = active.current.videoId;
      if (!id) {
        close();
        return;
      }
      if (!socket) {
        clearTimeout(retry);
        connect();
      } else if (socket.readyState === WebSocket.OPEN) {
        acknowledged = undefined;
        clearTimeout(watchdog);
        const current = socket;
        watchdog = setTimeout(() => current.close(), 5000);
        current.send(JSON.stringify({ type: "watch", videoId: id }));
      }
    }

    function visibility() {
      if (document.hidden) close();
      else sendWatch();
    }

    watch.current = sendWatch;
    const fallback = setInterval(() => {
      if (acknowledged !== active.current.videoId?.toLowerCase()) refresh();
    }, 15000);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("online", sendWatch);
    return () => {
      watch.current = null;
      close();
      clearInterval(fallback);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("online", sendWatch);
    };
  }, [dispatch, sessionVersion]);

  useEffect(() => {
    watch.current?.();
  }, [videoId, sessionVersion]);
}
