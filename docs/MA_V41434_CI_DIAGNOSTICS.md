# MA V4.14.34 CI regression diagnostics

Branch: feature/v4.14-monitored-areas
Workflow: ma-v41426-dev-build-sync.yml
These are test results, not operator database data.

~~~
    '        raise ValueError(\n' +
    '            "Radius values must satisfy danger_radius <= storm_radius "\n' +
    '            "<= observation_radius"\n' +
    '        )\n' +
    '\n' +
    '    for key in BOOLEAN_OPTION_KEYS:\n' +
    '        if not isinstance(options[key], bool):\n' +
    '            raise ValueError(f"Invalid {key}: {options[key]!r}")\n' +
    '\n' +
    '\n' +
    'def _options_with_defaults(existing: dict[str, Any]) -> dict[str, Any]:\n' +
    '    """Add missing defaults while preserving valid existing settings."""\n' +
    '    options = {**DEFAULT_OPTIONS, **existing}\n' +
    '\n' +
    '    if CONF_OBSERVATION_RADIUS not in existing:\n' +
    '        options[CONF_OBSERVATION_RADIUS] = max(\n' +
    '            DEFAULT_OPTIONS[CONF_OBSERVATION_RADIUS],\n' +
    '            existing.get(CONF_STORM_RADIUS, 0),\n' +
    '            existing.get(CONF_DANGER_RADIUS, 0),\n' +
    '        )\n' +
    '    if CONF_STORM_RADIUS not in existing:\n' +
    '        options[CONF_STORM_RADIUS] = min(\n' +
    '            options[CONF_OBSERVATION_RADIUS],\n' +
    '            max(\n' +
    '                DEFAULT_OPTIONS[CONF_STORM_RADIUS],\n' +
    '                existing.get(CONF_DANGER_RADIUS, 0),\n' +
    '            ),\n' +
    '        )\n' +
    '    if CONF_DANGER_RADIUS not in existing:\n' +
    '        options[CONF_DANGER_RADIUS] = min(\n' +
    '            DEFAULT_OPTIONS[CONF_DANGER_RADIUS], options[CONF_STORM_RADIUS]\n' +
    '        )\n' +
    '\n' +
    '    _validate_options(options)\n' +
    '    return options\n' +
    '\n' +
    '\n' +
    'def _legacy_value(hass: HomeAssistant, key: str) -> Any:\n' +
    '    """Return one valid legacy helper value, or a private missing sentinel."""\n' +
    '    state = hass.states.get(LEGACY_ENTITIES[key])\n' +
    '    if state is None or state.state in {"unknown", "unavailable"}:\n' +
    '        return _NO_LEGACY_VALUE\n' +
    '\n' +
    '    raw = state.state\n' +
    '    if key in _FIXED_SELECT_OPTIONS:\n' +
    '        return raw if raw in _FIXED_SELECT_OPTIONS[key] else _NO_LEGACY_VALUE\n' +
    '\n' +
    '    if key == CONF_REFERENCE_LOCATION:\n' +
    '        if valid_entity_id(raw) and raw.split(".", 1)[0] in LOCATION_DISCOVERY_DOMAINS:\n' +
    '            return raw\n' +
    '        if raw.startswith("device_tracker."):\n' +
    '            _LOGGER.warning(\n' +
    '                "Skipping legacy device_tracker reference location %s; V4.07 only "\n' +
    '                "accepts its own tracker through the native coordinate service",\n' +
    '                raw,\n' +
    '            )\n' +
    '        return _NO_LEGACY_VALUE\n' +
    '\n' +
    '    if key in NUMBER_LIMITS:\n' +
    '        try:\n' +
    '            value = float(raw)\n' +
    '        except (TypeError, ValueError):\n' +
    '            return _NO_LEGACY_VALUE\n' +
    '        minimum, maximum, _ = NUMBER_LIMITS[key]\n' +
    '        if not isfinite(value) or not minimum <= value <= maximum:\n' +
    '            return _NO_LEGACY_VALUE\n' +
    '        return int(value) if value.is_integer() else value\n' +
    '\n' +
    '    if key in BOOLEAN_OPTION_KEYS:\n' +
    '        if raw == "on":\n' +
    '            return True\n' +
    '        if raw == "off":\n' +
    '            return False\n' +
    '\n' +
    '    return _NO_LEGACY_VALUE\n' +
    '\n' +
    '\n' +
    'def _options_after_legacy_import(\n' +
    '    hass: HomeAssistant, existing: dict[str, Any]\n' +
    ') -> dict[str, Any]:\n' +
    '    """Import missing valid helper values once, preserving native options."""\n' +
    '    imported = dict(existing)\n' +
    '\n' +
    '    for key in LEGACY_ENTITIES:\n' +
    '        if key in existing or key in _RADIUS_KEYS:\n' +
    '            continue\n' +
    '        value = _legacy_value(hass, key)\n' +
    '        if value is not _NO_LEGACY_VALUE:\n' +
    '            imported[key] = value\n' +
    '\n' +
    '    radius_imports: dict[str, Any] = {}\n' +
    '    for key in _RADIUS_KEYS:\n' +
    '        if key in existing:\n' +
    '            continue\n' +
    '        value = _legacy_value(hass, key)\n' +
    '        if value is not _NO_LEGACY_VALUE:\n' +
    '            radius_imports[key] = value\n' +
    '\n' +
    '    if radius_imports:\n' +
    '        try:\n' +
    '            return _options_with_defaults({**imported, **radius_imports})\n' +
    '        except ValueError:\n' +
    '            _LOGGER.warning(\n' +
    '                "Ignoring inconsistent legacy radius values; existing native "\n' +
    '                "radius options remain unchanged"\n' +
    '            )\n' +
    '\n' +
    '    return _options_with_defaults(imported)\n' +
    '\n' +
    '\n' +
    'def _initial_tracker_coordinates(hass: HomeAssistant) -> tuple[float, float]:\n' +
    `    """Use zone.home coordinates where possible, otherwise HA's configured home."""\n` +
    '    home = hass.states.get("zone.home")\n' +
    '    if home is not None:\n' +
    '        latitude = home.attributes.get(ATTR_LATITUDE)\n' +
    '        longitude = home.attributes.get(ATTR_LONGITUDE)\n' +
    '        if latitude is not None and longitude is not None:\n' +
    '            try:\n' +
    '                return float(latitude), float(longitude)\n' +
    '            except (TypeError, ValueError):\n' +
    '                pass\n' +
    '    return float(hass.config.latitude), float(hass.config.longitude)\n' +
    '\n' +
    '\n' +
    '@dataclass(slots=True)\n' +
    'class GewitterradarRuntimeData:\n' +
    '    """Config-entry-backed runtime access for Gewitterradar settings."""\n' +
    '\n' +
    '    hass: HomeAssistant\n' +
    '    entry: ConfigEntry[GewitterradarRuntimeData]\n' +
    '    tracker_entity_id: str | None = None\n' +
    '    monitored_areas: MonitoredAreasRuntime | None = None\n' +
    '\n' +
    '    def get(self, key: '... 25779 more characters,
  expected: /candidate\.id == stable_id/,
  operator: 'match',
  diff: 'simple'
}

Node.js v22.23.5
~~~
