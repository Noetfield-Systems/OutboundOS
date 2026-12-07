import {test,expect} from "bun:test";
import {identityMatch,leadResults,salesRecommendation,readPublicSignals,discoverLei} from "../server/commercial-agents.ts";
import {secCompanies} from "../server/intelligence.ts";
import {agentProductPage} from "../server/agent-product-page.ts";
test("registry searches full corpus, not initial slice",()=>{
 const r=secCompanies({a:{cik_str:1,title:"Other",ticker:"O"},b:{cik_str:2,title:"Acme Software",ticker:"A"}},1,"2026-12-06T00:00:00Z","Software");
 expect(r[0].company).toBe("Acme Software");
});
test("identity conflict and name similarity never auto-link",()=>{
 expect(identityMatch({company:"Acme",domain:"acme.com"},{company:"Acme",domain:"acme.org"}).state).toBe("DOMAIN_CONFLICT");
 expect(identityMatch({company:"Acme"},{company:"Acme"}).state).toBe("REVIEW_REQUIRED");
 expect(identityMatch({domain:"www.acme.com"},{domain:"acme.com"}).state).toBe("DOMAIN_MATCH");
});
test("public sources are ranked as research candidates only",async()=>{
 const s={id:"stillswitch",organization:"StillSwitch",economic_relevance:"License migration",stage:"TRANSITION_HYPOTHESIS",evidence:[],counterevidence:[]};
 const signals=await readPublicSignals(async ()=>Response.json({schema:"noetfield.stuck-signal-public.v1",signals:[s]}));
 expect(leadResults("License migration",signals,[]).results.length).toBe(1);
 expect(leadResults("Construction",signals,[]).results.length).toBe(0);
 expect(leadResults("License",signals,[]).results[0].buyer_intent).toBe("UNCONFIRMED");
});
test("customer price only and closed relationship produces no draft",()=>{
 const r=salesRecommendation({id:"p",company:"Example",status:"unsubscribed"},"Engineering","QA",299,"USD");
 expect(r.body).toBeNull();expect(r.price_basis).toBe("CUSTOMER_SUPPLIED");expect(r.communication_state).toBe("NOT_SENT");
 expect(salesRecommendation({id:"p",company:"Example",status:"new"},"Engineering","QA",null,"USD").price).toBeNull();
});
test("independent product pages call actual workspace routes",()=>{
 expect(agentProductPage("lead")).toContain("lead-agent/discover");
 expect(agentProductPage("sales")).toContain("sales-agent/recommend");
});

test("GLEIF source projects only legal-entity identifiers and field provenance",async()=>{
 const rows=await discoverLei("Siemens",async url=>{
  expect(new URL(String(url)).searchParams.get("filter[entity.legalName]")).toBe("Siemens");
  return Response.json({data:[{attributes:{lei:"529900ABCDEF12345678",entity:{legalName:{name:"Siemens Example"},legalAddress:{country:"DE"}},registration:{status:"ISSUED"}}}]});
 });
 expect(rows.length).toBe(1);expect(rows[0].identity).toBe("lei:529900ABCDEF12345678");
 expect(rows[0].fields.every((f:any)=>f.license==="CC0")).toBe(true);
});
