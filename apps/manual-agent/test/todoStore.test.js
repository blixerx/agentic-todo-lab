import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { TodoStore } from "../dist/todoStore.js";

function createStore() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "todo-store-test-"));
  const filePath = path.join(tmpDir, "todos.json");
  return new TodoStore({ filePath });
}

test("adds todos and lists them in order", () => {
  const store = createStore();
  const t1 = store.add({ title: "buy bread" });
  const t2 = store.add({ title: "walk dog" });

  const list = store.list();
  assert.equal(list.length, 2);
  assert.deepEqual(
    list.map((t) => t.id),
    [t1.id, t2.id]
  );
});

test("filters todos by status", () => {
  const store = createStore();
  const t1 = store.add({ title: "task 1" });
  const t2 = store.add({ title: "task 2" });

  store.update(t2.id, { status: "done" });

  const pending = store.list("pending");
  const done = store.list("done");

  assert.equal(pending.length, 1);
  assert.equal(done.length, 1);
  assert.equal(pending[0].id, t1.id);
  assert.equal(done[0].id, t2.id);
});

test("normalizes common status synonyms", () => {
  const store = createStore();
  const t1 = store.add({ title: "t1" });
  const t2 = store.add({ title: "t2" });

  store.update(t1.id, { status: "todo" });
  store.update(t2.id, { status: "completed" });

  assert.equal(store.get(t1.id)?.status, "pending");
  assert.equal(store.get(t2.id)?.status, "done");
});

test("deletes todos", () => {
  const store = createStore();
  const t1 = store.add({ title: "to delete" });
  const ok = store.delete(t1.id);

  assert.equal(ok, true);
  assert.equal(store.get(t1.id), undefined);
});

test("search finds relevant todos", () => {
  const store = createStore();
  const bread = store.add({ title: "buy bread" });
  store.add({ title: "walk the dog" });

  const results = store.search("bread", 5);

  assert.ok(results.length >= 1);
  assert.equal(
    results[0].id,
    bread.id,
    "todo about bread should be the top result"
  );
});

test("persists todos to disk and reloads them", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "todo-store-test-"));
  const filePath = path.join(tmpDir, "todos.json");

  const store1 = new TodoStore({ filePath });
  const t1 = store1.add({ title: "persistent task" });

  const store2 = new TodoStore({ filePath });
  const list = store2.list();

  assert.equal(list.length, 1);
  assert.equal(list[0].id, t1.id);
  assert.equal(list[0].title, "persistent task");
});
