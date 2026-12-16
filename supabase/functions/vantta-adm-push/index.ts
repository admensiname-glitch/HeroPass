import webPush from "npm:web-push@3.6.7";

const SUPABASE_URL = (Deno.env.get("SUPABASE_URL") ?? "").replace(/\/$/, "");
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const INTERNAL_SECRET = Deno.env.get("VANTTA_PUSH_INTERNAL_SECRET") ?? "";
const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY") ?? "";
const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY") ?? "";
const VAPID_SUBJECT = Deno.env.get("VAPID_SUBJECT") ?? "";

const ADMIN_EMAILS = new Set(["gabrieldejesuskk@gmail.com", "alemoreira2236@gmail.com"]);
const VANTTA_LOGO_URL = "https://wiulegwshqyqssnkmlbf.supabase.co/storage/v1/object/public/site-assets/vantta-logo.jpg";
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-vantta-push-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};

type StoredSubscription = {
  id: string;
  owner_email: string;
  endpoint: string;
  p256dh: string;
  auth: string;
};

type PushPayload = { title: string; body: string; tag: string; url: "/adm-vantta"; icon: string };

const webPushApi = ((webPush as { default?: unknown }).default ?? webPush) as unknown as {
  setVapidDetails(subject: string, publicKey: string, privateKey: string): void;
  sendNotification(
    subscription: { endpoint: string; keys: { p256dh: string; auth: string } },
    payload: string,
    options?: { TTL?: number; urgency?: "very-low" | "low" | "normal" | "high" },
  ): Promise<unknown>;
};

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

function safeEqual(a: string, b: string): boolean {
  const left = new TextEncoder().encode(a);
  const right = new TextEncoder().encode(b);
  let diff = left.length ^ right.length;
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    diff |= (left[i] ?? 0) ^ (right[i] ?? 0);
  }
  return diff === 0;
}

function eventPayload(type: "signup" | "payment" | "test"): PushPayload {
  if (type === "signup") {
    return { title: "Novo cadastro no Vantta", body: "Um novo cadastro foi recebido no painel.", tag: "vantta-novo-cadastro", url: "/adm-vantta", icon: VANTTA_LOGO_URL };
  }
  if (type === "payment") {
    return { title: "Pagamento confirmado", body: "Um pagamento foi confirmado no Vantta.", tag: "vantta-pagamento-confirmado", url: "/adm-vantta", icon: VANTTA_LOGO_URL };
  }
  return { title: "Teste de notificações", body: "As notificações do Vantta ADM estão funcionando neste dispositivo.", tag: "vantta-push-teste", url: "/adm-vantta", icon: VANTTA_LOGO_URL };
}

async function dbRequest(path: string, init: RequestInit = {}) {
  return fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
}

async function authenticate(request: Request): Promise<string | null> {
  const authorization = request.headers.get("Authorization") ?? "";
  if (!authorization.startsWith("Bearer ") || !ANON_KEY) return null;
  const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: ANON_KEY, Authorization: authorization },
  });
  if (!response.ok) return null;
  const user = await response.json() as { email?: string };
  const email = (user.email ?? "").trim().toLowerCase();
  return ADMIN_EMAILS.has(email) ? email : null;
}

function pushReady() {
  return !!(SUPABASE_URL && SERVICE_KEY && VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY && VAPID_SUBJECT);
}

function vapidReady() {
  webPushApi.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
}

function endpointQuery(endpoint: string) {
  const params = new URLSearchParams({ endpoint: `eq.${endpoint}` });
  return params.toString();
}

async function removeExpired(endpoint: string) {
  await dbRequest(`vantta_adm_push_subscriptions?${endpointQuery(endpoint)}`, { method: "DELETE" });
}

async function sendOne(row: StoredSubscription, payload: PushPayload): Promise<"sent" | "expired"> {
  try {
    await webPushApi.sendNotification(
      { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
      JSON.stringify(payload),
      { TTL: 60, urgency: "normal" },
    );
    return "sent";
  } catch (error) {
    const status = Number((error as { statusCode?: number; status?: number })?.statusCode ??
      (error as { status?: number })?.status ?? 0);
    if (status === 404 || status === 410) {
      await removeExpired(row.endpoint);
      return "expired";
    }
    throw error;
  }
}

async function subscriptionsFor(email?: string): Promise<StoredSubscription[]> {
  const params = new URLSearchParams({ select: "id,owner_email,endpoint,p256dh,auth" });
  if (email) params.set("owner_email", `eq.${email}`);
  const response = await dbRequest(`vantta_adm_push_subscriptions?${params.toString()}`);
  if (!response.ok) throw new Error("subscriptions_read_failed");
  return await response.json() as StoredSubscription[];
}

async function dispatchEvent(eventKey: string, type: "signup" | "payment") {
  if (!pushReady()) throw new Error("vapid_not_configured");
  const claim = await dbRequest("rpc/claim_vantta_adm_push_event", {
    method: "POST",
    body: JSON.stringify({ p_event_key: eventKey, p_event_type: type }),
  });
  if (!claim.ok) throw new Error("event_claim_failed");
  if (await claim.json() !== true) return { duplicate: true, sent: 0, expired: 0 };

  try {
    vapidReady();
    const subscriptions = await subscriptionsFor();
    let sent = 0;
    let expired = 0;
    const payload = eventPayload(type);
    for (const row of subscriptions) {
      const result = await sendOne(row, payload);
      if (result === "sent") sent++;
      else expired++;
    }
    const complete = await dbRequest(`vantta_adm_push_events?event_key=eq.${encodeURIComponent(eventKey)}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "sent", sent_at: new Date().toISOString(), locked_at: null, last_error: null }),
    });
    if (!complete.ok) throw new Error("event_complete_failed");
    return { duplicate: false, sent, expired };
  } catch (error) {
    await dbRequest(`vantta_adm_push_events?event_key=eq.${encodeURIComponent(eventKey)}`, {
      method: "PATCH",
      body: JSON.stringify({
        status: "failed",
        locked_at: null,
        last_error: String(error).slice(0, 240),
      }),
    });
    throw error;
  }
}

async function handleInternal(request: Request, body: Record<string, unknown>) {
  if (!INTERNAL_SECRET || !safeEqual(request.headers.get("x-vantta-push-secret") ?? "", INTERNAL_SECRET)) {
    return json(401, { ok: false, error: "unauthorized" });
  }

  // Database Webhook: INSERT em public.heropass_cadastros.
  if (body.table === "heropass_cadastros" && body.schema === "public" && body.type === "INSERT") {
    const record = body.record as { id?: unknown } | undefined;
    const id = typeof record?.id === "string" ? record.id : "";
    if (!id) return json(400, { ok: false, error: "missing_record_id" });
    const result = await dispatchEvent(`signup:${id}`, "signup");
    return json(200, { ok: true, ...result });
  }

  // Chamada interna do webhook Cakto: só ocorre depois da atualização paga.
  if (body.source === "cakto" && body.type === "payment") {
    const eventId = typeof body.eventId === "string" ? body.eventId.slice(0, 160) : "";
    const recordId = typeof body.recordId === "string" ? body.recordId : "";
    if (!eventId || !recordId) return json(400, { ok: false, error: "missing_payment_reference" });
    const result = await dispatchEvent(`payment:${eventId}:${recordId}`, "payment");
    return json(200, { ok: true, ...result });
  }

  return json(400, { ok: false, error: "unsupported_internal_event" });
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json(405, { ok: false, error: "method_not_allowed" });
  if (!SUPABASE_URL || !SERVICE_KEY) return json(500, { ok: false, error: "server_configuration_error" });

  let body: Record<string, unknown>;
  try {
    body = await request.json() as Record<string, unknown>;
  } catch (error) { console.error("vantta-adm-push error", error);
    return json(400, { ok: false, error: "invalid_json" });
  }

  try {
    if (request.headers.has("x-vantta-push-secret")) return await handleInternal(request, body);

    const email = await authenticate(request);
    if (!email) return json(401, { ok: false, error: "unauthorized" });
    const action = body.action;

    if (action === "subscribe") {
      const subscription = body.subscription as {
        endpoint?: unknown;
        expirationTime?: unknown;
        keys?: { p256dh?: unknown; auth?: unknown };
      } | undefined;
      const endpoint = typeof subscription?.endpoint === "string" ? subscription.endpoint : "";
      const p256dh = typeof subscription?.keys?.p256dh === "string" ? subscription.keys.p256dh : "";
      const auth = typeof subscription?.keys?.auth === "string" ? subscription.keys.auth : "";
      if (!endpoint.startsWith("https://") || !p256dh || !auth) return json(400, { ok: false, error: "invalid_subscription" });

      const expiration = typeof subscription?.expirationTime === "number"
        ? new Date(subscription.expirationTime).toISOString()
        : null;
      const response = await dbRequest("vantta_adm_push_subscriptions?on_conflict=endpoint", {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({
          owner_email: email,
          endpoint,
          p256dh,
          auth,
          expiration_time: expiration,
          updated_at: new Date().toISOString(),
        }),
      });
      if (!response.ok) return json(500, { ok: false, error: "subscription_save_failed" });
      return json(200, { ok: true });
    }

    if (action === "unsubscribe") {
      const endpoint = typeof body.endpoint === "string" ? body.endpoint : "";
      if (!endpoint.startsWith("https://")) return json(400, { ok: false, error: "invalid_endpoint" });
      const params = new URLSearchParams({ endpoint: `eq.${endpoint}`, owner_email: `eq.${email}` });
      const response = await dbRequest(`vantta_adm_push_subscriptions?${params.toString()}`, { method: "DELETE" });
      if (!response.ok) return json(500, { ok: false, error: "subscription_delete_failed" });
      return json(200, { ok: true });
    }

    if (action === "status") {
      const endpoint = typeof body.endpoint === "string" ? body.endpoint : "";
      if (!endpoint.startsWith("https://")) return json(400, { ok: false, error: "invalid_endpoint" });
      const params = new URLSearchParams({
        select: "id",
        owner_email: `eq.${email}`,
        endpoint: `eq.${endpoint}`,
        limit: "1",
      });
      const response = await dbRequest(`vantta_adm_push_subscriptions?${params.toString()}`);
      if (!response.ok) return json(500, { ok: false, error: "subscription_read_failed" });
      const rows = await response.json() as Array<{ id: string }>;
      return json(200, { ok: true, subscribed: rows.length > 0 });
    }

    if (action === "test") {
      const endpoint = typeof body.endpoint === "string" ? body.endpoint : "";
      if (!endpoint.startsWith("https://")) return json(400, { ok: false, error: "invalid_endpoint" });
      if (!pushReady()) return json(503, { ok: false, error: "vapid_not_configured" });
      const params = new URLSearchParams({
        select: "id,owner_email,endpoint,p256dh,auth",
        owner_email: `eq.${email}`,
        endpoint: `eq.${endpoint}`,
        limit: "1",
      });
      const response = await dbRequest(`vantta_adm_push_subscriptions?${params.toString()}`);
      if (!response.ok) return json(500, { ok: false, error: "subscription_read_failed" });
      const rows = await response.json() as StoredSubscription[];
      if (!rows.length) return json(404, { ok: false, error: "subscription_not_found" });
      vapidReady();
      const result = await sendOne(rows[0], eventPayload("test"));
      if (result === "expired") return json(410, { ok: false, error: "subscription_expired" });
      return json(200, { ok: true, sent: 1 });
    }

    return json(400, { ok: false, error: "unsupported_action" });
  } catch (error) { console.error("vantta-adm-push error", error); return json(500, { ok: false, error: "push_internal_error", detail: error instanceof Error ? error.message : String(error) });
  }
});
