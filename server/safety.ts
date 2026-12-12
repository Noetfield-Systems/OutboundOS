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


const FOUNDER_DECISION_ROLES = new Set([
  "BUYER","VENDOR","SUPPLIER","PROCUREMENT_INTERMEDIARY","DELIVERY_CONTRACTOR",
  "CHANNEL_PARTNER","INVESTOR","PLATFORM","ADMINISTRATIVE_COUNTERPARTY"
]);
const FOUNDER_DECISION_CLASSES = new Set([
  "QUALIFIED_BUYER","ACTIVE_PROCUREMENT","AWARDED_OR_CONTRACTED",
  "PARTNER_WITH_VERIFIED_ECONOMIC_PATH","INVESTOR_OR_CAPITAL_CHANNEL"
]);
const FOUNDER_DECISION_DIRECTIONS = new Set([
  "COUNTERPARTY_TO_COMPANY","COMPANY_TO_COUNTERPARTY","MUTUAL_VALUE",
  "THIRD_PARTY_FUNDED","CAPITAL_INBOUND","PROCUREMENT_OUTBOUND","UNKNOWN"
]);

export function validateFounderAttentionDecision(value:any){
  if(!value||typeof value!=="object"||Array.isArray(value))return {ok:false,reason:"FOUNDER_DECISION_REQUIRED"};
  if(value.schema!=="noetfield.founder-economic-attention-decision.v1")return {ok:false,reason:"FOUNDER_DECISION_SCHEMA_INVALID"};
  if(value.action!=="ACT")return {ok:false,reason:"NO_ACTION_OR_WAIT_IS_NOT_A_FOLLOWUP"};
  if(!FOUNDER_DECISION_ROLES.has(value.actor_role)||!FOUNDER_DECISION_CLASSES.has(value.classification)
     ||!FOUNDER_DECISION_DIRECTIONS.has(value.money_value_direction))return {ok:false,reason:"ROLE_CLASSIFICATION_OR_VALUE_DIRECTION_INVALID"};
  const roleClassValid = (() => {
    const role=value.actor_role, kind=value.classification, direction=value.money_value_direction;
    if(role==="BUYER")return ["QUALIFIED_BUYER","ACTIVE_PROCUREMENT","AWARDED_OR_CONTRACTED"].includes(kind)
      && ["COUNTERPARTY_TO_COMPANY","THIRD_PARTY_FUNDED","MUTUAL_VALUE"].includes(direction);
    if(role==="INVESTOR")return kind==="INVESTOR_OR_CAPITAL_CHANNEL"
      && ["CAPITAL_INBOUND","COUNTERPARTY_TO_COMPANY"].includes(direction);
    if(role==="CHANNEL_PARTNER")return kind==="PARTNER_WITH_VERIFIED_ECONOMIC_PATH"
      && ["MUTUAL_VALUE","COUNTERPARTY_TO_COMPANY","THIRD_PARTY_FUNDED"].includes(direction);
    if(["VENDOR","SUPPLIER","PROCUREMENT_INTERMEDIARY","DELIVERY_CONTRACTOR"].includes(role))
      return ["ACTIVE_PROCUREMENT","AWARDED_OR_CONTRACTED"].includes(kind)
        && ["COMPANY_TO_COUNTERPARTY","PROCUREMENT_OUTBOUND","MUTUAL_VALUE"].includes(direction);
    if(role==="PLATFORM")return (kind==="ACTIVE_PROCUREMENT"&&["COMPANY_TO_COUNTERPARTY","PROCUREMENT_OUTBOUND"].includes(direction))
      || (kind==="PARTNER_WITH_VERIFIED_ECONOMIC_PATH"&&direction==="MUTUAL_VALUE");
    return false;
  })();
  if(!roleClassValid)return {ok:false,reason:"ACTOR_ROLE_DOES_NOT_MATCH_ECONOMIC_CLASSIFICATION_OR_VALUE_DIRECTION"};
  const fields=["new_material_evidence_ref","new_material_evidence_summary","decision_or_deadline",
    "decision_authority","incremental_value_basis","credible_outcome_delta","no_action_comparison","stop_condition"];
  for(const field of fields)if(typeof value[field]!=="string"||!value[field].trim()||value[field].trim().length>2000)
    return {ok:false,reason:"MISSING_"+field.toUpperCase()};
  if(!Number.isInteger(value.attention_minutes)||value.attention_minutes<1||value.attention_minutes>120)
    return {ok:false,reason:"ATTENTION_MINUTES_INVALID"};
  return {ok:true,value};
}
