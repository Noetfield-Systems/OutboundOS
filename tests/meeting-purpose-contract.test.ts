import { test, expect } from "bun:test";
import { readFileSync } from "node:fs";

const app=readFileSync(new URL("../server/index.tsx",import.meta.url),"utf8");
const meetingWebhook=readFileSync(new URL("../server/meeting-event-webhook.ts",import.meta.url),"utf8");
const fieldops=readFileSync(new URL("../server/fieldops.ts",import.meta.url),"utf8");
const fieldopsUi=readFileSync(new URL("../server/fa.html",import.meta.url),"utf8");

test("meeting creation requires a purpose and expected output and remains reported",()=>{
  expect(app).toContain("purpose:v('mPurpose')");
  expect(app).toContain("expected_outcome:v('mExpectedOutcome')");
  expect(app).toContain("if(!purpose||!expectedOutcome)");
  expect(app).toContain("MEETING_BOOKED_REPORTED");
  expect(app).toContain('calendar_confirmation:"NOT_INFERRED"');
  expect(app).toContain("calendar confirmation not inferred");
});

test("meeting UI distinguishes a recorded entry from a provider booking",()=>{
  expect(app).toContain("Purpose before scheduling.");
  expect(app).toContain("Operator-reported entries; no calendar receipt inferred");
  expect(app).toContain("This records an operator-reported meeting entry");
  expect(app).not.toContain("Confirmed manually or integrated");
});

test("qualification funnel excludes contact activity and meeting status",()=>{
  expect(app).toContain("qualified:data.leads.filter(l=>l.status==='qualified'||l.status==='won'||l.outcome==='qualified').length");
  expect(app).not.toContain("qualified:data.leads.filter(l=>['qualified','contacted','replied','meeting','won'].includes(l.status)).length");
  expect(fieldops).toContain("export function isQualifiedContact");
  expect(fieldops).toContain("contacts.filter((c:any)=>isQualifiedContact(c))");
});

test("OutboundOS state readback exports a stable reported meeting event for the native CRM",()=>{
  expect(app).toContain("'schema','noetfield.meeting-event.v1'");
  expect(app).toContain("'source_system','OUTBOUNDOS'");
  expect(app).toContain("'source_status','OPERATOR_REPORTED'");
  expect(app).toContain("'direction','INTERNAL'");
  expect(app).toContain("'source_event_id','outboundos:'||id||':'||lifecycle_status");
  expect(app).toContain("'occurred_at',created_at");
  expect(app).toContain("'scheduled_for',when_at");
  expect(app).toContain("'meeting_reference','outboundos:'||id");
});

test("only an owner-provisioned first-party workspace can write to the corporate CRM",()=>{
  expect(app).toContain("internalWorkspace(w,Bun.env)");
  expect(app).toContain("Corporate CRM linkage is restricted to an explicitly provisioned first-party workspace.");
  expect(app).toContain("if(crmDealId&&!internalWorkspace(w,Bun.env))");
  expect(app).toContain("if(!internalWorkspace(w,Bun.env))return fail");
});

test("OutboundOS persists an explicit native CRM deal link, sync receipt, and retry path",()=>{
  expect(app).toContain("crm_deal_id");
  expect(app).toContain("crm_sync_status");
  expect(app).toContain("crm_activity_id");
  expect(app).toContain("crm_sync_error");
  expect(app).toContain("crm_sync_attempted_at");
  expect(app).toContain("sendMeetingEventToCRM");
  expect(app).toContain("if(api===\"meetings/sync\"&&method===\"POST\")");
  expect(app).toContain("async function syncMeetingToCRM(id)");
  expect(app).toContain("Retry CRM sync");
  expect(app).toContain("Corporate CRM sync:");
  expect(app).toContain("NOT_LINKED");
  expect(meetingWebhook).toContain("INVALID_CRM_DEAL_ID");
});

test("reported-booking lifecycle has separate source state and capture fields",()=>{
  expect(fieldops).toContain("ADD COLUMN IF NOT EXISTS purpose");
  expect(fieldops).toContain("ADD COLUMN IF NOT EXISTS expected_outcome");
  expect(fieldops).toContain("ADD COLUMN IF NOT EXISTS lifecycle_status");
  expect(fieldops).toContain('lifecycle_status==="MEETING_BOOKED_REPORTED"');
  expect(fieldops).toContain('lifecycle_status==="MEETING_BOOKED"');
  expect(fieldopsUi).toContain('name="meeting_purpose"');
  expect(fieldopsUi).toContain('name="expected_outcome"');
});
