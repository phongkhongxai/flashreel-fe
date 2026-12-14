import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { act, createElement } from "react";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { createServer } from "vite";
import { deferred, loadModule } from "./testSupport.mts";
import type { AppStore } from "../src/store";
import type { UserResponse } from "../src/types/api";
import type { SearchHit } from "../src/features/consumer/services/searchApi";

test("search appends cursor pages on scroll and continues the same Reel list in the viewer", async () => {
  const dom = new JSDOM("<div id='root'></div>", { url: "http://localhost" });
  Object.assign(globalThis, {
    window: dom.window,
    document: dom.window.document,
    Element: dom.window.Element,
    Event: dom.window.Event,
    localStorage: dom.window.localStorage,
    sessionStorage: dom.window.sessionStorage,
    IS_REACT_ACT_ENVIRONMENT: true,
  });
  localStorage.setItem("flashreel-admin-lang", "en");
  process.env.VITE_API_BASE_URL = "http://search.test";
  const originalFetch = globalThis.fetch;
  const originalFormData = globalThis.FormData;
  globalThis.FormData = dom.window.FormData;
  const originalObserver = globalThis.IntersectionObserver;
  const observation: { enter?: () => void } = {};
  Object.assign(globalThis, {
    IntersectionObserver: class {
      constructor(callback: IntersectionObserverCallback) {
        observation.enter = () =>
          callback(
            [{ isIntersecting: true } as IntersectionObserverEntry],
            this as unknown as IntersectionObserver,
          );
      }
      observe() {}
      disconnect() {
        observation.enter = undefined;
      }
    },
  });
  const tag: SearchHit = {
    type: "hashtags",
    id: "nấuăn",
    name: "nấuăn",
    reelCount: 1,
  };
  const sound: SearchHit = {
    type: "sounds",
    id: "music-1",
    title: "Nhạc nấu ăn",
    durationSeconds: 15,
  };
  const reel: SearchHit = {
    type: "reels",
    authorUsername: "nauan",
    authorAvatar: "/search/avatars/cook",
    likeCount: 9,
    liked: true,
    id: "reel-1",
    title: "Nấu ăn vui",
    authorId: "cook",
    coverUrl: null,
    views: 10,
  };
  const user: SearchHit = {
    type: "users",
    id: "cook",
    username: "nauan",
    nickname: "Đầu bếp",
    avatarUrl: "https://media.test/external-avatar.jpg",
  };
  const page = (data: SearchHit[], nextCursor: string | null = null) => ({
    data,
    nextCursor,
    hasNext: nextCursor !== null,
  });
  const secondReel = { ...reel, id: "reel-2", title: "Nấu ăn phần hai" };
  const thirdReel = { ...reel, id: "reel-3", title: "Nấu ăn phần ba" };
  const queries: URLSearchParams[] = [];
  const nextPlayback = deferred<void>();
  const viewerUser: UserResponse = {
    id: "viewer",
    username: "viewer",
    email: "viewer@example.test",
    followerCount: 0,
    followingCount: 0,
    videoCount: 0,
    enabled: true,
    createdAt: "2026-01-01",
  };
  globalThis.fetch = async (url, init) => {
    const request = new URL(String(url));
    const playbackId = /^\/videos\/([^/]+)\/playback$/.exec(
      request.pathname,
    )?.[1];
    if (playbackId) {
      if (playbackId === "reel-2") await nextPlayback.promise;
      const video = [reel, secondReel, thirdReel].find(
        (item) => item.id === playbackId,
      );
      assert.ok(video);
      return Response.json({
        code: 1000,
        result: {
          ...video,
          videoUrl: "https://media.test/" + video.id + ".mp4",
          streamUrl: "/videos/" + video.id + "/stream",
          viewCount: video.views,
          likeCount: 0,
          commentCount: 0,
          liked: false,
        },
      });
    }
    const commentVideoId = /^\/videos\/([^/]+)\/comments\/cursor$/.exec(
      request.pathname,
    )?.[1];
    if (commentVideoId) {
      return Response.json({
        code: 1000,
        result: page([
          {
            id: "comment-" + commentVideoId,
            videoId: commentVideoId,
            authorId: "cook",
            authorNickname: "Cook",
            content: "Comment from " + commentVideoId,
            createdAt: "2026-01-01T00:00:00Z",
            updatedAt: "2026-01-01T00:00:00Z",
          },
        ] as unknown as SearchHit[]),
      });
    }
    assert.equal(request.pathname, "/search");
    assert.equal(
      new Headers(init?.headers).get("Authorization"),
      "Bearer search-viewer",
    );
    const params = request.searchParams;
    queries.push(params);
    let result;
    switch (params.get("type")) {
      case "all":
        result = {
          groups: {
            reels: page([reel], "next"),
            hashtags: page([tag]),
            users: page([user]),
            sounds: page([sound]),
          },
        };
        break;
      case "reels":
        result =
          params.get("cursor") === "next"
            ? page([secondReel], "tail")
            : params.get("cursor") === "tail"
              ? page([thirdReel])
              : page(
                  [reel],
                  params.has("hashtag") || params.has("soundId")
                    ? null
                    : "next",
                );
        break;
      default:
        assert.fail("Unexpected search tab");
    }
    return new Response(JSON.stringify({ code: 1000, result }), {
      headers: { "Content-Type": "application/json" },
    });
  };
  const server = await createServer({
    configFile: false,
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, hmr: false, ws: false },
    appType: "custom",
  });
  let mounted: import("react-dom/client").Root | undefined;
  let store: AppStore | undefined;
  async function click(element: HTMLElement | null) {
    assert.ok(element);
    await act(async () => element.click());
  }

  async function waitFor<T>(read: () => T, message: string) {
    const deadline = Date.now() + 3000;
    let value = read();
    while (!value && Date.now() < deadline) {
      await act(async () => new Promise((resolve) => setTimeout(resolve, 10)));
      value = read();
    }
    assert.ok(value, message);
    return value;
  }

  try {
    const { createAppStore }: typeof import("../src/store") = await loadModule(
      server,
      "/src/store.ts",
    );
    const {
      default: SearchPage,
    }: typeof import("../src/features/consumer/components/SearchPage") =
      await loadModule(
        server,
        "/src/features/consumer/components/SearchPage.tsx",
      );
    const {
      default: Viewer,
    }: typeof import("../src/features/consumer/components/SearchReelViewer") =
      await loadModule(
        server,
        "/src/features/consumer/components/SearchReelViewer.tsx",
      );
    const searchRoutes = createElement(
      Routes,
      null,
      createElement(Route, {
        path: "/search",
        element: createElement(SearchPage),
      }),
      createElement(Route, {
        path: "/search/reels/:id",
        element: createElement(Viewer, {
          user: viewerUser,
          chatEnabled: false,
        }),
      }),
    );
    await server.ssrLoadModule("/src/i18n.ts");
    const { createRoot } = await import("react-dom/client");
    const container = document.getElementById("root");
    assert.ok(container);
    const root = createRoot(container);
    mounted = root;
    store = createAppStore();
    const appStore = store;
    const { tokenStore }: typeof import("../src/auth/tokenStore") =
      await loadModule(server, "/src/auth/tokenStore.ts");
    tokenStore.setTokens("search-viewer", "search-refresh");
    await act(async () =>
      root.render(
        createElement(Provider, {
          store: appStore,
          children: createElement(
            MemoryRouter,
            { initialEntries: ["/search?q=nau+an"] },
            searchRoutes,
          ),
        }),
      ),
    );
    assert.equal(queries[0]?.get("q"), "nau an");
    await waitFor(
      () => container.querySelector('a[href^="/search/reels/reel-1?"]'),
      "Initial search results render",
    );
    assert.equal(
      container.querySelector('a[href="/users/cook"] img')?.getAttribute("src"),
      user.avatarUrl,
    );
    const card = container.querySelector('a[href^="/search/reels/reel-1?"]');
    assert.match(card?.textContent ?? "", /@nauan/);
    assert.equal(
      card?.querySelector("img")?.getAttribute("src"),
      "http://search.test/search/avatars/cook",
    );
    assert.equal(card?.querySelector('[data-liked="true"]')?.textContent, "9");
    const tabs = container.querySelector(
      'nav[aria-label="Search result categories"]',
    );
    assert.ok(tabs);
    assert.equal(
      tabs.querySelector('[aria-current="page"]')?.textContent,
      "All",
    );

    await click(tabs.querySelector<HTMLAnchorElement>('a[href*="type=reels"]'));
    const intersect = await waitFor(
      () => observation.enter,
      "The Reel tab observes the end of the current page",
    );
    await act(async () => intersect());
    assert.equal(queries.at(-1)?.get("cursor"), "next");
    await waitFor(
      () => container.textContent?.includes("Nấu ăn phần hai"),
      "The next page is appended",
    );

    await click(
      container.querySelector<HTMLAnchorElement>(
        'a[href^="/search/reels/reel-1?"]',
      ),
    );
    const playerShowing = (id: string) =>
      container.querySelector(`video[src$="/${id}.mp4"]`);
    const firstPlayer = await waitFor(
      () => playerShowing("reel-1"),
      "The viewer starts with the selected video",
    );
    await click(
      container.querySelector<HTMLButtonElement>(
        'button[aria-label^="Comments"]',
      ),
    );
    const comments = container.querySelector<HTMLElement>(".fr-comment-list");
    assert.ok(comments);
    await waitFor(
      () => comments.textContent?.includes("Comment from reel-1"),
      "The first Reel loads its own comments",
    );
    const commentInput =
      container.querySelector<HTMLInputElement>(".fr-comments input");
    assert.ok(commentInput);
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(
        dom.window.HTMLInputElement.prototype,
        "value",
      )?.set;
      assert.ok(setter);
      setter.call(commentInput, "Unsent draft");
      commentInput.dispatchEvent(
        new dom.window.Event("input", { bubbles: true }),
      );
    });
    assert.equal(commentInput.value, "Unsent draft");
    await act(async () => {
      const scroll = new dom.window.WheelEvent("wheel", {
        bubbles: true,
        cancelable: true,
        deltaY: 130,
      });
      const key = new dom.window.KeyboardEvent("keydown", {
        key: "ArrowDown",
        bubbles: true,
        cancelable: true,
      });
      assert.equal(comments.dispatchEvent(scroll), true);
      assert.equal(comments.dispatchEvent(key), true);
    });
    assert.ok(
      playerShowing("reel-1"),
      "Scrolling the comments does not move to another Reel",
    );

    await act(async () =>
      firstPlayer.dispatchEvent(
        new dom.window.WheelEvent("wheel", { bubbles: true, deltaY: 130 }),
      ),
    );
    const loadingComments = container.querySelector(".fr-comment-list");
    assert.ok(
      loadingComments,
      "Comments stay open while the next Reel is loading",
    );
    assert.ok(loadingComments.querySelector('[role="status"]'));
    assert.ok(!loadingComments.textContent?.includes("Comment from reel-1"));
    assert.equal(
      container.querySelector<HTMLInputElement>(".fr-comments input")?.value,
      "",
    );
    await act(async () => nextPlayback.resolve(undefined));
    await waitFor(
      () => playerShowing("reel-2"),
      "Scrolling the video advances even if comments are open",
    );
    await waitFor(
      () =>
        container
          .querySelector(".fr-comment-list")
          ?.textContent?.includes("Comment from reel-2"),
      "The second Reel loads its comments without reopening the panel",
    );
    await click(
      container.querySelector<HTMLButtonElement>(
        'button[aria-label="Next video"]',
      ),
    );
    await waitFor(
      () => playerShowing("reel-3"),
      "The viewer continues across a cursor boundary",
    );
    await waitFor(
      () =>
        container
          .querySelector(".fr-comment-list")
          ?.textContent?.includes("Comment from reel-3"),
      "Comments stay open across a cursor page boundary",
    );
    assert.equal(queries.at(-1)?.get("cursor"), "tail");
    assert.equal(queries.at(-1)?.get("q"), "nau an");
    await click(
      container.querySelector<HTMLButtonElement>(
        'button[aria-label="Previous video"]',
      ),
    );
    await waitFor(
      () => playerShowing("reel-2"),
      "Previous moves back in the same list",
    );
    await click(
      container.querySelector<HTMLAnchorElement>('a[href^="/search?"]'),
    );
    await waitFor(
      () => container.querySelector('a[href^="/search/reels/reel-3?"]'),
      "Back to results reuses the loaded pages",
    );
    await click(
      container.querySelector<HTMLAnchorElement>('nav a[href*="type=all"]'),
    );
    await click(
      await waitFor(
        () => container.querySelector<HTMLAnchorElement>('a[href*="hashtag="]'),
        "The hashtag opens its Reel list",
      ),
    );
    assert.equal(queries.at(-1)?.get("hashtag"), tag.name);
    assert.ok(container.textContent?.includes("#nấuăn"));

    await act(async () => root.render(null));
    await act(async () =>
      root.render(
        createElement(Provider, {
          store: appStore,
          children: createElement(
            MemoryRouter,
            { initialEntries: ["/search?q=nau+an"] },
            searchRoutes,
          ),
        }),
      ),
    );
    await click(
      await waitFor(
        () => container.querySelector<HTMLAnchorElement>('a[href*="soundId="]'),
        "The sound opens its Reel list",
      ),
    );
    assert.equal(queries.at(-1)?.get("soundId"), sound.id);
    assert.ok(container.textContent?.includes(sound.title));

    await act(async () => root.render(null));
    await act(async () =>
      root.render(
        createElement(Provider, {
          store: appStore,
          children: createElement(
            MemoryRouter,
            { initialEntries: ["/search"] },
            searchRoutes,
          ),
        }),
      ),
    );
    const input = container.querySelector<HTMLInputElement>(
      'input[type="search"]',
    );
    assert.ok(input?.form);
    input.value = "mon ngon";
    await act(async () =>
      input.form?.dispatchEvent(
        new dom.window.Event("submit", { bubbles: true, cancelable: true }),
      ),
    );
    await waitFor(
      () => container.querySelector('a[href^="/search/reels/reel-1?"]'),
      "Submitting a keyword starts on the scrollable Reel list",
    );
    assert.equal(queries.at(-1)?.get("type"), "reels");
    assert.equal(queries.at(-1)?.get("q"), "mon ngon");
  } finally {
    const root = mounted;
    if (root) await act(async () => root.unmount());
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
    globalThis.fetch = originalFetch;
    globalThis.FormData = originalFormData;
    globalThis.IntersectionObserver = originalObserver;
    delete process.env.VITE_API_BASE_URL;
  }
});
