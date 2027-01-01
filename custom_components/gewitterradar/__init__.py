"""Gewitterradar native integration."""

from __future__ import annotations

import asyncio
import logging
import re
import unicodedata
from dataclasses import dataclass, field
from math import isfinite
from pathlib import Path
from typing import Any

import voluptuous as vol
from homeassistant.components import frontend, websocket_api
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry, ConfigEntryState
from homeassistant.const import ATTR_LATITUDE, ATTR_LONGITUDE
from homeassistant.core import HomeAssistant, ServiceCall, callback, valid_entity_id
from homeassistant.exceptions import ConfigEntryError, ServiceValidationError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.typing import ConfigType

from .tracker_catalog import tracker_catalog
from .const import (
    BLITZORTUNG_DOMAIN,
    BLITZORTUNG_LOCATION_ENTITY_KEY,
    CONF_BLITZORTUNG_COUNTER_REGISTRY_ID,
    CONF_BLITZORTUNG_SOURCE_ENTRY_ID,
    CONF_BLITZORTUNG_MANAGED_TRACKERS,
    CONF_BLITZORTUNG_COUNTER_BINDINGS,
    BOOLEAN_OPTION_KEYS,
    COMPASS_DESIGN_OPTIONS,
    CONF_COMPASS_DESIGN,
    CONF_DANGER_RADIUS,
    CONF_DISTANCE_UNIT,
    CONF_LEGACY_IMPORT_VERSION,
    CONF_LANGUAGE,
    CONF_LANGUAGE_INITIALIZED,
    CONF_OBSERVATION_RADIUS,
    CONF_REFERENCE_LOCATION,
    CONF_SHOW_SIDEBAR_PANEL,
    CONF_STORM_RADIUS,
    CONF_TRACKER_LATITUDE,
    CONF_TRACKER_LONGITUDE,
    CONF_TRACKER_NAME,
    DEFAULT_OPTIONS,
    DEFAULT_TRACKER_NAME,
    DISTANCE_UNIT_OPTIONS,
    DOMAIN,
    LANGUAGE_OPTIONS,
    LEGACY_ENTITIES,
    LEGACY_IMPORT_VERSION,
    LOCATION_DISCOVERY_DOMAINS,
    LOCATION_DOMAINS,
    NAME,
    NUMBER_LIMITS,
    PLATFORMS,
    SERVICE_FIELD_LATITUDE,
    SERVICE_FIELD_LONGITUDE,
    SERVICE_FIELD_NAME,
    SERVICE_SET_REFERENCE_COORDINATES,
    SIGNAL_REFERENCE_COORDINATES_UPDATED,
    SIDEBAR_PANEL_ICON,
    SIDEBAR_PANEL_MODULE_URL,
    SIDEBAR_PANEL_URL_PATH,
    SIDEBAR_PANEL_WEB_COMPONENT,
)

from .monitored_areas import (
    MonitoredAreasRuntime,
    async_setup_monitored_areas,
    async_unload_monitored_areas,
)

_LOGGER = logging.getLogger(__name__)
_NO_LEGACY_VALUE = object()
_RADIUS_KEYS = (
    CONF_OBSERVATION_RADIUS,
    CONF_STORM_RADIUS,
    CONF_DANGER_RADIUS,
)

_FIXED_SELECT_OPTIONS = {
    CONF_LANGUAGE: LANGUAGE_OPTIONS,
    CONF_DISTANCE_UNIT: DISTANCE_UNIT_OPTIONS,
    CONF_COMPASS_DESIGN: COMPASS_DESIGN_OPTIONS,
}

_SET_REFERENCE_COORDINATES_SCHEMA = vol.Schema(
    {
        vol.Required(SERVICE_FIELD_LATITUDE): cv.latitude,
        vol.Required(SERVICE_FIELD_LONGITUDE): cv.longitude,
        vol.Optional(SERVICE_FIELD_NAME, default=DEFAULT_TRACKER_NAME): cv.string,
    }
)


async def _async_register_sidebar_panel(hass: HomeAssistant) -> None:
    """Expose the normal Gewitterradar card directly in the HA sidebar."""
    if frontend.async_panel_exists(hass, SIDEBAR_PANEL_URL_PATH):
        return
    frontend.async_register_built_in_panel(
        hass,
        component_name="custom",
        sidebar_title=NAME,
        sidebar_icon=SIDEBAR_PANEL_ICON,
        frontend_url_path=SIDEBAR_PANEL_URL_PATH,
        config={
            "_panel_custom": {
                "name": SIDEBAR_PANEL_WEB_COMPONENT,
                "embed_iframe": False,
                "trust_external": False,
                "handle_safe_area": False,
                "module_url": SIDEBAR_PANEL_MODULE_URL,
            }
        },
        require_admin=False,
    )


@callback
def _async_remove_sidebar_panel(hass: HomeAssistant) -> None:
    """Remove the Gewitterradar sidebar panel if it is registered."""
    if frontend.async_panel_exists(hass, SIDEBAR_PANEL_URL_PATH):
        frontend.async_remove_panel(
            hass,
            SIDEBAR_PANEL_URL_PATH,
            warn_if_unknown=False,
        )


@callback
def _async_remove_legacy_sidebar_switch_entity(hass: HomeAssistant) -> None:
    """Remove the obsolete 0.24 sidebar switch registry record."""
    registry = er.async_get(hass)
    entity_id = registry.async_get_entity_id(
        "switch",
        DOMAIN,
        CONF_SHOW_SIDEBAR_PANEL,
    )
    if entity_id is not None:
        registry.async_remove(entity_id)


def _validate_options(options: dict[str, Any]) -> None:
    """Validate the complete canonical options model."""
    for key, allowed in _FIXED_SELECT_OPTIONS.items():
        if options[key] not in allowed:
            raise ValueError(f"Invalid {key}: {options[key]!r}")

    reference = options[CONF_REFERENCE_LOCATION]
    if (
        not isinstance(reference, str)
        or not valid_entity_id(reference)
        or reference.split(".", 1)[0] not in LOCATION_DOMAINS
    ):
        raise ValueError(f"Invalid reference_location: {reference!r}")

    for key, (minimum, maximum, _) in NUMBER_LIMITS.items():
        value = options[key]
        if (
            isinstance(value, bool)
            or not isinstance(value, (int, float))
            or not isfinite(value)
            or not minimum <= value <= maximum
        ):
            raise ValueError(f"Invalid {key}: {value!r}")

    danger = options[CONF_DANGER_RADIUS]
    storm = options[CONF_STORM_RADIUS]
    observation = options[CONF_OBSERVATION_RADIUS]
    if not danger <= storm <= observation:
        raise ValueError(
            "Radius values must satisfy danger_radius <= storm_radius "
            "<= observation_radius"
        )

    for key in BOOLEAN_OPTION_KEYS:
        if not isinstance(options[key], bool):
            raise ValueError(f"Invalid {key}: {options[key]!r}")


def _options_with_defaults(existing: dict[str, Any]) -> dict[str, Any]:
    """Add missing defaults while preserving valid existing settings."""
    options = {**DEFAULT_OPTIONS, **existing}

    if CONF_OBSERVATION_RADIUS not in existing:
        options[CONF_OBSERVATION_RADIUS] = max(
            DEFAULT_OPTIONS[CONF_OBSERVATION_RADIUS],
            existing.get(CONF_STORM_RADIUS, 0),
            existing.get(CONF_DANGER_RADIUS, 0),
        )
    if CONF_STORM_RADIUS not in existing:
        options[CONF_STORM_RADIUS] = min(
            options[CONF_OBSERVATION_RADIUS],
            max(
                DEFAULT_OPTIONS[CONF_STORM_RADIUS],
                existing.get(CONF_DANGER_RADIUS, 0),
            ),
        )
    if CONF_DANGER_RADIUS not in existing:
        options[CONF_DANGER_RADIUS] = min(
            DEFAULT_OPTIONS[CONF_DANGER_RADIUS], options[CONF_STORM_RADIUS]
        )

    _validate_options(options)
    return options


def _legacy_value(hass: HomeAssistant, key: str) -> Any:
    """Return one valid legacy helper value, or a private missing sentinel."""
    state = hass.states.get(LEGACY_ENTITIES[key])
    if state is None or state.state in {"unknown", "unavailable"}:
        return _NO_LEGACY_VALUE

    raw = state.state
    if key in _FIXED_SELECT_OPTIONS:
        return raw if raw in _FIXED_SELECT_OPTIONS[key] else _NO_LEGACY_VALUE

    if key == CONF_REFERENCE_LOCATION:
        if valid_entity_id(raw) and raw.split(".", 1)[0] in LOCATION_DISCOVERY_DOMAINS:
            return raw
        if raw.startswith("device_tracker."):
            _LOGGER.warning(
                "Skipping legacy device_tracker reference location %s; V4.07 only "
                "accepts its own tracker through the native coordinate service",
                raw,
            )
        return _NO_LEGACY_VALUE

    if key in NUMBER_LIMITS:
        try:
            value = float(raw)
        except (TypeError, ValueError):
            return _NO_LEGACY_VALUE
        minimum, maximum, _ = NUMBER_LIMITS[key]
        if not isfinite(value) or not minimum <= value <= maximum:
            return _NO_LEGACY_VALUE
        return int(value) if value.is_integer() else value

    if key in BOOLEAN_OPTION_KEYS:
        if raw == "on":
            return True
        if raw == "off":
            return False

    return _NO_LEGACY_VALUE


def _options_after_legacy_import(
    hass: HomeAssistant, existing: dict[str, Any]
) -> dict[str, Any]:
    """Import missing valid helper values once, preserving native options."""
    imported = dict(existing)

    for key in LEGACY_ENTITIES:
        if key in existing or key in _RADIUS_KEYS:
            continue
        value = _legacy_value(hass, key)
        if value is not _NO_LEGACY_VALUE:
            imported[key] = value

    radius_imports: dict[str, Any] = {}
    for key in _RADIUS_KEYS:
        if key in existing:
            continue
        value = _legacy_value(hass, key)
        if value is not _NO_LEGACY_VALUE:
            radius_imports[key] = value

    if radius_imports:
        try:
            return _options_with_defaults({**imported, **radius_imports})
        except ValueError:
            _LOGGER.warning(
                "Ignoring inconsistent legacy radius values; existing native "
                "radius options remain unchanged"
            )

    return _options_with_defaults(imported)


def _initial_tracker_coordinates(hass: HomeAssistant) -> tuple[float, float]:
    """Use zone.home coordinates where possible, otherwise HA's configured home."""
    home = hass.states.get("zone.home")
    if home is not None:
        latitude = home.attributes.get(ATTR_LATITUDE)
        longitude = home.attributes.get(ATTR_LONGITUDE)
        if latitude is not None and longitude is not None:
            try:
                return float(latitude), float(longitude)
            except (TypeError, ValueError):
                pass
    return float(hass.config.latitude), float(hass.config.longitude)


@dataclass(slots=True)
class GewitterradarRuntimeData:
    """Config-entry-backed runtime access for Gewitterradar settings."""

    hass: HomeAssistant
    entry: ConfigEntry[GewitterradarRuntimeData]
    tracker_entity_id: str | None = None
    monitored_areas: MonitoredAreasRuntime | None = None
    # add-entities callbacks of the optional Monitored Areas platforms
    ma_adders: dict[str, Any] = field(default_factory=dict)

    def get(self, key: str) -> Any:
        """Return a setting from the canonical Config Entry options."""
        return self.entry.options[key]

    def tracker_value(self, key: str) -> Any:
        """Return one product-owned reference-tracker value."""
        return self.entry.data[key]

    def blitzortung_status(self) -> dict[str, Any]:
        """Inspect Blitzortung linkage without mutating foreign ConfigEntries."""
        entries = self.hass.config_entries.async_entries(BLITZORTUNG_DOMAIN)
        tracker = self.tracker_entity_id
        matching = [
            item
            for item in entries
            if tracker is not None
            and item.data.get(BLITZORTUNG_LOCATION_ENTITY_KEY) == tracker
        ]
        return {
            "installed": bool(entries),
            "linked": bool(matching),
            "setup_required": bool(entries) and not bool(matching),
            "matching_entries": len(matching),
            "tracker_entity_id": tracker,
        }

    @callback
    def async_set(self, key: str, value: Any) -> None:
        """Atomically persist one setting from the Home Assistant event loop."""
        options = {**self.entry.options, key: value}
        try:
            _validate_options(options)
        except ValueError as err:
            raise ServiceValidationError(str(err)) from err
        self.hass.config_entries.async_update_entry(self.entry, options=options)

    @callback
    def async_set_reference_coordinates(
        self, latitude: float, longitude: float, name: str
    ) -> None:
        """Move the product-owned tracker and make it the active reference."""
        if self.tracker_entity_id is None:
            raise ServiceValidationError(
                "Gewitterradar reference tracker is not ready yet"
            )

        label = name.strip() or DEFAULT_TRACKER_NAME
        data = {
            **self.entry.data,
            CONF_TRACKER_LATITUDE: float(latitude),
            CONF_TRACKER_LONGITUDE: float(longitude),
            CONF_TRACKER_NAME: label,
        }
        options = {
            **self.entry.options,
            CONF_REFERENCE_LOCATION: self.tracker_entity_id,
        }
        try:
            _validate_options(options)
        except ValueError as err:
            raise ServiceValidationError(str(err)) from err

        self.hass.config_entries.async_update_entry(
            self.entry,
            data=data,
            options=options,
        )
        async_dispatcher_send(
            self.hass,
            f"{SIGNAL_REFERENCE_COORDINATES_UPDATED}_{self.entry.entry_id}",
        )


type GewitterradarConfigEntry = ConfigEntry[GewitterradarRuntimeData]


def _loaded_runtime(hass: HomeAssistant) -> GewitterradarRuntimeData:
    """Return the single loaded Gewitterradar runtime for service calls."""
    for entry in hass.config_entries.async_entries(DOMAIN):
        runtime = getattr(entry, "runtime_data", None)
        if isinstance(runtime, GewitterradarRuntimeData):
            return runtime
    raise ServiceValidationError("Gewitterradar is not loaded")



@websocket_api.require_admin
@websocket_api.websocket_command({"type": "gewitterradar/blitzortung_setup_status"})
@websocket_api.async_response
async def _ws_blitzortung_setup_status(hass, connection, msg):
    from homeassistant.loader import async_get_integration, IntegrationNotFound
    try:
        await async_get_integration(hass, BLITZORTUNG_DOMAIN)
    except IntegrationNotFound:
        connection.send_result(msg["id"], {"installed": False})
    except Exception:
        connection.send_error(msg["id"], "setup_unknown", "Integration availability unknown")
    else:
        connection.send_result(msg["id"], {"installed": True})


@websocket_api.require_admin
@websocket_api.websocket_command({"type": "gewitterradar/data_sources"})
@callback
def _ws_data_sources(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Return read-only, per-entry Blitzortung settings and linkage diagnostics.

    Never update another integration's ConfigEntry. Config information is
    exposed only to Home Assistant administrators via its authenticated WS API.
    """
    own_entries = [
        item for item in hass.config_entries.async_entries(DOMAIN)
        if item.state == ConfigEntryState.LOADED
        and isinstance(getattr(item, "runtime_data", None), GewitterradarRuntimeData)
    ]
    trackers = sorted({
        item.runtime_data.tracker_entity_id
        for item in own_entries
        if item.runtime_data.tracker_entity_id
    })
    registry = er.async_get(hass)
    configured = _counter_source_binding(hass)
    own = _loaded_runtime(hass)
    managed = own.entry.options.get(CONF_BLITZORTUNG_MANAGED_TRACKERS, {})
    managed = managed if isinstance(managed, dict) else {}
    managed_ids = {
        source_id: _managed_tracker_entity_id(hass, own.entry.entry_id, source_id)
        for source_id in managed
    }
    trackers = sorted(set(trackers + [value for value in managed_ids.values() if value]))
    remote = []
    for item in hass.config_entries.async_entries(BLITZORTUNG_DOMAIN):
        location = item.data.get("location_entity")
        config_type = item.data.get("config_type", "entity" if location else "coordinates")
        is_linked = isinstance(location, str) and location in trackers
        registered = er.async_entries_for_config_entry(registry, item.entry_id)
        sensors = []
        for entity in registered:
            if entity.domain != "sensor":
                continue
            state = hass.states.get(entity.entity_id)
            sensors.append({
                "entityId": entity.entity_id,
                "name": entity.name or (state.attributes.get("friendly_name") if state else None) or entity.original_name or "Blitzortung-Sensor",
                "state": state.state if state is not None else None,
                "available": state is not None and state.state not in ("unknown", "unavailable"),
                "disabled": entity.disabled_by is not None,
                "isLightningCounter": str(getattr(entity, "unique_id", "")).endswith(("-lightning_counter", "-counter")),
            })
        options = item.options
        remote.append({
            "name": str(item.title),
            "entryId": item.entry_id,
            "state": item.state.value,
            "loaded": item.state == ConfigEntryState.LOADED,
            "configType": config_type,
            "locationEntity": location if isinstance(location, str) else None,
            "referenceTrackerLinked": is_linked,
            "managedTrackerEntityId": managed_ids.get(item.entry_id),
            "counterEntityId": configured["bindings"].get(
                item.entry_id, {}).get("counterEntityId"),
            "locationEntityAvailable": (
                hass.states.get(location) is not None
                and hass.states.get(location).state not in ("unknown", "unavailable")
            ) if isinstance(location, str) else None,
            "coordinates": {
                "latitude": item.data.get("latitude"),
                "longitude": item.data.get("longitude"),
            } if config_type == "coordinates" else None,
            "settings": {
                "radius": options.get("radius", 100),
                "timeWindow": options.get("time_window", 120),
                "maxTrackedLightnings": options.get("max_tracked_lightnings", 100),
                "defaultsUsed": [
                    key for key in ("radius", "time_window", "max_tracked_lightnings")
                    if key not in options
                ],
                "radiusUnit": str(hass.config.units.length_unit),
            },
            "sensors": sensors,
        })
    connection.send_result(msg["id"], {
        "schema": "gewitterradar.data-sources.v1",
        "trackerCatalog": tracker_catalog(
            hass.config_entries.async_entries(), registry.entities.values(),
            {state.entity_id: state for domain in ("device_tracker", "person", "zone")
             for state in hass.states.async_all(domain)}, managed_ids),
        "integration": "blitzortung",
        "integrationInstalled": bool(remote),
        "entries": remote,
        "referenceTrackers": trackers,
        "trackerCandidates": _available_reference_trackers(hass, include_other=True),
        "selectedCounterEntity": configured["counterEntityId"],
        "selectedSourceEntryId": configured["entryId"],
        "counterBindings": configured["bindings"],
        "managedTrackerEntityIds": managed_ids,
        "referenceCoordinates": {
            "latitude": own.tracker_value(CONF_TRACKER_LATITUDE),
            "longitude": own.tracker_value(CONF_TRACKER_LONGITUDE),
        },
        "linkedEntries": sum(1 for item in remote if item["referenceTrackerLinked"]),
        "geoLocationEntities": sum(
            1 for state in hass.states.async_all("geo_location")
            if state.entity_id.startswith("geo_location.lightning_strike_")
        ),
        "note": "Geo-location count is global, not proof of connection health per entry.",
    })


def _available_reference_trackers(hass: HomeAssistant, *, include_other: bool = False) -> list[str]:
    """Current registered device trackers with valid coordinates, not guessed names."""
    result = []
    domains = ("device_tracker", "person", "zone") if include_other else ("device_tracker",)
    for state in (state for domain in domains for state in hass.states.async_all(domain)):
        lat = state.attributes.get("latitude")
        lon = state.attributes.get("longitude")
        if (
            valid_entity_id(state.entity_id)
            and type(lat) in (float, int) and type(lon) in (float, int)
            and isfinite(lat) and isfinite(lon) and -90 <= lat <= 90 and -180 <= lon <= 180
        ):
            result.append(state.entity_id)
    return sorted(set(result))


def _managed_tracker_slug(label: str) -> str:
    """Safe, deterministic suggestion; registry unique IDs never depend on names."""
    ascii_name = unicodedata.normalize("NFKD", label).encode("ascii", "ignore").decode("ascii").lower()
    return (re.sub(r"[^a-z0-9]+", "_", ascii_name).strip("_")[:39] or "location")


def _managed_tracker_entity_id(hass: HomeAssistant, gr_entry_id: str, source_id: str) -> str | None:
    registry = er.async_get(hass)
    return registry.async_get_entity_id(
        "device_tracker", DOMAIN, f"{gr_entry_id}_blitzortung_{source_id}_tracker"
    )


@websocket_api.require_admin
@websocket_api.websocket_command({
    "type": "gewitterradar/blitzortung_tracker_create",
    vol.Required("entry_id"): cv.string,
    vol.Required("latitude"): vol.Coerce(float),
    vol.Required("longitude"): vol.Coerce(float),
    vol.Optional("label", default=""): cv.string,
    vol.Optional("use_primary_name", default=False): cv.boolean,
})
@websocket_api.async_response
async def _ws_blitzortung_tracker_create(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Admin-approved creation of exactly one native GPS tracker per source entry.

    Only own ConfigEntry options and own device_tracker platform are changed.
    Home Assistant manages entity registration and the actual entity_id.
    """
    source_id = msg["entry_id"]
    remote = hass.config_entries.async_get_entry(source_id)
    if remote is None or remote.domain != BLITZORTUNG_DOMAIN:
        connection.send_error(msg["id"], "invalid_source", "Blitzortung location not found")
        return
    lat, lon = msg["latitude"], msg["longitude"]
    if (not isfinite(lat) or not isfinite(lon) or
        not -90 <= lat <= 90 or not -180 <= lon <= 180):
        connection.send_error(msg["id"], "invalid_coordinates", "Valid GPS coordinates required")
        return
    label = (msg["label"] or str(remote.title)).strip()
    if not label or len(label) > 120:
        connection.send_error(msg["id"], "invalid_name", "Invalid location name")
        return
    lock = hass.data.setdefault("gewitterradar_blitzortung_tracker_create_lock", asyncio.Lock())
    async with lock:
        own = _loaded_runtime(hass)
        old_options = dict(own.entry.options)
        managed = old_options.get(CONF_BLITZORTUNG_MANAGED_TRACKERS, {})
        if not isinstance(managed, dict):
            connection.send_error(msg["id"], "invalid_storage", "Tracker configuration invalid")
            return
        if source_id in managed:
            entity_id = _managed_tracker_entity_id(hass, own.entry.entry_id, source_id)
            connection.send_result(msg["id"], {
                "created": False, "alreadyExists": True,
                "entityId": entity_id, "ready": bool(entity_id and hass.states.get(entity_id)),
            })
            return
        slug = _managed_tracker_slug(label)
        used = {value.get("slug") for value in managed.values() if isinstance(value, dict)}
        if slug in used:
            slug = f"{slug[:32]}_{source_id[:6].lower()}"
        if slug in used:
            connection.send_error(msg["id"], "name_conflict", "Tracker slug already used")
            return
        use_primary = msg.get("use_primary_name", False) is True and not _available_reference_trackers(hass)
        config = {"slug": slug, "name": label, "latitude": float(lat),
                  "longitude": float(lon), "use_primary_name": use_primary}
        suggested_id = "device_tracker.gewitterradar" if use_primary else "device_tracker.gewitterradar_" + slug
        new_options = {**old_options, CONF_BLITZORTUNG_MANAGED_TRACKERS: {**managed, source_id: config}}
        try:
            _validate_options(new_options)
            hass.config_entries.async_update_entry(own.entry, options=new_options)
            if await hass.config_entries.async_reload(own.entry.entry_id) is False:
                raise RuntimeError("GewitterRadar tracker reload refused")
        except Exception:
            hass.config_entries.async_update_entry(own.entry, options=old_options)
            try:
                await hass.config_entries.async_reload(own.entry.entry_id)
            except Exception:
                pass
            connection.send_error(msg["id"], "creation_failed", "Tracker creation reverted")
            return
        entity_id = _managed_tracker_entity_id(hass, own.entry.entry_id, source_id)
        if not entity_id or hass.states.get(entity_id) is None:
            # A user-disabled/renamed entity may exist in the registry while its
            # state is unavailable. Never report success as a live tracker.
            connection.send_result(msg["id"], {
                "created": True, "ready": False, "entityId": entity_id,
                "suggestedEntityId": suggested_id,
                "message": "Tracker registered; verify entity enabled in Home Assistant",
            })
            return
        connection.send_result(msg["id"], {
            "created": True, "ready": True, "entityId": entity_id,
            "suggestedEntityId": suggested_id,
        })


def _counter_source_binding(hass: HomeAssistant) -> dict[str, Any]:
    """Resolve every entry's stable counter UUID to today's HA entity ID."""
    try:
        runtime = _loaded_runtime(hass)
    except ServiceValidationError:
        return {"schema": "gewitterradar.source-binding.v1", "entryId": None,
                "counterEntityId": None, "trackerEntityId": None, "bindings": {}}
    entry_id = runtime.entry.options.get(CONF_BLITZORTUNG_SOURCE_ENTRY_ID, "")
    stable_id = runtime.entry.options.get(CONF_BLITZORTUNG_COUNTER_REGISTRY_ID, "")
    saved = runtime.entry.options.get(CONF_BLITZORTUNG_COUNTER_BINDINGS, {})
    bindings = dict(saved) if isinstance(saved, dict) else {}
    if entry_id and stable_id and entry_id not in bindings:
        bindings[entry_id] = stable_id  # Compatible with the V4.14.33 binding.
    result = {"schema": "gewitterradar.source-binding.v1",
              "entryId": entry_id or None, "counterEntityId": None,
              "trackerEntityId": runtime.tracker_entity_id, "bindings": {}}
    registry = er.async_get(hass)
    for source_id, registry_id in bindings.items():
        remote = hass.config_entries.async_get_entry(source_id)
        if remote is None or remote.domain != BLITZORTUNG_DOMAIN or not registry_id:
            continue
        counter = next((
            entity.entity_id
            for entity in er.async_entries_for_config_entry(registry, source_id)
            if entity.id == registry_id and entity.domain == "sensor"
            and entity.disabled_by is None
        ), None)
        result["bindings"][source_id] = {"counterEntityId": counter,
                                         "registryIdValid": counter is not None}
    result["counterEntityId"] = result["bindings"].get(
        entry_id, {}).get("counterEntityId")
    return result


@websocket_api.websocket_command({"type": "gewitterradar/source_binding"})
@callback
def _ws_source_binding(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Return only the effective entity IDs (no foreign ConfigEntry secrets)."""
    if connection.user is None or not connection.user.is_active:
        connection.send_error(msg["id"], "unauthorized", "unauthorized")
        return
    connection.send_result(msg["id"], _counter_source_binding(hass))


@websocket_api.require_admin
@websocket_api.websocket_command({
    "type": "gewitterradar/blitzortung_assign",
    vol.Required("entry_id"): cv.string,
    vol.Required("tracker_entity_id"): cv.string,
    vol.Required("expected_location_entity"): cv.string,
    vol.Optional("counter_entity_id", default=""): cv.string,
    vol.Optional("auto_counter", default=False): cv.boolean,
    vol.Optional("allow_coordinates_conversion", default=False): cv.boolean,
})
@websocket_api.async_response
async def _ws_blitzortung_assign(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Admin-confirmed repair; CAS, safe input, rollback on reload failure."""
    entry_id, tracker_id = msg["entry_id"], msg["tracker_entity_id"]
    expected, counter_id = msg["expected_location_entity"], msg["counter_entity_id"]
    auto_counter = msg.get("auto_counter", False) is True
    remote = hass.config_entries.async_get_entry(entry_id)
    if remote is None or remote.domain != BLITZORTUNG_DOMAIN:
        connection.send_error(msg["id"], "invalid_source", "Blitzortung entry missing")
        return
    old_data = dict(remote.data)
    old_location = old_data.get(BLITZORTUNG_LOCATION_ENTITY_KEY, "")
    old_mode = old_data.get("config_type", "entity")
    # Converting a coordinate-based entry is allowed only after an explicit
    # premium confirmation and admin-authorized allow_coordinates_conversion.
    if old_mode not in ("entity", "coordinates") or not isinstance(old_location, str):
        connection.send_error(msg["id"], "not_entity_mode", "Blitzortung configuration mode unsupported")
        return
    if old_mode == "coordinates" and msg.get("allow_coordinates_conversion", False) is not True:
        connection.send_error(msg["id"], "conversion_required", "Confirm tracker mode conversion first")
        return
    if old_location != expected:
        connection.send_error(msg["id"], "stale_binding", "Blitzortung location changed; refresh first")
        return
    tracker_state = hass.states.get(tracker_id)
    if (
        not isinstance(tracker_id, str)
        or not valid_entity_id(tracker_id) or not tracker_id.startswith(("device_tracker.", "person.", "zone."))
        or tracker_state is None or tracker_state.state in ("unknown", "unavailable")
        or tracker_id not in _available_reference_trackers(hass, include_other=True)
    ):
        connection.send_error(msg["id"], "invalid_tracker", "Tracker not available with coordinates")
        return
    own = _loaded_runtime(hass)
    registry = er.async_get(hass)
    stable_counter = ""
    if counter_id:
        for sensor in er.async_entries_for_config_entry(registry, entry_id):
            if (sensor.entity_id == counter_id and sensor.domain == "sensor" and sensor.disabled_by is None
                    and str(getattr(sensor, "unique_id", "")).endswith(("-lightning_counter", "-counter"))
                    and hass.states.get(counter_id) is not None
                    and hass.states.get(counter_id).state not in ("unknown", "unavailable")):
                stable_counter = sensor.id
                break
        if not stable_counter:
            connection.send_error(msg["id"], "invalid_counter", "Counter is not an active sensor of this Blitzortung entry")
            return
    if auto_counter and not counter_id:
        stable_counter = next((
            entity.id for entity in er.async_entries_for_config_entry(registry, entry_id)
            if entity.domain == "sensor" and entity.disabled_by is None
            and str(getattr(entity, "unique_id", "")).endswith(("-lightning_counter", "-counter"))
        ), "")
    old_options = dict(own.entry.options)
    # First ensure foreign update works; never claim it persisted without a successful reload.
    changed = tracker_id != old_location or old_mode == "coordinates"
    if changed:
        try:
            hass.config_entries.async_update_entry(
                remote, data={**old_data, "config_type": "entity",
                              BLITZORTUNG_LOCATION_ENTITY_KEY: tracker_id})
            if await hass.config_entries.async_reload(entry_id) is False:
                raise RuntimeError("Blitzortung reload refused")
        except Exception:
            hass.config_entries.async_update_entry(remote, data=old_data)
            try:
                await hass.config_entries.async_reload(entry_id)
            except Exception:
                pass
            connection.send_error(msg["id"], "reload_failed", "Tracker assignment reverted; check integration")
            return
    if auto_counter and not counter_id and not stable_counter:
        # Blitzortung sometimes publishes its CounterSensor only after reload.
        stable_counter = next((
            entity.id for entity in er.async_entries_for_config_entry(registry, entry_id)
            if entity.domain == "sensor" and entity.disabled_by is None
            and str(getattr(entity, "unique_id", "")).endswith(("-lightning_counter", "-counter"))
        ), "")
    current_bindings = old_options.get(CONF_BLITZORTUNG_COUNTER_BINDINGS, {})
    current_bindings = dict(current_bindings) if isinstance(current_bindings, dict) else {}
    new_options = {**old_options, CONF_BLITZORTUNG_SOURCE_ENTRY_ID: entry_id,
                   CONF_BLITZORTUNG_COUNTER_REGISTRY_ID: stable_counter,
                   CONF_BLITZORTUNG_COUNTER_BINDINGS: {
                       **current_bindings, entry_id: stable_counter
                   }}
    try:
        _validate_options(new_options)
        hass.config_entries.async_update_entry(own.entry, options=new_options)
    except Exception:
        try:
            hass.config_entries.async_update_entry(own.entry, options=old_options)
        except Exception:
            pass
        if changed:
            hass.config_entries.async_update_entry(remote, data=old_data)
            try:
                await hass.config_entries.async_reload(entry_id)
            except Exception:
                pass
        connection.send_error(msg["id"], "binding_failed", "Could not persist binding; tracker restored")
        return
    result = _counter_source_binding(hass)
    connection.send_result(msg["id"], {
        "saved": True, "changed": changed, "trackerEntityId": tracker_id,
        **result,
    })


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Serve the card and register the V4.07 coordinate service once."""
    await hass.http.async_register_static_paths([
        StaticPathConfig(
            "/gewitterradar",
            str(Path(__file__).parent / "frontend"),
            False,
        )
    ])

    async def _handle_set_reference_coordinates(call: ServiceCall) -> None:
        runtime = _loaded_runtime(hass)
        runtime.async_set_reference_coordinates(
            call.data[SERVICE_FIELD_LATITUDE],
            call.data[SERVICE_FIELD_LONGITUDE],
            call.data[SERVICE_FIELD_NAME],
        )

    from .settings_vault import register_settings_vault
    from .setup_status import ws_setup_status

    websocket_api.async_register_command(hass, _ws_data_sources)
    websocket_api.async_register_command(hass, _ws_blitzortung_setup_status)
    websocket_api.async_register_command(hass, _ws_source_binding)
    websocket_api.async_register_command(hass, _ws_blitzortung_assign)
    websocket_api.async_register_command(hass, _ws_blitzortung_tracker_create)
    websocket_api.async_register_command(hass, ws_setup_status)
    register_settings_vault(hass)

    hass.services.async_register(
        DOMAIN,
        SERVICE_SET_REFERENCE_COORDINATES,
        _handle_set_reference_coordinates,
        schema=_SET_REFERENCE_COORDINATES_SCHEMA,
    )
    return True


async def async_setup_entry(hass: HomeAssistant, entry: GewitterradarConfigEntry) -> bool:
    """Set up Gewitterradar from a config entry."""
    data = dict(entry.data)
    existing = dict(entry.options)

    if CONF_LANGUAGE_INITIALIZED not in existing:
        marker = hass.states.get("input_boolean.lightning_detection_language_initialized")
        if marker is not None and marker.state == "on":
            existing[CONF_LANGUAGE_INITIALIZED] = True

    if CONF_TRACKER_LATITUDE not in data or CONF_TRACKER_LONGITUDE not in data:
        latitude, longitude = _initial_tracker_coordinates(hass)
        data[CONF_TRACKER_LATITUDE] = latitude
        data[CONF_TRACKER_LONGITUDE] = longitude
    data.setdefault(CONF_TRACKER_NAME, DEFAULT_TRACKER_NAME)

    try:
        if data.get(CONF_LEGACY_IMPORT_VERSION) == LEGACY_IMPORT_VERSION:
            options = _options_with_defaults(existing)
        else:
            options = _options_after_legacy_import(hass, existing)
            data[CONF_LEGACY_IMPORT_VERSION] = LEGACY_IMPORT_VERSION
    except (TypeError, ValueError) as err:
        raise ConfigEntryError(f"Invalid Gewitterradar options: {err}") from err

    if options != entry.options or data != entry.data:
        hass.config_entries.async_update_entry(entry, data=data, options=options)

    _async_remove_legacy_sidebar_switch_entity(hass)
    entry.runtime_data = GewitterradarRuntimeData(hass, entry)
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    if options[CONF_SHOW_SIDEBAR_PANEL]:
        await _async_register_sidebar_panel(hass)
    entry.runtime_data.monitored_areas = await async_setup_monitored_areas(hass, entry)
    ma = entry.runtime_data.monitored_areas
    if ma is not None and ma.api is not None:
        from .monitored_areas.api import register_websocket_api
        register_websocket_api(hass)
    if ma is not None and ma.api is not None:
        from .binary_sensor import MonitoredAreaActive
        from .monitored_areas.entities import EntityManager
        from .sensor import MonitoredAreaSensor
        await ma.async_start_entities(EntityManager(
            hass, ma, entry.runtime_data.ma_adders,
            {"sensor": MonitoredAreaSensor, "binary_sensor": MonitoredAreaActive}))
    if ma is not None:
        from .monitored_areas.activation import register_activation_api
        register_activation_api(hass)
    return True


async def async_unload_entry(hass: HomeAssistant, entry: GewitterradarConfigEntry) -> bool:
    """Unload a Gewitterradar config entry."""
    unloaded = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    if unloaded:
        await async_unload_monitored_areas(entry.runtime_data.monitored_areas)
        entry.runtime_data.monitored_areas = None
        _async_remove_sidebar_panel(hass)
    return unloaded
