self.addEventListener("push", (event) => {
  const data = event.data?.json();
  if (!data || !/^[0-9a-f-]{36}$/i.test(data.conversationId)) return;
  event.waitUntil(self.registration.showNotification("FlashReel", {
    body: data.request === "true" ? "New message request" : "New message",
    tag: "chat-" + data.conversationId,
    data: { path: "/messages/" + data.conversationId },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data.path, self.location.origin);
  event.waitUntil(self.clients.matchAll({ type: "window" }).then(async (clients) => {
    const client = clients.find((candidate) => new URL(candidate.url).origin === target.origin);
    if (client) {
      await client.navigate(target.href);
      await client.focus();
    } else await self.clients.openWindow(target.href);
  }));
});

