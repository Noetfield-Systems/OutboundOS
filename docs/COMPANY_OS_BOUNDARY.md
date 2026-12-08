# OutboundOS ↔ Sina Founder OS / Company OS / Motor / Runway

The canonical Sina Founder OS integration notes (Noetfield-Systems/sina_founder_os, integrations/noetfeld-os/README.md) say the Founder→Company execution handoff is not commissioned and require a Governor-authorized DecisionRecord + WorkPacket, A3 authority ceiling, tenant binding and independent verification.

**Do not create a parallel OS scheduler, workforce registry, memory system or authority grant.** OutboundOS is a vertical sales runtime and sends only minimal aggregate events to a future authenticated adapter. Default network dispatch: disabled until a real endpoint, contract, tenant, signature and receipt are verified.

Required wire contract when activated:
- Input: `SalesMissionPacket.v1` carrying company, tenant, campaign, budget cap, expiry, idempotency key, DecisionRecord and typed WorkPacket from Company OS.
- Output: `OutboundSalesEvent.v1` with event_id, tenant_id, state, provider receipt, verified evidence and cost.
- No unrestricted customer PII, raw email content, admin keys or private memory in cross-company telemetry.
- No unapproved money movement, nonconsensual messaging or fabricated evidence.

The product remains fully usable independently. Provider APIs and campaign automation are separate from the higher-level Founder OS commissioning state.


## Send and reply evidence handoff
The existing authorized integration supplies workspace/venture identity, native tenant and relationship or deal reference, explicit authorized From and Reply-To, provider message/thread ID and message purpose. Store provider acceptance separately from delivery, bounce, reply, opt-out and actual conversion. Resolve replies by original immutable message/thread within the same workspace; ambiguous new inbound messages remain in the existing operator's queue until identified. Reconcile the source-owned CRM and next action with message-ID idempotency; external portfolio reporting contains only authorized aggregates and evidence references. Do not hardcode private operator domains or aliases in public source, infer authority from a shared mailbox, create another sender or claim provider E2E from a document. This is an integration contract, not an implemented external adapter.


## Evidence-first operator discovery handoff
For an existing authorized owner integration, accept the originating relationship lane, source-backed candidate observations, current owner disposition and relevant commercial purpose as scoped context. Distinguish seller advertisements, directories and job/gig listings from independently corroborated operational evidence or buyer-reported needs. A published service offering, title or search result is not proof of buyer intent or mutual partnership interest. The source owner can provide a scoped qualification disposition and reasons; preserve current exclusions and existing sender authority rather than relabeling the relationship. A source-backed candidate is not a confirmed buyer, partner or permission to send. No hardcoded private operator preferences, PII or commercial case histories in public source; independent product users retain their own legitimate sales and procurement workflows. This is the existing integration contract, not proof of live adapter adoption.
