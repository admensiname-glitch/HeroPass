// Backend do Jarvis no ADM (sem visual: layout aguarda especificação do GPT).
export type JarvisStatus = "pendente" | "trabalhando" | "pronto";
export type JarvisAnexoTipo = "imagem" | "audio";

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
  // Anexo enviado por Gabriel (bucket privado jarvis-anexos).
  anexo_path?: string | null;
  anexo_tipo?: JarvisAnexoTipo | null;
  anexo_nome?: string | null;
  anexo_mime?: string | null;
  anexo_tamanho?: number | null;
  // Anexo da resposta do Jarvis (ex.: áudio de retorno).
  resposta_anexo_path?: string | null;
  resposta_anexo_tipo?: JarvisAnexoTipo | null;
  resposta_anexo_nome?: string | null;
  resposta_anexo_mime?: string | null;
  resposta_anexo_tamanho?: number | null;
}

export const JARVIS_STATUS_LABEL: Record<JarvisStatus, string> = {
  pendente: "Na fila",
  trabalhando: "Jarvis trabalhando",
  pronto: "Pronto",
};

// Polling curto enquanto logado: status trabalhando/pronto quase em tempo real.
export const JARVIS_POLL_MS = 5000;

// Bucket PRIVADO no Supabase Storage: só admins logados (RLS) e o Jarvis
// pela chave de serviço. Nunca público; exibição só por URL assinada curta.
export const JARVIS_ANEXO_BUCKET = "jarvis-anexos";
export const JARVIS_ANEXO_MAX_BYTES = 10 * 1024 * 1024;
export const JARVIS_IMAGEM_MIMES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
  "image/heif",
] as const;
export const JARVIS_AUDIO_MIMES = [
  "audio/webm",
  "audio/ogg",
  "audio/mp4",
  "audio/mpeg",
  "audio/wav",
  "audio/x-m4a",
  "audio/aac",
] as const;

export function jarvisAnexoTipo(mime: string): JarvisAnexoTipo | null {
  const base = mime.split(";")[0].trim().toLowerCase();
  if ((JARVIS_IMAGEM_MIMES as readonly string[]).includes(base)) return "imagem";
  if ((JARVIS_AUDIO_MIMES as readonly string[]).includes(base)) return "audio";
  return null;
}

export function validarJarvisAnexo(file: { type: string; size: number }): JarvisAnexoTipo {
  const tipo = jarvisAnexoTipo(file.type);
  if (!tipo) throw new Error("Só imagem ou áudio.");
  if (file.size <= 0) throw new Error("Arquivo vazio.");
  if (file.size > JARVIS_ANEXO_MAX_BYTES) throw new Error("Arquivo maior que 10 MB.");
  return tipo;
}

const EXT_POR_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/heic": "heic",
  "image/heif": "heif",
  "audio/webm": "webm",
  "audio/ogg": "ogg",
  "audio/mp4": "m4a",
  "audio/mpeg": "mp3",
  "audio/wav": "wav",
  "audio/x-m4a": "m4a",
  "audio/aac": "aac",
};

export function jarvisAnexoPath(mime: string, uuid: string): string {
  const ext = EXT_POR_MIME[mime.split(";")[0].trim().toLowerCase()] ?? "bin";
  return `${uuid}.${ext}`;
}

// Payload de envio: o banco força autor/status/resposta via trigger,
// o painel só manda texto + contexto da tela atual (+ anexo já enviado
// ao bucket privado, quando houver).
export function jarvisPayload(mensagem: string, contexto: Record<string, unknown> = {}) {
  const texto = mensagem.trim().slice(0, 4000);
  if (!texto) throw new Error("Mensagem vazia");
  return { mensagem: texto, contexto };
}

/** Resumo visual da fila para o painel mostrar se está sendo feito. */
export function jarvisStatusResumo(mensagens: Pick<JarvisMensagem, "status">[]) {
  return {
    naFila: mensagens.filter((m) => m.status === "pendente").length,
    trabalhando: mensagens.filter((m) => m.status === "trabalhando").length,
    prontos: mensagens.filter((m) => m.status === "pronto").length,
  };
}

/** Progresso visual por etapa: fila -> trabalhando -> pronto. */
export function jarvisProgresso(status: JarvisStatus): number {
  return status === "pronto" ? 100 : status === "trabalhando" ? 66 : 33;
}
