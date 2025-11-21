import type { TodoItem } from "@agentic-todos/domain";
import type { TodoStore } from "@agentic-todos/store";
import { tool } from "@langchain/core/tools";
import { z } from "zod";

/**
 * Create a compact, JSON-friendly representation of a {@link TodoItem}.
 *
 * This keeps tool output stable and ensures that all agents expose
 * a consistent shape when they return TODO data to the user or tests.
 */
export function todoToBrief(todo: TodoItem) {
  return {
    id: todo.id,
    title: todo.title,
    description: todo.description,
    status: todo.status,
    tags: todo.tags,
    createdAt: todo.createdAt,
    updatedAt: todo.updatedAt,
  };
}

/**
 * Create LangChain tool instances backed by a {@link TodoStore}.
 *
 * Tools:
 * - `add_todo` – create a new TODO item.
 * - `list_todos` – list items, with optional status filter.
 * - `update_todo` – update fields of an existing item.
 * - `delete_todo` – remove an item by id.
 * - `search_todos` – search items by free-text query.
 */
export function createTodoTools(store: TodoStore) {
  const addTodoSchema = z.object({
    title: z
      .preprocess((raw: unknown) => String(raw ?? "").trim(), z.string().min(1))
      .describe("Short, non-empty title of the TODO item."),
    description: z
      .preprocess(
        (raw: unknown) =>
          raw === undefined ? undefined : String(raw ?? "").trim(),
        z.string().optional()
      )
      .optional()
      .describe("Longer description of the TODO (optional)."),
    tags: z
      .preprocess((raw: unknown) => {
        if (raw === undefined) return undefined;
        if (Array.isArray(raw)) return raw.map((t) => String(t));
        return [String(raw)];
      }, z.array(z.string()).optional())
      .optional()
      .describe(
        "List of tags/keywords for the TODO (array of strings, optional)."
      ),
  });

  const addTodo = tool(
    async ({
      title,
      description,
      tags,
    }: z.infer<typeof addTodoSchema>) => {
      const todo = store.add({
        title,
        description,
        tags,
      });
      return `Added TODO: ${JSON.stringify(todoToBrief(todo))}`;
    },
    {
      name: "add_todo",
      description:
        'Create a new TODO item. Always provide a non-empty "title" field plus optional "description" and "tags" fields.',
      schema: addTodoSchema,
    }
  );

  const listTodosSchema = z.object({
    status: z
      .preprocess(
        (raw: unknown) =>
          raw === undefined ? undefined : String(raw ?? "").trim(),
        z.string().optional()
      )
      .optional()
      .describe('Filter by status ("pending" or "done", optional).'),
  });

  const listTodos = tool(
    async ({ status }: z.infer<typeof listTodosSchema>) => {
      const todos = store.list(status);
      if (!todos.length) {
        return "No TODO items.";
      }
      return JSON.stringify(todos.map(todoToBrief), null, 2);
    },
    {
      name: "list_todos",
      description:
        'List TODO items, optionally filtered by "status" ("pending" or "done").',
      schema: listTodosSchema,
    }
  );

  const updateTodoSchema = z.object({
    id: z
      .preprocess((raw: unknown) => {
        const id =
          typeof raw === "number"
            ? raw
            : raw !== undefined
            ? Number(raw)
            : NaN;
        return Number.isFinite(id) ? id : undefined;
      }, z.number().int().positive())
      .describe("Numeric id of the TODO to update."),
    title: z
      .preprocess(
        (raw: unknown) =>
          raw === undefined ? undefined : String(raw ?? "").trim(),
        z.string().optional()
      )
      .optional()
      .describe("New title (optional)."),
    description: z
      .preprocess(
        (raw: unknown) =>
          raw === undefined ? undefined : String(raw ?? "").trim(),
        z.string().optional()
      )
      .optional()
      .describe("New description (optional)."),
    status: z
      .preprocess(
        (raw: unknown) =>
          raw === undefined ? undefined : String(raw ?? "").trim(),
        z.string().optional()
      )
      .optional()
      .describe('New status, e.g. "pending" or "done" (optional).'),
    tags: z
      .preprocess((raw: unknown) => {
        if (raw === undefined) return undefined;
        if (Array.isArray(raw)) return raw.map((t) => String(t));
        return [String(raw)];
      }, z.array(z.string()).optional())
      .optional()
      .describe("New list of tags (array of strings, optional)."),
  });

  const updateTodo = tool(
    async ({
      id,
      title,
      description,
      status,
      tags,
    }: z.infer<typeof updateTodoSchema>) => {
      const todo = store.update(id, {
        title,
        description,
        status,
        tags,
      });
      if (!todo) {
        return `TODO with id ${id} not exist.`;
      }
      return `Updated TODO: ${JSON.stringify(todoToBrief(todo))}`;
    },
    {
      name: "update_todo",
      description:
        'Update a TODO item by id. Provide "id" and any fields to update: "title", "description", "status", "tags".',
      schema: updateTodoSchema,
    }
  );

  const deleteTodoSchema = z.object({
    id: z
      .preprocess((raw: unknown) => {
        const id =
          typeof raw === "number"
            ? raw
            : raw !== undefined
            ? Number(raw)
            : NaN;
        return Number.isFinite(id) ? id : undefined;
      }, z.number().int().positive())
      .describe("Numeric id of the TODO to delete."),
  });

  const deleteTodo = tool(
    async ({ id }: z.infer<typeof deleteTodoSchema>) => {
      const ok = store.delete(id);
      if (!ok) {
        return `TODO with id ${id} does not exist.`;
      }
      return `TODO with id ${id} was deleted.`;
    },
    {
      name: "delete_todo",
      description:
        'Delete a TODO by id. Provide a numeric "id" field.',
      schema: deleteTodoSchema,
    }
  );

  const searchTodosSchema = z.object({
    query: z
      .preprocess((raw: unknown) => String(raw ?? "").trim(), z.string().min(1))
      .describe("Natural language search query."),
    limit: z
      .preprocess((raw: unknown) => {
        if (raw === undefined) return undefined;
        const value =
          typeof raw === "number"
            ? raw
            : Number(raw);
        if (Number.isFinite(value) && value > 0) {
          return Math.floor(value);
        }
        return undefined;
      }, z.number().int().positive().optional())
      .optional()
      .describe(
        "Maximum number of items to return (positive integer, optional, default 5)."
      ),
  });

  const searchTodos = tool(
    async ({
      query,
      limit,
    }: z.infer<typeof searchTodosSchema>) => {
      const effectiveLimit = limit ?? 5;
      const todos = store.search(query, effectiveLimit);
      if (!todos.length) {
        return "No TODO items found for the given query.";
      }
      return JSON.stringify(todos.map(todoToBrief), null, 2);
    },
    {
      name: "search_todos",
      description:
        'Search TODO items by text. Provide "query" and optional positive integer "limit".',
      schema: searchTodosSchema,
    }
  );

  // Backwards-compatible `.func(string)` shims for existing tests and
  // callers that still pass JSON strings instead of structured input.
  // LangChain / LangGraph integrations should use `.invoke` which
  // benefits from the Zod schemas above.

  const addTodoOriginalFunc = (addTodo as any).func as (
    input: unknown,
    runManager?: unknown,
    config?: unknown
  ) => Promise<unknown>;
  (addTodo as any).func = async (
    input: unknown,
    runManager?: unknown,
    config?: unknown
  ) => {
    if (typeof input === "string") {
      let parsed: any = {};
      if (input.trim()) {
        try {
          parsed = JSON.parse(input);
        } catch {
          parsed = {};
        }
      }
      const rawTitle = parsed?.title;
      const titleValue = String(rawTitle ?? "").trim();
      if (!titleValue) {
        return "Missing 'title'.";
      }
      const description =
        parsed.description !== undefined
          ? String(parsed.description)
          : undefined;
      const rawTags = parsed.tags;
      let tags: string[] | undefined;
      if (rawTags === undefined) {
        tags = undefined;
      } else if (Array.isArray(rawTags)) {
        tags = rawTags.map((t: unknown) => String(t));
      } else {
        tags = [String(rawTags)];
      }
      const todo = store.add({ title: titleValue, description, tags });
      return `Added TODO: ${JSON.stringify(todoToBrief(todo))}`;
    }
    return addTodoOriginalFunc(input, runManager, config);
  };

  const listTodosOriginalFunc = (listTodos as any).func as (
    input: unknown,
    runManager?: unknown,
    config?: unknown
  ) => Promise<unknown>;
  (listTodos as any).func = async (
    input: unknown,
    runManager?: unknown,
    config?: unknown
  ) => {
    if (typeof input === "string") {
      let status: string | undefined;
      if (input.trim()) {
        try {
          const parsed = JSON.parse(input);
          if (parsed.status) status = String(parsed.status);
        } catch {
          // ignore parse errors, treat as no filter
        }
      }
      const todos = store.list(status);
      if (!todos.length) {
        return "No TODO items.";
      }
      return JSON.stringify(todos.map(todoToBrief), null, 2);
    }
    return listTodosOriginalFunc(input, runManager, config);
  };

  const updateTodoOriginalFunc = (updateTodo as any).func as (
    input: unknown,
    runManager?: unknown,
    config?: unknown
  ) => Promise<unknown>;
  (updateTodo as any).func = async (
    input: unknown,
    runManager?: unknown,
    config?: unknown
  ) => {
    if (typeof input === "string") {
      let parsed: any = {};
      if (input.trim()) {
        try {
          parsed = JSON.parse(input);
        } catch {
          parsed = {};
        }
      }
      const rawId = parsed.id;
      const id =
        typeof rawId === "number"
          ? rawId
          : rawId !== undefined
          ? Number(rawId)
          : NaN;
      if (!Number.isFinite(id)) {
        return "Invalid or missing 'id'.";
      }
      const todo = store.update(id, {
        title:
          parsed.title !== undefined ? String(parsed.title) : undefined,
        description:
          parsed.description !== undefined
            ? String(parsed.description)
            : undefined,
        status:
          parsed.status !== undefined ? String(parsed.status) : undefined,
        tags:
          parsed.tags === undefined
            ? undefined
            : Array.isArray(parsed.tags)
            ? parsed.tags.map((t: unknown) => String(t))
            : [String(parsed.tags)],
      });
      if (!todo) {
        return `TODO with id ${id} not exist.`;
      }
      return `Updated TODO: ${JSON.stringify(todoToBrief(todo))}`;
    }
    return updateTodoOriginalFunc(input, runManager, config);
  };

  const deleteTodoOriginalFunc = (deleteTodo as any).func as (
    input: unknown,
    runManager?: unknown,
    config?: unknown
  ) => Promise<unknown>;
  (deleteTodo as any).func = async (
    input: unknown,
    runManager?: unknown,
    config?: unknown
  ) => {
    if (typeof input === "string") {
      let parsed: any = {};
      if (input.trim()) {
        try {
          parsed = JSON.parse(input);
        } catch {
          parsed = {};
        }
      }
      const rawId = parsed.id;
      const id =
        typeof rawId === "number"
          ? rawId
          : rawId !== undefined
          ? Number(rawId)
          : NaN;
      if (!Number.isFinite(id)) {
        return "Invalid or missing 'id'.";
      }
      const ok = store.delete(id);
      if (!ok) {
        return `TODO with id ${id} does not exist.`;
      }
      return `TODO with id ${id} was deleted.`;
    }
    return deleteTodoOriginalFunc(input, runManager, config);
  };

  const searchTodosOriginalFunc = (searchTodos as any).func as (
    input: unknown,
    runManager?: unknown,
    config?: unknown
  ) => Promise<unknown>;
  (searchTodos as any).func = async (
    input: unknown,
    runManager?: unknown,
    config?: unknown
  ) => {
    if (typeof input === "string") {
      let parsed: any = {};
      if (input.trim()) {
        try {
          parsed = JSON.parse(input);
        } catch {
          parsed = {};
        }
      }
      const query = String(parsed.query ?? "").trim();
      if (!query) {
        return "Missing 'query'.";
      }
      const rawLimit = parsed.limit;
      const limit =
        typeof rawLimit === "number" && rawLimit > 0
          ? Math.floor(rawLimit)
          : Number(rawLimit) > 0
          ? Math.floor(Number(rawLimit))
          : 5;
      const todos = store.search(query, limit);
      if (!todos.length) {
        return "No TODO items found for the given query.";
      }
      return JSON.stringify(todos.map(todoToBrief), null, 2);
    }
    return searchTodosOriginalFunc(input, runManager, config);
  };

  return [addTodo, listTodos, updateTodo, deleteTodo, searchTodos];
}
