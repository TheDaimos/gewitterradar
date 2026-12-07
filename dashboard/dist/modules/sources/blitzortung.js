import {setupTick} from '../monitored-areas/blitzortung-setup.js?v=41446r1';
import {defineModule} from "../core/runtime.js?v=41129r1";
export const MODULE_META=Object.freeze({
  id:"sources.blitzortung",version:"0.1.10",group:"Datenquellen & Verbindungen",
  function:"Blitzortung.org – Integration und Standorte",
  subfunctions:["Integrationsstatus","Mehrere Standorte","Tracker-Kopplung","Dauerhafte Zählerbindung","Sensorstatus","Diagnoseexport"],
  file:"modules/sources/blitzortung.js"
});
export const installBlitzortungSource=defineModule(MODULE_META,()=>({
  _blitzortungSetupTick(){return setupTick(this);},
  _blitzortungSourceSnapshot(){
    const cached=this.__blitzortungSourceResult||null;
    const configured=typeof this._counterEntity==="function"?this._counterEntity():null;
    const counter=configured?this._hass?.states?.[configured]:null;
    const optionsId=typeof this._locationSelectEntity==="function"?this._locationSelectEntity():null;
    const chooser=optionsId?this._hass?.states?.[optionsId]:null;
    const locations=Array.isArray(chooser?.attributes?.options)?chooser.attributes.options.filter(value=>typeof value==="string").slice(0,100):[];
    return {
      source:"blitzortung",checkedAt:this.__blitzortungSourceCheckedAt||null,
      status:cached?.integrationInstalled?(cached.entries?.some(e=>e.loaded)?"available":"degraded"):(this.__blitzortungSourceError?"unknown":cached?"missing":"not_checked"),
      method:cached?"gewitterradar/data_sources (Home Assistant, admin)":"local_entity_only",
      error:this.__blitzortungSourceError||null,
      installed:cached?.integrationInstalled??null,
      entries:cached?.entries||[],
      referenceTrackers:cached?.referenceTrackers||[],
      trackerCandidates:cached?.trackerCandidates||[],
      trackerCatalog:cached?.trackerCatalog||{locations:[],candidates:[]},
      selectedSourceEntryId:cached?.selectedSourceEntryId||null,
      selectedCounterEntity:cached?.selectedCounterEntity||null,
      counterBindings:cached?.counterBindings||{},
      managedTrackerEntityIds:cached?.managedTrackerEntityIds||{},
      referenceCoordinates:cached?.referenceCoordinates||null,
      linkedEntries:cached?.linkedEntries??null,
      geoLocationEntities:cached?.geoLocationEntities??null,
      counter:{entityId:configured,state:counter?.state??null,exists:!!counter,
        available:!!counter&&!["unknown","unavailable"].includes(counter.state)},
      savedLocations:{entityId:optionsId,selected:chooser?.state||null,options:locations},
      note:"Installations-, Kopplungs- und Sensorstatus sind getrennte Informationen. Keine Blitzereignisse sind kein Fehler."
    };
  },
  async _blitzortungEnsureBinding({force=false}={}){
    const hass=this._hass,user=hass?.user?.id;
    if(!user||typeof hass?.callWS!=="function")return null;
    if(this.__blitzortungBindingPromise)return this.__blitzortungBindingPromise;
    const now=Date.now();
    if(!force&&this.__blitzortungBindingUser===user&&now-(this.__blitzortungBindingCheckedAt||0)<300000)return this.__blitzortungBinding||null;
    this.__blitzortungBindingCheckedAt=now;
    this.__blitzortungBindingPromise=(async()=>{
      try{
        const reply=await hass.callWS({type:"gewitterradar/source_binding"});
        if(reply?.schema!=="gewitterradar.source-binding.v1"||this._hass?.user?.id!==user||this._hass?.connection!==hass.connection)return null;
        this.__blitzortungBindingUser=user;
        this.__blitzortungBinding=reply;
        this.__blitzortungBindingCounterEntity=/^sensor\.[a-z0-9_]+$/.test(reply.counterEntityId||"")?reply.counterEntityId:null;
        this._renderLightningSourceStatus?.();
        return reply;
      }catch(_err){return null;}
      finally{this.__blitzortungBindingPromise=null;}
    })();
    return this.__blitzortungBindingPromise;
  },
  async _refreshBlitzortungSources(){
    if(this.__blitzortungSourceRequest)return this.__blitzortungSourceRequest;
    const load=async()=>{
      if(typeof this._hass?.callWS!=="function"){
        this.__blitzortungSourceError="Home Assistant WebSocket nicht verfügbar";
        return this._blitzortungSourceSnapshot();
      }
      try{
        const response=await this._hass.callWS({type:"gewitterradar/data_sources"});
        if(response?.schema!=="gewitterradar.data-sources.v1"||!Array.isArray(response.entries))throw Error("Unerwartete Datenquellen-Antwort");
        this.__blitzortungSourceResult=response;
        this.__blitzortungSourceError=null;
        if(typeof response.selectedCounterEntity==="string"){
          this.__blitzortungBindingCounterEntity=/^sensor\.[a-z0-9_]+$/.test(response.selectedCounterEntity)?response.selectedCounterEntity:null;
        }
      }catch(error){
        this.__blitzortungSourceError=String(error?.message||error);
        // A missing native backend must never be misreported as an absent integration.
        this.__blitzortungSourceResult=null;
      }
      this.__blitzortungSourceCheckedAt=new Date().toISOString();
      return this._blitzortungSourceSnapshot();
    };
    this.__blitzortungSourceRequest=load().finally(()=>{this.__blitzortungSourceRequest=null;});
    return this.__blitzortungSourceRequest;
  }
}));
