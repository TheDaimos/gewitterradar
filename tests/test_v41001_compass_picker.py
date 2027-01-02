"""Compass-picker regression carried into modular V4.10.02."""
from pathlib import Path
import base64
import re

ROOT = Path(__file__).resolve().parents[1]
FRONTEND = ROOT / "frontend"
PICKER_DIR = FRONTEND / "modules" / "fullscreen"

PICKER_MODULES = (
    "compass-picker-chevron-left-brass.js",
    "compass-picker-chevron-right-brass.js",
    "compass-picker-chevron-left-silver.js",
    "compass-picker-chevron-right-silver.js",
)


def _decode_lossless_webp_module(path: Path) -> bytes:
    text = path.read_text(encoding="utf-8")
    match = re.fullmatch(r'export default "data:image/webp;base64,([A-Za-z0-9+/=]+)";\n?', text)
    assert match, f"{path.name} must remain a picker-local data URL module"
    data = base64.b64decode(match.group(1), validate=True)
    assert data[:4] == b"RIFF"
    assert data[8:12] == b"WEBP"
    assert data[12:16] == b"VP8L", f"{path.name} must remain lossless WebP"
    assert data[20] == 0x2F
    packed = int.from_bytes(data[21:25], "little")
    width = (packed & 0x3FFF) + 1
    height = ((packed >> 14) & 0x3FFF) + 1
    assert (width, height) == (104, 104), f"{path.name} must remain exact 2x Retina for 52px UI"
    return data


def test_v41001_compass_picker_contract():
    main = (FRONTEND / "gewitterradar.js").read_text(encoding="utf-8")
    source = "\n".join(
        path.read_text(encoding="utf-8")
        for path in sorted(FRONTEND.rglob("*.js"))
    )
    map_display = (PICKER_DIR / "map-display.js").read_text(encoding="utf-8")

    # The protected R40 behaviour applies unchanged to both its DEV build and V4.10 FINAL.
    is_final = "const CARD_VERSION = '4.10';" in main
    is_v411 = "CARD_VERSION=APPLICATION_META.version;" in main
    v411_cache = None
    if is_final:
        assert "const CARD_DISPLAY_VERSION = '4.10';" in main
        assert "V4.10-RELEASE-2026-09-30" in main
    elif is_v411:
        version = (FRONTEND / "version.js").read_text(encoding="utf-8")
        assert "CARD_DISPLAY_VERSION=APPLICATION_META.displayVersion.replace(/^V/,'');" in main
        runtime_match = re.search(r'runtimeRevision:"([^"]+)"', version)
        assert runtime_match
        v411_cache = runtime_match.group(1)
        product = re.search(r'version:"([0-9.]+)"', version).group(1)
        series = "".join(product.split(".")[:2])
        assert re.fullmatch(re.escape(series + product.split(".")[-1]) + r"r[1-9][0-9]*", v411_cache)
        assert "const GEWITTERRADAR_MODULE_CACHE = APPLICATION_RELEASE.runtimeRevision;" in main
    else:
        assert "const CARD_VERSION = '4.10.02';" in main
        assert "V4.10.02-MODULAR-DEV-R40-2026-09-30" in main
        assert "const GEWITTERRADAR_MODULE_CACHE = '41002r13';" in main

    # Preserve the established picker behaviour.
    for marker in (
        "compass-picker-shell-v41001",
        "data-compass-picker-close",
        "ABOUT_CLOSE_IMAGE",
        "border:1px solid #c9a050",
        "this._stepCompassDesign(-1);",
        "this._stepCompassDesign(1);",
        "this._persistCompassDesign(next.id);",
        "Math.hypot(dx,dy) < 6",
        "event.type === 'pointerup' && !moved",
        "event.type === 'touchend' && !moved",
        "compass-picker-close:focus-visible",
        "outline:0!important",
        "-webkit-appearance:none",
        'data-chevron-material="silver"',
        "querySelectorAll('[data-compass-picker-prev]')",
        "querySelectorAll('[data-compass-picker-next]')",
    ):
        assert marker in source

    # Original Retina modules stay byte/size/geometry protected. V4.12.10's
    # explicit design order additionally reuses only the right silver original
    # in the shared Legend Hub dialog; the other three remain picker-only.
    # Static picker assets preserve their own revision independently of the app.
    picker_revision = re.search(r'compass-picker-chevron-left-brass\.js\?v=(\d{5}r\d+)', map_display)
    assert picker_revision
    cache = picker_revision.group(1) if is_v411 else "41002r13"
    if is_v411:
        order = lambda value: (int(value.split("r")[0][:3]), int(value.split("r")[0][3:]), int(value.split("r")[1]))
        assert order(cache) <= order(v411_cache)
    imports = (
        f'import COMPASS_PICKER_LEFT_BRASS from "./compass-picker-chevron-left-brass.js?v={cache}";',
        f'import COMPASS_PICKER_RIGHT_BRASS from "./compass-picker-chevron-right-brass.js?v={cache}";',
        f'import COMPASS_PICKER_LEFT_SILVER from "./compass-picker-chevron-left-silver.js?v={cache}";',
        f'import COMPASS_PICKER_RIGHT_SILVER from "./compass-picker-chevron-right-silver.js?v={cache}";',
    )
    for marker in imports:
        assert marker in map_display
    assert "Picker-only Retina assets. Other menu/accordion/UI chevrons intentionally remain untouched." in map_display

    for module_name in PICKER_MODULES:
        path = PICKER_DIR / module_name
        assert path.is_file()
        data = _decode_lossless_webp_module(path)
        assert len(data) < 15_000, f"{module_name} should stay storage-optimised"
        references = [
            js_path
            for js_path in FRONTEND.rglob("*.js")
            if js_path.name != module_name and module_name in js_path.read_text(encoding="utf-8")
        ]
        expected_references = {PICKER_DIR / "map-display.js"}
        # B+ mandate: reuse the exact silver Back asset locally in MA only.
        if (is_v411 and tuple(map(int, product.split("."))) >= (4, 14, 88)
                and module_name == "compass-picker-chevron-left-silver.js"):
            expected_references.add(FRONTEND / "modules" / "monitored-areas" / "bplus-navigation.js")
            expected_references.add(FRONTEND / "modules" / "monitored-areas" / "premium-dialog.js")
        if (is_v411 and tuple(map(int, product.split("."))) >= (4, 12, 10)
                and module_name == "compass-picker-chevron-right-silver.js"):
            expected_references.add(FRONTEND / "modules" / "weather" / "legend-hub-view.js")
        # Explicit Premium Master Finish order: reuse this exact existing asset
        # for Moon's accordion, without opening the other three picker assets.
        if (is_v411 and tuple(map(int, product.split("."))) >= (4, 12, 17)
                and module_name == "compass-picker-chevron-right-silver.js"):
            expected_references.add(FRONTEND / "modules" / "weather" / "moon-legend.js")
        assert set(references) == expected_references, (
            f"{module_name} must retain exactly its explicitly approved consumers"
        )

    # Kompass und Medaillon verwenden die lokalen silbernen 2x-Retina-Chevrons.
    assert 'data-chevron-material="brass"' not in map_display
    for marker in (
        "medallion-picker-shell-v41002",
        "data-medallion-picker-close",
        "data-medallion-picker-index",
        "COMPASS_PICKER_LEFT_SILVER",
        "COMPASS_PICKER_RIGHT_SILVER",
        "this._stepMedallionDesign(-1)",
        "this._stepMedallionDesign(1)",
        "gewitterradar:v41002:medallion-design",
        "data-trend-arrow-prev",
        "data-trend-arrow-next",
        "this._stepTrendArrowDesign(-1)",
        "this._stepTrendArrowDesign(1)",
        "gewitterradar:v41002:trend-arrow-design",
        "data-medallion-fit-matrix",
        "data-medallion-fit-db-json",
        "data-medallion-scale",
        "data-medallion-center-x",
        "data-medallion-center-y",
        "data-medallion-scale-auto",
        "data-medallion-scale-accept",
        "data-medallion-calibration-json",
        "data-medallion-eye-circle",
        "data-medallion-eye-x",
        "data-medallion-eye-y",
        "data-medallion-eye-radius",
        "data-medallion-eye-accept",
        "data-medallion-eye-json",
    ):
        assert marker in map_display

    # Superseded picker implementations must not return unnoticed.
    assert "compass-picker-gold-prev" not in source
    assert "compass-picker-gold-next" not in source
    assert "-hires.svg" not in source


def test_v41002_superseded_runtime_svg_assets_removed():
    for asset in (
        "gewitterradar-chevron-left-brass-runtime.svg",
        "gewitterradar-chevron-right-brass-runtime.svg",
        "gewitterradar-chevron-left-silver-runtime.svg",
        "gewitterradar-chevron-right-silver-runtime.svg",
    ):
        assert not (FRONTEND / "assets" / asset).exists(), (
            "superseded compass-picker runtime SVG assets must stay removed"
        )
