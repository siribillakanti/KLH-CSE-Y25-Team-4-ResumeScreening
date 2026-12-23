"""Unit tests for Ollama JSON parsing and availability checks."""

from __future__ import annotations

import json

import httpx
import pytest

from app.ollama_client import (
    InvalidJSONResponseError,
    OllamaClient,
    _model_matches,
    _should_fallback_from_schema_error,
    build_ollama_chat_payload,
    parse_json_object,
)


def test_model_matches_exact_and_latest() -> None:
    assert _model_matches("qwen2.5:3b", ["qwen2.5:3b", "llama3:8b"]) is True
    assert _model_matches("qwen2.5", ["qwen2.5:latest"]) is True
    assert _model_matches("qwen2.5:3b", ["llama3:8b"]) is False


def test_parse_json_object_handles_markdown_fences() -> None:
    raw = '```json\n{"candidate_name": "Test User"}\n```'
    assert parse_json_object(raw) == {"candidate_name": "Test User"}


def test_parse_json_object_rejects_invalid_text() -> None:
    with pytest.raises(InvalidJSONResponseError):
        parse_json_object("Sorry, I cannot evaluate this right now.")


def test_build_ollama_chat_payload_uses_json_schema_when_enabled() -> None:
    schema = {"type": "object", "properties": {"candidate_name": {"type": "string"}}}
    payload, mode = build_ollama_chat_payload(
        model="qwen2.5:3b",
        messages=[{"role": "user", "content": "evaluate"}],
        json_schema=schema,
        use_structured_output=True,
    )
    assert mode == "json_schema"
    assert payload["format"] == schema
    assert payload["stream"] is False


def test_build_ollama_chat_payload_uses_json_mode_when_disabled() -> None:
    schema = {"type": "object", "properties": {"candidate_name": {"type": "string"}}}
    payload, mode = build_ollama_chat_payload(
        model="qwen2.5:3b",
        messages=[{"role": "user", "content": "evaluate"}],
        json_schema=schema,
        use_structured_output=False,
    )
    assert mode == "json_mode"
    assert payload["format"] == "json"


def test_should_fallback_from_schema_error_matches_only_http_400_format_errors() -> None:
    assert _should_fallback_from_schema_error(400, "invalid format schema") is True
    assert _should_fallback_from_schema_error(400, "cannot unmarshal object into Go struct") is True
    assert _should_fallback_from_schema_error(500, "invalid format schema") is False
    assert _should_fallback_from_schema_error(400, "model not found") is False


@pytest.mark.asyncio
async def test_check_status_reports_model_available() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        assert request.url.path == "/api/tags"
        return httpx.Response(200, json={"models": [{"name": "qwen2.5:3b"}]})

    client = OllamaClient(
        base_url="http://localhost:11434",
        model="qwen2.5:3b",
        transport=httpx.MockTransport(handler),
    )
    status = await client.check_status()
    assert status.reachable is True
    assert status.model_available is True
    assert status.installed_models == ["qwen2.5:3b"]


@pytest.mark.asyncio
async def test_check_status_handles_missing_model() -> None:
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={"models": [{"name": "mistral:7b"}]})

    client = OllamaClient(
        base_url="http://localhost:11434",
        model="qwen2.5:3b",
        transport=httpx.MockTransport(handler),
    )
    status = await client.check_status()
    assert status.reachable is True
    assert status.model_available is False
    assert status.recommended_action == "ollama pull qwen2.5:3b"


@pytest.mark.asyncio
async def test_generate_json_returns_assistant_content() -> None:
    payload = {"candidate_name": "Asha Verma"}

    def handler(request: httpx.Request) -> httpx.Response:
        assert request.url.path == "/api/chat"
        body = json.loads(request.content.decode("utf-8"))
        assert body["model"] == "qwen2.5:3b"
        assert body["format"] == "json"
        return httpx.Response(200, json={"message": {"content": json.dumps(payload)}})

    client = OllamaClient(
        base_url="http://localhost:11434",
        model="qwen2.5:3b",
        transport=httpx.MockTransport(handler),
    )
    raw = await client.generate_json([{"role": "user", "content": "hi"}])
    assert json.loads(raw) == payload


@pytest.mark.asyncio
async def test_generate_structured_sends_json_schema() -> None:
    schema = {"type": "object", "properties": {"candidate_name": {"type": "string"}}}
    payload = {"candidate_name": "Asha Verma"}

    def handler(request: httpx.Request) -> httpx.Response:
        assert request.url.path == "/api/chat"
        body = json.loads(request.content.decode("utf-8"))
        assert body["format"] == schema
        return httpx.Response(200, json={"message": {"content": json.dumps(payload)}})

    client = OllamaClient(
        base_url="http://localhost:11434",
        model="qwen2.5:3b",
        use_structured_output=True,
        transport=httpx.MockTransport(handler),
    )
    result = await client.generate_structured([{"role": "user", "content": "hi"}], json_schema=schema)
    assert result.generation_mode == "json_schema"
    assert result.fallback_reason is None
    assert json.loads(result.content) == payload


@pytest.mark.asyncio
async def test_generate_structured_falls_back_on_http_400_schema_error() -> None:
    schema = {"type": "object", "properties": {"candidate_name": {"type": "string"}}}
    payload = {"candidate_name": "Asha Verma"}
    calls: list[dict[str, object]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content.decode("utf-8"))
        calls.append(body)
        if len(calls) == 1:
            return httpx.Response(400, text="json: cannot unmarshal object into Go struct field format")
        return httpx.Response(200, json={"message": {"content": json.dumps(payload)}})

    client = OllamaClient(
        base_url="http://localhost:11434",
        model="qwen2.5:3b",
        use_structured_output=True,
        transport=httpx.MockTransport(handler),
    )
    result = await client.generate_structured([{"role": "user", "content": "hi"}], json_schema=schema)
    assert len(calls) == 2
    assert calls[0]["format"] == schema
    assert calls[1]["format"] == "json"
    assert result.generation_mode == "json_mode_fallback"
    assert result.fallback_reason is not None
    assert json.loads(result.content) == payload


def test_build_ollama_chat_payload_sets_keep_alive_and_num_predict() -> None:
    payload, mode = build_ollama_chat_payload(
        model="qwen2.5:3b",
        messages=[{"role": "user", "content": "evaluate"}],
        json_schema=None,
        use_structured_output=False,
    )
    assert mode == "json_mode"
    assert payload["keep_alive"] == "15m"
    assert payload["options"]["num_ctx"] == 8192
    assert payload["options"]["num_predict"] == 2048


def test_is_local_url_detects_loopback_hosts() -> None:
    from app.ollama_client import _is_local_url

    assert _is_local_url("http://localhost:11434") is True
    assert _is_local_url("http://127.0.0.1:11434") is True
    assert _is_local_url("http://[::1]:11434") is True
    assert _is_local_url("https://example.com:11434") is False


@pytest.mark.asyncio
async def test_generate_structured_captures_timing_metadata() -> None:
    schema = {"type": "object", "properties": {"candidate_name": {"type": "string"}}}
    payload = {"candidate_name": "Asha Verma"}

    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={
                "message": {"content": json.dumps(payload)},
                "total_duration": 12_500_000_000,
                "load_duration": 500_000_000,
                "prompt_eval_duration": 2_000_000_000,
                "eval_duration": 10_000_000_000,
                "prompt_eval_count": 1200,
                "eval_count": 300,
                "done_reason": "stop",
            },
        )

    client = OllamaClient(
        base_url="http://localhost:11434",
        model="qwen2.5:3b",
        use_structured_output=True,
        transport=httpx.MockTransport(handler),
    )
    result = await client.generate_structured([{"role": "user", "content": "hi"}], json_schema=schema)
    assert result.timing is not None
    assert result.timing.total_seconds == 12.5
    assert result.timing.prompt_eval_seconds == 2.0
    assert result.timing.generation_seconds == 10.0
    assert result.timing.prompt_tokens == 1200
    assert result.timing.generated_tokens == 300
    assert result.timing.done_reason == "stop"
