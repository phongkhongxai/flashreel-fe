import { request } from "../../../services/httpClient";

export async function enableChatNotifications(userId: string) {
  if (!("serviceWorker" in navigator) || !("PushManager" in window))
    throw new Error("Push notifications are unavailable");
  if (await Notification.requestPermission() !== "granted") return false;
  return registerChatNotifications(userId);
}

async function registerChatNotifications(userId: string) {
  const { publicKey } = await request<{ publicKey: string }>("/chat/push");
  if (!publicKey) throw new Error("Push notifications are unavailable");
  await navigator.serviceWorker.register("/chat-push.js");
  const worker = await navigator.serviceWorker.ready;
  const bytes = Uint8Array.from(atob(publicKey.replaceAll("-", "+").replaceAll("_", "/")), (byte) => byte.charCodeAt(0));
  const subscription = await worker.pushManager.getSubscription() ??
    await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes });
  const info = subscription.toJSON();
  const { id } = await request<{ id: string }>("/chat/push/devices", { method: "PUT", body: { kind: "WEB", endpoint: info.endpoint, keys: info.keys } });
  const key = "flashreel-chat-push-" + userId;
  const old = localStorage.getItem(key);
  if (old && old !== id) await request("/chat/push/devices/" + old, { method: "DELETE" });
  localStorage.setItem(key, id);
  return true;
}

export async function refreshChatNotifications(userId: string) {
  if ("Notification" in window && "serviceWorker" in navigator &&
      Notification.permission === "granted" && localStorage.getItem("flashreel-chat-push-" + userId))
    await registerChatNotifications(userId);
}

export async function removeChatNotifications(userId?: string) {
  if (!userId) return;
  const key = "flashreel-chat-push-" + userId;
  const id = localStorage.getItem(key);
  if (!id) return;
  const worker = await navigator.serviceWorker?.getRegistration();
  if (worker) {
    const current = await worker.pushManager.getSubscription();
    await current?.unsubscribe();
  }
  await request("/chat/push/devices/" + id, { method: "DELETE" });
  localStorage.removeItem(key);
}

