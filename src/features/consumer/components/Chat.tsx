import type { FormEvent, MouseEvent, SyntheticEvent } from "react";
import type { UserResponse } from "../../../types/api";
import { requestErrorDetails } from "../../../utils/requestError";
import type { ChatFrame, useChatConnection } from "./chatConnection";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { useTranslation } from "react-i18next";
import { request } from "../../../services/httpClient";
import { API_BASE_URL } from "../../../config/env";
import { enableChatNotifications } from "./chatPush";
import { tokenStore } from "../../../auth/tokenStore";
import { consumerRtkApi } from "../services/consumerRtkApi";
import { useAppSelector } from "../../../reduxHooks";
import {
  ArrowLeft,
  Bell,
  BellOff,
  Check,
  CheckCheck,
  ChevronRight,
  CircleAlert,
  Ellipsis,
  Film,
  ImagePlus,
  Inbox,
  LoaderCircle,
  MessageCircle,
  Paperclip,
  Play,
  Reply,
  Send,
  Settings2,
  ShieldBan,
  Smile,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { deliverChatDraft, readChatOutbox, saveChatDraft } from "./chatOutbox";
import "./Chat.css";
import {
  mergeInbox,
  mergeHistory,
  visibleReadSequence,
  withPresence,
  formatLastSeen,
} from "./chatUpdates";

const settingsPath = "/chat/settings";

import type {
  ChatConversation,
  ChatMessage,
  ChatPage,
  ChatSync,
  ChatPresence,
  ChatDraft,
  ChatMessageChange,
} from "./chatTypes";

export async function openDirectChat(peerId: string) {
  return request<ChatConversation>("/chat/conversations/direct", {
    method: "PUT",
    body: { peerId },
  });
}

export function useChatEnabled(userId?: string | null) {
  const sessionVersion = useAppSelector((state) => state.auth.sessionVersion);
  const settings = consumerRtkApi.useChatSettingsQuery(
    { sessionVersion },
    { skip: !userId },
  );
  return Boolean(userId && settings.currentData);
}

const displayName = (peer?: ChatConversation["peer"]) =>
  peer?.displayName || peer?.nickname || peer?.username;
const clock = (value: string, locale?: string) =>
  new Date(value).toLocaleTimeString(locale, {
    hour: "numeric",
    minute: "2-digit",
  });
const day = (value: string, locale?: string) =>
  new Date(value).toLocaleDateString(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const dayKey = (value: string | number) => new Date(value).toDateString();
const emojiChoices = ["❤️", "👍", "😂", "😮", "😢", "🔥"];

function ChatAvatar({
  name,
  online = false,
}: {
  name?: string;
  online?: boolean;
}) {
  const words = name?.trim().split(/\s+/) ?? [];
  const initials =
    words.length > 1
      ? words[0][0] + words[words.length - 1][0]
      : words[0]?.slice(0, 2);
  return (
    <span className="chat-avatar" aria-hidden="true">
      {initials?.toLocaleUpperCase() || <MessageCircle size={17} />}
      {online && <i />}
    </span>
  );
}

function LastSeen({ value, locale }: { value: string; locale?: string }) {
  const { t } = useTranslation();
  const timestamp = Date.parse(value);
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    if (!Number.isFinite(timestamp)) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    function update() {
      const time = Date.now();
      setNow(time);
      timer = setTimeout(
        update,
        60000 - (Math.max(0, time - timestamp) % 60000),
      );
    }
    update();
    return () => clearTimeout(timer);
  }, [timestamp]);

  const relative = formatLastSeen(timestamp, now, locale, t("chat.justNow"));
  return (
    relative && (
      <time dateTime={value}>{t("chat.lastSeen", { time: relative })}</time>
    )
  );
}

function ChatAttachment({
  id,
  type,
  label,
}: {
  id: string;
  type: ChatMessage["type"];
  label: string;
}) {
  const [url, setUrl] = useState("");
  const fetchUrl = useCallback(() => {
    request<{ url: string }>("/chat/attachments/" + id + "/ticket", {
      method: "POST",
    })
      .then((ticket) => setUrl(API_BASE_URL.replace(/\/$/, "") + ticket.url))
      .catch(() => setUrl(""));
  }, [id]);
  useEffect(fetchUrl, [fetchUrl]);
  if (!url)
    return (
      <button type="button" className="chat-button" onClick={fetchUrl}>
        <Paperclip size={15} />
        {label}
      </button>
    );
  return type === "IMAGE" ? (
    <img alt={label} src={url} onError={() => setUrl("")} />
  ) : (
    <video controls preload="metadata" src={url} onError={() => setUrl("")} />
  );
}

export default function Chat({
  user,
  connection,
}: {
  user: UserResponse;
  connection: ReturnType<typeof useChatConnection>;
}) {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage;
  const label = (key: string) => t("chat." + key);
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const [query] = useSearchParams();
  const peer = query.get("peer");
  const reelToShare = query.get("reel");
  const [box, setBox] = useState("inbox");
  const [inbox, setInbox] = useState<ChatPage<ChatConversation>>({ items: [] });
  const [conversation, setConversation] = useState<ChatConversation | null>(
    null,
  );
  const [messages, setMessages] = useState<ChatPage<ChatMessage>>({
    items: [],
  });
  const [outbox, setOutbox] = useState<ChatDraft[]>([]);
  const [privacy, setPrivacy] = useState("");
  const [text, setText] = useState("");
  const [reply, setReply] = useState<ChatMessage | null>(null);
  const [attachment, setAttachment] = useState<File | null>(null);
  const [pushFeedback, setPushFeedback] = useState("");
  const [loadedBox, setLoadedBox] = useState<string | null>(null);
  const [threadError, setThreadError] = useState(false);
  const [sharingTo, setSharingTo] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [typing, setTyping] = useState(false);
  const [presence, setPresence] = useState<Record<string, ChatPresence>>({});
  const cursors = useRef<{ events: string | null; read: number }>({
    events: null,
    read: 0,
  });
  const refreshRef = useRef<
    ((checkPresence?: boolean) => Promise<void>) | null
  >(null);
  const inboxItems = useRef(inbox.items);
  inboxItems.current = inbox.items;
  const historyEdits = useRef(new Map<string, ChatMessageChange>());
  const loaded = useRef(30);
  const listRef = useRef<HTMLDivElement>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const followLatest = useRef(true);
  const { sendTyping, events } = connection;
  const generation = useRef(tokenStore.getGeneration()).current;
  const path = conversationId ? "/chat/conversations/" + conversationId : null;
  const currentPath = useRef(path);
  currentPath.current = path;
  const report = useCallback(
    (e: unknown) => setError(requestErrorDetails(e).message || t("chat.error")),
    [t],
  );

  useEffect(() => {
    if (!peer) return;
    let active = true;
    openDirectChat(peer)
      .then((row) => {
        if (active) navigate("/messages/" + row.id, { replace: true });
      })
      .catch((e) => {
        if (active) {
          setThreadError(true);
          report(e);
        }
      });
    return () => {
      active = false;
    };
  }, [peer, navigate, report]);

  useEffect(() => {
    request<{ privacy: string }>(settingsPath)
      .then((data) => setPrivacy(data.privacy))
      .catch(report);
  }, [report]);

  const loadOutbox = useCallback(async () => {
    setOutbox(await readChatOutbox(user.id));
  }, [user.id]);

  const deliver = useCallback(
    async (row: ChatDraft) => {
      try {
        return await deliverChatDraft(row, generation);
      } finally {
        await loadOutbox();
      }
    },
    [loadOutbox, generation],
  );

  useEffect(() => {
    loadOutbox().catch(report);
  }, [loadOutbox, report]);

  useEffect(() => {
    const openMenu = () =>
      workspaceRef.current?.querySelector<HTMLDetailsElement>("details[open]");
    const dismiss = (event: PointerEvent) => {
      const menu = openMenu();
      if (menu && event.target instanceof Node && !menu.contains(event.target))
        menu.open = false;
    };
    const onEscape = (event: KeyboardEvent) => {
      const menu = openMenu();
      if (event.key !== "Escape" || !menu) return;
      menu.open = false;
      menu.querySelector("summary")?.focus();
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", onEscape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", onEscape);
    };
  }, []);

  useEffect(() => {
    followLatest.current = true;
    loaded.current = 30;
    cursors.current.read = 0;
    setConversation(null);
    setMessages({ items: [] });
    setReply(null);
    setText("");
    setAttachment(null);
    setThreadError(false);
    setTyping(false);
    historyEdits.current.clear();
  }, [path]);

  useEffect(() => {
    let cancelled = false;
    let queued = false;
    let running: Promise<void> | null = null;
    let recoverPresence = false;
    cursors.current.events = null;

    function applyPresence(rows: ChatPresence[]) {
      if (cancelled || !rows.length) return;
      setPresence((current) => {
        const next = { ...current };
        for (const row of rows) {
          if (!row.conversationId) continue;
          const previous = next[row.conversationId];
          if (
            !previous ||
            BigInt(row.version || 0) >= BigInt(previous.version || 0)
          )
            next[row.conversationId] = row;
        }
        return next;
      });
    }

    async function readHistory() {
      if (!path) return;
      const history = await request<ChatPage<ChatMessage>>(path + "/messages");
      while (history.nextCursor && history.items.length < loaded.current) {
        const page = await request<ChatPage<ChatMessage>>(path + "/messages", {
          query: { before: history.nextCursor },
        });
        history.items.push(...page.items);
        history.nextCursor = page.nextCursor;
      }
      if (!cancelled) {
        historyEdits.current.clear();
        setMessages(history);
      }
    }

    async function readSnapshot() {
      const list = await request<ChatPage<ChatConversation>>(
        "/chat/conversations",
        { query: { box } },
      );
      if (cancelled) return;
      setInbox(list);
      inboxItems.current = list.items;
      setLoadedBox(box);
      if (path) {
        const [thread] = await Promise.all([
          request<ChatConversation>(path),
          readHistory(),
        ]);
        if (cancelled) return;
        setConversation(thread);
        setThreadError(false);
      }
      cursors.current.events = list.cursor ?? null;
    }

    async function readChanges() {
      let more;
      do {
        const changes = await request<ChatSync>("/chat/sync", {
          query: {
            after: cursors.current.events,
            delta: "true",
            conversationId,
          },
        });
        if (cancelled) return;
        if (changes.reset) return readSnapshot();
        if (!Array.isArray(changes.conversations)) {
          if (changes.items?.length) return readSnapshot();
          return;
        }
        const conversations = changes.conversations;
        if (conversations.length) {
          setInbox((current) =>
            mergeInbox(current, conversations, box, user.id),
          );
          const thread = conversations.find((row) => row.id === conversationId);
          if (thread) setConversation(thread);
        }
        const messageChanges = changes.messages ?? [];
        if (changes.reloadHistory) await readHistory();
        else if (messageChanges.length) {
          for (const change of messageChanges)
            historyEdits.current.set(change.message.id, change);
          setMessages((current) => mergeHistory(current, messageChanges));
        }
        if (cancelled) return;
        cursors.current.events = changes.cursor ?? null;
        more = changes.hasMore;
      } while (more);
    }

    async function drain() {
      while (queued && !cancelled) {
        queued = false;
        const checkPresence = recoverPresence;
        recoverPresence = false;
        try {
          if (cursors.current.events === null) await readSnapshot();
          else await readChanges();
          if (cancelled) return;
          if (checkPresence) {
            const ids = [
              ...new Set(
                [
                  conversationId,
                  ...inboxItems.current.map((row) => row.id),
                ].filter(Boolean),
              ),
            ];
            for (
              let start = 0;
              start < ids.length && !cancelled;
              start += 100
            ) {
              const rows = await request<ChatPresence[]>("/chat/presence", {
                query: { ids: ids.slice(start, start + 100).join(",") },
              });
              applyPresence(rows);
            }
          }
          await loadOutbox();
        } catch (e) {
          if (cancelled) return;
          setLoadedBox(box);
          if (path && cursors.current.events === null) setThreadError(true);
          report(e);
        }
      }
    }

    function refresh(checkPresence = false) {
      if (cancelled) return Promise.resolve();
      recoverPresence ||= checkPresence;
      queued = true;
      running ??= drain().finally(() => {
        running = null;
        if (queued && !cancelled) void refresh();
      });
      return running;
    }

    refreshRef.current = refresh;
    let expireTyping: ReturnType<typeof setTimeout> | undefined;
    const onFrame = (event: Event) => {
      if (!(event instanceof CustomEvent)) return;
      const detail: ChatFrame = event.detail;
      if (
        detail.type === "typing" &&
        detail.conversationId === conversationId
      ) {
        setTyping(true);
        clearTimeout(expireTyping);
        expireTyping = setTimeout(() => setTyping(false), 5000);
      }
      if (detail.type === "ready") void refresh(true);
      if (detail.type === "change") void refresh();
      if (detail.type === "presence") applyPresence([detail]);
    };
    events.addEventListener("frame", onFrame);
    void refresh();
    const interval = setInterval(() => {
      if (!document.hidden) void refresh();
    }, 30000);
    const onResume = () => {
      if (!document.hidden) void refresh(true);
    };
    window.addEventListener("online", onResume);
    document.addEventListener("visibilitychange", onResume);
    return () => {
      cancelled = true;
      if (refreshRef.current === refresh) refreshRef.current = null;
      clearInterval(interval);
      clearTimeout(expireTyping);
      events.removeEventListener("frame", onFrame);
      window.removeEventListener("online", onResume);
      document.removeEventListener("visibilitychange", onResume);
    };
  }, [box, path, conversationId, user.id, report, loadOutbox, events]);

  useEffect(() => {
    if (followLatest.current && listRef.current)
      listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages, outbox]);

  useEffect(() => {
    if (
      !path ||
      conversation?.status !== "ACCEPTED" ||
      conversation.blocked ||
      !listRef.current
    )
      return;
    const root = listRef.current;
    function markVisibleRead() {
      if (document.hidden || !document.hasFocus() || root !== listRef.current)
        return;
      const highest = visibleReadSequence(root, {
        width: document.documentElement.clientWidth,
        height: document.documentElement.clientHeight,
      });
      if (highest <= cursors.current.read) return;
      cursors.current.read = highest;
      request(path + "/read", {
        method: "PUT",
        body: { sequence: highest },
      }).catch(() => {
        if (currentPath.current === path && cursors.current.read === highest)
          cursors.current.read = 0;
      });
    }
    const observer = new IntersectionObserver(markVisibleRead, { root });
    root
      .querySelectorAll("[data-incoming]")
      .forEach((element) => observer.observe(element));
    window.addEventListener("focus", markVisibleRead);
    document.addEventListener("visibilitychange", markVisibleRead);
    return () => {
      observer.disconnect();
      window.removeEventListener("focus", markVisibleRead);
      document.removeEventListener("visibilitychange", markVisibleRead);
    };
  }, [path, conversation?.status, conversation?.blocked, messages.items]);

  async function loadOlder() {
    if (!path) return;
    const older = await request<ChatPage<ChatMessage>>(path + "/messages", {
      query: { before: messages.nextCursor },
    });
    if (currentPath.current !== path) return;
    const list = listRef.current;
    const previousHeight = list?.scrollHeight ?? 0;
    const previousTop = list?.scrollTop ?? 0;
    followLatest.current = false;
    loaded.current += older.items.length;
    setMessages((current) =>
      mergeHistory(
        {
          ...older,
          items: [
            ...current.items,
            ...older.items.filter(
              (item) => !current.items.some(({ id }) => id === item.id),
            ),
          ],
        },
        [...historyEdits.current.values()].map((edit) => ({
          ...edit,
          add: false,
        })),
      ),
    );
    requestAnimationFrame(() => {
      if (list && listRef.current === list)
        list.scrollTop = previousTop + list.scrollHeight - previousHeight;
    });
  }

  async function change(url: string, method: string, body?: object) {
    const result = await request(url, { method, body });
    await refreshRef.current?.();
    return result;
  }

  async function send(
    target: string,
    type: ChatDraft["type"],
    fields: Pick<
      ChatDraft,
      "file" | "content" | "videoId" | "replyToMessageId"
    >,
  ) {
    setError("");
    const row = {
      userId: user.id,
      conversationId: target,
      clientMessageId: crypto.randomUUID(),
      type,
      queuedAt: Date.now(),
      ...fields,
    };
    await saveChatDraft(row);
    await loadOutbox();
    const sent = await deliver(row);
    if (sent) await refreshRef.current?.();
    return sent;
  }

  const run = (action: () => unknown) => () => {
    Promise.resolve().then(action).catch(report);
  };
  const thread =
    conversation && conversation.id === conversationId
      ? withPresence(conversation, presence[conversation.id])
      : null;
  const peerId = thread?.peer?.id;
  const peerName = displayName(thread?.peer) || label("message");
  const pending = thread?.status === "PENDING";
  const rejected = thread?.status === "REJECTED";
  const recipient = thread?.initiatedById !== user.id;
  const accepted = thread?.status === "ACCEPTED";
  const canSend =
    thread && !thread.blocked && (accepted || thread.status === "DRAFT");
  const preview = (
    message?: Pick<ChatMessage, "revokedAt" | "content" | "type"> | null,
  ) => {
    if (!message) return "";
    if (message.revokedAt) return label("revoked");
    return message.content || label(message.type.toLowerCase());
  };
  const apiMedia = (url: string) => API_BASE_URL.replace(/\/$/, "") + url;
  const ordered = [...messages.items].reverse();
  const queued = outbox.filter(
    (row) =>
      row.conversationId === conversationId &&
      !messages.items.some(
        (message) => message.clientMessageId === row.clientMessageId,
      ),
  );
  const rows = (loadedBox === box ? inbox.items : []).filter(
    (row) => !reelToShare || (row.status === "ACCEPTED" && !row.blocked),
  );

  async function shareWith(id: string) {
    if (sharingTo || !reelToShare) return;
    setSharingTo(id);
    try {
      if (!(await send(id, "REEL", { videoId: reelToShare })))
        setError(label("shareFailed"));
      navigate("/messages/" + id);
    } finally {
      setSharingTo(null);
    }
  }

  function submit(event: Pick<FormEvent, "preventDefault">) {
    event?.preventDefault();
    const content = text.trim();
    if (!conversationId || !canSend || (!content && !attachment)) return;
    const replyToMessageId = reply?.id;
    const file = attachment;
    const type = file
      ? file.type.startsWith("image/")
        ? "IMAGE"
        : "VIDEO"
      : "TEXT";
    followLatest.current = true;
    if (!file) setText("");
    setReply(null);
    setAttachment(null);
    send(conversationId, type, {
      content: file ? undefined : content,
      file: file ?? undefined,
      replyToMessageId,
    }).catch(report);
  }

  function addEmoji(event: MouseEvent<HTMLButtonElement>, emoji: string) {
    const input = composerRef.current;
    if (!input) return;
    const start = input.selectionStart;
    const next = text.slice(0, start) + emoji + text.slice(input.selectionEnd);
    if (next.length > 2000) return;
    setText(next);
    if (accepted) sendTyping(conversationId);
    const details = event.currentTarget.closest("details");
    if (details) details.open = false;
    requestAnimationFrame(() => {
      input.focus();
      input.setSelectionRange(start + emoji.length, start + emoji.length);
    });
  }

  function action(
    event: MouseEvent<HTMLButtonElement>,
    callback: () => unknown,
    focusComposer = false,
  ) {
    const details = event.currentTarget.closest("details");
    if (details) {
      details.open = false;
      if (!focusComposer) details.querySelector("summary")?.focus();
    }
    run(callback)();
    if (focusComposer) composerRef.current?.focus();
  }

  function positionMessageMenu(event: SyntheticEvent<HTMLDetailsElement>) {
    const menu = event.currentTarget;
    if (!menu.open || !listRef.current) return;
    const history = listRef.current.getBoundingClientRect();
    const anchor = menu.getBoundingClientRect();
    const panel = menu.querySelector(".chat-popover")?.getBoundingClientRect();
    if (!panel) return;
    const below = history.bottom - anchor.bottom;
    const above = anchor.top - history.top;
    const right = history.right - anchor.left;
    const left = anchor.right - history.left;
    menu.dataset.popupUp = String(below < panel.height + 8 && above > below);
    menu.dataset.popupAlign =
      right >= panel.width + 8 || right >= left ? "start" : "end";
  }

  const lastSeen = thread?.lastSeen;
  const online = !thread?.blocked && thread?.online;
  const requestMessage = thread?.blocked
    ? label(thread.blockedByMe ? "blockedByYou" : "chatUnavailable")
    : pending
      ? label(recipient ? "requestIncoming" : "requestWaiting")
      : rejected
        ? label("requestDeclined")
        : null;

  return (
    <section
      className="fr-chat"
      data-thread={Boolean(conversationId)}
      aria-label={label("title")}
    >
      <div className="chat-workspace" ref={workspaceRef}>
        {error && (
          <div className="chat-alert" role="alert">
            <CircleAlert size={18} />
            <span>{error}</span>
            <button
              type="button"
              className="chat-icon"
              aria-label={label("close")}
              onClick={() => setError("")}
            >
              <X size={18} />
            </button>
          </div>
        )}
        <aside className="chat-inbox">
          <header className="chat-inbox-header">
            <h1>{label(reelToShare ? "share" : "title")}</h1>
            {reelToShare ? (
              <Link
                className="chat-icon"
                to="/messages"
                aria-label={label("cancel")}
              >
                <X size={20} />
              </Link>
            ) : (
              <details className="chat-menu chat-settings" name="chat-popups">
                <summary
                  className="chat-icon"
                  aria-label={label("settings")}
                  title={label("settings")}
                >
                  <Settings2 size={20} />
                </summary>
                <div className="chat-popover">
                  <h2>{label("settings")}</h2>
                  <label htmlFor="chat-privacy">{label("privacy")}</label>
                  <select
                    id="chat-privacy"
                    value={privacy}
                    onChange={(event) => {
                      const next = event.target.value;
                      request(settingsPath, {
                        method: "PUT",
                        body: { privacy: next },
                      })
                        .then(() => setPrivacy(next))
                        .catch(report);
                    }}
                  >
                    <option value="" disabled>
                      —
                    </option>
                    <option value="EVERYONE">{label("everyone")}</option>
                    <option value="MUTUAL_FOLLOWS">{label("mutual")}</option>
                    <option value="NOBODY">{label("nobody")}</option>
                  </select>
                  <button
                    type="button"
                    className="chat-button"
                    onClick={run(async () => {
                      const enabled = await enableChatNotifications(user.id);
                      setPushFeedback(enabled ? "pushEnabled" : "pushDenied");
                    })}
                  >
                    <Bell size={17} />
                    {label("enablePush")}
                  </button>
                  {pushFeedback && <p role="status">{label(pushFeedback)}</p>}
                </div>
              </details>
            )}
          </header>
          {reelToShare ? (
            <p className="chat-share-instruction">{label("choose")}</p>
          ) : (
            <nav className="chat-tabs" aria-label={label("title")}>
              {["inbox", "requests", "sent"].map((name) => (
                <button
                  type="button"
                  key={name}
                  aria-pressed={box === name}
                  onClick={() => setBox(name)}
                >
                  {label(name)}
                </button>
              ))}
            </nav>
          )}
          <div className="chat-inbox-scroll">
            {loadedBox !== box ? (
              <div className="chat-loading" role="status">
                <LoaderCircle size={19} />
                {label("loading")}
              </div>
            ) : rows.length === 0 ? (
              <div className="chat-list-empty">
                <Inbox size={21} />
                <p>{label(reelToShare ? "shareEmpty" : box + "Empty")}</p>
              </div>
            ) : (
              <ul className="chat-conversations">
                {rows.map((row) => {
                  const unread = row.unreadCount ?? 0;
                  const name = displayName(row.peer) || label("message");
                  const last = row.lastMessage;
                  const timestamp =
                    last &&
                    (dayKey(last.createdAt) === dayKey(Date.now())
                      ? clock(last.createdAt, locale)
                      : day(last.createdAt, locale));
                  const selected = conversationId === row.id;
                  const content = (
                    <>
                      <ChatAvatar
                        name={name}
                        online={
                          withPresence(row, presence[row.id]).online &&
                          !row.blocked
                        }
                      />
                      <div className="chat-row-text">
                        <strong>{name}</strong>
                        <span>
                          {last?.senderId === user.id && !last.revokedAt
                            ? label("youPrefix") + " "
                            : ""}
                          {preview(last)}
                        </span>
                      </div>
                      <div className="chat-row-meta">
                        {last && (
                          <time dateTime={last.createdAt}>{timestamp}</time>
                        )}
                        {unread > 0 && (
                          <span
                            className="chat-unread"
                            aria-label={unread + " " + label("unread")}
                          >
                            {unread > 99 ? "99+" : unread}
                          </span>
                        )}
                        {row.muted && !unread && (
                          <BellOff size={13} aria-label={label("mute")} />
                        )}
                      </div>
                      {reelToShare &&
                        (sharingTo === row.id ? (
                          <LoaderCircle className="chat-spin" size={19} />
                        ) : (
                          <Send size={18} />
                        ))}
                    </>
                  );
                  return (
                    <li key={row.id}>
                      {reelToShare ? (
                        <button
                          type="button"
                          className="chat-conversation"
                          disabled={Boolean(sharingTo)}
                          onClick={run(() => shareWith(row.id))}
                        >
                          {content}
                        </button>
                      ) : (
                        <Link
                          className="chat-conversation"
                          to={"/messages/" + row.id}
                          aria-current={selected ? "page" : undefined}
                          data-unread={unread > 0}
                        >
                          {content}
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            {loadedBox === box && inbox.nextCursor && (
              <button
                type="button"
                className="chat-button chat-more"
                onClick={run(async () => {
                  const next = await request<ChatPage<ChatConversation>>(
                    "/chat/conversations",
                    {
                      query: { box, before: inbox.nextCursor },
                    },
                  );
                  setInbox((current) => ({
                    ...next,
                    items: [
                      ...current.items,
                      ...next.items.filter(
                        (row) => !current.items.some(({ id }) => id === row.id),
                      ),
                    ],
                  }));
                })}
              >
                {label("more")}
              </button>
            )}
          </div>
        </aside>
        {thread ? (
          <div className="chat-thread">
            <header className="chat-thread-header">
              <Link
                className="chat-icon chat-back"
                to="/messages"
                aria-label={label("backToList")}
              >
                <ArrowLeft size={21} />
              </Link>
              <ChatAvatar name={peerName} online={online} />
              <div className="chat-peer">
                <h2>{peerName}</h2>
                {typing && accepted && !thread.blocked ? (
                  <span className="chat-typing" role="status">
                    {label("typing")}
                  </span>
                ) : online ? (
                  <span className="chat-online">{label("online")}</span>
                ) : (
                  !thread.blocked &&
                  lastSeen && <LastSeen value={lastSeen} locale={locale} />
                )}
              </div>
              <details
                className="chat-menu chat-thread-menu"
                name="chat-popups"
              >
                <summary
                  className="chat-icon"
                  aria-label={label("conversationOptions")}
                  title={label("conversationOptions")}
                >
                  <Ellipsis size={22} />
                </summary>
                <div className="chat-popover chat-actions">
                  <button
                    type="button"
                    onClick={(event) =>
                      action(event, () =>
                        change(path + "/mute", "PUT", { muted: !thread.muted }),
                      )
                    }
                  >
                    {thread.muted ? <Bell size={16} /> : <BellOff size={16} />}
                    {label(thread.muted ? "unmute" : "mute")}
                  </button>
                  {peerId && (
                    <Link to={"/users/" + encodeURIComponent(peerId)}>
                      {label("viewProfile")}
                      <ChevronRight size={15} />
                    </Link>
                  )}
                  {peerId && (!thread.blocked || thread.blockedByMe) && (
                    <button
                      type="button"
                      className="chat-danger"
                      onClick={(event) =>
                        action(event, () =>
                          change(
                            "/chat/blocks/" + peerId,
                            thread.blockedByMe ? "DELETE" : "PUT",
                          ),
                        )
                      }
                    >
                      <ShieldBan size={16} />
                      {label(thread.blockedByMe ? "unblock" : "block")}
                    </button>
                  )}
                </div>
              </details>
            </header>
            {requestMessage && (
              <section className="chat-request">
                <div>
                  <strong>
                    {label(thread.blocked ? "chatPaused" : "requests")}
                  </strong>
                  <p>{requestMessage}</p>
                </div>
                {recipient && !thread.blocked && (pending || rejected) && (
                  <div className="chat-request-actions">
                    {pending && (
                      <button
                        type="button"
                        className="chat-button"
                        onClick={run(() =>
                          change(path + "/request", "PATCH", { accept: false }),
                        )}
                      >
                        {label("reject")}
                      </button>
                    )}
                    <button
                      type="button"
                      className="chat-button chat-primary"
                      onClick={run(() =>
                        change(path + "/request", "PATCH", { accept: true }),
                      )}
                    >
                      {label("accept")}
                    </button>
                  </div>
                )}
              </section>
            )}
            <div
              className="chat-history"
              ref={listRef}
              aria-label={label("history")}
              onScroll={(event) => {
                const list = event.currentTarget;
                followLatest.current =
                  list.scrollHeight - list.scrollTop - list.clientHeight < 40;
              }}
            >
              {messages.nextCursor && (
                <button
                  type="button"
                  className="chat-button chat-history-more"
                  onClick={run(loadOlder)}
                >
                  {label("olderMessages")}
                </button>
              )}
              {!ordered.length && !queued.length && (
                <div className="chat-thread-empty">
                  <MessageCircle size={27} />
                  <p>
                    {label(
                      thread.status === "DRAFT"
                        ? "startConversation"
                        : "noMessages",
                    )}
                  </p>
                </div>
              )}
              {ordered.map((message, index) => {
                const mine = message.senderId === user.id;
                const messagePath = path + "/messages/" + message.id;
                const seen =
                  mine && Number(thread.peerReadSeq) >= message.sequence;
                const newDay =
                  index === 0 ||
                  dayKey(message.createdAt) !==
                    dayKey(ordered[index - 1].createdAt);
                return (
                  <div className="chat-message-group" key={message.id}>
                    {newDay && (
                      <div className="chat-day">
                        <time dateTime={message.createdAt}>
                          {day(message.createdAt, locale)}
                        </time>
                      </div>
                    )}
                    <article
                      className="chat-message"
                      data-mine={mine}
                      data-incoming={
                        mine || message.revokedAt ? undefined : message.sequence
                      }
                    >
                      <div className="chat-message-line">
                        <div
                          className="chat-bubble"
                          data-recalled={Boolean(message.revokedAt)}
                        >
                          {message.quote && (
                            <blockquote>
                              <Reply size={14} />
                              {preview(message.quote)}
                            </blockquote>
                          )}
                          {!message.revokedAt && message.attachmentId ? (
                            <ChatAttachment
                              id={message.attachmentId}
                              type={message.type}
                              label={label(message.type.toLowerCase())}
                            />
                          ) : !message.revokedAt && message.reel ? (
                            <Link
                              className="chat-reel"
                              to={
                                "/users/" +
                                message.reel.authorId +
                                "/video/" +
                                message.reel.id
                              }
                            >
                              <span className="chat-reel-cover">
                                {message.reel.coverUrl && (
                                  <img
                                    src={apiMedia(message.reel.coverUrl)}
                                    alt=""
                                    loading="lazy"
                                  />
                                )}
                                <Play size={21} />
                              </span>
                              <span>
                                <small>{label("reel")}</small>
                                <strong>{message.reel.title}</strong>
                              </span>
                            </Link>
                          ) : (
                            <p>
                              {!message.revokedAt && message.type === "REEL"
                                ? label("reelUnavailable")
                                : preview(message)}
                            </p>
                          )}
                        </div>
                        <details
                          className="chat-menu chat-message-menu"
                          name="chat-popups"
                          onToggle={positionMessageMenu}
                        >
                          <summary
                            className="chat-icon"
                            aria-label={label("actions")}
                            title={label("actions")}
                          >
                            <Ellipsis size={18} />
                          </summary>
                          <div className="chat-popover chat-actions">
                            {!message.revokedAt && canSend && accepted && (
                              <>
                                <div
                                  className="chat-emojis"
                                  aria-label={label("reaction")}
                                >
                                  {emojiChoices.map((emoji) => {
                                    const selected = message.reactions.some(
                                      (reaction) =>
                                        reaction.emoji === emoji &&
                                        reaction.userId === user.id,
                                    );
                                    return (
                                      <button
                                        type="button"
                                        key={emoji}
                                        aria-pressed={selected}
                                        onClick={(event) =>
                                          action(event, () =>
                                            change(
                                              messagePath + "/reaction",
                                              "PUT",
                                              {
                                                emoji: selected ? null : emoji,
                                              },
                                            ),
                                          )
                                        }
                                      >
                                        {emoji}
                                      </button>
                                    );
                                  })}
                                </div>
                                <button
                                  type="button"
                                  onClick={(event) =>
                                    action(event, () => setReply(message), true)
                                  }
                                >
                                  <Reply size={16} />
                                  {label("reply")}
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={(event) =>
                                action(event, () =>
                                  change(messagePath, "DELETE"),
                                )
                              }
                            >
                              <Trash2 size={16} />
                              {label("hide")}
                            </button>
                            {mine && !message.revokedAt && (
                              <button
                                type="button"
                                className="chat-danger"
                                onClick={(event) =>
                                  action(event, () =>
                                    change(messagePath + "/revoke", "PUT"),
                                  )
                                }
                              >
                                <Undo2 size={16} />
                                {label("revoke")}
                              </button>
                            )}
                          </div>
                        </details>
                      </div>
                      <div className="chat-message-meta">
                        <time dateTime={message.createdAt}>
                          {clock(message.createdAt, locale)}
                        </time>
                        {mine && (
                          <span
                            title={label(seen ? "seen" : "delivered")}
                            aria-label={label(seen ? "seen" : "delivered")}
                            className={seen ? "chat-seen" : ""}
                          >
                            {seen ? (
                              <CheckCheck size={16} />
                            ) : (
                              <Check size={14} />
                            )}
                          </span>
                        )}
                        {message.reactions.length > 0 && (
                          <span className="chat-reactions">
                            {message.reactions.map(({ userId, emoji }) => (
                              <span key={userId}>{emoji}</span>
                            ))}
                          </span>
                        )}
                      </div>
                    </article>
                  </div>
                );
              })}
              {queued.map((row) => (
                <article
                  key={row.clientMessageId}
                  className="chat-message"
                  data-mine="true"
                >
                  <div className="chat-bubble">
                    <p>
                      {row.content ||
                        row.file?.name ||
                        label(row.type.toLowerCase())}
                    </p>
                  </div>
                  <div
                    className="chat-message-meta"
                    data-failed={Boolean(row.failed)}
                  >
                    <span title={row.error}>
                      {label(row.failed ? "failed" : "sending")}
                    </span>
                    {row.failed && (
                      <button
                        type="button"
                        className="chat-text-button"
                        onClick={run(async () => {
                          await saveChatDraft({
                            ...row,
                            failed: false,
                            error: undefined,
                          });
                          await loadOutbox();
                          if (await deliver(row)) await refreshRef.current?.();
                        })}
                      >
                        {label("retry")}
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
            {canSend && (
              <form className="chat-composer" onSubmit={submit}>
                {!accepted && (
                  <p className="chat-composer-hint">
                    {label("firstMessageHint")}
                  </p>
                )}
                {reply && (
                  <div className="chat-composer-preview">
                    <Reply size={18} />
                    <span>
                      <strong>{label("reply")}</strong>
                      <small>{preview(reply)}</small>
                    </span>
                    <button
                      type="button"
                      className="chat-icon"
                      onClick={() => setReply(null)}
                      aria-label={label("cancelReply")}
                    >
                      <X size={17} />
                    </button>
                  </div>
                )}
                {attachment && (
                  <div className="chat-composer-preview">
                    <Paperclip size={18} />
                    <span>
                      <strong>{attachment.name}</strong>
                    </span>
                    <button
                      type="button"
                      className="chat-icon"
                      onClick={() => setAttachment(null)}
                      aria-label={label("removeAttachment")}
                    >
                      <X size={17} />
                    </button>
                  </div>
                )}
                <div className="chat-composer-row">
                  {accepted && (
                    <label
                      className="chat-icon chat-file"
                      title={label("attach")}
                    >
                      <ImagePlus size={21} />
                      <input
                        type="file"
                        aria-label={label("attach")}
                        accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime"
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          event.target.value = "";
                          if (file) setAttachment(file);
                        }}
                      />
                    </label>
                  )}
                  {!attachment && (
                    <details
                      className="chat-menu chat-emoji-menu"
                      name="chat-popups"
                    >
                      <summary
                        className="chat-icon"
                        aria-label={label("emoji")}
                        title={label("emoji")}
                      >
                        <Smile size={21} />
                      </summary>
                      <div className="chat-popover chat-emojis">
                        {emojiChoices.map((emoji) => (
                          <button
                            type="button"
                            key={emoji}
                            onClick={(event) => addEmoji(event, emoji)}
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>
                    </details>
                  )}
                  <textarea
                    ref={composerRef}
                    disabled={Boolean(attachment)}
                    rows={1}
                    aria-label={label("writeMessage")}
                    placeholder={label("writeMessage")}
                    maxLength={2000}
                    value={text}
                    onChange={(event) => {
                      const value = event.target.value;
                      setText(value);
                      if (accepted && value.trim()) sendTyping(conversationId);
                    }}
                    onKeyDown={(event) => {
                      if (
                        event.key === "Enter" &&
                        !event.shiftKey &&
                        !event.nativeEvent.isComposing
                      ) {
                        if (window.matchMedia("(min-width: 768px)").matches)
                          submit(event);
                      }
                    }}
                  />
                  <button
                    type="submit"
                    className="chat-icon chat-primary chat-send"
                    disabled={!text.trim() && !attachment}
                    title={label("send")}
                    aria-label={label("send")}
                  >
                    <Send size={19} />
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : (
          <div
            className="chat-thread-placeholder"
            data-loading={Boolean(conversationId || peer)}
          >
            {(conversationId || peer) && (
              <Link
                className="chat-icon chat-back"
                to="/messages"
                aria-label={label("backToList")}
              >
                <ArrowLeft size={21} />
              </Link>
            )}
            <div className="chat-placeholder-inner">
              <span className="chat-placeholder-icon">
                {threadError ? (
                  <CircleAlert size={31} />
                ) : conversationId || peer ? (
                  <LoaderCircle className="chat-spin" size={31} />
                ) : reelToShare ? (
                  <Film size={34} />
                ) : (
                  <MessageCircle size={34} />
                )}
              </span>
              <h2>
                {label(
                  threadError
                    ? "error"
                    : conversationId || peer
                      ? "loading"
                      : reelToShare
                        ? "choose"
                        : "chooseThread",
                )}
              </h2>
              {!conversationId && !peer && !reelToShare && (
                <p>{label("chooseThreadHint")}</p>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
