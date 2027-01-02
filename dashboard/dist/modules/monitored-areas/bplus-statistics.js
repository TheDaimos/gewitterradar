import {element as el} from './premium-dialog.js?v=41489r1';
export const DELIVERY_FIELDS=Object.freeze([
 ['qualified','Qualifiziert','Qualified'],['accepted','Von HA angenommen','Accepted by HA'],['held_back','Zurückgehalten','Held back'],['failed','Fehlgeschlagen','Failed'],['pending','Wartend','Pending'],['unknown','Annahme unklar','Acceptance unknown'],['not_sent_other','Andere Gründe','Other reasons']
]);
export const deliveryMetrics=deliveries=>DELIVERY_FIELDS.map(([key,de,en])=>({key,de,en,value:Number.isSafeInteger(deliveries?.strikes?.[key])&&deliveries.strikes[key]>=0?deliveries.strikes[key]:null}));
export function activationAppearance(name,state={}){
 if(typeof state[name+'_requested']!=='boolean'||typeof state[name+'_running']!=='boolean')return {kind:'unknown',de:'Nicht geprüft',en:'Not checked'};
 if(!state[name+'_requested'])return {kind:'off',de:'Aus',en:'Off'};
 if(name==='capture'&&state.storage_failing)return {kind:'bad',de:'Speicherfehler',en:'Storage error'};
 if(!state[name+'_running'])return {kind:'bad',de:'Läuft nicht',en:'Not running'};
 if(name==='capture'&&(!state.sources_loaded||state.locations_covered<state.locations_monitored))return {kind:'warn',de:'Eingeschränkt',en:'Limited'};
 return {kind:'good',de:name==='capture'?'Erfassung läuft':'Versand bereit',en:name==='capture'?'Capture running':'Sending ready'};
}
const button=(text,run)=>{const b=el('button',text);b.type='button';b.onclick=run;return b;};
/** Full statistics is a real subview using the same confirmed snapshot; no extra fetch. */
export function deliverySummary(dialog,deliveries,{say,en=false}={}){
 const section=el('section');section.className='gr-ma-delivery-summary';
 section.append(el('h3',say('Versand · letzte 24 Stunden','Sending · last 24 hours')));
 const metrics=deliveryMetrics(deliveries),cards=el('div');cards.className='gr-ma-delivery-cards';
 const value=number=>number==null?say('Nicht verfügbar','Unavailable'):new Intl.NumberFormat(en?'en-GB':'de-DE').format(number);
 for(const metric of metrics.slice(0,3)){const card=el('div');card.append(el('strong',value(metric.value)),el('span',say(metric.de,metric.en)));cards.append(card);}section.append(cards);
 const notice=el('p',say('Blitzmeldungen je Gerät. Von HA angenommen bestätigt keine Anzeige oder Zustellung am Smartphone.','Strike messages per device. Acceptance by HA does not confirm display or delivery on the phone.'));notice.className='gr-ma-delivery-note';section.append(notice);
 const details=el('details');details.append(el('summary',say('Weitere Kennzahlen','More figures')));
 for(const metric of metrics.slice(3))details.append(el('p',say(metric.de,metric.en)+': '+value(metric.value)));section.append(details);
 section.append(button(say('Vollständige Statistik öffnen','Open full statistics'),()=>{
  const body=dialog.body,scroll=body.scrollTop,nodes=[...body.childNodes],focus=body.getRootNode()?.activeElement,back=dialog.panel.querySelector('.gr-ma039-back'),previousBack=back.onclick;
  const full=el('section');full.className='gr-ma-delivery-full';full.tabIndex=-1;full.append(el('h3',say('Vollständige Versandstatistik','Full sending statistics')),el('p',notice.textContent));
  const table=el('table');table.setAttribute('aria-label',say('Blitzmeldungen je Gerät in den letzten 24 Stunden','Strike messages per device in the last 24 hours'));
  for(const metric of metrics){const row=el('tr'),name=el('th',say(metric.de,metric.en));name.scope='row';row.append(name,el('td',value(metric.value)));table.append(row);}full.append(table);
  full.append(el('p',say('Zurückgehaltene Meldungen sind keine verlorenen Blitzaufzeichnungen. Wartende und unklare Meldungen sind keine bestätigten Zustellungen.','Held-back notifications do not mean lost lightning records. Pending and unclear messages are not confirmed deliveries.')));
  const restore=()=>{back.onclick=previousBack;body.replaceChildren(...nodes);body.scrollTop=scroll;if(focus?.isConnected)focus.focus({preventScroll:true});};
  full.append(button(say('Zurück zu Erfassung und Versand','Back to capture and sending'),restore));back.onclick=restore;body.replaceChildren(full);body.scrollTop=0;full.focus({preventScroll:true});
 }));
 return section;
}
export const ACTIVATION_STYLES=`
#gr-ma-activation .gr-ma039-panel{width:min(760px,100%)}
#gr-ma-activation .gr-ma-activation-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:start}
#gr-ma-activation fieldset{margin:0;padding:13px;border:1px solid #8e78568a;border-radius:12px;background:linear-gradient(145deg,#243944,#0e2431)}
#gr-ma-activation legend{padding:0 6px;font:650 15px system-ui;color:#e8d4a9}
#gr-ma-activation p{font-size:12px;color:#c0d0da;line-height:1.55}
#gr-ma-activation .gr-ma-activation-state{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:44px}
#gr-ma-activation .gr-ma-activation-state span{font:650 12px system-ui;color:#b9c9d4}
#gr-ma-activation [data-state=good] span{color:#a7dab8}#gr-ma-activation [data-state=bad] span{color:#ffb4a3}#gr-ma-activation [data-state=warn] span{color:#e9c88c}
#gr-ma-activation button[role=switch]{min-width:76px;border-radius:22px;background:#21343f;border-color:#78909a;font:650 12px system-ui}
#gr-ma-activation button[role=switch][aria-checked=true]{background:linear-gradient(#70623d,#304439);border-color:#bfa16b;color:#f8e6bf}
#gr-ma-activation label{display:block;font:600 13px/1.5 system-ui;color:#e5dfcd}
#gr-ma-activation .gr-ma-delivery-summary{border:1px solid #8b785580;border-radius:12px;padding:12px;margin:15px 0;background:#112732}
#gr-ma-activation h3{margin:0 0 12px;font:650 15px system-ui;color:#e9d4ab}
#gr-ma-activation .gr-ma-delivery-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
#gr-ma-activation .gr-ma-delivery-cards>div{border:1px solid #69818b66;border-radius:9px;padding:9px;background:linear-gradient(150deg,#2c414b,#122632)}
#gr-ma-activation .gr-ma-delivery-cards strong{display:block;color:#ecd5a2;font:650 23px system-ui;font-variant-numeric:tabular-nums}
#gr-ma-activation .gr-ma-delivery-cards span{font:11px/1.4 system-ui;color:#b9cbd6;display:block}
#gr-ma-activation .gr-ma-delivery-full table{border-collapse:collapse;width:100%;margin:16px 0;font:13px system-ui}
#gr-ma-activation .gr-ma-delivery-full :is(th,td){text-align:left;padding:12px 8px;border-bottom:1px solid #70808a66}#gr-ma-activation .gr-ma-delivery-full td{text-align:right;font-variant-numeric:tabular-nums}
@media(max-width:600px){#gr-ma-activation .gr-ma-activation-grid{grid-template-columns:1fr}#gr-ma-activation .gr-ma-delivery-cards{gap:5px}#gr-ma-activation .gr-ma-delivery-cards>div{padding:8px}}
`;
