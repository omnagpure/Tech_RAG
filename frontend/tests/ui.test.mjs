// Run against the production build. Set LOCAL_API to exercise a local FastAPI server.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";

const html = readFileSync("dist/index.html", "utf8");
const dom = new JSDOM(html, {
  url: "http://localhost",
  pretendToBeVisual: true,
});
const { window } = dom;
const { document } = window;
const media = [];
let clipboard = "";
window.HTMLDialogElement.prototype.showModal ??= function () {
  this.open = true;
};
window.HTMLDialogElement.prototype.close ??= function () {
  this.open = false;
};
Object.defineProperty(window.navigator, "clipboard", {
  value: {
    writeText: async (value) => {
      clipboard = value;
    },
  },
});
Object.assign(globalThis, {
  window,
  document,
  MutationObserver: window.MutationObserver,
  HTMLElement: window.HTMLElement,
  localStorage: window.localStorage,
  requestAnimationFrame: window.requestAnimationFrame.bind(window),
  matchMedia(query) {
    const item = {
      matches: false,
      max: Number(query.match(/\d+/)[0]),
      addEventListener(_, f) {
        this.listener = f;
      },
      removeEventListener() {
        this.listener = null;
      },
    };
    media.push(item);
    return item;
  },
});
Object.defineProperty(globalThis, "navigator", {
  value: window.navigator,
  configurable: true,
});
const realFetch = globalThis.fetch;
const requests = [];
const ref = {
  id: 1,
  title: "Generators and yield",
  version: "3.13",
  url: "https://docs.python.org/3.13/tutorial/classes.html",
};
const sse = (...items) =>
  new Response(
    items.map((item) => "data: " + JSON.stringify(item) + "\n\n").join(""),
    { headers: { "Content-Type": "text/event-stream" } },
  );
let stub = null;
globalThis.fetch = async (path, options) => {
  if (path === "/health")
    return process.env.LOCAL_API
      ? realFetch(process.env.LOCAL_API + path, options)
      : Response.json({ mode: "local" });
  const body = JSON.parse(options.body);
  requests.push({ path, body });
  if (stub) return stub(path, options);
  if (process.env.LOCAL_API)
    return realFetch(process.env.LOCAL_API + path, options);
  const text =
    path === "/api/practice"
      ? "[1] Build a generator.\nHINT: yield"
      : path === "/api/practice/review"
        ? "[1] Self-review\n\n```python\ndef gen():\n    yield 1\n```"
        : path === "/api/interview/review"
          ? "[1] Self-review"
          : path === "/api/interview"
            ? "[1] Explain Python generators."
            : "[1] A generator uses `yield`.";
  return sse({ text }, { sources: [ref] }, { done: true });
};
const $ = (q) => document.querySelector(q);
const button = (name) =>
  [...document.querySelectorAll("button")].find(
    (el) => (el.getAttribute("aria-label") || el.textContent.trim()) === name,
  );
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn) {
  for (let i = 0; i < 150; i++) {
    if (fn()) return;
    await pause(20);
  }
  assert.fail(
    "Timed out waiting for " +
      String(fn) +
      "\n" +
      document.body.textContent.slice(-550),
  );
}
async function click(el) {
  assert.ok(el, "Missing control");
  el.click();
  await pause(25);
}
async function input(el, value) {
  const prototype = Object.getPrototypeOf(el);
  Object.getOwnPropertyDescriptor(prototype, "value").set.call(el, value);
  el.dispatchEvent(
    new window.Event(el.tagName === "SELECT" ? "change" : "input", {
      bubbles: true,
    }),
  );
  await pause(20);
}
async function key(key, opts = {}, target = window) {
  target.dispatchEvent(
    new window.KeyboardEvent("keydown", {
      key,
      bubbles: true,
      cancelable: true,
      ...opts,
    }),
  );
  await pause(25);
}
async function resize(width) {
  for (const item of media) {
    item.matches = width <= item.max;
    item.listener?.();
  }
  await pause(25);
}

await import(
  "../dist" + document.querySelector("script[type=module]").getAttribute("src")
);
await until(() => $(".connection.local"));

test("navigation, keyboard, theme and responsive drawer state", async () => {
  assert.equal(document.documentElement.dataset.theme, "light");
  await click(button("Dark mode"));
  assert.equal(localStorage.getItem("techlearn-theme"), "dark");
  await click(button("Light mode"));
  await key("b", { altKey: true });
  assert.ok($(".compact"));
  await click(button("Expand navigation"));
  await key("/");
  assert.equal(document.activeElement, $("#editor"));
  await click(button("Toggle sources"));
  assert.equal(document.querySelectorAll(".doc-link").length, 3);
  await click(button("Close"));
  await resize(900);
  await click(button("Toggle sources"));
  assert.ok($("dialog.right[open]"));
  await click(button("Close"));
  await resize(390);
  assert.ok(!$(".sidebar"));
  await click(button("Open navigation"));
  assert.ok($("dialog.left[open]"));
  await click(button("Collapse navigation"));
  await resize(1366);
  await input($("select"), "git");
  assert.match($(".suggestions").textContent, /rebase/);
  await input($("select"), "python");
});

test("Q&A, source links, follow-up context and session search", async () => {
  await click(document.querySelectorAll(".suggestions button")[1]);
  await until(() => $(".markdown .reference"));
  await click($(".markdown .reference"));
  assert.equal($(".source-card").href, ref.url);
  await click(button("Close"));
  await input($("#editor"), "How does yield work?");
  await key("Enter", {}, $("#editor"));
  await until(() => document.querySelectorAll(".markdown").length === 2);
  assert.equal(requests.at(-1).body.history.length, 1);
  await click(button("New chat"));
  await key("k", { ctrlKey: true });
  await input($(".search-box input"), "generator");
  await click($(".search-list button"));
  assert.equal(document.querySelectorAll("article").length, 2);
});

test("interview and practice, optional hints, syntax highlighting and copy", async () => {
  for (const practice of [false, true]) {
    await click(button(practice ? "Practice" : "Interview"));
    await input($("#editor"), "Generators and yield");
    await click(document.querySelectorAll("input[type=radio]")[1]);
    await click(button(practice ? "Get exercise" : "Start interview"));
    await until(() => $(".review-editor"));
    assert.equal(requests.at(-1).body.difficulty, "Intermediate");
    if (practice) {
      assert.ok(!$("details").open);
      await click($("summary"));
      assert.ok($("details").open);
    }
    await input($("#editor"), "def gen():\n    yield 1");
    await click(button(practice ? "Review solution" : "Review answer"));
    await until(
      () =>
        document.querySelectorAll(".exchange").length === 2 &&
        $(".thread").textContent.includes("Self-review"),
    );
    assert.ok(!requests.at(-1).body.question.includes("HINT:"));
  }
  await until(() => $(".code-block .syntax-keyword"));
  await click(button("Copy code"));
  assert.match(clipboard, /yield/);
});

test("streaming, grouped URLs, cut connections and retry", async () => {
  await click(button("New chat"));
  let writer;
  stub = () =>
    new Response(
      new ReadableStream({
        start(controller) {
          writer = controller;
        },
      }),
      { headers: { "Content-Type": "text/event-stream" } },
    );
  await click($(".suggestions button"));
  assert.ok($(".skeleton"));
  const bytes = new TextEncoder().encode('data: {"text":"[1] Résumé"}\r\n\r\n');
  for (const b of bytes) writer.enqueue(Uint8Array.of(b));
  await until(() => $(".markdown")?.textContent.includes("Résumé"));
  const snapshot = JSON.parse(
    window.sessionStorage.getItem("techlearn:history:v1:local"),
  );
  assert.equal(snapshot[0].turns[0].text, "");
  assert.equal(snapshot[0].turns[0].error, "Response stopped.");
  assert.ok(button("Stop response"));
  writer.close();
  await until(() => $(".failure"));
  stub = () =>
    sse(
      { text: "[1] Text [3]" },
      { sources: [ref, { ...ref, id: 3 }] },
      { done: true },
    );
  await click(button("Retry"));
  await until(() => $(".sources-link"));
  await click($(".sources-link"));
  assert.equal(document.querySelectorAll(".source-card").length, 1);
  assert.equal(document.querySelectorAll(".source-card .reference").length, 2);
  await click(button("Close"));
  stub = () =>
    sse(
      { text: "[1] text" },
      { sources: [{ ...ref, url: "https://example.com" }] },
      { done: true },
    );
  await click(button("New chat"));
  await click($(".suggestions button"));
  await until(() => $(".failure"));
  assert.match($(".failure").textContent, /verify/);
});

test("a failed review keeps the task and lets me edit my submission", async () => {
  await click(button("Practice"));
  await click(button("New exercise"));
  stub = () =>
    sse(
      { text: "Write a generator. [1]\nHINT: yield" },
      { sources: [ref] },
      { done: true },
    );
  await click(button("Get exercise"));
  await until(() => $(".review-editor"));
  const original = "    yield 1\n";
  await input($("#editor"), original);
  stub = () => sse({ error: "Provider quota reached. Try later." });
  await click(button("Review solution"));
  await until(() => $(".failure") && $("#editor"));
  assert.equal($("#editor").value, original);
  await input($("#editor"), "    yield 2");
  stub = () =>
    sse({ text: "Feedback [1]" }, { sources: [ref] }, { done: true });
  await click(button("Review solution"));
  await until(() => button("New exercise"));
  assert.equal(requests.at(-1).body.question, "Write a generator. [1]");
  assert.equal(requests.at(-1).body.submission, "    yield 2");
  assert.equal(document.querySelectorAll(".exchange").length, 2);
});

test("a new basic question gets a verified source and skips unsupported history", async () => {
  await click(button("New chat"));
  stub = () => sse({ text: "No evidence." }, { sources: [] }, { done: true });
  await input($("#editor"), "lunar orbits");
  await key("Enter", {}, $("#editor"));
  await until(() => $(".markdown")?.textContent.includes("No evidence."));
  const intro = {
    ...ref,
    title: "Introduction to Python",
    url: "https://docs.python.org/3.13/tutorial/appetite.html",
  };
  stub = process.env.LOCAL_API
    ? null
    : () =>
        sse(
          { text: "Python is a programming language [1]." },
          { sources: [intro] },
          { done: true },
        );
  await input($("#editor"), "what is python");
  await key("Enter", {}, $("#editor"));
  await until(() => $(".sources-link"));
  assert.deepEqual(requests.at(-1).body.history, []);
  await click($(".sources-link"));
  assert.equal($(".source-card").href, intro.url);
});
