import { request } from "../../../services/httpClient";
import { tokenStore } from "../../../auth/tokenStore";

const sending = new Set();

function transaction(mode, action) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("flashreel-chat", 2);
    open.onupgradeneeded = () => {
      const store = open.result.objectStoreNames.contains("outbox")
        ? open.transaction.objectStore("outbox")
        : open.result.createObjectStore("outbox", { keyPath: ["userId", "clientMessageId"] });
      store.createIndex("account", "userId");
    };
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction("outbox", mode);
      const result = action(tx.objectStore("outbox"));
      tx.oncomplete = () => { db.close(); resolve(result?.result); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    };
  });
}

export const saveChatDraft = (row) => transaction("readwrite", (store) => store.put(row));
export const readChatOutbox = async (userId) => (
  await transaction("readonly", (store) => store.index("account").getAll(userId))
).sort((left, right) => (left.queuedAt || 0) - (right.queuedAt || 0));

export async function deliverChatDraft(row, generation) {
  const key = [row.userId, row.clientMessageId];
  const sendKey = key.join("/");
  if (generation !== tokenStore.getGeneration() || sending.has(sendKey)) return false;
  sending.add(sendKey);
  const path = "/chat/conversations/" + row.conversationId;
  try {
    const pending = await transaction("readonly", (store) => store.get(key));
    if (!pending) return true;
    if (generation !== tokenStore.getGeneration()) return false;
    let type = row.type;
    if (row.file) {
      const data = new FormData();
      data.append("file", row.file);
      const attachment = await request(path + "/attachments/" + row.clientMessageId, { method: "PUT", body: data });
      type = attachment.contentType.startsWith("image/") ? "IMAGE" : "VIDEO";
    }
    if (generation !== tokenStore.getGeneration()) return false;
    await request(path + "/messages", {
      method: "POST",
      body: { clientMessageId: row.clientMessageId, type, content: row.content, videoId: row.videoId,
        attachmentId: row.file ? row.clientMessageId : undefined, replyToMessageId: row.replyToMessageId },
    });
    await transaction("readwrite", (store) => store.delete(key));
    return true;
  } catch (error) {
    await transaction("readwrite", (store) => {
      const existing = store.get(key);
      existing.onsuccess = () => {
        if (existing.result) store.put({
          ...existing.result, failed: true, error: error.message,
          permanent: error.status >= 400 && error.status < 500 && error.status !== 429,
        });
      };
    });
    return false;
  } finally {
    sending.delete(sendKey);
  }
}

export async function flushChatOutbox(userId, generation) {
  const rows = await readChatOutbox(userId);
  if (!rows.length || generation !== tokenStore.getGeneration()) return;
  await request("/chat/conversations");
  for (const row of rows) {
    if (!row.permanent && Date.now() - (row.queuedAt || 0) > 5000) await deliverChatDraft(row, generation);
  }
}

