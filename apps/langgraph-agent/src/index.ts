/**
 * CLI entrypoint for the v3 single-node LangGraph TODO agent.
 *
 * Responsibilities:
 * - build a LangGraph `StateGraph` over the shared TODO tools,
 * - render the interactive terminal UI,
 * - dispatch each user input as a separate graph run.
 */
import process from "process";
import path from "path";
import * as clack from "@clack/prompts";
import chalk from "chalk";
import ora from "ora";

import {
  HumanMessage,
  SystemMessage,
} from "@langchain/core/messages";
import { ChatOpenAI } from "@langchain/openai";
import { Annotation, END, MemorySaver, StateGraph } from "@langchain/langgraph";
import { ToolNode } from "@langchain/langgraph/prebuilt";
import { AIMessage } from "@langchain/core/messages";

import { TodoStore } from "./todoStore.js";
import { resolveLLMConfig } from "@agentic-todos/config";
import { createTodoTools } from "@agentic-todos/agent-tools";

/**
 * System prompt used by the single-node LangGraph TODO agent (v3).
 */
const SYSTEM_PROMPT = `
You are an AI TODO assistant running inside a LangGraph.
Always answer in clear, concise English.

You have tools to manage a persistent TODO list (add, list, update, delete, search).
Always think step-by-step, decide whether you need to call a tool,
and summarize what you did for the user.

`;

// Graph state:
// - input: user request text
// - output: final assistant response text (including any tool effects)
// - messages: conversation messages for tool calling loop
const GraphAnnotation = Annotation.Root({
  input: Annotation<string>(),
  output: Annotation<string>(),
  messages: Annotation<any[]>({
    reducer: (left: any[], right: any[]) => left.concat(right),
    default: () => [],
  }),
});

type GraphState = typeof GraphAnnotation.State;

/**
 * Build and compile a simple LangGraph StateGraph for TODO interactions.
 *
 * The graph has a single node ("todo_agent") that:
 * - receives the user input,
 * - invokes the model with bound tools,
 * - writes the final answer into `output`.
 */
async function buildGraph(store: TodoStore) {
  const tools = createTodoTools(store);
  const llm = resolveLLMConfig();

  const baseModel = new ChatOpenAI(
    {
      temperature: 0.2,
      modelName: llm.model,
      apiKey: llm.apiKey,
    },
    llm.baseURL ? { baseURL: llm.baseURL } : undefined
  );

  const model = baseModel.bindTools(tools);

  const agentNode = async (
    state: GraphState
  ): Promise<Partial<GraphState>> => {
    // Initialize messages if empty (first call)
    if (!state.messages || state.messages.length === 0) {
      state.messages = [
        new SystemMessage(SYSTEM_PROMPT.trim()),
        new HumanMessage(state.input),
      ];
    }
    
    const response = await model.invoke(state.messages);

    // If there are tool calls, we need to execute them
    const aiResponse = response as AIMessage;
    if (aiResponse.tool_calls && aiResponse.tool_calls.length > 0) {
      return { messages: [response] };
    }

    // No tool calls, return final answer
    const text =
      typeof response.content === "string"
        ? response.content
        : JSON.stringify(response.content);

    return { output: text, messages: [response] };
  };

  const toolNode = new ToolNode(tools);

  function shouldContinue(state: GraphState): "tools" | typeof END {
    if (!state.messages || state.messages.length === 0) {
      return END;
    }
    const lastMessage = state.messages[state.messages.length - 1] as AIMessage;
    if (lastMessage?.tool_calls && lastMessage.tool_calls.length > 0) {
      return "tools";
    }
    return END;
  }

  const graph = new StateGraph(GraphAnnotation)
    .addNode("todo_agent", agentNode)
    .addNode("tools", toolNode)
    .addEdge("__start__", "todo_agent")
    .addConditionalEdges("todo_agent", shouldContinue)
    .addEdge("tools", "todo_agent");

  const checkpointer = new MemorySaver();
  return graph.compile({ checkpointer });
}

async function main() {
  console.clear();

  clack.intro(chalk.bgMagenta(chalk.black(" Agentic Todo Lab v3 - LangGraph ")));

  const llmConfig = resolveLLMConfig();

  clack.note(
    [
      chalk.dim("Model:") + " " + chalk.cyan(llmConfig.model),
      chalk.dim("Backend:") + " " + chalk.cyan(llmConfig.baseURL || "OpenAI"),
      chalk.dim("Graph:") + " " + chalk.cyan("Single-node StateGraph"),
    ].join("\n"),
    "Configuration"
  );

  const store = new TodoStore({
    filePath: path.join(process.cwd(), "apps", "langgraph-agent", "todos-langgraph.json"),
  });

  const spinner = ora({
    text: chalk.dim("Building LangGraph..."),
    color: "magenta",
  }).start();

  const app = await buildGraph(store);

  spinner.succeed(chalk.green("Graph ready!"));
  console.log();

  clack.note(
    chalk.dim("Each request creates a new thread. Type 'exit' or 'quit' to stop."),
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

      const threadId = `thread-${Date.now()}`;

      const thinkingSpinner = ora({
        text: chalk.dim("Graph is processing..."),
        color: "magenta",
      }).start();

      try {
        const result = await app.invoke(
          {
            input,
            output: "",
            messages: [],
          },
          {
            configurable: { thread_id: threadId },
          }
        );

        thinkingSpinner.stop();

        console.log();
        console.log(chalk.bold.magenta("Assistant:"));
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
