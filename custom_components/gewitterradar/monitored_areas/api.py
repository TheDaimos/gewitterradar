"""MA-015 authenticated WebSocket commands over the MA v4 transactional store.

No WebSocket identity fields grant rights. All actor/admin properties come from
the Home Assistant connection. A missing or unverifiable Vault denies access.
"""
from __future__ import annotations

import asyncio
import hashlib
import json
import time
from uuid import UUID, uuid4

from .identity import Links, ProfileNotVerified
from . import analysis, consumer, db_analysis, journal, maintenance, transfer
from . import operations as progress
from .counters import Counters
from .diagnosis_catalog import CATALOG
from .locations import _coord, _name
from .migration import MigrationPreview, MigrationSourceError, _hash as _migration_hash
from .finalization import Finalizer, FinalizationError
from .permissions import Protection, _snapshot_digest
from .storage import repositories as sql
from .storage.database import DatabaseUnavailable
from .storage.errors import StorageError

PREFIX = "gewitterradar/monitored_areas/"
OPS = (
    "profile_access_list",
    "profile_copy_preview", "profile_copy_commit",
    "status", "locations_list", "places_list", "migration_preview", "migration_commit",
    "migration_finalize_preview", "migration_finalize_commit", "location_get", "location_create", "location_update",
    "location_archive", "location_restore",
    "monitoring_update", "tracker_name_check", "blitzortung_inventory", "share_targets", "admin_places_list", "admin_grant", "journal_list", "journal_days", "journal_page", "analysis", "consumer_status", "export_manifest", "export_events", "import_preview", "import_commit", "import_events", "entities_get", "entities_set", "events_get", "events_set", *maintenance.OPS, "links_list", "links_share", "links_transfer", "links_remove",
    "links_remove_preview", "history_reset_preview", "history_reset_commit", "preferences_get", "preferences_update",
    "notification_settings_get", "notification_settings_set", "notification_test",
    "diagnostics_catalog", "diagnostics_bundle", "database_analysis", "maintenance_preview", "maintenance_run",
    "operation_get", "operation_list", "operation_cancel",
)
# Watching progress and reading the help changes nothing and also works during a restore.
PASSIVE_OPS = ("diagnostics_catalog", "operation_get", "operation_list", "operation_cancel")
SYSTEM_OPS = ("diagnostics_bundle", "database_analysis", "maintenance_preview", "maintenance_run")
# Work that may take long: reported as an operation when the client names one (operation_id) ...
TRACKED = ("analysis", "journal_days", "journal_page", "export_manifest", "export_events", "import_commit",
           "import_events", "backup_create", "backup_check", "backup_restore", "diagnostics_report",
           "diagnostics_bundle", "database_analysis", "maintenance_run")
# ... and these even without, so that a second client sees them.
ALWAYS_TRACKED = ("backup_create", "backup_restore", "maintenance_run", "diagnostics_bundle")
CANCELLABLE = ("diagnostics_bundle",)  # only work that stops safely between steps
MUTATIONS = {"migration_commit","location_create", "location_update", "monitoring_update",
             "location_archive", "location_restore",
             "links_share", "links_transfer", "links_remove", "history_reset_commit", "preferences_update", "admin_grant",
             "notification_settings_set", "entities_set", "events_set",
             "import_commit", "import_events"}
MA_API_REGISTERED = "gewitterradar_ma_api_registered"
# Normal requests are tiny; imports and the migration carry whole batches (Home Assistant allows 4 MB).
REQUEST_LIMIT = 16_384
IMPORT_LIMIT = 4 * 1024 * 1024
# Changes are limited to REQUEST_LIMIT (see _hash). Reads get more room, but no
# request other than an import or takeover may be arbitrarily large.
READ_LIMIT = 262_144
BULK_OPS = ("import_preview", "import_commit", "import_events", "migration_commit")


class ApiError(RuntimeError):
    def __init__(self, code):
        self.code = code
        super().__init__(code)


def _validate_notification_settings(settings):
    flags=("push_enabled","critical_enabled","closure_enabled","status_push")
    if not isinstance(settings,dict) or set(settings)!={*flags,"notification_mode","quiet_minutes"}:
        raise ApiError("invalid_request")
    if any(type(settings[k]) is not int or settings[k] not in (0,1) for k in flags):
        raise ApiError("invalid_request")
    mode,quiet=settings["notification_mode"],settings["quiet_minutes"]
    if mode not in ("strikes","storm","both") or type(quiet) is not int or quiet not in range(15,61,5):
        raise ApiError("invalid_request")


def _uuid(value):
    try:
        parsed = UUID(value, version=4)
    except (ValueError, AttributeError, TypeError) as exc:
        raise ApiError("invalid_request") from exc
    if parsed.version != 4 or str(parsed) != value:
        raise ApiError("invalid_request")
    return value


def _payload(request, expected):
    value = request.get("payload", {})
    if not isinstance(value, dict) or not set(value) <= set(expected):
        raise ApiError("invalid_request")
    return value


def _oversized(value, limit):
    """Stop counting as soon as the limit is passed; deep nesting counts as too large."""
    pending, size = [(value, 0)], 0
    while pending:
        item, depth = pending.pop()
        if depth > 32:
            return True
        if isinstance(item, str):
            size += len(item) + 2
        elif isinstance(item, dict):
            size += 2
            for key, entry in item.items():
                size += len(str(key)) + 4
                pending.append((entry, depth + 1))
        elif isinstance(item, (list, tuple)):
            size += 2
            pending.extend((entry, depth + 1) for entry in item)
        else:
            size += 8
        if size > limit:
            return True
    return False


def _hash(op, request):
    try:
        blob = json.dumps([op, request], sort_keys=True, allow_nan=False,
                          separators=(",", ":"), ensure_ascii=True).encode("ascii")
    except (TypeError, ValueError, OverflowError) as exc:
        raise ApiError("invalid_request") from exc
    if len(blob) > (IMPORT_LIMIT if op in ("import_commit", "import_events", "migration_commit") else REQUEST_LIMIT):
        raise ApiError("invalid_request")
    return hashlib.sha256(blob).hexdigest()


def _actor_link(c, location_id, actor_user_id, profile_id):
    row = c.execute(
        "SELECT link_id FROM profile_links WHERE location_id=? AND ha_user_id=? AND vault_profile_id=?",
        (location_id, actor_user_id, profile_id)).fetchone()
    if row is None:
        raise ApiError("not_found")
    return row[0]


def _location(c, location_id):
    item = sql._read(c, "locations", location_id)
    if item is None:
        raise ApiError("not_found")
    return item


def _revision(request):
    value = request.get("expected_revision")
    if type(value) is not int or value < 1:
        raise ApiError("invalid_request")
    return value


def _authorize_cached_result(c, actor, profile, op, request, result, is_admin):
    """Re-check CURRENT location/link ownership before revealing a prior result.

    A receipt proves a prior commit, not continued authorization. In particular
    destructive operations cannot replay private data after the last link
    disappeared. Check on the worker in the same transaction as receipt reading.
    """
    payload = request.get("payload", {})
    if op == "profile_copy_commit":
        if is_admin is not True:
            raise ApiError("forbidden")
        return
    if ((op == "history_reset_commit" or
         (op == "links_remove" and payload.get("explicit_final") is True))
         and is_admin is not True):
        raise ApiError("forbidden")
    if op == "admin_grant":
        # A replay cannot re-expose a grant after admin rights or the link went away.
        if is_admin is not True:
            raise ApiError("forbidden")
        target_user=payload.get("target_user_id")
        target_profile=payload.get("target_profile_id")
        location=payload.get("location_id")
        if c.execute(
            "SELECT 1 FROM profile_links WHERE location_id=? AND ha_user_id=? "
            "AND vault_profile_id=?",(location,target_user,target_profile)
        ).fetchone() is None:
            raise ApiError("not_found")
        return
    if op == "migration_commit":
        for imported in result.get("imported",[]):
            location_id = imported.get("location_id")
            if location_id is not None:
                _actor_link(c, location_id, actor, profile)
        return
    if op == "import_commit":
        return  # receipts are per actor; the result names only what that actor created
    if op == "location_create":
        location_id = result.get("location", {}).get("location_id")
    elif op in ("preferences_update", "notification_settings_set", "notification_test"):
        link_id = payload.get("link_id")
        row = c.execute(
            "SELECT location_id FROM profile_links WHERE link_id=? AND ha_user_id=? AND vault_profile_id=?",
            (link_id, actor, profile)).fetchone()
        if row is None:
            raise ApiError("not_found")
        location_id = row[0]
    else:
        location_id = payload.get("location_id")
    if not isinstance(location_id, str):
        raise ApiError("not_found")
    _actor_link(c, location_id, actor, profile)


class Api:
    def __init__(self, database, vault, *, target_user_active=None, fetch_legacy_items=None,
                 remove_legacy_item=None, list_notify_targets=None, read_source_status=None):
        # Read-only views of Home Assistant. Only the notifier (opt-in) sends.
        self._flights = {}
        self._epoch = 0
        self.operations = progress.Registry()
        self.hub = None  # diagnosis categories, set by the runtime
        self.notifier = None
        self.push_limit = None  # configured sending limit, set by the runtime
        self.capture = None  # running capture, set by the runtime
        self.entities_changed = None  # refreshes optional entities
        self.maintenance = None  # backup and restore, set by the runtime
        self._list_targets = list_notify_targets
        self._source_status = read_source_status
        self._repo = sql.Repositories(database)
        self._links = Links(self._repo, vault)
        self._protect = Protection(self._repo)
        from .profile_copy import ProfileCopy
        self._profile_copy = ProfileCopy()
        self._target_active = target_user_active
        self._migration = (MigrationPreview(self._repo,self._links,fetch_legacy_items)
                           if callable(fetch_legacy_items) else None)
        self._finalizer = (Finalizer(self._repo,self._links,fetch_legacy_items,remove_legacy_item)
                           if callable(fetch_legacy_items) and callable(remove_legacy_item) else None)

    async def _write(self, actor, op, request, fn, *, is_admin=False):
        request_id = _uuid(request.get("request_id"))
        digest = _hash(op, request)
        def transaction(c):
            row = c.execute(
                "SELECT operation,payload_hash,result_json FROM request_receipts WHERE actor_user_id=? AND request_id=?",
                (actor, request_id)).fetchone()
            if row is not None:
                if row[0] != op or row[1] != digest:
                    raise ApiError("request_conflict")
                prior = json.loads(row[2])
                _authorize_cached_result(c, actor, request.get("profile_id"),
                                         op, request, prior, is_admin)
                return prior
            result = fn(c)
            if type(result) is not dict:
                raise RuntimeError("invalid mutation result")
            c.execute(
                "INSERT INTO request_receipts(actor_user_id,request_id,operation,payload_hash,result_json,created_at) VALUES(?,?,?,?,?,?)",
                (actor,request_id,op,digest,json.dumps(result,sort_keys=True,allow_nan=False),time.time_ns()//1000))
            return result
        return await self._repo._write(transaction)

    async def _existing_receipt(self, actor, op, request, *, is_admin=False):
        """Resolve a committed retry before access to a possibly deleted object."""
        request_id = _uuid(request.get("request_id"))
        digest = _hash(op, request)
        def read(c):
            row = c.execute(
                "SELECT operation,payload_hash,result_json FROM request_receipts "
                "WHERE actor_user_id=? AND request_id=?", (actor,request_id)
            ).fetchone()
            if row is None:
                return None
            if row[0]!=op or row[1]!=digest:
                raise ApiError("request_conflict")
            prior = json.loads(row[2])
            _authorize_cached_result(c, actor, request.get("profile_id"),
                                     op, request, prior, is_admin)
            return prior
        return await self._repo._db.async_execute(read,kind="read")

    async def _import(self, actor, profile, op, request, is_admin):
        raw=request.get("payload",{})
        if not isinstance(raw,dict):
            raise ApiError("invalid_request")
        prior=await self._existing_receipt(actor,op,request,is_admin=is_admin)
        if prior is not None:
            return prior
        if op=="import_commit":
            if set(raw)!={"package","take"}:
                raise ApiError("invalid_request")
            if self.maintenance is None:
                raise ApiError("unavailable")
            def mutate(c):
                # A fresh copy: apply() consumes the gap lists.
                package=json.loads(json.dumps(raw["package"]))
                return transfer.apply(c,actor_user_id=actor,profile_id=profile,package=package,
                                      take=raw["take"],now=time.time_ns()//1000)
            try:
                # Check everything first, then secure the data, then write.
                def dry_run(c):
                    c.execute("SAVEPOINT ma_import_check")
                    try:
                        mutate(c)
                    finally:
                        c.execute("ROLLBACK TO ma_import_check")
                        c.execute("RELEASE ma_import_check")
                await self._repo._write(dry_run)
                try:
                    await self.maintenance._create()
                except maintenance.MaintenanceError as exc:
                    raise ApiError("backup_failed") from exc
                return await self._write(actor,op,request,mutate,is_admin=is_admin)
            except ValueError as exc:
                raise ApiError("invalid_request") from exc
        if set(raw)!={"import_request_id","location_id","reports"}:
            raise ApiError("invalid_request")
        location_id=_uuid(raw["location_id"])
        source=_uuid(raw["import_request_id"])
        def add(c):
            _actor_link(c,location_id,actor,profile)
            row=c.execute("SELECT result_json FROM request_receipts WHERE actor_user_id=? AND request_id=? "
                          "AND operation='import_commit'",(actor,source)).fetchone()
            # Only into a location this import created: never into an existing history.
            if row is None or location_id not in {i["location_id"] for i in json.loads(row[0])["created"]}:
                raise ApiError("not_found")
            return transfer.add_reports(c,location_id=location_id,reports=raw["reports"])
        try:
            return await self._write(actor,op,request,add,is_admin=is_admin)
        except ValueError as exc:
            raise ApiError("invalid_request") from exc

    async def _maintain(self, op, request):
        if self.maintenance is None:
            raise ApiError("maintenance_unavailable")
        try:
            return await self.maintenance.handle(op, request.get("payload", {}))
        except maintenance.MaintenanceError as exc:
            raise ApiError(exc.code) from exc

    async def _consumer_status(self, actor, profile, hours):
        """Read beside the capture thread; identical waiting requests share one read."""
        database=self._repo._db
        key=(actor,profile,hours,self._epoch)
        flight=self._flights.get(key)
        if flight is None:
            running=self.capture
            live=None if running is None else {"locations":dict(running.locations),
                "listening":running.listening,"storage_failing":running.storage_failing}
            memo=database.memo
            if database.counters is None:
                database.counters=Counters()
            counters=database.counters
            def read_status(c):
                try:
                    return consumer.evaluate(c,actor_user_id=actor,profile_id=profile,
                        hours=hours,now=time.time_ns()//1000,capture=live,memo=memo,counters=counters)
                except analysis.RangeTooLarge as exc:
                    raise ApiError("range_too_large") from exc
            flight=self._flights[key]=asyncio.ensure_future(database.async_read(read_status,status=True))
            def done(task, key=key):
                self._flights.pop(key,None)
                if not task.cancelled():
                    task.exception()  # retrieved even if every waiting client left
            flight.add_done_callback(done)
        # A client that disconnects must not cancel the read others wait for.
        return await asyncio.shield(flight)

    async def dispatch(self, *, actor_user_id, is_admin, op, request):
        operation_id=None
        if isinstance(request,dict) and "operation_id" in request:
            request=dict(request)  # not part of the request itself: a retry may use a new one
            operation_id=_uuid(request.pop("operation_id"))
        if op=="consumer_status" or op in PASSIVE_OPS:
            return await self._dispatch(actor_user_id=actor_user_id,is_admin=is_admin,op=op,request=request)
        operation=None
        # A call that will be refused for lack of rights is not work and leaves no trace.
        system_wide=op in SYSTEM_OPS or op in maintenance.OPS
        if (actor_user_id and op in TRACKED and (operation_id or op in ALWAYS_TRACKED)
                and (is_admin is True or not system_wide)):
            try:
                operation=self.operations.start(op,actor_user_id,operation_id=operation_id,
                                                cancellable=op in CANCELLABLE)
            except ValueError as exc:
                raise ApiError("operation_running") from exc
        # Anything else may change rights or data: later status requests read again.
        self._epoch+=1
        token=None if operation is None else self.operations.bind(operation)
        try:
            answer=await self._dispatch(actor_user_id=actor_user_id,is_admin=is_admin,op=op,request=request)
            if operation is not None:
                done=answer.get("completeness") if isinstance(answer,dict) else None
                operation.finish("cancelled" if done and done["cancelled"] else
                                 "partial" if done and not done["complete"] else "succeeded")
            return answer
        except asyncio.CancelledError:
            if operation is not None:  # the connection went away; the work may still finish
                operation.finish("unknown",error="connection_lost")
            raise
        except Exception as exc:
            if operation is not None:
                operation.finish("failed",error=_stable_code(exc))
            raise
        finally:
            if token is not None:
                self.operations.release(token)
            self._epoch+=1

    async def _system(self, op, request):
        """Admin only; whole-system diagnosis, analysis and safe maintenance."""
        database=self._repo._db
        if op=="diagnostics_bundle":
            if self.hub is None:
                raise ApiError("unavailable")
            data=_payload(request,{"profile","categories"})
            operation=progress._current.get()
            try:
                return await self.hub.bundle(data.get("profile","full"),data.get("categories"),
                    cancelled=lambda:operation is not None and operation.cancel_requested)
            except (ValueError,TypeError) as exc:
                raise ApiError("invalid_request") from exc
        if self.maintenance is not None and self.maintenance.restoring:
            raise ApiError("maintenance_running")
        if op=="database_analysis":
            _payload(request,set())
            path=database.path
            return await database.async_read(lambda c:db_analysis.analyze(c,path))
        data=_payload(request,{"action","confirm"} if op=="maintenance_run" else {"action"})
        try:
            plan=db_analysis.preview(data.get("action"),database.path)
        except ValueError as exc:
            raise ApiError("invalid_request") from exc
        if op=="maintenance_preview":
            return plan
        if plan["requires_confirmation"] and data.get("confirm") is not True:
            raise ApiError("confirmation_required")
        action=plan["action"]
        if action=="checkpoint":
            outcome=await database.async_execute(db_analysis.checkpoint,kind="write")
        elif action=="check_database":
            outcome=await database.async_read(db_analysis.check_database)
        else:
            outcome=await asyncio.to_thread(db_analysis.check_backups,database.path.parent/"backups")
        return {"action":action,"result":outcome}

    def _operations(self, actor, op, request):
        if op=="operation_list":
            _payload(request,set())
            return {"operations":[o.as_dict() for o in self.operations.list(actor)]}
        data=_payload(request,{"operation_id"})
        operation_id=_uuid(data.get("operation_id"))
        if op=="operation_cancel":
            return {"accepted":self.operations.cancel(actor,operation_id)}
        operation=self.operations.get(actor,operation_id)
        if operation is None:  # never existed, expired or lost by a restart
            return {"operation_id":operation_id,"status":"unknown"}
        return operation.as_dict()

    async def _dispatch(self, *, actor_user_id, is_admin, op, request):
        if op not in BULK_OPS and _oversized(request, READ_LIMIT):
            raise ApiError("invalid_request")
        if not actor_user_id:
            raise ApiError("unauthorized")
        if (self.maintenance is not None and self.maintenance.restoring
                and op not in maintenance.OPS and op not in PASSIVE_OPS and op not in SYSTEM_OPS):
            raise ApiError("maintenance_running")
        if op not in OPS or not isinstance(request,dict) or not set(request) <= {
            "profile_id", "payload", "request_id", "expected_revision"}:
            raise ApiError("invalid_request")
        if op=="status":
            mode = "migration_pending"
            if self._finalizer is not None and request.get("profile_id") is not None:
                mode = await self._finalizer.mode(actor_user_id,request["profile_id"])
            return {"schema":1,"enabled":True,"capabilities":{
                "locations":True,"links":True,"preferences":True,"tracker_create":False,
                "monitoring_active":False,"notifications":False,"exports":False,"history_reset":True,
                "saved_places_mode":mode,
                "migration_preview":self._migration is not None,
                "migration_finalize":self._finalizer is not None}}
        if op.startswith("operation_"):
            return self._operations(actor_user_id, op, request)
        if op == "diagnostics_catalog":
            _payload(request, set())
            return {"schema": "gewitterradar.diagnostics.v1", "profiles": ["compact", "full", "support"],
                    "categories": [] if self.hub is None else self.hub.categories, "catalog": CATALOG}
        if op in SYSTEM_OPS:
            if is_admin is not True:
                raise ApiError("forbidden")
            return await self._system(op, request)
        if op in maintenance.SYSTEM_READ_OPS and is_admin is True:
            return await self._maintain(op, request)
        profile=request.get("profile_id")
        await self._links.require_profile(actor_user_id,profile)
        if op == "profile_access_list":
            data = _payload(request, {"target_user_id", "target_profile_id", "query", "cursor"})
            target_user = data.get("target_user_id", actor_user_id)
            target_profile = data.get("target_profile_id", profile)
            query = data.get("query", "")
            cursor = _uuid(data["cursor"]) if data.get("cursor") is not None else ""
            if (not isinstance(target_user, str) or not 0 < len(target_user) <= 128
                    or not isinstance(query, str) or len(query) > 120):
                raise ApiError("invalid_request")
            if target_user != actor_user_id and is_admin is not True:
                raise ApiError("forbidden")
            if self._target_active is not None and await self._target_active(target_user) is not True:
                raise ApiError("profile_not_found")
            await self._links.require_profile(target_user, target_profile)
            def inventory(c):
                rows = c.execute("""SELECT l.location_id,l.name,l.lat,l.lon,l.revision,
                    EXISTS(SELECT 1 FROM profile_links p WHERE p.location_id=l.location_id AND p.ha_user_id=? AND p.vault_profile_id=?),
                    EXISTS(SELECT 1 FROM profile_links p WHERE p.location_id=l.location_id AND p.ha_user_id=? AND p.vault_profile_id=?)
                    FROM locations l WHERE l.location_id>? ORDER BY l.location_id""",
                    (target_user,target_profile,actor_user_id,profile,cursor))
                visible = []
                for row in rows:
                    if (is_admin is True or row[5] or row[6]) and query.casefold() in row[1].casefold():
                        visible.append(row)
                        if len(visible) > 1000:
                            break
                return {"places":[{"uid":r[0],"name":r[1],"latitude":r[2],"longitude":r[3],"revision":r[4],
                                   "linked_to_profile":bool(r[5]),"can_grant":is_admin is True or bool(r[6])} for r in visible[:1000]],
                        "truncated":len(visible)>1000,
                        "next_cursor":visible[999][0] if len(visible)>1000 else None,
                        "cutover_verified":c.execute("SELECT 1 FROM migration_finalizations WHERE state='verified' LIMIT 1").fetchone() is not None}
            return await self._repo._db.async_execute(inventory, kind="read")
        if op in {"profile_copy_preview", "profile_copy_commit"}:
            if is_admin is not True:
                raise ApiError("forbidden")
            payload = _payload(request, {"source_user_id", "source_profile_id", "target_user_id", "target_profile_id", "mode", "nonce", "explicit_final"})
            required = {"source_user_id", "source_profile_id", "target_user_id", "target_profile_id", "mode"}
            if set(payload) != required | ({"nonce", "explicit_final"} if op == "profile_copy_commit" else set()):
                raise ApiError("invalid_request")
            source = (payload["source_user_id"], payload["source_profile_id"])
            target = (payload["target_user_id"], payload["target_profile_id"])
            if source == target:
                raise ApiError("target_is_source")
            if payload["mode"] not in ("append", "replace"):
                raise ApiError("invalid_request")
            for user_id, profile_id in (source, target):
                if not isinstance(user_id, str) or not 0 < len(user_id) <= 128:
                    raise ApiError("invalid_request")
                if self._target_active is None or await self._target_active(user_id) is not True:
                    raise ApiError("profile_not_found")
                await self._links.require_profile(user_id, profile_id)
            def checked(c, commit=False):
                if c.execute("SELECT 1 FROM migration_finalizations WHERE state='verified' LIMIT 1").fetchone() is None:
                    raise ApiError("migration_pending")
                if not commit:
                    return self._profile_copy.preview(c, actor_user_id, profile, source, target, payload["mode"])
                return self._profile_copy.commit(c, actor_user_id, profile, source, target, payload["mode"], payload["nonce"], payload["explicit_final"], ApiError)
            if op == "profile_copy_preview":
                return await self._repo._db.async_execute(checked, kind="read")
            if not isinstance(payload["nonce"], str) or type(payload["explicit_final"]) is not bool:
                raise ApiError("invalid_request")
            guard = getattr(self._links._vault, "async_profile_transaction", None)
            if not callable(guard):
                raise ApiError("profile_not_found")
            # Serialize against Vault deletion until SQL links and receipt commit.
            # _write never calls Vault, so the lock order cannot recurse.
            return await guard(((actor_user_id, profile), source, target),
                               lambda: self._write(actor_user_id, op, request, lambda c: checked(c, True), is_admin=True))
        if op in {"journal_days","journal_page"}:
            if self._finalizer is not None and await self._finalizer.mode(actor_user_id,profile)!="db_active":
                raise ApiError("migration_pending")
            raw=request.get("payload",{})
            if not isinstance(raw,dict):
                raise ApiError("invalid_request")
            try:
                args=journal.arguments(op,raw)
            except ValueError as exc:
                raise ApiError("invalid_request") from exc
            location_id=_uuid(raw["location_id"])
            def read_view(c):
                _actor_link(c,location_id,actor_user_id,profile)
                try:
                    if op=="journal_days":
                        return journal.days(c,location_id,**args)
                    return journal.page(c,location_id,**args)
                except journal.RangeTooLarge as exc:
                    raise ApiError("range_too_large") from exc
            return await self._repo._db.async_read(read_view)
        if op in {"export_manifest","export_events","import_preview"}:
            if self._finalizer is not None and await self._finalizer.mode(actor_user_id,profile)!="db_active":
                raise ApiError("migration_pending")
            raw=request.get("payload",{})
            if not isinstance(raw,dict):
                raise ApiError("invalid_request")
            who={"actor_user_id":actor_user_id,"profile_id":profile}
            if op=="export_manifest":
                ids=raw.get("location_ids")
                if set(raw)!={"location_ids"} or not isinstance(ids,list) or not 1<=len(ids)<=transfer.MAX_LOCATIONS:
                    raise ApiError("invalid_request")
                ids=[_uuid(i) for i in ids]
                if len(set(ids))!=len(ids):
                    raise ApiError("invalid_request")
                work=lambda c: transfer.manifest(c,location_ids=ids,now=time.time_ns()//1000,**who)
            elif op=="export_events":
                after,until=raw.get("after"),raw.get("until")
                if (not set(raw)<={"location_id","until","after"} or type(until) is not int or not 0<=until<=2**62
                        or after is not None and (not isinstance(after,list) or len(after)!=2
                            or type(after[0]) is not int or not isinstance(after[1],str))):
                    raise ApiError("invalid_request")
                location_id=_uuid(raw.get("location_id"))
                work=lambda c: transfer.events(c,location_id=location_id,until=until,after=after,**who)
            else:
                work=lambda c: transfer.preview(c,package=raw,is_admin=is_admin is True,**who)
            try:
                return await self._repo._db.async_read(work)
            except transfer.NotOwned as exc:
                raise ApiError("not_found") from exc
            except ValueError as exc:
                raise ApiError("invalid_request") from exc
        if op in {"import_commit","import_events"}:
            # Bulk writing and a forced backup: administrators only.
            if is_admin is not True:
                raise ApiError("forbidden")
            if self._finalizer is not None and await self._finalizer.mode(actor_user_id,profile)!="db_active":
                raise ApiError("migration_pending")
            return await self._import(actor_user_id,profile,op,request,is_admin)
        if op=="consumer_status":
            if self._finalizer is not None and await self._finalizer.mode(actor_user_id,profile)!="db_active":
                raise ApiError("migration_pending")
            try:
                hours=consumer.arguments(request.get("payload",{}))
            except ValueError as exc:
                raise ApiError("invalid_request") from exc
            return await self._consumer_status(actor_user_id,profile,hours)
        if op in maintenance.OPS:
            # System-wide: affects every profile's data, so administrators only.
            if is_admin is not True:
                raise ApiError("forbidden")
            return await self._maintain(op, request)
        if op in {"entities_get","entities_set","events_get","events_set"}:
            column="entities_enabled" if op.startswith("entities") else "events_enabled"
            reading=op.endswith("_get")
            # Entities and events are visible to every HA user: switching is an admin action.
            if is_admin is not True:
                raise ApiError("forbidden")
            if self._finalizer is not None and await self._finalizer.mode(actor_user_id,profile)!="db_active":
                raise ApiError("migration_pending")
            data=_payload(request,{"location_id"} if reading else {"location_id","enabled"})
            location_id=_uuid(data.get("location_id"))
            def state(c):
                _actor_link(c,location_id,actor_user_id,profile)
                item=_location(c,location_id)
                return {"location_id":location_id,"enabled":bool(item[column]),
                        "revision":item["revision"]}
            if reading:
                return await self._repo._db.async_execute(state,kind="read")
            enabled=data.get("enabled")
            if type(enabled) is not bool:
                raise ApiError("invalid_request")
            expected=_revision(request)
            await self._repo._db.async_execute(state,kind="read")
            def mutate(c):
                _actor_link(c,location_id,actor_user_id,profile)
                item=sql._update(c,"locations",location_id,expected,
                    {column:int(enabled),"updated_at":time.time_ns()//1000})
                return {"location_id":location_id,"enabled":enabled,"revision":item["revision"]}
            result=await self._write(actor_user_id,op,request,mutate,is_admin=is_admin)
            if column=="entities_enabled" and self.entities_changed is not None:
                await self.entities_changed()
            return result
        if op=="analysis":
            if self._finalizer is not None and await self._finalizer.mode(actor_user_id,profile)!="db_active":
                raise ApiError("migration_pending")
            try:
                args=analysis.arguments(request.get("payload",{}))
            except ValueError as exc:
                raise ApiError("invalid_request") from exc
            args["location_ids"]=[_uuid(value) for value in args["location_ids"]]
            def read_analysis(c):
                # Every requested location must be linked to this profile.
                for location_id in args["location_ids"]:
                    _actor_link(c,location_id,actor_user_id,profile)
                try:
                    return analysis.evaluate(c,now=time.time_ns()//1000,**args)
                except analysis.RangeTooLarge as exc:
                    raise ApiError("range_too_large") from exc
            return await self._repo._db.async_read(read_analysis)
        payload=_payload(request, {
            "location_id","link_id","name","lat","lon","monitor_enabled","paused",
            "record_enabled","mode","record_radius_m","alarm_radius_linked",
            "alarm_radius_m","target_user_id","target_profile_id","notification_mode",
            "push_enabled","critical_enabled","closure_enabled","quiet_minutes",
            "status_push","display_settings_json","confirmation_nonce",
            "explicit_final","limit","query","cursor","preview_id","decisions","nonce","include_archived",
            "targets","settings"})
        if op in MUTATIONS:
            if not request.get("request_id"):
                raise ApiError("invalid_request")
            replay = await self._existing_receipt(actor_user_id,op,request,is_admin=is_admin)
            if replay is not None:
                return replay
        if op=="migration_finalize_preview":
            if payload or self._finalizer is None:
                raise ApiError("invalid_request" if payload else "migration_source_unavailable")
            return await self._finalizer.preview(actor=actor_user_id,profile=profile,is_admin=is_admin)
        if op=="migration_finalize_commit":
            if self._finalizer is None or set(payload)!={"nonce","explicit_final"}:
                raise ApiError("invalid_request")
            _uuid(request.get("request_id"))
            return await self._finalizer.commit(actor=actor_user_id,profile=profile,
                is_admin=is_admin,nonce=payload["nonce"],explicit=payload["explicit_final"])
        if op=="migration_preview":
            if payload:
                raise ApiError("invalid_request")
            if self._migration is None:
                raise ApiError("migration_source_unavailable")
            return await self._migration.build(actor_user_id=actor_user_id,profile_id=profile)
        if op=="migration_commit":
            if self._migration is None:
                raise ApiError("migration_source_unavailable")
            if set(payload)!={"preview_id","decisions"}:
                raise ApiError("invalid_request")
            old_id=payload["preview_id"]
            decisions=payload["decisions"]
            if (not isinstance(old_id,str) or len(old_id)!=64 or
                not isinstance(decisions,list) or len(decisions)>1000):
                raise ApiError("invalid_request")
            # Fresh HA source and worker-backed profile view. The client can
            # select decisions, never supply/import arbitrary coordinates.
            snapshot=await self._migration.build(actor_user_id=actor_user_id,profile_id=profile)
            if snapshot["preview_id"]!=old_id:
                raise ApiError("migration_preview_stale")
            candidates={x["uid"]:x for x in snapshot["candidates"]}
            if len(candidates)!=len(snapshot["candidates"]):
                raise ApiError("migration_duplicate_uid")
            if len(decisions)!=len(candidates):
                raise ApiError("migration_decisions_incomplete")
            choices={}
            for d in decisions:
                if not isinstance(d,dict) or not set(d) <= {"uid","action","location_id","expected_revision"}:
                    raise ApiError("invalid_request")
                uid=d.get("uid")
                if not isinstance(uid,str) or len(uid)>160:
                    raise ApiError("invalid_request")
                action=d.get("action")
                if uid not in candidates or uid in choices or action not in ("create","use_existing","replace","skip"):
                    raise ApiError("invalid_request")
                if action in ("use_existing","replace"):
                    location_id=_uuid(d.get("location_id"))
                    if action=="replace" and (
                        type(d.get("expected_revision")) is not int or d["expected_revision"]<1):
                        raise ApiError("invalid_request")
                elif set(d)!={"uid","action"}:
                    raise ApiError("invalid_request")
                choices[uid]=d
            if set(choices)!=set(candidates):
                raise ApiError("migration_decisions_incomplete")
            def mutate(c):
                # Bound to the SAME transaction as all INSERT/UPDATEs and
                # the idempotency receipt; no stale SQLite snapshot may import.
                rows=c.execute("""
                    SELECT l.location_id,l.name,l.lat,l.lon,l.revision,l.location_origin
                    FROM locations l JOIN profile_links p ON p.location_id=l.location_id
                    WHERE p.ha_user_id=? AND p.vault_profile_id=?
                    ORDER BY l.location_id
                """,(actor_user_id,profile)).fetchall()
                current=[dict(zip(("location_id","name","lat","lon","revision"),row)) for row in rows]
                if _migration_hash(current)!=snapshot["db_digest"]:
                    raise ApiError("migration_preview_stale")
                imported=[]
                now=time.time_ns()//1000
                reused_ids=set()
                for uid,d in choices.items():
                    candidate=candidates[uid]
                    # Both active and completed Local-To-do places must be
                    # imported. 'completed' becomes a profile-scoped SQLite
                    # archive, never a silently discarded or active location.
                    if candidate["status"] not in ("needs_action","completed"):
                        raise ApiError("migration_source_invalid")
                    action=d["action"]
                    if action=="skip":
                        continue
                    if action=="create":
                        location_id=str(uuid4())
                        link_id=str(uuid4())
                        sql._insert(c,"locations",dict(location_id=location_id,
                            name=candidate["name"],location_origin="gr_manual",lat=candidate["lat"],
                            lon=candidate["lon"],created_at=now,updated_at=now))
                        sql._insert(c,"profile_links",dict(link_id=link_id,
                            location_id=location_id,ha_user_id=actor_user_id,
                            vault_profile_id=profile))
                        sql._insert(c,"profile_preferences",{"link_id":link_id})
                    else:
                        location_id=d["location_id"]
                        link_id=_actor_link(c,location_id,actor_user_id,profile)
                        # One To-do UID must never alias the same SQLite target
                        # as another UID, including mixed reuse/replace choices.
                        if location_id in reused_ids:
                            raise ApiError("migration_duplicate_existing_target")
                        reused_ids.add(location_id)
                        if action=="use_existing":
                            # Never permit a forged/ambiguous reassignment to a
                            # different SQLite place. The selected place must
                            # already match the original To-do name, coordinates
                            # and profile-scoped archived state. Do not mutate it.
                            row=c.execute(
                                "SELECT l.name,l.lat,l.lon,CASE WHEN a.link_id IS NULL THEN 0 ELSE 1 END "
                                "FROM locations l JOIN profile_links p ON p.location_id=l.location_id "
                                "LEFT JOIN archived_profile_links a ON a.link_id=p.link_id "
                                "WHERE p.link_id=? AND l.location_id=?",
                                (link_id,location_id)).fetchone()
                            if (row is None or row[0]!=candidate["name"]
                                or abs(row[1]-candidate["lat"])>1e-9
                                or abs(row[2]-candidate["lon"])>1e-9
                                or bool(row[3])!=(candidate["status"]=="completed")):
                                raise ApiError("migration_existing_mismatch")
                        if action=="replace":
                            sql._update(c,"locations",location_id,d["expected_revision"],
                                {"name":candidate["name"],"lat":candidate["lat"],
                                 "lon":candidate["lon"],"updated_at":now})
                    # A link, not the shared location, owns archived state.
                    # All changes remain in the idempotent SQLite transaction.
                    if candidate["status"]=="completed":
                        c.execute(
                            "INSERT OR IGNORE INTO archived_profile_links(link_id,archived_at) VALUES(?,?)",
                            (link_id,now))
                    else:
                        c.execute("DELETE FROM archived_profile_links WHERE link_id=?",(link_id,))
                    imported.append({"uid":uid,"location_id":location_id,"action":action})
                return {"imported":imported,"profile_id":profile,
                        "source_digest":snapshot["source_digest"],
                        "legacy_preserved":True,"mode":"migration_pending"}
            return await self._write(actor_user_id,op,request,mutate,is_admin=is_admin)

        if op=="locations_list":
            limit=payload.get("limit",50)
            if type(limit) is not int or not 1<=limit<=100:
                raise ApiError("invalid_request")
            def read(c):
                cursor=c.execute("""SELECT l.location_id,l.name,l.lat,l.lon,l.revision,l.location_origin
                    FROM locations l JOIN profile_links p ON p.location_id=l.location_id
                    WHERE p.ha_user_id=? AND p.vault_profile_id=?
                    ORDER BY l.location_id LIMIT ?""",(actor_user_id,profile,limit))
                return {"locations":[dict(zip(("location_id","name","lat","lon","revision","location_origin"),row)) for row in cursor]}
            return await self._repo._db.async_execute(read,kind="read")
        if op=="places_list":
            active_mode = (await self._finalizer.mode(actor_user_id,profile)
                           if self._finalizer is not None else "migration_pending")
            # MA-016: DB is an opt-in read candidate source only. The legacy
            # Local-To-do store remains authoritative until MA-020 finalizes a
            # validated migration. Never silently substitute an empty DB list.
            if not set(payload) <= {"query","cursor","limit","include_archived"}:
                raise ApiError("invalid_request")
            query=payload.get("query","")
            cursor_id=payload.get("cursor")
            limit=payload.get("limit",50)
            include_archived=payload.get("include_archived",False)
            if type(include_archived) is not bool:
                raise ApiError("invalid_request")
            if (not isinstance(query,str) or len(query)>120 or
                type(limit) is not int or not 1<=limit<=100):
                raise ApiError("invalid_request")
            if cursor_id is not None:
                cursor_id=_uuid(cursor_id)
            def read_places(c):
                # Stable UUID ordering for race-resistant, server-side paging.
                if cursor_id is not None and c.execute(
                    "SELECT 1 FROM locations l JOIN profile_links p ON p.location_id=l.location_id "
                    "WHERE l.location_id=? AND p.ha_user_id=? AND p.vault_profile_id=?",
                    (cursor_id,actor_user_id,profile)).fetchone() is None:
                    raise ApiError("invalid_cursor")
                escaped=query.replace("!","!!").replace("%","!%").replace("_","!_")
                rows=c.execute(
                    "SELECT l.location_id,l.name,l.lat,l.lon,l.revision,l.location_origin,l.updated_at, "
                    "CASE WHEN a.link_id IS NULL THEN 0 ELSE 1 END "
                    "FROM locations l JOIN profile_links p ON p.location_id=l.location_id "
                    "LEFT JOIN archived_profile_links a ON a.link_id=p.link_id "
                    "WHERE p.ha_user_id=? AND p.vault_profile_id=? "
                    "AND (?=1 OR a.link_id IS NULL) "
                    "AND (?='' OR l.name LIKE ? ESCAPE '!' COLLATE NOCASE) "
                    "AND (? IS NULL OR l.location_id>?) "
                    "ORDER BY l.location_id LIMIT ?",
                    (actor_user_id,profile,int(include_archived),query,"%"+escaped+"%",cursor_id,cursor_id,limit+1)).fetchall()
                more=len(rows)>limit
                places=[{"location_id":lid,"name":name,"displayLabel":name,"location_origin":origin,
                         "latitude":lat,"longitude":lon,"revision":revision,"updated_at":updated_at,
                         "archived":bool(archived),
                         "provider":"monitored_areas_sqlite"}
                        for lid,name,lat,lon,revision,origin,updated_at,archived in rows[:limit]]
                return {"mode":active_mode,"places":places,
                        "next_cursor":places[-1]["location_id"] if more else None}
            return await self._repo._db.async_execute(read_places,kind="read")
        if op=="location_get":
            location_id=_uuid(payload.get("location_id"))
            def read(c):
                _actor_link(c,location_id,actor_user_id,profile)
                return {"location":_location(c,location_id)}
            return await self._repo._db.async_execute(read,kind="read")
        if op=="journal_list":
            if self._finalizer is not None and await self._finalizer.mode(actor_user_id,profile)!="db_active":
                raise ApiError("migration_pending")
            # MA-021: bounded, read-only lightning journal for the current
            # authenticated HA user + verified Vault profile, never cross-profile.
            if set(payload)!={"location_id"}:
                raise ApiError("invalid_request")
            location_id=_uuid(payload["location_id"])
            def read_journal(c):
                _actor_link(c,location_id,actor_user_id,profile)
                rows=c.execute(
                    "SELECT report_id,source_key,observed_at,received_at,time_quality,"
                    "distance_m,strike_lat,strike_lon,json_extract(provenance_json,'$.repeat_status') "
                    "FROM lightning_reports WHERE location_id=? "
                    "ORDER BY received_at DESC, report_id DESC LIMIT 50",(location_id,)
                ).fetchall()
                return {"entries":[{
                    "report_id":item[0],"source_key":item[1],
                    "observed_at":item[2],"received_at":item[3],
                    "time_quality":item[4],"distance_m":item[5],
                    "strike_lat":item[6],"strike_lon":item[7],"repeat_status":item[8]
                } for item in rows],"limit":50,"read_only":True}
            return await self._repo._db.async_execute(read_journal,kind="read")
        if op=="admin_places_list":
            # Never grant visibility based on a client-supplied "admin" flag.
            # Only authenticated HA administrators may inspect the central
            # store once some source profile completed verified MA-020 cutover.
            if is_admin is not True:
                raise ApiError("forbidden")
            if not set(payload)<={"query","cursor","limit"}:
                raise ApiError("invalid_request")
            query=payload.get("query","")
            cursor=payload.get("cursor")
            limit=payload.get("limit",50)
            if not isinstance(query,str) or len(query)>120 or type(limit) is not int or not 1<=limit<=100:
                raise ApiError("invalid_request")
            if cursor is not None:
                cursor=_uuid(cursor)
            def admin_read(c):
                verified=c.execute(
                    "SELECT 1 FROM migration_finalizations WHERE state='verified' LIMIT 1"
                ).fetchone() is not None
                # SQL inspection is read-only even before cutover. A pending
                # import is NOT authority to grant access or replace To-do.
                escaped=query.replace("!","!!").replace("%","!%").replace("_","!_")
                rows=c.execute(
                    "SELECT l.location_id,l.name,l.lat,l.lon,l.revision,"
                    "(SELECT count(*) FROM profile_links p WHERE p.location_id=l.location_id),"
                    "(SELECT count(*) FROM profile_links own WHERE own.location_id=l.location_id "
                    "AND own.ha_user_id=? AND own.vault_profile_id=?) "
                    "FROM locations l WHERE (?='' OR l.name LIKE ? ESCAPE '!' COLLATE NOCASE) "
                    "AND (? IS NULL OR l.location_id>?) ORDER BY l.location_id LIMIT ?",
                    (actor_user_id,profile,query,"%"+escaped+"%",cursor,cursor,limit+1)
                ).fetchall()
                entries=[{
                    "location_id":row[0],"name":row[1],"lat":row[2],"lon":row[3],
                    "revision":row[4],"link_count":row[5],"linked_to_current":bool(row[6])
                } for row in rows[:limit]]
                return {"places":entries,"has_more":len(rows)>limit,
                        "next_cursor":entries[-1]["location_id"] if len(rows)>limit else None,
                        "read_only":True,"cutover_verified":verified}
            return await self._repo._db.async_execute(admin_read,kind="read")
        if op=="links_list":
            location_id=_uuid(payload.get("location_id"))
            def read(c):
                link_id=_actor_link(c,location_id,actor_user_id,profile)
                count=c.execute("SELECT count(*) FROM profile_links WHERE location_id=?",(location_id,)).fetchone()[0]
                return {"own_link_id":link_id,"shared_link_count":count}
            return await self._repo._db.async_execute(read,kind="read")
        if op=="preferences_get":
            if set(payload)!={"location_id"}:
                raise ApiError("invalid_request")
            location_id=_uuid(payload["location_id"])
            def read_preferences(c):
                # The authenticated actor and verified Vault profile are the
                # only possible sources of link ownership. Never enumerate or
                # return a second user's preferences or linked profile IDs.
                link_id=_actor_link(c,location_id,actor_user_id,profile)
                pref=sql._read(c,"profile_preferences",link_id)
                if pref is None: raise ApiError("not_found")
                return {"preferences":pref}
            return await self._repo._db.async_execute(read_preferences,kind="read")
        if op=="notification_settings_get":
            if set(payload)!={"location_id"}:
                raise ApiError("invalid_request")
            location_id=_uuid(payload["location_id"])
            def read_notifications(c):
                link_id=_actor_link(c,location_id,actor_user_id,profile)
                pref=sql._read(c,"profile_preferences",link_id)
                if pref is None: raise ApiError("not_found")
                keys=[r[0] for r in c.execute(
                    "SELECT target_key FROM notification_targets WHERE link_id=? ORDER BY target_key",(link_id,))]
                return pref,keys,_location(c,location_id)
            pref,keys,location=await self._repo._db.async_execute(read_notifications,kind="read")
            from .notify_targets import describe
            available=self._list_targets(actor_user_id) if self._list_targets else []
            usage=None
            if self.notifier is not None:  # the send log exists only with sending on
                usage=await self.notifier.usage(pref["link_id"],[t["key"] for t in available])
            return {"link_id":pref["link_id"],"preferences":pref,
                    "targets":describe(keys,available,pref),
                    "usage":usage,"push_limit":self.push_limit or 30,
                    "source":self._source_status(location) if self._source_status else None,
                    "sending_enabled":self.notifier is not None}
        if op=="links_remove_preview":
            location_id=_uuid(payload.get("location_id"))
            link_id=_uuid(payload.get("link_id"))
            def verify(c):
                return _actor_link(c,location_id,actor_user_id,profile)==link_id
            if not await self._repo._db.async_execute(verify,kind="read"):
                raise ApiError("not_found")
            if is_admin is not True:
                raise ApiError("forbidden")
            proof=await self._protect.preview_final_delete(actor_user_id=actor_user_id,is_admin=True,
                location_id=location_id,actor_profile_id=profile)
            return {"nonce":proof.nonce,"revision":proof.revision,"links":proof.links,
                    "reports":proof.reports,"expires_at_monotonic":proof.expires_at}

        if op=="history_reset_preview":
            if set(payload)!={"location_id"} or is_admin is not True:
                raise ApiError("forbidden")
            location_id=_uuid(payload["location_id"])
            await self._repo._db.async_execute(
                lambda c:_actor_link(c,location_id,actor_user_id,profile),kind="read")
            return await self._protect.preview_history_reset(
                actor_user_id=actor_user_id,is_admin=True,location_id=location_id,
                actor_profile_id=profile)

        if op=="history_reset_commit":
            if set(payload)!={"location_id","confirmation_nonce","explicit_final"}:
                raise ApiError("invalid_request")
            if is_admin is not True or payload["explicit_final"] is not True:
                raise ApiError("forbidden")
            location_id=_uuid(payload["location_id"])
            expected=_revision(request)
            nonce=payload["confirmation_nonce"]
            if not isinstance(nonce,str):
                raise ApiError("confirmation_expired")
            async with self._protect._lock:
                proof=self._protect._pending_resets.get(nonce)
            def mutate(c):
                _actor_link(c,location_id,actor_user_id,profile)
                current=_location(c,location_id)
                counts=(
                    c.execute("SELECT count(*) FROM lightning_reports WHERE location_id=?",(location_id,)).fetchone()[0],
                    c.execute("SELECT count(*) FROM sessions WHERE location_id=?",(location_id,)).fetchone()[0],
                    c.execute("SELECT count(*) FROM source_gaps WHERE location_id=?",(location_id,)).fetchone()[0],
                )
                if current["revision"]!=expected:
                    raise sql.RevisionConflict("revision_conflict")
                if (proof is None or proof[0]!=actor_user_id or proof[1]!=location_id or
                    proof[2]!=expected or proof[3:6]!=counts or proof[6]<=time.monotonic() or
                    proof[7]!=_snapshot_digest(c,location_id) or proof[8]!=profile):
                    raise ApiError("confirmation_stale")
                # A destructive action is all-or-nothing. Leave locations, links,
                # tracker refs and personal preferences intact.
                c.execute("DELETE FROM possible_duplicates WHERE location_id=?",(location_id,))
                c.execute("DELETE FROM session_reports WHERE location_id=?",(location_id,))
                c.execute("DELETE FROM lightning_reports WHERE location_id=?",(location_id,))
                c.execute("DELETE FROM sessions WHERE location_id=?",(location_id,))
                c.execute("DELETE FROM source_gaps WHERE location_id=?",(location_id,))
                c.execute("UPDATE locations SET revision=revision+1,updated_at=? WHERE location_id=?",
                          (max(time.time_ns()//1000,current["updated_at"]),location_id))
                return {"reset":True,"deleted_reports":counts[0],
                        "deleted_sessions":counts[1],"deleted_gaps":counts[2],
                        "location_revision":expected+1}
            result=await self._write(actor_user_id,op,request,mutate,is_admin=is_admin)
            async with self._protect._lock:
                self._protect._pending_resets.pop(nonce,None)
            return result

        if op in {"location_archive","location_restore"}:
            if set(payload)!={"location_id"}:
                raise ApiError("invalid_request")
            location_id=_uuid(payload["location_id"])
            expected=_revision(request)
            # Profile-only, reversible soft deletion; leave shared location,
            # sensor state and immutable observation history untouched.
            def mutate_archive(c):
                link_id=_actor_link(c,location_id,actor_user_id,profile)
                current=c.execute("SELECT revision FROM locations WHERE location_id=?",
                                  (location_id,)).fetchone()
                if current is None or current[0]!=expected:
                    raise ApiError("revision_conflict")
                if op=="location_archive":
                    c.execute("INSERT OR IGNORE INTO archived_profile_links(link_id,archived_at) VALUES(?,?)",
                              (link_id,time.time_ns()//1000))
                else:
                    c.execute("DELETE FROM archived_profile_links WHERE link_id=?",(link_id,))
                return {"location_id":location_id,"archived":op=="location_archive",
                        "revision":current[0]}
            if (await self._finalizer.mode(actor_user_id,profile)
                    if self._finalizer is not None else "migration_pending")!="db_active":
                raise ApiError("migration_pending")
            return await self._write(actor_user_id,op,request,mutate_archive,is_admin=is_admin)

        if op=="location_create":
            if set(payload) != {"name","lat","lon"}:
                raise ApiError("invalid_request")
            name=_name(payload["name"]);lat=_coord(payload["lat"],-90,90);lon=_coord(payload["lon"],-180,180)
            def mutate(c):
                now=time.time_ns()//1000
                location_id=str(uuid4());link_id=str(uuid4())
                sql._insert(c,"locations",dict(location_id=location_id,name=name,location_origin="gr_manual",lat=lat,lon=lon,created_at=now,updated_at=now))
                sql._insert(c,"profile_links",dict(link_id=link_id,location_id=location_id,ha_user_id=actor_user_id,vault_profile_id=profile))
                sql._insert(c,"profile_preferences",dict(link_id=link_id))
                return {"location":sql._read(c,"locations",location_id),"link_id":link_id}
            return await self._write(actor_user_id,op,request,mutate,is_admin=is_admin)

        location_id=(_uuid(payload.get("location_id"))
                     if op not in ("preferences_update","notification_settings_set","notification_test") else None)
        # Always scope access to the real user + independently verified profile.
        if op in {"location_update","monitoring_update","links_share","links_transfer","links_remove"}:
            await self._repo._db.async_execute(
                lambda c:_actor_link(c,location_id,actor_user_id,profile),kind="read")

        if op in {"location_update","monitoring_update"}:
            expected=_revision(request)
            allowed=({"name","lat","lon"} if op=="location_update" else
                {"monitor_enabled","paused","record_enabled","mode","record_radius_m",
                 "alarm_radius_linked","alarm_radius_m"})
            if not payload.keys()-{"location_id"} or not set(payload)-{"location_id"}<=allowed:
                raise ApiError("invalid_request")
            patch={k:v for k,v in payload.items() if k!="location_id"}
            if "name" in patch: patch["name"]=_name(patch["name"])
            for key,lo,hi in (("lat",-90,90),("lon",-180,180)):
                if key in patch: patch[key]=_coord(patch[key],lo,hi)
            if op in {"location_update","monitoring_update"}:
                patch["updated_at"]=time.time_ns()//1000
            def mutate(c):
                _actor_link(c,location_id,actor_user_id,profile)
                return {"location":sql._update(c,"locations",location_id,expected,patch)}
            return await self._write(actor_user_id,op,request,mutate,is_admin=is_admin)

        # MA-022: profile-link writes must not race the MA-020 cutover.
        # The public UI also gates on db_active, but backend authority is final.
        if op=="admin_grant":
            if is_admin is not True or set(payload)!={
                "location_id","target_user_id","target_profile_id","explicit_final"
            } or payload.get("explicit_final") is not True:
                raise ApiError("forbidden")
            target_user=payload["target_user_id"]
            target_profile=payload["target_profile_id"]
            if not isinstance(target_user,str) or not target_user or len(target_user)>128:
                raise ApiError("invalid_request")
            if self._target_active is None or await self._target_active(target_user) is not True:
                raise ApiError("profile_not_found")
            await self._links.require_profile(target_user,target_profile)
            expected=_revision(request)
            def grant(c):
                if c.execute(
                    "SELECT 1 FROM migration_finalizations WHERE state='verified' LIMIT 1"
                ).fetchone() is None:
                    raise ApiError("migration_pending")
                current=_location(c,location_id)
                if current["revision"]!=expected:
                    raise sql.RevisionConflict("revision_conflict")
                exists=c.execute(
                    "SELECT 1 FROM profile_links WHERE location_id=? AND ha_user_id=? "
                    "AND vault_profile_id=?",(location_id,target_user,target_profile)
                ).fetchone()
                if exists:
                    raise ApiError("already_linked")
                link_id=str(uuid4())
                sql._insert(c,"profile_links",dict(
                    link_id=link_id,location_id=location_id,
                    ha_user_id=target_user,vault_profile_id=target_profile
                ))
                sql._insert(c,"profile_preferences",dict(link_id=link_id))
                c.execute(
                    "UPDATE locations SET revision=revision+1,updated_at=? WHERE location_id=?",
                    (max(time.time_ns()//1000,current["updated_at"]),location_id)
                )
                return {"location_id":location_id,"link_id":link_id,
                        "location_revision":expected+1}
            return await self._write(actor_user_id,op,request,grant,is_admin=True)

        if op in {"links_share","links_transfer","preferences_update",
                  "notification_settings_set","notification_test"} and self._finalizer is not None:
            if await self._finalizer.mode(actor_user_id,profile)!="db_active":
                raise ApiError("migration_pending")

        if op=="preferences_update":
            link_id=_uuid(payload.get("link_id"))
            expected=_revision(request)
            allowed={"push_enabled","critical_enabled","notification_mode",
                     "closure_enabled","quiet_minutes","status_push","display_settings_json"}
            patch={k:v for k,v in payload.items() if k!="link_id"}
            if not patch or not set(patch)<=allowed: raise ApiError("invalid_request")
            def mutate(c):
                row=sql._read(c,"profile_links",link_id)
                if row is None or row["ha_user_id"]!=actor_user_id or row["vault_profile_id"]!=profile:
                    raise ApiError("not_found")
                return {"preferences":sql._update(c,"profile_preferences",link_id,expected,patch)}
            return await self._write(actor_user_id,op,request,mutate,is_admin=is_admin)

        if op=="notification_test":
            link_id=_uuid(payload.get("link_id"))
            if set(payload)!={"link_id"}:
                raise ApiError("invalid_request")
            if self.notifier is None:
                raise ApiError("sending_disabled")
            from . import notifications
            from .capture import _now_us
            def mutate(c):
                row=sql._read(c,"profile_links",link_id)
                if row is None or row["ha_user_id"]!=actor_user_id or row["vault_profile_id"]!=profile:
                    raise ApiError("not_found")
                created=notifications.add_test(c,link_id,request["request_id"],_now_us())
                if created is None:
                    raise ApiError("too_soon")
                return {"delivery_ids":created}
            stored=await self._write(actor_user_id,op,request,mutate,is_admin=is_admin)
            await self.notifier.async_process()
            return await self.notifier.result(stored["delivery_ids"])

        if op=="notification_settings_set":
            # Devices and settings are one change: validate everything, then one transaction.
            from .notify_targets import MAX_TARGETS
            link_id=_uuid(payload.get("link_id"))
            expected=_revision(request)
            targets=payload.get("targets")
            settings=payload.get("settings")
            if (set(payload)!={"link_id","targets","settings"} or not isinstance(targets,list)
                    or len(targets)>MAX_TARGETS
                    or not all(isinstance(t,str) and 0<len(t)<=80 for t in targets)
                    or len(set(targets))!=len(targets)):
                raise ApiError("invalid_request")
            _validate_notification_settings(settings)
            usable={t["key"] for t in (self._list_targets(actor_user_id) if self._list_targets else [])}
            def mutate(c):
                row=sql._read(c,"profile_links",link_id)
                if row is None or row["ha_user_id"]!=actor_user_id or row["vault_profile_id"]!=profile:
                    raise ApiError("not_found")
                stored={r[0] for r in c.execute(
                    "SELECT target_key FROM notification_targets WHERE link_id=?",(link_id,))}
                # A new target must be usable by this user now; an earlier one may stay.
                if not set(targets)<=usable|stored:
                    raise ApiError("target_not_allowed")
                if settings["push_enabled"] and not set(targets)&usable:
                    raise ApiError("target_required")
                pref=sql._update(c,"profile_preferences",link_id,expected,dict(settings))
                c.execute("DELETE FROM notification_targets WHERE link_id=?",(link_id,))
                for key in targets:
                    sql._insert(c,"notification_targets",dict(link_id=link_id,target_key=key,
                        verified_state="verified" if key in usable else "unavailable"))
                return {"preferences":pref,"targets":sorted(targets)}
            return await self._write(actor_user_id,op,request,mutate,is_admin=is_admin)

        if op in {"links_share","links_transfer"}:
            target_user=payload.get("target_user_id")
            target_profile=payload.get("target_profile_id")
            if not isinstance(target_user,str) or not target_user:
                raise ApiError("invalid_request")
            if target_user==actor_user_id and target_profile==profile:
                raise ApiError("target_is_source")
            # The client supplies an ID to look up, not an authorization claim.
            if self._target_active is None or await self._target_active(target_user) is not True:
                raise ApiError("profile_not_found")
            await self._links.require_profile(target_user,target_profile)
            expected=_revision(request)
            if set(payload)!={"location_id","target_user_id","target_profile_id"}:
                raise ApiError("invalid_request")
            def mutate(c):
                old=_location(c,location_id)
                if old["revision"]!=expected: raise sql.RevisionConflict("revision_conflict")
                old_link=_actor_link(c,location_id,actor_user_id,profile)
                new_link=str(uuid4())
                sql._insert(c,"profile_links",dict(link_id=new_link,location_id=location_id,ha_user_id=target_user,vault_profile_id=target_profile))
                sql._insert(c,"profile_preferences",dict(link_id=new_link))
                if op=="links_transfer":
                    c.execute("DELETE FROM archived_profile_links WHERE link_id=?",(old_link,))
                    c.execute("DELETE FROM notification_targets WHERE link_id=?",(old_link,))
                    c.execute("DELETE FROM profile_preferences WHERE link_id=?",(old_link,))
                    c.execute("DELETE FROM profile_links WHERE link_id=?",(old_link,))
                c.execute("UPDATE locations SET revision=revision+1 WHERE location_id=?",(location_id,))
                return {"link_id":new_link,"location_revision":expected+1}
            return await self._write(actor_user_id,op,request,mutate,is_admin=is_admin)

        if op=="links_remove":
            expected=_revision(request)
            if not set(payload)<= {"location_id","link_id","explicit_final","confirmation_nonce"}:
                raise ApiError("invalid_request")
            link_id=_uuid(payload.get("link_id"))
            explicit=payload.get("explicit_final") is True
            nonce=payload.get("confirmation_nonce")
            proof=None
            if explicit:
                if is_admin is not True or not isinstance(nonce,str):
                    raise ApiError("last_link_confirmation_required")
                async with self._protect._lock:
                    proof=self._protect._pending.get(nonce)
            def mutate(c):
                link=_actor_link(c,location_id,actor_user_id,profile)
                if link != link_id: raise ApiError("not_found")
                old=_location(c,location_id)
                if old["revision"]!=expected: raise sql.RevisionConflict("revision_conflict")
                total=c.execute("SELECT count(*) FROM profile_links WHERE location_id=?",(location_id,)).fetchone()[0]
                reports=c.execute("SELECT count(*) FROM lightning_reports WHERE location_id=?",(location_id,)).fetchone()[0]
                if total==1:
                    if (is_admin is not True or not explicit or proof is None or
                        proof[0]!=actor_user_id or proof[1]!=location_id or
                        proof[2:5]!=(expected,total,reports) or proof[5]<=time.monotonic() or
                        proof[6]!=_snapshot_digest(c,location_id,include_links=True) or proof[7]!=profile):
                        raise ApiError("last_link_confirmation_required")
                    if reports or c.execute("SELECT 1 FROM tracker_refs WHERE location_id=?",(location_id,)).fetchone():
                        raise ApiError("history_exists")
                    # Imported from the Local To-do list: its origin record is kept; archive instead.
                    if c.execute("SELECT 1 FROM migration_finalization_items WHERE location_id=? LIMIT 1",
                                 (location_id,)).fetchone():
                        raise ApiError("migrated_location_keep")
                c.execute("DELETE FROM archived_profile_links WHERE link_id=?",(link_id,))
                c.execute("DELETE FROM notification_targets WHERE link_id=?",(link_id,))
                c.execute("DELETE FROM profile_preferences WHERE link_id=?",(link_id,))
                c.execute("DELETE FROM profile_links WHERE link_id=?",(link_id,))
                if total==1:
                    # Gap records alone are no lightning history.
                    c.execute("DELETE FROM source_gaps WHERE location_id=?",(location_id,))
                    c.execute("DELETE FROM locations WHERE location_id=?",(location_id,))
                else:
                    c.execute("UPDATE locations SET revision=revision+1 WHERE location_id=?",(location_id,))
                return {"removed":True,"location_deleted":total==1}
            result=await self._write(actor_user_id,op,request,mutate,is_admin=is_admin)
            if explicit and nonce:
                async with self._protect._lock:
                    self._protect._pending.pop(nonce,None)
            return result
        raise ApiError("invalid_request")


def _stable_code(exc):
    if isinstance(exc,ApiError): return exc.code
    if isinstance(exc,FinalizationError): return exc.code
    if isinstance(exc,ProfileNotVerified): return "profile_not_found"
    if isinstance(exc,MigrationSourceError): return "migration_source_unavailable"
    if isinstance(exc,sql.RevisionConflict): return "revision_conflict"
    if isinstance(exc,sql.MissingRecord): return "not_found"
    if isinstance(exc,sql.ConstraintViolation): return "invalid_request"
    if isinstance(exc,sql.ReplayConflict): return "request_conflict"
    if isinstance(exc,StorageError): return exc.code
    if isinstance(exc,DatabaseUnavailable): return "storage_unavailable"
    if isinstance(exc,ValueError): return "invalid_request"
    return "internal_error"


def register_websocket_api(hass):
    """Register once, only after opted-in MA runtime has successfully started.

    HA's WS command registry is process-scoped. On OFF/unload, commands remain
    registered but strictly return feature_disabled with no DB interaction.
    """
    if hass.data.get(MA_API_REGISTERED):
        return
    import voluptuous as vol
    from homeassistant.components import websocket_api

    async def active_user(user_id):
        user=await hass.auth.async_get_user(user_id)
        return bool(user is not None and user.is_active)

    def runtime():
        for entry in hass.config_entries.async_entries("gewitterradar"):
            data=getattr(entry,"runtime_data",None)
            ma=getattr(data,"monitored_areas",None)
            if ma is not None and ma.database is not None and ma.database.running:
                return ma
        return None

    def register(op):
        @websocket_api.websocket_command({
            "type": PREFIX+op,
            vol.Required("schema"): int,
            vol.Optional("request",default=dict): dict,
        })
        @websocket_api.async_response
        async def command(_hass,connection,msg):
            user=connection.user
            if user is None or not user.is_active:
                connection.send_error(msg["id"],"unauthorized","Home Assistant sign-in required")
                return
            if msg["schema"]!=1:
                connection.send_error(msg["id"],"invalid_request","Unsupported API schema")
                return
            ma=runtime()
            if ma is None:
                connection.send_error(msg["id"],"feature_disabled","Monitored Areas disabled")
                return
            vault=hass.data.get("gewitterradar_settings_vault")
            if vault is None:
                connection.send_error(msg["id"],"not_ready","Verified Settings Vault unavailable")
                return
            try:
                # Avoid persistence/service-side errors being mistaken for user claims.
                api=ma.api if getattr(ma,"api",None) is not None else None
                if api is None:
                    raise ApiError("not_ready")
                if op=="share_targets":
                    # MA-022: explicit read-only administrator directory.
                    # Target profiles remain individually validated on share.
                    if not user.is_admin:
                        raise ApiError("forbidden")
                    req=msg["request"]
                    if set(req)!={"profile_id","payload"} or not isinstance(req["payload"],dict):
                        raise ApiError("invalid_request")
                    if set(req["payload"]) not in (set(), {"target_user_id"}):
                        raise ApiError("invalid_request")
                    profile=req["profile_id"]
                    await api._links.require_profile(user.id,profile)
                    # Directory is read-only and must work before the new profile
                    # gains its first link or finalizes its own migration.
                    target=req["payload"].get("target_user_id")
                    if target is None:
                        users=await hass.auth.async_get_users()
                        result={"users":[{"id":entry.id,"name":str(entry.name or "HA-Benutzer")[:120]}
                            for entry in users if entry.is_active and not entry.system_generated][:100]}
                    elif isinstance(target,str) and 0<len(target)<=128:
                        target_user=await hass.auth.async_get_user(target)
                        if target_user is None or not target_user.is_active or target_user.system_generated:
                            raise ApiError("not_found")
                        result={"profiles":await vault.async_shareable_profiles(target)}
                    else:
                        raise ApiError("invalid_request")
                elif op=="tracker_name_check":
                    # MA-023: read-only, scoped tracker name availability check.
                    # Never create entities or mutate someone else's HA registry.
                    from homeassistant.helpers import entity_registry as er
                    from homeassistant.util import slugify
                    from .tracker_names import tracker_candidate, name_availability
                    req=msg["request"]
                    if set(req)!={"profile_id","payload"} or not isinstance(req["payload"],dict):
                        raise ApiError("invalid_request")
                    profile=req["profile_id"]
                    await api._links.require_profile(user.id,profile)
                    if api._finalizer is None or await api._finalizer.mode(user.id,profile)!="db_active":
                        raise ApiError("migration_pending")
                    data=req["payload"]
                    if set(data)!={"location_id","name"}:
                        raise ApiError("invalid_request")
                    location_id=_uuid(data["location_id"])
                    entity_id,slug=tracker_candidate(data["name"],slugify)
                    def check(c):
                        _actor_link(c,location_id,user.id,profile)
                        return c.execute("SELECT 1 FROM tracker_refs WHERE stable_slug=? OR actual_entity_id=? LIMIT 1",
                                         (slug,entity_id)).fetchone() is not None
                    reserved=await api._repo._db.async_execute(check,kind="read")
                    registry=er.async_get(hass)
                    taken=reserved or registry.async_get(entity_id) is not None or hass.states.get(entity_id) is not None
                    result=name_availability(entity_id,taken)
                elif op=="blitzortung_inventory":
                    # MA-025: observational inventory only. No ConfigEntry edits,
                    # tracker creation, source subscription, or DB write.
                    if not user.is_admin:
                        raise ApiError("forbidden")
                    req=msg["request"]
                    if set(req)!={"profile_id","payload"} or not isinstance(req["payload"],dict):
                        raise ApiError("invalid_request")
                    if set(req["payload"])!={"location_id"}:
                        raise ApiError("invalid_request")
                    profile=req["profile_id"]
                    await api._links.require_profile(user.id,profile)
                    if api._finalizer is None or await api._finalizer.mode(user.id,profile)!="db_active":
                        raise ApiError("migration_pending")
                    location_id=_uuid(req["payload"]["location_id"])
                    await api._repo._db.async_execute(
                        lambda c:_actor_link(c,location_id,user.id,profile),kind="read")
                    from homeassistant.helpers import entity_registry as er
                    from .blitzortung_inventory import collect_inventory
                    registry=er.async_get(hass)
                    result=collect_inventory(
                        hass.config_entries.async_entries(),
                        lambda eid:er.async_entries_for_config_entry(registry,eid),
                        hass.states.get)
                else:
                    result=await api.dispatch(actor_user_id=user.id,is_admin=user.is_admin,
                                              op=op,request=msg["request"])
            except Exception as exc:
                code=_stable_code(exc)
                connection.send_error(msg["id"],code,code)
                return
            connection.send_result(msg["id"],result)
        websocket_api.async_register_command(hass,command)
    for op in OPS:
        register(op)
    hass.data[MA_API_REGISTERED]=True
