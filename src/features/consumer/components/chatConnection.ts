import type { ChatPresence } from "./chatTypes";

export type ChatFrame =
  | { type: "ready" | "change" }
  | { type: "typing"; conversationId: string }
  | (ChatPresence & { type: "presence" });
import { useCallback, useEffect, useRef, useState } from "react";
import { request } from "../../../services/httpClient";
import { API_BASE_URL } from "../../../config/env";
import { tokenStore } from "../../../auth/tokenStore";
import { flushChatOutbox } from "./chatOutbox";
import { refreshChatNotifications } from "./chatPush";

export function useChatConnection(
  userId: string | null | undefined,
  enabled: boolean,
) {
  const socket = useRef<WebSocket>(null);
  const readySocket = useRef<WebSocket>(null);
  const events = useRef(new EventTarget()).current;
  const [badge, setBadge] = useState<{ userId: string | null; unread: number }>(
    { userId: null, unread: 0 },
  );
  useEffect(() => {
    if (!userId || !enabled) return;
    const accountId = userId;
    let stopped = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let ready = false;
    let connecting = false;
    let flushing = false;
    const generation = tokenStore.getGeneration();
    async function catchUp() {
      if (stopped || flushing || document.hidden) return;
      flushing = true;
      try {
        await flushChatOutbox(accountId, generation);
      } catch {
        /* Drafts remain queued when storage or the network is unavailable. */
      } finally {
        flushing = false;
      }
    }
    async function updateBadge() {
      try {
        const result = await request<{ unread: number }>("/chat/badge");
        if (!stopped) setBadge({ userId: accountId, unread: result.unread });
      } catch {
        /* The next reconnect or poll retries the badge. */
      }
    }
    const beat = () => {
      if (ready && socket.current?.readyState === WebSocket.OPEN)
        socket.current.send(
          JSON.stringify({ type: "heartbeat", foreground: !document.hidden }),
        );
    };
    async function connect() {
      clearTimeout(retry);
      if (stopped || socket.current || connecting) return;
      connecting = true;
      try {
        const { ticket } = await request<{ ticket: string }>(
          "/chat/ws-ticket",
          { method: "POST" },
        );
        if (stopped) return;
        const url = new URL(
          API_BASE_URL.replace(/\/$/, "") + "/chat/ws",
          location.href,
        );
        url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
        const ws = new WebSocket(url);
        socket.current = ws;
        ws.onopen = () => ws.send(JSON.stringify({ type: "auth", ticket }));
        ws.onmessage = ({ data }) => {
          if (stopped) return;
          const frame: ChatFrame = JSON.parse(data);
          if (frame.type === "ready") {
            ready = true;
            readySocket.current = ws;
            beat();
            void catchUp();
          }
          if (frame.type === "ready" || frame.type === "change")
            void updateBadge();
          events.dispatchEvent(new CustomEvent("frame", { detail: frame }));
        };
        ws.onclose = () => {
          ready = false;
          if (readySocket.current === ws) readySocket.current = null;
          if (socket.current === ws) socket.current = null;
          if (!stopped) retry = setTimeout(connect, 3000);
        };
      } catch {
        if (!stopped) retry = setTimeout(connect, 10000);
      } finally {
        connecting = false;
      }
    }
    const online = () => {
      if (!socket.current) void connect();
      void catchUp();
    };
    const visible = () => {
      beat();
      void catchUp();
    };
    const poll = setInterval(() => {
      if (!document.hidden) {
        void updateBadge();
        void catchUp();
      }
    }, 30000);
    const heartbeat = setInterval(beat, 25000);
    window.addEventListener("online", online);
    document.addEventListener("visibilitychange", visible);
    void updateBadge();
    void connect();
    void refreshChatNotifications(userId).catch(() => {});
    return () => {
      stopped = true;
      clearInterval(poll);
      clearInterval(heartbeat);
      clearTimeout(retry);
      window.removeEventListener("online", online);
      document.removeEventListener("visibilitychange", visible);
      socket.current?.close();
      socket.current = null;
      readySocket.current = null;
    };
  }, [events, userId, enabled]);
  const sendTyping = useCallback((conversationId?: string) => {
    const current = readySocket.current;
    if (conversationId && current?.readyState === WebSocket.OPEN) {
      current.send(JSON.stringify({ type: "typing", conversationId }));
    }
  }, []);
  return {
    sendTyping,
    events,
    unread: badge.userId === userId ? badge.unread : 0,
  };
}
