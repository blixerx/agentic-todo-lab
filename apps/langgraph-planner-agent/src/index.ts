/**
 * CLI entrypoint for the v4 planner + executor LangGraph TODO agent.
 *
 * Responsibilities:
 * - build a two-node `StateGraph` (planner + agent + tools),
 * - render the interactive terminal UI,
 * - run the planning/execution loop per user request.
 */
import process from "process";
import path from "path";
import * as clack from "@clack/prompts";
import chalk from "chalk";
import ora from "ora";

import {
  BaseMessage,
  HumanMessage,
  SystemMessage,
} from "@langchain/core/messages";
import { ChatOpenAI } from "@langchain/openai";
import { Annotation, MemorySaver, StateGraph } from "@langchain/langgraph";
import { ToolNode } from "@langchain/langgraph/prebuilt";

import { TodoStore } from "./todoStore.js";
import { resolveLLMConfig } from "@agentic-todos/config";
import { createTodoTools } from "@agentic-todos/agent-tools";

/**
 * System prompt used by the planner + executor LangGraph TODO agent (v4).
 *
 * The prompt reinforces that the agent must execute each step of the
 * generated plan via concrete tool calls instead of summarizing only.
 */
const SYSTEM_PROMPT = `
You are an AI TODO assistant running inside a LangGraph.
Always answer in clear, concise English.

You have tools to manage a persistent TODO list (add, list, update, delete, search).

IMPORTANT: When you receive an execution plan, you MUST execute EACH step in the plan
by calling the appropriate tools. If the plan has 5 steps, you should make 5 tool calls.
Do NOT just create a single TODO about the plan - actually execute the plan steps.

Always think step-by-step, decide whether you need to call a tool,
and summarize what you did for the user.

`;

// Graph state:
// - input: original user request
// - plan: planner's numbered execution plan as text
// - messages: conversation + tool messages accumulated across steps
const GraphAnnotation = Annotation.Root({
  input: Annotation<string>(),
  plan: Annotation<string>(),
  messages: Annotation<BaseMessage[]>({
    reducer: (left: BaseMessage[], right: BaseMessage[]) =>
      left.concat(right),
    default: () => [],
  }),
});

type GraphState = typeof GraphAnnotation.State;

/**
 * Build and compile a two-node LangGraph StateGraph with a planner.
 *
 * Nodes:
 * - "planner": produces a numbered execution plan from the user input.
 * - "agent": executes that plan by calling tools until no further
 *   `tool_calls` are present.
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

  const plannerModel = baseModel;
  const agentModel = baseModel.bindTools(tools);

  const plannerNode = async (
    state: GraphState
  ): Promise<Partial<GraphState>> => {
    const planResponse = await plannerModel.invoke([
      new SystemMessage(
        [
          "You are a planning assistant for a TODO agent.",
          "Given the user's request, produce a short, numbered plan",
          "of concrete steps the agent should take using its tools.",
          "The agent has these tools: add_todo, list_todos, update_todo, delete_todo, search_todos.",
          "Be specific about what the agent should do in each step.",
          "If the user wants to create multiple items, list each one as a separate step.",
          "Do not execute tools yourself, only describe the plan.",
        ].join(" ")
      ),
      new HumanMessage(state.input),
    ]);
    const plan =
      typeof planResponse.content === "string"
        ? planResponse.content
        : JSON.stringify(planResponse.content);
    // eslint-disable-next-line no-console
    console.log("\n[planner] Generated plan:\n", plan, "\n");

    const messages: BaseMessage[] = [
      new SystemMessage(SYSTEM_PROMPT.trim()),
      new HumanMessage(
        `User request: ${state.input}\n\n` +
        `Execution plan:\n${plan}\n\n` +
        `EXECUTE each step in the plan above by calling the appropriate tools. ` +
        `If the plan has multiple steps, make multiple tool calls to complete all of them.`
      ),
    ];
    return { plan, messages };
  };

  const agentNode = async (
    state: GraphState
  ): Promise<Partial<GraphState>> => {
    const response = await agentModel.invoke(state.messages);
    return { messages: [response] };
  };

  const toolNode = new ToolNode(tools);

  const graph = new StateGraph(GraphAnnotation)
    .addNode("planner", plannerNode)
    .addNode("agent", agentNode)
    .addNode("tools", toolNode)
    .addEdge("__start__", "planner")
    .addEdge("planner", "agent")
    .addConditionalEdges("agent", shouldContinue)
    .addEdge("tools", "agent");

  const checkpointer = new MemorySaver();
  return graph.compile({ checkpointer });
}

function shouldContinue(state: GraphState): "tools" | "__end__" {
  const { messages } = state;
  const lastMessage = messages[messages.length - 1] as any;
  if (lastMessage.tool_calls && lastMessage.tool_calls.length > 0) {
    return "tools";
  }
  return "__end__";
}

async function main() {
  console.clear();

  clack.intro(chalk.bgYellow(chalk.black(" Agentic Todo Lab v4 - LangGraph Planner ")));

  const llmConfig = resolveLLMConfig();

  clack.note(
    [
      chalk.dim("Model:") + " " + chalk.cyan(llmConfig.model),
      chalk.dim("Backend:") + " " + chalk.cyan(llmConfig.baseURL || "OpenAI"),
      chalk.dim("Graph:") + " " + chalk.cyan("Two-node StateGraph (Planner + Agent)"),
      chalk.dim("Special:") + " " + chalk.yellow("Multi-step execution!"),
    ].join("\n"),
    "Configuration"
  );

  const store = new TodoStore({
    filePath: path.join(
      process.cwd(),
      "apps",
      "langgraph-planner-agent",
      "todos-langgraph-planner.json"
    ),
  });

  const spinner = ora({
    text: chalk.dim("Building LangGraph with planner..."),
    color: "yellow",
  }).start();

  const app = await buildGraph(store);

  spinner.succeed(chalk.green("Graph ready!"));
  console.log();

  clack.note(
    chalk.dim("This version plans first, then executes. Type 'exit' or 'quit' to stop."),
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
        text: chalk.dim("Planning and executing..."),
        color: "yellow",
      }).start();

      try {
        const result = await app.invoke(
          {
            input,
            plan: "",
            messages: [],
          },
          {
            configurable: { thread_id: threadId },
          }
        );

        // Find the last AI message (skip tool messages)
        // Tool messages have type "tool", we want the last "ai" message
        let lastAiMessage: BaseMessage | null = null;
        for (let i = result.messages.length - 1; i >= 0; i--) {
          const msg = result.messages[i];
          // Check if it's an AI message by checking the message type
          const msgType = (msg as any).getType?.() || (msg as any)._getType?.();
          if (msgType === "ai") {
            lastAiMessage = msg;
            break;
          }
        }

        // Fallback to last message if no AI message found
        const messageToDisplay = lastAiMessage || result.messages[result.messages.length - 1] as BaseMessage;
        
        const content = messageToDisplay.content;
        const output = typeof content === "string" 
          ? content 
          : JSON.stringify(content, null, 2);

        thinkingSpinner.stop();

        console.log();
        console.log(chalk.bold.yellow("Assistant:"));
        console.log(chalk.white(output));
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
