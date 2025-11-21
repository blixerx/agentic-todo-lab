import { spawn } from "child_process";
import { setTimeout as sleep } from "timers/promises";

/**
 * Simulates typing by sending characters one at a time with delays
 * @param {import('child_process').ChildProcess} process - The process to write to
 * @param {string} text - The text to type
 * @param {number} charDelay - Delay between characters in ms (default: 50)
 */
export async function typeText(process, text, charDelay = 50) {
  // Ensure stdin is writable
  if (!process.stdin.writable) {
    await sleep(100);
  }
  
  for (const char of text) {
    if (process.stdin.writable) {
      process.stdin.write(char);
      await sleep(charDelay);
    }
  }
}

/**
 * Sends a command to the process (types it and presses enter)
 * @param {import('child_process').ChildProcess} process - The process to write to
 * @param {string} command - The command to send
 * @param {number} charDelay - Delay between characters in ms
 */
export async function sendCommand(process, command, charDelay = 50) {
  await typeText(process, command, charDelay);
  process.stdin.write("\n");
  // Ensure the input is flushed
  await sleep(100);
}

/**
 * Waits for a specific amount of time
 * @param {number} ms - Milliseconds to wait
 */
export async function pause(ms) {
  await sleep(ms);
}

/**
 * Spawns an agent process
 * @param {string} command - The command to run (e.g., 'pnpm dev:v1')
 * @param {string} cwd - Working directory
 * @returns {import('child_process').ChildProcess}
 */
export function spawnAgent(command, cwd) {
  const [cmd, ...args] = command.split(" ");
  const proc = spawn(cmd, args, {
    cwd,
    stdio: ["pipe", "inherit", "inherit"],
    shell: true,
  });

  // Ensure stdin is properly set up
  proc.stdin.setDefaultEncoding('utf8');
  
  // Handle errors
  proc.on('error', (err) => {
    console.error('Agent process error:', err);
  });

  return proc;
}

/**
 * Runs a demo scenario
 * @param {Object} config - Demo configuration
 * @param {string} config.version - Version name (e.g., 'v1')
 * @param {string} config.command - Command to start the agent
 * @param {string} config.cwd - Working directory
 * @param {Array<{text: string, delay?: number, pause?: number}>} config.steps - Demo steps
 */
export async function runDemo(config) {
  const { version, command, cwd, steps } = config;

  // Don't print demo banner - let the agent's own banner show
  const agent = spawnAgent(command, cwd);

  // Wait for agent to fully start, show its banner, and be ready for input
  // v4 needs extra time to build the graph
  const isV4 = version.includes("v4") || version.includes("V4");
  const initialWait = isV4 ? 8000 : 5000;
  await pause(initialWait);

  // Execute demo steps
  for (const step of steps) {
    const charDelay = step.delay || 30;
    const pauseAfter = step.pause || 2000;

    // Small delay before sending to ensure prompt is ready
    await pause(500);
    
    // Don't print typing message - let the agent output be clean
    await sendCommand(agent, step.text, charDelay);
    // Wait longer for agent to process and respond
    await pause(pauseAfter);
  }

  // Exit the agent
  await sendCommand(agent, "exit", 50);
  await pause(2000);

  agent.kill();
}

/**
 * Clears the terminal screen
 */
export function clearScreen() {
  process.stdout.write("\x1Bc");
}

/**
 * Prints a banner
 * @param {string} text - Banner text
 */
export function printBanner(text) {
  const width = 60;
  const padding = Math.max(0, Math.floor((width - text.length - 2) / 2));
  console.log("\n" + "=".repeat(width));
  console.log(" ".repeat(padding) + text);
  console.log("=".repeat(width) + "\n");
}

/**
 * Demo steps for a typical TODO workflow
 */
export const COMMON_DEMO_STEPS = [
  {
    text: "Add a todo to buy groceries",
    pause: 3000,
  },
  {
    text: "Add a todo to walk the dog",
    pause: 3000,
  },
  {
    text: "Add a todo to read a book",
    pause: 3000,
  },
  {
    text: "Show me all my todos",
    pause: 3000,
  },
  {
    text: "Mark the first todo as done",
    pause: 3000,
  },
  {
    text: "Search for todos about dog",
    pause: 3000,
  },
  {
    text: "List all todos",
    pause: 3000,
  },
];
