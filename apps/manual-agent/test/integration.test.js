import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { TodoStore } from "../dist/todoStore.js";
import { runTool } from "../dist/agent.js";

function createStore() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "v1-integration-"));
  const filePath = path.join(tmpDir, "todos.json");
  return new TodoStore({ filePath });
}

test.describe("v1 Manual Agent - Integration Tests", () => {
  test("should add a single todo", () => {
    const store = createStore();
    const result = runTool(store, "add_todo", {
      title: "Buy groceries",
      description: "Milk, bread, eggs",
    });

    assert.equal(result.ok, true);
    assert.equal(result.todo.title, "Buy groceries");
    assert.equal(result.todo.description, "Milk, bread, eggs");
  });

  test("should list all todos", () => {
    const store = createStore();
    runTool(store, "add_todo", { title: "Task 1" });
    runTool(store, "add_todo", { title: "Task 2" });

    const result = runTool(store, "list_todos", {});
    assert.equal(result.ok, true);
    assert.equal(result.todos.length, 2);
  });

  test("should update a todo", () => {
    const store = createStore();
    const addResult = runTool(store, "add_todo", { title: "Original" });
    const todoId = addResult.todo.id;

    const updateResult = runTool(store, "update_todo", {
      id: todoId,
      title: "Updated",
      status: "done",
    });

    assert.equal(updateResult.ok, true);
    assert.equal(updateResult.todo.title, "Updated");
    assert.equal(updateResult.todo.status, "done");
  });

  test("should delete a todo", () => {
    const store = createStore();
    const addResult = runTool(store, "add_todo", { title: "To Delete" });
    const todoId = addResult.todo.id;

    const deleteResult = runTool(store, "delete_todo", { id: todoId });
    assert.equal(deleteResult.ok, true);
    assert.equal(deleteResult.deleted, true);

    const listResult = runTool(store, "list_todos", {});
    assert.equal(listResult.todos.length, 0);
  });

  test("should search todos", () => {
    const store = createStore();
    runTool(store, "add_todo", { title: "Buy milk" });
    runTool(store, "add_todo", { title: "Buy bread" });
    runTool(store, "add_todo", { title: "Walk the dog" });

    const result = runTool(store, "search_todos", { query: "buy", limit: 5 });
    assert.equal(result.ok, true);
    assert.ok(result.todos.length >= 2);
  });

  test("should handle multiple operations in sequence", () => {
    const store = createStore();

    // Add multiple todos
    const todo1 = runTool(store, "add_todo", { title: "Task 1" });
    const todo2 = runTool(store, "add_todo", { title: "Task 2" });
    const todo3 = runTool(store, "add_todo", { title: "Task 3" });

    assert.equal(todo1.ok, true);
    assert.equal(todo2.ok, true);
    assert.equal(todo3.ok, true);

    // List all
    const listResult = runTool(store, "list_todos", {});
    assert.equal(listResult.todos.length, 3);

    // Update one
    runTool(store, "update_todo", {
      id: todo2.todo.id,
      status: "done",
    });

    // List pending only
    const pendingResult = runTool(store, "list_todos", { status: "pending" });
    assert.equal(pendingResult.todos.length, 2);

    // Delete one
    runTool(store, "delete_todo", { id: todo1.todo.id });

    // Final count
    const finalResult = runTool(store, "list_todos", {});
    assert.equal(finalResult.todos.length, 2);
  });

  test("should handle errors gracefully", () => {
    const store = createStore();

    // Missing title
    const result1 = runTool(store, "add_todo", {});
    assert.ok(result1.error);

    // Invalid todo ID
    const result2 = runTool(store, "update_todo", { id: 99999 });
    assert.ok(result2.error || !result2.ok);

    // Delete non-existent todo
    const result3 = runTool(store, "delete_todo", { id: 99999 });
    assert.ok(result3.error || !result3.ok);
  });
});

