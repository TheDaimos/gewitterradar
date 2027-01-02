import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {FRAMELESS_CLOSE_STYLES as css} from '../frontend/modules/weather/premium-ui.js';
assert.match(css,/border:0!important;outline:0!important/);
assert.match(css,/box-shadow:none!important;background:transparent!important;background-image:none!important/);
assert.match(css,/-webkit-tap-highlight-color:transparent!important/);
assert.match(css,/:focus-visible\{filter:brightness\(1\.4\) saturate\(\.8\)!important\}/);
for(const control of ['settings-close-premium','about-close','gr-ma-close','gr-ma-detail-x','gr-ma-topic-close','gr-ma022-close','close-premium','ma-round-close','gr-moon-close','lh-platinum-close'])assert.ok(css.includes('button.'+control),control);
assert.ok(css.includes('#gr-weather-source-popup button.close'));
assert.doesNotMatch(css,/button\.compass-calibration-close[,)]/,'dock/minimize controls share this class and must stay unchanged');
assert.doesNotMatch(css,/button\[class\*=|:has\(/,'use explicit close controls only');
for(const file of ['frontend/modules/ui/skeleton.js','frontend/modules/weather/consumer-client.js',
 ...readdirSync(new URL('../frontend/modules/monitored-areas/',import.meta.url)).filter(n=>n.endsWith('.js')&&!['location-port.js','tracker-filter.js','blitzortung-setup.js','world-atlas.js','profile-copy.js','notification-settings.js','activation-settings.js','journal.js','journal-export.js','analysis.js','analysis-export.js','zip.js','loading.js','transfer.js','column-profile.js','i18n.js','pdf-fonts.js','ha-entities.js','maintenance.js','premium-dialog.js','mobile-workspace.js'].includes(n)).map(n=>'frontend/modules/monitored-areas/'+n)]){
 const source=readFileSync(new URL('../'+file,import.meta.url),'utf8');
 // These MA-local helpers have no independent Close-X; the manager owns it.
 if(['/bplus-navigation.js','/bplus-location.js','/bplus-context.js','/bplus-settings.js','/bplus-statistics.js','/bplus-timeline.js'].some(name=>file.endsWith(name)))continue;
 assert.ok(source.includes(css)||source.includes(JSON.stringify(css)),file+' must retain the exact canonical close styles when mounted independently');
}
console.log('PASS MA-039 circular contour, no rectangular frame; close states, glyph focus feedback and explicit control scope');
