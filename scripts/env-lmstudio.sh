#!/usr/bin/env bash

# Convenience script to configure LM Studio as an OpenAI‑compatible backend
# with a generic `local-model` using OPENAI_* env vars.
#
# Usage:
#   source scripts/env-lmstudio.sh

export OPENAI_API_KEY="${OPENAI_API_KEY:-lm-studio}"
export OPENAI_BASE_URL="${OPENAI_BASE_URL:-http://localhost:1234/v1}"
export OPENAI_MODEL="${OPENAI_MODEL:-local-model}"

echo "Configured LM Studio as OpenAI-compatible endpoint at $OPENAI_BASE_URL with model '$OPENAI_MODEL'."
