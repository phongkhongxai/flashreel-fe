import type { ComponentType } from "react";
import type English from "../src/locales/en.json";
import type { UserResponse } from "../src/types/api";
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createServer } from "vite";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { Provider } from "react-redux";
import babel from "prettier/plugins/babel";

const languages = ["vi", "en", "zh"] as const;
type Language = (typeof languages)[number];
type TranslationTree = { [key: string]: string | TranslationTree };
const resources = Object.fromEntries(
  languages.map((language) => [
    language,
    JSON.parse(
      fs.readFileSync(
        new URL(`../src/locales/${language}.json`, import.meta.url),
        "utf8",
      ),
    ),
  ]),
) as Record<Language, typeof English>;
function entries(value: TranslationTree, prefix = ""): [string, string][] {
  return Object.entries(value).flatMap(([key, item]) => {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    return typeof item === "string"
      ? [[fullKey, item]]
      : entries(item, fullKey);
  });
}
function visit(
  node: unknown,
  callback: (node: { type: string; value: string }) => void,
) {
  if (!node || typeof node !== "object") return;
  if (
    "type" in node &&
    typeof node.type === "string" &&
    "value" in node &&
    typeof node.value === "string"
  ) {
    callback({ type: node.type, value: node.value });
  }
  for (const value of Object.values(node)) {
    if (Array.isArray(value)) value.forEach((child) => visit(child, callback));
    else if (value && typeof value === "object") visit(value, callback);
  }
}
test("consumer locales contain matching keys and interpolation parameters", () => {
  const reference = entries(resources.en.consumer);
  for (const language of languages) {
    const translations = new Map(entries(resources[language].consumer));
    assert.deepEqual(
      [...translations.keys()].sort(),
      reference.map(([key]) => key).sort(),
    );
    for (const [key, value] of reference) {
      const translated = translations.get(key);
      assert.ok(
        translated && translated.trim(),
        `${language}: ${key} is empty`,
      );
      assert.deepEqual(
        [...translated.matchAll(/{{\s*(\w+)\s*}}/g)]
          .map((match) => match[1])
          .sort(),
        [...value.matchAll(/{{\s*(\w+)\s*}}/g)].map((match) => match[1]).sort(),
        `${language}: ${key} has different interpolation parameters`,
      );
    }
  }
});
test("consumer components and hooks reference existing translations", () => {
  const keys = new Set(entries(resources.en).map(([key]) => key));
  const root = new URL("../src/features/consumer/", import.meta.url);
  for (const sub of ["components", "hooks"]) {
    for (const file of fs
      .readdirSync(new URL(`${sub}/`, root))
      .filter((file) => /\.(tsx|ts)$/.test(file))) {
      const source = fs.readFileSync(new URL(`${sub}/${file}`, root), "utf8");
      visit(
        babel.parsers["babel-ts"].parse(source, {
          filepath: file,
        } as Parameters<(typeof babel.parsers)["babel-ts"]["parse"]>[1]),
        (node) => {
          if (
            node.type === "StringLiteral" &&
            node.value.startsWith("consumer.")
          ) {
            assert.ok(keys.has(node.value), `${file}: missing ${node.value}`);
          }
          if (node.type === "JSXText") {
            assert.doesNotMatch(
              node.value,
              /[à-ỹÀ-Ỹ]/u,
              `${file}: untranslated UI text`,
            );
          }
        },
      );
    }
  }
});

let server: Awaited<ReturnType<typeof createServer>>;
let i18n: typeof import("../src/i18n").default;
let storageKey: string;
let Auth: typeof import("../src/features/consumer/components/Auth").default;
let CommentPanel: typeof import("../src/features/consumer/components/CommentPanel").default;
let LanguageSelector: typeof import("../src/features/consumer/components/LanguageSelector").default;
let fmt: typeof import("../src/features/consumer/utils/formatCount").fmt;
let store: import("../src/store").AppStore;
const stored = new Map([["flashreel-admin-lang", "vi"]]);
before(async () => {
  Object.assign(globalThis, {
    localStorage: {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, String(value)),
    },
    document: { documentElement: { lang: "en" } },
    window: new EventTarget(),
  });
  server = await createServer({
    configFile: false,
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, hmr: false, ws: false },
    appType: "custom",
  });
  ({ default: i18n, LANGUAGE_STORAGE_KEY: storageKey } =
    await server.ssrLoadModule("/src/i18n.ts"));
  ({ default: Auth } = await server.ssrLoadModule(
    "/src/features/consumer/components/Auth.tsx",
  ));
  ({ default: CommentPanel } = await server.ssrLoadModule(
    "/src/features/consumer/components/CommentPanel.tsx",
  ));
  ({ default: LanguageSelector } = await server.ssrLoadModule(
    "/src/features/consumer/components/LanguageSelector.tsx",
  ));
  ({ fmt } = await server.ssrLoadModule(
    "/src/features/consumer/utils/formatCount.ts",
  ));
  const { createAppStore } = await server.ssrLoadModule("/src/store.ts");
  store = createAppStore();
});
after(async () => {
  await server?.close();
  store?.dispose();
  for (const key of ["localStorage", "document", "window"])
    Reflect.deleteProperty(globalThis, key);
});
const render = <Props extends object>(
  Component: ComponentType<Props>,
  props: Props,
) =>
  renderToStaticMarkup(
    createElement(Provider, {
      store,
      children: createElement(
        MemoryRouter,
        null,
        createElement(Component, props),
      ),
    }),
  );

const viewer: UserResponse = {
  id: "viewer",
  username: "alex",
  email: "alex@example.test",
  followerCount: 0,
  followingCount: 0,
  videoCount: 0,
  enabled: true,
  createdAt: "2026-01-01",
};
const login = async () => {};
test("restores the saved language and synchronizes storage and document language", async () => {
  assert.equal(i18n.resolvedLanguage, "vi");
  for (const language of languages) {
    await i18n.changeLanguage(language);
    assert.equal(stored.get(storageKey), language);
    assert.equal(document.documentElement.lang, language);
    assert.equal(
      fmt(12345),
      new Intl.NumberFormat(language, {
        notation: "compact",
        maximumFractionDigits: 1,
      }).format(12345),
    );
  }
});
test("login, registration and comments render in Vietnamese, English and Chinese", async () => {
  for (const language of languages) {
    await i18n.changeLanguage(language);
    const labels = resources[language].consumer;
    const loginMarkup = render(Auth, { login });
    assert.ok(loginMarkup.includes(labels.auth.welcome));
    assert.ok(loginMarkup.includes(labels.auth.greeting));
    assert.ok(
      loginMarkup.includes(
        `<i>${language === "vi" ? "bạn." : language === "en" ? "you." : "你"}</i>`,
      ),
    );
    assert.ok(
      render(Auth, { login, register: true }).includes(
        labels.auth.createAccount,
      ),
    );
    const comments = render(CommentPanel, {
      current: {
        id: "video-1",
        commentCount: 1,
        comments: [
          {
            id: "comment-1",
            videoId: "video-1",
            authorId: viewer.id,
            authorNickname: "Alex",
            authorAvatar: null,
            content: "Hello",
            createdAt: "2026-01-01",
            updatedAt: "2026-01-01",
          },
        ],
      },
      setComments() {},
      async onAddComment() {
        return true;
      },
      async onDeleteComment() {
        return true;
      },
      loadMoreComments() {},
      user: viewer,
      busy: false,
      text: "",
      setText() {},
    });
    assert.ok(comments.includes(labels.common.comments));
    assert.ok(comments.includes(labels.comments.placeholder));
    assert.ok(comments.includes(labels.comments.delete));
    assert.ok(comments.includes("Hello"));
    const selector = render(LanguageSelector, {});
    assert.ok(
      selector.includes(
        `aria-label="${resources[language].language.label}: ${resources[language].language[({ vi: "vietnamese", en: "english", zh: "chinese" } as const)[language]]}"`,
      ),
    );
    assert.ok(selector.includes('aria-haspopup="listbox"'));
    assert.ok(selector.includes('aria-expanded="false"'));
  }
});
