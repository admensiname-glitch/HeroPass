/**
 * Métricas do Painel ADM Vantta — funções puras, sem rede.
 * Regra de ouro: venda/faturamento SÓ conta status "pagou" ou "ativado".
 * Cadastro novo/conversando é lead, nunca receita. Nada aqui aprova pagamento.
 */

export type CadastroRow = {
  id: string;
  created_at: string;
  plano: string | null;
  preco: string | null; // ex.: "R$ 149,90" (texto, como o /contratar grava)
  plataforma: string | null; // "Wellhub" | "TotalPass"
  nome: string | null;
  email: string | null;
  cep: string | null;
  status: string | null; // novo | conversando | pagou | ativado
  // Colunas futuras (SQL v2); opcionais para funcionar antes da migração.
  pago_em?: string | null;
  taxa?: number | string | null;
  valor_total?: number | string | null;
  gateway?: string | null;
};

export const SALE_STATUSES = new Set(["pagou", "ativado"]);
export const isSale = (r: CadastroRow) => SALE_STATUSES.has((r.status ?? "").toLowerCase());

/** Testes óbvios fora das métricas (toggle no painel pode mostrar). */
export function isTestRow(r: CadastroRow): boolean {
  const hay = `${r.nome ?? ""} ${r.email ?? ""}`.toLowerCase();
  return /(^|\b)(teste|test|exemplo|ficticio|fictício)(\b|$)/.test(hay) || hay.includes("@exemplo");
}

/** "R$ 149,90" -> 149.9 ; "149.90" -> 149.9 ; null -> 0 */
export function parsePreco(preco: string | number | null | undefined): number {
  if (typeof preco === "number") return Number.isFinite(preco) ? preco : 0;
  if (!preco) return 0;
  const clean = preco.replace(/[^\d.,-]/g, "");
  const normalized = clean.includes(",") ? clean.replace(/\./g, "").replace(",", ".") : clean;
  const v = Number(normalized);
  return Number.isFinite(v) ? v : 0;
}

export const PLAN_PEOPLE: Record<string, number> = {
  Individual: 1,
  Duplo: 2,
  Triplo: 3,
  Quarteto: 4,
  "TotalPass Família": 5,
  Família: 5,
  Familia: 5,
};

/** UF a partir das faixas oficiais de CEP (5 primeiros dígitos). */
const CEP_UF: Array<[number, number, string]> = [
  [1000, 19999, "SP"],
  [20000, 28999, "RJ"],
  [29000, 29999, "ES"],
  [30000, 39999, "MG"],
  [40000, 48999, "BA"],
  [49000, 49999, "SE"],
  [50000, 56999, "PE"],
  [57000, 57999, "AL"],
  [58000, 58999, "PB"],
  [59000, 59999, "RN"],
  [60000, 63999, "CE"],
  [64000, 64999, "PI"],
  [65000, 65999, "MA"],
  [66000, 68899, "PA"],
  [68900, 68999, "AP"],
  [69000, 69299, "AM"],
  [69300, 69399, "RR"],
  [69400, 69899, "AM"],
  [69900, 69999, "AC"],
  [70000, 72799, "DF"],
  [72800, 72999, "GO"],
  [73000, 73699, "DF"],
  [73700, 76799, "GO"],
  [76800, 76999, "RO"],
  [77000, 77999, "TO"],
  [78000, 78899, "MT"],
  [79000, 79999, "MS"],
  [80000, 87999, "PR"],
  [88000, 89999, "SC"],
  [90000, 99999, "RS"],
];

export function ufFromCep(cep: string | null | undefined): string | null {
  const digits = (cep ?? "").replace(/\D/g, "");
  if (digits.length !== 8) return null;
  const prefix = Number(digits.slice(0, 5));
  return CEP_UF.find(([a, b]) => prefix >= a && prefix <= b)?.[2] ?? null;
}

export const UF_REGION: Record<string, string> = {
  AC: "Norte",
  AP: "Norte",
  AM: "Norte",
  PA: "Norte",
  RO: "Norte",
  RR: "Norte",
  TO: "Norte",
  AL: "Nordeste",
  BA: "Nordeste",
  CE: "Nordeste",
  MA: "Nordeste",
  PB: "Nordeste",
  PE: "Nordeste",
  PI: "Nordeste",
  RN: "Nordeste",
  SE: "Nordeste",
  DF: "Centro-Oeste",
  GO: "Centro-Oeste",
  MT: "Centro-Oeste",
  MS: "Centro-Oeste",
  ES: "Sudeste",
  MG: "Sudeste",
  RJ: "Sudeste",
  SP: "Sudeste",
  PR: "Sul",
  RS: "Sul",
  SC: "Sul",
};

export const regionFromCep = (cep: string | null | undefined) => {
  const uf = ufFromCep(cep);
  return uf ? UF_REGION[uf] : null;
};

export type Period = "hoje" | "7d" | "30d" | "mes" | "tudo";

export function periodStart(period: Period, now = new Date()): Date | null {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  if (period === "hoje") return start;
  if (period === "7d") {
    start.setDate(start.getDate() - 6);
    return start;
  }
  if (period === "30d") {
    start.setDate(start.getDate() - 29);
    return start;
  }
  if (period === "mes") {
    start.setDate(1);
    return start;
  }
  return null;
}

/** Data que vale para a venda: pago_em (futuro) ou created_at (hoje). */
const saleDate = (r: CadastroRow) => new Date(r.pago_em ?? r.created_at);

export type RankItem = { label: string; total: number; faturamento: number; pct: number };

function rank(rows: CadastroRow[], key: (r: CadastroRow) => string | null): RankItem[] {
  const map = new Map<string, { total: number; faturamento: number }>();
  for (const r of rows) {
    const label = key(r) ?? "Sem informação";
    const cur = map.get(label) ?? { total: 0, faturamento: 0 };
    cur.total += 1;
    cur.faturamento += parsePreco(r.preco);
    map.set(label, cur);
  }
  const total = rows.length || 1;
  return [...map.entries()]
    .map(([label, v]) => ({ label, ...v, pct: Math.round((v.total / total) * 100) }))
    .sort((a, b) => b.total - a.total || b.faturamento - a.faturamento);
}

export function computeMetrics(all: CadastroRow[], period: Period, opts = { hideTests: true }) {
  const rows = opts.hideTests ? all.filter((r) => !isTestRow(r)) : all;
  const from = periodStart(period);
  const inPeriod = (d: Date) => !from || d >= from;

  const leads = rows.filter((r) => inPeriod(new Date(r.created_at)));
  const sales = rows.filter((r) => isSale(r) && inPeriod(saleDate(r)));

  const faturamento = sales.reduce((s, r) => s + parsePreco(r.preco), 0);
  // Taxa do gateway é do cliente/gateway, não receita da Vantta: mostrar à parte.
  const taxas = sales.reduce(
    (s, r) =>
      s + (r.taxa === null || r.taxa === undefined || r.taxa === "" ? 0.99 : parsePreco(r.taxa)),
    0,
  );
  const pessoas = sales.reduce((s, r) => s + (PLAN_PEOPLE[r.plano ?? ""] ?? 1), 0);

  const funnel = ["novo", "conversando", "pagou", "ativado"].map((status) => ({
    status,
    total: leads.filter((r) => (r.status ?? "novo") === status).length,
  }));

  return {
    cadastros: leads.length,
    vendas: sales.length,
    faturamento,
    taxasEstimadas: taxas,
    ticketMedio: sales.length ? faturamento / sales.length : 0,
    conversao: leads.length ? Math.round((sales.length / leads.length) * 100) : 0,
    pessoasCobertas: pessoas,
    aguardandoAtivacao: sales.filter((r) => r.status === "pagou").length,
    funnel,
    porPlano: rank(sales, (r) => r.plano),
    porPlataforma: rank(sales, (r) => r.plataforma),
    porRegiao: rank(sales, (r) => regionFromCep(r.cep)),
    porUf: rank(sales, (r) => ufFromCep(r.cep)),
    // Leads por região ajuda a ver demanda mesmo antes da venda.
    leadsPorRegiao: rank(leads, (r) => regionFromCep(r.cep)),
  };
}

export const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
