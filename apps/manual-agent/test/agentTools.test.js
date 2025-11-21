import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { TodoStore } from "../dist/todoStore.js";
import { runTool } from "../dist/agent.js";

function createStore() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "agent-tools-test-"));
  const filePath = path.join(tmpDir, "todos.json");
  return new TodoStore({ filePath });
}

test("runTool(add_todo) creates a todo in the store", () => {
  const store = createStore();

  const result = runTool(store, "add_todo", { title: "buy milk" });

  assert.equal(result.ok, true);
  assert.equal(result.todo.title, "buy milk");

  const list = store.list();
  assert.equal(list.length, 1);
  assert.equal(list[0].title, "buy milk");
});

test("runTool(add_todo) returns an error when title is missing", () => {
  const store = createStore();

  const result = runTool(store, "add_todo", {});

  assert.ok(result.error);
  const list = store.list();
  assert.equal(list.length, 0);
});

