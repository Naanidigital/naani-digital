// ==============================================================================
// Edge Function: dispatch-campaign-worker (Staging / Gate C & Gate E)
// Target Project: lpbdwmpglwdedqdiovqu (Production CRM Execution + pg_cron Scheduler)
//
// Features:
//   - Authenticated Campaign Preparation & Execution ('prepare_and_start_campaign')
//   - Server-side validation of Meta-approved templates, language, variables,
//     E.164 phone numbers, consent, suppressions, and duplicate deduplication
//   - Campaign Lifecycle Controls: pause_campaign, resume_campaign, cancel_campaign
//   - Atomic batch claiming (FOR UPDATE SKIP LOCKED), human inbox priority guard,
//     cross-campaign pacing, and Meta Cloud API v21.0 full component builder
//   - Ambiguous network outcome quarantine (sending_unknown, never auto-retried)
//   - Automated scheduler_tick invoked by pg_cron + pg_net (UTC)
//   - Hard safety lock: NEVER sends live Meta messages in staging or when
//     ALLOW_LIVE_WHATSAPP_DISPATCH !== "true"
// ==============================================================================

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.48.0";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const WHATSAPP_ACCESS_TOKEN = Deno.env.get("WHATSAPP_ACCESS_TOKEN") || "";
const WHATSAPP_PHONE_NUMBER_ID = Deno.env.get("WHATSAPP_PHONE_NUMBER_ID") || "";
const ALLOW_LIVE_WHATSAPP_DISPATCH = Deno.env.get("ALLOW_LIVE_WHATSAPP_DISPATCH") === "true";
const CAMPAIGN_SCHEDULER_SECRET = Deno.env.get("CAMPAIGN_SCHEDULER_SECRET") || "";

const PUBLIC_WEBSITE_REF = "hadxpgwzmvxqslcyykyw";
const ALLOWED_PROJECT_REFS = ["lpbdwmpglwdedqdiovqu"];

function validateProjectEnvironment(url: string): {
  valid: boolean;
  projectRef: string;
  isProduction: boolean;
  error?: string;
} {
  if (!url) {
    return { valid: false, projectRef: "missing", isProduction: false, error: "SUPABASE_URL is not configured" };
  }
  if (url.includes(PUBLIC_WEBSITE_REF)) {
    return {
      valid: false,
      projectRef: PUBLIC_WEBSITE_REF,
      isProduction: false,
      error: "CRITICAL: Campaign worker refused execution on public website database.",
    };
  }
  const matched = ALLOWED_PROJECT_REFS.find((ref) => url.includes(ref));
  if (!matched) {
    return {
      valid: false,
      projectRef: "unknown",
      isProduction: false,
      error: "Environment mismatch: unrecognized Supabase project ref.",
    };
  }
  return {
    valid: true,
    projectRef: matched,
    isProduction: matched === "lpbdwmpglwdedqdiovqu",
  };
}

const envCheck = validateProjectEnvironment(SUPABASE_URL);
const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-scheduler-secret",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });
}

function timingSafeEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function normalizePhoneDigits(rawPhone: string): string | null {
  const digits = String(rawPhone || "").replace(/\D/g, "");
  if (!digits) return null;
  if (/^[6-9]\d{9}$/.test(digits)) {
    return `91${digits}`;
  }
  if (/^[1-9]\d{9,14}$/.test(digits)) {
    return digits;
  }
  return null;
}

function extractRequiredPlaceholders(components: any[]): {
  headerPlaceholders: string[];
  bodyPlaceholders: string[];
  headerFormat: string;
  hasDynamicUrlButton: boolean;
} {
  const headerPlaceholders: string[] = [];
  const bodyPlaceholders: string[] = [];
  let headerFormat = "NONE";
  let hasDynamicUrlButton = false;

  const extractOrdered = (text: string): string[] => {
    const matches = String(text || "").match(/\{\{\d+\}\}/g) || [];
    const unique = Array.from(new Set(matches));
    return unique.sort((a, b) => Number(a.replace(/\D/g, "")) - Number(b.replace(/\D/g, "")));
  };

  for (const comp of Array.isArray(components) ? components : []) {
    const type = String(comp?.type || "").toUpperCase();
    if (type === "HEADER") {
      headerFormat = String(comp?.format || (comp?.text ? "TEXT" : "NONE")).toUpperCase();
      if (headerFormat === "TEXT" && comp?.text) {
        headerPlaceholders.push(...extractOrdered(comp.text));
      }
    } else if (type === "BODY" && comp?.text) {
      bodyPlaceholders.push(...extractOrdered(comp.text));
    } else if (type === "BUTTONS" && Array.isArray(comp?.buttons)) {
      for (const btn of comp.buttons) {
        if (String(btn?.type || "").toUpperCase() === "URL" && String(btn?.url || "").includes("{{1}}")) {
          hasDynamicUrlButton = true;
        }
      }
    }
  }

  return { headerPlaceholders, bodyPlaceholders, headerFormat, hasDynamicUrlButton };
}

function buildMetaTemplateComponents(
  templateComponents: any[],
  recipientVars: Record<string, string>,
  headerMediaUrl?: string | null,
  customerName?: string | null
): any[] {
  const { headerPlaceholders, bodyPlaceholders, headerFormat, hasDynamicUrlButton } =
    extractRequiredPlaceholders(templateComponents);
  const result: any[] = [];

  if (headerFormat === "IMAGE" && headerMediaUrl) {
    result.push({
      type: "header",
      parameters: [{ type: "image", image: { link: headerMediaUrl } }],
    });
  } else if (headerFormat === "VIDEO" && headerMediaUrl) {
    result.push({
      type: "header",
      parameters: [{ type: "video", video: { link: headerMediaUrl } }],
    });
  } else if (headerFormat === "DOCUMENT" && headerMediaUrl) {
    result.push({
      type: "header",
      parameters: [{ type: "document", document: { link: headerMediaUrl } }],
    });
  } else if (headerFormat === "TEXT" && headerPlaceholders.length > 0) {
    result.push({
      type: "header",
      parameters: headerPlaceholders.map((ph) => ({
        type: "text",
        text: String(recipientVars[ph] || recipientVars[`header:${ph}`] || customerName || "Update"),
      })),
    });
  }

  if (bodyPlaceholders.length > 0) {
    result.push({
      type: "body",
      parameters: bodyPlaceholders.map((ph) => ({
        type: "text",
        text: String(recipientVars[ph] ?? customerName ?? ""),
      })),
    });
  }

  if (hasDynamicUrlButton) {
    const suffix = recipientVars["button:{{1}}"] || recipientVars["{{1}}"] || "";
    if (suffix) {
      result.push({
        type: "button",
        sub_type: "url",
        index: "0",
        parameters: [{ type: "text", text: String(suffix) }],
      });
    }
  }

  return result;
}

interface BatchExecutionOptions {
  dryRun: boolean;
  liveDispatchConfirmed: boolean;
  workerId: string;
  batchSize?: number;
  leaseSeconds?: number;
  maxBatches?: number;
}

async function executeCampaignDispatchBatches(
  campaignId: string,
  options: BatchExecutionOptions
): Promise<{
  ok: boolean;
  httpStatus?: number;
  error?: string;
  safetyLocked?: boolean;
  mode: "live_dispatch" | "mock_dry_run";
  claimedCount: number;
  dispatchedCount: number;
  deferredCount: number;
  suppressedCount: number;
  failedCount: number;
  remainingQueued: number;
  campaignStatus: string;
  results: Array<{
    recipientId: string;
    phone: string;
    status: string;
    metaMessageId?: string;
    cooldownRemaining?: number;
    reason?: string;
  }>;
}> {
  const isLiveDispatch = !options.dryRun;

  // Hard Live Dispatch Safeguards
  if (isLiveDispatch) {
    if (!envCheck.isProduction) {
      return {
        ok: false,
        httpStatus: 403,
        safetyLocked: true,
        error: "Live Meta dispatch is strictly forbidden in non-production environments.",
        mode: "mock_dry_run",
        claimedCount: 0,
        dispatchedCount: 0,
        deferredCount: 0,
        suppressedCount: 0,
        failedCount: 0,
        remainingQueued: 0,
        campaignStatus: "blocked",
        results: [],
      };
    }
    if (!ALLOW_LIVE_WHATSAPP_DISPATCH) {
      return {
        ok: false,
        httpStatus: 403,
        safetyLocked: true,
        error: "Live dispatch rejected: Server-side ALLOW_LIVE_WHATSAPP_DISPATCH is not enabled.",
        mode: "mock_dry_run",
        claimedCount: 0,
        dispatchedCount: 0,
        deferredCount: 0,
        suppressedCount: 0,
        failedCount: 0,
        remainingQueued: 0,
        campaignStatus: "blocked",
        results: [],
      };
    }
    if (!options.liveDispatchConfirmed) {
      return {
        ok: false,
        httpStatus: 400,
        safetyLocked: true,
        error: "Live dispatch rejected: explicit liveDispatchConfirmed: true is required.",
        mode: "mock_dry_run",
        claimedCount: 0,
        dispatchedCount: 0,
        deferredCount: 0,
        suppressedCount: 0,
        failedCount: 0,
        remainingQueued: 0,
        campaignStatus: "blocked",
        results: [],
      };
    }
    if (!WHATSAPP_ACCESS_TOKEN || !WHATSAPP_PHONE_NUMBER_ID) {
      return {
        ok: false,
        httpStatus: 500,
        error: "Server configuration error: WhatsApp Cloud API credentials are missing.",
        mode: "live_dispatch",
        claimedCount: 0,
        dispatchedCount: 0,
        deferredCount: 0,
        suppressedCount: 0,
        failedCount: 0,
        remainingQueued: 0,
        campaignStatus: "failed",
        results: [],
      };
    }
  }

  // Proactively recover stale leases to sending_unknown before claiming
  await supabaseAdmin.rpc("recover_stale_campaign_leases", { p_campaign_id: campaignId });

  const { data: campaign, error: campErr } = await supabaseAdmin
    .from("crm_campaigns")
    .select("id, status, template_name, template_language, template_snapshot, header_media_url")
    .eq("id", campaignId)
    .single();

  if (campErr || !campaign) {
    return {
      ok: false,
      httpStatus: 404,
      error: `Campaign not found: ${campaignId}`,
      mode: isLiveDispatch ? "live_dispatch" : "mock_dry_run",
      claimedCount: 0,
      dispatchedCount: 0,
      deferredCount: 0,
      suppressedCount: 0,
      failedCount: 0,
      remainingQueued: 0,
      campaignStatus: "unknown",
      results: [],
    };
  }

  if (campaign.status !== "running") {
    return {
      ok: false,
      httpStatus: 400,
      error: `Campaign is not in running status (current status: ${campaign.status})`,
      mode: isLiveDispatch ? "live_dispatch" : "mock_dry_run",
      claimedCount: 0,
      dispatchedCount: 0,
      deferredCount: 0,
      suppressedCount: 0,
      failedCount: 0,
      remainingQueued: 0,
      campaignStatus: campaign.status,
      results: [],
    };
  }

  // Verify Meta template is still APPROVED in crm_whatsapp_templates
  const { data: templateRow } = await supabaseAdmin
    .from("crm_whatsapp_templates")
    .select("id, status, components, header_type")
    .eq("template_name", campaign.template_name)
    .eq("language", campaign.template_language)
    .maybeSingle();

  if (!templateRow || templateRow.status !== "APPROVED") {
    const errMsg = `Template '${campaign.template_name}' (${campaign.template_language}) is not APPROVED (status: ${templateRow?.status || "missing"}).`;
    await supabaseAdmin
      .from("crm_campaigns")
      .update({ status: "paused", last_error: errMsg, updated_at: new Date().toISOString() })
      .eq("id", campaignId);
    await supabaseAdmin.from("crm_campaign_events").insert({
      campaign_id: campaignId,
      event_type: "paused",
      event_data: { reason: "template_not_approved", details: errMsg },
    });
    return {
      ok: false,
      httpStatus: 400,
      error: errMsg,
      mode: isLiveDispatch ? "live_dispatch" : "mock_dry_run",
      claimedCount: 0,
      dispatchedCount: 0,
      deferredCount: 0,
      suppressedCount: 0,
      failedCount: 0,
      remainingQueued: 0,
      campaignStatus: "paused",
      results: [],
    };
  }

  const templateComponents = Array.isArray(templateRow.components)
    ? templateRow.components
    : campaign.template_snapshot?.components || [];

  const dispatchResults: Array<{
    recipientId: string;
    phone: string;
    status: string;
    metaMessageId?: string;
    cooldownRemaining?: number;
    reason?: string;
  }> = [];

  const batchLimit = Math.min(100, Math.max(1, options.batchSize || 50));
  const maxBatches = Math.min(20, Math.max(1, options.maxBatches || 1));
  const leaseSeconds = Math.max(30, options.leaseSeconds || 90);
  let totalClaimed = 0;

  for (let batchIdx = 0; batchIdx < maxBatches; batchIdx++) {
    // Re-check campaign status on multi-batch loop in case paused/cancelled concurrently
    if (batchIdx > 0) {
      const { data: latestCamp } = await supabaseAdmin
        .from("crm_campaigns")
        .select("status")
        .eq("id", campaignId)
        .single();
      if (!latestCamp || latestCamp.status !== "running") {
        break;
      }
    }

    const { data: claimedBatch, error: claimErr } = await supabaseAdmin.rpc(
      "claim_campaign_recipient_batch",
      {
        p_campaign_id: campaignId,
        p_worker_id: options.workerId,
        p_batch_size: batchLimit,
        p_lease_seconds: leaseSeconds,
      }
    );

    if (claimErr) {
      return {
        ok: false,
        httpStatus: 500,
        error: `Batch claim RPC failed: ${claimErr.message}`,
        mode: isLiveDispatch ? "live_dispatch" : "mock_dry_run",
        claimedCount: totalClaimed,
        dispatchedCount: dispatchResults.filter((r) => r.status === "sent").length,
        deferredCount: dispatchResults.filter((r) => r.status.startsWith("deferred")).length,
        suppressedCount: dispatchResults.filter((r) => r.status === "suppressed" || r.status === "skipped").length,
        failedCount: dispatchResults.filter((r) => r.status === "failed" || r.status === "sending_unknown").length,
        remainingQueued: 0,
        campaignStatus: "running",
        results: dispatchResults,
      };
    }

    const items = (claimedBatch as any[]) || [];
    if (items.length === 0) break;
    totalClaimed += items.length;

    let deferredInThisBatch = 0;

    for (const recipient of items) {
      const phone = recipient.normalized_phone;

      // Compliance Guard 1: Verify Consent Status
      if (recipient.consent_status !== "opted_in") {
        await supabaseAdmin
          .from("crm_campaign_recipients")
          .update({
            status: "skipped",
            last_error_code: "CONSENT_NOT_OPTED_IN",
            last_error_message: `Recipient consent is '${recipient.consent_status}'; must be opted_in.`,
            locked_by: null,
            locked_until: null,
            updated_at: new Date().toISOString(),
          })
          .eq("id", recipient.id);

        dispatchResults.push({
          recipientId: recipient.id,
          phone,
          status: "skipped",
          reason: "Consent not opted_in",
        });
        continue;
      }

      // Compliance Guard 2: Verify Global Suppression Register
      const { data: suppressionRow } = await supabaseAdmin
        .from("crm_whatsapp_suppressions")
        .select("id, reason")
        .eq("normalized_phone", phone)
        .maybeSingle();

      if (suppressionRow) {
        await supabaseAdmin
          .from("crm_campaign_recipients")
          .update({
            status: "suppressed",
            last_error_code: "RECIPIENT_SUPPRESSED",
            last_error_message: `Recipient is on global suppression list (${suppressionRow.reason || "opt-out"}).`,
            locked_by: null,
            locked_until: null,
            updated_at: new Date().toISOString(),
          })
          .eq("id", recipient.id);

        dispatchResults.push({
          recipientId: recipient.id,
          phone,
          status: "suppressed",
          reason: "Global suppression list",
        });
        continue;
      }

      // Compliance Guard 3: Pacing Cooldown Reservation
      const { data: pacingRows, error: pacingErr } = await supabaseAdmin.rpc(
        "check_and_update_recipient_pacing",
        {
          p_phone: phone,
          p_source_type: "campaign",
          p_source_campaign_id: campaignId,
          p_source_worker_id: options.workerId,
          p_cooldown_seconds: 60,
        }
      );

      const pacingResult = Array.isArray(pacingRows) ? pacingRows[0] : pacingRows;
      if (pacingErr || !pacingResult || pacingResult.can_dispatch === false) {
        const waitSec = pacingResult?.seconds_remaining ?? 60;
        const retryTime = new Date(Date.now() + waitSec * 1000).toISOString();

        await supabaseAdmin
          .from("crm_campaign_recipients")
          .update({
            status: "queued",
            deferral_retry_until: retryTime,
            locked_by: null,
            locked_until: null,
            updated_at: new Date().toISOString(),
          })
          .eq("id", recipient.id);

        await supabaseAdmin.from("crm_campaign_events").insert({
          campaign_id: campaignId,
          recipient_id: recipient.id,
          event_type: "pacing_deferred",
          event_data: {
            seconds_remaining: waitSec,
            previous_source: pacingResult?.previous_source || "unknown",
            retry_after: retryTime,
          },
        });

        deferredInThisBatch++;
        dispatchResults.push({
          recipientId: recipient.id,
          phone,
          status: "deferred_pacing",
          cooldownRemaining: waitSec,
          reason: `Cooldown active (${waitSec}s remaining)`,
        });
        continue;
      }

      // Compliance Guard 4: Human CRM Agent Inbox Priority Check
      const { data: prioCheck } = await supabaseAdmin.rpc(
        "check_campaign_dispatch_priority",
        {
          p_phone: phone,
          p_max_age_seconds: 60,
        }
      );
      const prioResult = Array.isArray(prioCheck) ? prioCheck[0] : prioCheck;
      if (prioResult && prioResult.can_proceed === false) {
        const waitSec = prioResult.seconds_remaining ?? 60;
        const retryTime = new Date(Date.now() + waitSec * 1000).toISOString();

        await supabaseAdmin
          .from("crm_campaign_recipients")
          .update({
            status: "queued",
            deferral_retry_until: retryTime,
            locked_by: null,
            locked_until: null,
            updated_at: new Date().toISOString(),
          })
          .eq("id", recipient.id);

        await supabaseAdmin.from("crm_campaign_events").insert({
          campaign_id: campaignId,
          recipient_id: recipient.id,
          event_type: "human_priority_deferred",
          event_data: {
            reason: "human_message_superseded_campaign",
            seconds_remaining: waitSec,
            retry_after: retryTime,
          },
        });

        deferredInThisBatch++;
        dispatchResults.push({
          recipientId: recipient.id,
          phone,
          status: "deferred_human_priority",
          cooldownRemaining: waitSec,
          reason: "Superseded by human CRM agent message",
        });
        continue;
      }

      if (!isLiveDispatch) {
        // DRY-RUN / MOCK MODE
        const fakeMetaId = `wamid.HBgM${Date.now()}${crypto.randomUUID().substring(0, 8).toUpperCase()}A`;
        const nowIso = new Date().toISOString();

        await supabaseAdmin
          .from("crm_campaign_recipients")
          .update({
            status: "sent",
            meta_message_id: fakeMetaId,
            sent_at: nowIso,
            locked_by: null,
            locked_until: null,
            updated_at: nowIso,
          })
          .eq("id", recipient.id);

        await supabaseAdmin.from("crm_campaign_events").insert({
          campaign_id: campaignId,
          recipient_id: recipient.id,
          event_type: "dispatched_mock",
          event_data: {
            meta_message_id: fakeMetaId,
            worker_id: options.workerId,
            mode: "mock_dry_run",
          },
        });

        dispatchResults.push({
          recipientId: recipient.id,
          phone,
          status: "sent",
          metaMessageId: fakeMetaId,
        });
      } else {
        // LIVE DISPATCH MODE: Meta Cloud API v21.0
        const metaEndpoint = `https://graph.facebook.com/v21.0/${WHATSAPP_PHONE_NUMBER_ID}/messages`;
        const components = buildMetaTemplateComponents(
          templateComponents,
          (recipient.template_variables as Record<string, string>) || {},
          campaign.header_media_url,
          recipient.customer_name
        );

        const metaPayload = {
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: phone,
          type: "template",
          template: {
            name: campaign.template_name,
            language: { code: campaign.template_language || "en_US" },
            ...(components.length > 0 ? { components } : {}),
          },
        };

        try {
          const metaResponse = await fetch(metaEndpoint, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${WHATSAPP_ACCESS_TOKEN}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(metaPayload),
          });

          const metaData = await metaResponse.json().catch(() => ({}));

          if (metaResponse.ok && metaData.messages?.[0]?.id) {
            const realWamid = metaData.messages[0].id;
            const nowIso = new Date().toISOString();

            await supabaseAdmin
              .from("crm_campaign_recipients")
              .update({
                status: "sent",
                meta_message_id: realWamid,
                sent_at: nowIso,
                locked_by: null,
                locked_until: null,
                updated_at: nowIso,
              })
              .eq("id", recipient.id);

            await supabaseAdmin.from("crm_campaign_events").insert({
              campaign_id: campaignId,
              recipient_id: recipient.id,
              event_type: "dispatched_live",
              event_data: {
                meta_message_id: realWamid,
                worker_id: options.workerId,
              },
            });

            dispatchResults.push({
              recipientId: recipient.id,
              phone,
              status: "sent",
              metaMessageId: realWamid,
            });
          } else {
            const errorCode = metaData.error?.code ?? metaResponse.status;
            const errorMsg = metaData.error?.message ?? "Meta API rejected message";

            if (errorCode === 130429 || errorCode === 131056) {
              const waitSec = 120;
              const retryTime = new Date(Date.now() + waitSec * 1000).toISOString();
              await supabaseAdmin
                .from("crm_campaign_recipients")
                .update({
                  status: "queued",
                  deferral_retry_until: retryTime,
                  last_error_code: String(errorCode),
                  last_error_message: errorMsg,
                  locked_by: null,
                  locked_until: null,
                  updated_at: new Date().toISOString(),
                })
                .eq("id", recipient.id);

              deferredInThisBatch++;
              dispatchResults.push({
                recipientId: recipient.id,
                phone,
                status: "deferred_rate_limit",
                reason: `Meta error ${errorCode}: ${errorMsg}`,
              });
            } else {
              await supabaseAdmin
                .from("crm_campaign_recipients")
                .update({
                  status: "failed",
                  failed_at: new Date().toISOString(),
                  last_error_code: String(errorCode),
                  last_error_message: errorMsg,
                  locked_by: null,
                  locked_until: null,
                  updated_at: new Date().toISOString(),
                })
                .eq("id", recipient.id);

              await supabaseAdmin.from("crm_campaign_events").insert({
                campaign_id: campaignId,
                recipient_id: recipient.id,
                event_type: "message_failed",
                event_data: { error_code: errorCode, error_message: errorMsg },
              });

              dispatchResults.push({
                recipientId: recipient.id,
                phone,
                status: "failed",
                reason: `Meta error ${errorCode}: ${errorMsg}`,
              });
            }
          }
        } catch (netErr: any) {
          await supabaseAdmin
            .from("crm_campaign_recipients")
            .update({
              status: "sending_unknown",
              last_error_code: "NETWORK_TIMEOUT_AMBIGUOUS",
              last_error_message: netErr.message || "Network exception during Meta API dispatch",
              locked_by: null,
              locked_until: null,
              updated_at: new Date().toISOString(),
            })
            .eq("id", recipient.id);

          await supabaseAdmin.from("crm_campaign_events").insert({
            campaign_id: campaignId,
            recipient_id: recipient.id,
            event_type: "dispatch_timeout_ambiguous",
            event_data: { error: netErr.message },
          });

          dispatchResults.push({
            recipientId: recipient.id,
            phone,
            status: "sending_unknown",
            reason: "Network timeout; quarantined to prevent double sending",
          });
        }
      }
    }

    // Stop looping in this request if all items were deferred (cooldown) or batch smaller than limit
    if (deferredInThisBatch === items.length || items.length < batchLimit) {
      break;
    }
  }

  // Reconcile campaign counters & check completion
  await supabaseAdmin.rpc("sync_campaign_counters", { p_campaign_id: campaignId });

  const { count: remainingQueued } = await supabaseAdmin
    .from("crm_campaign_recipients")
    .select("id", { count: "exact", head: true })
    .eq("campaign_id", campaignId)
    .in("status", ["queued", "sending"]);

  const { data: postCamp } = await supabaseAdmin
    .from("crm_campaigns")
    .select("status, failed_count, unknown_count")
    .eq("id", campaignId)
    .single();

  let finalCampaignStatus = postCamp?.status || "running";
  const nowIso = new Date().toISOString();

  await supabaseAdmin
    .from("crm_campaigns")
    .update({ last_dispatched_at: nowIso, updated_at: nowIso })
    .eq("id", campaignId);

  if (finalCampaignStatus === "running" && (remainingQueued ?? 0) === 0) {
    finalCampaignStatus =
      (postCamp?.failed_count || 0) > 0 || (postCamp?.unknown_count || 0) > 0
        ? "partially_completed"
        : "completed";

    await supabaseAdmin
      .from("crm_campaigns")
      .update({
        status: finalCampaignStatus,
        completed_at: nowIso,
        updated_at: nowIso,
      })
      .eq("id", campaignId);

    await supabaseAdmin.from("crm_campaign_events").insert({
      campaign_id: campaignId,
      event_type: "completed",
      event_data: {
        final_status: finalCampaignStatus,
        worker_id: options.workerId,
        mode: isLiveDispatch ? "live_dispatch" : "mock_dry_run",
      },
    });
  }

  return {
    ok: true,
    mode: isLiveDispatch ? "live_dispatch" : "mock_dry_run",
    claimedCount: totalClaimed,
    dispatchedCount: dispatchResults.filter((r) => r.status === "sent").length,
    deferredCount: dispatchResults.filter((r) => r.status.startsWith("deferred")).length,
    suppressedCount: dispatchResults.filter((r) => r.status === "suppressed" || r.status === "skipped").length,
    failedCount: dispatchResults.filter((r) => r.status === "failed" || r.status === "sending_unknown").length,
    remainingQueued: remainingQueued ?? 0,
    campaignStatus: finalCampaignStatus,
    results: dispatchResults,
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (!envCheck.valid) {
    return jsonResponse({ error: envCheck.error, projectRef: envCheck.projectRef }, 403);
  }

  if (req.method === "GET") {
    return jsonResponse({
      status: "ok",
      function: "dispatch-campaign-worker",
      environment: envCheck.isProduction ? "production" : "staging",
      projectRef: envCheck.projectRef,
      liveDispatchAuthorized: ALLOW_LIVE_WHATSAPP_DISPATCH,
      metaCredentialsConfigured: !!(WHATSAPP_ACCESS_TOKEN && WHATSAPP_PHONE_NUMBER_ID),
      schedulerConfigured: !!CAMPAIGN_SCHEDULER_SECRET,
      timestamp: new Date().toISOString(),
    });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method Not Allowed" }, 405);
  }

  try {
    const payload = await req.json().catch(() => ({}));
    const action = payload.action || "health_check";

    // Authenticate Caller
    const schedulerHeader = req.headers.get("x-scheduler-secret") || "";
    const authHeader = req.headers.get("Authorization") || "";
    const bearerToken = authHeader.startsWith("Bearer ") ? authHeader.replace("Bearer ", "").trim() : "";

    let isAuthorized = false;
    let isServiceOrScheduler = false;
    let staffRole: string | null = null;
    let staffUserId: string | null = null;
    let callerId = "unknown";

    if (CAMPAIGN_SCHEDULER_SECRET && timingSafeEqual(schedulerHeader, CAMPAIGN_SCHEDULER_SECRET)) {
      isAuthorized = true;
      isServiceOrScheduler = true;
      callerId = "pg_cron_scheduler";
    } else if (SUPABASE_SERVICE_ROLE_KEY && timingSafeEqual(bearerToken, SUPABASE_SERVICE_ROLE_KEY)) {
      isAuthorized = true;
      isServiceOrScheduler = true;
      callerId = "service_role";
    } else if (bearerToken) {
      const { data: { user }, error: authErr } = await supabaseAdmin.auth.getUser(bearerToken);
      if (authErr || !user) {
        return jsonResponse({ error: "Unauthorized: Invalid authentication token" }, 401);
      }
      staffUserId = user.id;
      callerId = `user_${user.id.substring(0, 8)}`;

      const { data: roleRecord } = await supabaseAdmin
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .maybeSingle();

      staffRole = roleRecord?.role || null;
      isAuthorized = staffRole === "admin" || staffRole === "moderator";
    } else {
      return jsonResponse({ error: "Unauthorized: Missing Bearer token or scheduler credential" }, 401);
    }

    if (!isAuthorized) {
      return jsonResponse({ error: "Forbidden: Caller lacks campaign manager staff privileges" }, 403);
    }

    // --------------------------------------------------------------------------
    // ACTION: health_check
    // --------------------------------------------------------------------------
    if (action === "health_check") {
      const { error: dbErr } = await supabaseAdmin
        .from("crm_campaigns")
        .select("count", { count: "exact", head: true });

      return jsonResponse({
        status: "ok",
        function: "dispatch-campaign-worker",
        environment: envCheck.isProduction ? "production" : "staging",
        projectRef: envCheck.projectRef,
        databaseConnected: !dbErr,
        caller: callerId,
        liveDispatchAuthorized: ALLOW_LIVE_WHATSAPP_DISPATCH,
        metaCredentialsConfigured: !!(WHATSAPP_ACCESS_TOKEN && WHATSAPP_PHONE_NUMBER_ID),
        timestamp: new Date().toISOString(),
      });
    }

    // --------------------------------------------------------------------------
    // ACTION: scheduler_tick (Invoked by pg_cron + pg_net or Admin manual test)
    // --------------------------------------------------------------------------
    if (action === "scheduler_tick") {
      if (!isServiceOrScheduler && staffRole !== "admin") {
        return jsonResponse({ error: "Forbidden: scheduler_tick requires service_role, scheduler secret, or admin" }, 403);
      }

      const runSource = String(payload.runSource || (isServiceOrScheduler ? "pg_cron" : "manual_admin"));
      const { data: runRow } = await supabaseAdmin
        .from("crm_campaign_scheduler_runs")
        .insert({ run_source: runSource })
        .select("id")
        .single();

      // 1. Atomically claim due scheduled campaigns (FOR UPDATE SKIP LOCKED prevents duplicate triggers)
      const { data: dueCampaigns, error: dueErr } = await supabaseAdmin.rpc(
        "claim_due_scheduled_campaigns",
        { p_limit: 5 }
      );

      if (dueErr) {
        if (runRow?.id) {
          await supabaseAdmin
            .from("crm_campaign_scheduler_runs")
            .update({ errors: [{ message: dueErr.message }], completed_at: new Date().toISOString() })
            .eq("id", runRow.id);
        }
        return jsonResponse({ error: `Scheduler claim error: ${dueErr.message}` }, 500);
      }

      const claimedIds = new Set<string>((dueCampaigns || []).map((c: any) => c.id));

      // 2. Also inspect running campaigns that still have ready queued recipients
      const { data: runningWithQueue } = await supabaseAdmin
        .from("crm_campaigns")
        .select("*")
        .eq("status", "running")
        .gt("queued_count", 0)
        .limit(5);

      const candidates: any[] = [...(dueCampaigns || [])];
      for (const rCamp of runningWithQueue || []) {
        if (!claimedIds.has(rCamp.id)) {
          candidates.push(rCamp);
        }
      }

      const runErrors: any[] = [];
      const dispatchedDetails: any[] = [];
      let dispatchedCampaignCount = 0;

      for (const camp of candidates) {
        const wantsLive = Boolean(camp.live_confirmed_at && camp.live_confirmed_by);
        if (wantsLive && (!envCheck.isProduction || !ALLOW_LIVE_WHATSAPP_DISPATCH)) {
          const msg = "Scheduled campaign requested live dispatch, but live dispatch safeguard is disabled.";
          await supabaseAdmin
            .from("crm_campaigns")
            .update({ status: "failed", last_error: msg, updated_at: new Date().toISOString() })
            .eq("id", camp.id);
          await supabaseAdmin.from("crm_campaign_events").insert({
            campaign_id: camp.id,
            event_type: "execution_failed",
            event_data: { reason: "live_safeguard_blocked", message: msg },
          });
          runErrors.push({ campaignId: camp.id, error: msg });
          continue;
        }

        const execRes = await executeCampaignDispatchBatches(camp.id, {
          dryRun: !wantsLive,
          liveDispatchConfirmed: wantsLive,
          workerId: `sched_${crypto.randomUUID().substring(0, 8)}`,
          batchSize: 50,
          leaseSeconds: 90,
          maxBatches: 5,
        });

        if (execRes.ok) {
          dispatchedCampaignCount++;
          dispatchedDetails.push({
            campaignId: camp.id,
            status: execRes.campaignStatus,
            dispatched: execRes.dispatchedCount,
            deferred: execRes.deferredCount,
            remainingQueued: execRes.remainingQueued,
          });
        } else {
          runErrors.push({ campaignId: camp.id, error: execRes.error });
        }
      }

      if (runRow?.id) {
        await supabaseAdmin
          .from("crm_campaign_scheduler_runs")
          .update({
            campaigns_claimed: (dueCampaigns || []).length,
            campaigns_dispatched: dispatchedCampaignCount,
            errors: runErrors,
            details: { campaigns: dispatchedDetails },
            completed_at: new Date().toISOString(),
          })
          .eq("id", runRow.id);
      }

      return jsonResponse({
        success: true,
        action: "scheduler_tick",
        claimedDueCount: (dueCampaigns || []).length,
        processedCount: candidates.length,
        dispatchedCampaignCount,
        details: dispatchedDetails,
        errors: runErrors,
        timestamp: new Date().toISOString(),
      });
    }

    // --------------------------------------------------------------------------
    // ACTION: prepare_and_start_campaign (Gate C — Send Now or Schedule)
    // --------------------------------------------------------------------------
    if (action === "prepare_and_start_campaign") {
      if (!payload.userConfirmedExecution) {
        return jsonResponse({ error: "Explicit execution confirmation (userConfirmedExecution: true) is required." }, 400);
      }

      const executionMode = payload.executionMode === "scheduled" ? "scheduled" : "send_now";
      const dryRun = payload.dryRun !== false;
      const liveDispatchConfirmed = Boolean(payload.liveDispatchConfirmed);

      if (!dryRun) {
        if (staffRole && staffRole !== "admin") {
          return jsonResponse({ error: "Forbidden: Live dispatch requires CRM administrator role.", safety_lock: true }, 403);
        }
        if (!envCheck.isProduction) {
          return jsonResponse({ error: "Live Meta dispatch is strictly forbidden in non-production environments.", safety_lock: true }, 403);
        }
        if (!ALLOW_LIVE_WHATSAPP_DISPATCH) {
          return jsonResponse({ error: "Live dispatch rejected: Server-side ALLOW_LIVE_WHATSAPP_DISPATCH is not enabled.", safety_lock: true }, 403);
        }
        if (!liveDispatchConfirmed) {
          return jsonResponse({ error: "Live dispatch rejected: liveDispatchConfirmed: true is required.", safety_lock: true }, 400);
        }
      }

      const name = String(payload.name || "").trim();
      const templateName = String(payload.templateName || "").trim();
      const templateLanguage = String(payload.templateLanguage || "en_US").trim();
      const campaignType = String(payload.campaignType || "project_launch").trim();
      const timezone = String(payload.timezone || "Asia/Kolkata").trim();

      if (!name || !templateName || !templateLanguage) {
        return jsonResponse({ error: "Campaign name, templateName, and templateLanguage are required." }, 400);
      }

      // 1. Validate scheduled timestamp when executionMode === 'scheduled'
      let scheduledAtIso: string | null = null;
      if (executionMode === "scheduled") {
        if (!payload.scheduledAtUtc) {
          return jsonResponse({ error: "scheduledAtUtc is required when scheduling a campaign." }, 400);
        }
        const parsed = new Date(String(payload.scheduledAtUtc));
        if (Number.isNaN(parsed.getTime())) {
          return jsonResponse({ error: "Invalid scheduledAtUtc timestamp." }, 400);
        }
        if (parsed.getTime() < Date.now() + 30_000) {
          return jsonResponse({ error: "Scheduled execution time must be at least 30 seconds in the future (UTC)." }, 400);
        }
        scheduledAtIso = parsed.toISOString();
      }

      // 2. Verify Meta-approved template & language in crm_whatsapp_templates
      const { data: templateRow, error: tmplErr } = await supabaseAdmin
        .from("crm_whatsapp_templates")
        .select("*")
        .eq("template_name", templateName)
        .eq("language", templateLanguage)
        .maybeSingle();

      if (tmplErr || !templateRow) {
        return jsonResponse({
          error: `Template '${templateName}' for language '${templateLanguage}' was not found in CRM templates.`,
        }, 400);
      }

      if (templateRow.status !== "APPROVED") {
        return jsonResponse({
          error: `Template '${templateName}' (${templateLanguage}) has status '${templateRow.status}'. Only Meta APPROVED templates can be sent or scheduled.`,
        }, 400);
      }

      // 3. Validate template variables & server-side recipient eligibility
      const rawRecipients = Array.isArray(payload.recipients) ? payload.recipients : [];
      if (rawRecipients.length === 0) {
        return jsonResponse({ error: "At least one recipient must be supplied." }, 400);
      }

      const { headerPlaceholders, bodyPlaceholders } = extractRequiredPlaceholders(
        Array.isArray(templateRow.components) ? templateRow.components : []
      );
      const requiredPlaceholders = [...headerPlaceholders, ...bodyPlaceholders];

      const seenPhones = new Set<string>();
      const candidatePhones: string[] = [];
      const parsedCandidates: Array<{
        phone: string;
        name: string;
        variables: Record<string, string>;
        consentSource: string;
      }> = [];

      let invalidPhoneCount = 0;
      let duplicateCount = 0;
      let unverifiedConsentCount = 0;
      let missingVariableCount = 0;

      for (const r of rawRecipients) {
        const normalized = normalizePhoneDigits(r.normalizedPhone || r.phone);
        if (!normalized) {
          invalidPhoneCount++;
          continue;
        }
        if (seenPhones.has(normalized)) {
          duplicateCount++;
          continue;
        }
        seenPhones.add(normalized);

        if (r.consentStatus !== "opted_in") {
          unverifiedConsentCount++;
          continue;
        }

        const vars = (r.variables && typeof r.variables === "object" ? r.variables : {}) as Record<string, string>;
        const missing = requiredPlaceholders.filter((ph) => !String(vars[ph] ?? "").trim());
        if (missing.length > 0) {
          missingVariableCount++;
          return jsonResponse({
            error: `Missing required template variable value(s) (${missing.join(", ")}) for recipient ${normalized}.`,
          }, 400);
        }

        candidatePhones.push(normalized);
        parsedCandidates.push({
          phone: normalized,
          name: String(r.name || "Valued Buyer"),
          variables: vars,
          consentSource: String(r.consentSource || "crm_verified"),
        });
      }

      // 4. Filter active global suppressions server-side
      const suppressedPhones = new Set<string>();
      if (candidatePhones.length > 0) {
        const { data: suppRows } = await supabaseAdmin
          .from("crm_whatsapp_suppressions")
          .select("normalized_phone")
          .in("normalized_phone", candidatePhones);
        for (const s of suppRows || []) {
          suppressedPhones.add(s.normalized_phone);
        }
      }

      const validRecipients = parsedCandidates.filter((r) => !suppressedPhones.has(r.phone));
      const suppressedCount = parsedCandidates.length - validRecipients.length;

      if (validRecipients.length === 0) {
        return jsonResponse({
          error: "No eligible verified, non-suppressed recipients remain after server-side validation.",
          invalidPhoneCount,
          duplicateCount,
          unverifiedConsentCount,
          suppressedCount,
        }, 400);
      }

      const uiReasons = payload.exclusionSummary?.reasons || {};
      const totalExcludedServer =
        invalidPhoneCount +
        duplicateCount +
        unverifiedConsentCount +
        suppressedCount +
        Number(uiReasons.filter_excluded || 0) +
        Number(uiReasons.unverified || 0) +
        Number(uiReasons.suppressed || 0) +
        Number(uiReasons.invalid_phone || 0) +
        Number(uiReasons.duplicates || 0);

      const exclusionBreakdown = {
        totalSelected: Math.max(
          Number(payload.exclusionSummary?.totalSelected || 0),
          rawRecipients.length
        ),
        eligibleCount: validRecipients.length,
        ineligibleCount: totalExcludedServer,
        reasons: {
          ...uiReasons,
          server_invalid_phone: invalidPhoneCount,
          server_duplicate: duplicateCount,
          server_non_opted_in: unverifiedConsentCount,
          server_suppressed: suppressedCount,
        },
      };

      const nowIso = new Date().toISOString();
      const targetStatus = executionMode === "scheduled" ? "scheduled" : "running";
      let targetCampaignId = payload.campaignId ? String(payload.campaignId) : null;

      if (targetCampaignId) {
        const { data: existingCamp } = await supabaseAdmin
          .from("crm_campaigns")
          .select("id, status")
          .eq("id", targetCampaignId)
          .maybeSingle();

        if (!existingCamp) {
          targetCampaignId = null;
        } else if (existingCamp.status !== "draft") {
          return jsonResponse({
            error: `Cannot re-execute campaign in '${existingCamp.status}' status. Only drafts can be initialized.`,
          }, 400);
        } else {
          await supabaseAdmin.from("crm_campaign_recipients").delete().eq("campaign_id", targetCampaignId);
          const { error: updErr } = await supabaseAdmin
            .from("crm_campaigns")
            .update({
              name,
              description: payload.description || null,
              campaign_type: campaignType,
              template_name: templateName,
              template_language: templateLanguage,
              template_snapshot: templateRow,
              variable_mappings: payload.variableMappings || [],
              header_media_url: payload.headerMediaUrl || null,
              execution_mode: executionMode,
              timezone,
              status: targetStatus,
              approved_by: staffUserId,
              approved_at: nowIso,
              scheduled_at: scheduledAtIso,
              started_at: executionMode === "send_now" ? nowIso : null,
              live_confirmed_by: !dryRun ? staffUserId : null,
              live_confirmed_at: !dryRun ? nowIso : null,
              total_recipients: exclusionBreakdown.totalSelected,
              eligible_recipients: validRecipients.length,
              queued_count: validRecipients.length,
              excluded_count: exclusionBreakdown.ineligibleCount,
              excluded_breakdown: exclusionBreakdown,
              updated_at: nowIso,
            })
            .eq("id", targetCampaignId);

          if (updErr) {
            return jsonResponse({ error: `Failed to update campaign: ${updErr.message}` }, 500);
          }
        }
      }

      if (!targetCampaignId) {
        const { data: createdCamp, error: insErr } = await supabaseAdmin
          .from("crm_campaigns")
          .insert({
            name,
            description: payload.description || null,
            campaign_type: campaignType,
            template_name: templateName,
            template_language: templateLanguage,
            template_snapshot: templateRow,
            variable_mappings: payload.variableMappings || [],
            header_media_url: payload.headerMediaUrl || null,
            audience_source: payload.audienceSource || "combined",
            execution_mode: executionMode,
            timezone,
            status: targetStatus,
            created_by: staffUserId,
            approved_by: staffUserId,
            approved_at: nowIso,
            scheduled_at: scheduledAtIso,
            started_at: executionMode === "send_now" ? nowIso : null,
            live_confirmed_by: !dryRun ? staffUserId : null,
            live_confirmed_at: !dryRun ? nowIso : null,
            total_recipients: exclusionBreakdown.totalSelected,
            eligible_recipients: validRecipients.length,
            queued_count: validRecipients.length,
            excluded_count: exclusionBreakdown.ineligibleCount,
            excluded_breakdown: exclusionBreakdown,
          })
          .select("id")
          .single();

        if (insErr || !createdCamp) {
          return jsonResponse({ error: `Failed to create campaign record: ${insErr?.message}` }, 500);
        }
        targetCampaignId = createdCamp.id;
      }

      // 5. Insert queued recipient records
      const recipientRows = validRecipients.map((r) => ({
        campaign_id: targetCampaignId,
        normalized_phone: r.phone,
        customer_name: r.name,
        template_variables: r.variables,
        consent_status: "opted_in",
        consent_source: r.consentSource,
        status: "queued",
      }));

      const { error: recErr } = await supabaseAdmin
        .from("crm_campaign_recipients")
        .insert(recipientRows);

      if (recErr) {
        return jsonResponse({ error: `Failed to store campaign recipients: ${recErr.message}` }, 500);
      }

      // Best-effort sync to persistent crm_campaign_contacts pool (non-blocking)
      try {
        const poolRows = validRecipients.map((r) => ({
          normalized_phone: r.phone,
          formatted_phone: `+${r.phone}`,
          full_name: r.name,
          consent_status: "opted_in",
          consent_source: r.consentSource || "csv_import",
          custom_variables: r.variables || {},
          is_suppressed: false,
          updated_at: new Date().toISOString(),
        }));
        for (let i = 0; i < poolRows.length; i += 200) {
          await supabaseAdmin
            .from("crm_campaign_contacts")
            .upsert(poolRows.slice(i, i + 200), { onConflict: "normalized_phone" });
        }
      } catch (_poolErr) {
        // Non-fatal if contact pool table is not yet migrated
      }

      await supabaseAdmin.rpc("sync_campaign_counters", { p_campaign_id: targetCampaignId });

      await supabaseAdmin.from("crm_campaign_events").insert({
        campaign_id: targetCampaignId,
        event_type: executionMode === "scheduled" ? "scheduled" : "started",
        event_data: {
          actor: callerId,
          execution_mode: executionMode,
          timezone,
          scheduled_at: scheduledAtIso,
          eligible_recipients: validRecipients.length,
          dry_run: dryRun,
        },
      });

      // 6. When Send Now is selected, dispatch immediately through shared worker engine
      if (executionMode === "send_now") {
        const execRes = await executeCampaignDispatchBatches(targetCampaignId!, {
          dryRun,
          liveDispatchConfirmed,
          workerId: `worker_${crypto.randomUUID().substring(0, 8)}`,
          batchSize: 50,
          leaseSeconds: 90,
          maxBatches: 10,
        });

        if (!execRes.ok) {
          return jsonResponse({
            error: execRes.error,
            safety_lock: execRes.safetyLocked,
            campaignId: targetCampaignId,
          }, execRes.httpStatus || 500);
        }

        return jsonResponse({
          success: true,
          action: "prepare_and_start_campaign",
          campaignId: targetCampaignId,
          status: execRes.campaignStatus,
          executionMode: "send_now",
          mode: execRes.mode,
          eligibleCount: validRecipients.length,
          excludedCount: exclusionBreakdown.ineligibleCount,
          duplicateCount,
          invalidPhoneCount,
          suppressedCount,
          dispatchedCount: execRes.dispatchedCount,
          deferredCount: execRes.deferredCount,
          failedCount: execRes.failedCount,
          remainingQueued: execRes.remainingQueued,
          timestamp: new Date().toISOString(),
        });
      }

      return jsonResponse({
        success: true,
        action: "prepare_and_start_campaign",
        campaignId: targetCampaignId,
        status: "scheduled",
        executionMode: "scheduled",
        scheduledAt: scheduledAtIso,
        timezone,
        mode: dryRun ? "mock_dry_run" : "live_dispatch",
        eligibleCount: validRecipients.length,
        excludedCount: exclusionBreakdown.ineligibleCount,
        duplicateCount,
        invalidPhoneCount,
        suppressedCount,
        dispatchedCount: 0,
        timestamp: new Date().toISOString(),
      });
    }

    // Actions requiring campaignId below
    const campaignId = payload.campaignId ? String(payload.campaignId) : "";
    if (!campaignId) {
      return jsonResponse({ error: "Missing required parameter: campaignId" }, 400);
    }

    // --------------------------------------------------------------------------
    // ACTION: pause_campaign
    // --------------------------------------------------------------------------
    if (action === "pause_campaign") {
      const { data: camp } = await supabaseAdmin
        .from("crm_campaigns")
        .select("id, status")
        .eq("id", campaignId)
        .maybeSingle();

      if (!camp) return jsonResponse({ error: `Campaign not found: ${campaignId}` }, 404);
      if (!["running", "scheduled", "queued"].includes(camp.status)) {
        return jsonResponse({ error: `Cannot pause campaign from status '${camp.status}'.` }, 400);
      }

      const nowIso = new Date().toISOString();
      await supabaseAdmin
        .from("crm_campaigns")
        .update({ status: "paused", updated_at: nowIso })
        .eq("id", campaignId);

      await supabaseAdmin.from("crm_campaign_events").insert({
        campaign_id: campaignId,
        event_type: "paused",
        event_data: { actor: callerId, previous_status: camp.status, paused_at: nowIso },
      });

      return jsonResponse({ success: true, campaignId, status: "paused" });
    }

    // --------------------------------------------------------------------------
    // ACTION: resume_campaign
    // --------------------------------------------------------------------------
    if (action === "resume_campaign") {
      const { data: camp } = await supabaseAdmin
        .from("crm_campaigns")
        .select("id, status, template_name, template_language")
        .eq("id", campaignId)
        .maybeSingle();

      if (!camp) return jsonResponse({ error: `Campaign not found: ${campaignId}` }, 404);
      if (camp.status !== "paused") {
        return jsonResponse({ error: `Only paused campaigns can be resumed (current: '${camp.status}').` }, 400);
      }

      const { data: tmpl } = await supabaseAdmin
        .from("crm_whatsapp_templates")
        .select("status")
        .eq("template_name", camp.template_name)
        .eq("language", camp.template_language)
        .maybeSingle();

      if (!tmpl || tmpl.status !== "APPROVED") {
        return jsonResponse({
          error: `Cannot resume: template '${camp.template_name}' (${camp.template_language}) is not APPROVED.`,
        }, 400);
      }

      const nowIso = new Date().toISOString();
      await supabaseAdmin
        .from("crm_campaigns")
        .update({ status: "running", updated_at: nowIso })
        .eq("id", campaignId);

      await supabaseAdmin.from("crm_campaign_events").insert({
        campaign_id: campaignId,
        event_type: "resumed",
        event_data: { actor: callerId, resumed_at: nowIso },
      });

      return jsonResponse({ success: true, campaignId, status: "running" });
    }

    // --------------------------------------------------------------------------
    // ACTION: cancel_campaign
    // --------------------------------------------------------------------------
    if (action === "cancel_campaign") {
      const { data: cancelledRecipients, error: cancelErr } = await supabaseAdmin.rpc(
        "cancel_campaign_execution",
        {
          p_campaign_id: campaignId,
          p_reason: String(payload.reason || `Cancelled by ${callerId}`),
        }
      );

      if (cancelErr) {
        return jsonResponse({ error: cancelErr.message }, 400);
      }

      return jsonResponse({
        success: true,
        campaignId,
        status: "cancelled",
        cancelledRecipients: cancelledRecipients ?? 0,
      });
    }

    // --------------------------------------------------------------------------
    // ACTION: recover_stale_leases
    // --------------------------------------------------------------------------
    if (action === "recover_stale_leases") {
      const { data: recoveredCount, error: recoverErr } = await supabaseAdmin.rpc(
        "recover_stale_campaign_leases",
        { p_campaign_id: campaignId }
      );

      if (recoverErr) {
        return jsonResponse({ error: `Lease recovery error: ${recoverErr.message}` }, 500);
      }

      await supabaseAdmin.rpc("sync_campaign_counters", { p_campaign_id: campaignId });

      return jsonResponse({
        success: true,
        action: "recover_stale_leases",
        campaignId,
        recoveredCount: recoveredCount || 0,
        timestamp: new Date().toISOString(),
      });
    }

    // --------------------------------------------------------------------------
    // ACTION: claim_and_dispatch
    // --------------------------------------------------------------------------
    if (action === "claim_and_dispatch") {
      const workerId = String(payload.workerId || `worker_${crypto.randomUUID().substring(0, 8)}`);
      const dryRun = payload.dryRun !== false;
      const liveDispatchConfirmed = Boolean(payload.liveDispatchConfirmed);

      if (!dryRun && staffRole && staffRole !== "admin") {
        return jsonResponse({ error: "Forbidden: Live dispatch requires CRM administrator role.", safety_lock: true }, 403);
      }

      const execRes = await executeCampaignDispatchBatches(campaignId, {
        dryRun,
        liveDispatchConfirmed,
        workerId,
        batchSize: Number(payload.batchSize || 50),
        leaseSeconds: Number(payload.leaseSeconds || 90),
        maxBatches: 5,
      });

      if (!execRes.ok) {
        return jsonResponse({
          error: execRes.error,
          safety_lock: execRes.safetyLocked,
          campaignStatus: execRes.campaignStatus,
        }, execRes.httpStatus || 500);
      }

      return jsonResponse({
        success: true,
        action: "claim_and_dispatch",
        campaignId,
        workerId,
        mode: execRes.mode,
        claimedCount: execRes.claimedCount,
        dispatchedCount: execRes.dispatchedCount,
        deferredCount: execRes.deferredCount,
        suppressedCount: execRes.suppressedCount,
        failedCount: execRes.failedCount,
        remainingQueued: execRes.remainingQueued,
        campaignStatus: execRes.campaignStatus,
        results: execRes.results,
        timestamp: new Date().toISOString(),
      });
    }

    return jsonResponse({ error: `Unsupported action: ${action}` }, 400);
  } catch (err: any) {
    return jsonResponse({ error: err.message || "Internal server error in dispatch worker" }, 500);
  }
});
