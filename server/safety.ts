export const relationshipClosed = (p:any) => Boolean(p && ["lost","unsubscribed"].includes(p.status));
// A late event may enrich history, but must not reverse a closed relationship.
export const preserveRelationshipStatus = (current:string,next:string) =>
  relationshipClosed({status:current}) ? current : next;

export const eligibleForSend = (p:any) => Boolean(
  p && !relationshipClosed(p) && typeof p.email==="string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email)
  && typeof p.consent_basis==="string" && p.consent_basis.trim()
  && (p.status==="qualified"||p.status==="contacted")
);
export const sendableCampaign = (campaign:any) => campaign?.status === "active";
export const dailyCapacity = (used:number,cap:number,requested:number) =>
  Math.max(0,Math.min(Math.max(0,Math.trunc(requested)||0), Math.max(0,Math.min(1000,Math.trunc(cap)||20)-Math.max(0,Math.trunc(used)||0))));
export const cleanConsent = (v:unknown) => typeof v==="string"?v.trim().slice(0,850):"";
export const webhookEventId = (workspace:string,eventId:string) =>
  (workspace+":"+eventId).slice(0,500);
export const isUnknownSend = (createdAt:Date|string,now=Date.now()) =>
  Number.isFinite(new Date(createdAt).getTime()) && now-new Date(createdAt).getTime()>600000;
export const boundedBody = (content:string,max=350000)=>{
  if(content.length>max)throw new Error("Request too large");
  return JSON.parse(content);
};
export const isValidInboundEmail=(v:unknown)=>typeof v==="string"&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

// Automated research classification is not a purchase prediction or manual sales approval.
export function assessEconomicSignal(lead:any,assessment:any){
 const signal=String(lead.signal??"").trim(),quote=String(assessment?.evidence_quote??"").trim();
 const fit=Math.max(0,Math.min(100,Math.round(Number(assessment?.score)||0)));
 const context=/\b(?:request for (?:proposals?|quotations?)|RFP|RFQ|tender|funding announcement|job opening|job posting|migration deadline|mandatory migration|profile discovered via Apollo)\b/i;
 const harm=/\b(?:lost revenue|losing money|payment[s]? fail(?:ed|ing|ure|ures)?|unable to (?:invoice|collect|pay|deliver)|manual reconciliation|manual data entry|workaround|still broken|still failing|production outage|not working|failed implementation|failed attempts|hours every day|unreconciled|duplicate charges|blocked payment|unpaid invoices|cost overrun|repeated failure)\b/i;
 let source=false;try{const u=new URL(String(lead.evidence_url||lead.source_url||""));source=u.protocol==="https:"&&!u.username&&!u.password&&!/(^|\.)apollo\.io$/.test(u.hostname)}catch{}
 const status=assessment?.economic_signal;
 const bound=source&&quote.length>=8&&quote.length<=300&&signal.includes(quote);
 const pain=bound&&status==="REPORTED_UNRESOLVED_PAIN"&&harm.test(quote)&&!context.test(quote);
 const category=status==="COUNTEREVIDENCE"?"COUNTEREVIDENCE":pain?"REPORTED_UNRESOLVED_PAIN":context.test(signal)?"DECLARED_CONTEXT":"RESEARCH_HYPOTHESIS";
 return {fit,score:pain?fit:Math.min(fit,40),category,source_bound:bound,source_verified:false,auto_qualify:pain&&fit>=70&&Boolean(lead.email)&&Boolean(String(lead.consent_basis??"").trim()),qualification:JSON.stringify({category,fit,evidence_quote:bound?quote:null,source_bound:bound,source_verified:false,buyer_confirmed:false})};
}
