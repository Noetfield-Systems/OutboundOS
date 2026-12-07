// Customer-facing projections over existing research and relationship operations.
const text=(x:unknown,n=500)=>typeof x==="string"?x.trim().slice(0,n):"";
const tokens=(v:string)=>new Set(v.toLowerCase().match(/[a-z0-9]{3,}/g)||[]);
const stop=new Set(["the","and","for","with","from","our","your","that","this","are","business","company","companies","inc","ltd","corporation"]);
function overlap(a:string,b:string){const aa=[...tokens(a)].filter(x=>!stop.has(x)),bb=tokens(b);return aa.filter(x=>bb.has(x));}
export function identityMatch(a:any,b:any){
 const domain=(x:any)=>{try{return new URL("https://"+String(x).replace(/^https?:\/\//,"")).hostname.replace(/^www\./,"")}catch{return ""}};
 const ad=domain(a.domain||""),bd=domain(b.domain||"");
 if(a.cik&&b.cik&&String(a.cik)!==String(b.cik))return {state:"CONFLICT",score:0};
 if(a.cik&&b.cik&&String(a.cik)===String(b.cik))return {state:"REGISTRY_ID_MATCH",score:1};
 if(ad&&bd&&ad!==bd)return {state:"DOMAIN_CONFLICT",score:0};
 if(ad&&bd&&ad===bd)return {state:"DOMAIN_MATCH",score:1};
 const aa=[...tokens(text(a.company))].filter(x=>!stop.has(x)),bb=[...tokens(text(b.company))].filter(x=>!stop.has(x));
 const union=new Set([...aa,...bb]),matches=aa.filter(x=>bb.includes(x)).length;
 return {state:"REVIEW_REQUIRED",score:union.size?matches/union.size:0};
}
const fixed="https://noetfield-commercial-discovery.sina-kazemnezhad-ca.workers.dev/public/stuck-signals?operation=discover_stuck_signals";
export async function readPublicSignals(fetcher=fetch){
 const r=await fetcher(fixed,{redirect:"error",signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error("DISCOVERY_SOURCE_HTTP_"+r.status);
 const d=await r.json() as any;
 if(d.schema!=="noetfield.stuck-signal-public.v1"||!Array.isArray(d.signals)||d.signals.length>4)throw Error("DISCOVERY_SOURCE_CONTRACT");
 return d.signals;
}
export async function discoverLei(query:string,fetcher=fetch){
 const term=text(query,120);
 if(!term)return [];
 const u=new URL("https://api.gleif.org/api/v1/lei-records");u.searchParams.set("filter[entity.legalName]",term);u.searchParams.set("page[size]","15");
 const r=await fetcher(u.href,{redirect:"error",signal:AbortSignal.timeout(8000),headers:{accept:"application/vnd.api+json"}});
 if(!r.ok)throw Error("GLEIF_HTTP_"+r.status);
 const d=await r.json() as any,observed_at=new Date().toISOString(),out=new Map();
 if(!Array.isArray(d.data))throw Error("GLEIF_CONTRACT");
 for(const row of d.data.slice(0,15)){
  const a=row?.attributes,lei=a?.lei,company=text(a?.entity?.legalName?.name,220);
  if(!/^[A-Z0-9]{20}$/.test(lei||"")||!company||a?.entity?.category==="SOLE_PROPRIETOR")continue;
  const source_url="https://api.gleif.org/api/v1/lei-records/"+lei;
  const fields=Object.entries({company,lei,country:a?.entity?.legalAddress?.country??null,registration_status:a?.registration?.status??null,last_update:a?.registration?.lastUpdateDate??null}).map(([field,value])=>({field,value,source_url,source_type:"official_global_lei_registry",observed_at,verification:"source_reported",license:"CC0"}));
  out.set(lei,{identity:"lei:"+lei,company,fields,source_url,observed_at});
 }
 return [...out.values()];
}
export function leadResults(offer:string,signals:any[],registry:any[],profile:any=null){
 const rows=signals.map(s=>({id:s.id,company:s.organization,identity:s.identity,stage:s.stage,fit_terms:overlap(offer,s.economic_relevance||""),evidence:s.evidence,counterevidence:s.counterevidence,freshness:s.freshness,verified_residual_pain:false,buyer_intent:"UNCONFIRMED",next_action:"Check current unresolved workflow and incumbent coverage before proposing work."}));
 for(const c of registry){const fit=overlap(offer,c.company);if(!fit.length)continue;rows.push({id:c.identity,company:c.company,identity:{status:"REGISTRY_ID_OBSERVED",registry_identifier:c.identity},stage:"IDENTITY_CONTEXT",fit_terms:fit,evidence:c.fields,counterevidence:[],freshness:c.observed_at,verified_residual_pain:false,buyer_intent:"UNCONFIRMED",next_action:"Find a current first-party operational problem; company name match alone is not economic exposure."});}
 return {schema:"outbound.lead-agent.v1",offer,profile,results:rows.filter(r=>r.fit_terms.length>0).sort((a,b)=>b.fit_terms.length-a.fit_terms.length).slice(0,20),reviewed:rows.length,ranking_basis:"lexical relevance only; not calibrated buying probability",verified_pain_count:0,buyer_intent_count:0};
}
export function salesRecommendation(lead:any,offer:string,scope:string,price:unknown,currency:string,history:any[]=[]){
 if(!text(offer)||!text(scope))throw Error("OFFER_AND_SCOPE_REQUIRED");
 if(price!==null&&price!==undefined&&(typeof price!=="number"||!Number.isFinite(price)||price<=0))throw Error("INVALID_PRICE");
 if(!["USD","CAD","EUR","GBP"].includes(currency))throw Error("INVALID_CURRENCY");
 const closed=["lost","unsubscribed","needs_review"].includes(lead.status);
 const inbound=history.find(m=>m.direction==="inbound");
 return {schema:"outbound.sales-agent.v1",prospect_id:lead.id,company:lead.company,offer,scope,price:price??null,currency,price_basis:price==null?"UNSPECIFIED":"CUSTOMER_SUPPLIED",rationale:text(lead.signal,600)||"No current buyer problem recorded.",evidence_url:lead.evidence_url||lead.source_url||null,buyer_intent:"UNCONFIRMED",next_action:closed?"Respect closed or unresolved relationship; no contact.":inbound?"Review latest inbound message and use native reply workflow.":"Confirm relevance and contact permission; use native campaign workflow.",subject:closed?null:"A possible fit for "+text(lead.company,120),body:closed?null:"Hello,\n\nWe offer "+offer+". A possible scope is "+scope+". Would this be relevant to a current priority?"+(price!=null?" Proposed price: "+currency+" "+price+".":"")+"\n\nThank you.",communication_state:"NOT_SENT",payment_state:"NOT_VERIFIED"};
}
