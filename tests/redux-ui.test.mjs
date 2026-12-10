import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { createServer } from "vite";
import { act, createElement, Fragment } from "react";
import { Provider } from "react-redux";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";

test("consumer interactions preserve media, shared auth guard and upload behavior", async () => {
  const dom = new JSDOM(
    "<!doctype html><html><body><div id='root'></div></body></html>",
    { url: "http://localhost/" },
  );
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.localStorage = dom.window.localStorage;
  globalThis.sessionStorage = dom.window.sessionStorage;
  globalThis.Event = dom.window.Event;
  globalThis.HTMLElement = dom.window.HTMLElement;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  process.env.VITE_API_BASE_URL = "http://ui.test";
  localStorage.setItem("flashreel-admin-lang", "en");
  dom.window.HTMLMediaElement.prototype.play = () => Promise.resolve();
  dom.window.HTMLMediaElement.prototype.pause = () => {};
  let finishLike,
    finishUpload,
    finishAdminCheck,
    playbackRequests = 0,
    commentRequests = 0,
    commentPosts = 0,
    uploads = 0;
  const originalFormData = globalThis.FormData;
  const originalCreateObjectURL = URL.createObjectURL;
  const originalRevokeObjectURL = URL.revokeObjectURL;
  const item = {
    id: "v1",
    title: "Test video",
    authorId: "author",
    authorNickname: "Author",
    videoUrl: "https://media.test/original?sig=1",
    coverUrl: "https://media.test/cover?sig=1",
    likeCount: 1,
    viewCount: 2,
    commentCount: 0,
    liked: false,
    followingAuthor: false,
  };
  const json = (result) =>
    new Response(JSON.stringify({ code: 1000, result }), {
      headers: { "Content-Type": "application/json" },
    });
  globalThis.fetch = async (url, init) => {
    const path = new URL(url).pathname;
    if (path === "/auth/admin/session") {
      if (init.headers.Authorization === "Bearer access") {
        return new Promise((resolve) => {
          finishAdminCheck = () => resolve(json({ authorized: true }));
        });
      }
      return new Response(JSON.stringify({ code: 1007, message: "Forbidden" }), {
        status: 403,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (path.endsWith("/like"))
      return new Promise((resolve) => {
        finishLike = resolve;
      });
    if (path.endsWith("/playback")) {
      playbackRequests++;
      return json({
        ...item,
        videoUrl:
          playbackRequests === 1
            ? item.videoUrl
            : `https://media.test/new?sig=${playbackRequests}`,
      });
    }
    if (path.endsWith("/comments/cursor")) {
      commentRequests++;
      return commentRequests === 1
        ? json({ data: [], nextCursor: null, hasNext: false })
        : new Response(
            JSON.stringify({ code: 1006, message: "Comment refresh failed" }),
            { status: 500, headers: { "Content-Type": "application/json" } },
          );
    }
    if (path.endsWith("/comments") && init.method === "POST") {
      commentPosts++;
      return json({ id: "c1", authorId: "viewer", content: "Hello" });
    }
    if (path === "/videos" && init.method === "POST") {
      uploads++;
      assert.equal(init.body.get("title"), "My upload");
      assert.equal(init.body.get("videoFile").name, "clip.mp4");
      return new Promise((resolve) => {
        finishUpload = () => resolve(json({ ...item, id: "uploaded" }));
      });
    }
    return json({ data: [item], nextCursor: null, hasNext: false });
  };
  const server = await createServer({
    configFile: false,
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, hmr: false, ws: false },
    appType: "custom",
  });
  let store, root;
  try {
    const { createRoot } = await import("react-dom/client");
    const { createAppStore } = await server.ssrLoadModule("/src/store.ts");
    const { tokenStore } = await server.ssrLoadModule(
      "/src/auth/tokenStore.ts",
    );
    const { default: Feed } = await server.ssrLoadModule(
      "/src/features/consumer/components/Feed.jsx",
    );
    await server.ssrLoadModule("/src/i18n.js");
    store = createAppStore();
    tokenStore.setTokens("access", "refresh");
    root = createRoot(document.getElementById("root"));
    await act(async () => {
      root.render(
        createElement(
          Provider,
          { store },
          createElement(
            MemoryRouter,
            null,
            createElement(Feed, { user: { id: "viewer" }, requireUser() {} }),
          ),
        ),
      );
      await new Promise((resolve) => setTimeout(resolve, 30));
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30));
    });
    const player = document.querySelector("video");
    const like = document.querySelector('button[aria-label="Like"]');
    assert.ok(player);
    assert.ok(like);
    assert.equal(commentRequests, 0);
    assert.equal(player.getAttribute("src"), item.videoUrl);
    await act(async () => {
      like.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }));
    });
    assert.equal(like.disabled, true);
    assert.equal(
      like.querySelector("svg").getAttribute("fill"),
      "currentColor",
    );
    await act(async () => {
      finishLike(json({ videoId: "v1", liked: true, likeCount: 2 }));
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    assert.equal(like.disabled, false);
    assert.equal(
      like.querySelector("svg").getAttribute("fill"),
      "currentColor",
    );
    assert.equal(document.querySelector("video"), player);
    assert.equal(player.getAttribute("src"), item.videoUrl);

    const openComments = document.querySelector(
      'button[aria-label="Comments"]',
    );
    await act(async () => {
      openComments.click();
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    const input = document.querySelector(
      'input[placeholder="Add a comment..."]',
    );
    assert.ok(input);
    await act(async () => {
      Object.getOwnPropertyDescriptor(
        dom.window.HTMLInputElement.prototype,
        "value",
      ).set.call(input, "Hello");
      input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    });
    await act(async () => {
      input
        .closest("form")
        .dispatchEvent(
          new dom.window.Event("submit", { bubbles: true, cancelable: true }),
        );
      await new Promise((resolve) => setTimeout(resolve, 30));
    });
    assert.equal(commentPosts, 1);
    assert.equal(input.value, "");
    assert.equal(player.getAttribute("src"), item.videoUrl);
    assert.ok(commentRequests >= 2);
    player.currentTime = 12;
    await act(async () => {
      player.dispatchEvent(new dom.window.Event("error"));
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    assert.match(player.getAttribute("src"), /^https:\/\/media\.test\/new/);
    await act(async () => {
      player.dispatchEvent(new dom.window.Event("loadedmetadata"));
    });
    assert.equal(player.currentTime, 12);
    assert.equal(commentPosts, 1);
    const previousUrl = player.getAttribute("src");
    const previousRequests = playbackRequests;
    await act(async () => {
      root.render(null);
    });
    await act(async () => {
      root.render(
        createElement(
          Provider,
          { store },
          createElement(
            MemoryRouter,
            null,
            createElement(Feed, { user: { id: "viewer" }, requireUser() {} }),
          ),
        ),
      );
      await new Promise((resolve) => setTimeout(resolve, 30));
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30));
    });
    assert.ok(playbackRequests > previousRequests);
    assert.notEqual(
      document.querySelector("video").getAttribute("src"),
      previousUrl,
    );

    const { useAuth } = await server.ssrLoadModule("/src/auth.jsx");
    const { userChanged } = await server.ssrLoadModule(
      "/src/auth/authSlice.ts",
    );
    const { default: ProtectedRoute } = await server.ssrLoadModule(
      "/src/features/admin/components/ProtectedRoute.jsx",
    );
    let latestAuth;
    function AuthProbe() {
      latestAuth = useAuth();
      return createElement("p", null, latestAuth.user?.username || "protected");
    }
    await act(async () => {
      root.render(
        createElement(
          Provider,
          { store },
          createElement(
            MemoryRouter,
            { key: "admin", initialEntries: ["/admin"] },
            createElement(
              Routes,
              null,
              createElement(Route, {
                path: "/admin",
                element: createElement(
                  ProtectedRoute,
                  null,
                  createElement(AuthProbe),
                ),
              }),
              createElement(Route, {
                path: "/admin/login",
                element: createElement("p", null, "admin login"),
              }),
            ),
          ),
        ),
      );
    });
    assert.equal(latestAuth, undefined);
    assert.match(document.body.textContent, /Checking access/);
    await act(async () => {
      finishAdminCheck();
      await new Promise((resolve) => setTimeout(resolve, 30));
    });
    const firstAuth = latestAuth;
    await act(async () => {
      store.dispatch(
        userChanged({
          id: "viewer",
          username: "viewer",
          email: "viewer@example.com",
        }),
      );
    });
    assert.equal(latestAuth.login, firstAuth.login);
    assert.equal(latestAuth.loginWithGoogleCode, firstAuth.loginWithGoogleCode);
    assert.equal(document.body.textContent, "viewer");
    await act(async () => {
      tokenStore.setTokens("customer-access", "customer-refresh");
      await new Promise((resolve) => setTimeout(resolve, 30));
    });
    assert.equal(document.body.textContent, "admin login");
    assert.equal(tokenStore.getToken(), "customer-access");
    await act(async () => {
      tokenStore.clear();
    });
    assert.equal(document.body.textContent, "admin login");
    const previousCommentRequests = commentRequests;
    await act(async () => {
      root.render(
        createElement(
          Provider,
          { store },
          createElement(
            MemoryRouter,
            { key: "guest" },
            createElement(Feed, { user: null, requireUser() {} }),
          ),
        ),
      );
      await new Promise((resolve) => setTimeout(resolve, 30));
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30));
    });
    await act(async () => {
      document.querySelector('button[aria-label="Comments"]').click();
    });
    assert.equal(commentRequests, previousCommentRequests);
    assert.ok(document.body.textContent.includes("Log in to view comments."));

    const { default: Upload } = await server.ssrLoadModule(
      "/src/features/consumer/components/Upload.jsx",
    );
    const { default: UploadStatus } = await server.ssrLoadModule(
      "/src/features/consumer/components/UploadStatus.jsx",
    );
    globalThis.FormData = dom.window.FormData;
    URL.createObjectURL = () => "blob:preview";
    URL.revokeObjectURL = () => {};
    await act(async () => {
      tokenStore.setTokens("access-2", "refresh-2");
      store.dispatch(
        userChanged({
          id: "viewer",
          username: "viewer",
          email: "viewer@example.com",
        }),
      );
      root.render(
        createElement(
          Provider,
          { store },
          createElement(
            MemoryRouter,
            { key: "upload", initialEntries: ["/upload"] },
            createElement(
              Fragment,
              null,
              createElement(
                Routes,
                null,
                createElement(Route, {
                  path: "/upload",
                  element: createElement(Upload),
                }),
                createElement(Route, {
                  path: "/my-videos",
                  element: createElement(
                    Link,
                    { to: "/other" },
                    "my videos route",
                  ),
                }),
                createElement(Route, {
                  path: "/other",
                  element: createElement(
                    "p",
                    { id: "other-route" },
                    "other route",
                  ),
                }),
              ),
              createElement(UploadStatus),
            ),
          ),
        ),
      );
    });
    const fileInput = document.querySelector('input[type="file"]');
    const titleInput = document.querySelector('input[maxlength="60"]');
    Object.defineProperty(fileInput, "files", {
      configurable: true,
      value: [
        new dom.window.File(["video"], "clip.mp4", { type: "video/mp4" }),
      ],
    });
    await act(async () => {
      fileInput.dispatchEvent(
        new dom.window.Event("change", { bubbles: true }),
      );
      Object.getOwnPropertyDescriptor(
        dom.window.HTMLInputElement.prototype,
        "value",
      ).set.call(titleInput, "My upload");
      titleInput.dispatchEvent(
        new dom.window.Event("input", { bubbles: true }),
      );
    });
    await act(async () => {
      titleInput
        .closest("form")
        .dispatchEvent(
          new dom.window.Event("submit", { bubbles: true, cancelable: true }),
        );
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    assert.equal(uploads, 1);
    assert.match(document.body.textContent, /my videos route/);
    assert.equal(store.getState().consumerUpload.status, "uploading");
    assert.match(
      document.querySelector(".fr-upload-status").textContent,
      /Uploading video/,
    );
    await act(async () => document.querySelector('a[href="/other"]').click());
    assert.equal(
      document.getElementById("other-route").textContent,
      "other route",
    );
    assert.equal(store.getState().consumerUpload.status, "uploading");
    await act(async () => {
      finishUpload();
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    assert.equal(store.getState().consumerUpload.status, "succeeded");
    assert.equal(
      document.getElementById("other-route").textContent,
      "other route",
    );
    assert.match(
      document.querySelector(".fr-upload-status").textContent,
      /Video submitted for review/,
    );
  } finally {
    if (root) await act(async () => root.unmount());
    if (store) {
      const { consumerRtkApi } = await server.ssrLoadModule(
        "/src/features/consumer/services/consumerRtkApi.ts",
      );
      store.dispatch(consumerRtkApi.util.resetApiState());
      store.dispose();
    }
    await server.close();
    dom.window.close();
    globalThis.FormData = originalFormData;
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
    delete process.env.VITE_API_BASE_URL;
  }
});
