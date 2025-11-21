/**
 * Status of a TODO item.
 *
 * The core statuses are `"pending"` and `"done"`, but custom strings are
 * also allowed so higher-level agents can introduce additional states.
 */
export type TodoStatus = "pending" | "done" | string;

/**
 * Domain representation of a TODO item used across all agents.
 */
export interface TodoItem {
  id: number;
  title: string;
  description: string;
  status: TodoStatus;
  tags: string[];
  /**
   * Unix timestamp in seconds (float) when the todo was created.
   */
  createdAt: number;
  /**
   * Unix timestamp in seconds (float) when the todo was last updated.
   */
  updatedAt: number;
}
