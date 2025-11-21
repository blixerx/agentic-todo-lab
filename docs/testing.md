# Testing

The project uses Node's built‑in test runner (`node:test`) and focuses
on testing the deterministic parts of the system: the TODO store, the
manual agent's tool layer, and the LLM configuration helper.

See also:
- [Agent usage guide](agents.md) – How to run each agent
- [Architecture overview](architecture.md) – How agents are implemented
- [Main README](../README.md) – Project overview

## Running tests

From the repository root:

```bash
pnpm test
```

This runs:

- the manual agent’s tests:
  - `apps/manual-agent/test/todoStore.test.js`
  - `apps/manual-agent/test/agentTools.test.js`
- the LLM config tests:
  - `test/llmConfig.test.js`

## What is covered

- **TODO store (`@agentic-todos/store`)**
  - adding and listing TODO items in order,
  - filtering by status (`pending` / `done`),
  - normalizing common status synonyms,
  - deleting TODO items,
  - simple RAG‑style search over titles/descriptions/tags/status,
  - persistence to disk and reloading from JSON.

- **Manual agent tool layer (`runTool`)**
  - `runTool(store, "add_todo", { title: "..." })`:
    - returns `ok: true` and a brief representation of the TODO,
    - actually creates the TODO in the underlying store.
  - `runTool(store, "add_todo", {})`:
    - returns an error,
    - does not create any TODO items.

- **LLM configuration helper (`@agentic-todos/config/resolveLLMConfig`)**
  - prefers `OPENAI_*` env vars when present,
  - falls back to LM Studio defaults when `OPENAI_*` are missing,
  - respects `OPENAI_MODEL` override when set.
