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
  fonte: "tabela";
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

async function fetchGateways(timeoutMs = 2500): Promise<Gateway[]> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/vantta_gateways?select=id,nome,provedor,prioridade,ativo,status,taxa,links,prefill,prefill_template&ativo=eq.true&order=prioridade.asc,created_at.asc`,
      {
        headers: {
          apikey: SUPABASE_PUBLISHABLE_KEY,
          Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
        },
        signal: ctrl.signal,
      },
    );
    if (!res.ok) return [];
    return (await res.json()) as Gateway[];
  } catch {
    return [];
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
  if (paymentMethod.toLowerCase() !== "pix") return null;

  const { trackFunnelEvent } = await import("@/lib/funnel-analytics");
  const gateways = await fetchGateways();
  let previousGatewayFailed = false;

  for (const gateway of gateways) {
    if (!gateway.ativo) continue;
    const gatewayName = gateway.nome || "Gateway sem nome";

    if (previousGatewayFailed) {
      trackFunnelEvent({
        event_name: "pix_gateway_fallback",
        route: "/contratar",
        plan: planName,
        gateway: gatewayName,
        payment_method: "pix",
      });
    }
    trackFunnelEvent({
      event_name: "pix_gateway_attempt",
      route: "/contratar",
      plan: planName,
      gateway: gatewayName,
      payment_method: "pix",
    });

    if (gateway.status !== "online") {
      previousGatewayFailed = true;
      continue;
    }
    const configuredLink = gateway.links?.[planName];
    if (typeof configuredLink !== "string" || !configuredLink.trim()) {
      previousGatewayFailed = true;
      continue;
    }
    const baseUrl = validHttpsCheckout(configuredLink);
    if (!baseUrl) {
      previousGatewayFailed = true;
      continue;
    }
    try {
      const resolvedUrl = validHttpsCheckout(applyPrefill(gateway, baseUrl, buyer));
      if (!resolvedUrl) {
        previousGatewayFailed = true;
        continue;
      }
      return { gatewayNome: gatewayName, taxa: 0, url: resolvedUrl, fonte: "tabela" };
    } catch {
      previousGatewayFailed = true;
    }
  }

  trackFunnelEvent({
    event_name: "pix_checkout_unavailable",
    route: "/contratar",
    plan: planName,
    gateway: gateways.length ? (gateways[gateways.length - 1].nome || "ultima_gateway") : "nenhuma",
    payment_method: "pix",
  });
  return null;
}

export { CAKTO_CHECKOUT };
