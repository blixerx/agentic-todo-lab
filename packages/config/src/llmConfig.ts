export type LLMProvider = "openai";

export interface LLMConfig {
  apiKey: string;
  baseURL?: string;
  model: string;
  provider: LLMProvider;
}

/**
 * Resolve configuration for an OpenAI‑compatible chat endpoint.
 *
 * Priority:
 * 1) Use OPENAI_API_KEY (and optional OPENAI_BASE_URL / OPENAI_MODEL)
 *    as the OpenAI‑compatible endpoint configuration.
 * 2) If some values are missing, fall back to local, LM Studio‑friendly
 *    defaults.
 */
export function resolveLLMConfig(): LLMConfig {
  const defaultModel = "openai/gpt-oss-20b";
  const apiKey = process.env.OPENAI_API_KEY ?? "lm-studio";
  const baseURL =
    process.env.OPENAI_BASE_URL ?? "http://localhost:1234/v1";
  const model = process.env.OPENAI_MODEL ?? defaultModel;

  return {
    apiKey,
    baseURL,
    model,
    provider: "openai",
  };
}
