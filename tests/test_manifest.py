"""Static contract tests for the native Gewitterradar integration."""

import ast
import json
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
INTEGRATION = ROOT / "custom_components" / "gewitterradar"


def test_manifest_is_valid_and_single_entry() -> None:
    """Validate manifest JSON and its minimal integration contract."""
    manifest = json.loads((INTEGRATION / "manifest.json").read_text(encoding="utf-8"))

    assert manifest["domain"] == "gewitterradar"
    build_info = (INTEGRATION / "build_info.py").read_text(encoding="utf-8")
    release_file = (ROOT / "frontend" / "version.js").read_text(encoding="utf-8")
    import re
    release = re.search(r'version:"([^"]+)"', release_file)
    integration = re.search(r'integrationVersion:"([^"]+)"', release_file)
    assert release is not None and integration is not None
    assert f'BUILD_VERSION = "{release.group(1)}"' in build_info
    expected = integration.group(1)
    assert manifest["version"] == expected
    assert manifest["config_flow"] is True
    assert manifest["single_config_entry"] is True
    # Gewitterradar is a user-visible service integration, not a Helper-tab
    # entity factory. The Integrations dashboard filters helpers out.
    assert manifest["integration_type"] == "service"
    assert manifest["after_dependencies"] == [
        "input_boolean",
        "input_number",
        "input_select",
        "mobile_app",
        "recorder",
    ]
    assert manifest["requirements"] == []
    assert manifest["dependencies"] == ["http"]


def test_python_sources_parse() -> None:
    """Parse all integration Python modules without importing Home Assistant."""
    for path in INTEGRATION.glob("*.py"):
        ast.parse(path.read_text(encoding="utf-8"), filename=str(path))


def test_translation_files_are_valid_and_complete() -> None:
    """Validate English source strings and both shipped translations."""
    strings = json.loads((INTEGRATION / "strings.json").read_text(encoding="utf-8"))
    english = json.loads(
        (INTEGRATION / "translations" / "en.json").read_text(encoding="utf-8")
    )
    german = json.loads(
        (INTEGRATION / "translations" / "de.json").read_text(encoding="utf-8")
    )

    assert strings == english
    for translations in (english, german):
        assert translations["title"] == "Gewitterradar"
        assert "user" in translations["config"]["step"]
        assert "single_instance_allowed" in translations["config"]["abort"]
        assert "init" in translations["options"]["step"]
        assert "show_sidebar_panel" in translations["options"]["step"]["init"]["data"]


def test_native_entity_platforms_exist() -> None:
    """Validate all platforms used by the V4.07 native settings model."""
    for platform in ("number.py", "select.py", "switch.py", "device_tracker.py"):
        assert (INTEGRATION / platform).is_file()
