import { describe, expect, it } from "vitest";
import {
  matchesVapidApplicationServerKey,
  vapidApplicationServerKey,
  vapidKeyConfigurationError,
} from "./vapid";

// P-256 generator point: uncompressed 65-byte public point, base64url encoded.
const VALID_KEY = "BGsX0fLhLEJH-Lzm5WOkQPJ3A32BLeszoPShOUXYmMKWT-NC4v4af5uO5-tKfA-eFivOM1drMV7Oy7ZAaDe_UfU";

describe("vapidApplicationServerKey", () => {
  it.each([
    ["base64url sem padding", VALID_KEY],
    ["base64url com padding", VALID_KEY + "="],
    ["aspas e espaços/quebras ao redor", '  "' + "\n  " + VALID_KEY + "\n  " + '"  '],
  ])("decodifica %s", (_label, value) => {
    const decoded = vapidApplicationServerKey(value);
    expect(decoded).toHaveLength(65);
    expect(decoded[0]).toBe(0x04);
  });

  it.each([
    ["vazia", ""],
    ["só espaços", "   \n  "],
    ["curta", "abc"],
    ["comprimento observado no .env (83 caracteres)", "A".repeat(83)],
    ["prefixo diferente de 0x04", "A".repeat(87)],
    ["caracteres inválidos", VALID_KEY.slice(0, 20) + "*" + VALID_KEY.slice(21)],
    ["tamanho/formato inválido", "AA=="],
  ])("rejeita chave %s sem expor o valor", (_label, value) => {
    expect(() => vapidApplicationServerKey(value)).toThrow();
  });

  it("distingue chave ausente de chave malformada", () => {
    expect(vapidKeyConfigurationError("")).toContain("não configurada");
    expect(vapidKeyConfigurationError("abc")).toContain("malformada");
    expect(vapidKeyConfigurationError(VALID_KEY)).toBe("");
  });

  it("compara a chave atual da assinatura sem aceitar outra chave", () => {
    const expected = vapidApplicationServerKey(VALID_KEY);
    const matching = { options: { applicationServerKey: expected.buffer } } as PushSubscription;
    const different = { options: { applicationServerKey: new Uint8Array(65).buffer } } as PushSubscription;
    expect(matchesVapidApplicationServerKey(matching, expected)).toBe(true);
    expect(matchesVapidApplicationServerKey(different, expected)).toBe(false);
  });
});
