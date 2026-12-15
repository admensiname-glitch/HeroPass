import { describe, expect, it } from "vitest";
import {
  computeMetrics,
  isTestRow,
  parsePreco,
  regionFromCep,
  ufFromCep,
  type CadastroRow,
} from "./adm-metrics";

const row = (partial: Partial<CadastroRow>): CadastroRow => ({
  id: Math.random().toString(36).slice(2),
  created_at: new Date().toISOString(),
  plano: "Individual",
  preco: "R$ 149,90",
  plataforma: "Wellhub",
  nome: "Cliente Real",
  email: "cliente@email.com",
  cep: "25600-000",
  status: "novo",
  ...partial,
});

describe("parsePreco", () => {
  it("lê preço em texto brasileiro e número", () => {
    expect(parsePreco("R$ 149,90")).toBe(149.9);
    expect(parsePreco("1.269,90")).toBe(1269.9);
    expect(parsePreco(250)).toBe(250);
    expect(parsePreco(null)).toBe(0);
  });
});

describe("região pelo CEP", () => {
  it("mapeia UF e região pelas faixas oficiais", () => {
    expect(ufFromCep("25600-000")).toBe("RJ");
    expect(regionFromCep("25600-000")).toBe("Sudeste");
    expect(regionFromCep("40000-000")).toBe("Nordeste");
    expect(regionFromCep("69000-000")).toBe("Norte");
    expect(regionFromCep("70000-000")).toBe("Centro-Oeste");
    expect(regionFromCep("88000-000")).toBe("Sul");
    expect(ufFromCep("123")).toBeNull();
  });
});

describe("computeMetrics", () => {
  it("faturamento e vendas só contam pagou/ativado, testes fora", () => {
    const metrics = computeMetrics(
      [
        row({ status: "pagou" }),
        row({
          status: "ativado",
          plano: "TotalPass Família",
          plataforma: "TotalPass",
          preco: "R$ 250,00",
          cep: "40000-000",
          taxa: 0,
        }),
        row({ status: "novo" }),
        row({ status: "conversando" }),
        row({ status: "pagou", nome: "Teste Ficticio", email: "teste@exemplo.com" }),
      ],
      "tudo",
    );

    expect(metrics.cadastros).toBe(4);
    expect(metrics.vendas).toBe(2);
    expect(metrics.faturamento).toBeCloseTo(399.9);
    expect(metrics.ticketMedio).toBeCloseTo(199.95);
    expect(metrics.conversao).toBe(50);
    expect(metrics.pessoasCobertas).toBe(6);
    expect(metrics.aguardandoAtivacao).toBe(1);
    expect(metrics.taxasEstimadas).toBeCloseTo(0.99);
    expect(metrics.porPlataforma.map((i) => i.label).sort()).toEqual(["TotalPass", "Wellhub"]);
    expect(metrics.porRegiao.map((i) => i.label).sort()).toEqual(["Nordeste", "Sudeste"]);
  });

  it("identifica teste óbvio", () => {
    expect(isTestRow(row({ nome: "Maria Teste" }))).toBe(true);
    expect(isTestRow(row({ nome: "Maria Silva" }))).toBe(false);
  });
});
