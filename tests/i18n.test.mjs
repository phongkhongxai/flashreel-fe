import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createServer } from "vite";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { Provider } from "react-redux";
import babel from "prettier/plugins/babel";

const languages = ["vi", "en", "zh"];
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
);
function entries(value, prefix = "") {
  return Object.entries(value).flatMap(([key, item]) => {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    return typeof item === "string"
      ? [[fullKey, item]]
      : entries(item, fullKey);
  });
}
function visit(node, callback) {
  if (!node || typeof node !== "object") return;
  if (node.type) callback(node);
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
      assert.ok(translated.trim(), `${language}: ${key} is empty`);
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
      .filter((file) => /\.(jsx|js)$/.test(file))) {
      const source = fs.readFileSync(new URL(`${sub}/${file}`, root), "utf8");
      visit(babel.parsers.babel.parse(source), (node) => {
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
      });
    }
  }
});

let server, i18n, storageKey, Auth, CommentPanel, LanguageSelector, fmt, store;
const stored = new Map([["flashreel-admin-lang", "vi"]]);
before(async () => {
  globalThis.localStorage = {
    getItem: (key) => stored.get(key) ?? null,
    setItem: (key, value) => stored.set(key, String(value)),
  };
  globalThis.document = { documentElement: { lang: "en" } };
  globalThis.window = new EventTarget();
  server = await createServer({
    configFile: false,
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, hmr: false, ws: false },
    appType: "custom",
  });
  ({ default: i18n, LANGUAGE_STORAGE_KEY: storageKey } =
    await server.ssrLoadModule("/src/i18n.js"));
  ({ default: Auth } = await server.ssrLoadModule(
    "/src/features/consumer/components/Auth.jsx",
  ));
  ({ default: CommentPanel } = await server.ssrLoadModule(
    "/src/features/consumer/components/CommentPanel.jsx",
  ));
  ({ default: LanguageSelector } = await server.ssrLoadModule(
    "/src/features/consumer/components/LanguageSelector.jsx",
  ));
  ({ fmt } = await server.ssrLoadModule(
    "/src/features/consumer/utils/formatCount.js",
  ));
  const { createAppStore } = await server.ssrLoadModule("/src/store.ts");
  store = createAppStore();
});
after(async () => {
  await server?.close();
  store?.dispose();
  delete globalThis.localStorage;
  delete globalThis.document;
  delete globalThis.window;
});
const render = (Component, props = {}) =>
  renderToStaticMarkup(
    createElement(
      Provider,
      { store },
      createElement(MemoryRouter, null, createElement(Component, props)),
    ),
  );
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
    const login = render(Auth);
    assert.ok(login.includes(labels.auth.welcome));
    assert.ok(login.includes(labels.auth.greeting));
    assert.ok(
      login.includes(
        `<i>${language === "vi" ? "bạn." : language === "en" ? "you." : "你"}</i>`,
      ),
    );
    assert.ok(
      render(Auth, { register: true }).includes(labels.auth.createAccount),
    );
    const comments = render(CommentPanel, {
      current: {
        id: "video-1",
        commentCount: 1,
        comments: [
          { id: "comment-1", author: "Alex", text: "Hello", own: true },
        ],
      },
      setComments() {},
      onAddComment() {},
      onDeleteComment() {},
      text: "",
      setText() {},
    });
    assert.ok(comments.includes(labels.common.comments));
    assert.ok(comments.includes(labels.comments.placeholder));
    assert.ok(comments.includes(labels.comments.delete));
    assert.ok(comments.includes("Hello"));
    const selector = render(LanguageSelector);
    assert.ok(
      selector.includes(
        `aria-label="${resources[language].language.label}: ${resources[language].language[{ vi: "vietnamese", en: "english", zh: "chinese" }[language]]}"`,
      ),
    );
    assert.ok(selector.includes('aria-haspopup="listbox"'));
    assert.ok(selector.includes('aria-expanded="false"'));
  }
});
