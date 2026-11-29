"""Read-only reference catalogue. Classification never uses entity names."""
from __future__ import annotations


def tracker_catalog(entries, registry_entries, states, managed=None):
    entries = list(entries)
    integrations = {e.entry_id: e.domain for e in entries}
    registry = {e.entity_id: e for e in registry_entries
                if e.entity_id.partition(".")[0] in ("device_tracker", "person", "zone")}
    managed = managed or {}
    references = {}
    locations = []
    for entry in entries:
        if entry.domain not in ("blitzortung", "blitzortung_org"):
            continue
        data = entry.data
        reference = data.get("location_entity") or managed.get(entry.entry_id)
        if isinstance(reference, str):
            references.setdefault(reference, []).append(entry.entry_id)
        locations.append({"entryId": entry.entry_id, "name": str(entry.title or "Blitzortung"),
                          "reference": reference, "configType": data.get("config_type", "entity" if reference else "coordinates")})
    location_names = {e.entry_id: str(e.title or "Blitzortung") for e in entries}
    candidates = []
    for entity_id in sorted(set(registry) | set(states) | set(references)):
        domain = entity_id.partition(".")[0]
        if domain not in ("device_tracker", "person", "zone"):
            continue
        registered, state = registry.get(entity_id), states.get(entity_id)
        integration = integrations.get(getattr(registered, "config_entry_id", None))
        category = ("blitzortung" if entity_id in references else
                    "gewitterradar" if integration == "gewitterradar" else
                    "persons" if domain == "person" else "places" if domain == "zone" else
                    "devices" if getattr(registered, "device_id", None) else "other")
        name = (getattr(registered, "name", None) or
                (getattr(state, "attributes", {}) or {}).get("friendly_name") or
                getattr(registered, "original_name", None) or
                {"person": "Person", "zone": "Ort", "device_tracker": "Standortgerät"}[domain])
        if entity_id in references:
            name = " / ".join(dict.fromkeys(location_names[key] for key in references[entity_id]))
        candidates.append({"entityId": entity_id, "name": str(name)[:120], "category": category,
                           "integration": integration or domain,
                           "sourceEntryIds": references.get(entity_id, []),
                           "available": state is not None and state.state not in ("unknown", "unavailable"),
                           "selectable": True})
    # Duplicate display names stay readable, without exposing registry IDs.
    totals = {}
    for row in candidates:
        key = (row["name"], row["integration"])
        totals[key] = totals.get(key, 0) + 1
    counts = {}
    for row in candidates:
        key = (row["name"], row["integration"])
        counts[key] = counts.get(key, 0) + 1
        row["label"] = row["name"] + " · " + row["integration"] + (f" · {counts[key]}" if totals[key] > 1 else "")
    return {"locations": locations, "candidates": candidates}
