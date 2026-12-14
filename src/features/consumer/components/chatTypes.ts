export type ChatMessage = {
  id: string;
  clientMessageId?: string;
  senderId: string;
  sequence: number;
  type: "TEXT" | "REEL" | "IMAGE" | "VIDEO";
  content?: string | null;
  attachmentId?: string | null;
  createdAt: string;
  revokedAt?: string | null;
  hidden?: boolean;
  quote?: Pick<ChatMessage, "id" | "type" | "content"> | null;
  reactions: { userId: string; emoji: string }[];
  reel?: {
    id: string;
    authorId: string;
    title: string;
    thumbnail?: string;
    coverUrl?: string | null;
  } | null;
};

export type ChatPresence = {
  conversationId?: string;
  online: boolean;
  lastSeen?: string | null;
  version?: string;
};

export type ChatConversation = {
  id: string;
  peer: {
    id: string;
    displayName?: string | null;
    nickname?: string | null;
    username?: string;
  } | null;
  status: string;
  updatedAt: string;
  initiatedById?: string;
  muted?: boolean;
  blocked?: boolean;
  blockedByMe?: boolean;
  peerReadSeq?: number | null;
  unreadCount?: number;
  lastMessage?: ChatMessage | null;
  online?: boolean;
  lastSeen?: string | null;
  presenceVersion?: string;
};

export type ChatPage<T> = {
  items: T[];
  nextCursor?: string | null;
  cursor?: string;
};
export type ChatMessageChange = { message: ChatMessage; add?: boolean };
export type ChatSync = {
  reset?: boolean;
  conversations?: ChatConversation[];
  messages?: ChatMessageChange[];
  reloadHistory?: boolean;
  items?: unknown[];
  cursor?: string;
  hasMore?: boolean;
};

export type ChatDraft = {
  userId: string;
  clientMessageId: string;
  conversationId: string;
  queuedAt: number;
  type: ChatMessage["type"];
  file?: File;
  content?: string;
  videoId?: string;
  replyToMessageId?: string;
  failed?: boolean;
  permanent?: boolean;
  error?: string;
};
