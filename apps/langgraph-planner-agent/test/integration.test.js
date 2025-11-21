import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { TodoStore } from "../dist/todoStore.js";
import { createTodoTools } from "@agentic-todos/agent-tools";

function createStore() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "v4-integration-"));
  const filePath = path.join(tmpDir, "todos.json");
  return new TodoStore({ filePath });
}

test.describe("v4 LangGraph Planner Agent - Integration Tests", () => {
  test("should create tools successfully", () => {
    const store = createStore();
    const tools = createTodoTools(store);

    assert.equal(tools.length, 5);
    assert.equal(tools[0].name, "add_todo");
    assert.equal(tools[1].name, "list_todos");
    assert.equal(tools[2].name, "update_todo");
    assert.equal(tools[3].name, "delete_todo");
    assert.equal(tools[4].name, "search_todos");
  });

  test("should add todo via tool", async () => {
    const store = createStore();
    const tools = createTodoTools(store);
    const addTool = tools[0];

    const result = await addTool.func(
      JSON.stringify({ title: "Test todo", description: "Test description" })
    );

    assert.ok(result.includes("Added TODO"));
    assert.ok(result.includes("Test todo"));

    const todos = store.list();
    assert.equal(todos.length, 1);
    assert.equal(todos[0].title, "Test todo");
  });

  test("should list todos via tool", async () => {
    const store = createStore();
    store.add({ title: "Task 1" });
    store.add({ title: "Task 2" });

    const tools = createTodoTools(store);
    const listTool = tools[1];

    const result = await listTool.func("");
    assert.ok(result.includes("Task 1"));
    assert.ok(result.includes("Task 2"));
  });

  test("should update todo via tool", async () => {
    const store = createStore();
    const todo = store.add({ title: "Original" });

    const tools = createTodoTools(store);
    const updateTool = tools[2];

    const result = await updateTool.func(
      JSON.stringify({ id: todo.id, title: "Updated", status: "done" })
    );

    assert.ok(result.includes("Updated TODO"));
    assert.ok(result.includes("Updated"));

    const updated = store.get(todo.id);
    assert.equal(updated.title, "Updated");
    assert.equal(updated.status, "done");
  });

  test("should delete todo via tool", async () => {
    const store = createStore();
    const todo = store.add({ title: "To Delete" });

    const tools = createTodoTools(store);
    const deleteTool = tools[3];

    const result = await deleteTool.func(JSON.stringify({ id: todo.id }));
    assert.ok(result.includes("was deleted"));

    const deleted = store.get(todo.id);
    assert.equal(deleted, undefined);
  });

  test("should search todos via tool", async () => {
    const store = createStore();
    store.add({ title: "Buy milk" });
    store.add({ title: "Buy bread" });
    store.add({ title: "Walk dog" });

    const tools = createTodoTools(store);
    const searchTool = tools[4];

    const result = await searchTool.func(
      JSON.stringify({ query: "buy", limit: 5 })
    );

    assert.ok(result.includes("Buy milk") || result.includes("Buy bread"));
  });

  test("should handle errors in tools", async () => {
    const store = createStore();
    const tools = createTodoTools(store);

    // Missing title
    const addTool = tools[0];
    const result1 = await addTool.func(JSON.stringify({}));
    assert.ok(result1.includes("Missing"));

    // Invalid ID
    const updateTool = tools[2];
    const result2 = await updateTool.func(JSON.stringify({ id: 99999 }));
    assert.ok(result2.includes("not exist"));

    // Missing query
    const searchTool = tools[4];
    const result3 = await searchTool.func(JSON.stringify({}));
    assert.ok(result3.includes("Missing"));
  });
});

