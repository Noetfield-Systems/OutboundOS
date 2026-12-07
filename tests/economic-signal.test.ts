import {test,expect} from "bun:test";
import {assessEconomicSignal,eligibleForSend} from "../server/safety.ts";
const base={email:"buyer@example.org",consent_basis:"fixture",source_url:"https://example.org/report",signal:"Manual reconciliation continues after failed attempts."};
const assessment={score:95,economic_signal:"REPORTED_UNRESOLVED_PAIN",evidence_quote:"Manual reconciliation continues"};
test("ICP fit alone and declarations cannot auto qualify",()=>{
 for(const signal of ["Profile discovered via Apollo","RFP closes tomorrow","Funding announcement","Mandatory migration deadline","Outdated connector documentation"]){
  const r=assessEconomicSignal({...base,signal},{...assessment,evidence_quote:signal});
  expect(r.auto_qualify).toBe(false);expect(r.score).toBeLessThanOrEqual(40);
 }
});
test("source-bound pain is research evidence, not buyer confirmation",()=>{
 const r=assessEconomicSignal(base,assessment);expect(r.auto_qualify).toBe(true);expect(r.source_verified).toBe(false);
 expect(JSON.parse(r.qualification).buyer_confirmed).toBe(false);
 expect(assessEconomicSignal(base,{...assessment,evidence_quote:"invented loss"}).auto_qualify).toBe(false);
 expect(assessEconomicSignal({...base,source_url:"https://app.apollo.io/people/id"},assessment).auto_qualify).toBe(false);
 expect(assessEconomicSignal(base,{...assessment,economic_signal:"COUNTEREVIDENCE"}).auto_qualify).toBe(false);
 expect(assessEconomicSignal({...base,consent_basis:""},assessment).auto_qualify).toBe(false);
});
test("existing authorized human qualification and followup paths stay available",()=>{
 expect(eligibleForSend({...base,status:"qualified",signal:""})).toBe(true);
 expect(eligibleForSend({...base,status:"contacted",signal:""})).toBe(true);
 expect(eligibleForSend({...base,status:"unsubscribed"})).toBe(false);
});
