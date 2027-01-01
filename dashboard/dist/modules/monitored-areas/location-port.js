import {migrationRequestUUID} from './migration-wizard.js?v=41440r1';
// MA-016: opt-in read adapter for the existing saved-location UI.
// It must not replace the Local-To-do inventory before the verified MA-020 cutover.
// No browser-supplied identity, direct DB access, or implicit reference-tracker updates.
export const PLACE_MODES=Object.freeze(["legacy","migration_pending","db_active"]);
const coordinate = (number,min,max) => {
  if (typeof number!=="number" || !Number.isFinite(number) || number<min || number>max)
    throw new TypeError("MA_INVALID_COORDINATES");
  return number;
};
export function formatCoordinates({latitude,longitude}) {
  const lat=coordinate(latitude,-90,90),lon=coordinate(longitude,-180,180);
  return `${lat.toFixed(6)}, ${lon.toFixed(6)}`;
}
export function parseCoordinates(raw) {
  if(typeof raw!=="string" || raw.length>100)throw new TypeError("MA_INVALID_COORDINATES");
  const match=raw.trim().match(/^([+-]?(?:[0-9]+(?:[.][0-9]+)?|[.][0-9]+))[ \t]*[,;][ \t]*([+-]?(?:[0-9]+(?:[.][0-9]+)?|[.][0-9]+))$/);
  if(!match)throw new TypeError("MA_INVALID_COORDINATES");
  return {latitude:coordinate(Number(match[1]),-90,90),longitude:coordinate(Number(match[2]),-180,180)};
}
const uuidV4 = value => typeof value==="string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value);
const ownProfile = value => typeof value==="string" && /^[0-9a-f]{32}$/.test(value);
const safeLocation = (mode,locationId) => {
  if(mode!=="db_active")throw new Error("MA_PLACE_DB_NOT_ACTIVE");
  if(!uuidV4(locationId))throw new TypeError("MA_INVALID_REQUEST");
  return locationId;
};
const safeMutation = (revision,requestId) => {
  if(!Number.isInteger(revision)||revision<1||!uuidV4(requestId))
    throw new TypeError("MA_INVALID_REQUEST");
  return {expected_revision:revision,request_id:requestId};
};
const unavailable=()=>{throw new Error("MA_PLACE_MODE_NOT_READY");};
const defaultLegacy=Object.freeze({listPlaces:unavailable,saveCandidate:unavailable});
export function createLocationPort({hass, profileId, legacy=defaultLegacy, focusMap, selectReference, openDetails}={}) {
  if(typeof legacy?.listPlaces!=="function"||typeof legacy?.saveCandidate!=="function") {
    throw new TypeError("MA_LOCATION_LEGACY_PORT_REQUIRED");
  }
  let mode="legacy";
  const request = async (command, payload={}, extra={}) => {
    if(typeof hass?.callWS!=="function" || !profileId) throw new Error("MA_LOCATION_VAULT_NOT_READY");
    return hass.callWS({type:"gewitterradar/monitored_areas/"+command,
      schema:1,request:{profile_id:profileId,payload,...extra}});
  };
  return Object.freeze({
    get mode(){return mode;},
    async listProfileAccess(userId,profileId,query='',cursor=null){
      const response=await request('profile_access_list',{target_user_id:userId,target_profile_id:profileId,query,cursor});
      if(!Array.isArray(response?.places)||response.places.length>1000)throw new Error('MA_PROFILE_INVENTORY_INVALID');
      for(const row of response.places)if(!uuidV4(row.uid)||typeof row.name!=='string'||!Number.isFinite(row.latitude)||!Number.isFinite(row.longitude)||typeof row.linked_to_profile!=='boolean'||typeof row.can_grant!=='boolean'||!Number.isInteger(row.revision)||row.revision<1)throw new Error('MA_PROFILE_INVENTORY_INVALID');
      if(response.next_cursor!=null&&!uuidV4(response.next_cursor))throw new Error('MA_PROFILE_INVENTORY_INVALID');
      return response;
    },
    async copyProfile(payload,commit=false,requestId){
      return request(commit?'profile_copy_commit':'profile_copy_preview',payload,
        commit?{request_id:requestId||migrationRequestUUID()}:{});
    },
    // An arbitrary browser flag cannot declare the DB authoritative. The
    // backend must report db_active after a verified MA-020 finalization.
    async reconcileMode(){
      const status=await request("status");
      const serverMode=status?.capabilities?.saved_places_mode;
      mode=serverMode==="db_active"?"db_active":
           serverMode==="migration_pending"?"migration_pending":"legacy";
      return mode;
    },
    async listPlaces(query="",cursor=null,includeArchived=false){
      if(typeof query!=="string"||query.length>120)throw new TypeError("MA_PLACE_INVALID_QUERY");
      if(typeof includeArchived!=="boolean")throw new TypeError("MA_PLACE_INVALID_REQUEST");
      if(mode!=="db_active")return legacy.listPlaces(query,cursor);
      const result=await request("places_list",includeArchived
        ?{query,cursor,limit:50,include_archived:true}:{query,cursor,limit:50});
      if(result?.mode!=="db_active")throw new Error("MA_PLACE_CUTOVER_NOT_VERIFIED");
      if(!Array.isArray(result.places))throw new Error("MA_PLACE_INVALID_RESPONSE");
      return result;
    },
    async listBlitzortungInventory(locationId){
      // MA-025: admin/ACL-gated observational inventory. Never binds locations.
      safeLocation(mode,locationId);
      const result=await request("blitzortung_inventory",{location_id:locationId});
      if(result?.read_only!==true||!Array.isArray(result?.locations)||
         result.locations.length>100)throw new Error("MA_BLITZORTUNG_INVALID_RESPONSE");
      for(const row of result.locations){
        if(!row||typeof row.entry_id!=="string"||typeof row.title!=="string"||
           !["trackers","counters","distances","other_sensors"].every(k=>
             Array.isArray(row[k])&&row[k].length<=200&&row[k].every(id=>
               typeof id==="string"&&/^[a-z_]+\.[a-z0-9_]+$/.test(id))))
          throw new Error("MA_BLITZORTUNG_INVALID_RESPONSE");
      }
      return result.locations;
    },
    async checkTrackerName(locationId,name){
      // Read-only MA-023 validation; no automatic tracker creation or assignment.
      safeLocation(mode,locationId);
      if(typeof name!=="string"||!name.trim()||name.length>120)
        throw new TypeError("MA_TRACKER_INVALID_NAME");
      const result=await request("tracker_name_check",{location_id:locationId,name});
      if(typeof result?.available!=="boolean")throw new Error("MA_TRACKER_INVALID_RESPONSE");
      if(result.available===true && (typeof result.entity_id!=="string"||
          !/^device_tracker\.[a-z0-9_]+$/.test(result.entity_id)))
        throw new Error("MA_TRACKER_INVALID_RESPONSE");
      return result;
    },
    async getLocation(locationId){
      // Read-only, authenticated, profile-scoped HA command. Never use a
      // migration-pending SQLite row as authoritative location information.
      if(mode!=="db_active")throw new Error("MA_PLACE_DB_NOT_ACTIVE");
      if(typeof locationId!=="string"||! /^[0-9a-f]{8}-[0-9a-f-]{27,}$/.test(locationId))
        throw new TypeError("MA_INVALID_REQUEST");
      const response=await request("location_get",{location_id:locationId});
      if(!response?.location||response.location.location_id!==locationId)
        throw new Error("MA_PLACE_INVALID_RESPONSE");
      return response.location;
    },
    async listAdminPlaces(query="",cursor=null){
      if(typeof query!=="string"||query.length>120||cursor!==null&&!uuidV4(cursor))
        throw new TypeError("MA_INVALID_REQUEST");
      const result=await request("admin_places_list",{query,cursor,limit:100});
      if(!result||result.read_only!==true||typeof result.cutover_verified!=="boolean"||!Array.isArray(result.places)||result.places.length>100||
        typeof result.has_more!=="boolean"||
        (result.next_cursor!==null&&!uuidV4(result.next_cursor))||
        result.places.some(p=>!p||!uuidV4(p.location_id)||typeof p.name!=="string"||
          !Number.isInteger(p.revision)||p.revision<1||!Number.isFinite(p.lat)||
          !Number.isFinite(p.lon)||typeof p.linked_to_current!=="boolean"||
          !Number.isInteger(p.link_count)||p.link_count<0))
        throw new Error("MA_ADMIN_INVENTORY_INVALID_RESPONSE");
      return result;
    },
    async adminGrant(locationId,targetUserId,targetProfileId,revision,requestId){
      if(!uuidV4(locationId)||typeof targetUserId!=="string"||!targetUserId.trim()||
        targetUserId.length>128||!ownProfile(targetProfileId))
        throw new TypeError("MA_INVALID_TARGET");
      const extra=safeMutation(revision,requestId);
      const result=await request("admin_grant",{
        location_id:locationId,target_user_id:targetUserId,
        target_profile_id:targetProfileId,explicit_final:true
      },extra);
      if(!result||result.location_id!==locationId||!uuidV4(result.link_id)||
        result.location_revision!==revision+1)throw new Error("MA_ADMIN_GRANT_INVALID_RESPONSE");
      return result;
    },
    async listShareTargets(targetUserId=null){
      if(targetUserId!==null&&(typeof targetUserId!=="string"||!targetUserId.trim()||targetUserId.length>128))
        throw new TypeError("MA_INVALID_TARGET");
      const result=await request("share_targets",
        targetUserId===null?{}:{target_user_id:targetUserId});
      const rows=targetUserId===null?result?.users:result?.profiles;
      if(!Array.isArray(rows)||rows.length>100||rows.some(item=>
        !item||typeof item.id!=="string"||!item.id||
        typeof item.name!=="string"||item.name.length>120||
        (targetUserId!==null&&!ownProfile(item.id))))
        throw new Error("MA_SHARE_DIRECTORY_INVALID_RESPONSE");
      return rows;
    },
    async listJournal(locationId){
      safeLocation(mode,locationId);
      const result=await request("journal_list",{location_id:locationId});
      if(result?.read_only!==true||result.limit!==50||!Array.isArray(result.entries)||
        result.entries.length>50)throw new Error("MA_JOURNAL_INVALID_RESPONSE");
      for(const entry of result.entries){
        if(!entry||!uuidV4(entry.report_id)||typeof entry.source_key!=="string"||
           typeof entry.received_at!=="number"||!Number.isFinite(entry.received_at)||
           !Number.isFinite(entry.distance_m)||entry.distance_m<0||
           (entry.observed_at!==null&&!Number.isFinite(entry.observed_at)))
          throw new Error("MA_JOURNAL_INVALID_RESPONSE");
      }
      return result.entries;
    },
    async journalDays(locationId,query){
      safeLocation(mode,locationId);
      const result=await request("journal_days",{location_id:locationId,...query});
      if(result?.read_only!==true||!Array.isArray(result.days)||!Array.isArray(result.gaps)||
        !Number.isFinite(result.until)||!Array.isArray(result.hotspots)||!result.location||typeof result.location.name!=="string"||
        result.hotspots.some(h=>!h||![h.lat,h.lon,h.hits,h.days,h.last_at].every(Number.isFinite))||
        result.days.some(d=>!d||!/^\d{4}-\d\d-\d\d$/.test(d.day)||![d.start,d.end,d.count,d.min_distance_m].every(Number.isFinite)))
        throw new Error("MA_JOURNAL_INVALID_RESPONSE");
      return result;
    },
    async journalPage(locationId,query){
      safeLocation(mode,locationId);
      const result=await request("journal_page",{location_id:locationId,...query});
      if(result?.read_only!==true||!Number.isInteger(result.total)||!Array.isArray(result.entries)||
        result.entries.length>500||result.entries.some(e=>!e||!uuidV4(e.report_id)||typeof e.source_key!=="string"||
          ![e.received_at,e.distance_m,e.strike_lat,e.strike_lon,e.location_lat,e.location_lon].every(Number.isFinite)))
        throw new Error("MA_JOURNAL_INVALID_RESPONSE");
      return result;
    },
    async analysis(locationIds,query){
      if(!Array.isArray(locationIds)||!locationIds.length||locationIds.length>10)throw new TypeError("MA_INVALID_REQUEST");
      for(const id of locationIds)safeLocation(mode,id);
      const result=await request("analysis",{location_ids:locationIds,...query});
      const numbers=(row,names)=>Boolean(row)&&names.every(name=>Number.isFinite(row[name]));
      if(result?.read_only!==true||!Array.isArray(result.locations)||result.locations.length!==locationIds.length||
        result.locations.some(l=>!l||typeof l.name!=="string"||
          !numbers(l.totals,["reports","counted","repeats","double","multiple"])||
          !Array.isArray(l.periods)||l.periods.some(p=>typeof p?.key!=="string"||!numbers(p,["start","end","counted","repeats","double","multiple","gap_us","sessions"]))||
          !Array.isArray(l.hours)||l.hours.length!==24||!Array.isArray(l.distances)||!Array.isArray(l.hotspots)||
          !numbers(l.sessions,["total","duration_us","longest_us"])||!Array.isArray(l.sessions.recent)||
          !numbers(l.gaps,["count","total_us"])))
        throw new Error("MA_ANALYSIS_INVALID_RESPONSE");
      return result;
    },
    async consumerStatus(){
      if(mode!=="db_active")throw new Error("MA_MONITORING_NOT_AVAILABLE");
      const result=await request("consumer_status",{});
      if(!Array.isArray(result?.locations)||result.locations.some(l=>!uuidV4(l?.location_id)||!["on","off","paused"].includes(l.monitoring)))
        throw new Error("MA_STATUS_INVALID_RESPONSE");
      return result.locations;
    },
    async entitiesGet(locationId){
      safeLocation(mode,locationId);
      const result=await request("entities_get",{location_id:locationId});
      if(typeof result?.enabled!=="boolean"||!Number.isInteger(result.revision)||result.revision<1)
        throw new Error("MA_ENTITIES_INVALID_RESPONSE");
      return result;
    },
    async entitiesSet(locationId,enabled,revision,requestId){
      safeLocation(mode,locationId);
      if(typeof enabled!=="boolean")throw new TypeError("MA_INVALID_REQUEST");
      const result=await request("entities_set",{location_id:locationId,enabled},
        safeMutation(revision,requestId||migrationRequestUUID()));
      if(result?.enabled!==enabled)throw new Error("MA_ENTITIES_INVALID_RESPONSE");
      return result;
    },
    async eventsGet(locationId){
      safeLocation(mode,locationId);
      const result=await request("events_get",{location_id:locationId});
      if(typeof result?.enabled!=="boolean"||!Number.isInteger(result.revision)||result.revision<1)
        throw new Error("MA_EVENTS_INVALID_RESPONSE");
      return result;
    },
    async eventsSet(locationId,enabled,revision,requestId){
      safeLocation(mode,locationId);
      if(typeof enabled!=="boolean")throw new TypeError("MA_INVALID_REQUEST");
      const result=await request("events_set",{location_id:locationId,enabled},
        safeMutation(revision,requestId||migrationRequestUUID()));
      if(result?.enabled!==enabled)throw new Error("MA_EVENTS_INVALID_RESPONSE");
      return result;
    },
    async listLinks(locationId){
      safeLocation(mode,locationId);
      const result=await request("links_list",{location_id:locationId});
      if(!uuidV4(result?.own_link_id)||!Number.isInteger(result?.shared_link_count)||
         result.shared_link_count<1)throw new Error("MA_LINK_INVALID_RESPONSE");
      return result;
    },
    async getPreferences(locationId){
      safeLocation(mode,locationId);
      const result=await request("preferences_get",{location_id:locationId});
      const p=result?.preferences;
      if(!p||!uuidV4(p.link_id)||!Number.isInteger(p.revision)||p.revision<1)
        throw new Error("MA_PREFERENCES_INVALID_RESPONSE");
      return p;
    },
    async updatePreferences(linkId,patch,revision,requestId){
      if(mode!=="db_active")throw new Error("MA_PLACE_DB_NOT_ACTIVE");
      if(!uuidV4(linkId)||!patch||typeof patch!=="object"||Array.isArray(patch))
        throw new TypeError("MA_INVALID_REQUEST");
      const allowed=new Set(["push_enabled","critical_enabled","notification_mode",
        "closure_enabled","quiet_minutes","status_push","display_settings_json"]);
      const keys=Object.keys(patch);
      if(!keys.length||keys.some(k=>!allowed.has(k)))throw new TypeError("MA_INVALID_REQUEST");
      const result=await request("preferences_update",{link_id:linkId,...patch},safeMutation(revision,requestId));
      if(!result?.preferences||result.preferences.link_id!==linkId)
        throw new Error("MA_PREFERENCES_INVALID_RESPONSE");
      return result.preferences;
    },
    async getNotificationSettings(locationId){
      safeLocation(mode,locationId);
      const result=await request("notification_settings_get",{location_id:locationId});
      if(!uuidV4(result?.link_id)||!Number.isInteger(result?.preferences?.revision)||
         !Array.isArray(result?.targets?.selected)||!Array.isArray(result?.targets?.available))
        throw new Error("MA_PREFERENCES_INVALID_RESPONSE");
      return result;
    },
    async saveNotificationSettings(linkId,targets,settings,revision,requestId){
      if(mode!=="db_active")throw new Error("MA_PLACE_DB_NOT_ACTIVE");
      if(!uuidV4(linkId)||!Array.isArray(targets)||targets.some(k=>typeof k!=="string")||
         !settings||typeof settings!=="object"||Array.isArray(settings))
        throw new TypeError("MA_INVALID_REQUEST");
      const result=await request("notification_settings_set",{link_id:linkId,targets,settings},safeMutation(revision,requestId));
      if(result?.preferences?.link_id!==linkId)throw new Error("MA_PREFERENCES_INVALID_RESPONSE");
      return result;
    },
    async sendTestNotification(linkId,requestId){
      if(mode!=="db_active")throw new Error("MA_PLACE_DB_NOT_ACTIVE");
      if(!uuidV4(linkId)||!uuidV4(requestId))throw new TypeError("MA_INVALID_REQUEST");
      const result=await request("notification_test",{link_id:linkId},{request_id:requestId});
      if(typeof result?.status!=="string")throw new Error("MA_PREFERENCES_INVALID_RESPONSE");
      return result;
    },
    async shareLocation(locationId,targetUserId,targetProfileId,revision,requestId,{transfer=false}={}){
      safeLocation(mode,locationId);
      if(typeof targetUserId!=="string"||!targetUserId.trim()||targetUserId.length>128||
         !ownProfile(targetProfileId)||typeof transfer!=="boolean")
        throw new TypeError("MA_INVALID_TARGET");
      const result=await request(transfer?"links_transfer":"links_share",{
        location_id:locationId,target_user_id:targetUserId.trim(),
        target_profile_id:targetProfileId
      },safeMutation(revision,requestId));
      if(!uuidV4(result?.link_id)||result.location_revision!==revision+1)
        throw new Error("MA_LINK_INVALID_RESPONSE");
      return result;
    },
    async previewDbPlaces(query="",cursor=null){
      if(mode!=="migration_pending"&&mode!=="db_active")throw new Error("MA_PLACE_MODE_NOT_READY");
      return request("places_list",{query,cursor,limit:50});
    },
    async saveCandidate(candidate,requestId){
      if(mode!=="db_active")return legacy.saveCandidate(candidate);
      if(typeof requestId!=="string")throw new TypeError("MA_REQUEST_ID_REQUIRED");
      const name=String(candidate?.name||candidate?.displayLabel||"").trim();
      if(!name || name.length>120)throw new TypeError("MA_INVALID_NAME");
      const lat=coordinate(candidate?.latitude,-90,90);
      const lon=coordinate(candidate?.longitude,-180,180);
      return request("location_create",{name,lat,lon},{request_id:requestId});
    },
    async updateMonitoring(locationId,patch,expectedRevision,requestId){
      safeLocation(mode,locationId);
      safeMutation(expectedRevision,requestId);
      if(!patch||typeof patch!=="object"||Array.isArray(patch))throw new TypeError("MA_INVALID_REQUEST");
      const keys=Object.keys(patch);
      const allowed=new Set(["monitor_enabled","paused","record_enabled","mode",
        "record_radius_m","alarm_radius_linked","alarm_radius_m"]);
      if(!keys.length||keys.some(key=>!allowed.has(key)))throw new TypeError("MA_INVALID_REQUEST");
      for(const [key,value] of Object.entries(patch)){
        if(key==="mode"){
          if(!["both","strikes","storm"].includes(value))throw new TypeError("MA_INVALID_MODE");
        }else if(key==="record_radius_m"||key==="alarm_radius_m"){
          if(!Number.isInteger(value)||value<0||value>100000)throw new TypeError("MA_INVALID_RADIUS");
        }else if(value!==0&&value!==1)throw new TypeError("MA_INVALID_BOOLEAN");
      }
      const result=await request("monitoring_update",{location_id:locationId,...patch},
        safeMutation(expectedRevision,requestId));
      if(!result?.location||result.location.location_id!==locationId||
        result.location.revision!==expectedRevision+1)throw new Error("MA_MONITOR_INVALID_RESPONSE");
      return result.location;
    },
    async renamePlace(locationId,name,expectedRevision,requestId){
      if(mode!=="db_active")throw new Error("MA_PLACE_DB_NOT_ACTIVE");
      if(typeof locationId!=="string"||typeof requestId!=="string"||
         !Number.isInteger(expectedRevision)||expectedRevision<1)throw new TypeError("MA_INVALID_REQUEST");
      const clean=String(name||"").trim();
      if(!clean||clean.length>120)throw new TypeError("MA_INVALID_NAME");
      return request("location_update",{location_id:locationId,name:clean},{
        request_id:requestId,expected_revision:expectedRevision
      });
    },
    async archivePlace(locationId,expectedRevision,requestId){
      if(mode!=="db_active")throw new Error("MA_PLACE_DB_NOT_ACTIVE");
      if(typeof locationId!=="string"||typeof requestId!=="string"||
         !Number.isInteger(expectedRevision)||expectedRevision<1)
        throw new TypeError("MA_INVALID_REQUEST");
      return request("location_archive",{location_id:locationId},{
        request_id:requestId,expected_revision:expectedRevision});
    },
    async restorePlace(locationId,expectedRevision,requestId){
      if(mode!=="db_active")throw new Error("MA_PLACE_DB_NOT_ACTIVE");
      if(typeof locationId!=="string"||typeof requestId!=="string"||
         !Number.isInteger(expectedRevision)||expectedRevision<1)
        throw new TypeError("MA_INVALID_REQUEST");
      return request("location_restore",{location_id:locationId},{
        request_id:requestId,expected_revision:expectedRevision});
    },
    copyCoordinates:formatCoordinates,
    parseCoordinates,
    selectReference(candidate){
      if(typeof selectReference!=="function")throw new Error("MA_REFERENCE_HANDLER_UNAVAILABLE");
      return selectReference(candidate);
    },
    focusMap({latitude,longitude,zoomHint}={}){
      if(typeof focusMap!=="function")throw new Error("MA_CAMERA_HANDLER_UNAVAILABLE");
      const lat=Number(latitude),lon=Number(longitude);
      if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)
        throw new TypeError("MA_INVALID_COORDINATES");
      // Camera-only callback. Never invoke selectReference on this path.
      return focusMap({latitude:lat,longitude:lon,zoomHint});
    },
    openDetails(locationId){
      if(typeof openDetails!=="function")throw new Error("MA_DETAILS_HANDLER_UNAVAILABLE");
      return openDetails(locationId);
    },
  });
}
