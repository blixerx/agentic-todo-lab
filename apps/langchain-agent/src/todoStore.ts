import { TodoStore as BaseTodoStore } from "@agentic-todos/store";
import type { TodoItem, TodoStatus } from "@agentic-todos/domain";

export interface TodoStoreOptions {
  filePath?: string;
}

export class TodoStore extends BaseTodoStore {
  constructor(options: TodoStoreOptions = {}) {
    super({ filePath: options.filePath ?? "todos-langchain.json" });
  }
}

export type { TodoItem, TodoStatus };
