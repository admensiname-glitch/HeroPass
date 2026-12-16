/**
 * Contatos da Vantta (aba Contatos do painel ADM).
 * Telefone normalizado com DDI 55; DDD -> UF/região para leitura de
 * demanda regional (base para tráfego pago futuro). Sem dado inventado:
 * DDD desconhecido retorna null.
 */

export const CONTATO_STATUSES = ["comprou", "nao_comprou", "sem_classificacao"] as const;
export type ContatoStatus = (typeof CONTATO_STATUSES)[number];

export const CONTATO_STATUS_LABEL: Record<ContatoStatus, string> = {
  comprou: "Comprou",
  nao_comprou: "Não comprou",
  sem_classificacao: "Sem classificação",
};

export const CONTATO_ORIGENS = [
  "whatsapp",
  "site",
  "instagram",
  "indicacao",
  "manual",
  "outro",
] as const;
export type ContatoOrigem = (typeof CONTATO_ORIGENS)[number];

export const CONTATO_ORIGEM_LABEL: Record<string, string> = {
  whatsapp: "WhatsApp",
  site: "Site",
  instagram: "Instagram",
  indicacao: "Indicação",
  manual: "Manual",
  outro: "Outro",
};

/** Schema real da tabela importada usa `etiqueta`/`ddd`; o painel usa `status`. */
export type ContatoSchema = "status" | "etiqueta";

export type ContatoRowRaw = Partial<Contato> & {
  etiqueta?: string | null;
  ddd?: string | null;
};

/** Normaliza linha do banco (status OU etiqueta) para o formato do painel. */
export function normalizeContatoRow(row: ContatoRowRaw): Contato {
  const status = row.status ?? row.etiqueta ?? "sem_classificacao";
  return {
    id: row.id ?? "",
    nome: row.nome ?? null,
    telefone: row.telefone ?? "",
    status: (CONTATO_STATUSES as readonly string[]).includes(status) ? status : "sem_classificacao",
    origem: row.origem ?? "whatsapp",
    observacao: row.observacao ?? null,
    created_at: row.created_at ?? new Date(0).toISOString(),
    updated_at: row.updated_at ?? null,
  };
}

/** Payload de escrita conforme o schema que o banco realmente tem. */
export function contatoWritePayload(
  input: { nome: string; telefone: string; status: ContatoStatus; origem: string; observacao: string },
  schema: ContatoSchema,
): Record<string, unknown> {
  const telefone = normalizePhoneDigits(input.telefone);
  const base = { nome: input.nome, telefone, updated_at: new Date().toISOString() };
  if (schema === "etiqueta") {
    // `ddd` é coluna GERADA no banco: escrever nela falha (428C9).
    // origem/observacao já existem após o SQL de correção.
    return {
      ...base,
      etiqueta: input.status,
      origem: input.origem,
      observacao: input.observacao.trim() || null,
    };
  }
  return {
    ...base,
    status: input.status,
    origem: input.origem,
    observacao: input.observacao.trim() || null,
  };
}

export type Contato = {
  id: string;
  nome: string | null;
  telefone: string;
  status: string | null;
  origem: string | null;
  observacao: string | null;
  created_at: string;
  updated_at?: string | null;
};

/** Só dígitos, com DDI 55 quando o número vem só com DDD (10/11 dígitos). */
export function normalizePhoneDigits(value: string | null | undefined): string {
  const digits = (value ?? "").replace(/\D/g, "");
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  return digits;
}

export function isValidPhone(value: string | null | undefined): boolean {
  const digits = normalizePhoneDigits(value);
  return digits.length === 12 || digits.length === 13;
}

/** DDD (2 dígitos) de um telefone brasileiro, com ou sem DDI 55. */
export function dddFromPhone(value: string | null | undefined): string | null {
  const digits = normalizePhoneDigits(value);
  if (digits.length < 12) return null;
  const ddd = digits.startsWith("55") ? digits.slice(2, 4) : digits.slice(0, 2);
  return ufFromDdd(ddd) ? ddd : null;
}

// Faixas oficiais de DDD por UF.
const DDD_UF: Array<[number, number, string]> = [
  [11, 19, "SP"],
  [21, 22, "RJ"],
  [24, 24, "RJ"],
  [27, 28, "ES"],
  [31, 35, "MG"],
  [37, 38, "MG"],
  [41, 46, "PR"],
  [47, 49, "SC"],
  [51, 51, "RS"],
  [53, 55, "RS"],
  [61, 61, "DF"],
  [62, 62, "GO"],
  [63, 63, "TO"],
  [64, 64, "GO"],
  [65, 66, "MT"],
  [67, 67, "MS"],
  [68, 68, "AC"],
  [69, 69, "RO"],
  [71, 71, "BA"],
  [73, 75, "BA"],
  [77, 77, "BA"],
  [79, 79, "SE"],
  [81, 81, "PE"],
  [82, 82, "AL"],
  [83, 83, "PB"],
  [84, 84, "RN"],
  [85, 85, "CE"],
  [86, 86, "PI"],
  [87, 87, "PE"],
  [88, 88, "CE"],
  [89, 89, "PI"],
  [91, 91, "PA"],
  [92, 92, "AM"],
  [93, 94, "PA"],
  [95, 95, "RR"],
  [96, 96, "AP"],
  [97, 97, "AM"],
  [98, 99, "MA"],
];

export function ufFromDdd(ddd: string | null | undefined): string | null {
  const n = Number((ddd ?? "").replace(/\D/g, ""));
  if (!n) return null;
  for (const [from, to, uf] of DDD_UF) {
    if (n >= from && n <= to) return uf;
  }
  return null;
}

const UF_REGION: Record<string, string> = {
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

export const REGIONS = ["Sudeste", "Nordeste", "Sul", "Centro-Oeste", "Norte"] as const;

export function regionFromUf(uf: string | null | undefined): string | null {
  return uf ? (UF_REGION[uf] ?? null) : null;
}

export function regionFromPhone(value: string | null | undefined): string | null {
  return regionFromUf(ufFromDdd(dddFromPhone(value)));
}

export function ufFromPhone(value: string | null | undefined): string | null {
  return ufFromDdd(dddFromPhone(value));
}

/** (24) 99999-9999 a partir dos dígitos normalizados. */
export function formatPhone(value: string | null | undefined): string {
  const digits = normalizePhoneDigits(value);
  if (digits.length === 13 && digits.startsWith("55")) {
    return `(${digits.slice(2, 4)}) ${digits.slice(4, 9)}-${digits.slice(9)}`;
  }
  if (digits.length === 12 && digits.startsWith("55")) {
    return `(${digits.slice(2, 4)}) ${digits.slice(4, 8)}-${digits.slice(8)}`;
  }
  return value ?? "—";
}

export type RegionRankItem = {
  label: string;
  total: number;
  comprou: number;
  pct: number;
  conversao: number;
};

/** Ranking de regiões dos contatos pelo DDD, com conversão comprou/total. */
export function contactRegionRanking(contatos: Contato[]): RegionRankItem[] {
  const map = new Map<string, { total: number; comprou: number }>();
  for (const c of contatos) {
    const region = regionFromPhone(c.telefone) ?? "Sem DDD";
    const item = map.get(region) ?? { total: 0, comprou: 0 };
    item.total += 1;
    if (c.status === "comprou") item.comprou += 1;
    map.set(region, item);
  }
  const total = contatos.length || 1;
  return [...map.entries()]
    .map(([label, v]) => ({
      label,
      total: v.total,
      comprou: v.comprou,
      pct: Math.round((v.total / total) * 100),
      conversao: v.total ? Math.round((v.comprou / v.total) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total);
}

export type DddRankItem = { ddd: string; uf: string; region: string; total: number; comprou: number };

/** DDDs com mais contatos (top N), para mirar tráfego pago por região. */
export function contactDddRanking(contatos: Contato[], limit = 6): DddRankItem[] {
  const map = new Map<string, DddRankItem>();
  for (const c of contatos) {
    const ddd = dddFromPhone(c.telefone);
    if (!ddd) continue;
    const uf = ufFromDdd(ddd) ?? "";
    const item =
      map.get(ddd) ??
      ({ ddd, uf, region: regionFromUf(uf) ?? "", total: 0, comprou: 0 } as DddRankItem);
    item.total += 1;
    if (c.status === "comprou") item.comprou += 1;
    map.set(ddd, item);
  }
  return [...map.values()].sort((a, b) => b.total - a.total).slice(0, limit);
}
