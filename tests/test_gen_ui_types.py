"""tools/gen_ui_types.py: the TypeScript types of the browser client (ADR 0011, layer L4)."""
import importlib.util
import sys
from pathlib import Path
from typing import Any

import pytest
from pydantic import BaseModel

from beancount_mcp import rules

_ROOT = Path(__file__).resolve().parents[1]
_spec = importlib.util.spec_from_file_location("gen_ui_types", _ROOT / "tools" / "gen_ui_types.py")
tool = importlib.util.module_from_spec(_spec)
sys.modules[_spec.name] = tool
_spec.loader.exec_module(tool)


class ChangedRuleList(rules.RuleList):
    """The model of list_rules with one more field."""

    count: int


class Part(BaseModel):
    """One part."""

    name: str
    size: float | None = None


class Whole(BaseModel):
    parts: list[Part]
    kind: rules.Reason
    tags: dict[str, int]
    extra: dict[str, Any]
    pair: tuple[str, int]
    count: int = 3


def test_the_file_in_git_matches_the_schemas_of_the_tools(capsys):
    assert tool.main(["--check"]) == 0, (
        "Run: uv run --project plugin python tools/gen_ui_types.py")
    assert "matches" in capsys.readouterr().out


def test_the_file_has_each_tool_of_the_allowlist(server):
    text = tool.OUT.read_text(encoding="utf-8")
    for http_tool in server.HTTP_TOOLS:
        assert text.count(f"  {http_tool.__name__}: ") == 2, http_tool.__name__  # result, arguments


def test_check_fails_after_a_change_of_a_field_of_list_rules(server, monkeypatch, capsys):
    def list_rules() -> ChangedRuleList:
        raise NotImplementedError

    monkeypatch.setattr(server, "HTTP_TOOLS", [server.book_version, list_rules])
    assert tool.main(["--check"]) == 1
    assert "older than the schemas" in capsys.readouterr().err
    assert "count: number;" in tool.generate(server.HTTP_TOOLS)


def test_check_fails_without_the_file_and_a_run_writes_it(tmp_path, capsys):
    out = tmp_path / "api" / "types.gen.ts"
    assert tool.main(["--check"], out) == 1
    assert tool.main([], out) == 0
    assert tool.main(["--check"], out) == 0
    assert out.read_text(encoding="utf-8") == tool.OUT.read_text(encoding="utf-8")


def test_an_unknown_argument_is_a_usage_error(capsys):
    assert tool.main(["--chek"]) == 2


def test_a_tool_without_a_typed_result_is_refused():
    def plain() -> str:
        return ""

    with pytest.raises(SystemExit, match="no typed result"):
        tool.generate([plain])


def test_the_types_of_arguments_and_nested_models():
    def read_whole(year: int, account: str = "") -> Whole:
        raise NotImplementedError

    text = tool.generate([read_whole])
    assert "/** One part. */\nexport interface Part {\n  name: string;\n  size: number | null;\n}" in text
    assert "  parts: Array<Part>;" in text
    assert '  kind: "unknown_kind" | "bad_pattern"' in text
    assert "  tags: Record<string, number>;" in text
    assert "  extra: Record<string, unknown>;" in text
    assert "  pair: [string, number];" in text
    # A result has each field, also a field with a default value. An argument with a default is optional.
    assert "  count: number;" in text
    assert "  read_whole: Whole;" in text
    assert "  read_whole: { year: number; account?: string };" in text


def test_a_mapping_with_a_pattern_for_its_keys_has_the_type_of_its_values():
    # Pydantic writes a mapping "month -> amount" with `patternProperties` (ticket #191).
    months = {"type": "object", "patternProperties": {r"^\d{4}-\d{2}$": {"type": "string"}}}
    assert tool.ts_type(months) == "Record<string, string>"
    mixed = {"type": "object", "patternProperties": {
        "^a": {"anyOf": [{"type": "number"}, {"type": "string"}]}, "^b": {"type": "boolean"}}}
    assert tool.ts_type(mixed) == "Record<string, (number | string) | boolean>"
    assert tool.ts_type({"type": "object", "additionalProperties": months}) == (
        "Record<string, Record<string, string>>")
