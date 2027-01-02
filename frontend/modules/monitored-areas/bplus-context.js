import {createLocationPort} from './location-port.js?v=41489r1';

/** Existing MA API, bounded to this user/profile and view lifetime. No new commands. */
export function ownedMaContext(owner,valid=()=>true){
 const profile=owner?._settingsVault?.profile?.id,user=owner?._hass?.user?.id;
 const alive=()=>valid()===true&&!!profile&&!!user&&owner?._settingsVault?.profile?.id===profile&&owner?._hass?.user?.id===user;
 const call=async(operation,payload={},extra={})=>{
  if(!alive())throw Error('MA_PROFILE_CHANGED');
  const result=await owner._hass.callWS({type:'gewitterradar/monitored_areas/'+operation,schema:1,request:{profile_id:profile,payload,...extra}});
  if(!alive())throw Error('MA_PROFILE_CHANGED');
  return result;
 };
 const port=createLocationPort({profileId:profile,hass:{callWS:async request=>{
  if(!alive())throw Error('MA_PROFILE_CHANGED');
  const result=await owner._hass.callWS(request);
  if(!alive())throw Error('MA_PROFILE_CHANGED');return result;
 }}});
 let readiness=null;
 return {alive,call,async assignSource(entry,draft){
  if(!alive())throw Error('MA_PROFILE_CHANGED');
  if(owner._hass?.user?.is_admin!==true)throw Error('unauthorized');
  if(typeof entry?.entryId!=='string'||!entry.entryId||! /^(device_tracker|person|zone)\.[a-z0-9_]+$/.test(draft?.tracker||'')||draft.counter&&!/^sensor\.[a-z0-9_]+$/.test(draft.counter))throw Error('MA_INVALID_REQUEST');
  const result=await owner._hass.callWS({type:'gewitterradar/blitzortung_assign',entry_id:entry.entryId,
   tracker_entity_id:draft.tracker,expected_location_entity:entry.locationEntity||'',counter_entity_id:draft.counter||'',auto_counter:!draft.counter,
   allow_coordinates_conversion:entry.configType==='coordinates'});
  if(!alive())throw Error('MA_PROFILE_CHANGED');
  if(result?.saved!==true)throw Error('MA_SOURCE_NOT_CONFIRMED');return result;
 },async ready(){
  if(!readiness)readiness=port.reconcileMode().catch(error=>{readiness=null;throw error;});
  if(await readiness!=='db_active')throw Error('MA_PLACE_DB_NOT_ACTIVE');
  if(!alive())throw Error('MA_PROFILE_CHANGED');return port;
 }};
}
