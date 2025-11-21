# Demo Scripts

Automated demo scripts for recording screen videos of each agent version.

See also:
- [Main README](../README.md) – Project overview
- [Agent usage guide](../docs/agents.md) – How to run each agent
- [Architecture overview](../docs/architecture.md) – How agents are implemented

## Usage

```bash
# Individual demos
./demo/run-demo.sh v2
./demo/run-demo.sh v3
./demo/run-demo.sh v4

# All demos
./demo/run-demo.sh all

# Or use pnpm
pnpm demo:v2
pnpm demo:v3
pnpm demo:v4
pnpm demo:v4:showcase  # Best use case for v4 - complex project planning
pnpm demo:all
```

## Demo Scenarios

**V2, V3:** Standard workflow (add, list, update, search todos)

**V4:** Multi-step planning (creates morning routine with 5 tasks)

**V4 Showcase** (`demo-v4-showcase.js`): **Short demo for README GIF** - Quick, focused demonstration showing the planner breaking down a complex request (morning routine with 5 tasks) and executing it automatically. Perfect for recording a concise GIF that showcases v4's multi-step planning capabilities in just a few seconds.

## Recording

Before recording:
```bash
chmod +x demo/run-demo.sh
rm -f apps/*/todos-*.json
```

Start recording, run demo script, let it complete automatically.

## Customization

Edit `demo/demo-utils.js` to change typing speed and pause duration.

Edit individual demo files (`demo/demo-v2.js`, etc.) to modify scenarios.

## Requirements

- Node.js 18+
- pnpm
- LLM backend configured (LM Studio or OpenAI API)

