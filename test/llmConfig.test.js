import test from "node:test";
import assert from "node:assert/strict";
import { resolveLLMConfig } from "../packages/config/dist/llmConfig.js";

test.describe("resolveLLMConfig", () => {
  const originalEnv = { ...process.env };

  test.afterEach(() => {
    process.env = { ...originalEnv };
  });

  test.beforeEach(() => {
    delete process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_BASE_URL;
    delete process.env.OPENAI_MODEL;
  });

  test("uses OPENAI_* when present", () => {
    process.env.OPENAI_API_KEY = "test-openai-key";
    process.env.OPENAI_BASE_URL = "https://example.com/v1";
    const cfg = resolveLLMConfig();
    assert.equal(cfg.apiKey, "test-openai-key");
    assert.equal(cfg.baseURL, "https://example.com/v1");
    assert.equal(cfg.model, "openai/gpt-oss-20b");
  });

  test("falls back to local defaults", () => {
    const cfg = resolveLLMConfig();
    assert.equal(cfg.apiKey, "lm-studio");
    assert.equal(cfg.baseURL, "http://localhost:1234/v1");
  });

  test("respects OPENAI_MODEL override", () => {
    process.env.OPENAI_MODEL = "custom-model";
    const cfg = resolveLLMConfig();
    assert.equal(cfg.model, "custom-model");
  });
});
