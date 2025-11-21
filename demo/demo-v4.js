#!/usr/bin/env node

import { fileURLToPath } from "url";
import { dirname, join } from "path";
import { runDemo, clearScreen } from "./demo-utils.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = join(__dirname, "..");

clearScreen();

// V4 has a planner, so we'll showcase multi-step planning
const V4_DEMO_STEPS = [
  {
    text: "Create a morning routine with 5 tasks: wake up at 6am, exercise for 30 minutes, take a shower, eat breakfast, and review daily goals",
    pause: 5000, // Longer pause for planner to work
  },
  {
    text: "Show me all my todos",
    pause: 3000,
  },
  {
    text: "Add a todo to buy groceries",
    pause: 3000,
  },
  {
    text: "Add a todo to walk the dog",
    pause: 3000,
  },
  {
    text: "List all todos",
    pause: 3000,
  },
  {
    text: "Mark the exercise todo as done",
    pause: 3000,
  },
  {
    text: "Search for todos about morning",
    pause: 3000,
  },
];

await runDemo({
  version: "V4 - LangGraph Planner Agent",
  command: "pnpm dev:v4",
  cwd: projectRoot,
  steps: V4_DEMO_STEPS,
});

