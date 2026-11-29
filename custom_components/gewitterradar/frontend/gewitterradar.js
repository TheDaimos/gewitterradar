import { APPLICATION_RELEASE } from "./version.js?v=41439r1";
/* GewitterRadar Card V4.11 FINAL – V4.09 FINAL als regressionsgeschützte Basis.
   Der sichtbare Projektname ist Gewitterradar; die stabile Home-Assistant-Helper-Schnittstelle bleibt lightning_detection_*.
   ZULETZT/Recent, Kompass, Cluster sowie die iPad/WebKit-Schutzpfade bleiben regressionsgeschützt.
   V4.09.10 verwendet die freigegebene freigestellte Messing-Kompassgrafik als verbindliche Mini-Darstellung für den Vollbild-Kompassschalter und zentriert beide Instrument-Schalter geometrisch. */
let CARD_VERSION, CARD_DISPLAY_VERSION, GEWITTERRADAR_BUILD;
const GEWITTERRADAR_MODULE_CACHE = APPLICATION_RELEASE.runtimeRevision;
const gewitterradarImport = async (path, revision = GEWITTERRADAR_MODULE_CACHE) => {
  try {
    return await import(`${path}?v=${revision}`);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    const stack = error instanceof Error && error.stack ? `\n${error.stack}` : '';
    throw new Error(`Modul ${path}: ${detail}${stack}`, { cause:error });
  }
};

let APPLICATION_META, EXPECTED_MODULES, moduleDiagnostics, moduleRegistrySnapshot, createBaseContext;
let installCardLifecycle, installMapDisplay, installScrollGuard, installSkeleton;
let installMedallionDesigns;
let installCompassScale, installControls, installI18nSettings, installSourceStatus, installProjectHub;
let installCompassSelector, installDiagnostics, installModuleView, installMapDiagnostics, installRasterLab, installCompassDesign, installDataSourceDiagnostics, installBlitzortungSource;
let installLocationRadiiMap, installStrikesWarnings, installClustersRecent, installRender;
let installCompass, installHistoryChart, installWeatherRouter, installWeatherRadar, installWeatherLayerMenu, installWeatherDisplayMenu, installWeatherLegendOverlay, installWeatherWind, installWeatherTemperature, installUpdateWatch;
let installWeatherSynoptic;
let installVault;
let initializeMonitoredAreas;
let GEWITTERRADAR_MODULE_LOAD_ERROR = null;

try {
  const manifest = await gewitterradarImport('./module-manifest.js','41439r1');
  const registry = await gewitterradarImport('./modules/core/registry.js','41435r1');
  const baseContext = await gewitterradarImport('./modules/core/base-context.js','41437r1');
  const cardLifecycle = await gewitterradarImport('./modules/core/card-lifecycle.js','41439r1');
  const mapDisplay = await gewitterradarImport('./modules/fullscreen/map-display.js','41439r1');
  const scrollGuard = await gewitterradarImport('./modules/ui/scroll-guard.js','411211r1');
  const skeleton = await gewitterradarImport('./modules/ui/skeleton.js','41439r1');
  const projectHub = await gewitterradarImport('./modules/ui/project-hub.js','411226r1');
  const compassScale = await gewitterradarImport('./modules/instruments/compass-scale.js');
  const controls = await gewitterradarImport('./modules/ui/controls.js','41439r1');
  const i18nSettings = await gewitterradarImport('./modules/ui/i18n-settings.js','41439r1');
  const sourceStatus = await gewitterradarImport('./modules/core/source-status.js','411168r1');
  const blitzortungSource = await gewitterradarImport('./modules/sources/blitzortung.js','41439r1');
  const updateWatch = await gewitterradarImport('./modules/core/update-watch.js','411108r1');
  const compassSelector = await gewitterradarImport('./modules/instruments/compass-selector.js','41439r1');
  const medallionDesigns = await gewitterradarImport('./modules/instruments/medallion-designs.js');
  const diagnostics = await gewitterradarImport('./modules/diagnostics/cockpit.js','41439r1');
  const moduleView = await gewitterradarImport('./modules/diagnostics/module-view.js','411168r1');
  const dataSourceDiagnostics = await gewitterradarImport('./modules/diagnostics/data-sources.js','411226r1');
  const mapDiagnostics = await gewitterradarImport('./modules/diagnostics/map-diagnostics.js','411226r1');
  const rasterLab = await gewitterradarImport('./modules/diagnostics/raster-lab.js','41439r1');
  const compassDesign = await gewitterradarImport('./modules/instruments/compass-design.js');
  const locationRadiiMap = await gewitterradarImport('./modules/location/radii-map.js','411230r1');
  const strikesWarnings = await gewitterradarImport('./modules/map/strikes-warnings.js','411230r1');
  const clustersRecent = await gewitterradarImport('./modules/map/clusters-recent.js','41439r1');
  const render = await gewitterradarImport('./modules/ui/render.js','4132r1');
  const compass = await gewitterradarImport('./modules/instruments/compass.js');
  const historyChart = await gewitterradarImport('./modules/history/chart.js');
  const weatherRouter = await gewitterradarImport('./modules/weather/consumer-client.js','41439r1');
  const weatherRadar = await gewitterradarImport('./modules/weather/precipitation-layer.js','41439r1');
  const weatherLayerMenu = await gewitterradarImport('./modules/weather/layer-menu.js','41439r1');
  const weatherDisplayMenu = await gewitterradarImport('./modules/weather/display-menu.js','41439r1');
  const weatherLegendOverlay = await gewitterradarImport('./modules/weather/legend-overlay.js','41439r1');
  const weatherWind = await gewitterradarImport('./modules/weather/wind-display.js','41439r1');
  const weatherTemperature = await gewitterradarImport('./modules/weather/temperature-display.js','41439r1');
  const weatherSynoptic = await gewitterradarImport('./modules/weather/synoptic-display.js','41439r1');
  // Register the optional MA module for diagnostics, without enabling its runtime.
  let monitoredAreas = null;
  try { monitoredAreas = await gewitterradarImport('./modules/monitored-areas/index.js','41439r1'); }
  catch (error) { console.warn('[GewitterRadar] Optional Monitored Areas registration unavailable',error); }

  const {installSettingsVault, vaultModulesMatch} = await gewitterradarImport('./modules/ui/settings-vault-view.js','41439r1');
  installVault = (Card, deps) => installSettingsVault(Card, () =>
    vaultModulesMatch(deps.APPLICATION_META, deps.EXPECTED_MODULES, deps.moduleDiagnostics));
  ({ APPLICATION_META, EXPECTED_MODULES } = manifest);
  CARD_VERSION=APPLICATION_META.version;
  CARD_DISPLAY_VERSION=APPLICATION_META.displayVersion.replace(/^V/,'');
  GEWITTERRADAR_BUILD=APPLICATION_META.build;
  ({ moduleDiagnostics, moduleRegistrySnapshot } = registry);
  ({ createBaseContext } = baseContext);
  ({ installCardLifecycle } = cardLifecycle);
  ({ installMapDisplay } = mapDisplay);
  ({ installScrollGuard } = scrollGuard);
  ({ installSkeleton } = skeleton);
  ({ installProjectHub } = projectHub);
  ({ installCompassScale } = compassScale);
  ({ installControls } = controls);
  ({ installI18nSettings } = i18nSettings);
  ({ installSourceStatus } = sourceStatus);
  ({ installBlitzortungSource } = blitzortungSource);
  ({ installUpdateWatch } = updateWatch);
  ({ installCompassSelector } = compassSelector);
  ({ installMedallionDesigns } = medallionDesigns);
  ({ installDiagnostics } = diagnostics);
  ({ installModuleView } = moduleView);
  ({ installDataSourceDiagnostics } = dataSourceDiagnostics);
  ({ installMapDiagnostics } = mapDiagnostics);
  ({ installRasterLab } = rasterLab);
  ({ installCompassDesign } = compassDesign);
  ({ installLocationRadiiMap } = locationRadiiMap);
  ({ installStrikesWarnings } = strikesWarnings);
  ({ installClustersRecent } = clustersRecent);
  ({ installRender } = render);
  ({ installCompass } = compass);
  ({ installHistoryChart } = historyChart);
  ({ installWeatherRouter } = weatherRouter);
  ({ installWeatherRadar } = weatherRadar);
  ({ installWeatherLayerMenu } = weatherLayerMenu);
  ({ installWeatherDisplayMenu } = weatherDisplayMenu);
  ({ installWeatherLegendOverlay } = weatherLegendOverlay);
  ({ installWeatherWind } = weatherWind);
  ({ installWeatherTemperature } = weatherTemperature);
  ({ installWeatherSynoptic } = weatherSynoptic);
  ({ initializeMonitoredAreas } = monitoredAreas || {});
} catch (error) {
  GEWITTERRADAR_MODULE_LOAD_ERROR = error instanceof Error ? error : new Error(String(error));
  console.error('[Gewitterradar] Modul-Ladefehler', GEWITTERRADAR_MODULE_LOAD_ERROR);
}

if (GEWITTERRADAR_MODULE_LOAD_ERROR) {
  const tag = 'gewitterradar-card';
  if (!customElements.get(tag)) {
    class GewitterradarModuleLoadError extends HTMLElement {
      setConfig() {}
      set hass(_value) {}
      connectedCallback() {
        const message = GEWITTERRADAR_MODULE_LOAD_ERROR?.message || String(GEWITTERRADAR_MODULE_LOAD_ERROR);
        this.innerHTML = `
          <ha-card style="display:block;padding:16px;border:1px solid rgba(224,180,79,.55);border-radius:16px">
            <div style="font-weight:800;color:#e0b44f;margin-bottom:8px">Gewitterradar · Modul-Ladefehler</div>
            <div style="font-size:13px;line-height:1.45">Mindestens ein V4.11-Modul konnte nicht geladen werden. Prüfe den installierten Modulbaum und lade das Frontend anschließend vollständig neu.</div>
            <code style="display:block;margin-top:10px;white-space:pre-wrap;overflow-wrap:anywhere;font-size:11px;opacity:.78">${message}</code>
          </ha-card>`;
      }
      static getStubConfig() { return {}; }
    }
    customElements.define(tag, GewitterradarModuleLoadError);
    window.customCards = window.customCards || [];
    window.customCards.push({
      type: tag,
      name: 'Gewitterradar',
      description: 'Gewitterradar V4.11 DEV · Modul-Ladefehler'
    });
  }
} else {

(function () {
  class GewitterradarCard extends HTMLElement {}
  // MA-004: explicit test-only capability input. No backend handshake or UI yet.
  const maSlots = new WeakMap();
  const stopMonitoredAreas = card => {
    const slot = maSlots.get(card);
    if (!slot) return;
    maSlots.delete(card);
    try { slot.runtime?.teardown(); } catch (error) {
      console.warn('[Gewitterradar] Optional Monitored Areas teardown failed', error);
    }
  };
  const syncMonitoredAreas = card => {
    if (!card.isConnected || card._config?.monitored_areas_enabled !== true) {
      stopMonitoredAreas(card);
      return;
    }
    if (typeof initializeMonitoredAreas !== 'function') return;
    if (maSlots.has(card)) return;
    const slot = {runtime:null};
    maSlots.set(card, slot);
    void (async () => {
      try {
        if (maSlots.get(card) !== slot) return;
        slot.runtime = initializeMonitoredAreas(card, true);
      } catch (error) {
        if (maSlots.get(card) === slot) maSlots.delete(card);
        console.warn('[Gewitterradar] Optional Monitored Areas startup failed', error);
      }
    })();
  };
  window.__GEWITTERRADAR_BOOT_DIAGNOSTICS={phase:'base-context',version:CARD_VERSION,build:GEWITTERRADAR_BUILD};
  const __moduleDeps=createBaseContext(import.meta.url);
  if(!__moduleDeps || !Array.isArray(__moduleDeps.LANGUAGE_DEFINITIONS) || !__moduleDeps.LANGUAGE_DEFINITIONS.length){
    throw new Error('Gewitterradar core.base-context did not provide LANGUAGE_DEFINITIONS');
  }
  window.__GEWITTERRADAR_BOOT_DIAGNOSTICS={...window.__GEWITTERRADAR_BOOT_DIAGNOSTICS,phase:'install-modules',languageDefinitions:__moduleDeps.LANGUAGE_DEFINITIONS.length};
  Object.assign(__moduleDeps,{APPLICATION_META,EXPECTED_MODULES,moduleDiagnostics,moduleRegistrySnapshot,CARD_VERSION,CARD_DISPLAY_VERSION,GEWITTERRADAR_BUILD});
  installMedallionDesigns(GewitterradarCard,__moduleDeps);
  installCardLifecycle(GewitterradarCard,__moduleDeps);
  Object.assign(GewitterradarCard.prototype,{_syncMonitoredAreas(){syncMonitoredAreas(this);},_teardownMonitoredAreas(){stopMonitoredAreas(this);}});
  installMapDisplay(GewitterradarCard,__moduleDeps);
  installScrollGuard(GewitterradarCard,__moduleDeps);
  installSkeleton(GewitterradarCard,__moduleDeps);
  installProjectHub(GewitterradarCard,__moduleDeps);
  installCompassScale(GewitterradarCard,__moduleDeps);
  installControls(GewitterradarCard,__moduleDeps);
  installI18nSettings(GewitterradarCard,__moduleDeps);
  installSourceStatus(GewitterradarCard,__moduleDeps);
  installBlitzortungSource(GewitterradarCard,__moduleDeps);
  installUpdateWatch(GewitterradarCard,__moduleDeps);
  installCompassSelector(GewitterradarCard,__moduleDeps);
  installDiagnostics(GewitterradarCard,__moduleDeps);
  installModuleView(GewitterradarCard,__moduleDeps);
  installDataSourceDiagnostics(GewitterradarCard,__moduleDeps);
  installMapDiagnostics(GewitterradarCard,__moduleDeps);
  installCompassDesign(GewitterradarCard,__moduleDeps);
  installLocationRadiiMap(GewitterradarCard,__moduleDeps);
  installStrikesWarnings(GewitterradarCard,__moduleDeps);
  installClustersRecent(GewitterradarCard,__moduleDeps);
  installRender(GewitterradarCard,__moduleDeps);
  installCompass(GewitterradarCard,__moduleDeps);
  installHistoryChart(GewitterradarCard,__moduleDeps);
  installWeatherRouter(GewitterradarCard,__moduleDeps);
  installWeatherRadar(GewitterradarCard,__moduleDeps);
  installWeatherLayerMenu(GewitterradarCard,__moduleDeps);
  installWeatherDisplayMenu(GewitterradarCard,__moduleDeps);
  installRasterLab(GewitterradarCard,__moduleDeps);
  installWeatherLegendOverlay(GewitterradarCard,__moduleDeps);
  installWeatherWind(GewitterradarCard,__moduleDeps);
  installWeatherTemperature(GewitterradarCard,__moduleDeps);
  installWeatherSynoptic(GewitterradarCard,__moduleDeps);
  installVault(GewitterradarCard,__moduleDeps);

  window.__GEWITTERRADAR_BOOT_DIAGNOSTICS={...window.__GEWITTERRADAR_BOOT_DIAGNOSTICS,phase:'define-custom-element'};
  customElements.define('gewitterradar-card',GewitterradarCard);
  window.__GEWITTERRADAR_BOOT_DIAGNOSTICS={...window.__GEWITTERRADAR_BOOT_DIAGNOSTICS,phase:'registered'};

  window.customCards = window.customCards || [];
  window.customCards.push({
    type:'gewitterradar-card',
    name:'Gewitterradar',
    description:`Gewitterradar V${CARD_VERSION} · Live-Blitz- und Gewitterdarstellung für Home Assistant`
  });
})();
}

/* END Gewitterradar Card V4.07.55 */
