"""Atomic, preview-bound copying of GR location access only (never HA rights)."""
import hashlib
import json
import time
from uuid import uuid4

from .storage import repositories as sql


def snapshot(c, source, target, mode):
    def rows(identity):
        return c.execute("SELECT p.link_id,p.location_id,p.revision,l.revision,l.name,l.lat,l.lon "
                         "FROM profile_links p JOIN locations l ON l.location_id=p.location_id "
                         "WHERE p.ha_user_id=? AND p.vault_profile_id=? ORDER BY p.location_id", identity).fetchall()
    source_rows, target_rows = rows(source), rows(target)
    src = {r[1]: r for r in source_rows}
    dst = {r[1]: r for r in target_rows}
    added = [src[k] for k in src.keys() - dst.keys()]
    removed = [dst[k] for k in dst.keys() - src.keys()] if mode == "replace" else []
    blocked = [r for r in removed if c.execute("SELECT count(*) FROM profile_links WHERE location_id=?", (r[1],)).fetchone()[0] <= 1]
    digest = hashlib.sha256(json.dumps([source_rows, target_rows, blocked], sort_keys=True).encode()).hexdigest()
    return digest, added, removed, blocked


class ProfileCopy:
    def __init__(self):
        self.pending = {}

    def preview(self, c, actor, active_profile, source, target, mode):
        digest, added, removed, blocked = snapshot(c, source, target, mode)
        nonce = str(uuid4())
        self.pending = {k: v for k, v in self.pending.items() if v[-1] > time.monotonic()}
        if len(self.pending) >= 100:
            raise ValueError("preview_busy")
        self.pending[nonce] = (actor, active_profile, source, target, mode, digest, time.monotonic() + 120)
        names = lambda rows: [{"name": r[4], "location_id": r[1], "latitude": r[5], "longitude": r[6]} for r in sorted(rows, key=lambda r: (r[4], r[1]))]
        target_ids = {row[0] for row in c.execute("SELECT location_id FROM profile_links WHERE ha_user_id=? AND vault_profile_id=?", target)}
        expected = ({row[0] for row in c.execute("SELECT location_id FROM profile_links WHERE ha_user_id=? AND vault_profile_id=?", source)}
                    | (target_ids if mode == "append" else set()))
        return {"nonce": nonce, "add": names(added), "remove": names(removed), "blocked": names(blocked), "mode": mode,
                "expected_target_ids": sorted(expected), "expires_in_seconds": 120}

    def commit(self, c, actor, active_profile, source, target, mode, nonce, explicit, error):
        proof = self.pending.get(nonce)
        digest, added, removed, blocked = snapshot(c, source, target, mode)
        if (not proof or proof[:-1] != (actor, active_profile, source, target, mode, digest)
                or proof[-1] <= time.monotonic()):
            raise error("copy_preview_stale")
        if blocked:
            raise error("last_link_confirmation_required")
        if mode == "replace" and explicit is not True:
            raise error("confirmation_required")
        for row in added:
            link = str(uuid4())
            sql._insert(c, "profile_links", dict(link_id=link, location_id=row[1], ha_user_id=target[0], vault_profile_id=target[1]))
            # Personal notifications, archive state and display settings never copy.
            sql._insert(c, "profile_preferences", dict(link_id=link))
        for row in removed:
            for table in ("notification_targets", "archived_profile_links", "profile_preferences", "profile_links"):
                c.execute(f"DELETE FROM {table} WHERE link_id=?", (row[0],))
        for row in added + removed:
            c.execute("UPDATE locations SET revision=revision+1 WHERE location_id=?", (row[1],))
        return {"added": len(added), "removed": len(removed), "mode": mode,
                "target_location_ids": sorted(row[0] for row in c.execute(
                    "SELECT location_id FROM profile_links WHERE ha_user_id=? AND vault_profile_id=?", target))}
