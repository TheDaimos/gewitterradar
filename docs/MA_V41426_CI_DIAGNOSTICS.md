# MA V4.14.29 CI regression diagnostics

Branch: feature/v4.14-monitored-areas
Workflow: ma-v41426-dev-build-sync.yml
These are test results, not operator database data.

~~~
  ' targetUser:"Ziel: HA-Benutzer-ID",targetProfile:"Ziel: Vault-Profil-ID",userPick:"HA-Benutzer auswählen",profilePick:"Vault-Profil auswählen",directoryWait:"Benutzer werden geladen …",directoryFallback:"Benutzerverzeichnis nicht verfügbar – manuelle IDs verwenden.",noProfiles:"Keine aktiven Vault-Profile für diesen Benutzer",\n' +
  ' myAccount:"Eigenes HA-Konto",ownProfiles:"Eigenes Vault-Profil wählen",\n' +
  ' targetInfo:"Administratoren können Benutzer und ihre aktiven Vault-Profile auswählen. Ohne Verzeichniszugriff sind manuelle IDs erforderlich.",\n' +
  ' adminTitle:"SQLite-Standorte · Admin-Zuweisung",adminHint:"Zentrale verifizierte SQLite-Orte, auch ohne Verknüpfung zu diesem Profil. Freigabe nur nach Bestätigung.",adminRefresh:"SQL-Liste laden",adminMore:"Weitere Standorte",adminGrant:"Markierte Orte dem Zielprofil freigeben",adminConfirm:"Die ausgewählten SQL-Standorte wirklich für das Zielprofil freigeben?",adminLinks:"Verknüpfungen",adminLinked:"Bereits diesem Profil zugeordnet",adminUnlinked:"Noch nicht diesem Profil zugeordnet",adminEmpty:"Keine verifizierten Standorte gefunden",adminLoaded:"geladene Standorte",adminDone:"Freigaben bestätigt · Ansicht zum Prüfen neu laden.",\n' +
  ' share:"Auswahl freigeben",transfer:"Auswahl übertragen",\n' +
  ' confirmShare:"Ausgewählte Standorte wirklich freigeben?",\n' +
  ' confirmTransfer:"Ausgewählte Standorte übertragen? Der Zugriff dieses Vault-Profils wird dadurch entfernt.",\n' +
  ' missing:"Bitte Standorte auswählen.",invalidTarget:"Ungültige Benutzer-/Profil-ID.",\n' +
  ' same:"Quell- und Zielprofil dürfen nicht identisch sein.",\n' +
  ' success:"erfolgreich",failure:"fehlgeschlagen",done:"Von Home Assistant bestätigt.",\n' +
  ' partial:"Teilweise erfolgreich – bitte aktualisieren und Fehler prüfen; erfolgreiche Freigaben bleiben bestehen.",\n' +
  ' busy:"Übertrage mit HA-Bestätigung …",check:"Verknüpfungen prüfen",own:"Eigene Verknüpfung",\n' +
  ' links:"verbundene Profile",prefs:"Persönliche Vorgaben",load:"Vorgaben für einen Ort laden",\n' +
  ' one:"Bitte genau einen Standort wählen.",save:"Vorgaben speichern",\n' +
  ' disclaimer:"Nur die Einstellungen werden gespeichert. Die automatische Benachrichtigung ist noch nicht aktiv.",\n' +
  ' push:"Push vorbereiten",critical:"Kritische Hinweise vorbereiten",closure:"Entwarnung vorbereiten",\n' +
  ' statusPush:"Statusmeldungen vorbereiten",quiet:"Ruhezeit (Minuten)",mode:"Ereignistyp",\n' +
  ' both:"Blitze und Gewitter",strikes:"Blitze",storm:"Gewitter",\n' +
  ' saved:"Einstellungen von Home Assistant bestätigt",profileError:"Zielprofil nicht verifiziert.",\n' +
  ' conflict:"Standortdaten wurden geändert. Bitte neu laden.",failed:"Aktion fehlgeschlagen",\n' +
  ' unavailable:"Freigabeverwaltung noch nicht verfügbar."},\n' +
  ' en:{title:"Profiles & sharing",subtitle:"Monitored Areas · MA-022",close:"Close",\n' +
  ' note:"Sharing is only available after verified SQLite cutover. Local To-do stays untouched.",\n' +
  ' pending:"SQLite is not active – sharing and transfer are disabled.",\n' +
  ' filter:"Filter locations",selectVisible:"Select visible",clear:"Clear selection",\n' +
  ' selected:"selected",none:"No matching locations",active:"Active",archived:"Archived",\n' +
  ' targetUser:"Target HA user ID",targetProfile:"Target Vault profile ID",userPick:"Choose HA user",profilePick:"Choose Vault profile",directoryWait:"Loading users …",directoryFallback:"User directory unavailable – enter IDs manually.",noProfiles:"No active Vault profiles for this user",\n' +
  ' myAccount:"My HA account",ownProfiles:"Choose my Vault profile",\n' +
  ` targetInfo:"Other users' profiles remain private. Enter the HA user ID and 32-character Vault profile ID.",\n` +
  ' adminTitle:"SQLite locations · Admin assignment",adminHint:"Verified central SQLite locations, including those not linked to this profile. Explicit approval required.",adminRefresh:"Load SQL locations",adminMore:"More locations",adminGrant:"Grant selected locations to target profile",adminConfirm:"Grant these SQLite locations to the selected profile?",adminLinks:"links",adminLinked:"Already linked to this profile",adminUnlinked:"Not linked to this profile",adminEmpty:"No verified locations found",adminLoaded:"locations loaded",adminDone:"Grants confirmed · reload the view to verify.",\n' +
  ' share:"Share selection",transfer:"Transfer selection",\n' +
  ' confirmShare:"Really share the selected locations?",\n' +
  ' confirmTransfer:"Transfer the selected locations? Access for this Vault profile will be removed.",\n' +
  ' missing:"Select locations.",invalidTarget:"Invalid user/profile ID.",same:"Source and target must differ.",\n' +
  ' success:"successful",failure:"failed",done:"Confirmed by Home Assistant.",\n' +
  ' partial:"Partial success – refresh and check errors; successful changes remain.",\n' +
  ' busy:"Waiting for Home Assistant acknowledgements …",check:"Inspect links",own:"Own link",\n' +
  ' links:"linked profiles",prefs:"Personal preferences",load:"Load preferences for one location",\n' +
  ' one:"Select exactly one location.",save:"Save preferences",\n' +
  ' disclaimer:"Only settings are saved. Automated notifications are not yet active.",\n' +
  ' push:"Prepare push",critical:"Prepare critical alerts",closure:"Prepare all-clear",\n' +
  ' statusPush:"Prepare status updates",quiet:"Quiet time (minutes)",mode:"Event type",\n' +
  ' both:"Strikes and storms",strikes:"Strikes",storm:"Storms",\n' +
  ' saved:"Settings confirmed by Home Assistant",profileError:"Target profile not verified.",\n' +
  ' conflict:"Location changed. Refresh first.",failed:"Action failed",unavailable:"Sharing is unavailable."}\n' +
  '};\n' +
  'const ADMIN_STYLE=".gr-ma022-admin{margin:0 0 12px}.gr-ma022-admin .gr-ma022-row{padding:9px 12px}.gr-ma022-admin .gr-ma022-row button{flex:1 1 100px}.gr-ma022-admin>input{margin:10px 12px;width:calc(100% - 24px);min-height:44px;background:#0a1a26;color:#f4e8d7;border:1px solid #aa874b;border-radius:9px;padding:8px}.gr-ma022-admin>.gr-ma022-place-list{margin:0 12px 10px;max-height:230px}.gr-ma022-admin>.gr-ma022-row+div{margin:0 12px}.gr-ma022-admin>button{margin:7px 12px;min-height:44px;max-width:calc(100% - 24px);border:1px solid #b79255;border-radius:9px;background:#192f3e;color:#f8dfaf;padding:8px 13px}";\n' +
  'const CSS=".gr-ma022-overlay{position:fixed;inset:0;z-index:2147483611;padding:12px;box-sizing:border-box;display:grid;place-items:center;background:#03090ee0;backdrop-filter:blur(8px)}"+\n' +
  '".gr-ma022-panel{width:min(820px,100%);height:min(720px,78dvh);max-height:calc(100dvh - 24px);min-height:0;display:flex;flex-direction:column;overflow:hidden;border:2px solid transparent;border-radius:22px;background:linear-gradient(180deg,#172b3b,#08141e) padding-box,linear-gradient(145deg,#e3c17d,#80602d 16%,#f9e3ad 29%,#735024 45%,#ba9144 57%,#ffe5a0 74%,#614723 86%,#cba35c) border-box;box-shadow:0 30px 90px #000d;color:#eef3f6;font:14px/1.5 system-ui,sans-serif;box-sizing:border-box}"+\n' +
  '".gr-ma022-panel *{box-sizing:border-box}.gr-ma022-head,.gr-ma022-foot{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-shrink:0;padding:13px 17px;background:linear-gradient(180deg,#283641,#111e2a);border-bottom:1px solid #aa874b}.gr-ma022-foot{border-top:1px solid #aa874b;border-bottom:0}"+\n' +
  '".gr-ma022-head strong{font:24px Georgia,serif;color:#f4d8a1}.gr-ma022-head small{display:block;color:#a8bed0}.gr-ma022-close{flex:none;width:44px;height:44px;background:transparent;border:0;padding:0;cursor:pointer}.gr-ma022-close img{width:39px;height:39px;object-fit:contain;pointer-events:none}"+\n' +
  '".gr-ma022-scroll{overflow:auto;min-height:0;flex:1;padding:14px 17px;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#917449 transparent}.gr-ma022-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px}.gr-ma022-card{min-width:0;overflow:hidden;border:1px solid #aa874b88;border-radius:12px;background:linear-gradient(140deg,#1d3242,#0e1e2c)}.gr-ma022-card h3{margin:0;padding:11px 12px;color:#edcb90;font:18px Georgia,serif;border-bottom:1px solid #a68a5677}"+\n' +
  '".gr-ma022-field{padding:9px 12px;display:grid;gap:5px}.gr-ma022-field label{font-size:12px;color:#ead19d}.gr-ma022-field input,.gr-ma022-field select{width:100%;min-width:0;min-height:40px;border-radius:9px;border:1px solid #9a7a4d;background:#0a1a26;color:#f4e8d7;padding:8px}.gr-ma022-place-list{max-height:320px;overflow:auto;scrollbar-width:thin;scrollbar-color:#90774b transparent}.gr-ma022-place{display:flex;align-items:flex-start;gap:8px;padding:10px 12px;border-bottom:1px solid #9c794844;cursor:pointer}.gr-ma022-place input{width:18px;height:18px;flex:none;accent-color:#d4a75d}.gr-ma022-place small{display:block;color:#adbdc9}.gr-ma022-hint{margin:8px 12px;color:#b5c5ce;font-size:12px;overflow-wrap:anywhere}"+\n' +
  '".gr-ma022-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:9px 12px}.gr-ma022-button{border:1px solid #c9a263;border-radius:10px;'... 21014 more characters

    at file:///home/runner/work/gewitterradar/gewitterradar/tests/test_ma022_profile_sharing.mjs:22:8 {
  generatedMessage: true,
  code: 'ERR_ASSERTION',
  actual: '// MA-022: profile share/transfer UI; never mutate Local To-do or remove final links.\n' +
    'const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;\n' +
    'const PROFILE=/^[0-9a-f]{32}$/;\n' +
    'export function ma022Choices(places=[],filter="",selected=new Set()){\n' +
    ' const term=String(filter).trim().toLocaleLowerCase(),seen=new Set();\n' +
    ' return places.filter(p=>{\n' +
    '  const id=String(p?.uid||"");\n' +
    '  if(!UUID.test(id)||seen.has(id)||!Number.isInteger(p.revision)||p.revision<1)return false;\n' +
    '  seen.add(id);return !term||String(p.name||p.summary||"").toLocaleLowerCase().includes(term);\n' +
    ' }).map(p=>({...p,selected:selected.has(p.uid)}));\n' +
    '}\n' +
    'export function ma022Target(user,profile){\n' +
    ' const u=String(user||"").trim(),p=String(profile||"").trim();\n' +
    ' if(!u||u.length>128||!PROFILE.test(p))throw new TypeError("MA_INVALID_TARGET");\n' +
    ' return Object.freeze({user:u,profile:p});\n' +
    '}\n' +
    'const LANG={\n' +
    ' de:{title:"Profile & Freigaben",subtitle:"Monitored Areas · MA-022",close:"Schließen",\n' +
    ' note:"Freigaben sind erst nach geprüftem SQLite-Cutover erlaubt. Die Local-To-do-Liste bleibt unangetastet.",\n' +
    ' pending:"SQLite noch nicht aktiviert – keine Freigabe und keine Übertragung möglich.",\n' +
    ' filter:"Standorte suchen",selectVisible:"Sichtbare auswählen",clear:"Auswahl aufheben",\n' +
    ' selected:"ausgewählt",none:"Keine passenden Standorte",active:"Aktiv",archived:"Archiviert",\n' +
    ' targetUser:"Ziel: HA-Benutzer-ID",targetProfile:"Ziel: Vault-Profil-ID",userPick:"HA-Benutzer auswählen",profilePick:"Vault-Profil auswählen",directoryWait:"Benutzer werden geladen …",directoryFallback:"Benutzerverzeichnis nicht verfügbar – manuelle IDs verwenden.",noProfiles:"Keine aktiven Vault-Profile für diesen Benutzer",\n' +
    ' myAccount:"Eigenes HA-Konto",ownProfiles:"Eigenes Vault-Profil wählen",\n' +
    ' targetInfo:"Administratoren können Benutzer und ihre aktiven Vault-Profile auswählen. Ohne Verzeichniszugriff sind manuelle IDs erforderlich.",\n' +
    ' adminTitle:"SQLite-Standorte · Admin-Zuweisung",adminHint:"Zentrale verifizierte SQLite-Orte, auch ohne Verknüpfung zu diesem Profil. Freigabe nur nach Bestätigung.",adminRefresh:"SQL-Liste laden",adminMore:"Weitere Standorte",adminGrant:"Markierte Orte dem Zielprofil freigeben",adminConfirm:"Die ausgewählten SQL-Standorte wirklich für das Zielprofil freigeben?",adminLinks:"Verknüpfungen",adminLinked:"Bereits diesem Profil zugeordnet",adminUnlinked:"Noch nicht diesem Profil zugeordnet",adminEmpty:"Keine verifizierten Standorte gefunden",adminLoaded:"geladene Standorte",adminDone:"Freigaben bestätigt · Ansicht zum Prüfen neu laden.",\n' +
    ' share:"Auswahl freigeben",transfer:"Auswahl übertragen",\n' +
    ' confirmShare:"Ausgewählte Standorte wirklich freigeben?",\n' +
    ' confirmTransfer:"Ausgewählte Standorte übertragen? Der Zugriff dieses Vault-Profils wird dadurch entfernt.",\n' +
    ' missing:"Bitte Standorte auswählen.",invalidTarget:"Ungültige Benutzer-/Profil-ID.",\n' +
    ' same:"Quell- und Zielprofil dürfen nicht identisch sein.",\n' +
    ' success:"erfolgreich",failure:"fehlgeschlagen",done:"Von Home Assistant bestätigt.",\n' +
    ' partial:"Teilweise erfolgreich – bitte aktualisieren und Fehler prüfen; erfolgreiche Freigaben bleiben bestehen.",\n' +
    ' busy:"Übertrage mit HA-Bestätigung …",check:"Verknüpfungen prüfen",own:"Eigene Verknüpfung",\n' +
    ' links:"verbundene Profile",prefs:"Persönliche Vorgaben",load:"Vorgaben für einen Ort laden",\n' +
    ' one:"Bitte genau einen Standort wählen.",save:"Vorgaben speichern",\n' +
    ' disclaimer:"Nur die Einstellungen werden gespeichert. Die automatische Benachrichtigung ist noch nicht aktiv.",\n' +
    ' push:"Push vorbereiten",critical:"Kritische Hinweise vorbereiten",closure:"Entwarnung vorbereiten",\n' +
    ' statusPush:"Statusmeldungen vorbereiten",quiet:"Ruhezeit (Minuten)",mode:"Ereignistyp",\n' +
    ' both:"Blitze und Gewitter",strikes:"Blitze",storm:"Gewitter",\n' +
    ' saved:"Einstellungen von Home Assistant bestätigt",profileError:"Zielprofil nicht verifiziert.",\n' +
    ' conflict:"Standortdaten wurden geändert. Bitte neu laden.",failed:"Aktion fehlgeschlagen",\n' +
    ' unavailable:"Freigabeverwaltung noch nicht verfügbar."},\n' +
    ' en:{title:"Profiles & sharing",subtitle:"Monitored Areas · MA-022",close:"Close",\n' +
    ' note:"Sharing is only available after verified SQLite cutover. Local To-do stays untouched.",\n' +
    ' pending:"SQLite is not active – sharing and transfer are disabled.",\n' +
    ' filter:"Filter locations",selectVisible:"Select visible",clear:"Clear selection",\n' +
    ' selected:"selected",none:"No matching locations",active:"Active",archived:"Archived",\n' +
    ' targetUser:"Target HA user ID",targetProfile:"Target Vault profile ID",userPick:"Choose HA user",profilePick:"Choose Vault profile",directoryWait:"Loading users …",directoryFallback:"User directory unavailable – enter IDs manually.",noProfiles:"No active Vault profiles for this user",\n' +
    ' myAccount:"My HA account",ownProfiles:"Choose my Vault profile",\n' +
    ` targetInfo:"Other users' profiles remain private. Enter the HA user ID and 32-character Vault profile ID.",\n` +
    ' adminTitle:"SQLite locations · Admin assignment",adminHint:"Verified central SQLite locations, including those not linked to this profile. Explicit approval required.",adminRefresh:"Load SQL locations",adminMore:"More locations",adminGrant:"Grant selected locations to target profile",adminConfirm:"Grant these SQLite locations to the selected profile?",adminLinks:"links",adminLinked:"Already linked to this profile",adminUnlinked:"Not linked to this profile",adminEmpty:"No verified locations found",adminLoaded:"locations loaded",adminDone:"Grants confirmed · reload the view to verify.",\n' +
    ' share:"Share selection",transfer:"Transfer selection",\n' +
    ' confirmShare:"Really share the selected locations?",\n' +
    ' confirmTransfer:"Transfer the selected locations? Access for this Vault profile will be removed.",\n' +
    ' missing:"Select locations.",invalidTarget:"Invalid user/profile ID.",same:"Source and target must differ.",\n' +
    ' success:"successful",failure:"failed",done:"Confirmed by Home Assistant.",\n' +
    ' partial:"Partial success – refresh and check errors; successful changes remain.",\n' +
    ' busy:"Waiting for Home Assistant acknowledgements …",check:"Inspect links",own:"Own link",\n' +
    ' links:"linked profiles",prefs:"Personal preferences",load:"Load preferences for one location",\n' +
    ' one:"Select exactly one location.",save:"Save preferences",\n' +
    ' disclaimer:"Only settings are saved. Automated notifications are not yet active.",\n' +
    ' push:"Prepare push",critical:"Prepare critical alerts",closure:"Prepare all-clear",\n' +
    ' statusPush:"Prepare status updates",quiet:"Quiet time (minutes)",mode:"Event type",\n' +
    ' both:"Strikes and storms",strikes:"Strikes",storm:"Storms",\n' +
    ' saved:"Settings confirmed by Home Assistant",profileError:"Target profile not verified.",\n' +
    ' conflict:"Location changed. Refresh first.",failed:"Action failed",unavailable:"Sharing is unavailable."}\n' +
    '};\n' +
    'const ADMIN_STYLE=".gr-ma022-admin{margin:0 0 12px}.gr-ma022-admin .gr-ma022-row{padding:9px 12px}.gr-ma022-admin .gr-ma022-row button{flex:1 1 100px}.gr-ma022-admin>input{margin:10px 12px;width:calc(100% - 24px);min-height:44px;background:#0a1a26;color:#f4e8d7;border:1px solid #aa874b;border-radius:9px;padding:8px}.gr-ma022-admin>.gr-ma022-place-list{margin:0 12px 10px;max-height:230px}.gr-ma022-admin>.gr-ma022-row+div{margin:0 12px}.gr-ma022-admin>button{margin:7px 12px;min-height:44px;max-width:calc(100% - 24px);border:1px solid #b79255;border-radius:9px;background:#192f3e;color:#f8dfaf;padding:8px 13px}";\n' +
    'const CSS=".gr-ma022-overlay{position:fixed;inset:0;z-index:2147483611;padding:12px;box-sizing:border-box;display:grid;place-items:center;background:#03090ee0;backdrop-filter:blur(8px)}"+\n' +
    '".gr-ma022-panel{width:min(820px,100%);height:min(720px,78dvh);max-height:calc(100dvh - 24px);min-height:0;display:flex;flex-direction:column;overflow:hidden;border:2px solid transparent;border-radius:22px;background:linear-gradient(180deg,#172b3b,#08141e) padding-box,linear-gradient(145deg,#e3c17d,#80602d 16%,#f9e3ad 29%,#735024 45%,#ba9144 57%,#ffe5a0 74%,#614723 86%,#cba35c) border-box;box-shadow:0 30px 90px #000d;color:#eef3f6;font:14px/1.5 system-ui,sans-serif;box-sizing:border-box}"+\n' +
    '".gr-ma022-panel *{box-sizing:border-box}.gr-ma022-head,.gr-ma022-foot{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-shrink:0;padding:13px 17px;background:linear-gradient(180deg,#283641,#111e2a);border-bottom:1px solid #aa874b}.gr-ma022-foot{border-top:1px solid #aa874b;border-bottom:0}"+\n' +
    '".gr-ma022-head strong{font:24px Georgia,serif;color:#f4d8a1}.gr-ma022-head small{display:block;color:#a8bed0}.gr-ma022-close{flex:none;width:44px;height:44px;background:transparent;border:0;padding:0;cursor:pointer}.gr-ma022-close img{width:39px;height:39px;object-fit:contain;pointer-events:none}"+\n' +
    '".gr-ma022-scroll{overflow:auto;min-height:0;flex:1;padding:14px 17px;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#917449 transparent}.gr-ma022-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px}.gr-ma022-card{min-width:0;overflow:hidden;border:1px solid #aa874b88;border-radius:12px;background:linear-gradient(140deg,#1d3242,#0e1e2c)}.gr-ma022-card h3{margin:0;padding:11px 12px;color:#edcb90;font:18px Georgia,serif;border-bottom:1px solid #a68a5677}"+\n' +
    '".gr-ma022-field{padding:9px 12px;display:grid;gap:5px}.gr-ma022-field label{font-size:12px;color:#ead19d}.gr-ma022-field input,.gr-ma022-field select{width:100%;min-width:0;min-height:40px;border-radius:9px;border:1px solid #9a7a4d;background:#0a1a26;color:#f4e8d7;padding:8px}.gr-ma022-place-list{max-height:320px;overflow:auto;scrollbar-width:thin;scrollbar-color:#90774b transparent}.gr-ma022-place{display:flex;align-items:flex-start;gap:8px;padding:10px 12px;border-bottom:1px solid #9c794844;cursor:pointer}.gr-ma022-place input{width:18px;height:18px;flex:none;accent-color:#d4a75d}.gr-ma022-place small{display:block;color:#adbdc9}.gr-ma022-hint{margin:8px 12px;color:#b5c5ce;font-size:12px;overflow-wrap:anywhere}"+\n' +
    '".gr-ma022-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:9px 12px}.gr-ma022-button{border:1px solid #c9a263;border-radius:10px;'... 21014 more characters,
  expected: /mode==="db_active"&&verifyContext\(\)===true/,
  operator: 'match',
  diff: 'simple'
}

Node.js v22.23.5
~~~
