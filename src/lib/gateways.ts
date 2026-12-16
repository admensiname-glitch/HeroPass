/**
 * Resolução de gateway de pagamento com fallback.
 *
 * Ordem: gateways ativos da tabela vantta_gateways, por prioridade crescente.
 * Cada link Pix é validado antes de ser exibido. Cakto só participa se estiver
 * cadastrada, ativa, online e posicionada na ordem configurada. Nenhum checkout
 * fixo é presumido como ativo.
 */
import {
  CAKTO_CHECKOUT,
  CAKTO_FEE,
  caktoCheckoutUrl,
  SUPABASE_PUBLISHABLE_KEY,
  SUPABASE_URL,
  applyCaktoPrefill,
  type CaktoBuyer,
} from "@/lib/site-config";

export type Gateway = {
  id: string;
  nome: string;
  provedor: string; // "cakto" | outro identificador livre
  prioridade: number; // menor = tenta primeiro
  ativo: boolean;
  status: "online" | "offline" | "manutencao";
  taxa: number; // custo interno da gateway, nunca somado ao cliente
  links: Record<string, string>; // plano -> URL de checkout
  // No banco atual `prefill` é boolean (true = repassar nome/e-mail/telefone/CPF).
  // Aceita também o formato texto antigo ("cakto" | "template" | "nenhum").
  prefill: boolean | "cakto" | "template" | "nenhum";
  // Template opcional de URL: "?nome={name}&email={email}&cpf={document}&tel={phone}".
  // Vazio + prefill ligado = parâmetros padrão da Cakto.
  prefill_template?: string | null;
  observacao?: string | null;
  last_checked_at?: string | null;
  last_error?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type ResolvedCheckout = {
  gatewayNome: string;
  taxa: number;
  url: string;
  fonte: "tabela" | "fallback-cakto";
};

function applyPrefill(gw: Gateway, base: string, buyer: CaktoBuyer): string {
  const template = gw.prefill_template?.trim();
  const enabled =
    gw.prefill === true || gw.prefill === "cakto" || gw.prefill === "template";
  if (!enabled) return base;

  // Template explícito manda (gateway que não é Cakto pode mapear os campos).
  if (template && (gw.prefill === "template" || gw.provedor?.toLowerCase() !== "cakto")) {
    let phone = buyer.telefone.replace(/\D/g, "");
    if (phone.length > 11 && phone.startsWith("55")) phone = phone.slice(2);
    const filled = template
      .replaceAll("{name}", encodeURIComponent(buyer.nome.trim()))
      .replaceAll("{email}", encodeURIComponent(buyer.email.trim()))
      .replaceAll("{document}", buyer.cpf.replace(/\D/g, ""))
      .replaceAll("{phone}", phone);
    const clean = filled.replace(/^[?&]/, "");
    if (!clean) return base;
    return `${base}${base.includes("?") ? "&" : "?"}${clean}`;
  }

  // Cakto (prefill=true no banco): repassa nome, e-mail, telefone e CPF
  // direto no link da gateway, sem depender do link fixo do plano.
  return applyCaktoPrefill(base, buyer);
}

type GatewayFetchResult =
  | { ok: true; gateways: Gateway[] }
  | { ok: false; gateways: [] };

async function fetchGateways(timeoutMs = 2500): Promise<GatewayFetchResult> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/vantta_gateways?select=id,nome,provedor,prioridade,ativo,status,taxa,links,prefill,prefill_template&order=prioridade.asc,created_at.asc`,
      { headers: { apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}` }, signal: ctrl.signal },
    );
    if (!res.ok) return { ok: false, gateways: [] };
    const data: unknown = await res.json();
    return Array.isArray(data) ? { ok: true, gateways: data as Gateway[] } : { ok: false, gateways: [] };
  } catch {
    return { ok: false, gateways: [] };
  } finally {
    clearTimeout(timer);
  }
}

function validHttpsCheckout(value: string): string | null {
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" || !url.hostname || url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export async function resolveCheckout(
  planName: string,
  buyer: CaktoBuyer,
  paymentMethod = "Pix",
): Promise<ResolvedCheckout | null> {
  const isPix = paymentMethod.trim().toLowerCase() === "pix";
  const fetched = await fetchGateways();

  // Card, boleto and other non-Pix methods retain the legacy resolver:
  // first active gateway with an HTTPS plan link, then the fixed Cakto checkout.
  if (!isPix) {
    if (fetched.ok) {
      const chosen = fetched.gateways.find((gateway) => {
        const link = gateway.links?.[planName];
        return gateway.ativo && typeof link === "string" && validHttpsCheckout(link) !== null;
      });
      if (chosen) {
        const url = validHttpsCheckout(applyPrefill(chosen, chosen.links[planName], buyer));
        if (url) return { gatewayNome: chosen.nome || "Gateway sem nome", taxa: 0, url, fonte: "tabela" };
      }
    }
    const emergencyUrl = validHttpsCheckout(caktoCheckoutUrl(planName, buyer));
    return emergencyUrl
      ? { gatewayNome: "Cakto", taxa: CAKTO_FEE, url: emergencyUrl, fonte: "fallback-cakto" }
      : null;
  }

  const { trackFunnelEvent } = await import("@/lib/funnel-analytics");
  const useEmergencyCakto = () => {
    const emergencyUrl = validHttpsCheckout(caktoCheckoutUrl(planName, buyer));
    if (!emergencyUrl) {
      trackFunnelEvent({
        event_name: "pix_checkout_unavailable", route: "/contratar", plan: planName,
        gateway: "Cakto", payment_method: "pix",
      });
      return null;
    }
    trackFunnelEvent({
      event_name: "pix_gateway_fallback", route: "/contratar", plan: planName,
      gateway: "Cakto", payment_method: "pix",
    });
    trackFunnelEvent({
      event_name: "pix_gateway_attempt", route: "/contratar", plan: planName,
      gateway: "Cakto", payment_method: "pix",
    });
    return { gatewayNome: "Cakto", taxa: CAKTO_FEE, url: emergencyUrl, fonte: "fallback-cakto" as const };
  };

  // A failed/timed-out query and a successful empty table are infra/configuration
  // states; use the preconfigured Cakto link as an emergency path.
  if (!fetched.ok) return useEmergencyCakto();
  if (fetched.gateways.length === 0) return useEmergencyCakto();

  // A populated table is an explicit ADM configuration. Do not bypass it
  // when all gateways are disabled, offline or have invalid/missing plan links.
  const activeGateways = fetched.gateways.filter((gateway) => gateway.ativo);
  let previousGatewayFailed = false;
  for (const gateway of activeGateways) {
    const gatewayName = gateway.nome || "Gateway sem nome";
    if (previousGatewayFailed) trackFunnelEvent({
      event_name: "pix_gateway_fallback", route: "/contratar", plan: planName,
      gateway: gatewayName, payment_method: "pix",
    });
    trackFunnelEvent({
      event_name: "pix_gateway_attempt", route: "/contratar", plan: planName,
      gateway: gatewayName, payment_method: "pix",
    });
    if (gateway.status !== "online") { previousGatewayFailed = true; continue; }
    const configuredLink = gateway.links?.[planName];
    if (typeof configuredLink !== "string" || !configuredLink.trim()) { previousGatewayFailed = true; continue; }
    const baseUrl = validHttpsCheckout(configuredLink);
    if (!baseUrl) { previousGatewayFailed = true; continue; }
    try {
      const resolvedUrl = validHttpsCheckout(applyPrefill(gateway, baseUrl, buyer));
      if (!resolvedUrl) { previousGatewayFailed = true; continue; }
      return { gatewayNome: gatewayName, taxa: 0, url: resolvedUrl, fonte: "tabela" };
    } catch { previousGatewayFailed = true; }
  }

  trackFunnelEvent({
    event_name: "pix_checkout_unavailable", route: "/contratar", plan: planName,
    gateway: activeGateways.length ? (activeGateways[activeGateways.length - 1].nome || "ultima_gateway") : "nenhuma_ativa",
    payment_method: "pix",
  });
  return null;
}

export { CAKTO_CHECKOUT };
