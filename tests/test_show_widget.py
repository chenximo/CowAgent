"""show_widget tool validation (L2 visualizer)."""

from agent.tools.show_widget.show_widget import (
    ShowWidget,
    build_widget_payload,
    validate_widget_code,
)


def test_accepts_680_svg():
    err = validate_widget_code(
        '<svg viewBox="0 0 680 120" width="100%"><rect/></svg>',
        "diagram",
    )
    assert err is None


def test_rejects_document_shell():
    err = validate_widget_code("<!DOCTYPE html><html><body>x</body></html>", "diagram")
    assert err and "fragment" in err.lower()


def test_rejects_wrong_viewbox():
    err = validate_widget_code('<svg viewBox="0 0 800 100"></svg>', "diagram")
    assert err and "680" in err


def test_rejects_form_and_fixed():
    assert validate_widget_code("<div><form></form></div>", "interactive")
    assert validate_widget_code('<div style="position:fixed">x</div>', "interactive")


def test_execute_success_payload():
    tool = ShowWidget()
    result = tool.execute(
        {
            "module": "diagram",
            "code": '<svg viewBox="0 0 680 80" width="100%"></svg>',
        }
    )
    assert result.status == "success"
    assert isinstance(result.result, dict)
    assert result.result["type"] == "widget"
    assert result.result["module"] == "diagram"
    assert "680" in result.result["code"]


def test_build_payload_has_id():
    p = build_widget_payload("diagram", "<svg viewBox='0 0 680 40'></svg>")
    assert p["type"] == "widget" and p["id"]
