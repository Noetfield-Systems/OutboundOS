import { test, expect } from "bun:test";
import { validateFounderAttentionDecision } from "../server/safety.ts";

const valid = {
  schema: "noetfield.founder-economic-attention-decision.v1",
  action: "ACT",
  actor_role: "BUYER",
  classification: "QUALIFIED_BUYER",
  money_value_direction: "COUNTERPARTY_TO_COMPANY",
  new_material_evidence_ref: "gmail-thread:buyer-request-2026-12-12",
  new_material_evidence_summary: "Buyer asked for a scoped proposal and confirmed the budget owner.",
  decision_or_deadline: "Buyer will select a supplier after proposal review.",
  decision_authority: "Named procurement owner confirmed in the buyer's message.",
  incremental_value_basis: "Specific scoped paid proposal requested; amount remains unknown.",
  credible_outcome_delta: "A reply can deliver the requested proposal for a live buyer decision.",
  attention_minutes: 20,
  no_action_comparison: "No action would miss the buyer's requested proposal window.",
  stop_condition: "Stop after the requested proposal is delivered or buyer declines."
};

test("fresh evidence-backed buyer decision can authorize one follow-up", () => {
  const result = validateFounderAttentionDecision(valid);
  expect(result.ok).toBe(true);
});

test("open thread, elapsed timer or prior sent message cannot authorize follow-up", () => {
  expect(validateFounderAttentionDecision(null).ok).toBe(false);
  expect(validateFounderAttentionDecision({ ...valid, new_material_evidence_ref: "" }).ok).toBe(false);
});

test("NO_ACTION, WAIT and terminal classifications cannot authorize dispatch", () => {
  for (const action of ["NO_ACTION", "WAIT", "ABANDON"]) {
    expect(validateFounderAttentionDecision({ ...valid, action }).ok).toBe(false);
  }
  for (const classification of ["VENDOR_SOLICITATION", "INTERMEDIARY_OR_PLATFORM", "ABANDONED_OR_TERMINAL", "WAITING_EXTERNAL_EVENT", "ADMINISTRATIVE"]) {
    expect(validateFounderAttentionDecision({ ...valid, classification }).ok).toBe(false);
  }
});

test("vendor is not converted into a buyer by a positive reply", () => {
  expect(validateFounderAttentionDecision({ ...valid, actor_role: "VENDOR", classification: "QUALIFIED_BUYER" }).ok).toBe(false);
  expect(validateFounderAttentionDecision({ ...valid, actor_role: "VENDOR", classification: "ACTIVE_PROCUREMENT", money_value_direction: "COMPANY_TO_COUNTERPARTY" }).ok).toBe(true);
  expect(validateFounderAttentionDecision({ ...valid, actor_role: "INVESTOR", classification: "QUALIFIED_BUYER" }).ok).toBe(false);
});

test("attention cost and decision authority are mandatory", () => {
  expect(validateFounderAttentionDecision({ ...valid, attention_minutes: 0 }).ok).toBe(false);
  expect(validateFounderAttentionDecision({ ...valid, decision_authority: "" }).ok).toBe(false);
  expect(validateFounderAttentionDecision({ ...valid, stop_condition: "" }).ok).toBe(false);
});
