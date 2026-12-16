import { describe, expect, it } from "vitest";
import {
  contactDddRanking,
  contactRegionRanking,
  dddFromPhone,
  formatPhone,
  isValidPhone,
  normalizePhoneDigits,
  regionFromPhone,
  ufFromPhone,
  type Contato,
} from "./contatos";

const contato = (partial: Partial<Contato>): Contato => ({
  id: Math.random().toString(36).slice(2),
  nome: "Cliente",
  telefone: "5524999990000",
  status: "sem_classificacao",
  origem: "whatsapp",
  observacao: null,
  created_at: new Date().toISOString(),
  ...partial,
});

describe("telefone/DDD", () => {
  it("normaliza com DDI e extrai DDD/UF/região", () => {
    expect(normalizePhoneDigits("(24) 99999-0000")).toBe("5524999990000");
    expect(normalizePhoneDigits("+55 11 98888-7777")).toBe("5511988887777");
    expect(dddFromPhone("(24) 99999-0000")).toBe("24");
    expect(ufFromPhone("5524999990000")).toBe("RJ");
    expect(regionFromPhone("5524999990000")).toBe("Sudeste");
    expect(regionFromPhone("5571988887777")).toBe("Nordeste");
    expect(regionFromPhone("5548988887777")).toBe("Sul");
    expect(regionFromPhone("5561988887777")).toBe("Centro-Oeste");
    expect(regionFromPhone("5592988887777")).toBe("Norte");
    expect(formatPhone("5524999990000")).toBe("(24) 99999-0000");
    expect(isValidPhone("123")).toBe(false);
    expect(dddFromPhone("5500999990000")).toBeNull();
  });
});

describe("ranking regional dos contatos", () => {
  it("agrupa por região do DDD com conversão comprou/total", () => {
    const ranking = contactRegionRanking([
      contato({ telefone: "5524999990001", status: "comprou" }),
      contato({ telefone: "5511988887777", status: "nao_comprou" }),
      contato({ telefone: "5571988887777", status: "comprou" }),
      contato({ telefone: "123", status: "sem_classificacao" }),
    ]);
    const sudeste = ranking.find((r) => r.label === "Sudeste");
    expect(sudeste).toMatchObject({ total: 2, comprou: 1, pct: 50, conversao: 50 });
    expect(ranking.find((r) => r.label === "Nordeste")?.total).toBe(1);
    expect(ranking.find((r) => r.label === "Sem DDD")?.total).toBe(1);
  });

  it("lista os DDDs com mais contatos", () => {
    const ranking = contactDddRanking([
      contato({ telefone: "5524999990001", status: "comprou" }),
      contato({ telefone: "5524988887777" }),
      contato({ telefone: "5511988887777" }),
    ]);
    expect(ranking[0]).toMatchObject({ ddd: "24", uf: "RJ", region: "Sudeste", total: 2, comprou: 1 });
  });
});

import { contatoWritePayload, normalizeContatoRow } from "./contatos";

describe("schema real etiqueta/ddd (381 importados)", () => {
  it("mapeia etiqueta para status sem perder o contato", () => {
    const c = normalizeContatoRow({
      id: "1", nome: "Cliente", telefone: "5524999990000",
      etiqueta: "comprou", ddd: "24",
      created_at: "2026-12-15T00:00:00Z", updated_at: null,
    });
    expect(c.status).toBe("comprou");
    expect(c.origem).toBe("whatsapp");
  });
  it("escreve etiqueta+ddd no schema importado e status no antigo", () => {
    const input = { nome: "A", telefone: "(24) 99999-0000", status: "nao_comprou" as const, origem: "manual", observacao: "x" };
    expect(contatoWritePayload(input, "etiqueta")).toMatchObject({ etiqueta: "nao_comprou", ddd: "24", telefone: "5524999990000" });
    expect(contatoWritePayload(input, "status")).toMatchObject({ status: "nao_comprou", origem: "manual" });
  });
});
