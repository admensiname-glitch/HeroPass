/**
 * Resolução de gateway de pagamento com fallback.
 *
 * Ordem: 1) tabela vantta_gateways (ativo + online, menor prioridade primeiro,
 * com link para o plano) -> 2) links Cakto fixos de site-config.ts.
 * Se a tabela não existir, a rede falhar ou demorar, o cliente nunca fica
 * sem botão de pagar: cai no Cakto atual. Nenhuma chave secreta aqui:
 * só links públicos de checkout. Segredos de gateway ficam no servidor.
 */
import {
  CAKTO_CHECKOUT,
  CAKTO_FEE,
  SUPABASE_PUBLISHABLE_KEY,
  SUPABASE_URL,
  caktoCheckoutUrl,
  type CaktoBuyer,
} from "@/lib/site-config";

export type Gateway = {
  id: string;
  nome: string;
  provedor: string; // "cakto" | outro identificador livre
  prioridade: number; // menor = tenta primeiro
  ativo: boolean;
  status: "online" | "offline" | "manutencao";
  taxa: number; // somada ao cliente, ex.: 0.99
  links: Record<string, string>; // plano -> URL de checkout
  prefill: "cakto" | "template" | "nenhum";
  // Para prefill "template": "?nome={name}&email={email}&cpf={document}&tel={phone}"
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

function applyPrefill(gw: Gateway, base: string, buyer: CaktoBuyer, planName: string): string {
  if (gw.prefill === "cakto") {
    // Reaproveita a lógica já testada (DDD sem 55 etc.) trocando a base.
    const fallback = caktoCheckoutUrl(planName, buyer);
    const query = fallback.includes("?") ? fallback.slice(fallback.indexOf("?") + 1) : "";
    if (!query) return base;
    return `${base}${base.includes("?") ? "&" : "?"}${query}`;
  }
  if (gw.prefill === "template" && gw.prefill_template) {
    let phone = buyer.telefone.replace(/\D/g, "");
    if (phone.length > 11 && phone.startsWith("55")) phone = phone.slice(2);
    const filled = gw.prefill_template
      .replaceAll("{name}", encodeURIComponent(buyer.nome.trim()))
      .replaceAll("{email}", encodeURIComponent(buyer.email.trim()))
      .replaceAll("{document}", buyer.cpf.replace(/\D/g, ""))
      .replaceAll("{phone}", phone);
    const clean = filled.replace(/^[?&]/, "");
    return `${base}${base.includes("?") ? "&" : "?"}${clean}`;
  }
  return base;
}

async function fetchGateways(timeoutMs = 2500): Promise<Gateway[]> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/vantta_gateways?select=id,nome,provedor,prioridade,ativo,status,taxa,links,prefill,prefill_template&ativo=eq.true&status=eq.online&order=prioridade.asc`,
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

export async function resolveCheckout(
  planName: string,
  buyer: CaktoBuyer,
): Promise<ResolvedCheckout> {
  const gateways = await fetchGateways();
  const chosen = gateways.find(
    (g) => typeof g.links?.[planName] === "string" && g.links[planName].startsWith("https://"),
  );
  if (chosen) {
    return {
      gatewayNome: chosen.nome,
      taxa: Number(chosen.taxa) || 0,
      url: applyPrefill(chosen, chosen.links[planName], buyer, planName),
      fonte: "tabela",
    };
  }
  return {
    gatewayNome: "Cakto",
    taxa: CAKTO_FEE,
    url: caktoCheckoutUrl(planName, buyer),
    fonte: "fallback-cakto",
  };
}

export { CAKTO_CHECKOUT };
