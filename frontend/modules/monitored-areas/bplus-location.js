/** Presentation of existing consumer facts. Never infers reception from zero strikes. */
export function compactMonitoring(status,{archived=false}={}){
 if(archived)return {kind:'off',de:'Entfernt',en:'Removed'};
 if(!status)return {kind:'unknown',de:'Nicht geprüft',en:'Not checked'};
 if(status.monitoring==='off')return {kind:'off',de:'Aus',en:'Off'};
 if(status.monitoring==='paused')return {kind:'paused',de:'Pausiert',en:'Paused'};
 if(status.monitoring!=='on')return {kind:'unknown',de:'Unbekannt',en:'Unknown'};
 if(status.capture_state==='failed')return {kind:'bad',de:'Speicherfehler',en:'Storage error'};
 if(status.source_state==='disrupted')return {kind:'bad',de:'Quellenfehler',en:'Source error'};
 if(status.coverage==='not_covered')return {kind:'warn',de:'Nicht abgedeckt',en:'Not covered'};
 if(status.capture_state==='interrupted')return {kind:'warn',de:'Unterbrochen',en:'Interrupted'};
 if(status.coverage!=='covered'||status.source_state!=='available')return {kind:'unknown',de:'Nicht bestätigt',en:'Not confirmed'};
 if(status.capture_state!=='ready')return {kind:'warn',de:'Eingeschränkt',en:'Limited'};
 if(status.session_state==='uncertain')return {kind:'warn',de:'Gewitter · Lücke',en:'Storm · gap'};
 return status.session_state==='active'?{kind:'good',de:'Gewitter aktiv',en:'Storm active'}:{kind:'good',de:'Bereit',en:'Ready'};
}
export function locationDisplayName(place,records){
 const name=String(place.name||place.summary||'Standort');
 const same=records.filter(p=>String(p.name||p.summary||'Standort').localeCompare(name,undefined,{sensitivity:'base'})===0);
 if(same.length<2)return name;
 const region=[place.region,place.country].filter(v=>typeof v==='string'&&v.trim()).join(', ');
 if(region&&same.filter(p=>[p.region,p.country].filter(v=>typeof v==='string'&&v.trim()).join(', ')===region).length===1)return name+' · '+region;
 return name+' · '+(same.sort((a,b)=>a.uid.localeCompare(b.uid)).findIndex(p=>p.uid===place.uid)+1);
}
/** Decimal representation of the stored Number, without display rounding or degrees. */
export function decimalCoordinate(value){
 const number=Number(value);if(!Number.isFinite(number))throw new TypeError('MA_INVALID_COORDINATES');
 const text=Object.is(number,-0)?'-0':String(number);if(!/[eE]/.test(text))return text;
 const [mantissa,exponent]=text.toLowerCase().split('e'),negative=mantissa.startsWith('-'),unsigned=negative?mantissa.slice(1):mantissa;
 const [whole,fraction='']=unsigned.split('.'),digits=whole+fraction,point=whole.length+Number(exponent);
 return (negative?'-':'')+(point<=0?'0.'+'0'.repeat(-point)+digits:point>=digits.length?digits+'0'.repeat(point-digits.length):digits.slice(0,point)+'.'+digits.slice(point));
}
export const coordinatePair=({latitude,longitude})=>decimalCoordinate(latitude)+', '+decimalCoordinate(longitude);
export const BPLUS_HERO_STYLES=`
#gr-ma-location-manager .gr-ma-context-panel .gr-ma-detail-details{padding:0!important;scrollbar-width:thin}
#gr-ma-location-manager .gr-ma-context-panel .gr-ma-detail-details>:not(.gr-ma-hero){margin-left:14px!important;margin-right:14px!important}
#gr-ma-location-manager .gr-ma-context-panel .gr-ma-hero{display:block!important;box-sizing:border-box;height:clamp(265px,36dvh,360px)!important;min-height:265px!important;margin:0 0 -16px!important;border:0!important;border-radius:0!important;box-shadow:none!important;background:#0a1a26;isolation:isolate}
#gr-ma-location-manager .gr-ma-hero-tiles img{filter:brightness(.85) saturate(.72) contrast(1.05)}
#gr-ma-location-manager .gr-ma-hero-shade{background:linear-gradient(180deg,#07141fee 0%,#07141f9e 27%,#0a1a2610 45%,#0a1a2655 65%,#0a1a26ee 90%,#0a1a26 100%)}
#gr-ma-location-manager .gr-ma-hero-pin{top:50%;box-shadow:0 0 0 5px #dca54933,0 1px 9px #000b}
#gr-ma-location-manager .gr-ma-hero-identity{position:absolute;inset:15px 14px auto;pointer-events:none;color:#edf1f3}
#gr-ma-location-manager .gr-ma-hero-identity>strong{display:block;font:650 clamp(18px,1.7vw,23px)/1.3 system-ui;overflow-wrap:anywhere;text-shadow:0 1px 3px #000}
#gr-ma-location-manager .gr-ma-hero-meta{display:flex;justify-content:space-between;align-items:center;gap:4px 10px;flex-wrap:wrap;margin-top:3px;pointer-events:auto}
#gr-ma-location-manager .gr-ma-hero-meta .gr-ma-compact-status{flex:1;min-width:80px}
#gr-ma-location-manager .gr-ma-hero .gr-ma-coordinate-copy{display:block;width:auto!important;max-width:100%;height:auto!important;min-height:44px!important;margin-left:auto;padding:6px 0 6px 8px!important;border:0!important;box-shadow:none!important;background:transparent!important;color:#c5d5e0!important;font:12px/1.5 system-ui!important;text-align:right;font-variant-numeric:tabular-nums;overflow-wrap:anywhere;white-space:normal;cursor:copy}
#gr-ma-location-manager .gr-ma-coordinate-copy:focus-visible{outline:2px solid #bbdcf6!important;outline-offset:2px}
#gr-ma-location-manager .gr-ma-hero .gr-ma-coordinate-feedback{position:static;text-align:right;display:block;margin:0;min-height:15px;font:11px system-ui;color:#b5dfc2}
#gr-ma-location-manager .gr-ma-hero .gr-ma-coordinate-feedback[data-error=true]{color:#ffb5a3}
#gr-ma-location-manager .gr-ma-hero-attrib{top:auto;bottom:40px;right:9px;font-size:9px;z-index:1}
#gr-ma-location-manager .gr-ma-hero-unavailable{top:auto!important;bottom:60px!important;left:14px!important;right:auto!important;font:10px system-ui;color:#b6c8d3;background:#07141fbb;padding:3px 6px;border-radius:5px}
#gr-ma-location-manager .gr-ma-context-panel .gr-ma-detail-shortcuts{position:relative;z-index:1}
#gr-ma-location-manager .gr-ma-context-panel .gr-ma-functions{position:relative;background:#0a1a26;z-index:1}
#gr-ma-location-manager .gr-ma-context-panel .gr-ma-detail-head{display:none!important}
@media(max-width:600px){#gr-ma-location-manager .gr-ma-context-panel .gr-ma-hero{height:clamp(230px,34dvh,290px)!important;min-height:230px!important}#gr-ma-location-manager .gr-ma-hero-identity{inset:12px 12px auto}#gr-ma-location-manager .gr-ma-hero-identity>strong{font-size:19px}#gr-ma-location-manager .gr-ma-hero-meta{gap:0 4px}#gr-ma-location-manager .gr-ma-hero-meta .gr-ma-coordinate-copy{font-size:11px!important}#gr-ma-location-manager .gr-ma-context-panel .gr-ma-detail-details>:not(.gr-ma-hero){margin-inline:10px!important}}
@media(max-height:500px){#gr-ma-location-manager .gr-ma-context-panel .gr-ma-hero{height:230px!important;min-height:230px!important}}
`;
export const BPLUS_LIST_STYLES=`
#gr-ma-location-manager .gr-ma-list .gr-ma-row{grid-template-columns:30px minmax(0,1fr) 88px!important;grid-template-rows:minmax(44px,auto)!important;min-height:54px!important;gap:0 6px!important;padding:3px 6px!important;margin:0!important;cursor:pointer}
#gr-ma-location-manager .gr-ma-list .gr-ma-row>.gr-ma-row-main{grid-column:2!important;grid-row:1!important;display:flex!important;flex-direction:column;align-items:stretch;gap:0;min-width:0}
#gr-ma-location-manager .gr-ma-list .gr-ma-row>.gr-ma-row-selection{display:grid!important;grid-column:1!important;grid-row:1!important;place-items:center;min-height:44px;cursor:pointer}
#gr-ma-location-manager .gr-ma-list .gr-ma-row-selection input{width:18px!important;min-height:18px!important;height:18px!important;margin:0!important;accent-color:#cdb16e}
#gr-ma-location-manager .gr-ma-list .gr-ma-place-name{display:block;max-width:100%;width:100%;min-width:0!important;min-height:24px!important;padding:1px 0!important;font:650 13px/1.5 system-ui!important;overflow:hidden!important;text-overflow:ellipsis;white-space:nowrap;overflow-wrap:normal!important}
#gr-ma-location-manager .gr-ma-list .gr-ma-row>.gr-ma-actions{grid-column:3!important;grid-row:1!important;display:flex!important;gap:0!important;align-items:center!important;justify-content:end}
#gr-ma-location-manager .gr-ma-list :is(.gr-ma-row-focus,.gr-ma-row-menu){display:grid;place-items:center;width:44px!important;height:44px!important;min-width:44px!important;min-height:44px!important;background:transparent!important;border:0!important;padding:4px!important;box-shadow:none!important}
#gr-ma-location-manager .gr-ma-row-focus img{width:31px;height:31px;object-fit:contain;pointer-events:none;filter:drop-shadow(0 1px 2px #000)}
#gr-ma-location-manager .gr-ma-row-menu span{font-size:26px;line-height:1;color:#d9c596}
#gr-ma-location-manager .gr-ma-compact-status{font:11px/1.5 system-ui;color:#b1bfcb;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#gr-ma-location-manager .gr-ma-compact-status:before{content:'●';font-size:8px;margin-right:5px}
#gr-ma-location-manager [data-kind=good].gr-ma-compact-status{color:#99d1ae}#gr-ma-location-manager [data-kind=bad].gr-ma-compact-status{color:#f5a69c}#gr-ma-location-manager [data-kind=warn].gr-ma-compact-status{color:#e5c27e}#gr-ma-location-manager [data-kind=paused].gr-ma-compact-status{color:#a6c1d5}
#gr-ma-location-manager .gr-ma-list .gr-ma-row:has(.gr-ma-compact-status[data-kind=off]){min-height:50px!important}
.gr-ma-bplus-actions-overlay{position:fixed;inset:0;z-index:2147483620;background:#020a1133;font:14px/1.5 system-ui;color:#e8e1cd}
.gr-ma-bplus-actions{position:fixed;box-sizing:border-box;width:265px;max-width:calc(100vw - 20px);padding:10px;border:1px solid #b39a69;border-radius:13px;background:linear-gradient(145deg,#293e49,#0b1c28);box-shadow:0 15px 40px #000c;max-height:calc(100dvh - 20px);overflow:auto}
.gr-ma-bplus-actions strong{display:block;font:650 13px/1.5 system-ui;padding:4px 8px 10px;overflow-wrap:anywhere;border-bottom:1px solid #7f7a6355}
.gr-ma-bplus-actions button{display:block;width:100%;min-height:46px;border:0;border-bottom:1px solid #7f7a6333;border-radius:6px;padding:9px 10px;text-align:left;background:transparent;color:#e2e8eb;font:13px system-ui;cursor:pointer;touch-action:manipulation}
.gr-ma-bplus-actions button[data-action=remove]{color:#e9b5ad}.gr-ma-bplus-actions button:disabled{opacity:.42;cursor:default}.gr-ma-bplus-actions button:hover:not(:disabled){background:#52606a44}.gr-ma-bplus-actions button:focus-visible{outline:2px solid #b9dfff;outline-offset:-2px}
@media(max-width:600px){.gr-ma-bplus-actions-overlay{background:#020a11a6;backdrop-filter:blur(3px)}.gr-ma-bplus-actions{width:calc(100% - 16px);max-width:calc(100% - 16px);left:8px!important;top:auto!important;bottom:max(8px,env(safe-area-inset-bottom));padding:12px 10px max(12px,env(safe-area-inset-bottom))}.gr-ma-bplus-actions button{min-height:50px}}
`;
