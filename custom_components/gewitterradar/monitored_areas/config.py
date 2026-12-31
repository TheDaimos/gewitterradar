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

# Third explicit switch: capture alone never sends anything.
CONF_MONITORED_AREAS_PUSH_ENABLED = "monitored_areas_push_enabled"


CONF_MONITORED_AREAS_PUSH_LIMIT = "monitored_areas_push_limit"
PUSH_LIMIT_DEFAULT, PUSH_LIMIT_MIN, PUSH_LIMIT_MAX = 30, 5, 60


def push_limit(options: Mapping[str, object]) -> int:
    """Strike messages per profile, location and minute; anything invalid means the default."""
    value = options.get(CONF_MONITORED_AREAS_PUSH_LIMIT)
    if type(value) is int and PUSH_LIMIT_MIN <= value <= PUSH_LIMIT_MAX:
        return value
    return PUSH_LIMIT_DEFAULT


def is_push_enabled(options: Mapping[str, object]) -> bool:
    """Only explicit boolean True allows push messages."""
    return options.get(CONF_MONITORED_AREAS_PUSH_ENABLED) is True
