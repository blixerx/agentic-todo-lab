# Agents and CLI usage (v1–v4)

This document describes how to run and interact with the four agent
variants.

See also:
- [Architecture overview](architecture.md) – How each agent is implemented
- [LLM backend configuration](llm-backend.md) – Setting up your LLM provider
- [Testing](testing.md) – Running tests
- [Main README](../README.md) – Project overview

## v1 – manual agent (CLI)

Package: `apps/manual-agent` (`agentic-todos-manual`)

Build and run:

```bash
pnpm run build:v1
pnpm run start:v1   # alias: pnpm start
```

Dev:

```bash
pnpm run dev:v1
```

CLI behavior:

- Banner: `Agentic Todo Lab v1 (Manual)`
- Prompt: `You: `
- Exit: type `exit` or `quit` (prints `Goodbye.`).

Persistence:

- Default file: `apps/manual-agent/todos.manual.json`
- Schema:
  - `todos`: `TodoItem[]`
  - `nextId`: `number`
  - `TodoItem` fields:
    - `id`: number
    - `title`: string
    - `description`: string
    - `status`: `"pending" | "done" | string`
    - `tags`: string[]
    - `createdAt`: Unix timestamp (seconds, float)
    - `updatedAt`: Unix timestamp (seconds, float)
  - If the file is missing or corrupted, the store starts with an empty
    list and recreates the file on the next write.

## v2 – LangChain agent

Package: `apps/langchain-agent` (`agentic-todos-langchain`)

Build and run:

```bash
pnpm run build:v2
pnpm run start:v2
```

CLI:

- Banner: `Agentic Todo Lab v2 (LangChain)`
- Prompt: `You: `
- Exit: `exit` / `quit` → `Goodbye.`

Persistence:

- File: `apps/langchain-agent/todos-langchain.json`
- Same `TodoItem` schema as v1.
- If the file is missing or corrupted, the store starts with an empty
  list and recreates the file on the next write.

## v3 – LangGraph agent

Package: `apps/langgraph-agent` (`agentic-todos-langgraph`)

Build and run:

```bash
pnpm run build:v3
pnpm run start:v3
```

CLI:

- Banner: `Agentic Todo Lab v3 (LangGraph)`
- Prompt: `You: `
- Exit: `exit` / `quit` → `Goodbye.`
- Extra note: “Each input creates a new thread in the graph.”

Persistence:

- File: `apps/langgraph-agent/todos-langgraph.json`
- Same `TodoItem` schema as v1/v2.
- If the file is missing or corrupted, the store starts with an empty
  list and recreates the file on the next write.

## v4 – LangGraph planner agent

Package: `apps/langgraph-planner-agent` (`agentic-todos-langgraph-planner`)

Build and run:

```bash
pnpm run build:v4
pnpm run start:v4
```

CLI:

- Banner: `Agentic Todo Lab v4 (LangGraph + planner)`
- Prompt: `You: `
- Exit: `exit` / `quit` → `Goodbye.`
- Extra note: “Each input creates a new thread in the graph.”

Persistence:

- File: `apps/langgraph-planner-agent/todos-langgraph-planner.json`
- Same `TodoItem` schema as v1–v3.
- If the file is missing or corrupted, the store starts with an empty
  list and recreates the file on the next write.

## Example prompts

For all variants you can use natural English commands, for example:

- “Add a task to buy milk tomorrow.”
- “Show me all pending tasks.”
- “Find tasks related to project X.”
- (v4) “First create a step‑by‑step plan for my day and then add TODO
  items for each step.”

The assistants:

- choose appropriate tools (add/update/delete/search),
- operate on the local JSON file for the given app,
- use a simple RAG‑style search over titles, descriptions, tags and
  statuses when you call `search_todos`.
