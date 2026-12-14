import type {
  ChatConversation,
  ChatMessage,
} from "../src/features/consumer/components/chatTypes";
import { JSDOM } from "jsdom";
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  mergeHistory,
  mergeInbox,
  visibleReadSequence,
  withPresence,
  formatLastSeen,
} from "../src/features/consumer/components/chatUpdates.ts";

test("last seen stays relative across minute, hour and day boundaries", () => {
  const now = Date.UTC(2026, 11, 10, 10);
  const label = (elapsed: number) =>
    formatLastSeen(now - elapsed, now, "vi", "vừa xong");
  assert.equal(label(59999), "vừa xong");
  assert.equal(label(180000), "3 phút trước");
  assert.equal(label(7200000), "2 giờ trước");
  assert.equal(label(86400000), "1 ngày trước");
  assert.equal(formatLastSeen(NaN, now, "vi", "vừa xong"), null);
});

test("inbox changes only touch affected rows and keep the pagination cursor", () => {
  const row = (
    id: string,
    status = "ACCEPTED",
    updatedAt = "2026-01-01",
  ): ChatConversation => ({
    id,
    status,
    updatedAt,
    initiatedById: "peer",
    peer: { id: "peer", displayName: "Peer" },
  });
  const preserved = row("previous");
  const current = { items: [row("removed"), preserved], nextCursor: "keep" };
  const result = mergeInbox(
    current,
    [row("removed", "REJECTED"), row("new", "ACCEPTED", "2026-01-02")],
    "inbox",
    "viewer",
  );
  assert.deepEqual(
    result.items.map(({ id }) => id),
    ["new", "previous"],
  );
  assert.equal(result.items[1], preserved);
  assert.equal(result.nextCursor, "keep");
});

test("history merges new messages, patches reactions and clears recalled or hidden quotes", () => {
  const message = (
    id: string,
    sequence: number,
    fields: Partial<ChatMessage> = {},
  ): ChatMessage => ({
    id,
    sequence,
    type: "TEXT",
    senderId: "peer",
    createdAt: "2026-01-01",
    reactions: [],
    ...fields,
  });
  const recalled = message("1", 1, { content: "hello" });
  const hidden = message("2", 2, { content: "private" });
  const reply = message("3", 3, { quote: recalled });
  const secondReply = message("4", 4, { quote: hidden });
  const history = {
    items: [secondReply, reply, hidden, recalled],
    nextCursor: "old-page",
  };
  const result = mergeHistory(history, [
    { add: false, message: { ...recalled, revokedAt: "now", content: null } },
    { add: false, message: { ...hidden, hidden: true } },
    {
      add: false,
      message: {
        ...secondReply,
        reactions: [{ emoji: "❤️", userId: "viewer" }],
      },
    },
    { add: false, message: message("not-loaded", 0) },
    { add: true, message: message("5", 5) },
  ]);
  assert.deepEqual(
    result.items.map(({ id }) => id),
    ["5", "4", "3", "1"],
  );
  assert.equal(result.items[1].quote, null);
  assert.equal(result.items[2].quote, null);
  assert.equal(result.items[1].reactions[0].emoji, "❤️");
  assert.equal(result.nextCursor, "old-page");
});

test("read receipts consider the intersection of the history and the browser viewport", () => {
  const dom = new JSDOM("<div id='history'></div>");
  const root = dom.window.document.createElement("div");
  Object.defineProperties(root, {
    clientWidth: { value: 220 },
    clientHeight: { value: 500 },
  });
  root.getBoundingClientRect = () => new dom.window.DOMRect(0, 100, 220, 500);
  for (const [sequence, top, bottom] of [
    [1, 40, 100],
    [2, 350, 420],
    [3, 480, 530],
  ]) {
    const node = dom.window.document.createElement("div");
    node.dataset.incoming = String(sequence);
    node.getBoundingClientRect = () =>
      new dom.window.DOMRect(0, top, 180, bottom - top);
    root.append(node);
  }
  assert.equal(visibleReadSequence(root, { width: 200, height: 470 }), 2);
  assert.equal(visibleReadSequence(root, { width: 200, height: 550 }), 3);
  dom.window.close();
});

test("presence uses the newest authorized state", () => {
  const row: ChatConversation = {
    id: "c1",
    peer: { id: "peer", displayName: "Peer" },
    updatedAt: "2026-01-01",
    status: "ACCEPTED",
    presenceVersion: "8",
    online: false,
  };
  assert.equal(withPresence(row, { version: "7", online: true }), row);
  assert.equal(withPresence(row, { version: "9", online: true }).online, true);
  assert.equal(
    withPresence({ ...row, blocked: true }, { version: "9", online: true })
      .online,
    false,
  );
});
