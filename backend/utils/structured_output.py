"""Helpers for turning LLM responses into validated application data."""

from __future__ import annotations

import json
import re
from typing import Any, TypeVar

from pydantic import BaseModel, TypeAdapter


ModelT = TypeVar("ModelT", bound=BaseModel)
_STRING_LIST_ADAPTER = TypeAdapter(list[str])


def extract_json_value(content: Any) -> Any:
    """
    Extract the first valid JSON object or array from an LLM response.

    Providers occasionally wrap JSON in Markdown fences or add a short preamble.
    This parser tolerates those formatting variations without silently accepting
    malformed data.
    """
    if not isinstance(content, str):
        raise ValueError("Expected the model response content to be a string.")

    text = content.strip()
    fenced_match = re.fullmatch(
        r"```(?:json)?\s*(.*?)\s*```",
        text,
        flags=re.IGNORECASE | re.DOTALL,
    )
    if fenced_match:
        text = fenced_match.group(1).strip()

    try:
        return json.loads(text)
    except json.JSONDecodeError:
        decoder = json.JSONDecoder()
        for index, character in enumerate(text):
            if character not in "[{":
                continue
            try:
                value, _ = decoder.raw_decode(text[index:])
                return value
            except json.JSONDecodeError:
                continue

    raise ValueError("The model response did not contain valid JSON.")


def parse_model_output(content: Any, schema: type[ModelT]) -> dict[str, Any]:
    """Parse an LLM response and validate it against a Pydantic contract."""
    payload = extract_json_value(content)
    return schema.model_validate(payload).model_dump(mode="json")


def parse_string_list(content: Any) -> list[str]:
    """Parse and validate an LLM response that must be a JSON string array."""
    payload = extract_json_value(content)
    return _STRING_LIST_ADAPTER.validate_python(payload)
