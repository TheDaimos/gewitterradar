import {translate,localize} from './i18n.js?v=41486r1';
import {bindMobileViewport} from './mobile-workspace.js?v=41445r1';
import {premiumDialog,MA_PREMIUM_FRAME_STYLES,MA_PROFILE_CHEVRON_STYLES,MA_METAL_CONTROLS_STYLES,observePremiumChevrons,mountLocationLayer} from './premium-dialog.js?v=41486r1';
import {openProfileCopy} from './profile-copy.js?v=41486r1';
// MA-022: profile share/transfer UI; never mutate Local To-do or remove final links.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const PROFILE=/^[0-9a-f]{32}$/;
export function ma022Choices(places=[],filter="",selected=new Set()){
 const term=String(filter).trim().toLocaleLowerCase(),seen=new Set();
 return places.filter(p=>{
  const id=String(p?.uid||"");
  if(!UUID.test(id)||seen.has(id)||!Number.isInteger(p.revision)||p.revision<1)return false;
  seen.add(id);return !term||String(p.name||p.summary||"").toLocaleLowerCase().includes(term);
 }).map(p=>({...p,selected:selected.has(p.uid)}));
}
export function ma022Target(user,profile){
 const u=String(user||"").trim(),p=String(profile||"").trim();
 if(!u||u.length>128||!PROFILE.test(p))throw new TypeError("MA_INVALID_TARGET");
 return Object.freeze({user:u,profile:p});
}
const LANG={
 de:{title:"Profile & Freigaben",subtitle:"Monitored Areas · MA-022",close:"Schließen",
 note:"Freigaben sind erst nach geprüftem SQLite-Cutover erlaubt. Die Local-To-do-Liste bleibt unangetastet.",
 pending:"SQLite noch nicht aktiviert – keine Freigabe und keine Übertragung möglich.",
 filter:"Standorte suchen",selectVisible:"Sichtbare auswählen",clear:"Auswahl aufheben",
 selected:"ausgewählt",none:"Keine passenden Standorte",active:"Aktiv",archived:"Archiviert",
 targetUser:"Ziel: HA-Benutzer-ID",targetProfile:"Ziel: Vault-Profil-ID",userPick:"HA-Benutzer auswählen",profilePick:"Vault-Profil auswählen",directoryWait:"Benutzer werden geladen …",directoryFallback:"Profilverzeichnis nicht verfügbar. Verbindung prüfen; manuelle Zuordnung unter Technische Details.",noProfiles:"Keine aktiven Vault-Profile für diesen Benutzer",
 myAccount:"Eigenes HA-Konto",ownProfiles:"Eigenes Vault-Profil wählen",
 targetInfo:"Administratoren können Benutzer und ihre aktiven Vault-Profile auswählen. Ohne Verzeichniszugriff sind manuelle IDs erforderlich.",
 adminTitle:"SQLite-Standorte · Admin-Zuweisung",adminHint:"Zentrale verifizierte SQLite-Orte, auch ohne Verknüpfung zu diesem Profil. Freigabe nur nach Bestätigung.",adminRefresh:"SQL-Liste laden",adminMore:"Weitere Standorte",adminGrant:"Markierte Orte dem Zielprofil freigeben",adminConfirm:"Die ausgewählten SQL-Standorte wirklich für das Zielprofil freigeben?",adminLinks:"Verknüpfungen",adminLinked:"Bereits diesem Profil zugeordnet",adminUnlinked:"Noch nicht diesem Profil zugeordnet",adminEmpty:"Keine verifizierten Standorte gefunden",adminLoaded:"geladene Standorte",adminDone:"Freigaben bestätigt · Ansicht zum Prüfen neu laden.",adminPending:"SQL-Import noch nicht vollständig finalisiert: nur Vorschau, keine Freigabe. Bitte MA-020 abschließen.",
 share:"Auswahl freigeben",transfer:"Auswahl übertragen",
 confirmShare:"Ausgewählte Standorte wirklich freigeben?",
 confirmTransfer:"Ausgewählte Standorte übertragen? Der Zugriff dieses Vault-Profils wird dadurch entfernt.",
 missing:"Bitte Standorte auswählen.",invalidTarget:"Ungültige Benutzer-/Profil-ID.",
 same:"Quell- und Zielprofil dürfen nicht identisch sein.",
 success:"erfolgreich",failure:"fehlgeschlagen",done:"Von Home Assistant bestätigt.",
 partial:"Teilweise erfolgreich – bitte aktualisieren und Fehler prüfen; erfolgreiche Freigaben bleiben bestehen.",
 busy:"Übertrage mit HA-Bestätigung …",check:"Verknüpfungen prüfen",own:"Eigene Verknüpfung",
 links:"verbundene Profile",prefs:"Persönliche Vorgaben",load:"Vorgaben für einen Ort laden",
 one:"Bitte genau einen Standort wählen.",save:"Vorgaben speichern",
 disclaimer:"Nur die Einstellungen werden gespeichert. Die automatische Benachrichtigung ist noch nicht aktiv.",
 push:"Push vorbereiten",critical:"Kritische Hinweise vorbereiten",closure:"Entwarnung vorbereiten",
 statusPush:"Statusmeldungen vorbereiten",quiet:"Ruhezeit (Minuten)",mode:"Ereignistyp",
 both:"Blitze und Gewitter",strikes:"Blitze",storm:"Gewitter",
 saved:"Einstellungen von Home Assistant bestätigt",profileError:"Zielprofil nicht verifiziert.",
 conflict:"Standortdaten wurden geändert. Bitte neu laden.",failed:"Aktion fehlgeschlagen",
 unavailable:"Freigabeverwaltung noch nicht verfügbar."},
 en:{title:"Profiles & sharing",subtitle:"Monitored Areas · MA-022",close:"Close",
 note:"Sharing is only available after verified SQLite cutover. Local To-do stays untouched.",
 pending:"SQLite is not active – sharing and transfer are disabled.",
 filter:"Filter locations",selectVisible:"Select visible",clear:"Clear selection",
 selected:"selected",none:"No matching locations",active:"Active",archived:"Archived",
 targetUser:"Target HA user ID",targetProfile:"Target Vault profile ID",userPick:"Choose HA user",profilePick:"Choose Vault profile",directoryWait:"Loading users …",directoryFallback:"User directory unavailable – enter IDs manually.",noProfiles:"No active Vault profiles for this user",
 myAccount:"My HA account",ownProfiles:"Choose my Vault profile",
 targetInfo:"Other users' profiles remain private. Enter the HA user ID and 32-character Vault profile ID.",
 adminTitle:"SQLite locations · Admin assignment",adminHint:"Verified central SQLite locations, including those not linked to this profile. Explicit approval required.",adminRefresh:"Load SQL locations",adminMore:"More locations",adminGrant:"Grant selected locations to target profile",adminConfirm:"Grant these SQLite locations to the selected profile?",adminLinks:"links",adminLinked:"Already linked to this profile",adminUnlinked:"Not linked to this profile",adminEmpty:"No verified locations found",adminLoaded:"locations loaded",adminDone:"Grants confirmed · reload the view to verify.",adminPending:"SQLite import not fully finalized: preview only, no grants. Complete MA-020 first.",
 share:"Share selection",transfer:"Transfer selection",
 confirmShare:"Really share the selected locations?",
 confirmTransfer:"Transfer the selected locations? Access for this Vault profile will be removed.",
 missing:"Select locations.",invalidTarget:"Invalid user/profile ID.",same:"Source and target must differ.",
 success:"successful",failure:"failed",done:"Confirmed by Home Assistant.",
 partial:"Partial success – refresh and check errors; successful changes remain.",
 busy:"Waiting for Home Assistant acknowledgements …",check:"Inspect links",own:"Own link",
 links:"linked profiles",prefs:"Personal preferences",load:"Load preferences for one location",
 one:"Select exactly one location.",save:"Save preferences",
 disclaimer:"Only settings are saved. Automated notifications are not yet active.",
 push:"Prepare push",critical:"Prepare critical alerts",closure:"Prepare all-clear",
 statusPush:"Prepare status updates",quiet:"Quiet time (minutes)",mode:"Event type",
 both:"Strikes and storms",strikes:"Strikes",storm:"Storms",
 saved:"Settings confirmed by Home Assistant",profileError:"Target profile not verified.",
 conflict:"Location changed. Refresh first.",failed:"Action failed",unavailable:"Sharing is unavailable."}
};
const ADMIN_STYLE=".gr-ma022-admin{margin:0 0 12px}.gr-ma022-admin .gr-ma022-row{padding:9px 12px}.gr-ma022-admin .gr-ma022-row button{flex:1 1 100px}.gr-ma022-admin>input{margin:10px 12px;width:calc(100% - 24px);min-height:44px;background:#0a1a26;color:#f4e8d7;border:1px solid #aa874b;border-radius:9px;padding:8px}.gr-ma022-admin>.gr-ma022-place-list{margin:0 12px 10px;max-height:230px}.gr-ma022-admin>.gr-ma022-row+div{margin:0 12px}.gr-ma022-admin>button{margin:7px 12px;min-height:44px;max-width:calc(100% - 24px);border:1px solid #b79255;border-radius:9px;background:#192f3e;color:#f8dfaf;padding:8px 13px}";
const CSS=".gr-ma022-overlay{position:fixed;inset:0;z-index:2147483611;padding:12px;box-sizing:border-box;display:grid;place-items:center;background:#03090ee0;backdrop-filter:blur(8px)}"+
".gr-ma022-panel{width:min(820px,100%);height:min(720px,78dvh);max-height:calc(100dvh - 24px);min-height:0;display:flex;flex-direction:column;overflow:hidden;border:2px solid transparent;border-radius:22px;background:linear-gradient(180deg,#172b3b,#08141e) padding-box,linear-gradient(145deg,#e3c17d,#80602d 16%,#f9e3ad 29%,#735024 45%,#ba9144 57%,#ffe5a0 74%,#614723 86%,#cba35c) border-box;box-shadow:0 30px 90px #000d;color:#eef3f6;font:14px/1.5 system-ui,sans-serif;box-sizing:border-box}"+
".gr-ma022-panel *{box-sizing:border-box}.gr-ma022-head,.gr-ma022-foot{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-shrink:0;padding:13px 17px;background:linear-gradient(180deg,#283641,#111e2a);border-bottom:1px solid #aa874b}.gr-ma022-foot{border-top:1px solid #aa874b;border-bottom:0}"+
".gr-ma022-head strong{font:24px Georgia,serif;color:#f4d8a1}.gr-ma022-head small{display:block;color:#a8bed0}.gr-ma022-close{flex:none;width:44px;height:44px;background:transparent;border:0;padding:0;cursor:pointer}.gr-ma022-close img{width:39px;height:39px;object-fit:contain;pointer-events:none}"+
".gr-ma022-scroll{overflow:auto;min-height:0;flex:1;padding:14px 17px;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#917449 transparent}.gr-ma022-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px}.gr-ma022-card{min-width:0;overflow:hidden;border:1px solid #aa874b88;border-radius:12px;background:linear-gradient(140deg,#1d3242,#0e1e2c)}.gr-ma022-card h3{margin:0;padding:11px 12px;color:#edcb90;font:18px Georgia,serif;border-bottom:1px solid #a68a5677}"+
".gr-ma022-field{padding:9px 12px;display:grid;gap:5px}.gr-ma022-field label{font-size:12px;color:#ead19d}.gr-ma022-field input,.gr-ma022-field select{width:100%;min-width:0;min-height:40px;border-radius:9px;border:1px solid #9a7a4d;background:#0a1a26;color:#f4e8d7;padding:8px}.gr-ma022-place-list{max-height:320px;overflow:auto;scrollbar-width:thin;scrollbar-color:#90774b transparent}.gr-ma022-place{display:flex;align-items:flex-start;gap:8px;padding:10px 12px;border-bottom:1px solid #9c794844;cursor:pointer}.gr-ma022-place input{width:18px;height:18px;flex:none;accent-color:#d4a75d}.gr-ma022-place small{display:block;color:#adbdc9}.gr-ma022-hint{margin:8px 12px;color:#b5c5ce;font-size:12px;overflow-wrap:anywhere}"+
".gr-ma022-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:9px 12px}.gr-ma022-button{border:1px solid #c9a263;border-radius:10px;min-height:41px;padding:8px 12px;background:linear-gradient(180deg,#d2b077,#59462d 8%,#273947 22%,#142633 78%,#795b33 95%,#e0be7d);color:#f5e1b5;font-weight:650;cursor:pointer;text-shadow:0 1px #000}.gr-ma022-button:disabled{opacity:.42;cursor:not-allowed}.gr-ma022-button:focus-visible{outline:2px solid #ffe6aa;outline-offset:3px}.gr-ma022-button[data-danger=true]{border-color:#e2a68a}"+
".gr-ma022-foot{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.gr-ma022-foot>.gr-ma022-row{flex:1 1 270px;min-width:0;justify-content:flex-end;padding:4px 0}.gr-ma022-foot>.gr-ma022-row button{flex:1 1 135px;min-width:0;white-space:normal}.gr-ma022-status{flex:1 1 180px;min-width:0;max-height:96px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere}.gr-ma022-status[data-error=true]{color:#ffbcb0}.gr-ma022-pref{padding:10px 12px}.gr-ma022-pref label{display:flex;gap:8px;margin:6px 0}.gr-ma022-pref input[type=checkbox]{accent-color:#d4a75d}.gr-ma022-pref select{width:100%;min-height:39px;padding:7px;background:#0a1a26;color:#f5e8d4;border:1px solid #aa8b56;border-radius:9px}.gr-ma022-pref p{font-size:12px;color:#b6c4cf}"+
"@media(max-width:700px){.gr-ma022-grid{grid-template-columns:minmax(0,1fr)}.gr-ma022-scroll{padding:10px}.gr-ma022-panel{height:min(90dvh,calc(100dvh - 20px))}.gr-ma022-place-list{max-height:190px}.gr-ma022-head,.gr-ma022-foot{padding:9px 12px}.gr-ma022-head strong{font-size:20px}}";
const el=(tag,value,cls)=>{const n=document.createElement(tag);if(value!==null&&value!==undefined)n.textContent=String(value);if(cls)n.className=cls;return n};
const button=(txt,fn)=>{const n=el("button",txt,"gr-ma022-button");n.type="button";n.addEventListener("click",fn);return n};
const message=(err,t)=>{const code=String(err?.code||err?.message||err);return /profile_not_found|MA_INVALID_TARGET|target_is_source/.test(code)?t.profileError:/revision_conflict/.test(code)?t.conflict:t.failed+" ("+code.slice(0,90)+")"};
const profileViewCache=new WeakMap();
export function openProfileSharing(owner,{mode="legacy",places=[],listLinks,getPreferences,
 shareLocation,updatePreferences,listShareTargets,listAdminPlaces,adminGrant,copyProfile,listProfileAccess,admin=false,refresh,verifyContext,makeRequestId,initialLocationIds=[]}={}){
 if(!owner?.shadow||typeof verifyContext!=="function")return null;
 owner.shadow.getElementById("gr-ma022-overlay")?.__dispose?.();
 const language=owner._languageValue?.()||"Deutsch",say=(de,en)=>translate(language,de,en),t=localize(language,LANG.de,LANG.en);
 const openedIdentity=String(owner._hass?.user?.id)+'|'+String(owner._settingsVault?.profile?.id);
 const previousView=profileViewCache.get(owner);const savedView=previousView?.identity===openedIdentity?previousView:null;
 const returnFocus=owner.shadow.activeElement;
 const overlay=el("div",null,"gr-ma022-overlay");overlay.id="gr-ma022-overlay";
 const panel=el("section",null,"gr-ma022-panel gr-ma-premium-frame");panel.setAttribute("role","dialog");panel.setAttribute("aria-modal","true");panel.setAttribute("aria-label",t.title);
 const head=el("header",null,"gr-ma022-head"),headCopy=el("div");
 headCopy.append(el("strong",t.title),el("small",t.subtitle));
 const exit=button("",()=>closeOverlay());exit.className="gr-ma022-close";exit.setAttribute("aria-label",t.close);
 const img=el("img");img.alt="";img.draggable=false;
 img.src=new URL("../../assets/gewitterradar-close-round-gold-hires.png",import.meta.url).href;
 exit.append(img);head.append(headCopy,exit);
 const back=button(say('Zurück','Back'),()=>{if(!busy)closeOverlay();});back.className='gr-ma042-profile-back';
 const backChevron=el('span');backChevron.className='release-history-future-chevron';backChevron.setAttribute('aria-hidden','true');back.prepend(backChevron);head.append(back);
 const scroll=el("div",null,"gr-ma022-scroll");
 scroll.append(el("p",mode==="db_active"?t.note:t.pending,"gr-ma022-hint"));
 const tabs=el('nav',null,'gr-ma041-tabs'),copyPane=el('section'),advancedPane=el('section');copyPane.hidden=advancedPane.hidden=true;
 const shareTab=button('Freigaben',()=>switchMode('share')),copyTab=button('Berechtigungen kopieren',()=>void switchMode('copy')),advancedTab=button('Erweiterte Verwaltung',()=>switchMode('advanced'));
 for(const [tab,short] of [[shareTab,'Freigaben'],[copyTab,'Kopieren'],[advancedTab,'Verwaltung']]){const full=tab.textContent;tab.setAttribute('aria-label',full);tab.title=full;tab.replaceChildren(el('span',full,'gr-ma-tab-full'),el('span',short,'gr-ma-tab-short'));}tabs.append(shareTab,copyTab,advancedTab);head.after(tabs);
 let copyMounted=false,advancedLoaded=false,currentMode='share';
 function switchMode(value){currentMode=value;if(value==='advanced'&&!advancedLoaded){advancedLoaded=true;if(admin)void loadAdminPlaces();void loadDirectory();}grid.hidden=value!=='share';copyPane.hidden=value!=='copy';advancedPane.hidden=value!=='advanced';footBtns.hidden=value!=='share';for(const [tab,key] of [[shareTab,'share'],[copyTab,'copy'],[advancedTab,'advanced']])tab.setAttribute('aria-pressed',String(value===key));if(value==='copy'&&!copyMounted){copyMounted=true;void openProfileCopy(owner,{mount:copyPane,listShareTargets,copyProfile,listProfileAccess,valid:verifyContext,refresh:async()=>{await loadProfileAccess();await refresh?.();}});}}
 copyTab.hidden=!admin||typeof copyProfile!=='function';
 const grid=el("div",null,"gr-ma022-grid"),left=el("section",null,"gr-ma022-card");
 left.append(el("h3","Standortfreigaben"),el("p",say("Bestehende Zugriffe bleiben erhalten. Markiere weitere Standorte zum Ergänzen.",'Existing access is kept. Mark further locations to add.'),"gr-ma022-hint"));
 const filterWrap=el("div",null,"gr-ma022-field"),filter=el("input");
 filter.type="search";filter.placeholder=t.filter;filter.setAttribute("aria-label",t.filter);filter.value=savedView?.query||"";filterWrap.append(filter);
 const choiceBtns=el("div",null,"gr-ma022-row"),list=el("div",null,"gr-ma022-place-list");
 const count=el("p","0 "+t.selected,"gr-ma022-hint");
 const allowedIds=new Set(ma022Choices(places).map(p=>p.uid));
 const picked=new Set((Array.isArray(initialLocationIds)?initialLocationIds:[])
   .filter(id=>allowedIds.has(id)));let busy=false,pref=null,prefLocation=null,seq=0;
 const setStatus=(s,error=false)=>{status.textContent=s;status.dataset.error=String(error)};
 const permitted=()=>verifyContext()===true&&(mode==="db_active"||admin===true);
 const all=button(t.selectVisible,()=>{for(const p of ma022Choices(places,filter.value))if(p.linked_to_profile!==true&&p.can_grant!==false)picked.add(p.uid);render()});
 const clear=button(t.clear,()=>{picked.clear();render()});choiceBtns.append(all,clear);
 const moreProfiles=button(say('Weitere Standorte laden','Load more locations'),()=>void loadProfileAccess(true));moreProfiles.hidden=true;left.append(filterWrap,choiceBtns,list,count,moreProfiles);
 const right=el("div"),target=el("section",null,"gr-ma022-card");target.append(el("h3",t.title));
 const makeField=(label)=>{const wrapper=el("div",null,"gr-ma022-field"),input=el("input");input.type="text";input.autocomplete="off";wrapper.append(el("label",label),input);return [wrapper,input]};
 const [userWrap,user]=makeField(t.targetUser),[profileWrap,profile]=makeField(t.targetProfile);user.maxLength=128;profile.maxLength=32;
 const directoryUser=el("select"),directoryProfile=el("select");
 const directoryUserBox=el("div",null,"gr-ma022-field"),directoryProfileBox=el("div",null,"gr-ma022-field");
 directoryUserBox.append(el("label",t.userPick),directoryUser);
 directoryProfileBox.append(el("label",t.profilePick),directoryProfile);
 directoryUserBox.hidden=true;directoryProfileBox.hidden=true;
 const directoryNote=el("p","", "gr-ma022-hint");
 let directoryGeneration=0,directoryUsers=[];
 const option=(value,label)=>{const entry=el("option",label);entry.value=value;return entry};
 const ownBtn=button(t.myAccount,()=>{
  const id=String(owner._hass?.user?.id||"");
  if(directoryUsers.some(u=>u.id===id)){directoryUser.value=id;void chooseDirectoryUser(id)}
  else{user.value=id;syncOwnProfiles()}
 });
 const ownRow=el("div",null,"gr-ma022-row");ownRow.append(ownBtn);
 const ownSelect=el("select"),ownBox=el("div",null,"gr-ma022-field");ownBox.append(el("label",t.ownProfiles),ownSelect);
 const syncOwnProfiles=()=>{const own=user.value.trim()===String(owner._hass?.user?.id||"");
  ownSelect.replaceChildren();const blank=el("option",t.ownProfiles);blank.value="";ownSelect.append(blank);
  for(const entry of own&&Array.isArray(owner._settingsVault?.profiles)?owner._settingsVault.profiles:[]){
   if(!PROFILE.test(String(entry?.id||"")))continue;
   const o=el("option",entry.name||say('Unbenanntes Profil','Unnamed profile'));o.value=entry.id;ownSelect.append(o);
  }ownBox.hidden=!own||ownSelect.options.length<=1;
 };
 ownSelect.addEventListener("change",()=>{if(ownSelect.value)profile.value=ownSelect.value});
 async function chooseDirectoryUser(id){
  const n=++directoryGeneration;
  user.value=id;profile.value="";
  directoryProfile.replaceChildren(option("",t.profilePick));
  directoryProfileBox.hidden=!id;
  directoryProfile.disabled=true;
  if(!id||typeof listShareTargets!=="function"||!permitted())return;
  try{
   const profiles=await listShareTargets(id);
   if(n!==directoryGeneration||!overlay.isConnected||!permitted())return;
   for(const p of profiles)directoryProfile.append(option(p.id,p.name));
   directoryProfile.disabled=!profiles.length;
   directoryNote.textContent=profiles.length?"":t.noProfiles;
  }catch{
   if(n!==directoryGeneration||!overlay.isConnected)return;
   directoryNote.textContent=t.directoryFallback;
   userWrap.hidden=false;profileWrap.hidden=false;
  }
 }
 directoryUser.addEventListener("change",()=>void chooseDirectoryUser(directoryUser.value));
 directoryProfile.addEventListener("change",()=>{profile.value=directoryProfile.value});
 async function loadDirectory(){
  if(typeof listShareTargets!=="function"||!permitted())return;
  directoryNote.textContent=t.directoryWait;
  try{
   const users=await listShareTargets(null);
   if(!overlay.isConnected||!permitted())return;
   directoryUsers=users;
   directoryUser.replaceChildren(option("",t.userPick));
   for(const u of users)directoryUser.append(option(u.id,u.name));
   directoryUserBox.hidden=false;
   userWrap.hidden=true;profileWrap.hidden=true;ownRow.hidden=true;ownBox.hidden=true;
   directoryNote.textContent="";
  }catch{
   if(overlay.isConnected)directoryNote.textContent=t.directoryFallback;
  }
 }
 user.addEventListener("input",syncOwnProfiles);
 const technical=el('details');technical.append(el('summary','Technische Details'),userWrap,profileWrap);
 const technicalTarget=el('details');technicalTarget.append(el('summary','Technische Zielzuordnung'),directoryUserBox,directoryProfileBox,technical,ownRow,ownBox,directoryNote,el('p',t.targetInfo,'gr-ma022-hint'));
 const subjectSelect=el('select'),subjectLabel=el('label',say('GR-Profil auswählen','Choose GR profile'));subjectSelect.setAttribute('aria-label',say('GR-Profil auswählen','Choose GR profile'));subjectLabel.append(subjectSelect);
 const activeInfo=el('p',say('Aktives GewitterRadar-Profil: ','Active GewitterRadar profile: ')+(owner._settingsVault?.profile?.name||say('Aktuelles Profil','Current profile')),'gr-ma022-hint');
 target.replaceChildren(el('h3',say('Profil & Aktionen','Profile & actions')),activeInfo,subjectLabel,el('p',say('Die Liste zeigt die aktuellen Standortzugriffe dieses Profils. Übernehmen ergänzt die markierten Standorte.','The list shows the current location access of this profile. Apply adds the marked locations.'),'gr-ma022-hint'));
 const originalPlaces=[...places];
 let subjects=[],subjectLoading=false,subjectSequence=0,verifiedInventory=false,inventoryRead=false,profileCursor=null;
 async function loadProfileAccess(next=false,reset=false){
  if(typeof listProfileAccess!=='function'||!subjects[Number(subjectSelect.value)]||!permitted())return;
  const row=subjects[Number(subjectSelect.value)],sequence=++subjectSequence;subjectLoading=true;verifiedInventory=false;inventoryRead=false;if(reset){picked.clear();places=[];}if(!next)profileCursor=null;user.value=row.user;profile.value=row.profile;render();
  try{const response=await listProfileAccess(row.user,row.profile,filter.value,next?profileCursor:null);if(!overlay.isConnected||!permitted()||sequence!==subjectSequence)return;const retained=places.filter(p=>picked.has(p.uid));places=[...new Map([...(next?places:[]),...retained,...response.places].map(p=>[p.uid,p])).values()].sort((a,b)=>String(a.name).localeCompare(String(b.name)));allowedIds.clear();for(const place of places){allowedIds.add(place.uid);if(place.linked_to_profile)picked.delete(place.uid);}profileCursor=response.next_cursor||null;moreProfiles.hidden=!profileCursor;inventoryRead=true;verifiedInventory=response.cutover_verified===true;directoryNote.textContent=response.truncated?say('Weitere Standorte mit „Weitere Standorte laden“ oder über die Suche anzeigen.','Show more locations with "Load more locations" or the search.'):'';}
  catch{if(overlay.isConnected)setStatus(say('Standortfreigaben konnten nicht bestätigt werden. Bitte erneut laden.','The location shares could not be confirmed. Please reload.'),true);}
  finally{if(sequence===subjectSequence){subjectLoading=false;if(overlay.isConnected)render();}}
 }
 subjectSelect.addEventListener('change',()=>{clearTimeout(searchTimer);void loadProfileAccess(false,true);});
 async function loadSubjects(){
  if(!admin){subjects=(owner._settingsVault?.profiles||[]).map(p=>({user:owner._hass?.user?.id,profile:p.id,label:p.name||'GR-Profil'}));}
  else{try{const users=await listShareTargets(null);for(const entry of users){const profiles=await listShareTargets(entry.id);if(!overlay.isConnected||!permitted())return;for(const p of profiles)subjects.push({user:entry.id,profile:p.id,label:(p.name||'GR-Profil')+' ('+(entry.name||'Home Assistant')+')'});}}catch{if(overlay.isConnected)setStatus(say('Profilverzeichnis nicht verfügbar. Erweiterte Verwaltung prüfen.','Profile directory not available. Check the advanced management.'),true);}}
  if(!overlay.isConnected||!permitted())return;
  const totals=new Map(),counts=new Map();for(const item of subjects)totals.set(item.label,(totals.get(item.label)||0)+1);
  subjectSelect.replaceChildren();for(const [index,item] of subjects.entries()){counts.set(item.label,(counts.get(item.label)||0)+1);subjectSelect.append(option(String(index),item.label+(totals.get(item.label)>1?' · '+counts.get(item.label):'')));}
  const own=subjects.findIndex(item=>item.user===owner._hass?.user?.id&&item.profile===owner._settingsVault?.profile?.id);if(own>=0)subjectSelect.value=String(own);const restored=subjects.findIndex(item=>item.user+'|'+item.profile===savedView?.subject);if(restored>=0)subjectSelect.value=String(restored);await loadProfileAccess();list.scrollTop=savedView?.scroll||0;
 }

 const adminSelected=new Map();
 let adminRows=[],adminCursor=null,adminLoading=false,adminCutoverVerified=false,adminReloadPending=false;
 const adminSection=el("section",null,"gr-ma022-card gr-ma022-admin");
 const adminHeading=el("h3",t.adminTitle),adminHint=el("p",t.adminHint,"gr-ma022-hint");
 const adminSearch=el("input");adminSearch.type="search";adminSearch.placeholder=t.filter;
 adminSearch.setAttribute("aria-label",t.adminTitle);
 const adminToolbar=el("div",null,"gr-ma022-row");
 const adminReload=button(t.adminRefresh,()=>void loadAdminPlaces());
 const adminAll=button(t.selectVisible,()=>{
  for(const entry of adminRows)if(!entry.linked_to_current)adminSelected.set(entry.location_id,entry);
  renderAdmin();
 });
 const adminClear=button(t.clear,()=>{adminSelected.clear();renderAdmin()});
 adminToolbar.append(adminReload,adminAll,adminClear);
 const adminList=el("div",null,"gr-ma022-place-list");
 const adminMore=button(t.adminMore,()=>void loadAdminPlaces(true));
 const adminGrantButton=button(t.adminGrant,()=>void grantAdminPlaces());
 adminGrantButton.dataset.danger="true";
 adminSection.append(adminHeading,adminHint,adminSearch,adminToolbar,adminList,adminMore,adminGrantButton);
 adminSection.hidden=!admin;
 adminSearch.addEventListener("input",()=>{
   // Searching never changes granted identities or silently selects places.
   adminSelected.clear();void loadAdminPlaces();
 });
 function renderAdmin(){
   adminList.replaceChildren();
   for(const item of adminRows){
     const label=el("label",null,"gr-ma022-place");
     const checkbox=el("input");checkbox.type="checkbox";
     checkbox.checked=adminSelected.has(item.location_id);
     checkbox.disabled=adminLoading||busy||item.linked_to_current;
     checkbox.addEventListener("change",()=>{
       if(checkbox.checked)adminSelected.set(item.location_id,item);
       else adminSelected.delete(item.location_id);
       renderAdmin();
     });
     const title=el("span");title.append(el("strong",item.name),el("small",
       item.link_count+" "+t.adminLinks+" · "+(item.linked_to_current?t.adminLinked:t.adminUnlinked)));
     label.append(checkbox,title);adminList.append(label);
   }
   if(!adminRows.length)adminList.append(el("p",t.adminEmpty,"gr-ma022-hint"));
   adminGrantButton.disabled=busy||adminLoading||!adminCutoverVerified||!adminSelected.size;
   adminMore.hidden=!adminCursor;
   adminMore.disabled=busy||adminLoading;
   adminReload.disabled=busy||adminLoading;
 }
 async function loadAdminPlaces(next=false){
   if(!admin||!permitted()||typeof listAdminPlaces!=="function")return;
   if(adminLoading){if(!next)adminReloadPending=true;return;}
   adminLoading=true;
   const cursor=next?adminCursor:null;
   if(!next){adminSelected.clear();adminRows=[];adminCursor=null;adminCutoverVerified=false;}
   renderAdmin();
   try{
     const response=await listAdminPlaces(adminSearch.value,cursor);
     if(!overlay.isConnected||!permitted())return;
     adminRows=next?[...adminRows,...response.places]:response.places;
     adminCursor=response.next_cursor;
     adminCutoverVerified=response.cutover_verified===true;
     adminHint.textContent=(adminCutoverVerified?t.adminHint:t.adminPending)+" · "+adminRows.length+" "+t.adminLoaded;
   }catch(error){if(overlay.isConnected)setStatus(message(error,t),true);}
   finally{
     adminLoading=false;
     if(overlay.isConnected){
       renderAdmin();
       if(adminReloadPending){adminReloadPending=false;void loadAdminPlaces();}
     }
   }
 }
 async function grantAdminPlaces(){
   if(!admin||busy||!permitted()||!adminCutoverVerified||!adminSelected.size||typeof adminGrant!=="function")return;
   let targetId;
   try{targetId=ma022Target(user.value,profile.value);}catch{return setStatus(t.invalidTarget,true);}
   const chosen=[...adminSelected.values()];
   const targetLabel=(directoryUsers.find(x=>x.id===targetId.user)?.name||'Home Assistant')+
     " / "+(directoryProfile.selectedOptions?.[0]?.textContent||'GR-Profil');
   const question=t.adminConfirm+"\n"+chosen.map(x=>x.name).join(", ").slice(0,480)+"\n"+targetLabel;
   if(!globalThis.confirm?.(question))return;
   setBusy(true);adminGrantButton.disabled=true;setStatus(t.busy);
   const successes=[],failures=[];
   for(const item of chosen){
     if(!permitted()||!overlay.isConnected){closeOverlay();return;}
     try{
       await adminGrant(item.location_id,targetId.user,targetId.profile,item.revision,makeRequestId());
       successes.push(item.location_id);adminSelected.delete(item.location_id);
     }catch(error){failures.push(item.name+": "+message(error,t));}
   }
   setBusy(false);
   setStatus(successes.length+" "+t.success+" · "+failures.length+" "+t.failure+
     (failures.length?"\n"+failures.join("\n").slice(0,850):"\n"+t.adminDone),!!failures.length);
   await loadAdminPlaces();
   if(successes.length&&targetId.user===String(owner._hass?.user?.id||"")&&
      targetId.profile===String(owner._settingsVault?.profile?.id||"")){
     try{await refresh?.();}catch{/* caller may refresh on next open */}
   }
 }

 const prefsBox=el("section",null,"gr-ma022-card");prefsBox.append(el("h3",t.prefs));
 const prefsRow=el("div",null,"gr-ma022-row");
 const linksBtn=button(t.check,()=>void loadLinks()),prefBtn=button(t.load,()=>void loadPrefs());
 prefsRow.append(linksBtn,prefBtn);
 const prefsContent=el("div",t.one,"gr-ma022-pref");prefsBox.append(prefsRow,prefsContent);
 right.append(target);grid.append(right,left);const advancedPlaces=el('details');advancedPlaces.append(el('summary',say('Standorte des aktiven Profils für erweiterte Aktionen auswählen','Select locations of the active profile for advanced actions')));
 for(const place of originalPlaces){const label=el('label'),check=el('input');check.type='checkbox';check.onchange=()=>{if(!places.some(p=>p.uid===place.uid)){places.push(place);allowedIds.add(place.uid);}if(check.checked)picked.add(place.uid);else picked.delete(place.uid);render();};label.append(check,el('span',place.name||place.summary||say('Standort','Location')));advancedPlaces.append(label);}
 advancedPane.append(adminSection,technicalTarget,advancedPlaces,prefsBox);scroll.append(grid,copyPane,advancedPane);
 const foot=el("footer",null,"gr-ma022-foot"),status=el("div",null,"gr-ma022-status");
 status.setAttribute("role","status");status.setAttribute("aria-live","polite");
 const footBtns=el("div",null,"gr-ma022-row"),shareBtn=button(t.share,()=>void applyPrimary());
 const transferBtn=button(t.transfer,()=>void execute(true));transferBtn.dataset.danger="true";
 shareBtn.textContent=say('Standortfreigaben übernehmen','Apply location shares');shareBtn.onclick=null;
 const transferHelp=el('p',say('Übertragen entfernt den Zugriff des bisherigen Profils. Diese erweiterte Aktion nur nach Prüfung verwenden.','Transferring removes the access of the previous profile. Use this advanced action only after checking.'),'gr-ma022-hint');advancedPane.append(transferHelp,transferBtn);
 footBtns.append(shareBtn);foot.append(status,footBtns);
 panel.append(head,tabs,scroll,foot);overlay.append(el("style",CSS+ADMIN_STYLE+"\n/* GR-038 CLOSE START */\n:is(button.settings-close-premium,button.settings-close,button.about-close,button.gr-premium-action[data-premium-action=\"close\"],button.gr-module-close,button.gr-ma-close,button.gr-ma-detail-x,button.gr-ma-topic-close,button.gr-ma022-close,button.close-premium,button.ma-round-close,.gr-ma-wizard button.close,.gr-ma-cleanup button.ma-close,#gr-weather-source-popup button.close,button.compass-picker-close,button.medallion-picker-close,button.compass-calibration-quick-close,button#compass-calibration-close,button#medallion-calibration-close,button.gr-first-close,button.gr-pro-close,button.help-close,button.project-hub-close-premium,button.release-history-close,button.we-diagnostic-close,button.weather-display-close,button.weather-synoptic-close,button.v407-location-search-close,button.gr-moon-close,button.lh-platinum-close),:is(button.settings-close-premium,button.settings-close,button.about-close,button.gr-premium-action[data-premium-action=\"close\"],button.gr-module-close,button.gr-ma-close,button.gr-ma-detail-x,button.gr-ma-topic-close,button.gr-ma022-close,button.close-premium,button.ma-round-close,.gr-ma-wizard button.close,.gr-ma-cleanup button.ma-close,#gr-weather-source-popup button.close,button.compass-picker-close,button.medallion-picker-close,button.compass-calibration-quick-close,button#compass-calibration-close,button#medallion-calibration-close,button.gr-first-close,button.gr-pro-close,button.help-close,button.project-hub-close-premium,button.release-history-close,button.we-diagnostic-close,button.weather-display-close,button.weather-synoptic-close,button.v407-location-search-close,button.gr-moon-close,button.lh-platinum-close):is(:hover,:active,:focus,:focus-visible,:disabled,[data-ma-tapped],[data-gr-pressed]){border:0!important;outline:0!important;outline-offset:0!important;box-shadow:none!important;background:transparent!important;background-image:none!important;appearance:none!important;-webkit-appearance:none!important;-webkit-tap-highlight-color:transparent!important}\n:is(button.settings-close-premium,button.settings-close,button.about-close,button.gr-premium-action[data-premium-action=\"close\"],button.gr-module-close,button.gr-ma-close,button.gr-ma-detail-x,button.gr-ma-topic-close,button.gr-ma022-close,button.close-premium,button.ma-round-close,.gr-ma-wizard button.close,.gr-ma-cleanup button.ma-close,#gr-weather-source-popup button.close,button.compass-picker-close,button.medallion-picker-close,button.compass-calibration-quick-close,button#compass-calibration-close,button#medallion-calibration-close,button.gr-first-close,button.gr-pro-close,button.help-close,button.project-hub-close-premium,button.release-history-close,button.we-diagnostic-close,button.weather-display-close,button.weather-synoptic-close,button.v407-location-search-close,button.gr-moon-close,button.lh-platinum-close)>:is(img,span,svg){border:0!important;outline:0!important;box-shadow:none!important}\n:is(button.settings-close-premium,button.settings-close,button.about-close,button.gr-premium-action[data-premium-action=\"close\"],button.gr-module-close,button.gr-ma-close,button.gr-ma-detail-x,button.gr-ma-topic-close,button.gr-ma022-close,button.close-premium,button.ma-round-close,.gr-ma-wizard button.close,.gr-ma-cleanup button.ma-close,#gr-weather-source-popup button.close,button.compass-picker-close,button.medallion-picker-close,button.compass-calibration-quick-close,button#compass-calibration-close,button#medallion-calibration-close,button.gr-first-close,button.gr-pro-close,button.help-close,button.project-hub-close-premium,button.release-history-close,button.we-diagnostic-close,button.weather-display-close,button.weather-synoptic-close,button.v407-location-search-close,button.gr-moon-close,button.lh-platinum-close):focus-visible{filter:brightness(1.4) saturate(.8)!important}\n:is(button.settings-close-premium,button.gr-premium-action[data-premium-action=\"close\"],button.gr-ma-topic-close,button.close-premium):hover{filter:brightness(1.15)}\n/* GR-038 CLOSE END */\n"),panel);
 const redesign=el('style');redesign.textContent=`
 .gr-ma022-panel{width:min(1050px,calc(100vw - 28px))!important;height:min(760px,calc(100dvh - 28px));max-height:calc(100dvh - 28px)!important;background:linear-gradient(150deg,#102533,#07131d)!important;font:13px/1.45 system-ui!important}.gr-ma022-head{padding:14px 18px!important}.gr-ma022-head strong{font:750 20px system-ui!important;color:#eff6fc!important}.gr-ma022-head small{display:none}.gr-ma022-scroll{display:flex;flex-direction:column;padding:12px 16px!important;overflow:hidden!important;min-height:0;flex:1}.gr-ma022-scroll>p:first-child{display:none}.gr-ma041-tabs{display:flex;flex-wrap:wrap;gap:7px;flex-shrink:0;margin-bottom:12px}.gr-ma022-panel button:not(.gr-ma022-close):not(.gr-ma-topic-close){background:#112c3e!important;border:1px solid #466679!important;border-radius:9px!important;box-shadow:none!important;min-height:40px!important;padding:7px 12px!important;font:13px system-ui!important;color:#dfedf7!important}.gr-ma022-panel button[aria-pressed=true]{background:#164769!important;border-color:#32aaf4!important}.gr-ma022-grid{grid-template-columns:minmax(220px,.8fr) minmax(300px,1.2fr)!important;gap:14px!important;min-height:0;flex:1;overflow:hidden}.gr-ma022-grid>section,.gr-ma022-grid>div{min-height:0}.gr-ma022-grid>section{display:flex;flex-direction:column}.gr-ma022-place-list{min-height:0;max-height:none!important;flex:1;overflow:auto}.gr-ma022-card{background:#0b1e2b!important;border:1px solid #38536388!important;border-radius:12px!important}.gr-ma022-card h3{font:700 15px system-ui!important;background:#122b3a!important;color:#dcecf6!important;padding:12px!important}.gr-ma022-place{background:transparent!important;border-bottom:1px solid #2d4655!important;padding:10px!important}.gr-ma022-panel :is(input[type=search],input[type=text],select){background:#081a26!important;color:#dfedf7!important;border:1px solid #45677b!important;border-radius:9px;min-height:40px}.gr-ma022-foot{flex-shrink:0;padding:10px 16px!important;background:#091b28!important}.gr-ma022-panel [hidden]{display:none!important}.gr-ma022-scroll>section:not([hidden]){overflow:auto;min-height:0}.gr-ma022-scroll>section.gr-ma039-panel{border:0!important;box-shadow:none!important}.gr-ma022-panel .gr-ma039-body{padding:8px 4px}.gr-ma022-panel .gr-ma039-panel footer{padding:10px 4px}.gr-ma022-panel label select{width:100%;box-sizing:border-box}.gr-ma022-panel .gr-ma039-body label{display:block;margin:10px 0}.gr-ma022-panel .gr-ma039-body label small{display:block;color:#a7bdcd}.gr-ma022-panel .gr-ma039-body select{display:block;width:100%;margin-top:7px}.gr-ma022-panel .gr-ma039-panel footer{display:flex;gap:8px;flex-wrap:wrap}.gr-ma022-panel input[type=checkbox]{accent-color:#56b6ef}.gr-ma022-card>p{padding:0 12px}.gr-ma022-card>label{display:block;padding:8px 12px}
 @media(max-width:650px){.gr-ma022-grid{grid-template-columns:1fr!important;grid-template-rows:auto minmax(180px,1fr)}.gr-ma022-grid>div .gr-ma022-card>p{display:none}.gr-ma022-grid>div .gr-ma022-card h3{display:none}.gr-ma022-grid>div .gr-ma022-card{padding:0}.gr-ma022-scroll{padding:8px!important}.gr-ma022-panel{width:calc(100vw - 12px)!important;height:calc(100dvh - 12px)!important;max-height:calc(100dvh - 12px)!important}.gr-ma041-tabs{gap:4px}}
 @media(max-height:500px){.gr-ma022-grid{display:block;overflow:auto}.gr-ma022-grid>.gr-ma022-card{margin-top:8px}.gr-ma022-grid .gr-ma022-place-list{flex:none;overflow:visible}.gr-ma022-head{padding:6px 12px!important}.gr-ma022-scroll{padding:6px 10px!important}.gr-ma041-tabs{margin-bottom:5px}.gr-ma022-foot{padding:6px 10px!important}.gr-ma022-status{max-height:42px}}
 `+MA_PREMIUM_FRAME_STYLES+MA_PROFILE_CHEVRON_STYLES+MA_METAL_CONTROLS_STYLES+`
 .gr-ma041-tabs{padding:9px 16px 0;margin:0}.gr-ma-tab-short{display:none}
 @media(max-width:600px){
 .gr-ma022-overlay{padding:max(6px,env(safe-area-inset-top),var(--gr-safe-top,0px)) 6px max(6px,env(safe-area-inset-bottom),var(--gr-safe-bottom,0px))!important;box-sizing:border-box}.gr-ma022-panel{width:100%!important;height:100%!important;max-height:100%!important;min-height:0}
 .gr-ma022-panel .gr-ma041-tabs{display:flex;flex-wrap:nowrap;gap:5px;padding:6px 8px 0;margin:0}.gr-ma022-panel .gr-ma041-tabs button{flex:1;min-width:0;white-space:nowrap;min-height:38px!important;padding:5px!important;font-size:12px!important}.gr-ma-tab-full{display:none}.gr-ma-tab-short{display:inline}
 .gr-ma022-grid{grid-template-rows:auto minmax(0,1fr);gap:7px!important}.gr-ma022-place-list{overscroll-behavior:contain}.gr-ma022-card h3{padding:7px 10px!important}.gr-ma022-card>p{margin:5px 0;font-size:11px}.gr-ma022-place{padding:7px!important}.gr-ma022-foot{padding:6px 8px max(6px,env(safe-area-inset-bottom))!important}.gr-ma022-foot .gr-ma022-row{margin:0}.gr-ma022-foot button{width:100%}.gr-ma022-status:empty{display:none}.gr-ma022-status{max-height:44px;overflow:auto}
 }

.gr-ma022-head{display:grid!important;grid-template-columns:minmax(0,1fr) 44px;gap:3px 12px!important;padding:10px 18px 5px!important}.gr-ma022-panel .gr-ma022-head>button.gr-ma042-profile-back{grid-column:1/-1;justify-self:start;display:flex;align-items:center;gap:11px;min-height:34px!important;padding:3px 4px!important;background:transparent!important;border:0!important;box-shadow:none!important;font-weight:700!important;color:#eed08a!important}.gr-ma022-panel .gr-ma042-profile-back:disabled{opacity:.42;cursor:default}.gr-ma022-head .gr-ma042-profile-back>.release-history-future-chevron{transform:rotate(135deg);width:10px;height:10px;margin:0}
`;overlay.append(redesign);
 const disposeChevrons=observePremiumChevrons(panel);
 const lifetime=new AbortController();const releaseLayer=mountLocationLayer(owner,overlay,{anchor:returnFocus});bindMobileViewport(overlay,{signal:lifetime.signal});
 const selectedPlace=()=>{if(!permitted()||picked.size!==1)throw Error(t.one);
  const x=places.find(p=>p.uid===[...picked][0]);if(!x)throw Error(t.one);return x};
 const setBusy=value=>{
  busy=value;for(const control of [subjectSelect,filter,shareTab,copyTab,advancedTab,exit,back])control.disabled=value;
  for(const x of [all,clear,linksBtn,prefBtn])x.disabled=value||mode!=="db_active";
  for(const x of [ownBtn,user,profile,ownSelect,directoryUser,directoryProfile])
    x.disabled=value||!permitted();
  if(admin){
    for(const x of [adminSearch,adminAll,adminClear,adminReload])x.disabled=value;
    renderAdmin();
  }
  for(const x of list.querySelectorAll("input"))x.disabled=value||mode!=="db_active";
 };
 function render(){
  list.replaceChildren();const shown=subjectLoading?[]:ma022Choices(places,filter.value,picked);
  for(const p of shown){
   const label=el("label",null,"gr-ma022-place"),box=el("input");
   box.type="checkbox";box.checked=p.linked_to_profile===true||picked.has(p.uid);box.disabled=busy||subjectLoading||p.linked_to_profile===true||p.can_grant===false||(mode!=="db_active"&&!admin);
   box.addEventListener("change",()=>{if(box.checked)picked.add(p.uid);else picked.delete(p.uid);render()});
   const content=el("span");content.append(el("strong",p.name||p.summary||say("Standort",'Location')));
   content.append(el("small",(p.linked_to_profile===true?"Zugriff vorhanden":say("Noch nicht freigegeben",'Not shared yet'))));
   label.append(box,content);list.append(label);
  }if(!shown.length)list.append(el("p",subjectLoading?t.busy:t.none,"gr-ma022-hint"));
  count.textContent=picked.size+" "+t.selected;
  for(const x of [linksBtn,prefBtn])x.disabled=busy||mode!=="db_active"||picked.size!==1;
  shareBtn.disabled=subjectLoading||!inventoryRead||(admin&&!verifiedInventory)||busy||(mode!=="db_active"&&!admin)||!picked.size;transferBtn.disabled=busy||mode!=="db_active"||!picked.size;
  if(prefLocation&&!picked.has(prefLocation)){pref=null;prefLocation=null;prefsContent.replaceChildren(el("p",t.one))}
 }
 async function applyPrimary(){
  if(busy||subjectLoading||!permitted()||!picked.size)return;
  if(!admin){const target=subjects[Number(subjectSelect.value)];if(!target)return;user.value=target.user;profile.value=target.profile;await execute(false);return;}
  if(!verifiedInventory||typeof adminGrant!=='function')return;
  const subject=subjects[Number(subjectSelect.value)];if(!subject)return;
  const chosen=places.filter(p=>picked.has(p.uid)&&!p.linked_to_profile);if(!chosen.length)return;
  const approved=await new Promise(resolve=>{
   const confirmation=premiumDialog(owner,say('Standortfreigaben bestätigen','Confirm location shares'),{anchor:shareBtn,valid:verifyContext,onClose:()=>resolve(false)});
   confirmation.body.append(el('p',say('Die folgenden Standorte für ','Add the following locations for ')+subject.label+say(' ergänzen:',':')),el('p',chosen.map(p=>p.name).join(', ')));
   confirmation.footer.append(button('Abbrechen',()=>confirmation.close()),button(say('Freigaben ergänzen','Add shares'),()=>{resolve(verifyContext()===true);confirmation.close();}));
  });
  if(!approved||!permitted()||!overlay.isConnected)return;
  setBusy(true);let done=0,failed=0;for(const place of chosen){if(!permitted()||!overlay.isConnected)break;try{await adminGrant(place.uid,subject.user,subject.profile,place.revision,makeRequestId());done++;picked.delete(place.uid);}catch{failed++;}}
  setBusy(false);setStatus(subject.label+': '+done+say(' Freigaben ergänzt · ',' shares added · ')+failed+say(' nicht übernommen',' not applied'),failed>0);await loadProfileAccess();try{await refresh?.();}catch{setStatus(done+say(' Freigaben bestätigt · ',' shares confirmed · ')+failed+say(' nicht übernommen. Standortansicht bitte erneut laden.',' not applied. Please reload the location view.'),true);}if(overlay.isConnected&&permitted())subjectSelect.focus({preventScroll:true});
 }
 async function loadLinks(){
  let place;try{place=selectedPlace()}catch(e){setStatus(e.message,true);return}
  setBusy(true);setStatus(t.busy);const n=++seq;
  try{const response=await listLinks(place.uid);
   if(permitted()&&overlay.isConnected&&n===seq)
    setStatus(t.own+": ✓ · "+t.links+": "+response.shared_link_count);
  }catch(e){setStatus(message(e,t),true)}finally{setBusy(false);render()}
 }
 async function loadPrefs(){
  let place;try{place=selectedPlace()}catch(e){setStatus(e.message,true);return}
  if(typeof getPreferences!=="function"||typeof updatePreferences!=="function")return setStatus(t.unavailable,true);
  setBusy(true);setStatus(t.busy);const n=++seq;
  try{const loaded=await getPreferences(place.uid);
   if(permitted()&&overlay.isConnected&&n===seq){pref=loaded;prefLocation=place.uid;renderPrefs();setStatus(t.prefs+": "+(place.name||place.summary))}
  }catch(e){setStatus(message(e,t),true)}finally{setBusy(false);render()}
 }
 function renderPrefs(){
  prefsContent.replaceChildren();
  if(!pref||!prefLocation){prefsContent.append(el("p",t.one));return}
  prefsContent.append(el("p",t.disclaimer));
  const controls={};
  for(const [key,label] of [["push_enabled",t.push],["critical_enabled",t.critical],["closure_enabled",t.closure],["status_push",t.statusPush]]){
   const row=el("label"),box=el("input");box.type="checkbox";box.checked=pref[key]===true||pref[key]===1;
   row.append(box,el("span",label));controls[key]=box;prefsContent.append(row);
  }
  const quiet=el("select");for(let x=15;x<=60;x+=5){const o=el("option",x);o.value=String(x);quiet.append(o)}
  quiet.value=String(pref.quiet_minutes||15);prefsContent.append(el("p",t.quiet),quiet);
  const eventMode=el("select");for(const [v,label] of [["both",t.both],["strikes",t.strikes],["storm",t.storm]]){
   const o=el("option",label);o.value=v;eventMode.append(o);
  }eventMode.value=pref.notification_mode||"both";prefsContent.append(el("p",t.mode),eventMode);
  const saveBtn=button(t.save,async()=>{
   if(busy||!pref||!permitted())return;
   const link=pref.link_id,revision=pref.revision;
   const patch=Object.fromEntries(Object.entries(controls).map(([k,input])=>[k,input.checked?1:0]));
   patch.quiet_minutes=Number(quiet.value);patch.notification_mode=eventMode.value;
   setBusy(true);saveBtn.disabled=true;setStatus(t.busy);
   try{const result=await updatePreferences(link,patch,revision,makeRequestId());
    if(permitted()&&overlay.isConnected&&pref?.link_id===link){pref=result;setStatus(t.saved);renderPrefs()}
   }catch(e){setStatus(message(e,t),true)}finally{setBusy(false);render()}
  });prefsContent.append(saveBtn);
 }
 async function execute(transfer){
  if(busy||mode!=="db_active"||!permitted()||!picked.size||typeof shareLocation!=="function")return setStatus(t.missing,true);
  let target;try{target=ma022Target(user.value,profile.value)}catch{return setStatus(t.invalidTarget,true)}
  if(target.user===String(owner._hass?.user?.id||"")&&target.profile===String(owner._settingsVault?.profile?.id||""))
    return setStatus(t.same,true);
  const chosen=places.filter(p=>picked.has(p.uid)&&UUID.test(p.uid));
  const namedTarget=subjects.find(item=>item.user===target.user&&item.profile===target.profile)?.label||
   ((directoryUsers.find(item=>item.id===target.user)?.name||'Home Assistant')+' / '+(directoryProfile.selectedOptions?.[0]?.textContent||'GewitterRadar-Profil'));
  const action=(transfer?t.confirmTransfer:t.confirmShare)+"\n"+chosen.map(p=>p.name||p.summary||say("Standort",'Location')).join(", ").slice(0,480)+"\n"+namedTarget;
  if(!globalThis.confirm?.(action))return;
  setBusy(true);setStatus(t.busy);const successes=[],failures=[];
  for(const p of chosen){
   if(!permitted()||!overlay.isConnected){closeOverlay();return}
   try{await shareLocation(p.uid,target.user,target.profile,p.revision,makeRequestId(),{transfer});
    if(!permitted())throw Error("MA_PROFILE_CHANGED");
    successes.push(p.uid);picked.delete(p.uid);
   }catch(e){failures.push((p.name||p.uid)+": "+message(e,t))}
  }
  if(successes.length&&typeof refresh==="function"){
   try{
    const updated=await refresh();
    if(!permitted()||!overlay.isConnected){closeOverlay();return}
    if(updated?.mode!=="db_active"||!Array.isArray(updated.places)||
       !Array.isArray(updated.removed))throw Error("MA_INVALID_REFRESH");
    const fresh=[...updated.places,...updated.removed]
      .filter(p=>allowedIds.has(p.uid));
    const retained=new Set(fresh.map(p=>p.uid));
    places=fresh;
    for(const id of picked)if(!retained.has(id))picked.delete(id);
   }catch{failures.push(t.conflict)}
  }
  setStatus(successes.length+" "+t.success+" · "+failures.length+" "+t.failure+"\n"+
    (failures.length?t.partial+"\n"+failures.join("\n").slice(0,1000):t.done),failures.length>0);
  setBusy(false);render();
 }
 let searchTimer=null;filter.addEventListener("input",()=>{render();clearTimeout(searchTimer);searchTimer=setTimeout(()=>void loadProfileAccess(),220);});
 overlay.addEventListener("click",event=>{if(event.target===overlay&&!busy)closeOverlay()});
 overlay.addEventListener("keydown",event=>{
  if(event.key==="Escape"&&!busy){event.stopPropagation();closeOverlay();}
  if(event.key==='Tab'){const controls=[...panel.querySelectorAll('button,input,select,summary,[tabindex="0"]')].filter(n=>!n.disabled&&n.getClientRects().length);const first=controls[0],last=controls.at(-1),active=owner.shadow.activeElement;if(event.shiftKey&&active===first||!event.shiftKey&&active===last){event.preventDefault();(event.shiftKey?last:first)?.focus();}event.stopPropagation();}
 });
 const onVaultChange=()=>{if(!verifyContext())closeOverlay()};
 function closeOverlay(){
  const subject=subjects[Number(subjectSelect.value)];profileViewCache.set(owner,{identity:openedIdentity,query:filter.value,subject:subject?subject.user+'|'+subject.profile:null,mode:currentMode,scroll:list.scrollTop});
  lifetime.abort();releaseLayer();copyPane.__disposeCopy?.();disposeChevrons();clearTimeout(searchTimer);owner._settingsVault?.removeEventListener?.("change",onVaultChange);
  overlay.remove();if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});
 }
 overlay.__dispose=closeOverlay;
 owner._settingsVault?.addEventListener?.("change",onVaultChange);
 syncOwnProfiles();render();
 if(mode!=="db_active")setStatus(admin?t.adminHint:t.pending,!admin);
 switchMode(savedView?.mode||'share');void loadSubjects();
 filter.focus({preventScroll:true});return overlay;
}
