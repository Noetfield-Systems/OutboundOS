import {test,expect} from "bun:test";
import {secCompanies,discoverSec} from "../server/intelligence.ts";
test("CIK deduplicates multiple share classes and preserves provenance",()=>{
 const rows=secCompanies({a:{cik_str:123,title:"Example Inc",ticker:"AAA"},b:{cik_str:123,title:"Example Inc",ticker:"AAB"},c:{cik_str:456,title:"Other",ticker:"BBB"}},100,"2026-12-06T00:00:00Z");
 expect(rows.length).toBe(2);expect(rows[0].identity).toBe("sec:cik:0000000123");
 expect(rows[0].fields.every((f:any)=>f.source_url.startsWith("https://www.sec.gov/")&&f.verification==="source_reported")).toBe(true);
 expect(rows[0].outreach_ready).toBe(false);
});
test("source limit and malformed rows",()=>{expect(secCompanies({bad:{cik_str:0,title:"bad"},a:{cik_str:1,title:"A"},b:{cik_str:2,title:"B"}},1).length).toBe(1)});
test("fixed public source, required contact agent, no commercial claims",async()=>{
 let calls=0;
 const f=async (url:any,options:any)=>{calls++;expect(url).toBe("https://www.sec.gov/files/company_tickers.json");expect(options.redirect).toBe("error");return new Response(JSON.stringify({a:{cik_str:1,title:"A",ticker:"A"}}))};
 await expect(discoverSec(100,"",f as typeof fetch)).rejects.toThrow("SEC_CONTACT_USER_AGENT_REQUIRED");
 const r=await discoverSec(100,"Example research admin@example.com",f as typeof fetch);
 expect(calls).toBe(1);expect(r.companies.length).toBe(1);expect(r.provider_fee_usd).toBe(0);expect(r.cost_basis).toBe("provider_fee_only");expect(r.source_digest.length).toBe(64);
});
