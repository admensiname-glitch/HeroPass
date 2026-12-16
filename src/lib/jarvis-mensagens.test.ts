import { describe, expect, it } from "vitest";
import { jarvisAnexoPath, jarvisAnexoTipo, jarvisProgresso, jarvisStatusResumo, validarJarvisAnexo } from "./jarvis-mensagens";

describe("anexos do Jarvis ADM", () => {
  it("aceita imagem e áudio, rejeita o resto", () => {
    expect(jarvisAnexoTipo("image/png")).toBe("imagem");
    expect(jarvisAnexoTipo("audio/webm;codecs=opus")).toBe("audio");
    expect(jarvisAnexoTipo("application/pdf")).toBeNull();
    expect(() => validarJarvisAnexo({ type: "application/pdf", size: 10 })).toThrow();
  });
  it("limita tamanho a 10 MB", () => {
    expect(validarJarvisAnexo({ type: "image/jpeg", size: 1024 })).toBe("imagem");
    expect(() => validarJarvisAnexo({ type: "image/jpeg", size: 11 * 1024 * 1024 })).toThrow();
  });
  it("gera caminho com extensão pelo mime", () => {
    expect(jarvisAnexoPath("audio/mp4", "abc")).toBe("abc.m4a");
    expect(jarvisAnexoPath("image/jpeg", "abc")).toBe("abc.jpg");
  });
});

describe("status visual do Jarvis", () => {
  it("resume fila/trabalhando/pronto e progresso por etapa", () => {
    expect(jarvisStatusResumo([
      { status: "pendente" }, { status: "trabalhando" },
      { status: "pronto" }, { status: "pronto" },
    ])).toEqual({ naFila: 1, trabalhando: 1, prontos: 2 });
    expect(jarvisProgresso("pendente")).toBe(33);
    expect(jarvisProgresso("trabalhando")).toBe(66);
    expect(jarvisProgresso("pronto")).toBe(100);
  });
});
