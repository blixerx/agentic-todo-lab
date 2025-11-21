#!/usr/bin/env node

/**
 * Interactive Demo Script
 * 
 * This script provides a more controlled demo experience where you can:
 * - Choose which version to demo
 * - Step through commands one at a time
 * - Perfect for live presentations or when you want more control
 */

import { spawn } from "child_process";
import { createInterface } from "readline";
import { setTimeout as sleep } from "timers/promises";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = join(__dirname, "..");

// Demo scenarios
const SCENARIOS = {
  v1: {
    name: "V1 - Manual Agent",
    command: "pnpm dev:v1",
    steps: [
      "Add a todo to buy groceries",
      "Add a todo to walk the dog",
      "Add a todo to read a book",
      "Show me all my todos",
      "Mark the first todo as done",
      "Search for todos about dog",
      "List all todos",
    ],
  },
  v2: {
    name: "V2 - LangChain Agent",
    command: "pnpm dev:v2",
    steps: [
      "Add a todo to buy groceries",
      "Add a todo to walk the dog",
      "Add a todo to read a book",
      "Show me all my todos",
      "Mark the first todo as done",
      "Search for todos about dog",
      "List all todos",
    ],
  },
  v3: {
    name: "V3 - LangGraph Agent",
    command: "pnpm dev:v3",
    steps: [
      "Add a todo to buy groceries",
      "Add a todo to walk the dog",
      "Add a todo to read a book",
      "Show me all my todos",
      "Mark the first todo as done",
      "Search for todos about dog",
      "List all todos",
    ],
  },
  v4: {
    name: "V4 - LangGraph Planner Agent",
    command: "pnpm dev:v4",
    steps: [
      "Create a morning routine with 5 tasks: wake up at 6am, exercise for 30 minutes, take a shower, eat breakfast, and review daily goals",
      "Show me all my todos",
      "Add a todo to buy groceries",
      "Add a todo to walk the dog",
      "List all todos",
      "Mark the exercise todo as done",
      "Search for todos about morning",
    ],
  },
};

// Type text character by character
async function typeText(text, delay = 50) {
  for (const char of text) {
    process.stdout.write(char);
    await sleep(delay);
  }
}

// Main interactive demo
async function runInteractiveDemo() {
  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const question = (prompt) =>
    new Promise((resolve) => rl.question(prompt, resolve));

  console.clear();
  console.log("╔════════════════════════════════════════════════════════════╗");
  console.log("║         Agentic Todo Lab - Interactive Demo               ║");
  console.log("╚════════════════════════════════════════════════════════════╝\n");

  console.log("Available versions:");
  console.log("  1. V1 - Manual Agent");
  console.log("  2. V2 - LangChain Agent");
  console.log("  3. V3 - LangGraph Agent");
  console.log("  4. V4 - LangGraph Planner Agent\n");

  const choice = await question("Choose version (1-4): ");
  const versionMap = { 1: "v1", 2: "v2", 3: "v3", 4: "v4" };
  const version = versionMap[choice];

  if (!version) {
    console.log("Invalid choice!");
    rl.close();
    return;
  }

  const scenario = SCENARIOS[version];
  console.log(`\n✓ Selected: ${scenario.name}\n`);
  console.log("Demo commands:");
  scenario.steps.forEach((step, i) => {
    console.log(`  ${i + 1}. ${step}`);
  });

  console.log("\n" + "─".repeat(60));
  console.log("Press ENTER to execute each command");
  console.log("Type 'skip' to skip a command");
  console.log("Type 'exit' to quit");
  console.log("─".repeat(60) + "\n");

  await question("Press ENTER to start the agent...");

  console.log(`\nStarting ${scenario.name}...\n`);

  // Note: This is a simplified version
  // In a real scenario, you would spawn the agent and interact with it
  // For now, we'll just show the commands

  for (let i = 0; i < scenario.steps.length; i++) {
    const step = scenario.steps[i];
    const response = await question(`\n[${i + 1}/${scenario.steps.length}] Press ENTER to execute: "${step}" (or 'skip'/'exit'): `);

    if (response.toLowerCase() === "exit") {
      console.log("\nExiting demo...");
      break;
    }

    if (response.toLowerCase() === "skip") {
      console.log("⊘ Skipped");
      continue;
    }

    console.log("\n> Typing command...");
    await typeText(step, 30);
    console.log("\n✓ Command sent!");
    console.log("  (Waiting for agent response...)");
    await sleep(1000);
  }

  console.log("\n" + "═".repeat(60));
  console.log("Demo complete!");
  console.log("═".repeat(60) + "\n");

  rl.close();
}

runInteractiveDemo().catch(console.error);
