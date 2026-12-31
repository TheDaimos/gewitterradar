"""Pure feature configuration for Monitored Areas."""

from collections.abc import Mapping

CONF_MONITORED_AREAS_ENABLED = "monitored_areas_enabled"


def is_enabled(options: Mapping[str, object]) -> bool:
    """Only explicit boolean True enables the optional module."""
    return options.get(CONF_MONITORED_AREAS_ENABLED) is True

# Separate explicit switch: enabling the module alone never starts capture.
CONF_MONITORED_AREAS_CAPTURE_ENABLED = "monitored_areas_capture_enabled"


def is_capture_enabled(options: Mapping[str, object]) -> bool:
    """Only explicit boolean True starts server-side lightning capture."""
    return options.get(CONF_MONITORED_AREAS_CAPTURE_ENABLED) is True
