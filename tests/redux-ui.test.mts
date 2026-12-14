import { loadModule } from "./testSupport.mts";
import type { Root } from "react-dom/client";
import type { AppStore } from "../src/store";
import type { UserResponse } from "../src/types/api";
import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { createServer } from "vite";
import { act, createElement, Fragment, type ReactElement } from "react";
import { Provider } from "react-redux";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";

test("consumer interactions preserve media, owner reel actions, shared auth guard and upload behavior", async () => {
  const dom = new JSDOM(
    "<!doctype html><html><body><div id='root'></div></body></html>",
    { url: "http://localhost/" },
  );
  Object.assign(globalThis, {
    window: dom.window,
    document: dom.window.document,
    localStorage: dom.window.localStorage,
    sessionStorage: dom.window.sessionStorage,
    Event: dom.window.Event,
    HTMLElement: dom.window.HTMLElement,
    IS_REACT_ACT_ENVIRONMENT: true,
  });
  process.env.VITE_API_BASE_URL = "http://ui.test";
  localStorage.setItem("flashreel-admin-lang", "en");
  dom.window.HTMLMediaElement.prototype.play = () => Promise.resolve();
  dom.window.HTMLMediaElement.prototype.pause = () => {};
  const setInputValue = (input: HTMLInputElement, value: string) => {
    const setter = Object.getOwnPropertyDescriptor(
      dom.window.HTMLInputElement.prototype,
      "value",
    )?.set;
    assert.ok(setter);
    setter.call(input, value);
  };
  const submit = (input: HTMLInputElement) => {
    assert.ok(input.form);
    input.form.dispatchEvent(
      new dom.window.Event("submit", { bubbles: true, cancelable: true }),
    );
  };
  const pending: {
    like?: (response: Response) => void;
    upload?: () => void;
    adminCheck?: () => void;
  } = {};
  let playbackRequests = 0,
    commentRequests = 0,
    commentPosts = 0,
    uploads = 0;
  const originalFormData = globalThis.FormData;
  const originalCreateObjectURL = URL.createObjectURL;
  const originalRevokeObjectURL = URL.revokeObjectURL;
  const viewer: UserResponse = {
    id: "viewer",
    username: "viewer",
    email: "viewer@example.com",
    followerCount: 0,
    followingCount: 0,
    videoCount: 0,
    enabled: true,
    createdAt: "2026-01-01",
  };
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
  const json = (result: unknown) =>
    new Response(JSON.stringify({ code: 1000, result }), {
      headers: { "Content-Type": "application/json" },
    });
  globalThis.fetch = async (url, init) => {
    const path = new URL(String(url)).pathname;
    if (path === "/auth/admin/session") {
      if (new Headers(init?.headers).get("Authorization") === "Bearer access") {
        return new Promise((resolve) => {
          pending.adminCheck = () => resolve(json({ authorized: true }));
        });
      }
      return new Response(
        JSON.stringify({ code: 1007, message: "Forbidden" }),
        {
          status: 403,
          headers: { "Content-Type": "application/json" },
        },
      );
    }
    if (path.endsWith("/like"))
      return new Promise((resolve) => {
        pending.like = resolve;
      });
    if (path.endsWith("/playback")) {
      const ownerVideo = path.match(
        /^\/videos\/(owner-(approved|pending))\/playback$/,
      );
      if (ownerVideo)
        return json({
          ...item,
          id: ownerVideo[1],
          authorId: viewer.id,
          likeCount: 4,
          commentCount: 2,
          streamUrl:
            ownerVideo[2] === "approved"
              ? "/videos/owner-approved/stream"
              : null,
        });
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
      if (path.startsWith("/videos/owner-approved/"))
        return json({ data: [], nextCursor: null, hasNext: false });
      commentRequests++;
      return commentRequests === 1
        ? json({ data: [], nextCursor: null, hasNext: false })
        : new Response(
            JSON.stringify({ code: 1006, message: "Comment refresh failed" }),
            { status: 500, headers: { "Content-Type": "application/json" } },
          );
    }
    if (path.endsWith("/comments") && init?.method === "POST") {
      commentPosts++;
      return json({ id: "c1", authorId: "viewer", content: "Hello" });
    }
    if (path === "/videos" && init?.method === "POST") {
      uploads++;
      const body = init?.body;
      assert.ok(body instanceof FormData);
      assert.equal(body.get("title"), "My upload");
      const file = body.get("videoFile");
      assert.ok(file && typeof file === "object");
      assert.equal(file.name, "clip.mp4");
      return new Promise((resolve) => {
        pending.upload = () => resolve(json({ ...item, id: "uploaded" }));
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
  let store: AppStore | undefined;
  let root: Root | undefined;
  try {
    const { createRoot } = await import("react-dom/client");
    const { createAppStore }: typeof import("../src/store") = await loadModule(
      server,
      "/src/store.ts",
    );
    const { tokenStore }: typeof import("../src/auth/tokenStore") =
      await loadModule(server, "/src/auth/tokenStore.ts");
    const {
      default: Feed,
    }: typeof import("../src/features/consumer/components/Feed") =
      await loadModule(server, "/src/features/consumer/components/Feed.tsx");
    await server.ssrLoadModule("/src/i18n.ts");
    const appStore = createAppStore();
    store = appStore;
    tokenStore.setTokens("access", "refresh");
    const container = document.getElementById("root");
    assert.ok(container);
    const appRoot = createRoot(container);
    root = appRoot;
    await act(async () => {
      appRoot.render(
        createElement(
          Provider,
          { store: appStore, children: null },
          createElement(
            MemoryRouter,
            null,
            createElement(Feed, {
              user: viewer,
              requireUser() {},
              chatEnabled: false,
            }),
          ),
        ),
      );
      await new Promise((resolve) => setTimeout(resolve, 30));
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30));
    });
    const player = document.querySelector("video");
    const like = document.querySelector<HTMLButtonElement>(
      'button[aria-label="Like"]',
    );
    assert.ok(player);
    assert.ok(like);
    assert.equal(commentRequests, 0);
    assert.equal(player.getAttribute("src"), item.videoUrl);
    await act(async () => {
      like.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }));
    });
    assert.equal(like.disabled, true);
    assert.equal(
      like.querySelector("svg")?.getAttribute("fill"),
      "currentColor",
    );
    await act(async () => {
      assert.ok(pending.like);
      pending.like(json({ videoId: "v1", liked: true, likeCount: 2 }));
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    assert.equal(like.disabled, false);
    assert.equal(
      like.querySelector("svg")?.getAttribute("fill"),
      "currentColor",
    );
    assert.equal(document.querySelector("video"), player);
    assert.equal(player.getAttribute("src"), item.videoUrl);

    const openComments = document.querySelector<HTMLButtonElement>(
      'button[aria-label="Comments"]',
    );
    assert.ok(openComments);
    await act(async () => {
      openComments.click();
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    const input = document.querySelector<HTMLInputElement>(
      'input[placeholder="Add a comment..."]',
    );
    assert.ok(input);
    await act(async () => {
      setInputValue(input, "Hello");
      input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    });
    await act(async () => {
      submit(input);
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
    assert.match(
      player.getAttribute("src") ?? "",
      /^https:\/\/media\.test\/new/,
    );
    await act(async () => {
      player.dispatchEvent(new dom.window.Event("loadedmetadata"));
    });
    assert.equal(player.currentTime, 12);
    assert.equal(commentPosts, 1);
    const previousUrl = player.getAttribute("src");
    const previousRequests = playbackRequests;
    await act(async () => {
      appRoot.render(null);
    });
    await act(async () => {
      appRoot.render(
        createElement(
          Provider,
          { store: appStore, children: null },
          createElement(
            MemoryRouter,
            null,
            createElement(Feed, {
              user: viewer,
              requireUser() {},
              chatEnabled: false,
            }),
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
      document.querySelector("video")?.getAttribute("src"),
      previousUrl,
    );

    const { useAuth }: typeof import("../src/auth") = await loadModule(
      server,
      "/src/auth.ts",
    );
    const { userChanged }: typeof import("../src/auth/authSlice") =
      await loadModule(server, "/src/auth/authSlice.ts");
    const {
      default: ProtectedRoute,
    }: typeof import("../src/features/admin/components/ProtectedRoute") =
      await loadModule(
        server,
        "/src/features/admin/components/ProtectedRoute.tsx",
      );
    const observed: { auth?: ReturnType<typeof useAuth> } = {};
    const getAuth = () => observed.auth;
    function AuthProbe() {
      const auth = useAuth();
      observed.auth = auth;
      return createElement("p", null, auth.user?.username || "protected");
    }
    await act(async () => {
      appRoot.render(
        createElement(
          Provider,
          { store: appStore, children: null },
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
    assert.equal(getAuth(), undefined);
    assert.match(document.body.textContent ?? "", /Checking access/);
    await act(async () => {
      assert.ok(pending.adminCheck);
      pending.adminCheck();
      await new Promise((resolve) => setTimeout(resolve, 30));
    });
    const firstAuth = getAuth();
    assert.ok(firstAuth);
    await act(async () => {
      appStore.dispatch(userChanged(viewer));
    });
    assert.equal(getAuth()?.login, firstAuth.login);
    assert.equal(getAuth()?.loginWithGoogleCode, firstAuth.loginWithGoogleCode);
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
      appRoot.render(
        createElement(
          Provider,
          { store: appStore, children: null },
          createElement(
            MemoryRouter,
            { key: "guest" },
            createElement(Feed, {
              user: null,
              requireUser() {},
              chatEnabled: false,
            }),
          ),
        ),
      );
      await new Promise((resolve) => setTimeout(resolve, 30));
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30));
    });
    await act(async () => {
      const button = document.querySelector<HTMLButtonElement>(
        'button[aria-label="Comments"]',
      );
      assert.ok(button);
      button.click();
    });
    assert.equal(commentRequests, previousCommentRequests);
    assert.match(document.body.textContent ?? "", /Log in to view comments\./);

    const {
      default: Upload,
    }: typeof import("../src/features/consumer/components/Upload") =
      await loadModule(server, "/src/features/consumer/components/Upload.tsx");
    const {
      default: UploadStatus,
    }: typeof import("../src/features/consumer/components/UploadStatus") =
      await loadModule(
        server,
        "/src/features/consumer/components/UploadStatus.tsx",
      );
    globalThis.FormData = dom.window.FormData;
    URL.createObjectURL = () => "blob:preview";
    URL.revokeObjectURL = () => {};
    await act(async () => {
      tokenStore.setTokens("access-2", "refresh-2");
      appStore.dispatch(userChanged(viewer));
      appRoot.render(
        createElement(
          Provider,
          { store: appStore, children: null },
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
                  element: createElement(Upload, {}),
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
    const fileInput =
      document.querySelector<HTMLInputElement>('input[type="file"]');
    const titleInput = document.querySelector<HTMLInputElement>(
      'input[maxlength="60"]',
    );
    assert.ok(fileInput);
    assert.ok(titleInput);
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
      setInputValue(titleInput, "My upload");
      titleInput.dispatchEvent(
        new dom.window.Event("input", { bubbles: true }),
      );
    });
    await act(async () => {
      submit(titleInput);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    assert.equal(uploads, 1);
    assert.match(document.body.textContent ?? "", /my videos route/);
    assert.equal(appStore.getState().consumerUpload.status, "uploading");
    assert.match(
      document.querySelector(".fr-upload-status")?.textContent ?? "",
      /Uploading video/,
    );
    const otherRoute =
      document.querySelector<HTMLAnchorElement>('a[href="/other"]');
    assert.ok(otherRoute);
    await act(async () => otherRoute.click());
    assert.equal(
      document.getElementById("other-route")?.textContent,
      "other route",
    );
    assert.equal(appStore.getState().consumerUpload.status, "uploading");
    await act(async () => {
      assert.ok(pending.upload);
      pending.upload();
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    assert.equal(appStore.getState().consumerUpload.status, "succeeded");
    assert.equal(
      document.getElementById("other-route")?.textContent,
      "other route",
    );
    assert.match(
      document.querySelector(".fr-upload-status")?.textContent ?? "",
      /Video submitted for review/,
    );
    const {
      default: MyVideoPlayer,
    }: typeof import("../src/features/consumer/components/MyVideoPlayer") =
      await loadModule(
        server,
        "/src/features/consumer/components/MyVideoPlayer.tsx",
      );
    const {
      default: PublicVideoPlayer,
    }: typeof import("../src/features/consumer/components/PublicVideoPlayer") =
      await loadModule(
        server,
        "/src/features/consumer/components/PublicVideoPlayer.tsx",
      );
    async function openDetail(
      path: string,
      route: string,
      element: ReactElement,
    ) {
      await act(async () =>
        appRoot.render(
          createElement(Provider, {
            store: appStore,
            children: createElement(
              MemoryRouter,
              { key: path, initialEntries: [path] },
              createElement(
                Routes,
                null,
                createElement(Route, { path: route, element }),
              ),
            ),
          }),
        ),
      );
      for (
        let attempt = 0;
        attempt < 50 && !document.querySelector("video");
        attempt++
      ) {
        await act(
          async () => new Promise((resolve) => setTimeout(resolve, 10)),
        );
      }
      assert.ok(document.querySelector("video"));
    }

    await openDetail(
      "/my-videos/owner-approved",
      "/my-videos/:id",
      createElement(MyVideoPlayer, { chatEnabled: true }),
    );
    const ownerLike = document.querySelector<HTMLButtonElement>(
      'button[aria-label="Like · 4"]',
    );
    const ownerComments = document.querySelector<HTMLButtonElement>(
      'button[aria-label="Comments · 2"]',
    );
    const ownerShare = document.querySelector('a[aria-label="Send in chat"]');
    assert.ok(ownerLike);
    assert.ok(ownerComments);
    assert.equal(
      ownerShare?.getAttribute("href"),
      "/messages?reel=owner-approved",
    );
    assert.ok(ownerShare?.querySelector("svg"));
    assert.equal(ownerShare?.textContent, "");
    await act(async () => {
      ownerLike.click();
      assert.ok(pending.like);
      pending.like(
        json({ videoId: "owner-approved", liked: true, likeCount: 5 }),
      );
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    assert.equal(ownerLike.getAttribute("aria-pressed"), "true");
    await act(async () => ownerComments.click());
    assert.ok(document.querySelector('input[placeholder="Add a comment..."]'));

    await openDetail(
      "/my-videos/owner-pending",
      "/my-videos/:id",
      createElement(MyVideoPlayer, { chatEnabled: true }),
    );
    assert.equal(document.querySelector('a[aria-label="Send in chat"]'), null);
    assert.equal(
      document.querySelector('button[aria-label^="Comments ·"]'),
      null,
    );
    assert.equal(document.querySelector('button[aria-label^="Like ·"]'), null);

    await openDetail(
      "/users/viewer/video/owner-approved",
      "/users/:userId/video/:id",
      createElement(PublicVideoPlayer, { user: viewer, chatEnabled: true }),
    );
    const publicShare = document.querySelector('a[aria-label="Send in chat"]');
    assert.ok(publicShare?.querySelector("svg"));
    assert.equal(publicShare?.textContent, "");
  } finally {
    const mounted = root;
    if (mounted) await act(async () => mounted.unmount());
    if (store) {
      const {
        consumerRtkApi,
      }: typeof import("../src/features/consumer/services/consumerRtkApi") =
        await loadModule(
          server,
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
