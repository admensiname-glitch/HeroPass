import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/site-config";

export type FunnelEventName =
  | "page_view"
  | "plans_cta_clicked"
  | "benefits_cta_clicked"
  | "contact_cta_clicked"
  | "plan_cta_clicked"
  | "checkout_started"
  | "plan_selected"
  | "payment_method_selected"
  | "checkout_ready"
  | "pix_checkout_opened"
  | "pix_gateway_attempt"
  | "pix_gateway_fallback"
  | "pix_checkout_unavailable";

type FunnelEvent = {
  event_name: FunnelEventName;
  route?: string;
  cta?: string;
  plan?: string;
  gateway?: string;
  payment_method?: "pix" | "cartao" | "boleto";
};

const SESSION_KEY = "vantta-funnel-session-v1";
const ALLOWED_PLANS = new Set([
  "Individual",
  "Duplo",
  "Triplo",
  "Quarteto",
  "TotalPass Família",
]);
const ALLOWED_CTAS = new Set([
  "nav_plans",
  "hero_plans",
  "hero_benefits",
  "wellhub_plans",
  "plan_card",
  "totalpass_card",
  "faq_contact",
  "footer_plans",
  "footer_contact",
  "floating_whatsapp",
  "nav_contact",
]);
const ALLOWED_PAYMENT_METHODS = new Set(["pix", "cartao", "boleto"]);
const recent = new Map<string, number>();

function sessionId(): string {
  try {
    let id = sessionStorage.getItem(SESSION_KEY);
    if (!id) {
      id = crypto.randomUUID();
      sessionStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

function safeRoute(value?: string): string {
  const path = value ?? (typeof window !== "undefined" ? window.location.pathname : "/");
  return /^\/[a-zA-Z0-9/_-]{0,100}$/.test(path) ? path : "/";
}

export function trackFunnelEvent(event: FunnelEvent): void {
  if (typeof window === "undefined" || !SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) return;
  const route = safeRoute(event.route);
  const cta = event.cta && ALLOWED_CTAS.has(event.cta) ? event.cta : null;
  const plan = event.plan && ALLOWED_PLANS.has(event.plan) ? event.plan : null;
  const gateway = event.gateway && /^[a-zA-Z0-9 _.-]{1,40}$/.test(event.gateway)
    ? event.gateway
    : null;
  const paymentMethod = event.payment_method && ALLOWED_PAYMENT_METHODS.has(event.payment_method)
    ? event.payment_method
    : null;
  const key = [event.event_name, route, cta ?? "", plan ?? "", gateway ?? "", paymentMethod ?? ""].join("|");
  const now = Date.now();
  if (now - (recent.get(key) ?? 0) < 1500) return;
  recent.set(key, now);
  for (const [entry, timestamp] of recent) {
    if (now - timestamp > 5000) recent.delete(entry);
  }

  const payload = {
    session_id: sessionId(),
    event_name: event.event_name,
    route,
    cta,
    plan,
    gateway,
    payment_method: paymentMethod,
  };

  try {
    void fetch(`${SUPABASE_URL}/rest/v1/vantta_funnel_events`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // Analytics is best-effort and must never interrupt the customer flow.
  }
}
