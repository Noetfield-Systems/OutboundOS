export type MeetingSyncStatus = "SYNCED" | "NOT_LINKED" | "NOT_CONFIGURED" | "RETRY_REQUIRED" | "REJECTED";

export type MeetingSyncResult = {
  status: MeetingSyncStatus;
  activity_id?: string;
  idempotent_replay?: boolean;
  http_status?: number;
  error_code?: string;
};

export type MeetingEventInput = {
  meeting_id: string;
  crm_deal_id: string;
  occurred_at: string;
  scheduled_for: string;
  purpose: string;
  expected_outcome: string;
  evidence_url?: string;
};

export type MeetingWebhookConfig = {
  endpoint?: string;
  secret?: string;
  now?: () => number;
  fetchImpl?: typeof fetch;
};

const WEBHOOK_PATH = "/api/corporate-crm/integrations/meeting-events/webhook";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function hex(bytes: Uint8Array): string {
  return Array.from(bytes, value => value.toString(16).padStart(2, "0")).join("");
}

function validIso(value: string): boolean {
  if (!value || !Number.isFinite(Date.parse(value))) return false;
  return /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value);
}

function trustedEndpoint(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" &&
      url.hostname === "platform.noetfield.com" &&
      url.pathname === WEBHOOK_PATH &&
      !url.username && !url.password && !url.search && !url.hash;
  } catch {
    return false;
  }
}

/**
 * Send one operator-reported meeting event to the original Corporate CRM.
 * The source event ID is stable across retries; a configured CRM link is
 * required, and no contact identity is inferred from email/name.
 */
export async function sendMeetingEventToCRM(
  input: MeetingEventInput,
  config: MeetingWebhookConfig = {},
): Promise<MeetingSyncResult> {
  if (!input.crm_deal_id) return { status: "NOT_LINKED" };
  if (!UUID.test(input.crm_deal_id)) return { status: "REJECTED", error_code: "INVALID_CRM_DEAL_ID" };
  if (!input.meeting_id || input.meeting_id.length > 80 ||
      !input.purpose?.trim() || input.purpose.length > 700 ||
      !input.expected_outcome?.trim() || input.expected_outcome.length > 700 ||
      !validIso(input.occurred_at) || !validIso(input.scheduled_for)) {
    return { status: "REJECTED", error_code: "INVALID_MEETING_EVENT" };
  }

  const endpoint = config.endpoint ?? Bun.env.NOETFIELD_MEETING_EVENT_WEBHOOK_URL ?? "";
  const secret = config.secret ?? Bun.env.MEETING_EVENT_WEBHOOK_SECRET_OUTBOUNDOS ?? "";
  if (!endpoint || secret.length < 32) return { status: "NOT_CONFIGURED" };
  if (!trustedEndpoint(endpoint)) return { status: "REJECTED", error_code: "UNTRUSTED_MEETING_WEBHOOK_URL" };

  const sourceEventId = "outboundos:" + input.meeting_id + ":MEETING_BOOKED_REPORTED";
  const eventId = "OUTBOUNDOS:" + sourceEventId;
  const envelope = {
    schema: "noetfield.meeting-event.ingest",
    schema_version: "1.0.0",
    event: "meeting.event",
    event_id: eventId,
    deal_id: input.crm_deal_id,
    kind: "MEETING_BOOKED_REPORTED",
    note: "Purpose-defined meeting entry recorded by the authenticated OutboundOS workspace.",
    evidence_url: input.evidence_url ?? "",
    meeting_event: {
      schema: "noetfield.meeting-event.v1",
      meeting_reference: "outboundos:" + input.meeting_id,
      lifecycle_state: "MEETING_BOOKED_REPORTED",
      source_system: "OUTBOUNDOS",
      source_event_id: sourceEventId,
      source_status: "OPERATOR_REPORTED",
      direction: "INTERNAL",
      occurred_at: input.occurred_at,
      scheduled_for: input.scheduled_for,
      purpose: input.purpose.trim(),
      expected_outcome: input.expected_outcome.trim(),
    },
    meeting_outcome: null,
  };

  const body = JSON.stringify(envelope);
  const timestamp = String(Math.floor((config.now?.() ?? Date.now()) / 1000));
  try {
    const key = await crypto.subtle.importKey(
      "raw", new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
    );
    const signature = hex(new Uint8Array(await crypto.subtle.sign(
      "HMAC", key, new TextEncoder().encode(timestamp + "." + body),
    )));
    const send = config.fetchImpl ?? fetch;
    const response = await send(endpoint, {
      method: "POST",
      redirect: "manual",
      headers: {
        "content-type": "application/json",
        "x-noetfield-event": "meeting.event",
        "x-noetfield-version": "1.0.0",
        "x-noetfield-timestamp": timestamp,
        "x-noetfield-signature": "sha256=" + signature,
        "x-noetfield-event-id": eventId,
        "idempotency-key": eventId,
      },
      body,
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      const retryable = response.status >= 500 || response.status === 429;
      return {
        status: retryable ? "RETRY_REQUIRED" : "REJECTED",
        http_status: response.status,
        error_code: "MEETING_CRM_INGRESS_REJECTED",
      };
    }
    const receipt = await response.json() as Record<string, unknown>;
    if (receipt.accepted !== true || receipt.event_id !== eventId ||
        receipt.deal_id !== input.crm_deal_id || typeof receipt.activity_id !== "string") {
      return { status: "RETRY_REQUIRED", http_status: response.status, error_code: "INVALID_CRM_INGRESS_RECEIPT" };
    }
    return {
      status: "SYNCED",
      activity_id: receipt.activity_id,
      idempotent_replay: receipt.idempotent_replay === true,
      http_status: response.status,
    };
  } catch {
    return { status: "RETRY_REQUIRED", error_code: "MEETING_CRM_INGRESS_UNAVAILABLE" };
  }
}
