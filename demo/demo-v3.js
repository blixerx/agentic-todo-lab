#!/usr/bin/env node

import { fileURLToPath } from "url";
import { dirname, join } from "path";
import { runDemo, clearScreen, COMMON_DEMO_STEPS } from "./demo-utils.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = join(__dirname, "..");

clearScreen();

await runDemo({
  version: "V3 - LangGraph Agent",
  command: "pnpm dev:v3",
  cwd: projectRoot,
  steps: COMMON_DEMO_STEPS,
});

