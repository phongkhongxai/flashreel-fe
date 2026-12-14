import { MemoryStorage, deferred, loadModule } from "./testSupport.mts";
import { test, before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

globalThis.localStorage = new MemoryStorage();
globalThis.sessionStorage = new MemoryStorage();
Object.assign(globalThis, { window: new EventTarget() });
process.env.VITE_API_BASE_URL = "http://redux.test";
let server: Awaited<ReturnType<typeof createServer>>;
let createAppStore: typeof import("../src/store").createAppStore;
let api: typeof import("../src/features/consumer/services/consumerRtkApi").consumerRtkApi;
let tokenStore: typeof import("../src/auth/tokenStore").tokenStore;
let auth: typeof import("../src/auth/authSlice");
let store: ReturnType<typeof createAppStore>;
const json = (result: unknown, status = 200) =>
  new Response(
    JSON.stringify({
      code: status === 200 ? 1000 : 1006,
      result,
      ...(status !== 200 && { message: "Request failed" }),
    }),
    { status, headers: { "Content-Type": "application/json" } },
  );
const video = (id = "v1") => ({
  id,
  title: id,
  authorId: "author",
  authorNickname: "Author",
  videoUrl: "https://media.test/video?sig=original",
  coverUrl: "https://media.test/cover?sig=original",
  likeCount: 1,
  viewCount: 2,
  commentCount: 1,
  liked: false,
  followingAuthor: false,
});
const scope = () => ({ sessionVersion: store.getState().auth.sessionVersion });
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
before(async () => {
  server = await createServer({
    configFile: false,
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, hmr: false, ws: false },
    appType: "custom",
  });
  ({ createAppStore } = await server.ssrLoadModule("/src/store.ts"));
  ({ consumerRtkApi: api } = await server.ssrLoadModule(
    "/src/features/consumer/services/consumerRtkApi.ts",
  ));
  ({ tokenStore } = await server.ssrLoadModule("/src/auth/tokenStore.ts"));
  auth = await loadModule(server, "/src/auth/authSlice.ts");
});
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  globalThis.fetch = async () => {
    throw Error("unexpected fetch");
  };
  store = createAppStore();
});
afterEach(() => {
  store.dispatch(api.util.resetApiState());
  store.dispose();
});
after(async () => {
  await server?.close();
  delete process.env.VITE_API_BASE_URL;
});

test("auth hydrates storage, shares the session and keeps credentials out of Redux", async () => {
  globalThis.fetch = async (url) =>
    String(url).endsWith("/auth/login")
      ? json({ accessToken: "secret-token", refreshToken: "secret-refresh" })
      : json({ id: "user-1", username: "one", email: "one@example.com" });
  await store.dispatch(auth.login("one", "password"));
  assert.equal(store.getState().auth.user?.id, "user-1");
  assert.equal(store.getState().auth.isAuthenticated, true);
  assert.doesNotMatch(
    JSON.stringify(store.getState()),
    /secret-token|secret-refresh|password/,
  );
  const restored = createAppStore();
  assert.equal(restored.getState().auth.user?.id, "user-1");
  assert.equal(restored.getState().auth.isAuthenticated, true);
  restored.dispose();
  globalThis.fetch = async () => json(null);
  await store.dispatch(auth.logout());
  assert.equal(store.getState().auth.isAuthenticated, false);
  assert.equal(store.getState().auth.user, null);
});

test("a late login cannot replace a newer session", async () => {
  const login = deferred<Response>();
  globalThis.fetch = () => login.promise;
  const pending = store.dispatch(auth.login("old", "password"));
  tokenStore.setTokens("new", "new-refresh");
  login.resolve(json({ accessToken: "old", refreshToken: "old-refresh" }));
  await assert.rejects(pending, /Session changed/);
  assert.equal(tokenStore.getToken(), "new");
});

test("a late profile response cannot replace a newer session", async () => {
  const profile = deferred<Response>();
  let profileRequested = false;
  const getProfile = () => {
    profileRequested = true;
    return profile.promise;
  };
  globalThis.fetch = (url) =>
    String(url).endsWith("/auth/login")
      ? Promise.resolve(
          json({ accessToken: "old", refreshToken: "old-refresh" }),
        )
      : getProfile();
  const pending = store.dispatch(auth.login("old", "password"));
  await tick();
  assert.ok(profileRequested);
  tokenStore.setTokens("new", "new-refresh");
  profile.resolve(
    json({ id: "old-user", username: "old", email: "old@example.com" }),
  );
  await assert.rejects(pending, /Session changed/);
  assert.equal(tokenStore.getToken(), "new");
  assert.equal(store.getState().auth.user, null);
});

test("feed queries deduplicate and paginate without mixing order or losing pages on failure", async () => {
  const requests: URL[] = [];
  globalThis.fetch = async (url) => {
    const parsed = new URL(String(url));
    requests.push(parsed);
    if (parsed.searchParams.get("cursor") === "bad") return json(null, 500);
    const cursor = parsed.searchParams.get("cursor");
    const latest = parsed.pathname.includes("latest");
    return json({
      data: [video(latest ? "latest" : cursor ? "v2" : "v1")],
      nextCursor: latest ? null : cursor ? "bad" : "next+page",
      hasNext: !latest,
    });
  };
  const arg = { order: "hot", ...scope() };
  const first = store.dispatch(api.endpoints.feed.initiate(arg));
  const duplicate = store.dispatch(api.endpoints.feed.initiate(arg));
  await Promise.all([first.unwrap(), duplicate.unwrap()]);
  assert.equal(requests.length, 1);
  await store
    .dispatch(
      api.endpoints.feed.initiate(arg, {
        direction: "forward",
        subscribe: false,
      }),
    )
    .unwrap();
  assert.equal(requests[1].searchParams.get("cursor"), "next+page");
  await assert.rejects(
    store
      .dispatch(
        api.endpoints.feed.initiate(arg, {
          direction: "forward",
          subscribe: false,
        }),
      )
      .unwrap(),
  );
  const cached = api.endpoints.feed.select(arg)(store.getState());
  assert.deepEqual(
    cached.data?.pages.map((page) => page.data[0].id),
    ["v1", "v2"],
  );
  const latest = await store
    .dispatch(api.endpoints.feed.initiate({ order: "latest", ...scope() }))
    .unwrap();
  assert.equal(latest.pages[0].data[0].id, "latest");
  first.unsubscribe();
  duplicate.unsubscribe();
});

test("like patches cached videos immediately, reconciles the count and rolls back failure", async () => {
  tokenStore.setTokens("access", "refresh");
  let shouldFail = false,
    posts = 0,
    completeLike: (() => void) | undefined;
  globalThis.fetch = async (url) => {
    const path = new URL(String(url)).pathname;
    if (path.endsWith("/like")) {
      posts++;
      return new Promise((resolve) => {
        completeLike = () =>
          resolve(
            shouldFail
              ? json(null, 500)
              : json({ videoId: "v1", liked: true, likeCount: 4 }),
          );
      });
    }
    if (path.endsWith("/playback")) return json(video());
    return json({ data: [video()], nextCursor: null, hasNext: false });
  };
  const feedArg = { order: "hot", ...scope() },
    videoArg = { id: "v1", ...scope() };
  const feedSub = store.dispatch(api.endpoints.feed.initiate(feedArg));
  const playbackSub = store.dispatch(api.endpoints.playback.initiate(videoArg));
  await Promise.all([feedSub.unwrap(), playbackSub.unwrap()]);
  const pendingLike = store.dispatch(
    api.endpoints.like.initiate({ ...videoArg, liked: true }),
  );
  await tick();
  assert.equal(
    api.endpoints.feed.select(feedArg)(store.getState()).data?.pages[0].data[0]
      .likes,
    2,
  );
  assert.equal(
    api.endpoints.playback.select(videoArg)(store.getState()).data?.liked,
    true,
  );
  assert.ok(completeLike);
  completeLike();
  await pendingLike.unwrap();
  await tick();
  const playback = api.endpoints.playback.select(videoArg)(
    store.getState(),
  ).data;
  const item = api.endpoints.feed.select(feedArg)(store.getState()).data
    ?.pages[0].data[0];
  assert.equal(item?.liked, true);
  assert.equal(item?.likes, 4);
  assert.equal(playback?.liked, true);
  assert.equal(playback?.videoUrl, video().videoUrl);
  shouldFail = true;
  const pendingUnlike = store.dispatch(
    api.endpoints.like.initiate({ ...videoArg, liked: false }),
  );
  await tick();
  assert.equal(
    api.endpoints.playback.select(videoArg)(store.getState()).data?.likeCount,
    3,
  );
  assert.ok(completeLike);
  completeLike();
  await assert.rejects(pendingUnlike.unwrap());
  assert.equal(
    api.endpoints.playback.select(videoArg)(store.getState()).data?.liked,
    true,
  );
  assert.equal(
    api.endpoints.playback.select(videoArg)(store.getState()).data?.likeCount,
    4,
  );
  assert.equal(posts, 2);
  feedSub.unsubscribe();
  playbackSub.unsubscribe();
});

test("changing session clears cache and ignores an in-flight response", async () => {
  tokenStore.setTokens("one", "refresh-one");
  const response = deferred<Response>();
  globalThis.fetch = () => response.promise;
  const arg = { id: "v1", ...scope() };
  const pending = store.dispatch(api.endpoints.playback.initiate(arg));
  tokenStore.setTokens("two", "refresh-two");
  response.resolve(json(video()));
  await assert.rejects(pending.unwrap());
  assert.equal(
    api.endpoints.playback.select(arg)(store.getState()).data,
    undefined,
  );
  assert.equal(
    store.getState().auth.sessionVersion,
    tokenStore.getGeneration(),
  );
  pending.unsubscribe();
});

test("token rotation within a session preserves cached data", async () => {
  tokenStore.setTokens("one", "refresh-one");
  globalThis.fetch = async () => json(video());
  const arg = { id: "v1", ...scope() };
  const sub = store.dispatch(api.endpoints.playback.initiate(arg));
  await sub.unwrap();
  tokenStore.rotateTokens("two", "refresh-two", tokenStore.getGeneration());
  assert.equal(
    api.endpoints.playback.select(arg)(store.getState()).data?.id,
    "v1",
  );
  sub.unsubscribe();
});

test("parallel authenticated RTK queries share one token refresh", async () => {
  tokenStore.setTokens("old", "refresh-old");
  let refreshCount = 0;
  globalThis.fetch = async (url, init) => {
    const path = new URL(String(url)).pathname;
    if (path.endsWith("/auth/refresh")) {
      refreshCount++;
      await tick();
      return json({ accessToken: "new", refreshToken: "refresh-new" });
    }
    if (new Headers(init?.headers).get("Authorization") === "Bearer old")
      return json(null, 401);
    return path.endsWith("/playback")
      ? json(video())
      : json({ id: "author", username: "author" });
  };
  const generation = tokenStore.getGeneration();
  const playback = store.dispatch(
    api.endpoints.playback.initiate({ id: "v1", ...scope() }),
  );
  const profile = store.dispatch(
    api.endpoints.profile.initiate({ userId: "author", ...scope() }),
  );
  await Promise.all([playback.unwrap(), profile.unwrap()]);
  assert.equal(refreshCount, 1);
  assert.equal(tokenStore.getToken(), "new");
  assert.equal(tokenStore.getGeneration(), generation);
  assert.equal(
    api.endpoints.playback.select({ id: "v1", ...scope() })(store.getState())
      .data?.id,
    "v1",
  );
  playback.unsubscribe();
  profile.unsubscribe();
});

test("follow updates cached videos and creator follow status optimistically, then rolls back a failure", async () => {
  tokenStore.setTokens("access", "refresh");
  let fail = false,
    follows = 0,
    confirmed = false,
    completeFollow: (() => void) | undefined;
  globalThis.fetch = async (url, init) => {
    const path = new URL(String(url)).pathname;
    if (path.endsWith("/follow")) {
      if (init?.method === "POST" || init?.method === "DELETE") {
        follows++;
        return new Promise((resolve) => {
          completeFollow = () => {
            if (!fail) confirmed = init?.method === "POST";
            resolve(
              fail ? json(null, 500) : new Response(null, { status: 204 }),
            );
          };
        });
      }
      return json({ following: confirmed });
    }
    if (path.endsWith("/playback")) return json(video());
    return json({ data: [video()], nextCursor: null, hasNext: false });
  };
  const feedArg = { order: "hot", ...scope() },
    playbackArg = { id: "v1", ...scope() },
    followArg = { userId: "author", ...scope() };
  const feed = store.dispatch(api.endpoints.feed.initiate(feedArg));
  const playback = store.dispatch(api.endpoints.playback.initiate(playbackArg));
  const status = store.dispatch(api.endpoints.followStatus.initiate(followArg));
  await Promise.all([feed.unwrap(), playback.unwrap(), status.unwrap()]);
  const pendingFollow = store.dispatch(
    api.endpoints.follow.initiate({ ...followArg, following: true }),
  );
  await tick();
  assert.equal(
    api.endpoints.followStatus.select(followArg)(store.getState()).data
      ?.following,
    true,
  );
  assert.equal(
    api.endpoints.playback.select(playbackArg)(store.getState()).data?.followed,
    true,
  );
  assert.ok(completeFollow);
  completeFollow();
  await pendingFollow.unwrap();
  await tick();
  assert.equal(
    api.endpoints.feed.select(feedArg)(store.getState()).data?.pages[0].data[0]
      .followed,
    true,
  );
  assert.equal(
    api.endpoints.playback.select(playbackArg)(store.getState()).data?.followed,
    true,
  );
  fail = true;
  const pendingUnfollow = store.dispatch(
    api.endpoints.follow.initiate({ ...followArg, following: false }),
  );
  await tick();
  assert.equal(
    api.endpoints.followStatus.select(followArg)(store.getState()).data
      ?.following,
    false,
  );
  assert.ok(completeFollow);
  completeFollow();
  await assert.rejects(pendingUnfollow.unwrap());
  assert.equal(
    api.endpoints.playback.select(playbackArg)(store.getState()).data?.followed,
    true,
  );
  assert.equal(follows, 2);
  assert.equal(
    api.endpoints.followStatus.select(followArg)(store.getState()).data
      ?.following,
    true,
  );
  status.unsubscribe();
  feed.unsubscribe();
  playback.unsubscribe();
});

test("Google auth exchanges the code and initializes the same shared auth state", async () => {
  const calls: URL[] = [];
  globalThis.fetch = async (url) => {
    const parsed = new URL(String(url));
    calls.push(parsed);
    return parsed.pathname.endsWith("/auth/outbound/authentication")
      ? json({ accessToken: "google-access", refreshToken: "google-refresh" })
      : json({
          id: "google-user",
          username: "google",
          email: "google@example.com",
        });
  };
  await store.dispatch(auth.loginWithGoogleCode("code+1", "verifier"));
  assert.equal(calls[0].searchParams.get("code"), "code+1");
  assert.equal(calls[0].searchParams.get("codeVerifier"), "verifier");
  assert.equal(store.getState().auth.user?.id, "google-user");
  assert.equal(store.getState().auth.isAuthenticated, true);
});
