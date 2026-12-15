// Backend do Jarvis no ADM (sem visual: layout aguarda especificação do GPT).
export type JarvisStatus = "pendente" | "trabalhando" | "pronto";

export interface JarvisMensagem {
  id: string;
  parent_id: string | null;
  autor_tipo: "admin" | "jarvis";
  autor_email: string | null;
  mensagem: string;
  status: JarvisStatus;
  prioridade: "normal" | "alta";
  contexto: Record<string, unknown>;
  resposta: string | null;
  tentativas: number;
  iniciado_em: string | null;
  concluido_em: string | null;
  created_at: string;
  updated_at: string;
}

export const JARVIS_STATUS_LABEL: Record<JarvisStatus, string> = {
  pendente: "Na fila",
  trabalhando: "Jarvis trabalhando",
  pronto: "Pronto",
};

// Polling sugerido enquanto a aba estiver aberta (sem realtime por enquanto).
export const JARVIS_POLL_MS = 15000;

// Payload de envio: o banco força autor/status/resposta via trigger,
// o painel só manda texto + contexto da tela atual.
export function jarvisPayload(mensagem: string, contexto: Record<string, unknown> = {}) {
  const texto = mensagem.trim().slice(0, 4000);
  if (!texto) throw new Error("Mensagem vazia");
  return { mensagem: texto, contexto };
}
