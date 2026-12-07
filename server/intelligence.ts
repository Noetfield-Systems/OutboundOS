// Independent public-source research. No Apollo, contact harvesting or automatic dispatch.
import { createHash } from "node:crypto";
const digest=(x:unknown)=>createHash("sha256").update(JSON.stringify(x)).digest("hex");
const SEC="https://www.sec.gov/files/company_tickers.json";
const clean=(x:unknown,n:number)=>typeof x==="string"?x.trim().slice(0,n):"";
export function secCompanies(raw:unknown,limit=100,observedAt=new Date().toISOString(),query=""){
 if(!raw||typeof raw!=="object"||!Number.isFinite(Date.parse(observedAt)))throw Error("INVALID_SEC_DATA");
 const out=new Map<string,any>();
 const terms=query.toLowerCase().match(/[a-z0-9]{3,}/g)||[];
 for(const v of Object.values(raw as Record<string,any>)){
  if(!v||!Number.isSafeInteger(v.cik_str)||v.cik_str<=0||!clean(v.title,220))continue;
  if(terms.length&&!terms.some(t=>clean(v.title,220).toLowerCase().split(/[^a-z0-9]+/).includes(t)))continue;
  const cik=String(v.cik_str).padStart(10,"0"),id="sec:cik:"+cik;
  if(out.has(id))continue;
  const fields=Object.entries({company:clean(v.title,220),ticker:clean(v.ticker,30),cik}).map(([field,value])=>({field,value,source_url:SEC,source_type:"official_public_registry",observed_at:observedAt,verification:"source_reported"}));
  out.set(id,{identity:id,company:clean(v.title,220),fields,source_url:SEC,observed_at:observedAt,stage:"identity_observed",outreach_ready:false});
  if(out.size>=Math.max(1,Math.min(100,Math.trunc(limit)||100)))break;
 }
 return [...out.values()];
}
export async function discoverSec(limit:number,userAgent:string,fetcher:typeof fetch=fetch,query=""){
 if(!userAgent||!userAgent.includes("@"))throw Error("SEC_CONTACT_USER_AGENT_REQUIRED");
 const res=await fetcher(SEC,{headers:{"User-Agent":userAgent,"Accept":"application/json"},redirect:"error",signal:AbortSignal.timeout(15000)});
 if(!res.ok)throw Error("SEC_HTTP_"+res.status);
 const raw=await res.text();
 if(raw.length>10_000_000)throw Error("SEC_RESPONSE_TOO_LARGE");
 const observedAt=new Date().toISOString(),companies=secCompanies(JSON.parse(raw),limit,observedAt,query);
 return {companies,source_url:SEC,observed_at:observedAt,source_digest:digest(raw),provider_fee_usd:0,cost_basis:"provider_fee_only"};
}
export async function initIntelligence(db:any){
 await db.unsafe("CREATE TABLE IF NOT EXISTS os_company_observations (workspace_id TEXT NOT NULL, identity TEXT NOT NULL, observation_hash TEXT NOT NULL, observed_at TIMESTAMPTZ NOT NULL, payload JSONB NOT NULL, PRIMARY KEY(workspace_id,identity,observation_hash))");
}
export async function storeDiscovery(db:any,workspace:string,receipt:Awaited<ReturnType<typeof discoverSec>>){
 let added=0;
 for(const company of receipt.companies){
  const hash=digest({source:receipt.source_url,fields:company.fields.map(({field,value}:any)=>({field,value}))});
  const rows=await db.unsafe("INSERT INTO os_company_observations(workspace_id,identity,observation_hash,observed_at,payload) VALUES($1,$2,$3,$4,$5::jsonb) ON CONFLICT(workspace_id,identity,observation_hash) DO UPDATE SET observed_at=EXCLUDED.observed_at,payload=EXCLUDED.payload RETURNING (xmax=0) AS inserted",[workspace,company.identity,hash,receipt.observed_at,JSON.stringify({...company,source_digest:receipt.source_digest})]);
  if(rows[0]?.inserted)added++;
 }
 return {added,observed:receipt.companies.length,source_url:receipt.source_url,observed_at:receipt.observed_at,source_digest:receipt.source_digest,provider_fee_usd:0,cost_basis:receipt.cost_basis,verified_pain:0,buyer_intent:0};
}
export async function listIntelligence(db:any,workspace:string){
 return db.unsafe("SELECT DISTINCT ON (identity) identity,observed_at,payload FROM os_company_observations WHERE workspace_id=$1 ORDER BY identity,observed_at DESC LIMIT 100",[workspace]);
}
