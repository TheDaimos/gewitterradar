"""MA-025: read-only, scoped inventory of installed Blitzortung config entries.

Only public config-entry titles and entity IDs are included. Never return
entry.data, options, secrets, event payloads, coordinates or foreign providers.
This is diagnostic discovery, NOT a binding or proof of a functioning subscription.
"""
from __future__ import annotations
import re

_DOMAINS = frozenset(("blitzortung", "blitzortung_org"))
_ID = re.compile(r"(?:sensor|device_tracker|binary_sensor|geo_location)\.[a-z0-9_]+\Z")

def collect_inventory(entries, entities_for_entry, state_lookup):
    results=[]
    for entry in entries:
        if getattr(entry,"domain",None) not in _DOMAINS:
            continue
        if len(results)>=100:
            break
        entry_id=getattr(entry,"entry_id",None)
        if not isinstance(entry_id,str) or not entry_id:
            continue
        result={"entry_id":entry_id,"title":str(getattr(entry,"title","") or "Blitzortung")[:120],
                "trackers":[],"counters":[],"distances":[],"other_sensors":[],"entities":{}}
        data = getattr(entry, "data", {})
        reference = data.get("location_entity")
        result["location_reference"] = reference if isinstance(reference, str) and re.fullmatch(r"(?:device_tracker|person|zone)\.[a-z0-9_]+", reference) else None
        result["config_type"] = data.get("config_type", "entity" if reference else "coordinates")
        if result["location_reference"] and reference.startswith("device_tracker."):
            result["trackers"].append(reference)
        for item in list(entities_for_entry(entry_id))[:200]:
            entity_id=getattr(item,"entity_id",None)
            if not isinstance(entity_id,str) or not _ID.fullmatch(entity_id):
                continue
            # Include registered but currently unavailable entities, without
            # claiming they are active. Never read or return state attributes.
            state = state_lookup(entity_id)
            unique_id = str(getattr(item, "unique_id", ""))
            attributes = getattr(state, "attributes", {}) or {}
            result["entities"][entity_id] = {
                "name": str(getattr(item, "name", None) or attributes.get("friendly_name") or getattr(item, "original_name", None) or "Blitzortung-Sensor")[:120],
                "available": state is not None and state.state not in ("unknown", "unavailable"),
                "disabled": getattr(item, "disabled_by", None) is not None,
            }
            if entity_id.startswith("device_tracker."):
                category="trackers"
            elif unique_id.endswith(("-lightning_distance", "-distance")) or attributes.get("device_class") == "distance":
                category="distances"
            elif unique_id.endswith(("-lightning_counter", "-counter")):
                category="counters"
            else:
                category="other_sensors"
            result[category].append(entity_id)
        for key in ("trackers","counters","distances","other_sensors"):
            result[key] = sorted(set(result[key]))
        results.append(result)
    results.sort(key=lambda x:(x["title"].casefold(),x["entry_id"]))
    return {"read_only":True,"locations":results}
