/**
 * CLI entrypoint for the v1 manual TODO agent.
 *
 * Responsibilities:
 * - render the interactive terminal UI (clack/chalk/ora),
 * - wire user input into the core agent logic (`agentCore`),
 * - maintain the conversation loop and exit handling.
 */
import process from "process";
import path from "path";
import * as clack from "@clack/prompts";
import chalk from "chalk";
import ora from "ora";

import { TodoStore } from "./todoStore.js";
import { resolveLLMConfig } from "@agentic-todos/config";
import {
  SYSTEM_PROMPT,
  type ChatMessage,
  makeClient,
  parseToolCall,
  chatOnce,
  runTool,
} from "./agentCore.js";

async function main() {
  const cfg = resolveLLMConfig();
  const model = cfg.model;
  const client = makeClient();
  const store = new TodoStore({
    filePath: "todos.manual.json",
  });

  // Check if running in demo mode (for automated demos)
  const isDemoMode = process.env.DEMO_MODE === "true";

  // Beautiful intro with clack
  if (!isDemoMode) {
    console.clear();
  }

  clack.intro(chalk.bgCyan(chalk.black(" Agentic Todo Lab v1 ")));

  clack.note(
    `${chalk.cyan("Model:")} ${model}\n${chalk.cyan("Backend:")} ${cfg.baseURL}`,
    "Configuration"
  );

  console.log(chalk.dim("Type what you want to do, or 'exit' to quit.\n"));

  const conversation: ChatMessage[] = [
    { role: "system", content: SYSTEM_PROMPT },
  ];

  // main REPL loop
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const userInput = await clack.text({
      message: chalk.bold("You"),
      placeholder: "What would you like to do?",
      validate: (value) => {
        if (!value) return "Please enter a message";
      },
    });

    // Handle cancellation (Ctrl+C)
    if (clack.isCancel(userInput)) {
      clack.cancel(chalk.yellow("Operation cancelled"));
      process.exit(0);
    }

    const input = String(userInput).trim();
    if (!input) continue;

    if (["exit", "quit"].includes(input.toLowerCase())) {
      clack.outro(chalk.green("Goodbye! 👋"));
      break;
    }

    conversation.push({ role: "user", content: input });

    // Agent thinking loop with spinner
    for (let i = 0; i < 5; i += 1) {
      const spinner = ora({
        text: chalk.dim("Agent is thinking..."),
        color: "cyan",
      }).start();

      const reply = await chatOnce(client, conversation, model);
      const toolCall = parseToolCall(reply);

      spinner.stop();

      if (!toolCall) {
        // Final answer from assistant
        console.log(chalk.green("Assistant:"), reply);
        console.log(); // Empty line for spacing
        conversation.push({ role: "assistant", content: reply });
        break;
      }

      // Tool call detected
      const { tool, arguments: args } = toolCall;
      clack.log.step(
        chalk.blue("🔧 Tool:") + " " + chalk.yellow(tool) +
        chalk.dim(` (${JSON.stringify(args)})`)
      );

      const result = runTool(store, tool, args);

      // Show tool result
      if ((result as any).error) {
        clack.log.error(chalk.red((result as any).error));
      } else {
        clack.log.success(chalk.green("✓ Tool executed successfully"));
      }

      conversation.push({
        role: "assistant",
        content: JSON.stringify(toolCall),
      });
      conversation.push({
        role: "tool",
        name: tool,
        content: JSON.stringify(result),
      });
    }
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  // eslint-disable-next-line @typescript-eslint/no-floating-promises
  main();
}

export { runTool } from "./agentCore.js";
