"""MA-006 entry-owned optional database lifecycle."""
import asyncio
import logging

from .contracts import LifecycleStatus
from .storage.database import Database

_LOGGER = logging.getLogger(__name__)


class MonitoredAreasRuntime:
    def __init__(self, hass) -> None:
        self._hass = hass
        self._status = LifecycleStatus.STOPPED
        self._lock = asyncio.Lock()
        self.database = None
        self.api = None
        self.capture = None
        self.entities = None
        self.maintenance = None
        self._capture_args = None
        self._stop_backups = None
        self.capture_error = None
        # Why push could not start although it is switched on; capture keeps running.
        self.push_error = None
        self._unsubscribe = None

    @property
    def status(self) -> LifecycleStatus:
        return self._status

    async def async_start(self) -> None:
        async with self._lock:
            if self._status is LifecycleStatus.READY:
                return
            self._status = LifecycleStatus.STARTING
            try:
                self.database = Database(
                    self._hass.config.path("gewitterradar", "monitored_areas", "monitored_areas.sqlite3"),
                    config_root=self._hass.config.config_dir,
                )
                try:
                    await self.database.async_start()
                except Exception:
                    _LOGGER.error("Monitored Areas database could not be opened. Nothing was changed. "
                                  "With Home Assistant stopped, list and restore backups with "
                                  "monitored_areas/storage/recovery_tool.py")
                    raise
                # API remains unavailable unless the private Vault ownership port
                # is registered. No fallback to browser-supplied profile IDs.
                vault = getattr(self._hass, "data", {}).get("gewitterradar_settings_vault")
                checker = getattr(vault, "async_profile_belongs_to", None)
                if callable(checker):
                    from .api import Api

                    from .migration import MigrationSourceError
                    from .finalization import SOURCE_ENTITY

                    def source_exists():
                        # Never choose the first of several similarly named lists.
                        # Only the exact Local To-do list may be touched.
                        state = self._hass.states.get(SOURCE_ENTITY)
                        if state is None:
                            return False
                        if state.state in ("unknown", "unavailable"):
                            raise MigrationSourceError("migration_source_unavailable")
                        from homeassistant.helpers import entity_registry as er
                        record = er.async_get(self._hass).async_get(SOURCE_ENTITY)
                        if record is None or record.platform != "local_todo":
                            raise MigrationSourceError("migration_source_unverified")
                        return True

                    async def fetch_legacy_items():
                        if not source_exists():
                            raise MigrationSourceError("migration_source_missing")
                        result = await self._hass.services.async_call(
                            "todo", "get_items", {"status": ["needs_action", "completed"]},
                            target={"entity_id": SOURCE_ENTITY}, blocking=True,
                            return_response=True)
                        if not isinstance(result, dict) or set(result) != {SOURCE_ENTITY}:
                            raise MigrationSourceError("migration_source_invalid")
                        entry = result[SOURCE_ENTITY]
                        if not isinstance(entry, dict) or not isinstance(entry.get("items"), list):
                            raise MigrationSourceError("migration_source_invalid")
                        return entry["items"]

                    async def remove_legacy_item(uid):
                        # Delete one verified UID at a time; never delete the list
                        # entity or modify Home Assistant's private storage.
                        if not source_exists():
                            raise MigrationSourceError("migration_source_missing")
                        await self._hass.services.async_call(
                            "todo", "remove_item", {"item": uid},
                            target={"entity_id": SOURCE_ENTITY}, blocking=True)

                    from .notify_targets import list_targets
                    from .source_status import source_status
                    from .sources import read_sources

                    def list_notify_targets(user_id):
                        return list_targets(self._hass, user_id)

                    def read_source_status(location):
                        # Without active capture there is no evidence of reception.
                        capture = self.capture
                        return source_status(
                            read_sources(self._hass), location["lat"], location["lon"],
                            max(location["record_radius_m"], location["alarm_radius_m"]),
                            None if capture is None else capture.last_reception_at)

                    self.api = Api(self.database, vault, target_user_active=self._user_active,
                                   list_notify_targets=list_notify_targets,
                                   read_source_status=read_source_status,
                                   fetch_legacy_items=fetch_legacy_items,
                                   remove_legacy_item=remove_legacy_item)
                    self._start_maintenance()
                self._unsubscribe = self._hass.bus.async_listen_once(
                    "homeassistant_stop", self._async_shutdown)
                self._status = LifecycleStatus.READY
            except BaseException:
                try:
                    if self.database is not None:
                        await self.database.async_stop()
                finally:
                    self.database = None
                    self.api = None
                    self._status = LifecycleStatus.ERROR
                raise

    def _start_maintenance(self) -> None:
        from datetime import timedelta

        from homeassistant.helpers.event import async_call_later, async_track_time_interval

        from .maintenance import Maintenance

        self.maintenance = self.api.maintenance = Maintenance(
            self.database, self._hass.config.config_dir,
            stop_writers=self._async_stop_capture, start_writers=self._async_resume_capture,
            diagnostics=self._diagnostics)
        maintenance = self.maintenance

        async def due(_now=None):
            await maintenance.async_auto_backup()

        cancel = [async_call_later(self._hass, 600, due),
                  async_track_time_interval(self._hass, due, timedelta(hours=1))]
        self._stop_backups = lambda: [stop() for stop in cancel]

    def _diagnostics(self) -> dict:
        """State of capture for the maintenance dialog: flags and counters only."""
        capture = self.capture
        state = {"running": capture is not None, "capture_error": self.capture_error, "push_error": self.push_error}
        if capture is not None:
            state.update(listening=capture.listening, storage_failing=capture.storage_failing,
                         pending=capture.pending, last_reception_at=capture.last_reception_at,
                         counters=dict(capture.counters))
        return state

    async def _async_stop_capture(self) -> None:
        async with self._lock:
            if self.capture is not None:
                await self.capture.async_stop()
                self.capture = None
                if self.api is not None:
                    self.api.capture = None

    async def _async_resume_capture(self) -> None:
        if self._capture_args is not None:
            await self.async_start_capture(**self._capture_args)

    async def async_start_entities(self, manager) -> None:
        """Optional entities; a failure here never stops capture or the API."""
        if self.api is None:
            return
        try:
            await manager.async_start()
        except Exception:
            manager.async_stop()
            _LOGGER.exception("Monitored Areas entities could not start")
            return
        self.entities = manager
        self.api.entities_changed = manager.async_refresh

    async def _user_active(self, user_id) -> bool:
        user = await self._hass.auth.async_get_user(user_id)
        return bool(user is not None and user.is_active)

    async def async_start_capture(self, *, push: bool = False, limit: int | None = None) -> None:
        """Start capture only on a ready database; failure leaves the module usable."""
        async with self._lock:
            if self._status is not LifecycleStatus.READY or self.capture is not None:
                return
            if self.maintenance is not None and self.maintenance.restoring:
                return
            self._capture_args = {"push": push, "limit": limit}
            from .capture import Capture
            from .storage.backup import MigrationBlocked
            from .storage.repositories import Repositories

            self.capture_error = self.push_error = None
            notifier = None
            if push:
                notifier = self._notifier(limit)
                if notifier is None:
                    self.push_error = "vault_unavailable"
            capture = Capture(self._hass, Repositories(self.database), notifier=notifier)
            try:
                try:
                    await capture.async_start()
                except MigrationBlocked as err:
                    if notifier is None:
                        raise
                    # The push log could not be added: keep capturing without push.
                    self.push_error = err.code
                    _LOGGER.error("Monitored Areas push unavailable: schema change blocked (%s)", err.code)
                    await capture.async_stop()
                    capture = Capture(self._hass, Repositories(self.database))
                    await capture.async_start()
            except MigrationBlocked as err:
                # Data stays as it was; the whole optional module becomes unavailable.
                self.capture_error = err.code
                _LOGGER.error("Monitored Areas unavailable: schema change blocked (%s)", err.code)
                try:
                    await capture.async_stop()
                    await self.database.async_stop()
                finally:
                    self.database = None
                    self.api = None
                    self._status = LifecycleStatus.ERROR
                return
            except Exception:
                await capture.async_stop()
                self._status = LifecycleStatus.DEGRADED
                self.capture_error = "start_failed"
                _LOGGER.exception("Monitored Areas capture could not start")
                return
            self.capture = capture
            if self.api is not None:
                self.api.notifier = capture.notifier
                self.api.push_limit = limit
                self.api.capture = capture

    def _notifier(self, limit=None):
        vault = self._hass.data.get("gewitterradar_settings_vault")
        if not callable(getattr(vault, "async_profile_belongs_to", None)):
            return None
        from .capture import _now_us
        from .notifications import Notifier
        from .notify_targets import resolve_target
        from .storage.repositories import Repositories

        return Notifier(
            self._hass, Repositories(self.database), vault=vault, user_active=self._user_active,
            resolve_target=lambda user, key: resolve_target(self._hass, user, key), clock=_now_us, limit=limit)

    async def _async_shutdown(self, event) -> None:
        self._unsubscribe = None
        await self.async_stop()

    async def async_stop(self) -> None:
        # Before taking the lock: a running restore needs it to stop and resume capture.
        if self.maintenance is not None:
            await self.maintenance.async_close()
        async with self._lock:
            if self._status is LifecycleStatus.STOPPED:
                return
            self._status = LifecycleStatus.STOPPING
            try:
                if self._unsubscribe is not None:
                    self._unsubscribe()
                    self._unsubscribe = None
                if self._stop_backups is not None:
                    self._stop_backups()
                    self._stop_backups = None
                self.maintenance = None
                if self.entities is not None:
                    self.entities.async_stop()
                    self.entities = None
                if self.capture is not None:
                    await self.capture.async_stop()
                    self.capture = None
                    if self.api is not None:
                        self.api.capture = None
                if self.database is not None:
                    await self.database.async_stop()
            finally:
                self.database = None
                self.api = None
                self._status = LifecycleStatus.STOPPED
