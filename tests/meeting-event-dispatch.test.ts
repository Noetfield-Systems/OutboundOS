import { test, expect } from "bun:test";
import { sendMeetingEventToCRM } from "../server/meeting-event-webhook";

const input={
  meeting_id:"b141b173-85f7-40ee-bfb8-5a92625ab219",
  crm_deal_id:"5a8a3e45-7a1d-4f5b-a5d8-22aa7aef4123",
  occurred_at:"2026-12-27T15:00:00.000Z",
  scheduled_for:"2026-12-28T18:00:00.000Z",
  purpose:"Resolve whether there is a material deployment opportunity.",
  expected_outcome:"Identify the decision-maker and next evidence required.",
};
const endpoint="https://platform.noetfield.com/api/corporate-crm/integrations/meeting-events/webhook";
const secret="outboundos-meeting-event-hmac-secret-at-least-32-bytes";
const now=Date.UTC(2026,11,27,15,0,0);

test("meeting CRM delivery requires an explicit native CRM deal link and a trusted endpoint",async()=>{
  expect((await sendMeetingEventToCRM({...input,crm_deal_id:""})).status).toBe("NOT_LINKED");
  expect((await sendMeetingEventToCRM({...input,crm_deal_id:"not-a-uuid"},{endpoint,secret,now:()=>now})).error_code).toBe("INVALID_CRM_DEAL_ID");
  expect((await sendMeetingEventToCRM(input,{endpoint,secret:"",now:()=>now})).status).toBe("NOT_CONFIGURED");
  expect((await sendMeetingEventToCRM(input,{
    endpoint:"https://attacker.example/collect",secret,now:()=>now,
  })).error_code).toBe("UNTRUSTED_MEETING_WEBHOOK_URL");
});

test("OutboundsOS signs a source-reported CRM event with stable idempotency and validates its receipt",async()=>{
  let sentUrl="",sentInit:RequestInit|undefined;
  const fetchImpl=async(url:RequestInfo|URL,init?:RequestInit)=>{
    sentUrl=String(url);sentInit=init;
    return new Response(JSON.stringify({
      schema:"noetfield.meeting-event.ingest-response.v1",
      accepted:true,
      event_id:"OUTBOUNDOS:outboundos:"+input.meeting_id+":MEETING_BOOKED_REPORTED",
      deal_id:input.crm_deal_id,
      activity_id:"8f66a303-3d58-489d-9f1f-2f3d7da887b4",
      kind:"MEETING_BOOKED_REPORTED",
      idempotent_replay:false,
      source_system:"OUTBOUNDOS",
      source_status:"OPERATOR_REPORTED",
    }),{status:200,headers:{"content-type":"application/json"}});
  };
  const result=await sendMeetingEventToCRM(input,{endpoint,secret,now:()=>now,fetchImpl});
  expect(result.status).toBe("SYNCED");
  expect(result.activity_id).toBe("8f66a303-3d58-489d-9f1f-2f3d7da887b4");
  expect(sentUrl).toBe(endpoint);
  expect(sentInit?.method).toBe("POST");
  expect(sentInit?.redirect).toBe("manual");
  const headers=new Headers(sentInit?.headers);
  const body=String(sentInit?.body);
  const parsed=JSON.parse(body);
  expect(parsed.schema).toBe("noetfield.meeting-event.ingest");
  expect(parsed.kind).toBe("MEETING_BOOKED_REPORTED");
  expect(parsed.meeting_event.source_status).toBe("OPERATOR_REPORTED");
  expect(parsed.meeting_event.direction).toBe("INTERNAL");
  expect(parsed.meeting_event.purpose).toBe(input.purpose);
  expect(parsed.meeting_event.expected_outcome).toBe(input.expected_outcome);
  expect(parsed.deal_id).toBe(input.crm_deal_id);
  expect(headers.get("idempotency-key")).toBe("OUTBOUNDOS:outboundos:"+input.meeting_id+":MEETING_BOOKED_REPORTED");

  const timestamp=headers.get("x-noetfield-timestamp")!;
  expect(timestamp).toBe(String(Math.floor(now/1000)));
  const key=await crypto.subtle.importKey(
    "raw",new TextEncoder().encode(secret),
    {name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const bytes=new Uint8Array(await crypto.subtle.sign(
    "HMAC",key,new TextEncoder().encode(timestamp+"."+body)));
  const signature=Array.from(bytes,x=>x.toString(16).padStart(2,"0")).join("");
  expect(headers.get("x-noetfield-signature")).toBe("sha256="+signature);
});

test("permanent CRM errors are rejected and transient failures remain retryable",async()=>{
  const permanent=await sendMeetingEventToCRM(input,{
    endpoint,secret,now:()=>now,fetchImpl:async()=>new Response("bad request",{status:422}),
  });
  expect(permanent.status).toBe("REJECTED");
  const rateLimited=await sendMeetingEventToCRM(input,{
    endpoint,secret,now:()=>now,fetchImpl:async()=>new Response("retry later",{status:429}),
  });
  expect(rateLimited.status).toBe("RETRY_REQUIRED");
  const unavailable=await sendMeetingEventToCRM(input,{
    endpoint,secret,now:()=>now,fetchImpl:async()=>new Response("unavailable",{status:503}),
  });
  expect(unavailable.status).toBe("RETRY_REQUIRED");
  const timeout=await sendMeetingEventToCRM(input,{
    endpoint,secret,now:()=>now,fetchImpl:async()=>{throw new Error("network unavailable")},
  });
  expect(timeout.status).toBe("RETRY_REQUIRED");
});

test("incorrect receipt is not accepted as native CRM persistence",async()=>{
  const result=await sendMeetingEventToCRM(input,{
    endpoint,secret,now:()=>now,fetchImpl:async()=>new Response(JSON.stringify({
      accepted:true,event_id:"different-event",deal_id:input.crm_deal_id,activity_id:"wrong",
    }),{status:200}),
  });
  expect(result.status).toBe("RETRY_REQUIRED");
  expect(result.error_code).toBe("INVALID_CRM_INGRESS_RECEIPT");
});
