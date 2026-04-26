"""
Per-inference emissions estimates and points scoring.

Two scaling factors do most of the work, calibrated against EcoLogits-style
methodology (https://ecologits.ai):

  • LOCAL_G_PER_BILLION_PARAMS_OUT = 0.0375
        Consumer hardware (laptop/desktop GPU/CPU).
        ⇒ a 7-8B model ≈ 0.30 g CO₂eq per 1k output tokens.

  • CLOUD_G_PER_BILLION_PARAMS_OUT = 0.0100
        Datacenter H100s — bigger raw work but more efficient per token.
        ⇒ a ~200B-active cloud model ≈ 2.0 g CO₂eq per 1k output tokens.

Input tokens are charged at 1/10 of output (autoregressive transformers
process input once, generate output token-by-token).

These remain *estimates*. The relative comparison (cloud vs. local) is
what matters for the points economy.

Policy:
  - **Local** inference is unrestricted — params are estimated from the
    model name (`<family>:<size>b` pattern) with a conservative 7B
    fallback. We always credit `floor(saved_g × 10)` points where
    `saved_g = max(0, cloud_counterfactual − local_actual)`.
  - **Cloud** inference is recorded for visibility but earns 0 points.
"""
import math
import re


CLOUD_COUNTERFACTUAL = "gpt-4o"
CLOUD_COUNTERFACTUAL_PARAMS_B = 200.0   # active params

LOCAL_G_PER_BILLION_PARAMS_OUT = 0.0375
LOCAL_G_PER_BILLION_PARAMS_IN = LOCAL_G_PER_BILLION_PARAMS_OUT / 10.0

CLOUD_G_PER_BILLION_PARAMS_OUT = 0.0100
CLOUD_G_PER_BILLION_PARAMS_IN = CLOUD_G_PER_BILLION_PARAMS_OUT / 10.0


# Active param counts for the cloud APIs we recognize. For MoE models
# this is the routed-expert size, not total weights.
CLOUD_MODEL_PARAMS_B: dict[str, float] = {
    # Anthropic
    "claude-3-haiku":         20.0,
    "claude-3.5-haiku":       30.0,
    "claude-3-sonnet":       150.0,
    "claude-3.5-sonnet":     200.0,
    "claude-3-5-sonnet":     200.0,
    "claude-3.7-sonnet":     200.0,
    "claude-3-opus":         400.0,
    "claude-sonnet-4":       200.0,
    "claude-opus-4":         400.0,
    # OpenAI
    "gpt-3.5-turbo":          20.0,
    "gpt-4":                 220.0,
    "gpt-4-turbo":           220.0,
    "gpt-4o":                200.0,
    "gpt-4o-mini":            20.0,
    "gpt-4.1":               220.0,
    "gpt-4.1-mini":           20.0,
    "gpt-5":                 300.0,
    "o1":                    300.0,
    "o1-mini":                30.0,
    "o3":                    300.0,
    "o3-mini":                30.0,
    # Google
    "gemini-1.5-pro":        200.0,
    "gemini-1.5-flash":       30.0,
    "gemini-2.0-pro":        200.0,
    "gemini-2.0-flash":       30.0,
    "gemini-2.5-pro":        200.0,
    "gemini-2.5-flash":       30.0,
    # xAI
    "grok-2":                200.0,
    "grok-3":                300.0,
    # Mistral
    "mistral-large":         100.0,
    "mistral-medium":         50.0,
    "mistral-small":          10.0,
    # DeepSeek (via API)
    "deepseek-chat":          37.0,
    "deepseek-reasoner":      37.0,
}


# Hand-curated active param counts for the popular Ollama tags. Models
# *not* in this dict aren't rejected — we fall back to regex extraction
# from the name (e.g. "llama3.1:8b" → 8.0). This list is just for cases
# where the size isn't in the tag (e.g. "phi3.5:latest").
LOCAL_MODEL_PARAMS_B: dict[str, float] = {
    "llama3:8b":      8.0,
    "llama3:70b":    70.0,
    "llama3.1:8b":    8.0,
    "llama3.1:70b":  70.0,
    "llama3.1:405b": 405.0,
    "llama3.2:1b":    1.0,
    "llama3.2:3b":    3.0,
    "llama3.3:70b":  70.0,
    "llama2:7b":      7.0,
    "qwen2:7b":       7.0,
    "qwen2.5:7b":     7.0,
    "qwen2.5:32b":   32.0,
    "qwen2.5-coder:7b": 7.0,
    "qwen3:8b":       8.0,
    "qwen3:32b":     32.0,
    "qwen3.5:4b":     4.0,
    "qwen3.5:9b":     9.0,
    "gemma:2b":       2.0,
    "gemma:7b":       7.0,
    "gemma2:2b":      2.0,
    "gemma2:9b":      9.0,
    "gemma3:1b":      1.0,
    "gemma3:4b":      4.0,
    "phi3:3.8b":      3.8,
    "phi3:14b":      14.0,
    "phi3.5:3.8b":    3.8,
    "phi4:14b":      14.0,
    "mistral:7b":     7.0,
    "deepseek-r1:7b":  7.0,
    "deepseek-r1:70b": 70.0,
    "gpt-oss:20b":    20.0,
    "gpt-oss:120b":  120.0,
    "llava:7b":       7.0,
}


# Provider classification — which OpenClaw plugin IDs are local-running.
# Anything else is treated as cloud.
LOCAL_PROVIDER_HINTS = (
    "ollama",
    "lmstudio",
    "lm-studio",
    "vllm",
    "sglang",
    "carbonbelt",
    "llamacpp",
    "llama.cpp",
    "local",
)


# Per-inference sanity bounds.
MAX_IN_TOKENS = 1_000_000
MAX_OUT_TOKENS = 200_000
DEFAULT_PARAMS_B = 7.0   # mid-range fallback when we can't infer size

POINTS_PER_GRAM = 10  # locked: points = floor(saved_g × POINTS_PER_GRAM)


PROVIDER_KIND_LOCAL = "local"
PROVIDER_KIND_CLOUD = "cloud"


def normalize_model(raw: str) -> str:
    """
    Light normalization. Lowercase, trim, drop quant/variant suffixes that
    follow a `-` after the size (e.g. `llama3:8b-instruct-q4_K_M` → `llama3:8b`).
    """
    if not raw:
        return ""
    name = raw.strip().lower()
    if "-" in name:
        head, _, _ = name.partition("-")
        # Don't drop the dash if it precedes the family name (e.g. gpt-4o)
        if ":" in head:
            name = head
    return name


def classify_provider(provider_id: str) -> str:
    pid = (provider_id or "").lower()
    for hint in LOCAL_PROVIDER_HINTS:
        if pid == hint or pid.startswith(hint + "-") or pid.startswith(hint + "/"):
            return PROVIDER_KIND_LOCAL
    return PROVIDER_KIND_CLOUD


def estimate_params_b(model: str) -> float:
    """
    Best-effort active-parameter count in billions, in priority order:
      1. exact match in our hand-curated maps
      2. regex on the model name (e.g. `:8b`, `-70b`, ` 13B`)
      3. DEFAULT_PARAMS_B fallback
    """
    if not model:
        return DEFAULT_PARAMS_B
    if model in LOCAL_MODEL_PARAMS_B:
        return LOCAL_MODEL_PARAMS_B[model]
    if model in CLOUD_MODEL_PARAMS_B:
        return CLOUD_MODEL_PARAMS_B[model]

    # Match the first "<digits>(.<digits>)?b" token in the name.
    match = re.search(r"(\d+(?:\.\d+)?)\s*b\b", model.lower())
    if match:
        try:
            value = float(match.group(1))
            if 0 < value <= 2000:
                return value
        except ValueError:
            pass

    return DEFAULT_PARAMS_B


def emissions_for(kind: str, params_b: float, in_tokens: int, out_tokens: int) -> float:
    """Estimate g CO₂eq for one inference under the given regime."""
    if kind == PROVIDER_KIND_LOCAL:
        per_in = LOCAL_G_PER_BILLION_PARAMS_IN
        per_out = LOCAL_G_PER_BILLION_PARAMS_OUT
    else:
        per_in = CLOUD_G_PER_BILLION_PARAMS_IN
        per_out = CLOUD_G_PER_BILLION_PARAMS_OUT
    return params_b * (
        (in_tokens / 1000.0) * per_in + (out_tokens / 1000.0) * per_out
    )


def score_inference(
    provider_id: str,
    model_raw: str,
    in_tokens: int,
    out_tokens: int,
) -> dict:
    """
    Returns a dict ready to write to the Telemetry table:

      {
        "provider_kind": "local" | "cloud",
        "provider_id":   <pass-through>,
        "model_normalized": str,
        "params_b": float,
        "actual_g": float,         # emissions of THIS inference
        "counterfactual_g": float, # what cloud would have emitted (only meaningful for local)
        "saved_g": float,          # max(0, counterfactual - actual). 0 for cloud.
        "points": int,             # floor(saved_g × POINTS_PER_GRAM). 0 for cloud.
      }

    Raises:
        ValueError: token counts negative or above sanity bounds.
    """
    if in_tokens < 0 or out_tokens < 0:
        raise ValueError("token counts must be non-negative")
    if in_tokens > MAX_IN_TOKENS or out_tokens > MAX_OUT_TOKENS:
        raise ValueError("token counts exceed sanity bounds")

    model = normalize_model(model_raw)
    kind = classify_provider(provider_id)
    params_b = estimate_params_b(model)

    if kind == PROVIDER_KIND_CLOUD:
        actual = emissions_for(PROVIDER_KIND_CLOUD, params_b, in_tokens, out_tokens)
        return {
            "provider_kind": PROVIDER_KIND_CLOUD,
            "provider_id": provider_id or "",
            "model_normalized": model,
            "params_b": params_b,
            "actual_g": actual,
            "counterfactual_g": actual,   # they used cloud; cf == actual
            "saved_g": 0.0,
            "points": 0,
        }

    # Local
    actual = emissions_for(PROVIDER_KIND_LOCAL, params_b, in_tokens, out_tokens)
    cf = emissions_for(
        PROVIDER_KIND_CLOUD,
        CLOUD_COUNTERFACTUAL_PARAMS_B,
        in_tokens,
        out_tokens,
    )
    saved = max(0.0, cf - actual)
    points = int(math.floor(saved * POINTS_PER_GRAM))
    return {
        "provider_kind": PROVIDER_KIND_LOCAL,
        "provider_id": provider_id or "",
        "model_normalized": model,
        "params_b": params_b,
        "actual_g": actual,
        "counterfactual_g": cf,
        "saved_g": saved,
        "points": points,
    }
