import type {
  ChatConversation,
  ChatMessage,
  ChatMessageChange,
  ChatPage,
  ChatPresence,
} from "./chatTypes";

export function mergeInbox(
  current: ChatPage<ChatConversation>,
  conversations: ChatConversation[],
  box: string,
  userId: string,
) {
  const found = new Map(current.items.map((row) => [row.id, row]));
  for (const row of conversations) {
    const belongs =
      box === "inbox"
        ? row.status === "ACCEPTED"
        : row.status === "PENDING" &&
          (row.initiatedById === userId) === (box === "sent");
    if (belongs) found.set(row.id, row);
    else found.delete(row.id);
  }
  const items = [...found.values()].sort(
    (a, b) =>
      Date.parse(b.updatedAt) - Date.parse(a.updatedAt) ||
      b.id.localeCompare(a.id),
  );
  return { ...current, items };
}

export function mergeHistory(
  current: ChatPage<ChatMessage>,
  changes: ChatMessageChange[],
) {
  const items = new Map(current.items.map((message) => [message.id, message]));
  const removedQuotes = new Set();
  for (const { message, add } of changes) {
    if (message.hidden || message.revokedAt) removedQuotes.add(message.id);
    if (message.hidden) items.delete(message.id);
    else if (add || items.has(message.id)) items.set(message.id, message);
  }
  return {
    ...current,
    items: [...items.values()]
      .map((message) =>
        message.quote && removedQuotes.has(message.quote.id)
          ? { ...message, quote: null }
          : message,
      )
      .sort((a, b) => b.sequence - a.sequence),
  };
}

export function withPresence(row: ChatConversation, live?: ChatPresence) {
  if (
    !row ||
    !live ||
    row.blocked ||
    row.status !== "ACCEPTED" ||
    BigInt(live.version || 0) < BigInt(row.presenceVersion || 0)
  )
    return row;
  return { ...row, online: live.online, lastSeen: live.lastSeen };
}

export function visibleReadSequence(
  root: HTMLElement,
  viewport: { height: number; width: number },
) {
  const bounds = root.getBoundingClientRect();
  const top = Math.max(bounds.top + root.clientTop, 0);
  const bottom = Math.min(
    bounds.top + root.clientTop + root.clientHeight,
    viewport.height,
  );
  const left = Math.max(bounds.left + root.clientLeft, 0);
  const right = Math.min(
    bounds.left + root.clientLeft + root.clientWidth,
    viewport.width,
  );
  let sequence = 0;
  for (const node of root.querySelectorAll<HTMLElement>("[data-incoming]")) {
    const rect = node.getBoundingClientRect();
    if (
      Math.min(rect.bottom, bottom) > Math.max(rect.top, top) &&
      Math.min(rect.right, right) > Math.max(rect.left, left)
    )
      sequence = Math.max(sequence, Number(node.dataset.incoming));
  }
  return sequence;
}

export function formatLastSeen(
  timestamp: number,
  now: number,
  locale: string | undefined,
  justNow: string,
) {
  if (!Number.isFinite(timestamp)) return null;
  const minutes = Math.floor((now - timestamp) / 60000);
  if (minutes < 1) return justNow;
  const formatter = new Intl.RelativeTimeFormat(locale);
  if (minutes < 60) return formatter.format(-minutes, "minute");
  if (minutes < 1440)
    return formatter.format(-Math.floor(minutes / 60), "hour");
  return formatter.format(-Math.floor(minutes / 1440), "day");
}
