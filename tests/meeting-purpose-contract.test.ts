import { test, expect } from "bun:test";
import { readFileSync } from "node:fs";

const app=readFileSync(new URL("../server/index.tsx",import.meta.url),"utf8");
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

test("reported-booking lifecycle has separate source state and capture fields",()=>{
  expect(fieldops).toContain("ADD COLUMN IF NOT EXISTS purpose");
  expect(fieldops).toContain("ADD COLUMN IF NOT EXISTS expected_outcome");
  expect(fieldops).toContain("ADD COLUMN IF NOT EXISTS lifecycle_status");
  expect(fieldops).toContain('lifecycle_status==="MEETING_BOOKED_REPORTED"');
  expect(fieldops).toContain('lifecycle_status==="MEETING_BOOKED"');
  expect(fieldopsUi).toContain('name="meeting_purpose"');
  expect(fieldopsUi).toContain('name="expected_outcome"');
});
