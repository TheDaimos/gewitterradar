import {element as el,premiumDialog} from './premium-dialog.js?v=41445r1';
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
 const d=premiumDialog(owner,'Blitzortung.org einrichten',{valid});
 const button=(text,fn)=>{const b=el('button',text);b.type='button';b.onclick=fn;d.footer.append(b);return b;};
 if(reminder){
  d.body.append(el('p','GewitterRadar hat Blitzortung.org erkannt, aber noch keinen vollständig eingerichteten Überwachungsstandort gefunden. Möchtest Du jetzt eine Location für GewitterRadar einrichten?'));
  button('Jetzt einrichten',()=>{d.close();openBlitzortungSetup(owner);});
  button('Später erinnern',d.close);
  button('Danke, ich übernehme die Einrichtung manuell',()=>{if(valid())owner._settingsVault.setItem(REMINDER_KEY,'1');d.close();});return d;
 }
 d.body.append(el('p','1. Standort wählen → 2. In Home Assistant erstellen und konfigurieren → 3. Sensoren erkennen und GewitterRadar zuordnen → 4. Ergebnis prüfen.'));
 const field=(name,value,type='text')=>{const label=el('label',name),input=el('input');input.type=type;input.value=String(value??'');if(type==='number')input.step='any';label.append(input);d.body.append(label);return input;};
 const name=field('Name','GewitterRadar'),lat=field('Breitengrad',owner._hass?.config?.latitude,'number'),lon=field('Längengrad',owner._hass?.config?.longitude,'number');
 const picker=el('select');picker.append(new Option('Home-Assistant-Standardstandort','home'),new Option('Koordinaten manuell eingeben','manual'));
 const places=(owner._v407SavedPlaces||[]).filter(p=>Number.isFinite(p.latitude)&&Number.isFinite(p.longitude));
 for(const [i,p] of places.entries())picker.append(new Option(p.name||p.summary||'Standort',String(i)));
 picker.onchange=()=>{if(picker.value==='manual')return;const p=picker.value==='home'?{latitude:owner._hass?.config?.latitude,longitude:owner._hass?.config?.longitude}:places[Number(picker.value)];lat.value=p?.latitude??'';lon.value=p?.longitude??'';};d.body.prepend(picker);
 const radius=field('Lightning Detection Radius (km) – GR-Wunschwert',1000,'number'),window=field('Time Window (Minuten)',120,'number'),max=field('Maximum Number of Lightnings',100,'number');
 d.body.append(el('p','Die installierte Blitzortung-Version prüft die unterstützten Wertebereiche im offiziellen HA-Dialog. Bei Meileneinheiten 1000 km entsprechend umrechnen. Bestehende Locations werden hier nicht verändert.'));
 const note=el('p');note.role='status';d.body.append(note);
 button('Angaben kopieren',async()=>{if(!valid())return;const numbers=[lat,lon,radius,window,max].map(n=>Number(n.value));if(!name.value.trim()||[lat,lon,radius,window,max].some(n=>!n.value.trim())||numbers.some(n=>!Number.isFinite(n))||Math.abs(numbers[0])>90||Math.abs(numbers[1])>180||numbers[2]<=0||numbers[3]<=0||numbers[4]<0||!Number.isInteger(numbers[3])||!Number.isInteger(numbers[4])){note.textContent='Bitte gültige Koordinaten und Parameter eingeben.';return;}try{await navigator.clipboard.writeText(`${name.value}\nLatitude: ${lat.value}\nLongitude: ${lon.value}\nRadius: ${radius.value} km\nTime Window: ${window.value} min\nMaximum Number of Lightnings: ${max.value}`);note.textContent='Angaben kopiert.';}catch{note.textContent='Kopieren nicht verfügbar. Werte aus den Eingabefeldern übernehmen.';}});
 const link=el('a','Offizielle Home-Assistant-Einrichtung öffnen');link.href='/config/integrations';link.target='_blank';link.rel='noopener';link.style.color='#edce8c';d.body.append(link,el('p','In HA: Integration hinzufügen → Blitzortung → Koordinaten → Name und Koordinaten übernehmen. Danach bei der neuen Location „Konfigurieren“ öffnen und die drei GR-Wunschwerte übernehmen, soweit Deine installierte Version sie erlaubt.'));
 button('Location und Sensoren erneut erkennen',async()=>{if(!valid())return;try{await owner._refreshBlitzortungSources();if(!valid()||!d.overlay.isConnected)return;const s=owner._blitzortungSourceSnapshot();note.textContent=s.entries.length?s.entries.length+' Locations erkannt. Im nächsten Schritt die neue Location und ihren erkannten Blitzzähler prüfen und die Zuordnung ausdrücklich bestätigen.':'Noch keine bestätigte Location erkannt. Einrichtung in HA abschließen und erneut prüfen.';}catch{note.textContent='Prüfung nicht verfügbar. Verbindung und Administratorberechtigung prüfen.';}});
 button('Zuordnung öffnen und Ergebnis prüfen',()=>{if(!valid())return;d.close();owner._weatherEngineOpenSourceDialog?.('blitzortung');});return d;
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
