"""show_widget — emit an inline visualizer fragment into the chat bubble (L2).

Returns a structured result that agent_stream turns into a ``widget`` event
(same pattern as ``file_to_send``). The Web channel mounts it in an iframe
and persists a copy under ``messages.extras.widgets``.
"""

from __future__ import annotations

import re
import uuid
from typing import Any, Dict, Optional, Tuple

from agent.tools.base_tool import BaseTool, ToolResult

_ALLOWED_MODULES = frozenset({"diagram", "mockup", "interactive", "chart", "art"})

_DOC_SHELL = re.compile(
    r"<!DOCTYPE|<html\b|<head\b|<body\b",
    re.IGNORECASE,
)
_FORM = re.compile(r"<form\b", re.IGNORECASE)
_FIXED = re.compile(r"position\s*:\s*fixed", re.IGNORECASE)
_VIEWBOX_680 = re.compile(
    r'viewBox\s*=\s*["\']\s*0\s+0\s+680\s+',
    re.IGNORECASE,
)


def validate_widget_code(code: str, module: str) -> Optional[str]:
    """Return an error message for the model, or None if OK."""
    if not code or not str(code).strip():
        return "code is empty"
    text = str(code).strip()
    if len(text) > 400_000:
        return "code too large (>400k chars)"
    if _DOC_SHELL.search(text):
        return "code must be a fragment — no DOCTYPE / <html> / <head> / <body>"
    if _FORM.search(text):
        return "code must not contain <form>"
    if _FIXED.search(text):
        return "code must not use position:fixed (widget height is auto-sized)"
    # SVG diagrams must use the 680-wide canvas; HTML steppers may omit SVG.
    if "<svg" in text.lower() and not _VIEWBOX_680.search(text):
        return 'SVG viewBox must start with "0 0 680 " (width fixed at 680)'
    if module not in _ALLOWED_MODULES:
        return f"module must be one of: {', '.join(sorted(_ALLOWED_MODULES))}"
    return None


def build_widget_payload(module: str, code: str, widget_id: Optional[str] = None) -> Dict[str, Any]:
    return {
        "type": "widget",
        "module": module,
        "code": code.strip(),
        "id": widget_id or str(uuid.uuid4()),
    }


class ShowWidget(BaseTool):
    """Inline educational visualizer card (WorkBuddy-style show_widget)."""

    name: str = "show_widget"
    description: str = (
        "Render an educational diagram or interactive stepper as an inline chat card. "
        "Pass a raw SVG/HTML fragment (no html/head/body). For SVG use viewBox starting "
        "with \"0 0 680 \". Read the visualizer skill modules first. "
        "Put explanations in the normal reply text — this tool is visuals only. "
        "Use for teaching / explain / 讲解 / 什么是 X / architecture diagrams."
    )

    params: dict = {
        "type": "object",
        "properties": {
            "module": {
                "type": "string",
                "enum": sorted(_ALLOWED_MODULES),
                "description": "Visualizer module: diagram | mockup | interactive | chart | art",
            },
            "code": {
                "type": "string",
                "description": (
                    "Raw SVG or HTML fragment only. Transparent outer background. "
                    "No DOCTYPE/html/head/body, no form, no position:fixed."
                ),
            },
        },
        "required": ["module", "code"],
    }

    def renders_own_cards(self, arguments: dict) -> bool:
        # Inline card is the product surface; skip the generic tool dump of SVG.
        return True

    def execute(self, args: dict) -> ToolResult:
        module = str(args.get("module") or "").strip().lower()
        code = args.get("code")
        if not isinstance(code, str):
            return ToolResult.fail("code must be a string")

        err = validate_widget_code(code, module)
        if err:
            return ToolResult.fail(f"show_widget rejected: {err}")

        payload = build_widget_payload(module, code)
        # Model sees a short ack; clients consume the structured result.
        return ToolResult.success(
            payload,
            display=f"widget:{payload['module']}:{payload['id'][:8]}",
        )
