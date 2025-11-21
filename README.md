# Agentic Todo Lab

A demonstration of building agentic CLI applications in TypeScript using different frameworks. Four implementations of the same TODO management system showcase various approaches to tool-calling agents.

## Overview

This repository implements a TODO management agent in four different ways, all sharing the same domain model and tool definitions:

| Version | Framework | Architecture | Description |
|---------|-----------|--------------|-------------|
| **v1** | OpenAI SDK | Manual | Hand-rolled tool calling with RAG-style search |
| **v2** | LangChain | AgentExecutor | Standard LangChain agent with tool binding |
| **v3** | LangGraph | Single-node | Simple StateGraph with one agent node |
| **v4** | LangGraph | Multi-node | Two-node StateGraph (planner + executor) |

All versions feature modern CLI interfaces built with `@clack/prompts`, `chalk`, and `ora`.

## Examples

### Multi-Step Planning (v4)

The planner agent can break down complex requests into multiple steps and execute them:

```
┌  Agentic Todo Lab v4 - LangGraph Planner
│
◇  Configuration ──────────────────────────────────────────────────
│  Model: local-model
│  Backend: http://localhost:1234/v1
│  Graph: Two-node StateGraph (Planner + Agent)
│  Special: Multi-step execution!
├───────────────────────────────────────────────────────────────────
✔ Graph ready!

◆  You
│  Create a morning routine plan with 5 tasks
└

⠋ Planning and executing...

[planner] Generated plan:

1. Add a todo for "Wake up at 6:30 am"
2. Add a todo for "Do a 10-minute stretch or yoga session"
3. Add a todo for "Drink a glass of water and have a light breakfast"
4. Add a todo for "Check emails and plan the day's priorities (15 min)"
5. Add a todo for "Review calendar for any meetings or deadlines"

Assistant:
All tasks from your morning routine plan have been added to the TODO list:

| ID | Title                                                      |
|----|------------------------------------------------------------|
| 13 | Wake up at 6:30 am                                         |
| 14 | Do a 10-minute stretch or yoga session                     |
| 15 | Drink a glass of water and have a light breakfast          |
| 16 | Check emails and plan the day's priorities (15 min)        |
| 17 | Review calendar for any meetings or deadlines              |

Feel free to adjust times, add notes, or mark them as done when you
complete each step. Let me know if you'd like anything else!
```

### Simple Task Management (v1-v3)

All versions support standard TODO operations with natural language:

```
┌  Agentic Todo Lab v2 - LangChain
│
◇  Configuration ──────────────────────────────────────────────────
│  Model: local-model
│  Backend: http://localhost:1234/v1
├───────────────────────────────────────────────────────────────────
✔ Agent ready!

◆  You
│  Add a task to buy groceries tomorrow
└

⠋ Agent is thinking...
🔧 Tool: add_todo ({"title":"Buy groceries","dueDate":"2025-11-21"})
✓ Tool executed successfully

Assistant:
I've added "Buy groceries" to your TODO list with a due date of tomorrow
(2025-11-21). The task has been saved successfully!
```

## Getting Started

### Requirements

- Node.js 18+
- pnpm 9+
- An OpenAI-compatible chat API (LM Studio or OpenAI)

### Installation

```bash
git clone <this-repo-url>
cd agentic-todos
pnpm install
```

### Quick Start

1. **Start your LLM backend:**
   - LM Studio: Run with a chat model (e.g., `local-model` or any loaded model name)
   - OpenAI: Have your API key ready

2. **Configure environment:**
   ```bash
   export OPENAI_API_KEY=lm-studio
   export OPENAI_BASE_URL=http://localhost:1234/v1
   ```

3. **Run an agent:**
   ```bash
   pnpm dev:v1    # Manual agent
   pnpm dev:v2    # LangChain agent
   pnpm dev:v3    # LangGraph agent
   pnpm dev:v4    # LangGraph planner agent
   ```

## Architecture

### Shared Components

All versions share common packages:

- `@agentic-todos/domain` – TodoItem and TodoStatus types
- `@agentic-todos/store` – JSON-based persistence with search
- `@agentic-todos/config` – LLM configuration helper
- `@agentic-todos/agent-tools` – Five TODO tools (add, list, update, delete, search)

### Flow Comparison: v3 vs v4

```mermaid
flowchart LR
    subgraph V3["V3 - Single Node"]
        direction LR
        Start1([Start]) --> Agent1[Agent Node]
        Agent1 --> Tools1[Tools]
        Tools1 --> End1([End])
    end
    
    subgraph V4["V4 - Planner + Agent"]
        direction LR
        Start2([Start]) --> Planner[Planner Node]
        Planner --> Agent2[Agent Node]
        Agent2 --> Tools2[Tools]
        Tools2 --> Agent2
        Agent2 --> End2([End])
    end
    
    style Start1 fill:#e1f5ff
    style Agent1 fill:#b3e5fc
    style Tools1 fill:#81d4fa
    style End1 fill:#4fc3f7
    
    style Start2 fill:#fff9c4
    style Planner fill:#fff59d
    style Agent2 fill:#ffeb3b
    style Tools2 fill:#ffc107
    style End2 fill:#ff9800
```

### Version Details

**v1 – Manual Agent** (`apps/manual-agent`)
- Direct OpenAI SDK usage
- Custom tool-calling loop
- RAG-style search implementation
- Store: `todos.manual.json`

**v2 – LangChain Agent** (`apps/langchain-agent`)
- LangChain AgentExecutor
- DynamicTool bindings
- Standard agent loop
- Store: `todos-langchain.json`

**v3 – LangGraph Agent** (`apps/langgraph-agent`)
- Single-node StateGraph
- Simple agent architecture
- MemorySaver for state
- Store: `todos-langgraph.json`

**v4 – LangGraph Planner** (`apps/langgraph-planner-agent`)
- Two-node StateGraph (planner + executor)
- Multi-step plan generation
- Sequential execution
- Store: `todos-langgraph-planner.json`

## Available Commands

```bash
# Development
pnpm dev:v1|v2|v3|v4    # Run agent in dev mode

# Production
pnpm build:v1|v2|v3|v4  # Build agent
pnpm start:v1|v2|v3|v4  # Run built agent

# Testing
pnpm test               # Run all tests
pnpm test:v1|v2|v3|v4   # Test specific version
./test/run-all-tests.sh # Run full test suite

# Demos
pnpm demo:v2|v3|v4      # Run automated demo
pnpm demo:all           # Run all demos
```

## Documentation

- [`docs/llm-backend.md`](docs/llm-backend.md) – LLM backend configuration
- [`docs/agents.md`](docs/agents.md) – Agent usage and CLI details
- [`docs/architecture.md`](docs/architecture.md) – Architecture overview
- [`docs/testing.md`](docs/testing.md) – Testing details
- [`demo/README.md`](demo/README.md) – Demo script documentation

## License

MIT
