# LLM backend configuration (OpenAI‑compatible API)

All agents use the shared helper `@agentic-todos/config/resolveLLMConfig`
to decide which OpenAI‑compatible chat API to talk to.

See also:
- [Agent usage guide](agents.md) – How to run each agent
- [Architecture overview](architecture.md) – How agents are implemented
- [Main README](../README.md) – Project overview

Resolution logic:

1. Read `OPENAI_API_KEY`, `OPENAI_BASE_URL` and `OPENAI_MODEL`.
2. For any value that is missing, fall back to a local, LM Studio‑friendly
   default.

In practice this means:

- default `apiKey`: `"lm-studio"`
- default `baseURL`: `http://localhost:1234/v1`
- default `model`: `"local-model"`

so a fresh checkout will try to talk to a local LM Studio‑style server
using a generic `"local-model"` identifier unless you override those values.

## LM Studio (local server)

LM Studio can be used as an OpenAI‑compatible local endpoint. A typical
setup looks like:

```bash
export OPENAI_API_KEY=lm-studio
export OPENAI_BASE_URL=http://localhost:1234/v1
export OPENAI_MODEL=local-model
```

## OpenAI or other compatible API

Any OpenAI‑compatible endpoint can be used by setting `OPENAI_*`:

- `OPENAI_API_KEY` – your API key.
- `OPENAI_BASE_URL` – base URL of the server (optional, for non‑default
  endpoints such as LM Studio or proxy servers).
- `OPENAI_MODEL` – model identifier to use (optional, defaults to
  `"local-model"`).

Examples:

```bash
# OpenAI directly (official endpoint)
export OPENAI_API_KEY=sk-...
unset OPENAI_BASE_URL   # use SDK default
unset OPENAI_MODEL      # or set to your preferred model

# Custom compatible server
export OPENAI_API_KEY=your-key
export OPENAI_BASE_URL=https://your-server/v1
export OPENAI_MODEL=local-model
```

In short: the agents always use the `OPENAI_*` environment variables to
discover where to send requests; LM Studio is just the default local
value for those variables.
