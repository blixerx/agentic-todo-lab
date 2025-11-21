# Architecture overview (v1–v4)

All variants share the same TODO domain model and store, and differ only
in how they orchestrate the language model and tools.

See also:
- [Agent usage guide](agents.md) – How to run each agent
- [LLM backend configuration](llm-backend.md) – Setting up your LLM provider
- [Testing](testing.md) – Testing details
- [Main README](../README.md) – Project overview

### Tooling & validation

All variants share a single set of TODO tools in `@agentic-todos/agent-tools`.
These tools are implemented with LangChain’s modern `tool()` helper and Zod
schemas, so v2–v4 get structured, type‑checked arguments by default while
legacy JSON‑string callers (tests, demos) remain supported.

## v1 – manual agent (CLI)

Files:

- `apps/manual-agent/src/agent.ts` – main loop, hand‑rolled tool‑calling
  on top of the LM Studio / OpenAI chat API.
- `apps/manual-agent/src/todoStore.ts` – persistent TODO store +
  simple search.
- `apps/manual-agent/todos.manual.json` – local JSON file with tasks
  (created automatically on first write).

Flow:

```mermaid
flowchart LR
    User[User Input] --> Agent[Agent Loop]
    Agent --> Model[Chat Model]
    Model --> Parse{Parse Response}
    Parse -->|Tool Call| RunTool[Run Tool]
    Parse -->|Text| Output[Print Text]
    RunTool --> Store[TodoStore<br/>todos.manual.json]
    Store --> Agent
    
    style User fill:#e3f2fd
    style Agent fill:#90caf9
    style Model fill:#64b5f6
    style Parse fill:#42a5f5
    style RunTool fill:#2196f3
    style Store fill:#1e88e5
    style Output fill:#1565c0
```

## v2 – LangChain agent

Key file:

- `apps/langchain-agent/src/index.ts`

Flow:

```mermaid
flowchart LR
    User[User Input] --> Executor[AgentExecutor]
    Executor --> Agent[LangChain Agent]
    Agent --> ChatOpenAI[ChatOpenAI]
    ChatOpenAI --> Tools[Tools<br/>DynamicTool]
    Tools --> Store[TodoStore<br/>todos-langchain.json]
    Store --> Executor
    
    style User fill:#e3f2fd
    style Executor fill:#90caf9
    style Agent fill:#64b5f6
    style ChatOpenAI fill:#42a5f5
    style Tools fill:#2196f3
    style Store fill:#1e88e5
```

Compared to v1, LangChain:

- manages the Thought → Action → Observation loop,
- provides a uniform `executor.invoke({ input })` API,
- logs internal reasoning and tool calls when `verbose: true`.

## v3 – LangGraph agent

Key file:

- `apps/langgraph-agent/src/index.ts`

Graph:

```mermaid
flowchart LR
    Start([Start]) --> Agent[todo_agent Node]
    Agent --> Tools[ChatOpenAI + Tools]
    Tools --> Store[TodoStore<br/>todos-langgraph.json]
    Store --> Agent
    Agent --> End([End])
    
    style Start fill:#f3e5f5
    style Agent fill:#ce93d8
    style Tools fill:#ba68c8
    style Store fill:#ab47bc
    style End fill:#9c27b0
```

Flow for a single query:

```mermaid
flowchart LR
    User[User Input] --> Invoke[Graph.invoke]
    Invoke --> Agent[todo_agent Node]
    Agent --> ChatOpenAI[ChatOpenAI]
    ChatOpenAI --> Tools[Tools<br/>add/list/update/delete/search]
    Tools --> Store[TodoStore<br/>todos-langgraph.json]
    Store --> State[state.output]
    State --> CLI[CLI Output]
    
    style User fill:#f3e5f5
    style Invoke fill:#ce93d8
    style Agent fill:#ba68c8
    style ChatOpenAI fill:#ab47bc
    style Tools fill:#9c27b0
    style Store fill:#8e24aa
    style State fill:#7b1fa2
    style CLI fill:#6a1b9a
```

## v4 – LangGraph planner agent

Key file:

- `apps/langgraph-planner-agent/src/index.ts`

Graph:

```mermaid
flowchart LR
    Start([Start]) --> Planner[planner Node]
    Planner --> Agent[todo_agent Node]
    Agent --> Tools[ChatOpenAI + Tools]
    Tools --> Store[TodoStore<br/>todos-langgraph-planner.json]
    Store --> Agent
    Agent --> End([End])
    
    style Start fill:#fff9c4
    style Planner fill:#fff59d
    style Agent fill:#ffeb3b
    style Tools fill:#ffc107
    style Store fill:#ff9800
    style End fill:#f57c00
```

Flow for a single query:

```mermaid
flowchart LR
    User[User Input] --> Invoke[Graph.invoke]
    Invoke --> Planner[planner Node]
    Planner --> Plan[state.plan]
    Plan --> Agent[todo_agent Node]
    Agent --> ChatOpenAI[ChatOpenAI]
    ChatOpenAI --> Tools[Tools]
    Tools --> Store[TodoStore<br/>todos-langgraph-planner.json]
    Store --> Messages[state.messages]
    Messages --> CLI[CLI Output]
    
    style User fill:#fff9c4
    style Invoke fill:#fff59d
    style Planner fill:#ffeb3b
    style Plan fill:#ffc107
    style Agent fill:#ff9800
    style ChatOpenAI fill:#f57c00
    style Tools fill:#ef6c00
    style Store fill:#e65100
    style Messages fill:#ff6f00
    style CLI fill:#ff8f00
```
