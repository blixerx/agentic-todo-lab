import { OpenAI } from "openai";

import { resolveLLMConfig } from "@agentic-todos/config";
import type { TodoItem } from "@agentic-todos/domain";
import { todoToBrief } from "@agentic-todos/agent-tools";
import type { TodoStore } from "./todoStore.js";

/**
 * System prompt shared by the v1 manual agent.
 *
 * Describes the available tools and the expected JSON format for tool calls.
 */
export const SYSTEM_PROMPT = `
You are an AI TODO assistant with access to tools that manage a persistent, local TODO list.
Always answer in clear, concise English.

TOOLS
------
You can call the following tools by responding with a single JSON object:

1) add_todo
   description: Create a new todo item.
   arguments:
     - title: short title of the todo (string, required)
     - description: longer description (string, optional)
     - tags: list of tags/keywords (array of strings, optional)

2) list_todos
   description: List todo items, optionally filtered by status.
   arguments:
     - status: filter by status ("pending" or "done"), optional

3) update_todo
   description: Update fields of an existing todo.
   arguments:
     - id: numeric id of the todo (integer, required)
     - title: new title (string, optional)
     - description: new description (string, optional)
     - status: new status, e.g. "pending" or "done" (string, optional)
     - tags: new list of tags (array of strings, optional)

4) delete_todo
   description: Delete a todo by id.
   arguments:
     - id: numeric id of the todo (integer, required)

5) search_todos
   description: RAG-style retrieval – find todos relevant to the query text.
   arguments:
     - query: natural language description of what to search (string, required)
     - limit: maximum number of items to return (integer, optional, default 5)

TOOL CALL FORMAT
----------------
When you want to use a tool, RESPOND ONLY with a JSON object:

{
  "tool": "<tool_name>",
  "arguments": { ... }
}

Do NOT add extra keys, comments or text outside the JSON.

After you see tool results (as a message with role "tool"), you may:
 - call another tool (by emitting another JSON object as above), or
 - answer the user normally in natural language, summarizing what you did.

General behavior:
 - Use tools whenever they are helpful to fulfill the user's request.
 - Be concise but clear.

`;

/**
 * Minimal chat message shape used by the manual agent.
 *
 * This is intentionally decoupled from the OpenAI SDK types so that the
 * core logic remains simple and does not depend on SDK version details.
 */
export type ChatMessage =
  | { role: "system" | "user" | "assistant"; content: string }
  | { role: "tool"; name: string; content: string };

/**
 * Parsed representation of a tool call emitted by the model.
 */
export interface ToolCall {
  tool: string;
  arguments: Record<string, unknown>;
}

/**
 * Create a configured OpenAI client using {@link resolveLLMConfig}.
 */
export function makeClient(): OpenAI {
  const cfg = resolveLLMConfig();
  return new OpenAI({ baseURL: cfg.baseURL, apiKey: cfg.apiKey });
}

/**
 * Parse an identifier from unknown input.
 *
 * Accepts numbers or numeric strings; returns `null` when invalid.
 */
function parseId(raw: unknown): number | null {
  const id =
    typeof raw === "number" ? raw : raw !== undefined ? Number(raw) : NaN;
  return Number.isFinite(id) ? id : null;
}

/**
 * Normalize tag input into a string array compatible with {@link TodoStore}.
 */
function parseTags(raw: unknown): string[] | undefined {
  if (raw === undefined) return undefined;
  if (Array.isArray(raw)) {
    return raw.map((t) => String(t));
  }
  return [String(raw)];
}

/**
 * Execute a TODO tool against the provided {@link TodoStore}.
 *
 * This function is intentionally free of CLI/UI concerns so it can be
 * reused from tests and other agents.
 */
export function runTool(
  store: TodoStore,
  toolName: string,
  args: Record<string, unknown>
) {
  if (toolName === "add_todo") {
    const titleValue = String(args.title ?? "").trim();
    if (!titleValue) {
      return { error: "Missing required argument: title" };
    }
    const description =
      args.description !== undefined ? String(args.description) : undefined;
    const tags = parseTags(args.tags);
    const todo = store.add({ title: titleValue, description, tags });
    return { ok: true, todo: todoToBrief(todo as TodoItem) };
  }

  if (toolName === "list_todos") {
    const status = args.status !== undefined ? String(args.status) : undefined;
    const todos = store.list(status);
    return { ok: true, todos: todos.map((todo) => todoToBrief(todo)) };
  }

  if (toolName === "update_todo") {
    const id = parseId(args.id);
    if (id === null) {
      return { error: "Invalid or missing 'id' for update_todo" };
    }
    const todo = store.update(id, {
      title: args.title !== undefined ? String(args.title) : undefined,
      description:
        args.description !== undefined ? String(args.description) : undefined,
      status: args.status !== undefined ? String(args.status) : undefined,
      tags: parseTags(args.tags),
    });
    if (!todo) {
      return { error: `Todo with id ${id} not found` };
    }
    return { ok: true, todo: todoToBrief(todo) };
  }

  if (toolName === "delete_todo") {
    const id = parseId(args.id);
    if (id === null) {
      return { error: "Invalid or missing 'id' for delete_todo" };
    }
    const deleted = store.delete(id);
    if (!deleted) {
      return { error: `Todo with id ${id} not found` };
    }
    return { ok: true, deleted: true, id };
  }

  if (toolName === "search_todos") {
    const query = String(args.query ?? "").trim();
    if (!query) {
      return { error: "Missing required argument: query" };
    }
    const limitRaw = args.limit;
    const limit =
      typeof limitRaw === "number" && limitRaw > 0
        ? Math.floor(limitRaw)
        : Number(limitRaw) > 0
        ? Math.floor(Number(limitRaw))
        : 5;
    const todos = store.search(query, limit);
    return { ok: true, todos: todos.map((todo) => todoToBrief(todo)) };
  }

  return { error: `Unknown tool: ${toolName}` };
}

/**
 * Best-effort parser for tool call JSON emitted by the model.
 *
 * Accepts both "bare" JSON and JSON embedded in surrounding text by
 * extracting the outermost `{ ... }` block when necessary.
 */
export function parseToolCall(raw: string): ToolCall | null {
  const KNOWN_TOOLS = new Set([
    "add_todo",
    "list_todos",
    "update_todo",
    "delete_todo",
    "search_todos",
  ]);

  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Some local LLMs wrap JSON in Markdown-style code fences,
  // e.g. ```json\n{ ... }\n```. Strip these fences before parsing.
  let candidate = trimmed;
  if (candidate.startsWith("```")) {
    const firstNewline = candidate.indexOf("\n");
    if (firstNewline !== -1) {
      const fenceLine = candidate.slice(0, firstNewline).trim();
      if (fenceLine.startsWith("```")) {
        const closingIndex = candidate.lastIndexOf("```");
        if (closingIndex > firstNewline) {
          candidate = candidate.slice(firstNewline + 1, closingIndex).trim();
        } else {
          // Fallback: remove leading/trailing fences if we can't find a clean closing index.
          candidate = candidate
            .replace(/^```[a-zA-Z0-9_-]*\s*/, "")
            .replace(/```$/, "")
            .trim();
        }
      }
    }
  }

  // Some open-source models (e.g. certain LM Studio presets) emit
  // tool calls using a channel-style syntax like:
  // `<|channel|>commentary to=add_todo <|constrain|>json<|message|>{ ... }`.
  // Detect this pattern and translate it into our ToolCall shape.
  const channelToolMatch = candidate.match(/to=([a-zA-Z0-9_]+)/);
  const messageTag = "<|message|>";
  if (channelToolMatch && candidate.includes(messageTag)) {
    const toolName = channelToolMatch[1];
    const afterTag = candidate.split(messageTag)[1] ?? "";
    const startJson = afterTag.indexOf("{");
    const endJson = afterTag.lastIndexOf("}");
    if (startJson !== -1 && endJson > startJson) {
      const jsonText = afterTag.slice(startJson, endJson + 1);
      try {
        const args = JSON.parse(jsonText);
        if (args && typeof args === "object") {
          // If the JSON already encodes a { tool, arguments } wrapper,
          // prefer that directly.
          if (
            typeof (args as any).tool === "string" &&
            typeof (args as any).arguments === "object"
          ) {
            const innerTool = (args as any).tool as string;
            if (!KNOWN_TOOLS.has(innerTool)) return null;
            return {
              tool: innerTool,
              arguments: (args as any).arguments as Record<string, unknown>,
            };
          }
          if (!KNOWN_TOOLS.has(toolName)) return null;
          return {
            tool: toolName,
            arguments: args as Record<string, unknown>,
          };
        }
      } catch {
        // fall through to generic JSON parsing below
      }
    }
  }

  const tryParse = (text: string): ToolCall | null => {
    try {
      const obj = JSON.parse(text);
      if (
        obj &&
        typeof obj === "object" &&
        typeof (obj as any).tool === "string" &&
        typeof (obj as any).arguments === "object"
      ) {
        const toolName = (obj as any).tool as string;
        if (!KNOWN_TOOLS.has(toolName)) return null;
        return {
          tool: toolName,
          arguments: (obj as any).arguments as Record<string, unknown>,
        };
      }
      return null;
    } catch {
      return null;
    }
  };

  const direct = tryParse(candidate);
  if (direct) return direct;

  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  return tryParse(candidate.slice(start, end + 1));
}

/**
 * Perform a single chat completion round-trip.
 *
 * The caller is responsible for managing conversation history; this
 * helper only submits the messages and returns the assistant content.
 */
export async function chatOnce(
  client: OpenAI,
  messages: ChatMessage[],
  model: string
): Promise<string> {
  const completion = await client.chat.completions.create({
    model,
    // Cast to any to avoid tight coupling to the OpenAI
    // SDK's ChatCompletionMessageParam typings. Our simple
    // ChatMessage union is structurally compatible at runtime.
    messages: messages as any,
    temperature: 0.2,
  });
  return completion.choices[0].message.content ?? "";
}
