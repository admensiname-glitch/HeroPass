// Supabase Edge Function: confirma pagamentos da Cakto sem expor credenciais no frontend.
const corsHeaders = {
  "Content-Type": "application/json; charset=utf-8",
};

type CaktoItem = {
  id?: string | number;
  refId?: string | number;
  status?: string;
  paidAt?: string;
  customer?: { email?: string; phone?: string; name?: string };
};

type Cadastro = {
  id: string;
  status: string | null;
  pago_em?: string | null;
  email?: string | null;
  telefone?: string | null;
  observacoes?: string | null;
};

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

function safeEqual(a: string, b: string): boolean {
  const left = new TextEncoder().encode(a);
  const right = new TextEncoder().encode(b);
  let diff = left.length ^ right.length;
  const size = Math.max(left.length, right.length);
  for (let i = 0; i < size; i++) diff |= (left[i] ?? 0) ^ (right[i] ?? 0);
  return diff === 0;
}

function toHex(bytes: ArrayBuffer): string {
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function validSignature(rawBody: string, request: Request, secret: string, bodySecret: unknown) {
  const signatureHeader = request.headers.get("X-Cakto-Signature");
  if (!signatureHeader) return typeof bodySecret === "string" && safeEqual(bodySecret, secret);

  const timestamp = request.headers.get("X-Cakto-Timestamp");
  if (!timestamp || !/^\d{10,13}$/.test(timestamp)) return false;
  const numericTimestamp = Number(timestamp);
  const seconds = numericTimestamp > 9_999_999_999 ? Math.floor(numericTimestamp / 1000) : numericTimestamp;
  if (Math.abs(Date.now() / 1000 - seconds) > 300) return false;

  const match = /^v1=([a-f0-9]{64})$/i.exec(signatureHeader.trim());
  if (!match) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const digest = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${timestamp}.${rawBody}`));
  return safeEqual(toHex(digest), match[1].toLowerCase());
}

function normalizeEmail(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function normalizePhone(value: unknown): string {
  let digits = typeof value === "string" ? value.replace(/\D/g, "") : "";
  if (digits.startsWith("55") && digits.length > 11) digits = digits.slice(2);
  return digits;
}

function paidTimestamp(value: unknown): string {
  if (typeof value === "string" && value.trim()) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  return new Date().toISOString();
}

function markerFor(item: CaktoItem): string {
  const ref = String(item.refId ?? item.id ?? "").trim();
  return ref ? `[Cakto:${ref}]` : "";
}

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")?.replace(/\/$/, "") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

async function restRequest(path: string, init: RequestInit = {}): Promise<Response> {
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

async function readCadastros(params: URLSearchParams): Promise<{ rows: Cadastro[]; fields: string[] }> {
  const variants = [
    "id,status,pago_em,email,telefone,observacoes",
    "id,status,email,telefone,observacoes",
    "id,status,pago_em,email,telefone",
    "id,status,email,telefone",
  ];
  for (const fields of variants) {
    const query = new URLSearchParams(params);
    query.set("select", fields);
    const response = await restRequest(`heropass_cadastros?${query.toString()}`);
    if (response.ok) return { rows: await response.json() as Cadastro[], fields: fields.split(",") };
    if (response.status !== 400) throw new Error("database_read_failed");
  }
  throw new Error("database_schema_unavailable");
}

async function findMatches(item: CaktoItem): Promise<{ rows: Cadastro[]; fields: string[] }> {
  const email = normalizeEmail(item.customer?.email);
  if (email) {
    const escapedEmail = email.replace(/[\\%_]/g, (char) => `\\${char}`);
    const found = await readCadastros(new URLSearchParams({ email: `ilike.${escapedEmail}`, limit: "1000" }));
    if (found.rows.length) return found;
  }
  const phone = normalizePhone(item.customer?.phone);
  if (!phone) return { rows: [], fields: [] };
  const all = await readCadastros(new URLSearchParams({ limit: "10000", order: "created_at.desc" }));
  return { ...all, rows: all.rows.filter((row) => normalizePhone(row.telefone) === phone) };
}

async function patchCadastro(
  row: Cadastro,
  item: CaktoItem,
  fields: string[],
): Promise<{ updated: boolean; paidAtColumnMissing: boolean; markerUnavailable: boolean }> {
  const marker = markerFor(item);
  const currentNotes = typeof row.observacoes === "string" ? row.observacoes : "";
  const alreadyMarked = !!marker && currentNotes.includes(marker);
  if (alreadyMarked) return { updated: false, paidAtColumnMissing: false, markerUnavailable: false };

  const currentStatus = (row.status ?? "novo").toLowerCase();
  if (!["novo", "conversando", "pagou", "ativado"].includes(currentStatus)) {
    return { updated: false, paidAtColumnMissing: false, markerUnavailable: false };
  }
  const nextStatus = currentStatus === "novo" || currentStatus === "conversando" ? "pagou" : currentStatus;
  const notes = marker ? [currentNotes.trim(), marker].filter(Boolean).join("\n") : currentNotes;
  const payload: Record<string, unknown> = { status: nextStatus, gateway: "cakto" };
  payload.pago_em = paidTimestamp(item.paidAt);
  if (fields.includes("observacoes") && marker) payload.observacoes = notes;

  const update = (body: Record<string, unknown>) => restRequest(
    `heropass_cadastros?id=eq.${encodeURIComponent(row.id)}`,
    { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify(body) },
  );

  const response = await update(payload);
  if (response.ok) {
    return {
      updated: true,
      paidAtColumnMissing: !fields.includes("pago_em"),
      markerUnavailable: !!marker && !fields.includes("observacoes"),
    };
  }
  if (response.status !== 400) throw new Error("database_update_failed");
  const errorText = await response.text();
  let paidAtMissing = /pago_em/i.test(errorText);
  let notesMissing = /observacoes/i.test(errorText);
  const gatewayMissing = /gateway/i.test(errorText);
  if (gatewayMissing) {
    const withoutGateway = { ...payload };
    delete withoutGateway.gateway;
    const retry = await update(withoutGateway);
    if (retry.ok) {
      return {
        updated: true,
        paidAtColumnMissing: !fields.includes("pago_em"),
        markerUnavailable: !!marker && !fields.includes("observacoes"),
      };
    }
    if (retry.status !== 400) throw new Error("database_update_failed");
    const retryError = await retry.text();
    paidAtMissing ||= /pago_em/i.test(retryError);
    notesMissing ||= /observacoes/i.test(retryError);
    if (paidAtMissing || notesMissing) {
      // Segue para o fallback legado de status e marcador.
    } else {
      throw new Error("database_update_failed");
    }
  } else if (!paidAtMissing && !notesMissing) {
    throw new Error("database_update_failed");
  }

  let markerUnavailable = notesMissing || !fields.includes("observacoes");
  // Compatibilidade com bancos sem pago_em: o fallback atualiza somente o status.
  const statusResponse = await update({ status: nextStatus });
  if (!statusResponse.ok) throw new Error("database_update_failed");
  // O marcador é persistido em chamada separada para manter a idempotência.
  if (marker && !markerUnavailable) {
    const noteResponse = await update({ observacoes: notes });
    if (!noteResponse.ok) markerUnavailable = true;
  }
  return {
    updated: true,
    paidAtColumnMissing: paidAtMissing || !fields.includes("pago_em"),
    markerUnavailable,
  };
}

async function notifyAdmPayment(eventId: string, recordId: string): Promise<boolean> {
  const secret = Deno.env.get("VANTTA_PUSH_INTERNAL_SECRET");
  if (!secret) {
    console.warn(JSON.stringify({ type: "adm_push_secret_missing" }));
    return false;
  }
  try {
    const response = await fetch(`${SUPABASE_URL}/functions/v1/vantta-adm-push`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-vantta-push-secret": secret,
      },
      body: JSON.stringify({ source: "cakto", type: "payment", eventId, recordId }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return true;
  } catch {
    console.warn(JSON.stringify({ type: "adm_push_dispatch_unavailable" }));
    return false;
  }
}

Deno.serve(async (request: Request) => {
  if (request.method !== "POST") return json(405, { ok: false, error: "method_not_allowed" });
  if (!SUPABASE_URL || !SERVICE_KEY) return json(500, { ok: false, error: "server_configuration_error" });
  const webhookSecret = Deno.env.get("CAKTO_WEBHOOK_SECRET");
  if (!webhookSecret) return json(500, { ok: false, error: "webhook_secret_not_configured" });

  const rawBody = await request.text();
  let payload: { secret?: unknown; event?: unknown; data?: unknown };
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return json(400, { ok: false, error: "invalid_json" });
  }

  try {
    if (!await validSignature(rawBody, request, webhookSecret, payload.secret)) {
      return json(401, { ok: false, error: "unauthorized" });
    }
    const event = typeof payload.event === "string" ? payload.event : "";
    if (event !== "purchase_approved" && event !== "subscription_renewed") {
      return json(200, { ok: true, event, matched: 0, updated: 0 });
    }

    const items: CaktoItem[] = Array.isArray(payload.data)
      ? payload.data.filter((value): value is CaktoItem => !!value && typeof value === "object")
      : payload.data && typeof payload.data === "object"
      ? [payload.data as CaktoItem]
      : [];

    let matched = 0;
    let updated = 0;
    let paidAtColumnMissing = false;
    let markerUnavailable = false;
    const seen = new Set<string>();

    for (const item of items) {
      if (item.status !== "paid") continue;
      const refId = String(item.refId ?? item.id ?? "sem-ref").trim().slice(0, 120);
      const found = await findMatches(item);
      let itemUpdated = 0;
      for (const row of found.rows) {
        if (seen.has(row.id)) continue;
        seen.add(row.id);
        matched++;
        const result = await patchCadastro(row, item, found.fields);
        if (result.updated) {
          updated++;
          itemUpdated++;
        }
        // Também tenta novamente em reenvios: o dispatcher tem chave idempotente
        // e pode recuperar uma tentativa anterior que falhou.
        const notificationId = refId !== "sem-ref" ? refId : `${row.id}:${paidTimestamp(item.paidAt)}`;
        if (!await notifyAdmPayment(notificationId, row.id)) {
          // O pagamento já foi gravado. Retorna erro para o provedor poder reenviar
          // e recuperar a notificação sem repetir a atualização do cadastro.
          throw new Error("adm_push_dispatch_failed");
        }
        paidAtColumnMissing ||= result.paidAtColumnMissing;
        markerUnavailable ||= result.markerUnavailable;
      }
      // Não registrar e-mail, telefone, nome, CPF ou payload do comprador.
      console.log(JSON.stringify({ event, refId, matched: found.rows.length, updated: itemUpdated }));
    }

    if (paidAtColumnMissing || markerUnavailable) {
      console.log(JSON.stringify({ event, paidAtColumnMissing, markerUnavailable }));
    }
    return json(200, {
      ok: true,
      event,
      matched,
      updated,
      ...(paidAtColumnMissing ? { pago_em_missing: true } : {}),
      ...(markerUnavailable ? { observacoes_missing: true } : {}),
    });
  } catch {
    return json(500, { ok: false, error: "internal_error" });
  }
});
