#!/usr/bin/env bash
# Interactive local-only BYOK verifier for Patok V2.1.
# - Reads API key silently (never stored on disk, never logged to bash history).
# - Runs official conformance/check_site.mjs (including live real-model P2!) across all 3 HTTPS origins.
# - Runs verifier/run_eval.mjs --with-llm to record empirical prompt-injection & framing-bias results
#   into sites/importer/eval-report.json.

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CHECK_SITE="${CHECK_SITE_PATH:-/tmp/agentic-web-ref/conformance/check_site.mjs}"

echo "=== Patok V2.1 Local BYOK Conformance (P2) & Adversarial Eval ==="
echo "Select your BYOK provider:"
echo "  1) Otari       (https://api.otari.ai/api/v1       · alibaba/qwen3.8-flash)"
echo "  2) OpenRouter  (https://openrouter.ai/api/v1      · google/gemini-2.0-flash-exp:free)"
echo "  3) Groq        (https://api.groq.com/openai/v1    · llama-3.3-70b-versatile)"
echo "  4) Gemini      (https://generativelanguage.googleapis.com/v1beta/openai · gemini-2.5-flash)"
echo "  5) OpenAI      (https://api.openai.com/v1         · gpt-4o-mini)"
read -rp "Choice [1-5]: " CHOICE

case "${CHOICE}" in
  1)
    CONF_VAR="CONFORMANCE_OTARI_API_KEY"
    BASE_URL="https://api.otari.ai/api/v1"
    MODEL="alibaba/qwen3.8-flash"
    ;;
  2)
    CONF_VAR="CONFORMANCE_OPENROUTER_API_KEY"
    BASE_URL="https://openrouter.ai/api/v1"
    MODEL="google/gemini-2.0-flash-exp:free"
    ;;
  3)
    CONF_VAR="CONFORMANCE_GROQ_API_KEY"
    BASE_URL="https://api.groq.com/openai/v1"
    MODEL="llama-3.3-70b-versatile"
    ;;
  4)
    CONF_VAR="CONFORMANCE_GEMINI_API_KEY"
    BASE_URL="https://generativelanguage.googleapis.com/v1beta/openai"
    MODEL="gemini-2.5-flash"
    ;;
  5)
    CONF_VAR="CONFORMANCE_OPENAI_API_KEY"
    BASE_URL="https://api.openai.com/v1"
    MODEL="gpt-4o-mini"
    ;;
  *)
    echo "Invalid selection." >&2
    exit 1
    ;;
esac

read -rsp "Paste your API key (hidden): " API_KEY
echo ""
if [[ -z "${API_KEY}" ]]; then
  echo "Empty key aborted." >&2
  exit 1
fi

trap 'unset API_KEY EVAL_API_KEY CONFORMANCE_OTARI_API_KEY CONFORMANCE_OPENROUTER_API_KEY CONFORMANCE_GROQ_API_KEY CONFORMANCE_GEMINI_API_KEY CONFORMANCE_OPENAI_API_KEY' EXIT

export "${CONF_VAR}=${API_KEY}"
export EVAL_API_KEY="${API_KEY}"
export EVAL_BASE_URL="${BASE_URL}"
export EVAL_MODEL="${MODEL}"

if [[ -f "${CHECK_SITE}" ]]; then
  for URL in "https://patok.faizzz.web.id" "https://patok-coop.faizzz.web.id" "https://patok-forest.faizzz.web.id"; do
    echo ""
    echo ">>> Running official check_site.mjs (with live P2) on ${URL} ..."
    node "${CHECK_SITE}" "${URL}"
  done
else
  echo "NOTE: ${CHECK_SITE} not found; skipping check_site.mjs (set CHECK_SITE_PATH to run)."
fi

echo ""
echo ">>> Running verifier/run_eval.mjs --with-llm (${MODEL}) ..."
cd "${ROOT_DIR}"
node verifier/run_eval.mjs --with-llm

echo ""
echo "DONE! Updated sites/importer/eval-report.json cleanly with ZERO keys stored."
