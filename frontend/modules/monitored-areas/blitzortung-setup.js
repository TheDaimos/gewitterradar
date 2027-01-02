import {translate} from './i18n.js?v=41484r1';
import {element as el,premiumDialog} from './premium-dialog.js?v=41484r1';
export const REMINDER_KEY='gewitterradar:blitzortung-setup:v1';
export function setupNeeded(status,snapshot){
 if(status?.installed!==true||!Array.isArray(snapshot?.entries))return false;
 if(snapshot.entries.length&&!snapshot.entries.some(e=>e.loaded===true))return false;
 if(snapshot.entries.some(e=>['setup_in_progress','setup_retry'].includes(e.state)))return false;
 return !snapshot.entries.some(e=>e.loaded===true&&(e.entryId===snapshot.selectedSourceEntryId||e.referenceTrackerLinked===true)&&(e.locationEntityAvailable===true||e.configType==='coordinates')&&e.sensors?.some(s=>s.isLightningCounter&&s.available&&!s.disabled));
}
export function openBlitzortungSetup(owner,{reminder=false}={}){
 const user=owner._hass?.user?.id,profile=owner._settingsVault?.profile?.id;
 const valid=()=>owner._hass?.user?.id===user&&owner._settingsVault?.profile?.id===profile;
 const language=owner._languageValue?.()||'Deutsch',say=(de,en)=>translate(language,de,en);
 const d=premiumDialog(owner,say('Blitzortung.org einrichten','Set up Blitzortung.org'),{valid});
 const button=(text,fn)=>{const b=el('button',text);b.type='button';b.onclick=fn;d.footer.append(b);return b;};
 if(reminder){
  d.body.append(el('p',say('GewitterRadar hat Blitzortung.org erkannt, aber noch keinen vollständig eingerichteten Überwachungsstandort gefunden. Möchtest Du jetzt eine Location für GewitterRadar einrichten?','GewitterRadar has found Blitzortung.org but no completely set up monitoring location yet. Do you want to set up a location for GewitterRadar now?')));
  button(say('Jetzt einrichten','Set up now'),()=>{d.close();openBlitzortungSetup(owner);});
  button(say('Später erinnern','Remind me later'),d.close);
  button(say('Danke, ich übernehme die Einrichtung manuell','Thanks, I will set it up myself'),()=>{if(valid())owner._settingsVault.setItem(REMINDER_KEY,'1');d.close();});return d;
 }
 d.body.append(el('p',say('1. Standort wählen → 2. In Home Assistant erstellen und konfigurieren → 3. Sensoren erkennen und GewitterRadar zuordnen → 4. Ergebnis prüfen.','1. Choose a location → 2. Create and configure it in Home Assistant → 3. Detect sensors and assign them to GewitterRadar → 4. Check the result.')));
 const field=(name,value,type='text')=>{const label=el('label',name),input=el('input');input.type=type;input.value=String(value??'');if(type==='number')input.step='any';label.append(input);d.body.append(label);return input;};
 const name=field('Name','GewitterRadar'),lat=field(say('Breitengrad','Latitude'),owner._hass?.config?.latitude,'number'),lon=field(say('Längengrad','Longitude'),owner._hass?.config?.longitude,'number');
 const picker=el('select');picker.append(new Option(say('Home-Assistant-Standardstandort','Home Assistant default location'),'home'),new Option(say('Koordinaten manuell eingeben','Enter coordinates manually'),'manual'));
 const places=(owner._v407SavedPlaces||[]).filter(p=>Number.isFinite(p.latitude)&&Number.isFinite(p.longitude));
 for(const [i,p] of places.entries())picker.append(new Option(p.name||p.summary||say('Standort','Location'),String(i)));
 picker.onchange=()=>{if(picker.value==='manual')return;const p=picker.value==='home'?{latitude:owner._hass?.config?.latitude,longitude:owner._hass?.config?.longitude}:places[Number(picker.value)];lat.value=p?.latitude??'';lon.value=p?.longitude??'';};d.body.prepend(picker);
 const radius=field(say('Lightning Detection Radius (km) – GR-Wunschwert','Lightning detection radius (km) – GR preference'),1000,'number'),window=field(say('Time Window (Minuten)','Time window (minutes)'),120,'number'),max=field('Maximum Number of Lightnings',100,'number');
 d.body.append(el('p',say('Die installierte Blitzortung-Version prüft die unterstützten Wertebereiche im offiziellen HA-Dialog. Bei Meileneinheiten 1000 km entsprechend umrechnen. Bestehende Locations werden hier nicht verändert.','The installed Blitzortung version checks the supported ranges in the official HA dialog. With miles, convert 1000 km accordingly. Existing locations are not changed here.')));
 const note=el('p');note.role='status';d.body.append(note);
 button(say('Angaben kopieren','Copy values'),async()=>{if(!valid())return;const numbers=[lat,lon,radius,window,max].map(n=>Number(n.value));if(!name.value.trim()||[lat,lon,radius,window,max].some(n=>!n.value.trim())||numbers.some(n=>!Number.isFinite(n))||Math.abs(numbers[0])>90||Math.abs(numbers[1])>180||numbers[2]<=0||numbers[3]<=0||numbers[4]<0||!Number.isInteger(numbers[3])||!Number.isInteger(numbers[4])){note.textContent=say('Bitte gültige Koordinaten und Parameter eingeben.','Please enter valid coordinates and parameters.');return;}try{await navigator.clipboard.writeText(`${name.value}\nLatitude: ${lat.value}\nLongitude: ${lon.value}\nRadius: ${radius.value} km\nTime Window: ${window.value} min\nMaximum Number of Lightnings: ${max.value}`);note.textContent=say('Angaben kopiert.','Values copied.');}catch{note.textContent=say('Kopieren nicht verfügbar. Werte aus den Eingabefeldern übernehmen.','Copying is not available. Take the values from the input fields.');}});
 const link=el('a',say('Offizielle Home-Assistant-Einrichtung öffnen','Open the official Home Assistant setup'));link.href='/config/integrations';link.target='_blank';link.rel='noopener';link.style.color='#edce8c';d.body.append(link,el('p',say('In HA: Integration hinzufügen → Blitzortung → Koordinaten → Name und Koordinaten übernehmen. Danach bei der neuen Location „Konfigurieren“ öffnen und die drei GR-Wunschwerte übernehmen, soweit Deine installierte Version sie erlaubt.','In HA: add integration → Blitzortung → coordinates → enter name and coordinates. Then open "Configure" for the new location and set the three GR preferences as far as your installed version allows.')));
 button(say('Location und Sensoren erneut erkennen','Detect location and sensors again'),async()=>{if(!valid())return;try{await owner._refreshBlitzortungSources();if(!valid()||!d.overlay.isConnected)return;const s=owner._blitzortungSourceSnapshot();note.textContent=s.entries.length?s.entries.length+say(' Locations erkannt. Im nächsten Schritt die neue Location und ihren erkannten Blitzzähler prüfen und die Zuordnung ausdrücklich bestätigen.',' locations detected. Next, check the new location and its lightning counter and confirm the assignment explicitly.'):say('Noch keine bestätigte Location erkannt. Einrichtung in HA abschließen und erneut prüfen.','No confirmed location detected yet. Finish the setup in HA and check again.');}catch{note.textContent=say('Prüfung nicht verfügbar. Verbindung und Administratorberechtigung prüfen.','Check not available. Check the connection and administrator rights.');}});
 button(say('Zuordnung öffnen und Ergebnis prüfen','Open assignment and check the result'),()=>{if(!valid())return;d.close();owner._weatherEngineOpenSourceDialog?.('blitzortung');});return d;
}
export async function setupTick(owner){
 const hass=owner._hass,profile=owner._settingsVault?.profile?.id;
 if(!profile||hass?.user?.is_admin!==true||hass.connection?.connected===false)return;
 const key=hass.user.id+':'+profile;
 const sessionKey='gr-bo-setup:'+key;
 try{if(sessionStorage.getItem(sessionKey)==='shown')return;}catch{}
 const busy=()=>[...owner.shadow.querySelectorAll('[role=dialog],dialog[open],#settings-backdrop.open')].some(n=>n.getClientRects().length&&!n.hidden&&getComputedStyle(n).visibility!=='hidden');
 if(owner.__boSetupSession===key||Date.now()-(owner.__boSetupAttempt||0)<30000)return;
 if(busy())return;
 owner.__boSetupAttempt=Date.now();
 try{if(owner._settingsVault.getItem(REMINDER_KEY)==='1')return;
  const status=await hass.callWS({type:'gewitterradar/blitzortung_setup_status'});
  if(status.installed!==true)return;
  await owner._refreshBlitzortungSources();
  if(owner._hass?.user?.id!==hass.user.id||owner._settingsVault?.profile?.id!==profile||owner.__blitzortungSourceError)return;
  if(!setupNeeded(status,owner._blitzortungSourceSnapshot())){owner.__boSetupSession=key;return;}
  if(busy())return;
  try{sessionStorage.setItem(sessionKey,'shown');}catch{}
  owner.__boSetupSession=key;openBlitzortungSetup(owner,{reminder:true});
 }catch{/* Unknown/forbidden/disconnected is never proof of missing setup. */}
}
