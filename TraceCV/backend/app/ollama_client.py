"""Async HTTP client for communicating with the local Ollama server.

Supports JSON-Schema constrained structured outputs (Ollama `format: <json_schema>`)
generated directly from the Pydantic v2 model, with automatic documented fallback to
legacy JSON mode (`format: "json"`) if an older local Ollama build rejects schema format.
"""

from __future__ import annotations

import json
import logging
import re
from dataclasses import dataclass
from typing import Any, Literal
from urllib.parse import urlparse

import httpx

from .schemas import OllamaStatusResponse

logger = logging.getLogger("tracecv.ollama")

GenerationMode = Literal["json_schema", "json_mode_fallback", "json_mode"]


class OllamaError(Exception):
    """Base exception for local Ollama communication or response errors."""

    def __init__(
        self,
        message: str,
        *,
        code: str = "OLLAMA_ERROR",
        status_code: int = 502,
        hint: str | None = None,
    ):
        super().__init__(message)
        self.message = message
        self.code = code
        self.status_code = status_code
        self.hint = hint


class OllamaUnavailableError(OllamaError):
    """Raised when the local Ollama HTTP server cannot be reached."""

    def __init__(self, base_url: str):
        super().__init__(
            f"Could not connect to local Ollama at {base_url}.",
            code="OLLAMA_UNAVAILABLE",
            status_code=503,
            hint="Start Ollama in your terminal with `ollama serve` and confirm it listens on port 11434.",
        )


class ModelNotFoundError(OllamaError):
    """Raised when the configured model tag is not downloaded locally in Ollama."""

    def __init__(self, model: str):
        super().__init__(
            f'Configured Ollama model "{model}" is not installed locally.',
            code="MODEL_NOT_FOUND",
            status_code=503,
            hint=f"Download the model locally by running `ollama pull {model}`.",
        )


class OllamaTimeoutError(OllamaError):
    """Raised when Ollama takes longer than the configured timeout."""

    def __init__(self, timeout_seconds: float, model: str):
        super().__init__(
            f'Local Ollama model "{model}" timed out after {timeout_seconds:.0f} seconds.',
            code="OLLAMA_TIMEOUT",
            status_code=504,
            hint="Ensure your machine has sufficient RAM/CPU available, warm up the model with `ollama run "
            f"{model}`, or increase OLLAMA_TIMEOUT_SECONDS in backend/.env.",
        )


class InvalidJSONResponseError(OllamaError):
    """Raised when the model output cannot be parsed into a JSON object."""

    def __init__(self, raw_preview: str):
        super().__init__(
            "The local LLM returned output that could not be parsed as valid JSON.",
            code="INVALID_MODEL_JSON",
            status_code=422,
            hint=f"Received non-JSON output ({len(raw_preview)} chars). Retry or inspect Ollama model status.",
        )


@dataclass(frozen=True)
class OllamaTiming:
    """Non-PII timing and token metadata returned by Ollama /api/chat."""

    total_seconds: float | None = None
    load_seconds: float | None = None
    prompt_eval_seconds: float | None = None
    generation_seconds: float | None = None
    prompt_tokens: int | None = None
    generated_tokens: int | None = None
    done_reason: str | None = None


@dataclass(frozen=True)
class GenerationResult:
    """Raw model content plus the actual structured generation mode and timing."""

    content: str
    generation_mode: GenerationMode
    fallback_reason: str | None = None
    timing: OllamaTiming | None = None


def _is_local_url(url: str) -> bool:
    host = (urlparse(url).hostname or "").lower()
    return host in ("localhost", "127.0.0.1", "::1")


def _model_matches(configured: str, installed: list[str]) -> bool:
    target = configured.strip().lower()
    if not target:
        return False
    for name in installed:
        norm = name.strip().lower()
        if norm == target:
            return True
        if ":" not in target and norm == f"{target}:latest":
            return True
    return False


def _should_fallback_from_schema_error(status_code: int, body_text: str) -> bool:
    """Detect whether Ollama rejected the JSON Schema `format` payload (e.g., older server)."""
    if status_code != 400:
        return False
    lowered = body_text.lower()
    return any(
        token in lowered
        for token in ("format", "schema", "unmarshal", "json")
    )


def build_ollama_chat_payload(
    *,
    model: str,
    messages: list[dict[str, str]],
    json_schema: dict[str, Any] | None = None,
    use_structured_output: bool = True,
    keep_alive: str = "15m",
) -> tuple[dict[str, Any], GenerationMode]:
    """Construct an Ollama /api/chat payload with schema-constrained or JSON-mode format."""
    if use_structured_output and json_schema is not None:
        format_value: str | dict[str, Any] = json_schema
        mode: GenerationMode = "json_schema"
    else:
        format_value = "json"
        mode = "json_mode"

    payload: dict[str, Any] = {
        "model": model,
        "messages": messages,
        "stream": False,
        "format": format_value,
        "keep_alive": keep_alive,
        "options": {
            "temperature": 0.1,
            "num_ctx": 8192,
            "num_predict": 2048,
        },
    }
    return payload, mode


def parse_json_object(raw_text: str) -> dict[str, Any]:
    """Parse a JSON object from LLM text, gracefully stripping accidental markdown code fences."""
    cleaned = raw_text.strip()
    if not cleaned:
        raise InvalidJSONResponseError("<empty response>")

    # Strip ```json ... ``` wrappers if a small model emits them despite JSON format mode
    fence_match = re.match(r"^```(?:json)?\s*([\s\S]*?)\s*```$", cleaned, flags=re.IGNORECASE)
    if fence_match:
        cleaned = fence_match.group(1).strip()

    try:
        parsed = json.loads(cleaned)
    except json.JSONDecodeError:
        start = cleaned.find("{")
        end = cleaned.rfind("}")
        if start != -1 and end > start:
            try:
                parsed = json.loads(cleaned[start : end + 1])
            except json.JSONDecodeError as exc:
                raise InvalidJSONResponseError(cleaned) from exc
        else:
            raise InvalidJSONResponseError(cleaned)

    if not isinstance(parsed, dict):
        raise InvalidJSONResponseError(cleaned)

    return parsed


class OllamaClient:
    """Thin async client wrapping Ollama's local REST API."""

    def __init__(
        self,
        *,
        base_url: str,
        model: str,
        timeout_seconds: float = 180.0,
        use_structured_output: bool = True,
        keep_alive: str = "15m",
        transport: httpx.AsyncBaseTransport | None = None,
    ):
        self.base_url = base_url.rstrip("/")
        self.model = model
        self.timeout_seconds = timeout_seconds
        self.use_structured_output = use_structured_output
        self.keep_alive = keep_alive
        self.transport = transport

    async def check_status(self) -> OllamaStatusResponse:
        """Check whether Ollama is reachable and whether the configured model is installed."""
        url = f"{self.base_url}/api/tags"
        try:
            async with httpx.AsyncClient(
                timeout=5.0,
                transport=self.transport,
                trust_env=not _is_local_url(self.base_url),
            ) as client:
                response = await client.get(url)
                response.raise_for_status()
                payload = response.json()
        except (httpx.ConnectError, httpx.NetworkError, httpx.TimeoutException):
            return OllamaStatusResponse(
                reachable=False,
                base_url=self.base_url,
                configured_model=self.model,
                model_available=False,
                installed_models=[],
                error_message=f"Ollama is not reachable at {self.base_url}.",
                recommended_action="ollama serve",
            )
        except Exception as exc:
            logger.warning("Unexpected Ollama status error: %s", type(exc).__name__)
            return OllamaStatusResponse(
                reachable=False,
                base_url=self.base_url,
                configured_model=self.model,
                model_available=False,
                installed_models=[],
                error_message="Unexpected error checking local Ollama server.",
                recommended_action="ollama serve",
            )

        models_raw = payload.get("models", []) if isinstance(payload, dict) else []
        installed = [
            str(item.get("name", "")).strip()
            for item in models_raw
            if isinstance(item, dict) and item.get("name")
        ]
        available = _model_matches(self.model, installed)

        return OllamaStatusResponse(
            reachable=True,
            base_url=self.base_url,
            configured_model=self.model,
            model_available=available,
            installed_models=installed,
            error_message=(
                None
                if available
                else f'Model "{self.model}" was not found among installed Ollama models.'
            ),
            recommended_action=None if available else f"ollama pull {self.model}",
        )

    async def _post_chat(self, request_body: dict[str, Any]) -> httpx.Response:
        url = f"{self.base_url}/api/chat"
        try:
            async with httpx.AsyncClient(
                timeout=self.timeout_seconds,
                transport=self.transport,
                trust_env=not _is_local_url(self.base_url),
            ) as client:
                return await client.post(url, json=request_body)
        except httpx.TimeoutException as exc:
            logger.warning("Ollama timeout model=%s timeout=%.0fs", self.model, self.timeout_seconds)
            raise OllamaTimeoutError(self.timeout_seconds, self.model) from exc
        except (httpx.ConnectError, httpx.NetworkError) as exc:
            logger.warning("Ollama connection error base_url=%s", self.base_url)
            raise OllamaUnavailableError(self.base_url) from exc

    def _extract_content_and_timing(self, response: httpx.Response) -> tuple[str, OllamaTiming]:
        if response.status_code == 404:
            raise ModelNotFoundError(self.model)

        if response.status_code >= 400:
            body_text = response.text[:300]
            if "not found" in body_text.lower() and self.model.lower() in body_text.lower():
                raise ModelNotFoundError(self.model)
            logger.warning("Ollama HTTP error status=%d model=%s", response.status_code, self.model)
            raise OllamaError(
                f"Ollama returned HTTP {response.status_code}.",
                code="OLLAMA_HTTP_ERROR",
                status_code=502,
                hint="Inspect your Ollama server logs for model loading or memory issues.",
            )

        data = response.json()
        message = data.get("message", {}) if isinstance(data, dict) else {}
        content = message.get("content", "") if isinstance(message, dict) else ""
        if not isinstance(content, str) or not content.strip():
            raise InvalidJSONResponseError("<empty message.content from Ollama>")

        def _ns_to_s(key: str) -> float | None:
            raw = data.get(key) if isinstance(data, dict) else None
            return round(raw / 1_000_000_000, 2) if isinstance(raw, (int, float)) else None

        def _opt_int(key: str) -> int | None:
            raw = data.get(key) if isinstance(data, dict) else None
            return int(raw) if isinstance(raw, int) else None

        timing = OllamaTiming(
            total_seconds=_ns_to_s("total_duration"),
            load_seconds=_ns_to_s("load_duration"),
            prompt_eval_seconds=_ns_to_s("prompt_eval_duration"),
            generation_seconds=_ns_to_s("eval_duration"),
            prompt_tokens=_opt_int("prompt_eval_count"),
            generated_tokens=_opt_int("eval_count"),
            done_reason=str(data.get("done_reason")) if isinstance(data, dict) and data.get("done_reason") else None,
        )
        # Log ONLY non-PII performance metrics — never resumes, prompts, or raw outputs.
        logger.info(
            "Ollama chat completed model=%s total=%.2fs load=%.2fs prompt=%s(%.2fs) gen=%s(%.2fs) reason=%s",
            self.model,
            timing.total_seconds or 0.0,
            timing.load_seconds or 0.0,
            timing.prompt_tokens,
            timing.prompt_eval_seconds or 0.0,
            timing.generated_tokens,
            timing.generation_seconds or 0.0,
            timing.done_reason,
        )
        return content, timing

    async def generate_structured(
        self,
        messages: list[dict[str, str]],
        *,
        json_schema: dict[str, Any] | None = None,
    ) -> GenerationResult:
        """Generate structured JSON using Ollama JSON Schema constraints with JSON-mode fallback."""
        request_body, mode = build_ollama_chat_payload(
            model=self.model,
            messages=messages,
            json_schema=json_schema,
            use_structured_output=self.use_structured_output,
            keep_alive=self.keep_alive,
        )

        response = await self._post_chat(request_body)
        fallback_reason: str | None = None

        if mode == "json_schema" and _should_fallback_from_schema_error(
            response.status_code, response.text[:400]
        ):
            fallback_reason = (
                "Local Ollama rejected the JSON Schema format parameter (HTTP 400); "
                "fell back to JSON mode ('format': 'json') with strict Pydantic v2 validation."
            )
            logger.warning(
                "Ollama structured output unsupported; falling back to JSON mode model=%s",
                self.model,
            )
            fallback_body, _ = build_ollama_chat_payload(
                model=self.model,
                messages=messages,
                json_schema=None,
                use_structured_output=False,
                keep_alive=self.keep_alive,
            )
            response = await self._post_chat(fallback_body)
            mode = "json_mode_fallback"

        content, timing = self._extract_content_and_timing(response)
        return GenerationResult(
            content=content,
            generation_mode=mode,
            fallback_reason=fallback_reason,
            timing=timing,
        )

    async def generate_json(self, messages: list[dict[str, str]]) -> str:
        """Call Ollama /api/chat in JSON mode and return the raw assistant content string."""
        request_body, _ = build_ollama_chat_payload(
            model=self.model,
            messages=messages,
            json_schema=None,
            use_structured_output=False,
            keep_alive=self.keep_alive,
        )
        response = await self._post_chat(request_body)
        content, _timing = self._extract_content_and_timing(response)
        return content
