import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";

test("message pushes route to their own conversation and reject malformed destinations", async () => {
  const handlers = {};
  let notification;
  let opened;
  const self = {
    addEventListener(name, handler) { handlers[name] = handler; },
    registration: { async showNotification(title, options) { notification = { title, ...options, close() {} }; } },
    location: { origin: "https://arena.example" },
    clients: { async matchAll() { return []; }, async openWindow(url) { opened = url; } },
  };
  runInNewContext(readFileSync(new URL("../public/sw.js", import.meta.url), "utf8"), { self, URL });
  for (const [payload, path] of [
    [{ page: "messages", locale: "ta", conversation: "abc-123" }, "/ta/messages?conversation=abc-123"],
    [{ page: "messages", conversation: "../outside" }, "/en/messages"],
    [{ page: "messages" }, "/en/messages"],
    [{ page: "notifications", conversation: "abc-123" }, "/en/notifications"],
  ]) {
    let pending;
    const waitUntil = task => { pending = task; };
    handlers.push({ data: { json: () => payload }, waitUntil });
    await pending;
    assert.equal(notification.data.url, path);
    handlers.notificationclick({ notification, waitUntil });
    await pending;
    assert.equal(opened, `${self.location.origin}${path}`);
  }
});
