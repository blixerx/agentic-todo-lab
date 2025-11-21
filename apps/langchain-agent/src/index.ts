/**
 * CLI entrypoint for the v2 LangChain-based TODO agent.
 *
 * Responsibilities:
 * - create a LangChain `AgentExecutor` over the shared TODO tools,
 * - render the interactive terminal UI,
 * - forward user input to the executor until the user exits.
 */
import process from "process";
import path from "path";
import * as clack from "@clack/prompts";
import chalk from "chalk";
import ora from "ora";

import {
  ChatPromptTemplate,
  MessagesPlaceholder,
} from "@langchain/core/prompts";
import { ChatOpenAI } from "@langchain/openai";
import { AgentExecutor, createToolCallingAgent } from "langchain/agents";

import { TodoStore } from "./todoStore.js";
import { resolveLLMConfig } from "@agentic-todos/config";
import { createTodoTools } from "@agentic-todos/agent-tools";

/**
 * System prompt used by the LangChain-powered TODO agent (v2).
 *
 * It describes available tools and guides the agent to decide when
 * to call a tool versus answering directly.
 */
const SYSTEM_PROMPT = `
You are an AI TODO assistant orchestrated through LangChain tools.
Always answer in clear, concise English.

You have tools to manage a persistent TODO list (add, list, update, delete, search).
Always think step-by-step and decide whether you need to call a tool.
If you don't need a tool (for example, greeting or explanation), answer directly.
When you change TODOs, briefly explain what you did.

`;

/**
 * Build a LangChain {@link AgentExecutor} wired up to the shared TODO tools.
 *
 * The executor encapsulates the Thought → Action → Observation loop and
 * exposes a simple `executor.invoke({ input })` interface to the CLI.
 */
async function createExecutor(store: TodoStore) {
  const tools = createTodoTools(store);

  const llm = resolveLLMConfig();

  const model = new ChatOpenAI(
    {
      temperature: 0.2,
      modelName: llm.model,
      apiKey: llm.apiKey,
    },
    llm.baseURL ? { baseURL: llm.baseURL } : undefined
  );

  const prompt = ChatPromptTemplate.fromMessages([
    ["system", SYSTEM_PROMPT.trim()],
    ["human", "{input}"],
    new MessagesPlaceholder("agent_scratchpad"),
  ]);

  const agent = createToolCallingAgent({
    llm: model,
    tools,
    prompt,
  });

  const executor = new AgentExecutor({
    agent,
    tools,
    verbose: false,
  });

  return executor;
}

async function main() {
  console.clear();

  clack.intro(chalk.bgBlue(chalk.black(" Agentic Todo Lab v2 - LangChain ")));

  const llmConfig = resolveLLMConfig();

  clack.note(
    [
      chalk.dim("Model:") + " " + chalk.cyan(llmConfig.model),
      chalk.dim("Backend:") + " " + chalk.cyan(llmConfig.baseURL || "OpenAI"),
    ].join("\n"),
    "Configuration"
  );

  const store = new TodoStore({
    filePath: path.join(process.cwd(), "apps", "langchain-agent", "todos-langchain.json"),
  });

  const spinner = ora({
    text: chalk.dim("Initializing LangChain agent..."),
    color: "blue",
  }).start();

  const executor = await createExecutor(store);

  spinner.succeed(chalk.green("Agent ready!"));
  console.log();

  clack.note(
    chalk.dim("Type your requests naturally. Type 'exit' or 'quit' to stop."),
    "How to use"
  );
  console.log();

  try {
    // eslint-disable-next-line no-constant-condition
    while (true) {
      const userInput = await clack.text({
        message: chalk.bold("You"),
        placeholder: "What would you like to do?",
        validate: (value) => {
          if (!value) return "Please enter a message";
        },
      });

      if (clack.isCancel(userInput)) {
        clack.cancel(chalk.yellow("Operation cancelled."));
        break;
      }

      const input = userInput.trim();
      if (!input) continue;

      if (["exit", "quit"].includes(input.toLowerCase())) {
        clack.outro(chalk.green("Goodbye! 👋"));
        break;
      }

      const thinkingSpinner = ora({
        text: chalk.dim("Agent is thinking..."),
        color: "blue",
      }).start();

      try {
        const result = await executor.invoke({ input });
        thinkingSpinner.stop();

        console.log();
        console.log(chalk.bold.blue("Assistant:"));
        console.log(chalk.white(result.output));
        console.log();
      } catch (error) {
        thinkingSpinner.fail(chalk.red("Error occurred"));
        console.error(chalk.red("Error:"), error);
        console.log();
      }
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes("User force closed")) {
      clack.outro(chalk.yellow("Interrupted. Goodbye! 👋"));
    } else {
      throw error;
    }
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  // eslint-disable-next-line @typescript-eslint/no-floating-promises
  main();
}
