/// <reference lib="webworker" />

const worker = globalThis as unknown as ServiceWorkerGlobalScope;

worker.addEventListener("push", (event) => {
  const data = event.data?.json();
  if (!data || !/^[0-9a-f-]{36}$/i.test(data.conversationId)) return;
  event.waitUntil(worker.registration.showNotification("FlashReel", {
    body: data.request === "true" ? "New message request" : "New message",
    tag: "chat-" + data.conversationId,
    data: { path: "/messages/" + data.conversationId },
  }));
});

worker.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data.path, worker.location.origin);
  event.waitUntil(worker.clients.matchAll({ type: "window" }).then(async (clients) => {
    const client = clients.find((candidate) => new URL(candidate.url).origin === target.origin);
    if (client) {
      await client.navigate(target.href);
      await client.focus();
    } else await worker.clients.openWindow(target.href);
  }));
});

