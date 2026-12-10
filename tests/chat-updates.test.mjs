import assert from "node:assert/strict";
import { test } from "node:test";
import {
  mergeHistory,
  mergeInbox,
  visibleReadSequence,
  withPresence,
  formatLastSeen,
} from "../src/features/consumer/components/chatUpdates.js";

test("last seen stays relative across minute, hour and day boundaries", () => {
  const now = Date.UTC(2026, 11, 10, 10);
  const label = (elapsed) =>
    formatLastSeen(now - elapsed, now, "vi", "vừa xong");
  assert.equal(label(59999), "vừa xong");
  assert.equal(label(180000), "3 phút trước");
  assert.equal(label(7200000), "2 giờ trước");
  assert.equal(label(86400000), "1 ngày trước");
  assert.equal(formatLastSeen(NaN, now, "vi", "vừa xong"), null);
});

test("inbox changes only touch affected rows and keep the pagination cursor", () => {
  const row = (id, status = "ACCEPTED", updatedAt = "2026-01-01") => ({
    id,
    status,
    updatedAt,
    initiatedById: "peer",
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
  const recalled = { id: "1", sequence: 1, content: "hello" };
  const hidden = { id: "2", sequence: 2, content: "private" };
  const reply = { id: "3", sequence: 3, quote: { id: "1" } };
  const secondReply = { id: "4", sequence: 4, quote: { id: "2" } };
  const history = {
    items: [secondReply, reply, hidden, recalled],
    nextCursor: "old-page",
  };
  const result = mergeHistory(history, [
    { add: false, message: { ...recalled, revokedAt: "now", content: null } },
    { add: false, message: { ...hidden, hidden: true } },
    { add: false, message: { ...secondReply, reactions: [{ emoji: "❤️" }] } },
    { add: false, message: { id: "not-loaded", sequence: 0, reactions: [] } },
    { add: true, message: { id: "5", sequence: 5 } },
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
  const node = (sequence, top, bottom) => ({
    dataset: { incoming: String(sequence) },
    getBoundingClientRect: () => ({ left: 0, right: 180, top, bottom }),
  });
  const root = {
    clientTop: 0,
    clientLeft: 0,
    clientWidth: 220,
    clientHeight: 500,
    getBoundingClientRect: () => ({ left: 0, top: 100 }),
    querySelectorAll: () => [
      node(1, 40, 100),
      node(2, 350, 420),
      node(3, 480, 530),
    ],
  };
  assert.equal(visibleReadSequence(root, { width: 200, height: 470 }), 2);
  assert.equal(visibleReadSequence(root, { width: 200, height: 550 }), 3);
});

test("presence uses the newest authorized state", () => {
  const row = { status: "ACCEPTED", presenceVersion: "8", online: false };
  assert.equal(withPresence(row, { version: "7", online: true }), row);
  assert.equal(withPresence(row, { version: "9", online: true }).online, true);
  assert.equal(
    withPresence({ ...row, blocked: true }, { version: "9", online: true })
      .online,
    false,
  );
});
