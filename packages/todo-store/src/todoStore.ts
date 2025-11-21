import fs from "fs";
import path from "path";

import type { TodoItem, TodoStatus } from "@agentic-todos/domain";

/**
 * Extended set of values accepted when updating or filtering TODO status.
 * This allows user-friendly synonyms while persisting canonical values.
 */
type TodoStatusInput = TodoStatus | "todo" | "open" | "completed" | "finished";

/**
 * Normalize a user-facing status value into a canonical {@link TodoStatus}.
 *
 * - `"pending" | "todo" | "open"` → `"pending"`
 * - `"done" | "completed" | "finished"` → `"done"`
 * - Any other string is returned as-is to support custom statuses.
 */
function normalizeStatus(status?: TodoStatusInput): TodoStatus | undefined {
  if (status === undefined) return undefined;
  const value = String(status).toLowerCase();
  if (["pending", "todo", "open"].includes(value)) return "pending";
  if (["done", "completed", "finished"].includes(value)) return "done";
  return status;
}

/**
 * Normalize TODO titles.
 *
 * Currently this is a simple `trim`, but centralizing it makes future
 * formatting or validation changes straightforward.
 */
function normalizeTitle(title: string): string {
  return title.trim();
}

/**
 * Normalize TODO descriptions.
 *
 * Ensures descriptions are always non-null, trimmed strings.
 */
function normalizeDescription(description: string | undefined): string {
  return (description ?? "").trim();
}

/**
 * Normalize TODO tags.
 *
 * Trims individual tags and drops empty values.
 */
function normalizeTags(tags: string[] | undefined): string[] {
  return (tags ?? []).map((t) => t.trim()).filter(Boolean);
}

/**
 * Tokenize text into case-insensitive word tokens for search.
 */
function tokenizeForSearch(text: string): string[] {
  const cleaned = Array.from(text)
    .map((ch) => {
      if (/\p{L}|\p{N}/u.test(ch) || /\s/.test(ch)) return ch.toLowerCase();
      return " ";
    })
    .join("");
  return cleaned.split(/\s+/).filter(Boolean);
}

/**
 * Compute a Jaccard-style overlap score between two token lists.
 * Returns a value between 0 and 1.
 */
function jaccardOverlap(a: string[], b: string[]): number {
  if (!a.length || !b.length) return 0;
  const sa = new Set(a);
  const sb = new Set(b);
  let inter = 0;
  for (const token of sa) {
    if (sb.has(token)) inter += 1;
  }
  const union = sa.size + sb.size - inter;
  if (union === 0) return 0;
  return inter / union;
}

export interface TodoStoreOptions {
  /**
   * Path to the JSON file used for persistence.
   * Can be relative; it will be resolved to an absolute path.
   */
  filePath: string;
}

interface PersistedData {
  todos: TodoItem[];
  nextId: number;
}

/**
 * File-backed TODO store with simple search support.
 *
 * Responsibilities:
 * - keep an in-memory map of {@link TodoItem}s,
 * - persist changes to a JSON file on disk,
 * - provide basic CRUD operations and a lightweight RAG-style search.
 */
export class TodoStore {
  private filePath: string;
  private todos: Map<number, TodoItem> = new Map();
  private nextId = 1;

  constructor(options: TodoStoreOptions) {
    this.filePath = path.resolve(options.filePath);
    this.load();
  }

  /**
   * Create a new TODO item with a unique id and default `"pending"` status.
   * The item is persisted immediately.
   */
  add(input: {
    title: string;
    description?: string;
    tags?: string[];
  }): TodoItem {
    const now = Date.now() / 1000;
    const todo: TodoItem = {
      id: this.nextId++,
      title: normalizeTitle(input.title),
      description: normalizeDescription(input.description),
      status: "pending",
      tags: normalizeTags(input.tags),
      createdAt: now,
      updatedAt: now,
    };
    this.todos.set(todo.id, todo);
    this.save();
    return todo;
  }

  /**
   * List TODO items, optionally filtered by normalized status.
   *
   * Results are always sorted by `id` ascending to provide a stable view.
   */
  list(status?: TodoStatus): TodoItem[] {
    let items = Array.from(this.todos.values());
    const normalizedStatus = normalizeStatus(status);
    if (normalizedStatus) {
      items = items.filter((t) => t.status === normalizedStatus);
    }
    return items.sort((a, b) => a.id - b.id);
  }

  /**
   * Look up a single TODO item by id.
   */
  get(id: number): TodoItem | undefined {
    return this.todos.get(id);
  }

  /**
   * Update fields of an existing TODO item.
   *
   * Only provided fields are modified; unchanged fields are preserved.
   * When at least one field changes, `updatedAt` is refreshed and the
   * new state is persisted.
   */
  update(
    id: number,
    input: {
      title?: string;
      description?: string;
      status?: TodoStatus;
      tags?: string[];
    }
  ): TodoItem | undefined {
    const todo = this.todos.get(id);
    if (!todo) return undefined;

    let changed = false;
    if (input.title !== undefined) {
      todo.title = normalizeTitle(input.title);
      changed = true;
    }
    if (input.description !== undefined) {
      todo.description = normalizeDescription(input.description);
      changed = true;
    }
    if (input.status !== undefined) {
      const normalized = normalizeStatus(input.status as TodoStatusInput);
      todo.status = normalized ?? input.status;
      changed = true;
    }
    if (input.tags !== undefined) {
      todo.tags = normalizeTags(input.tags);
      changed = true;
    }

    if (changed) {
      todo.updatedAt = Date.now() / 1000;
      this.save();
    }

    return todo;
  }

  /**
   * Delete a TODO item by id.
   *
   * Returns `true` when an item was removed, `false` otherwise.
   */
  delete(id: number): boolean {
    const deleted = this.todos.delete(id);
    if (deleted) {
      this.save();
    }
    return deleted;
  }

  /**
   * Very simple RAG-style search:
   * - tokenize query and todo text
   * - compute Jaccard-style overlap
   * - sort by score, return top N
   */
  search(query: string, limit = 5): TodoItem[] {
    const queryTokens = tokenizeForSearch(query);
    const scored: { score: number; todo: TodoItem }[] = [];

    for (const todo of this.todos.values()) {
      const text = [
        todo.title,
        todo.description,
        todo.tags.join(" "),
        todo.status,
      ].join(" ");
      const score = jaccardOverlap(queryTokens, tokenizeForSearch(text));
      if (score > 0) {
        scored.push({ score, todo });
      }
    }

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, limit).map((s) => s.todo);
  }
  // ---------- internals ----------

  private load() {
    if (!fs.existsSync(this.filePath)) {
      return;
    }
    try {
      const raw = fs.readFileSync(this.filePath, "utf8");
      const data = JSON.parse(raw) as Partial<PersistedData>;
      const todos = data.todos ?? [];
      this.todos.clear();
      let maxId = 0;
      for (const t of todos) {
        if (typeof t.id !== "number") continue;
        this.todos.set(t.id, t);
        if (t.id > maxId) maxId = t.id;
      }
      this.nextId = (data.nextId && data.nextId > maxId
        ? data.nextId
        : maxId + 1) ?? 1;
    } catch (error) {
      // ignore corrupted file, but log the error for debugging.
      // eslint-disable-next-line no-console
      console.error(
        `[TodoStore] Failed to load or parse ${this.filePath}:`,
        error
      );
    }
  }

  /**
   * Persist current state to disk.
   *
   * This uses synchronous file I/O for simplicity in the CLI context,
   * where operations are short-lived and single-threaded. In a
   * production server environment, this responsibility would typically
   * be handled by an asynchronous database layer to avoid blocking the
   * event loop and to support concurrent requests safely.
   */
  private save() {
    const data: PersistedData = {
      todos: Array.from(this.todos.values()),
      nextId: this.nextId,
    };
    fs.writeFileSync(this.filePath, JSON.stringify(data, null, 2), "utf8");
  }
}
