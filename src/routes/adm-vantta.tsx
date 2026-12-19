import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  ChevronDown,
  ChevronUp,
  Check,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  LayoutDashboard,
  LogOut,
  Mail,
  ImagePlus,
  MessageCircle,
  Mic,
  Send,
  Square,
  Sparkles,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Moon,
  Sun,
  Trash2,
  Users,
  X,
  Bell,
  BellOff,
} from "lucide-react";
import {
  brl,
  computeMetrics,
  isTestRow,
  parsePreco,
  regionFromCep,
  ufFromCep,
  type Period,
  type RankItem,
} from "@/lib/adm-metrics";
import type { Gateway } from "@/lib/gateways";
import {
  CONTATO_ORIGEM_LABEL,
  CONTATO_ORIGENS,
  CONTATO_STATUS_LABEL,
  CONTATO_STATUSES,
  contatoWritePayload,
  dddFromPhone,
  normalizeContatoRow,
  formatPhone,
  isValidPhone,
  normalizePhoneDigits,
  regionFromPhone,
  ufFromPhone,
  type Contato,
  type ContatoRowRaw,
  type ContatoSchema,
  type ContatoStatus,
} from "@/lib/contatos";
import {
  JARVIS_ANEXO_BUCKET,
  JARVIS_POLL_MS,
  JARVIS_STATUS_LABEL,
  jarvisAnexoPath,
  jarvisProgresso,
  jarvisStatusResumo,
  jarvisPayload,
  validarJarvisAnexo,
  type JarvisAnexoTipo,
  type JarvisMensagem,
} from "@/lib/jarvis-mensagens";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, VAPID_PUBLIC_KEY } from "@/lib/site-config";
import { matchesVapidApplicationServerKey, vapidApplicationServerKey, vapidKeyConfigurationError } from "@/lib/vapid";

/**
 * Painel administrativo da Vantta Clube (rota escondida, sem link no site).
 * Login OTP por e-mail, allowlist + RLS no Supabase. Nenhum dado antes do login.
 * Venda/faturamento só contam status pagou/ativado; nada aqui aprova pagamento.
 */

const ADMIN_EMAIL = "gabrieldejesuskk@gmail.com";
const ADMIN_EMAILS = [ADMIN_EMAIL, "alemoreira2236@gmail.com"] as const;
const isAdminEmail = (value?: string | null) =>
  !!value && (ADMIN_EMAILS as readonly string[]).includes(value.trim().toLowerCase());
const SESSION_KEY = "vantta-adm-session";
const PLAN_NAMES = ["Individual", "Duplo", "Triplo", "Quarteto", "TotalPass Família"] as const;
const STATUSES = ["novo", "conversando", "pagou", "ativado"] as const;
type Status = (typeof STATUSES)[number];
type Tab = "resumo" | "cadastros" | "contatos" | "gateways" | "jarvis";
type FunnelStage = {
  stage_order: number;
  stage: string;
  sessions: number;
  previous_stage_sessions: number;
  sessions_from_previous_stage: number;
  conversion_from_previous_stage_pct: number | null;
};

const STATUS_LABEL: Record<string, string> = {
  novo: "Novo",
  conversando: "Conversando",
  pagou: "Pagou",
  ativado: "Ativado",
};
// Paleta oficial da logo Vantta: #063344 · #029078 · #0AA676 · #8AC038.
const STATUS_STYLE: Record<string, string> = {
  novo: "bg-[var(--adm-aviso-fundo)] text-[var(--adm-aviso-texto)] ring-amber-200",
  conversando: "bg-[var(--adm-suave-verde)] text-[var(--adm-verde-texto)] ring-[var(--adm-borda)]",
  pagou: "bg-[var(--adm-suave-verde)] text-[var(--adm-verde-texto)] ring-[var(--adm-borda)]",
  ativado: "bg-[var(--adm-suave-verde)] text-[var(--adm-lima-texto)] ring-[var(--adm-borda)]",
};
const CONTATO_STATUS_STYLE: Record<string, string> = {
  comprou: "bg-[var(--adm-suave-verde)] text-[var(--adm-verde-texto)] ring-[var(--adm-borda)]",
  nao_comprou: "bg-[var(--adm-erro-fundo)] text-[var(--adm-erro-texto)] ring-red-200",
  sem_classificacao: "bg-[var(--adm-suave)] text-[var(--adm-texto-2)] ring-[var(--adm-borda)]",
};
const PERIODS: Array<{ id: Period; label: string }> = [
  { id: "hoje", label: "Hoje" },
  { id: "7d", label: "7 dias" },
  { id: "30d", label: "30 dias" },
  { id: "mes", label: "Mês" },
  { id: "tudo", label: "Tudo" },
];

type Cadastro = {
  id: string;
  created_at: string;
  plano: string | null;
  preco: string | null;
  plataforma: string | null;
  pagamento: string | null;
  nome: string | null;
  cpf: string | null;
  email: string | null;
  telefone: string | null;
  cep: string | null;
  status: string | null;
  pago_em?: string | null;
  taxa?: number | string | null;
  valor_total?: number | string | null;
  gateway?: string | null;
};

type Session = { access_token: string; email: string; expires_at?: number };
type GatewayForm = {
  id?: string;
  nome: string;
  provedor: string;
  prioridade: string;
  ativo: boolean;
  status: Gateway["status"];
  taxa: string;
  prefill: boolean; // repassar nome/e-mail/telefone/CPF ao checkout
  prefill_template: string;
  observacao: string;
  links: Record<string, string>;
};

type ContatoForm = {
  id?: string;
  nome: string;
  telefone: string;
  status: ContatoStatus;
  origem: string;
  observacao: string;
};

const emptyContatoForm = (): ContatoForm => ({
  nome: "",
  telefone: "",
  status: "sem_classificacao",
  origem: "whatsapp",
  observacao: "",
});

const emptyGatewayForm = (prioridade = 100): GatewayForm => ({
  nome: "",
  provedor: "outro",
  prioridade: String(prioridade),
  ativo: true,
  status: "online",
  taxa: "0,99",
  prefill: true,
  prefill_template: "",
  observacao: "",
  links: Object.fromEntries(PLAN_NAMES.map((p) => [p, ""])),
});

export const Route = createFileRoute("/adm-vantta")({
  head: () => ({
    meta: [
      { title: "Painel Vantta" },
      { name: "robots", content: "noindex, nofollow, noarchive, nosnippet" },
      { name: "referrer", content: "no-referrer" },
      { name: "theme-color", content: "#063344" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { name: "apple-mobile-web-app-title", content: "Vantta ADM" },
    ],
    links: [
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "https://wiulegwshqyqssnkmlbf.supabase.co/storage/v1/object/public/site-assets/vantta-logo.jpg" },
      { rel: "icon", href: "https://wiulegwshqyqssnkmlbf.supabase.co/storage/v1/object/public/site-assets/vantta-logo.jpg", type: "image/jpeg" },
    ],
  }),
  component: Page,
});

async function authFetch(path: string, init: RequestInit = {}) {
  return fetch(`${SUPABASE_URL}${path}`, {
    ...init,
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
}

function maskCpf(cpf: string | null) {
  if (!cpf) return "—";
  const digits = cpf.replace(/\D/g, "");
  if (digits.length < 2) return "•••";
  return `•••.•••.•••-${digits.slice(-2)}`;
}

// O campo `pagamento` guarda participantes em texto corrido, inclusive CPFs.
// Nunca mostrar CPF de participante sem o toque explícito em "mostrar".
function maskSensitiveText(text: string) {
  return text
    .replace(/\b\d{3}\.\d{3}\.\d{3}-(\d{2})\b/g, "•••.•••.•••-$1")
    .replace(/\b\d{9}(\d{2})\b/g, "•••••••••$1");
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function elapsedLabel(iso: string) {
  const hours = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 3_600_000));
  if (hours < 24) return `há ${hours}h`;
  const days = Math.floor(hours / 24);
  return `há ${days} dia${days === 1 ? "" : "s"}`;
}

function addAnnualTerm(iso: string) {
  const date = new Date(iso);
  date.setFullYear(date.getFullYear() + 1);
  return date;
}

const cardClass =
  "rounded-3xl border border-[var(--adm-borda)] bg-[var(--adm-card)] shadow-[0_10px_36px_var(--adm-sombra)]";
const inputClass =
  "min-h-11 w-full rounded-2xl border border-[var(--adm-borda)] bg-[var(--adm-card)] px-3.5 py-2.5 text-sm text-[var(--adm-texto)] outline-none placeholder:text-[var(--adm-texto-4)] focus:border-[#0AA676] focus:ring-4 focus:ring-[#0AA676]/10";
const labelClass = "block text-xs font-semibold uppercase tracking-[0.12em] text-[var(--adm-texto-3)]";
const primaryBtn =
  "bg-gradient-to-r from-[#029078] to-[#0AA676] text-white shadow-[0_12px_28px_rgba(10,166,118,0.28)] transition hover:brightness-105 disabled:opacity-60";
const chipIdle =
  "border border-[var(--adm-borda)] bg-[var(--adm-card)] text-[var(--adm-texto-2)] transition hover:border-[var(--adm-borda)]";

// Logo oficial enviada por Gabriel (mesmo arquivo usado na home e no favicon).
const VANTTA_LOGO_URL = `${SUPABASE_URL}/storage/v1/object/public/site-assets/vantta-logo.jpg`;

function VanttaLogo({ className = "h-11 w-11" }: { className?: string }) {
  return (
    <img
      src={VANTTA_LOGO_URL}
      alt="Logo oficial Vantta Clube"
      width={56}
      height={56}
      loading="eager"
      decoding="async"
      className={`${className} shrink-0 rounded-2xl bg-[var(--adm-card)] object-contain ring-1 ring-[var(--adm-borda)]`}
    />
  );
}

type AdmTema = "claro" | "escuro";
const TEMA_KEY = "vantta-adm-tema";

function useAdmTema(): [AdmTema, () => void] {
  const [tema, setTema] = useState<AdmTema>("claro");
  useEffect(() => {
    try {
      const salvo = window.localStorage.getItem(TEMA_KEY);
      if (salvo === "escuro" || salvo === "claro") setTema(salvo);
      else if (window.matchMedia("(prefers-color-scheme: dark)").matches) setTema("escuro");
    } catch { /* sem persistência, segue claro */ }
  }, []);
  const alternar = useCallback(() => {
    setTema((atual) => {
      const proximo: AdmTema = atual === "claro" ? "escuro" : "claro";
      try { window.localStorage.setItem(TEMA_KEY, proximo); } catch { /* ignora */ }
      return proximo;
    });
  }, []);
  return [tema, alternar];
}

function TemaToggle({ tema, onToggle }: { tema: AdmTema; onToggle: () => void }) {
  const escuro = tema === "escuro";
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={escuro ? "Usar modo claro" : "Usar modo escuro"}
      aria-pressed={escuro}
      title={escuro ? "Modo claro" : "Modo escuro"}
      className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-[var(--adm-borda)] bg-[var(--adm-card)] text-[var(--adm-texto)] transition hover:border-[#0AA676]"
    >
      {escuro ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

function Page() {
  const [tema, alternarTema] = useAdmTema();
  const [session, setSession] = useState<Session | null>(null);
  const [checking, setChecking] = useState(true);
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [authError, setAuthError] = useState("");
  const [authNotice, setAuthNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const [tab, setTab] = useState<Tab>("resumo");
  const [period, setPeriod] = useState<Period>("30d");
  const [hideTests, setHideTests] = useState(true);
  const [rows, setRows] = useState<Cadastro[]>([]);
  const [gateways, setGateways] = useState<Gateway[]>([]);
  const [gatewaySetupNeeded, setGatewaySetupNeeded] = useState(false);
  const [funnelRows, setFunnelRows] = useState<FunnelStage[]>([]);
  const [funnelLoading, setFunnelLoading] = useState(false);
  const [funnelSetupNeeded, setFunnelSetupNeeded] = useState(false);
  const [funnelError, setFunnelError] = useState("");
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const refreshInFlightRef = useRef(false);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<string>("todos");
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [updating, setUpdating] = useState("");
  const [gatewayForm, setGatewayForm] = useState<GatewayForm | null>(null);
  const [gatewayBusy, setGatewayBusy] = useState(false);
  const [gatewayError, setGatewayError] = useState("");
  const [gatewayNotice, setGatewayNotice] = useState("");
  const [contatos, setContatos] = useState<Contato[]>([]);
  const [contatosSchema, setContatosSchema] = useState<ContatoSchema>("etiqueta");
  const [contatosSetupNeeded, setContatosSetupNeeded] = useState(false);
  const [contatoSearch, setContatoSearch] = useState("");
  const [contatoFilter, setContatoFilter] = useState<string>("todos");
  const [contatoForm, setContatoForm] = useState<ContatoForm | null>(null);
  const [contatoBusy, setContatoBusy] = useState(false);
  const [contatoError, setContatoError] = useState("");
  const [contatoNotice, setContatoNotice] = useState("");
  const [updatingContato, setUpdatingContato] = useState("");
  const [jarvisMensagens, setJarvisMensagens] = useState<JarvisMensagem[]>([]);
  const [jarvisSetupNeeded, setJarvisSetupNeeded] = useState(false);
  const [jarvisTexto, setJarvisTexto] = useState("");
  const [jarvisPrioridade, setJarvisPrioridade] = useState<"normal" | "alta">("normal");
  const [jarvisBusy, setJarvisBusy] = useState(false);
  const [jarvisError, setJarvisError] = useState("");
  const [jarvisNotice, setJarvisNotice] = useState("");
  const [jarvisAnexo, setJarvisAnexo] = useState<{ file: File; tipo: JarvisAnexoTipo; preview: string } | null>(null);
  const [jarvisGravando, setJarvisGravando] = useState(false);
  const [jarvisAnexoUrls, setJarvisAnexoUrls] = useState<Record<string, string>>({});
  const jarvisStatusRef = useRef<Record<string, string>>({});
  const [installPrompt, setInstallPrompt] = useState<{ prompt: () => Promise<void>; userChoice?: Promise<{ outcome: string }> } | null>(null);
  const [appInstalado, setAppInstalado] = useState(false);
  const [pushSupported, setPushSupported] = useState(true);
  const [pushPermission, setPushPermission] = useState<NotificationPermission>("default");
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushMessage, setPushMessage] = useState("");
  const [pushNeedsInstall, setPushNeedsInstall] = useState(false);
  const pushKeyError = useMemo(() => vapidKeyConfigurationError(VAPID_PUBLIC_KEY), []);
  const jarvisFileRef = useRef<HTMLInputElement | null>(null);
  const jarvisRecorderRef = useRef<MediaRecorder | null>(null);
  const jarvisChunksRef = useRef<Blob[]>([]);
  const jarvisStreamRef = useRef<MediaStream | null>(null);
  const pushRegistrationRef = useRef<ServiceWorkerRegistration | null>(null);

  const logout = useCallback(() => {
    const raw = sessionStorage.getItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    if (raw) {
      try {
        const saved = JSON.parse(raw) as Session;
        // Revoga a sessão no servidor, não só apaga do navegador.
        void authFetch("/auth/v1/logout", {
          method: "POST",
          headers: { Authorization: `Bearer ${saved.access_token}` },
        }).catch(() => undefined);
      } catch {
        // Sessão local inválida: nada a revogar.
      }
    }
    setSession(null);
    setRows([]);
    setGateways([]);
    setContatos([]);
    setJarvisMensagens([]);
    setJarvisTexto("");
    setJarvisAnexo((atual) => { if (atual) URL.revokeObjectURL(atual.preview); return null; });
    setJarvisAnexoUrls({});
    jarvisRecorderRef.current?.stop();
    jarvisStreamRef.current?.getTracks().forEach((t) => t.stop());
    setJarvisGravando(false);
    setRevealed({});
    setSearch("");
    setContatoSearch("");
    setCode("");
    setGatewayForm(null);
    setContatoForm(null);
  }, []);

  // Sessão do painel expira por inatividade (30 min), mesmo com a aba aberta.
  useEffect(() => {
    if (!session) return;
    let timer = window.setTimeout(logout, 30 * 60 * 1000);
    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(logout, 30 * 60 * 1000);
    };
    const events = ["pointerdown", "keydown", "touchstart"] as const;
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    return () => {
      window.clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, reset));
    };
  }, [session, logout]);

  const loadGateways = useCallback(async (token: string) => {
    try {
      const res = await authFetch(
        "/rest/v1/vantta_gateways?select=id,nome,provedor,prioridade,ativo,status,taxa,links,prefill,prefill_template,observacao,last_checked_at,last_error,created_at,updated_at&order=prioridade.asc,created_at.asc",
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (!res.ok) {
        // Antes do SQL v2 a tabela não existe: painel funciona e checkout usa fallback Cakto.
        if (res.status === 404) {
          setGatewaySetupNeeded(true);
          return true;
        }
        setGatewayError("Não foi possível atualizar as gateways agora.");
        return false;
      }
      setGateways((await res.json()) as Gateway[]);
      setGatewaySetupNeeded(false);
      setGatewayError("");
      return true;
    } catch {
      // Mantém os dados anteriores se a atualização falhar por rede.
      setGatewayError("Não foi possível atualizar as gateways agora.");
      return false;
    }
  }, []);

  const loadContatos = useCallback(async (token: string) => {
    // Schema real importado: id/nome/telefone/etiqueta/ddd (381 contatos).
    // Schema antigo do painel: status/origem/observacao. Tenta os dois:
    // pedir coluna inexistente (42703) NÃO significa tabela ausente.
    const selects: Array<{ schema: ContatoSchema; cols: string }> = [
      { schema: "etiqueta", cols: "id,nome,telefone,etiqueta,ddd,origem,observacao,created_at,updated_at" },
      { schema: "etiqueta", cols: "id,nome,telefone,etiqueta,ddd,created_at,updated_at" },
      { schema: "status", cols: "id,nome,telefone,status,origem,observacao,created_at,updated_at" },
    ];
    for (const { schema, cols } of selects) {
      try {
        const all: Contato[] = [];
        let offset = 0;
        let ok = true;
        for (;;) {
          const res = await authFetch(
            `/rest/v1/vantta_contatos?select=${cols}&order=nome.asc,created_at.desc&limit=1000&offset=${offset}`,
            { headers: { Authorization: `Bearer ${token}` } },
          );
          if (!res.ok) { ok = false; break; }
          const page = (await res.json()) as ContatoRowRaw[];
          all.push(...page.map(normalizeContatoRow));
          if (page.length < 1000) break;
          offset += page.length;
        }
        if (ok) {
          setContatos(all);
          setContatosSchema(schema);
          setContatosSetupNeeded(false);
          setContatoError("");
          return true;
        }
      } catch { /* tenta o outro schema */ }
    }
    // Não apaga a última lista válida quando a consulta falha.
    setContatosSetupNeeded(true);
    setContatoError("Não foi possível atualizar os contatos agora. A lista anterior foi mantida.");
    return false;
  }, []);

  const loadJarvis = useCallback(async (token: string) => {
    try {
      const baseCols = "id,parent_id,autor_tipo,autor_email,mensagem,status,prioridade,contexto,resposta,tentativas,iniciado_em,concluido_em,created_at,updated_at";
      const anexoCols = ",anexo_path,anexo_tipo,anexo_nome,anexo_mime,anexo_tamanho,resposta_anexo_path,resposta_anexo_tipo,resposta_anexo_nome,resposta_anexo_mime,resposta_anexo_tamanho";
      let res = await authFetch(
        `/rest/v1/vantta_jarvis_mensagens?select=${baseCols}${anexoCols}&order=created_at.asc&limit=200`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (res.status === 400) {
        // SQL de anexos ainda não rodado: painel segue só com texto.
        res = await authFetch(
          `/rest/v1/vantta_jarvis_mensagens?select=${baseCols}&order=created_at.asc&limit=200`,
          { headers: { Authorization: `Bearer ${token}` } },
        );
      }
      if (!res.ok) {
        if (res.status === 404) {
          setJarvisSetupNeeded(true);
          return true;
        }
        setJarvisError("Não foi possível atualizar as mensagens do Jarvis agora.");
        return false;
      }
      const mensagens = (await res.json()) as JarvisMensagem[];
      const antes = jarvisStatusRef.current;
      const concluiu = mensagens.some(
        (m) => m.status === "pronto" && antes[m.id] && antes[m.id] !== "pronto",
      );
      jarvisStatusRef.current = Object.fromEntries(mensagens.map((m) => [m.id, m.status]));
      setJarvisMensagens(mensagens);
      if (concluiu) setJarvisNotice("Pedido concluído pelo Jarvis. Resposta aqui embaixo.");
      setJarvisSetupNeeded(false);
      setJarvisError("");
      return true;
    } catch {
      setJarvisSetupNeeded(true);
      setJarvisError("Não foi possível atualizar as mensagens do Jarvis agora.");
      return false;
    }
  }, []);

  const loadFunnel = useCallback(async (token: string) => {
    setFunnelLoading(true);
    setFunnelError("");
    try {
      const res = await authFetch("/rest/v1/rpc/vantta_funnel_summary", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify({ p_days: 30 }),
      });
      if (!res.ok) {
        const details = await res.text();
        if (res.status === 404 || /vantta_funnel_summary|vantta_funnel_events|schema cache|function.*not found|does not exist/i.test(details)) {
          setFunnelRows([]);
          setFunnelSetupNeeded(true);
          return true;
        }
        throw new Error("Não foi possível carregar os agregados.");
      }
      setFunnelRows((await res.json()) as FunnelStage[]);
      setFunnelSetupNeeded(false);
      return true;
    } catch {
      setFunnelError("Não foi possível carregar o funil agora. Atualize o painel para tentar novamente.");
      return false;
    } finally {
      setFunnelLoading(false);
    }
  }, []);

  const loadRows = useCallback(
    async (token: string) => {
      setLoading(true);
      setLoadError("");
      try {
        const baseCols =
          "id,created_at,plano,preco,plataforma,pagamento,nome,cpf,email,telefone,cep,status";
        const extCols = `${baseCols},pago_em,taxa,valor_total,gateway`;
        const fetchPage = async (cols: string, offset: number) =>
          authFetch(
            `/rest/v1/heropass_cadastros?select=${cols}&order=created_at.desc&limit=1000&offset=${offset}`,
            { headers: { Authorization: `Bearer ${token}` } },
          );

        let cols = extCols;
        let first = await fetchPage(cols, 0);
        if (first.status === 400) {
          // Colunas do SQL v2 ainda não existem.
          cols = baseCols;
          first = await fetchPage(cols, 0);
        }
        if (first.status === 401 || first.status === 403) {
          logout();
          setAuthError("Sessão expirada. Entre de novo.");
          return false;
        }
        if (!first.ok) throw new Error(`HTTP ${first.status}`);
        const all = (await first.json()) as Cadastro[];
        let offset = all.length;
        while (offset > 0 && offset % 1000 === 0) {
          const res = await fetchPage(cols, offset);
          if (!res.ok) break;
          const page = (await res.json()) as Cadastro[];
          all.push(...page);
          if (page.length < 1000) break;
          offset += page.length;
        }
        setRows(all);
        const results = await Promise.all([
          loadGateways(token),
          loadFunnel(token),
          loadContatos(token),
          loadJarvis(token),
        ]);
        if (results.some((result) => result === false)) {
          setLoadError("Alguns dados não puderam ser atualizados. Os dados anteriores foram mantidos quando disponíveis.");
          return false;
        }
        return true;
      } catch {
        setLoadError("Não consegui carregar os dados. Tenta atualizar.");
        return false;
      } finally {
        setLoading(false);
      }
    },
    [loadContatos, loadFunnel, loadGateways, loadJarvis, logout],
  );

  const refreshPanel = useCallback(async () => {
    if (refreshInFlightRef.current || loading || !session) return;
    refreshInFlightRef.current = true;
    setRefreshing(true);
    setLoadError("");
    try {
      const updated = await loadRows(session.access_token);
      if (!updated) {
        setLoadError("Não foi possível atualizar agora. Os dados anteriores foram mantidos quando disponíveis.");
      }
    } catch {
      setLoadError("Não foi possível atualizar agora. Tente novamente em instantes.");
    } finally {
      refreshInFlightRef.current = false;
      setRefreshing(false);
    }
  }, [loadRows, loading, session]);

  useEffect(() => {
    (async () => {
      try {
        const raw = sessionStorage.getItem(SESSION_KEY);
        if (!raw) return;
        const saved = JSON.parse(raw) as Session;
        if (saved.expires_at && saved.expires_at * 1000 <= Date.now()) {
          sessionStorage.removeItem(SESSION_KEY);
          return;
        }
        const res = await authFetch("/auth/v1/user", {
          headers: { Authorization: `Bearer ${saved.access_token}` },
        });
        if (!res.ok) {
          sessionStorage.removeItem(SESSION_KEY);
          return;
        }
        const user = (await res.json()) as { email?: string };
        if (!isAdminEmail(user.email)) {
          sessionStorage.removeItem(SESSION_KEY);
          return;
        }
        setSession({ access_token: saved.access_token, email: user.email ?? saved.email, expires_at: saved.expires_at });
        void loadRows(saved.access_token);
      } catch {
        sessionStorage.removeItem(SESSION_KEY);
      } finally {
        setChecking(false);
      }
    })();
  }, [loadRows]);

  async function callPushApi(token: string, payload: Record<string, unknown>) {
    const response = await fetch(`${SUPABASE_URL}/functions/v1/vantta-adm-push`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => ({})) as { error?: string };
    if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);
    return data;
  }

  useEffect(() => {
    if (!session) return;
    let active = true;
    void (async () => {
      const supported = window.isSecureContext &&
        "serviceWorker" in navigator &&
        "PushManager" in window &&
        "Notification" in window;
      if (!active) return;
      setPushSupported(supported);
      if (!supported) return;
      setPushPermission(Notification.permission);
      const isIos = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      const standalone = window.matchMedia("(display-mode: standalone)").matches ||
        (navigator as { standalone?: boolean }).standalone === true;
      setPushNeedsInstall(isIos && !standalone);
      try {
        const registration = await navigator.serviceWorker.ready;
        if (!active) return;
        pushRegistrationRef.current = registration;
        const subscription = await registration.pushManager.getSubscription();
        if (subscription) {
          if (!pushKeyError) {
            const expectedKey = vapidApplicationServerKey(VAPID_PUBLIC_KEY);
            if (!matchesVapidApplicationServerKey(subscription, expectedKey)) {
              if (active) {
                setPushSubscribed(false);
                setPushMessage("A assinatura deste dispositivo usa uma chave VAPID anterior. Ative novamente para renovar.");
              }
              return;
            }
          }
          try {
            const status = await callPushApi(session.access_token, {
              action: "status",
              endpoint: subscription.endpoint,
            }) as { subscribed?: boolean };
            if (active && !status.subscribed) {
              await subscription.unsubscribe();
              setPushSubscribed(false);
            } else if (active) {
              setPushSubscribed(true);
            }
          } catch {
            if (active) setPushSubscribed(true);
          }
        } else {
          setPushSubscribed(false);
        }
      } catch {
        if (active) setPushMessage("Não consegui verificar a assinatura deste dispositivo.");
      }
    })();
    return () => { active = false; };
  }, [session, pushKeyError]);

  async function enablePush() {
    if (!session || !pushSupported) return;
    setPushBusy(true);
    setPushMessage("");
    let createdSubscription: PushSubscription | null = null;
    try {
      const applicationServerKey = vapidApplicationServerKey(VAPID_PUBLIC_KEY);
      if (pushNeedsInstall) throw new Error("No iPhone/iPad, instale o Vantta ADM na Tela de Início e abra pelo ícone.");
      let permission = Notification.permission;
      if (permission === "default") permission = await Notification.requestPermission();
      setPushPermission(permission);
      if (permission !== "granted") throw new Error("Permissão de notificações não concedida. Verifique as configurações do navegador.");
      const registration = pushRegistrationRef.current ?? await navigator.serviceWorker.ready;
      pushRegistrationRef.current = registration;
      let subscription = await registration.pushManager.getSubscription();
      let cleanupWarning = "";
      if (subscription && !matchesVapidApplicationServerKey(subscription, applicationServerKey)) {
        try {
          await callPushApi(session.access_token, { action: "unsubscribe", endpoint: subscription.endpoint });
        } catch {
          cleanupWarning = " A assinatura antiga foi removida do navegador; se o backend mantiver o endpoint antigo, ele será limpo quando retornar 404/410.";
        }
        await subscription.unsubscribe();
        subscription = null;
        setPushSubscribed(false);
      }
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey,
        });
        createdSubscription = subscription;
      }
      await callPushApi(session.access_token, { action: "subscribe", subscription: subscription.toJSON() });
      setPushSubscribed(true);
      setPushMessage("Notificações ativadas neste dispositivo." + cleanupWarning);
    } catch (error) {
      if (createdSubscription) await createdSubscription.unsubscribe().catch(() => false);
      setPushMessage(error instanceof Error ? error.message : "Não foi possível ativar as notificações.");
    } finally {
      setPushBusy(false);
    }
  }

  async function disablePush() {
    if (!session) return;
    setPushBusy(true);
    setPushMessage("");
    try {
      const registration = pushRegistrationRef.current ?? await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        await callPushApi(session.access_token, { action: "unsubscribe", endpoint: subscription.endpoint });
        await subscription.unsubscribe();
      }
      setPushSubscribed(false);
      setPushMessage("Notificações desativadas neste dispositivo.");
    } catch (error) {
      setPushMessage(error instanceof Error ? error.message : "Não foi possível desativar as notificações.");
    } finally {
      setPushBusy(false);
    }
  }

  async function testPush() {
    if (!session) return;
    setPushBusy(true);
    setPushMessage("");
    try {
      const registration = pushRegistrationRef.current ?? await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (!subscription) throw new Error("Ative as notificações neste dispositivo antes de testar.");
      await callPushApi(session.access_token, { action: "test", endpoint: subscription.endpoint });
      setPushMessage("Notificação de teste enviada somente para este dispositivo.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Não foi possível enviar o teste.";
      if (message === "subscription_expired") {
        const registration = pushRegistrationRef.current;
        const subscription = registration ? await registration.pushManager.getSubscription() : null;
        if (subscription) await subscription.unsubscribe().catch(() => false);
        setPushSubscribed(false);
        setPushMessage("A assinatura expirou. Ative novamente para renovar neste dispositivo.");
      } else {
        setPushMessage(message);
      }
    } finally {
      setPushBusy(false);
    }
  }

  // PWA: service worker só do painel + botão Instalar quando o navegador oferece.
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js?v=5", { scope: "/" }).catch(() => undefined);
    }
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as { standalone?: boolean }).standalone === true;
    setAppInstalado(standalone);
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as unknown as { prompt: () => Promise<void>; userChoice?: Promise<{ outcome: string }> });
    };
    const onInstalled = () => { setAppInstalado(true); setInstallPrompt(null); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  // URLs assinadas (1h) dos anexos privados, só para exibir no painel.
  useEffect(() => {
    if (!session) return;
    const paths = jarvisMensagens
      .flatMap((m) => [m.anexo_path, m.resposta_anexo_path])
      .filter((path): path is string => !!path && !jarvisAnexoUrls[path]);
    if (paths.length === 0) return;
    let cancelado = false;
    void (async () => {
      const novas: Record<string, string> = {};
      for (const path of paths) {
        try {
          const res = await authFetch(`/storage/v1/object/sign/${JARVIS_ANEXO_BUCKET}/${path}`, {
            method: "POST",
            headers: { Authorization: `Bearer ${session.access_token}` },
            body: JSON.stringify({ expiresIn: 3600 }),
          });
          if (!res.ok) continue;
          const data = (await res.json()) as { signedURL?: string };
          if (data.signedURL) novas[path] = `${SUPABASE_URL}/storage/v1${data.signedURL}`;
        } catch { /* anexo sem URL assinada: tenta no próximo polling */ }
      }
      if (!cancelado && Object.keys(novas).length > 0) {
        setJarvisAnexoUrls((atual) => ({ ...atual, ...novas }));
      }
    })();
    return () => { cancelado = true; };
  }, [jarvisMensagens, jarvisAnexoUrls, session]);

  function limparJarvisAnexo() {
    setJarvisAnexo((atual) => { if (atual) URL.revokeObjectURL(atual.preview); return null; });
    if (jarvisFileRef.current) jarvisFileRef.current.value = "";
  }

  function escolherJarvisImagem(file: File | undefined) {
    if (!file) return;
    setJarvisError("");
    try {
      const tipo = validarJarvisAnexo(file);
      if (tipo !== "imagem") throw new Error("Escolhe uma imagem.");
      limparJarvisAnexo();
      setJarvisAnexo({ file, tipo, preview: URL.createObjectURL(file) });
    } catch (err) {
      setJarvisError(err instanceof Error ? err.message : "Imagem inválida.");
    }
  }

  async function alternarGravacaoJarvis() {
    setJarvisError("");
    if (jarvisGravando) {
      jarvisRecorderRef.current?.stop();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      jarvisStreamRef.current = stream;
      const mime = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"]
        .find((m) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m));
      const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      jarvisChunksRef.current = [];
      recorder.ondataavailable = (ev) => { if (ev.data.size > 0) jarvisChunksRef.current.push(ev.data); };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        jarvisStreamRef.current = null;
        setJarvisGravando(false);
        const tipoMime = (recorder.mimeType || mime || "audio/webm").split(";")[0];
        const blob = new Blob(jarvisChunksRef.current, { type: tipoMime });
        const ext = tipoMime === "audio/mp4" ? "m4a" : tipoMime === "audio/ogg" ? "ogg" : "webm";
        const file = new File([blob], `audio-jarvis.${ext}`, { type: tipoMime });
        try {
          validarJarvisAnexo(file);
          limparJarvisAnexo();
          setJarvisAnexo({ file, tipo: "audio", preview: URL.createObjectURL(file) });
        } catch (err) {
          setJarvisError(err instanceof Error ? err.message : "Áudio inválido.");
        }
      };
      jarvisRecorderRef.current = recorder;
      recorder.start();
      setJarvisGravando(true);
    } catch {
      setJarvisError("Não consegui usar o microfone. Confere a permissão do navegador.");
    }
  }

  async function sendJarvis(e: FormEvent) {
    e.preventDefault();
    if (!session || jarvisBusy || jarvisGravando) return;
    if (!jarvisTexto.trim() && !jarvisAnexo) {
      setJarvisError("Escreve o pedido ou anexa imagem/áudio antes de enviar.");
      return;
    }
    setJarvisError("");
    setJarvisNotice("");
    setJarvisBusy(true);
    let anexoPath: string | null = null;
    try {
      const texto = jarvisTexto.trim()
        || (jarvisAnexo?.tipo === "audio" ? "[Áudio anexado]" : "[Imagem anexada]");
      const payload: Record<string, unknown> = {
        ...jarvisPayload(texto, { aba: "jarvis" }),
        prioridade: jarvisPrioridade,
      };
      if (jarvisAnexo) {
        anexoPath = jarvisAnexoPath(jarvisAnexo.file.type, crypto.randomUUID());
        const up = await authFetch(`/storage/v1/object/${JARVIS_ANEXO_BUCKET}/${anexoPath}`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            "Content-Type": jarvisAnexo.file.type,
            "x-upsert": "false",
          },
          body: jarvisAnexo.file,
        });
        if (!up.ok) throw new Error(`upload HTTP ${up.status}`);
        payload.anexo_path = anexoPath;
        payload.anexo_tipo = jarvisAnexo.tipo;
        payload.anexo_nome = jarvisAnexo.file.name.slice(0, 200);
        payload.anexo_mime = jarvisAnexo.file.type.split(";")[0];
        payload.anexo_tamanho = jarvisAnexo.file.size;
      }
      const res = await authFetch("/rest/v1/vantta_jarvis_mensagens", {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}`, Prefer: "return=representation" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setJarvisTexto("");
      limparJarvisAnexo();
      setJarvisPrioridade("normal");
      setJarvisNotice("Pedido na fila. O Jarvis pega na próxima rodada e responde aqui.");
      await loadJarvis(session.access_token);
    } catch {
      // Não deixa arquivo órfão no bucket se a mensagem não entrou.
      if (anexoPath) {
        void authFetch(`/storage/v1/object/${JARVIS_ANEXO_BUCKET}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${session.access_token}` },
          body: JSON.stringify({ prefixes: [anexoPath] }),
        }).catch(() => undefined);
      }
      setJarvisError("Não consegui enviar. Confere se o SQL de anexos do Jarvis já foi rodado.");
    } finally {
      setJarvisBusy(false);
    }
  }

  async function handleAuth(e: FormEvent) {
    e.preventDefault();
    setAuthError("");
    setAuthNotice("");
    const mail = email.trim().toLowerCase();
    if (!isAdminEmail(mail)) {
      setAuthError("Esse e-mail não tem acesso ao painel.");
      return;
    }
    setBusy(true);
    try {
      if (step === "email") {
        const res = await authFetch("/auth/v1/otp", {
          method: "POST",
          body: JSON.stringify({ email: mail, create_user: true }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          msg?: string;
          message?: string;
          error_description?: string;
        };
        if (!res.ok) {
          setAuthError(
            data.msg ||
              data.message ||
              data.error_description ||
              "Não consegui enviar o código. Tenta de novo em 1 minuto.",
          );
          return;
        }
        setStep("code");
        setAuthNotice("Código enviado para " + mail + ". Digita o código do e-mail aqui.");
        return;
      }
      const token = code.replace(/\D/g, "");
      if (token.length < 6) {
        setAuthError("Digita o código completo que chegou no e-mail.");
        return;
      }
      const res = await authFetch("/auth/v1/verify", {
        method: "POST",
        body: JSON.stringify({ type: "email", email: mail, token }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        access_token?: string;
        expires_in?: number;
        msg?: string;
        message?: string;
        error_description?: string;
      };
      if (!res.ok || !data.access_token) {
        setAuthError(
          data.msg ||
            data.message ||
            data.error_description ||
            "Código inválido ou expirado. Pede um código novo.",
        );
        return;
      }
      const sess: Session = {
        access_token: data.access_token,
        email: mail,
        expires_at: Math.floor(Date.now() / 1000) + (data.expires_in ?? 3600),
      };
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(sess));
      setSession(sess);
      setCode("");
      void loadRows(sess.access_token);
    } catch {
      setAuthError("Falha de conexão. Tenta de novo.");
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(row: Cadastro, status: Status) {
    if (!session) return;
    setUpdating(row.id);
    try {
      const needsPaidAt = (status === "pagou" || status === "ativado") && !row.pago_em;
      const patch = async (payload: Record<string, string>) =>
        authFetch(
          `/rest/v1/heropass_cadastros?id=eq.${encodeURIComponent(row.id)}`,
          {
            method: "PATCH",
            headers: {
              Authorization: `Bearer ${session.access_token}`,
              Prefer: "return=representation",
            },
            body: JSON.stringify(payload),
          },
        );

      let res = await patch({
        status,
        ...(needsPaidAt ? { pago_em: new Date().toISOString() } : {}),
      });
      // Compatibilidade com bancos em que a coluna opcional ainda não foi criada.
      if (!res.ok && needsPaidAt && res.status === 400) {
        res = await patch({ status });
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const updated = (await res.json()) as Cadastro[];
      if (updated.length === 0) {
        setLoadError("Status não alterou: acesso de escrita ainda não liberado no banco.");
        return;
      }
      setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, ...updated[0], status } : r)));
    } catch {
      setLoadError("Não consegui mudar o status. Tenta de novo.");
    } finally {
      setUpdating("");
    }
  }

  async function gatewayRequest(path: string, init: RequestInit) {
    if (!session) throw new Error("sem sessão");
    const res = await authFetch(path, {
      ...init,
      headers: {
        Authorization: `Bearer ${session.access_token}`,
        Prefer: "return=representation",
        ...(init.headers ?? {}),
      },
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { message?: string };
      throw new Error(data.message || `HTTP ${res.status}`);
    }
    return res;
  }

  async function saveGateway(e: FormEvent) {
    e.preventDefault();
    if (!gatewayForm || !session) return;
    setGatewayError("");
    setGatewayNotice("");
    const nome = gatewayForm.nome.trim();
    if (!nome) return setGatewayError("Informe o nome da gateway.");
    const links: Record<string, string> = {};
    for (const plan of PLAN_NAMES) {
      const url = gatewayForm.links[plan]?.trim() ?? "";
      if (url && !url.startsWith("https://")) {
        return setGatewayError(`Link de ${plan} precisa começar com https://`);
      }
      if (url) links[plan] = url;
    }
    if (gatewayForm.ativo && gatewayForm.status === "online" && Object.keys(links).length === 0) {
      return setGatewayError("Gateway ativa/online precisa de pelo menos um link de plano.");
    }
    const payload = {
      nome,
      provedor: gatewayForm.provedor.trim().toLowerCase() || "outro",
      prioridade: Math.max(1, Number(gatewayForm.prioridade) || 100),
      ativo: gatewayForm.ativo,
      status: gatewayForm.status,
      taxa: Math.max(0, parsePreco(gatewayForm.taxa)),
      links,
      // Coluna `prefill` no banco é boolean; template vazio = padrão Cakto.
      prefill: gatewayForm.prefill,
      prefill_template: gatewayForm.prefill ? gatewayForm.prefill_template.trim() : "",
      observacao: gatewayForm.observacao.trim() || null,
      updated_at: new Date().toISOString(),
    };
    const wasInUse = gatewayForm.id ? gateways.find((g) => g.id === gatewayForm.id) : undefined;
    const turningOff =
      wasInUse?.ativo &&
      wasInUse.status === "online" &&
      (!payload.ativo || payload.status !== "online");
    if (
      turningOff &&
      !window.confirm(
        "Esta gateway está em uso. Desativar/mudar o status faz o próximo cliente cair na próxima gateway ativa (ou no fallback Cakto). Continuar?",
      )
    ) {
      return;
    }
    setGatewayBusy(true);
    try {
      if (gatewayForm.id) {
        await gatewayRequest(
          `/rest/v1/vantta_gateways?id=eq.${encodeURIComponent(gatewayForm.id)}`,
          {
            method: "PATCH",
            body: JSON.stringify(payload),
          },
        );
      } else {
        await gatewayRequest("/rest/v1/vantta_gateways", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }
      setGatewayForm(null);
      setGatewayNotice("Gateway salva. O checkout já usa a nova ordem.");
      await loadGateways(session.access_token);
    } catch (err) {
      setGatewayError(
        gatewaySetupNeeded
          ? "Tabela de gateways ainda não criada no banco (SQL v2 pendente)."
          : `Não consegui salvar: ${err instanceof Error ? err.message : "erro"}`,
      );
    } finally {
      setGatewayBusy(false);
    }
  }

  async function patchGateway(gw: Gateway, patch: Partial<Gateway>, confirmText?: string) {
    if (!session) return;
    if (confirmText && !window.confirm(confirmText)) return;
    setGatewayBusy(true);
    setGatewayError("");
    setGatewayNotice("");
    try {
      await gatewayRequest(`/rest/v1/vantta_gateways?id=eq.${encodeURIComponent(gw.id)}`, {
        method: "PATCH",
        body: JSON.stringify({ ...patch, updated_at: new Date().toISOString() }),
      });
      await loadGateways(session.access_token);
    } catch (err) {
      setGatewayError(`Não consegui atualizar: ${err instanceof Error ? err.message : "erro"}`);
    } finally {
      setGatewayBusy(false);
    }
  }

  async function moveGateway(index: number, dir: -1 | 1) {
    const current = gateways[index];
    const other = gateways[index + dir];
    if (!current || !other || !session) return;
    setGatewayBusy(true);
    setGatewayError("");
    try {
      const a = current.prioridade;
      const b = other.prioridade === a ? a + dir : other.prioridade;
      await gatewayRequest(`/rest/v1/vantta_gateways?id=eq.${encodeURIComponent(current.id)}`, {
        method: "PATCH",
        body: JSON.stringify({ prioridade: b, updated_at: new Date().toISOString() }),
      });
      await gatewayRequest(`/rest/v1/vantta_gateways?id=eq.${encodeURIComponent(other.id)}`, {
        method: "PATCH",
        body: JSON.stringify({ prioridade: a, updated_at: new Date().toISOString() }),
      });
      await loadGateways(session.access_token);
    } catch (err) {
      setGatewayError(`Não consegui reordenar: ${err instanceof Error ? err.message : "erro"}`);
    } finally {
      setGatewayBusy(false);
    }
  }

  async function deleteGateway(gw: Gateway) {
    if (!session) return;
    if (!window.confirm(`Excluir a gateway ${gw.nome}? O checkout passa para a próxima ativa.`))
      return;
    setGatewayBusy(true);
    setGatewayError("");
    try {
      await gatewayRequest(`/rest/v1/vantta_gateways?id=eq.${encodeURIComponent(gw.id)}`, {
        method: "DELETE",
      });
      await loadGateways(session.access_token);
    } catch (err) {
      setGatewayError(`Não consegui excluir: ${err instanceof Error ? err.message : "erro"}`);
    } finally {
      setGatewayBusy(false);
    }
  }

  async function saveContato(e: FormEvent) {
    e.preventDefault();
    if (!contatoForm || !session) return;
    setContatoError("");
    setContatoNotice("");
    const nome = contatoForm.nome.trim();
    if (!isValidPhone(contatoForm.telefone)) {
      return setContatoError("Telefone inválido: informe DDD + número.");
    }
    const telefone = normalizePhoneDigits(contatoForm.telefone);
    const duplicate = contatos.find(
      (c) => normalizePhoneDigits(c.telefone) === telefone && c.id !== contatoForm.id,
    );
    if (duplicate) {
      return setContatoError(`Esse número já está salvo${duplicate.nome ? ` como ${duplicate.nome}` : ""}.`);
    }
    const payload = contatoWritePayload(
      { nome, telefone, status: contatoForm.status, origem: contatoForm.origem, observacao: contatoForm.observacao },
      contatosSchema,
    );
    setContatoBusy(true);
    try {
      if (contatoForm.id) {
        await gatewayRequest(`/rest/v1/vantta_contatos?id=eq.${encodeURIComponent(contatoForm.id)}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
      } else {
        await gatewayRequest("/rest/v1/vantta_contatos", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }
      setContatoForm(null);
      setContatoNotice("Contato salvo.");
      await loadContatos(session.access_token);
    } catch (err) {
      setContatoError(
        contatosSetupNeeded
          ? "Não consegui ler a tabela de contatos. Rode o SQL de correção no Supabase."
          : `Não consegui salvar: ${err instanceof Error ? err.message : "erro"}`,
      );
    } finally {
      setContatoBusy(false);
    }
  }

  async function changeContatoStatus(contato: Contato, status: ContatoStatus) {
    if (!session) return;
    setUpdatingContato(contato.id);
    setContatoError("");
    try {
      const res = await gatewayRequest(
        `/rest/v1/vantta_contatos?id=eq.${encodeURIComponent(contato.id)}`,
        {
          method: "PATCH",
          body: JSON.stringify(
            contatosSchema === "etiqueta"
              ? { etiqueta: status, updated_at: new Date().toISOString() }
              : { status, updated_at: new Date().toISOString() },
          ),
        },
      );
      const updated = (await res.json()) as ContatoRowRaw[];
      setContatos((prev) =>
        prev.map((c) =>
          c.id === contato.id
            ? { ...c, ...(updated[0] ? normalizeContatoRow(updated[0]) : {}), status }
            : c,
        ),
      );
    } catch (err) {
      setContatoError(`Não consegui mudar o status: ${err instanceof Error ? err.message : "erro"}`);
    } finally {
      setUpdatingContato("");
    }
  }

  async function deleteContato(contato: Contato) {
    if (!session) return;
    if (!window.confirm(`Excluir o contato ${contato.nome || formatPhone(contato.telefone)}?`)) return;
    setContatoBusy(true);
    setContatoError("");
    try {
      await gatewayRequest(`/rest/v1/vantta_contatos?id=eq.${encodeURIComponent(contato.id)}`, {
        method: "DELETE",
      });
      await loadContatos(session.access_token);
    } catch (err) {
      setContatoError(`Não consegui excluir: ${err instanceof Error ? err.message : "erro"}`);
    } finally {
      setContatoBusy(false);
    }
  }

  const metrics = useMemo(
    () => computeMetrics(rows, period, { hideTests }),
    [rows, period, hideTests],
  );
  const counts = useMemo(() => {
    const visibleRows = hideTests ? rows.filter((r) => !isTestRow(r)) : rows;
    const c: Record<string, number> = { todos: visibleRows.length };
    for (const s of STATUSES) c[s] = visibleRows.filter((r) => (r.status ?? "novo") === s).length;
    return c;
  }, [rows, hideTests]);
  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (hideTests && isTestRow(r)) return false;
      if (filter !== "todos" && (r.status ?? "novo") !== filter) return false;
      if (!q) return true;
      return [r.nome, r.email, r.telefone, r.plano, r.plataforma, r.cep]
        .filter(Boolean)
        .some((v) => (v as string).toLowerCase().includes(q));
    });
  }, [rows, search, filter, hideTests]);

  const operationalRows = useMemo(() => {
    const base = hideTests ? rows.filter((r) => !isTestRow(r)) : rows;
    const activation = base
      .filter((r) => r.status === "pagou")
      .sort((a, b) => new Date(a.pago_em ?? a.created_at).getTime() - new Date(b.pago_em ?? b.created_at).getTime())
      .map((r) => ({ row: r, kind: "ativacao" as const, date: r.pago_em ?? r.created_at }));
    const fresh = base
      .filter((r) => (r.status ?? "novo") === "novo")
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
      .map((r) => ({ row: r, kind: "novo" as const, date: r.created_at }));
    const stale = base
      .filter((r) => r.status === "conversando" && Date.now() - new Date(r.created_at).getTime() >= 24 * 60 * 60 * 1000)
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
      .map((r) => ({ row: r, kind: "retorno" as const, date: r.created_at }));
    const renewals = base
      .filter((r) => r.status === "ativado" && !!r.pago_em)
      .map((r) => ({ row: r, kind: "renovacao" as const, date: addAnnualTerm(r.pago_em!) }))
      .filter((item) => item.date.getTime() <= Date.now() + 7 * 24 * 60 * 60 * 1000)
      .sort((a, b) => a.date.getTime() - b.date.getTime());
    return [...activation, ...fresh, ...stale, ...renewals].slice(0, 6);
  }, [rows, hideTests]);

  const funnelCounts = useMemo(() => {
    const total = counts.todos ?? 0;
    const conversandoOuMais = (counts.conversando ?? 0) + (counts.pagou ?? 0) + (counts.ativado ?? 0);
    const pagouOuMais = (counts.pagou ?? 0) + (counts.ativado ?? 0);
    const ativado = counts.ativado ?? 0;
    return {
      total,
      conversandoOuMais,
      pagouOuMais,
      ativado,
      rateContato: total ? conversandoOuMais / total * 100 : 0,
      ratePago: conversandoOuMais ? pagouOuMais / conversandoOuMais * 100 : 0,
      rateAtivado: pagouOuMais ? ativado / pagouOuMais * 100 : 0,
    };
  }, [counts]);

  const visibleContatos = useMemo(() => {
    const q = contatoSearch.trim().toLowerCase();
    const qDigits = q.replace(/\D/g, "");
    return contatos.filter((c) => {
      if (contatoFilter !== "todos" && (c.status ?? "sem_classificacao") !== contatoFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        c.nome,
        c.origem ? CONTATO_ORIGEM_LABEL[c.origem] ?? c.origem : "",
        c.observacao,
        ufFromPhone(c.telefone),
        regionFromPhone(c.telefone),
        dddFromPhone(c.telefone) ? `ddd ${dddFromPhone(c.telefone)}` : "",
      ]
        .filter(Boolean)
        .some((v) => (v as string).toLowerCase().includes(q));
      return haystack || (!!qDigits && normalizePhoneDigits(c.telefone).includes(qDigits));
    });
  }, [contatos, contatoSearch, contatoFilter]);

  if (checking) {
    return (
      <main data-tema={tema} className="adm-tema adm-tela-fixa flex items-center justify-center bg-[var(--adm-fundo)] px-4 text-[var(--adm-texto)]">
        <p className="text-sm text-[var(--adm-texto-3)]">Carregando painel…</p>
      </main>
    );
  }

  if (!session) {
    return (
      <main data-tema={tema} className="adm-tema adm-tela-fixa relative flex items-center justify-center overflow-hidden bg-[var(--adm-fundo)] px-4 py-6 text-[var(--adm-texto)]">
        <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-[#8AC038]/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -right-20 h-80 w-80 rounded-full bg-[#029078]/10 blur-3xl" />
        <div className="absolute right-4 top-4"><TemaToggle tema={tema} onToggle={alternarTema} /></div>
        <form onSubmit={handleAuth} className={`relative w-full max-w-sm p-6 sm:p-7 ${cardClass}`}>
          <div className="flex items-center gap-3">
            <VanttaLogo className="h-16 w-16" />
            <div>
              <h1 className="text-xl font-bold leading-tight">Painel Vantta</h1>
              <p className="text-xs uppercase tracking-[0.18em] text-[var(--adm-verde-texto)]">Clube · ADM</p>
            </div>
          </div>
          <p className="mt-5 text-sm leading-relaxed text-[var(--adm-texto-2)]">
            {step === "email"
              ? "Receba um código no e-mail para entrar. Sem link, sem senha."
              : "Digite o código que chegou no seu e-mail."}
          </p>
          <label className={`${labelClass} mt-5`} htmlFor="adm-email">
            E-mail
          </label>
          <input
            id="adm-email"
            type="email"
            autoComplete="username"
            placeholder="Seu e-mail de acesso"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={`${inputClass} mt-2`}
            required
          />
          {step === "code" && (
            <>
              <label className={`${labelClass} mt-4`} htmlFor="adm-code">
                Código do e-mail
              </label>
              <input
                id="adm-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="123456"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 10))}
                className={`${inputClass} mt-2 text-center text-xl font-bold tracking-[0.35em]`}
                required
              />
            </>
          )}
          {authError && <p className="mt-3 text-sm font-medium text-[var(--adm-erro-texto)]">{authError}</p>}
          {authNotice && <p className="mt-3 text-sm font-medium text-[var(--adm-verde-texto)]">{authNotice}</p>}
          <button
            type="submit"
            disabled={busy}
            className={`mt-5 min-h-12 w-full rounded-2xl px-4 py-3 text-sm font-black ${primaryBtn}`}
          >
            {busy ? "Aguarde…" : step === "email" ? "Enviar código" : "Entrar com código"}
          </button>
          {step === "code" && (
            <button
              type="button"
              onClick={() => {
                setStep("email");
                setCode("");
                setAuthError("");
                setAuthNotice("");
              }}
              className="mt-3 min-h-11 w-full text-center text-sm font-semibold text-[var(--adm-verde-texto)]"
            >
              Não chegou? Enviar código de novo
            </button>
          )}
        </form>
      </main>
    );
  }

  const wellhub = metrics.porPlataforma.find((i) => i.label === "Wellhub");
  const totalpass = metrics.porPlataforma.find((i) => i.label === "TotalPass");
  const platformTotal = (wellhub?.total ?? 0) + (totalpass?.total ?? 0);
  const activeGateway = gateways.find((g) => g.ativo && g.status === "online");
  const jarvisResumo = jarvisStatusResumo(jarvisMensagens);
  const jarvisAtivos = jarvisResumo.naFila + jarvisResumo.trabalhando;

  return (
    <main data-tema={tema} className="adm-tema box-border min-h-[100dvh] w-full min-w-0 max-w-full bg-[var(--adm-fundo)] text-[var(--adm-texto)]">
      <header className="sticky top-0 z-30 border-b border-[var(--adm-borda)] bg-[var(--adm-header)] backdrop-blur-xl">
        <div className="mx-auto flex w-full min-w-0 max-w-5xl flex-wrap items-center justify-between gap-2 px-3 py-3 sm:gap-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <VanttaLogo className="h-10 w-10 shrink-0 sm:h-11 sm:w-11" />
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold leading-tight sm:text-lg">
                Painel <span className="text-[var(--adm-verde-texto)]">Vantta</span>
              </h1>
              <p className="truncate text-xs text-[var(--adm-texto-3)]">{session.email}</p>
            </div>
          </div>
          <div className="flex max-w-full shrink-0 flex-wrap justify-end gap-1.5 sm:gap-2">
            {installPrompt && !appInstalado && (
              <button
                type="button"
                onClick={() => void (async () => { await installPrompt.prompt(); const r = await installPrompt.userChoice?.catch(() => null); if (r?.outcome === "accepted") { setAppInstalado(true); setInstallPrompt(null); } })()}
                aria-label="Instalar app" className={`flex min-h-11 items-center gap-2 rounded-2xl px-3 text-sm font-black ${primaryBtn}`}
              >
                <Download size={17} /> <span className="hidden sm:inline">Instalar app</span>
              </button>
            )}
            <TemaToggle tema={tema} onToggle={alternarTema} />
            <button
              type="button"
              aria-label={refreshing ? "Atualizando dados" : "Atualizar dados"}
              aria-busy={refreshing || loading}
              disabled={refreshing || loading}
              onClick={() => void refreshPanel()}
              className="flex h-11 min-w-11 items-center justify-center gap-2 rounded-2xl border border-[var(--adm-borda)] bg-[var(--adm-card)] px-2 text-sm font-bold text-[var(--adm-texto)] disabled:cursor-wait disabled:opacity-60 sm:px-3"
            >
              <RefreshCw size={18} className={refreshing || loading ? "animate-spin" : ""} />
              <span className="hidden sm:inline">{refreshing || loading ? "Atualizando…" : "Atualizar"}</span>
            </button>
            <button
              type="button"
              aria-label="Sair"
              onClick={logout}
              className="grid h-11 w-11 place-items-center rounded-2xl bg-[var(--adm-forte)] text-white"
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </header>

      <div className="adm-feedback-fixed">
        {(authNotice || gatewayNotice || contatoNotice || jarvisNotice || pushMessage) && (
          <p role="status" aria-live="polite" aria-atomic="true">{authNotice || gatewayNotice || contatoNotice || jarvisNotice || pushMessage}</p>
        )}
        {(authError || gatewayError || contatoError || jarvisError || loadError || funnelError) && (
          <p role="alert" aria-live="assertive" aria-atomic="true">{authError || gatewayError || contatoError || jarvisError || loadError || funnelError}</p>
        )}
      </div>
      <div className="adm-conteudo mx-auto box-border w-full min-w-0 max-w-5xl px-4 pb-32 pt-5 sm:px-6 sm:pt-7">
        {!(pushPermission === "granted" && pushSubscribed) && (
          <section aria-label="Notificações do ADM" className={`${cardClass} mb-4 p-4 sm:p-5`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[var(--adm-suave-verde)] text-[var(--adm-verde-texto)]">
                {pushSubscribed ? <Bell size={20} /> : <BellOff size={20} />}
              </span>
              <div className="min-w-0">
                <h2 className="font-bold">Notificações do ADM</h2>
                <p className="mt-1 text-xs text-[var(--adm-texto-3)]">
                  {pushKeyError ? pushKeyError : !pushSupported ? "Não suportadas neste navegador" : pushSubscribed ? "Assinatura ativa · permissão concedida" : pushPermission === "denied" ? "Permissão bloqueada no navegador" : pushPermission === "granted" ? "Permissão concedida · assinatura inativa" : "Permissão não solicitada · assinatura inativa"}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {!pushSubscribed ? (
                <button type="button" onClick={() => void enablePush()} disabled={pushBusy || !pushSupported || !!pushKeyError || pushNeedsInstall || pushPermission === "denied"} className={`min-h-10 rounded-xl px-3 text-xs font-bold ${primaryBtn}`}>
                  {pushBusy ? "Aguarde…" : "Ativar neste dispositivo"}
                </button>
              ) : (
                <>
                  <button type="button" onClick={() => void testPush()} disabled={pushBusy} className="min-h-10 rounded-xl border border-[var(--adm-borda)] bg-[var(--adm-card)] px-3 text-xs font-bold text-[var(--adm-texto)] disabled:opacity-60">
                    Enviar teste
                  </button>
                  <button type="button" onClick={() => void disablePush()} disabled={pushBusy} className="min-h-10 rounded-xl border border-[var(--adm-borda)] bg-[var(--adm-card)] px-3 text-xs font-bold text-[var(--adm-texto)] disabled:opacity-60">
                    Desativar
                  </button>
                </>
              )}
            </div>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-[var(--adm-texto-3)]">
            Você recebe avisos de novos cadastros e pagamentos confirmados. Nenhum CPF, e-mail ou telefone aparece na notificação.
            {!pushSupported ? " Este navegador/dispositivo não oferece Web Push ou não está em contexto HTTPS." : ""}
            {pushNeedsInstall ? " No iPhone/iPad, instale o PWA na Tela de Início e abra pelo ícone para ativar." : ""}
            
            {pushPermission === "denied" ? " Libere a permissão nas configurações do navegador para ativar novamente." : ""}
          </p>
          {pushKeyError && <p role="alert" className="mt-2 text-xs font-semibold text-[var(--adm-erro-texto)]">{pushKeyError}</p>}
          {pushMessage && <p role="status" className="mt-2 text-xs font-semibold text-[var(--adm-verde-texto)]">{pushMessage}</p>}
          </section>
        )}
        {loadError && (
          <div role="alert" aria-live="assertive" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--adm-erro-borda)] bg-[var(--adm-erro-fundo)] p-4 text-sm text-[var(--adm-erro-texto)]">
            <span>{loadError}</span>
            <button type="button" onClick={() => void refreshPanel()} disabled={refreshing || loading} className="min-h-11 rounded-xl border border-[var(--adm-erro-borda)] px-4 font-bold disabled:opacity-60">
              {refreshing || loading ? "Tentando novamente…" : "Tentar novamente"}
            </button>
          </div>
        )}
        {loading && rows.length === 0 && (
          <p className="mb-4 text-sm text-[var(--adm-texto-3)]">Carregando dados…</p>
        )}

        {tab === "resumo" && (
          <section aria-label="Resumo">
            <div className="flex max-w-full gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {PERIODS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPeriod(p.id)}
                  className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-bold ${
                    period === p.id ? "bg-[var(--adm-forte)] text-white" : chipIdle
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="relative mt-4 overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#063344] via-[#029078] to-[#0AA676] p-5 text-white shadow-[0_24px_60px_rgba(2,144,120,0.30)] sm:p-7">
              <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#8AC038]/30 blur-3xl" />
              <p className="relative text-xs font-bold uppercase tracking-[0.2em] text-[#CDEEDD]">
                Faturamento do período
              </p>
              <p className="relative mt-2 text-4xl font-black tabular-nums tracking-tight sm:text-6xl">
                {brl(metrics.faturamento)}
              </p>
              <p className="relative mt-3 text-sm text-white/85">
                {metrics.vendas} {metrics.vendas === 1 ? "conta vendida" : "contas vendidas"} ·
                ticket médio {brl(metrics.ticketMedio)}
              </p>
              {metrics.vendas === 0 && (
                <p className="relative mt-4 rounded-2xl bg-[var(--adm-card)]/10 p-3 text-sm text-white/90">
                  Sem venda confirmada no período.
                </p>
              )}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <Kpi label="Cadastros" value={String(metrics.cadastros)} hint="no período" />
              <Kpi
                label="Aguardando ativação"
                value={String(metrics.aguardandoAtivacao)}
                hint="pagou, falta ativar"
                highlight={metrics.aguardandoAtivacao > 0}
              />
            </div>

            <div className={`${cardClass} mt-4 p-5`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-bold">Funil do site</h2>
                  <p className="mt-1 text-xs text-[var(--adm-texto-3)]">Sessões por etapa · últimos 30 dias</p>
                </div>
                {funnelLoading && <span className="text-xs text-[var(--adm-texto-3)]">Atualizando…</span>}
              </div>
              {funnelSetupNeeded ? (
                <p className="mt-3 rounded-2xl border border-[var(--adm-aviso-borda)] bg-[var(--adm-aviso-fundo)] p-3 text-sm text-[var(--adm-aviso-texto)]">
                  Visão do funil indisponível. Execute o SQL <strong>supabase/vantta-funnel-analytics.sql</strong> no Supabase para habilitar os dados agregados.
                </p>
              ) : funnelError ? (
                <p className="mt-3 text-sm text-[var(--adm-erro-texto)]">{funnelError}</p>
              ) : funnelRows.length === 0 && !funnelLoading ? (
                <p className="mt-3 text-sm text-[var(--adm-texto-3)]">Ainda não há sessões registradas no período.</p>
              ) : (
                <div className="mt-4 grid gap-3">
                  {[...funnelRows].sort((a, b) => a.stage_order - b.stage_order).map((stage) => (
                    <div key={stage.stage_order} className="rounded-2xl bg-[var(--adm-suave)] p-3">
                      <div className="flex items-center justify-between gap-3">
                        <span className="min-w-0 text-sm font-semibold">{stage.stage}</span>
                        <strong className="shrink-0 tabular-nums">{Number(stage.sessions).toLocaleString("pt-BR")}</strong>
                      </div>
                      {stage.stage_order > 1 && (
                        <p className="mt-1 text-xs text-[var(--adm-texto-3)]">
                          Conversão da etapa anterior: {stage.conversion_from_previous_stage_pct == null ? "—" : `${Number(stage.conversion_from_previous_stage_pct).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`}
                          {" · "}{Number(stage.sessions_from_previous_stage).toLocaleString("pt-BR")} sessões avançaram
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className={`${cardClass} mt-4 p-5`}>
              <div className="flex items-end justify-between gap-3">
                <div>
                  <h2 className="font-bold">Wellhub × TotalPass</h2>
                  <p className="text-xs text-[var(--adm-texto-3)]">Vendas confirmadas</p>
                </div>
                <p className="text-sm font-bold tabular-nums">{platformTotal} vendas</p>
              </div>
              <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-[var(--adm-suave)]">
                <div
                  className="bg-[var(--adm-forte)]"
                  style={{
                    width: platformTotal
                      ? `${((wellhub?.total ?? 0) / platformTotal) * 100}%`
                      : "50%",
                  }}
                />
                <div className="flex-1 bg-[#8AC038]" />
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                <p>
                  <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-[var(--adm-forte)]" />
                  Wellhub
                  <strong className="block tabular-nums">
                    {wellhub?.total ?? 0} vendas
                  </strong>
                </p>
                <p className="text-right">
                  <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-[#8AC038]" />
                  TotalPass
                  <strong className="block tabular-nums">
                    {totalpass?.total ?? 0} vendas
                  </strong>
                </p>
              </div>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <RankCard
                title="Plano mais vendido"
                items={metrics.porPlano}
                empty="Sem venda no período."
              />
              <RankCard
                title="Região que mais compra"
                items={metrics.porRegiao}
                empty="Sem venda com CEP no período."
              />
            </div>

          </section>
        )}

        {tab === "cadastros" && (
          <section aria-label="Cadastros">
            <div className="flex items-end justify-between gap-3">
              <div>
                <h2 className="text-2xl font-black">Cadastros</h2>
                <p className="text-sm text-[var(--adm-texto-3)]">Novo → conversando → pagou → ativado</p>
              </div>
              <button
                type="button"
                onClick={() => setHideTests((v) => !v)}
                className={`min-h-11 shrink-0 rounded-full px-3 text-xs font-bold ${chipIdle}`}
              >
                Testes {hideTests ? "ocultos" : "visíveis"}
              </button>
            </div>

            <div className={`${cardClass} mt-4 p-4`}>
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="font-bold">Funil de cadastros</h3>
                  <p className="mt-1 text-xs text-[var(--adm-texto-3)]">Retrato dos status atuais, não volume histórico por etapa.</p>
                </div>
                <span className="text-xs font-semibold text-[var(--adm-texto-3)]">{funnelCounts.total} no total</span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {([
                  { label: "Total", value: funnelCounts.total, rate: "100%" },
                  { label: "Conversando ou além", value: funnelCounts.conversandoOuMais, rate: `${funnelCounts.rateContato.toFixed(1)}% do total` },
                  { label: "Pagou ou além", value: funnelCounts.pagouOuMais, rate: `${funnelCounts.ratePago.toFixed(1)}% da etapa anterior` },
                  { label: "Ativados", value: funnelCounts.ativado, rate: `${funnelCounts.rateAtivado.toFixed(1)}% da etapa anterior` },
                ]).map((stage) => (
                  <div key={stage.label} className="min-w-0 rounded-2xl bg-[var(--adm-suave)] p-3">
                    <span className="block text-[10px] font-bold uppercase leading-snug tracking-wide text-[var(--adm-texto-3)]">{stage.label}</span>
                    <strong className="mt-1 block text-2xl tabular-nums">{stage.value}</strong>
                    <span className="mt-1 block text-[10px] leading-snug text-[var(--adm-texto-3)]">{stage.rate}</span>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[var(--adm-texto-3)]">
                {STATUSES.map((status) => (
                  <button key={status} type="button" onClick={() => { setFilter(status); setSearch(""); }} className="font-semibold hover:text-[var(--adm-verde-texto)]">
                    {STATUS_LABEL[status]}: {counts[status] ?? 0}
                  </button>
                ))}
              </div>
            </div>

            <div className={`${cardClass} mt-3 p-4`}>
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-bold">Ações de hoje</h3>
                  <p className="mt-1 text-xs text-[var(--adm-texto-3)]">Ativações primeiro, depois contatos parados e renovações.</p>
                </div>
                <span className="shrink-0 rounded-full bg-[var(--adm-suave)] px-2.5 py-1 text-xs font-bold tabular-nums">{operationalRows.length}</span>
              </div>
              {operationalRows.length === 0 ? (
                <p className="mt-3 rounded-xl bg-[var(--adm-suave)] p-3 text-sm text-[var(--adm-texto-2)]">
                  Tudo em dia por aqui. Não há ativações, contatos prioritários ou renovações próximas.
                </p>
              ) : (
                <div className="mt-3 divide-y divide-[var(--adm-borda)]">
                  {operationalRows.some((item) => item.kind === "ativacao") && (
                    <p className="pb-2 text-[11px] font-bold uppercase tracking-wide text-[var(--adm-verde-texto)]">
                      Fila de ativações · {counts.pagou ?? 0} aguardando
                    </p>
                  )}
                  {operationalRows.map(({ row: item, kind, date }) => {
                    const digits = (item.telefone ?? "").replace(/\D/g, "");
                    const phone = digits ? (digits.length <= 11 ? `55${digits}` : digits) : "";
                    const actionDate = date instanceof Date ? date : new Date(date);
                    const actionDateIso = actionDate.toISOString();
                    const message = kind === "renovacao"
                      ? `Olá, ${item.nome || "tudo bem"}! Sua associação anual Vantta está próxima do vencimento. Podemos ajudar com a renovação? 😊`
                      : kind === "ativacao"
                        ? `Olá, ${item.nome || "tudo bem"}! Recebemos a confirmação do seu pagamento e estamos cuidando da ativação. 😊`
                        : `Olá, ${item.nome || "tudo bem"}! Passando para saber se ficou alguma dúvida sobre sua contratação na Vantta. Se precisar de ajuda, estou à disposição. 😊`;
                    const whatsapp = phone ? `https://wa.me/${phone}?text=${encodeURIComponent(message)}` : "";
                    const reason = kind === "ativacao"
                      ? `Aguardando ativação · ${elapsedLabel(actionDateIso)}${item.pago_em ? "" : " (data do cadastro; sem pago_em)"}`
                      : kind === "novo"
                        ? `Sem primeiro contato · ${elapsedLabel(actionDateIso)}`
                        : kind === "retorno"
                          ? `Cadastro ${elapsedLabel(actionDateIso)} (sem data de última movimentação)`
                          : `Renovação ${actionDate.getTime() < Date.now() ? "vencida" : "em breve"} · ${actionDate.toLocaleDateString("pt-BR")}`;
                    const actionLabel = kind === "ativacao" ? "Ativar" : kind === "novo" ? "Iniciar contato" : "";
                    return (
                      <div key={`${kind}-${item.id}`} className="flex min-w-0 items-center gap-2 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold">{item.nome || "Sem nome"}</p>
                          <p className="mt-0.5 text-xs leading-snug text-[var(--adm-texto-3)]">{reason}</p>
                        </div>
                        {actionLabel && (
                          <button
                            type="button"
                            disabled={updating === item.id}
                            onClick={() => void changeStatus(item, kind === "ativacao" ? "ativado" : "conversando")}
                            className="min-h-9 shrink-0 rounded-xl bg-[var(--adm-suave-verde)] px-3 text-xs font-bold text-[var(--adm-verde-texto)] disabled:opacity-50"
                          >
                            {updating === item.id ? "Salvando…" : actionLabel}
                          </button>
                        )}
                        {whatsapp && (
                          <a href={whatsapp} target="_blank" rel="noreferrer" aria-label={`Chamar ${item.nome || "cliente"} no WhatsApp`} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#0AA676] text-white">
                            <MessageCircle size={16} />
                          </a>
                        )}
                        {item.email && (
                          <a href={`mailto:${item.email}`} aria-label={`Enviar e-mail para ${item.nome || "cliente"}`} className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${chipIdle}`}>
                            <Mail size={16} />
                          </a>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
              <p className="mt-3 text-[11px] leading-relaxed text-[var(--adm-texto-3)]">
                Renovação calculada como associação anual a partir de pago_em. Sem essa data, o painel não inventa vencimento.
              </p>
            </div>

            <div className="relative mt-4">
              <Search
                size={18}
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--adm-texto-4)]"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar cadastro"
                className={`${inputClass} pl-11`}
              />
            </div>

            <div className="mt-3 flex max-w-full gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {["todos", ...STATUSES].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setFilter(s)}
                  className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-bold ${
                    filter === s ? "bg-[var(--adm-forte)] text-white" : chipIdle
                  }`}
                >
                  {s === "todos" ? "Todos" : STATUS_LABEL[s]} · {counts[s] ?? 0}
                </button>
              ))}
            </div>

            <p className="mt-3 rounded-2xl border border-[var(--adm-aviso-borda)] bg-[var(--adm-aviso-fundo)] p-3 text-xs leading-relaxed text-[var(--adm-aviso-texto)]">
              Pagou só com confirmação da gateway ou sua. Conta primeiro somente TotalPass.
            </p>

            {!loading && rows.length === 0 && (
              <p className={`${cardClass} mt-4 p-5 text-sm text-[var(--adm-texto-2)]`}>
                Nenhum cadastro visível ainda.
              </p>
            )}

            <div className="mt-4 grid gap-3">
              {visible.map((r) => {
                const status = r.status ?? "novo";
                const phoneDigits = (r.telefone ?? "").replace(/\D/g, "");
                const waMessage = `Olá, ${r.nome || "tudo bem"}! Passando para saber se ficou alguma dúvida sobre sua contratação na Vantta. Se precisar de ajuda, estou à disposição. 😊`;
                const wa = phoneDigits
                  ? `https://wa.me/${phoneDigits.length <= 11 ? "55" + phoneDigits : phoneDigits}?text=${encodeURIComponent(waMessage)}`
                  : "";
                const uf = ufFromCep(r.cep);
                const region = regionFromCep(r.cep);
                return (
                  <article key={r.id} className={`${cardClass} p-4 sm:p-5`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="truncate font-bold">{r.nome || "Sem nome"}</h3>
                        <p className="mt-1 text-xs text-[var(--adm-texto-3)]">
                          {formatDate(r.created_at)}
                          {uf ? ` · ${uf}` : ""}
                          {region ? ` · ${region}` : ""}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-black ring-1 ${STATUS_STYLE[status] ?? "bg-[var(--adm-suave)] text-[var(--adm-texto)] ring-[var(--adm-borda)]"}`}
                      >
                        {STATUS_LABEL[status] ?? status}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
                      <span className="rounded-full bg-[var(--adm-suave)] px-2.5 py-1 text-[var(--adm-texto-2)]">
                        {r.plataforma || "—"}
                      </span>
                      <span className="rounded-full bg-[var(--adm-suave)] px-2.5 py-1 text-[var(--adm-texto-2)]">
                        {r.plano || "—"}
                      </span>
                      <span className="rounded-full bg-[var(--adm-suave-verde)] px-2.5 py-1 text-[var(--adm-verde-texto)]">
                        {brl(parsePreco(r.preco))}
                      </span>
                      {r.gateway && (
                        <span className="rounded-full bg-[var(--adm-suave)] px-2.5 py-1 text-[var(--adm-texto-2)]">
                          {r.gateway}
                        </span>
                      )}
                    </div>

                    <p className="mt-3 break-all text-sm text-[var(--adm-texto-2)]">
                      {r.email || "Sem e-mail"}
                      {r.telefone ? ` · ${r.telefone}` : ""}
                    </p>
                    <details className="mt-3 rounded-2xl bg-[var(--adm-fundo)] p-3 text-sm text-[var(--adm-texto-2)]">
                      <summary className="min-h-8 cursor-pointer text-xs font-bold uppercase tracking-wide text-[var(--adm-texto-3)]">
                        Dados do cadastro
                      </summary>
                      <div className="mt-2 grid gap-2">
                      <div>
                        CPF: {revealed[r.id] ? r.cpf || "—" : maskCpf(r.cpf)}{" "}
                        {r.cpf && (
                          <button
                            type="button"
                            className="ml-1 inline-flex min-h-8 items-center gap-1 font-bold text-[var(--adm-verde-texto)]"
                            onClick={() => setRevealed((p) => ({ ...p, [r.id]: !p[r.id] }))}
                          >
                            {revealed[r.id] ? <EyeOff size={14} /> : <Eye size={14} />}
                            {revealed[r.id] ? "ocultar" : "mostrar"}
                          </button>
                        )}
                      </div>
                      <div>CEP: {r.cep || "—"}</div>
                      {r.pagamento && (
                        <p className="break-words text-xs leading-relaxed">
                          {revealed[r.id] ? r.pagamento : maskSensitiveText(r.pagamento)}
                        </p>
                      )}
                      </div>
                    </details>

                    <div className="mt-4 flex min-w-0 flex-wrap gap-1.5">
                      {STATUSES.map((nextStatus) => (
                        <button
                          key={nextStatus}
                          type="button"
                          disabled={updating === r.id || status === nextStatus}
                          aria-pressed={status === nextStatus}
                          onClick={() => void changeStatus(r, nextStatus)}
                          className={`min-h-9 rounded-full border px-3 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-60 ${status === nextStatus ? "border-[#0AA676] bg-[var(--adm-suave-verde)] text-[var(--adm-verde-texto)]" : chipIdle}`}
                        >
                          {STATUS_LABEL[nextStatus]}
                        </button>
                      ))}
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      {wa ? (
                        <a
                          href={wa}
                          target="_blank"
                          rel="noreferrer"
                          aria-label="Chamar no WhatsApp"
                          className="grid h-11 w-11 place-items-center rounded-2xl bg-[#0AA676] text-white"
                        >
                          <MessageCircle size={19} />
                        </a>
                      ) : (
                        <span className="h-11 w-11" />
                      )}
                      {r.email ? (
                        <a
                          href={`mailto:${r.email}`}
                          aria-label="Enviar e-mail"
                          className="grid h-11 w-11 place-items-center rounded-2xl border border-[var(--adm-borda)] bg-[var(--adm-card)] text-[var(--adm-texto)]"
                        >
                          <Mail size={19} />
                        </a>
                      ) : (
                        <span className="h-11 w-11" />
                      )}
                    </div>
                    {updating === r.id && (
                      <p className="mt-2 text-xs text-[var(--adm-texto-3)]">Salvando status…</p>
                    )}
                  </article>
                );
              })}
            </div>

            {!loading && rows.length > 0 && visible.length === 0 && (
              <p className="mt-5 text-sm text-[var(--adm-texto-3)]">Nada encontrado nesse filtro/busca.</p>
            )}
          </section>
        )}

        {tab === "contatos" && (
          <section aria-label="Contatos" className="box-border w-full min-w-0 max-w-full">
            <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="break-words text-2xl font-black">Contatos</h2>
                <p className="mt-1 max-w-xl break-words text-sm leading-relaxed text-[var(--adm-texto-3)] [overflow-wrap:anywhere]">
                  Quem comprou, quem não comprou e de onde vem cada número.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setContatoForm(emptyContatoForm())}
                className={`flex min-h-11 shrink-0 items-center gap-2 rounded-2xl px-3 text-sm font-black ${primaryBtn}`}
              >
                <Plus size={17} /> Novo
              </button>
            </div>

            {contatosSetupNeeded && (
              <p className="mt-4 rounded-2xl border border-[var(--adm-aviso-borda)] bg-[var(--adm-aviso-fundo)] p-4 text-sm leading-relaxed text-[var(--adm-aviso-texto)]">
                Não consegui ler os contatos do banco. Rode o SQL{" "}
                <code className="font-bold">supabase/painel-adm-contatos-fix.sql</code> no Supabase
                para liberar esta aba.
              </p>
            )}
            {contatoError && (
              <p className="mt-3 rounded-2xl border border-[var(--adm-erro-borda)] bg-[var(--adm-erro-fundo)] p-4 text-sm text-[var(--adm-erro-texto)]">
                {contatoError}
              </p>
            )}
            {contatoNotice && (
              <p className="mt-3 rounded-2xl border border-[var(--adm-borda)] bg-[var(--adm-suave-verde)] p-4 text-sm text-[var(--adm-verde-texto)]">
                {contatoNotice}
              </p>
            )}

            <div className="mt-4 flex w-full min-w-0 max-w-full flex-col gap-2 sm:flex-row">
              <div className="relative min-w-0 flex-1">
                <Search
                  size={18}
                  className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--adm-texto-4)]"
                />
                <input
                  type="search"
                  value={contatoSearch}
                  onChange={(e) => setContatoSearch(e.target.value)}
                  placeholder="Buscar contato"
                  className={`${inputClass} pl-11`}
                />
              </div>
              <select
                aria-label="Filtrar contatos por status"
                value={contatoFilter}
                onChange={(e) => setContatoFilter(e.target.value)}
                className={`${inputClass} w-full min-w-0 max-w-full sm:w-52`}
              >
                <option value="todos">Todos os status</option>
                {CONTATO_STATUSES.map((status) => (
                  <option key={status} value={status}>{CONTATO_STATUS_LABEL[status]}</option>
                ))}
              </select>
            </div>

            {contatoForm && (
              <form onSubmit={saveContato} className={`${cardClass} mt-4 p-4 sm:p-5`}>
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-black">
                    {contatoForm.id ? "Editar contato" : "Novo contato"}
                  </h3>
                  <button
                    type="button"
                    aria-label="Fechar formulário"
                    onClick={() => setContatoForm(null)}
                    className="grid h-11 w-11 place-items-center rounded-2xl border border-[var(--adm-borda)] bg-[var(--adm-card)] text-[var(--adm-texto)]"
                  >
                    <X size={18} />
                  </button>
                </div>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <Field label="Nome">
                    <input
                      className={inputClass}
                      value={contatoForm.nome}
                      onChange={(e) => setContatoForm({ ...contatoForm, nome: e.target.value })}
                      placeholder="Nome do contato"
                    />
                  </Field>
                  <Field label="Telefone (DDD + número)">
                    <input
                      className={inputClass}
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      value={contatoForm.telefone}
                      onChange={(e) =>
                        setContatoForm({ ...contatoForm, telefone: e.target.value })
                      }
                      placeholder="(24) 99999-9999"
                      required
                    />
                  </Field>
                  <Field label="Status">
                    <select
                      className={inputClass}
                      value={contatoForm.status}
                      onChange={(e) =>
                        setContatoForm({ ...contatoForm, status: e.target.value as ContatoStatus })
                      }
                    >
                      {CONTATO_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {CONTATO_STATUS_LABEL[s]}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Origem">
                    <select
                      className={inputClass}
                      value={contatoForm.origem}
                      onChange={(e) => setContatoForm({ ...contatoForm, origem: e.target.value })}
                    >
                      {CONTATO_ORIGENS.map((o) => (
                        <option key={o} value={o}>
                          {CONTATO_ORIGEM_LABEL[o]}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
                <div className="mt-4">
                  <Field label="Observação">
                    <input
                      className={inputClass}
                      value={contatoForm.observacao}
                      onChange={(e) =>
                        setContatoForm({ ...contatoForm, observacao: e.target.value })
                      }
                      placeholder="Opcional"
                    />
                  </Field>
                </div>
                <button
                  type="submit"
                  disabled={contatoBusy}
                  className={`mt-5 min-h-12 w-full rounded-2xl px-4 text-sm font-black ${primaryBtn}`}
                >
                  {contatoBusy ? "Salvando…" : "Salvar contato"}
                </button>
              </form>
            )}

            {!contatosSetupNeeded && contatos.length === 0 && !contatoForm && (
              <p className={`${cardClass} mt-4 p-5 text-sm text-[var(--adm-texto-2)]`}>
                Nenhum contato salvo ainda. Toque em Novo para adicionar o primeiro.
              </p>
            )}

            <div className="mt-4 grid w-full min-w-0 max-w-full gap-3">
              {visibleContatos.map((c) => {
                const status = (c.status ?? "sem_classificacao") as ContatoStatus;
                const ddd = dddFromPhone(c.telefone);
                const uf = ufFromPhone(c.telefone);
                const region = regionFromPhone(c.telefone);
                const wa = `https://wa.me/${normalizePhoneDigits(c.telefone)}`;
                return (
                  <article key={c.id} className={`${cardClass} box-border w-full min-w-0 max-w-full p-4 sm:p-5`}>
                    <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <h3 className="break-words font-bold sm:truncate">{c.nome || "Sem nome"}</h3>
                        <p className="mt-1 break-words text-sm tabular-nums text-[var(--adm-texto-2)] [overflow-wrap:anywhere]">
                          {formatPhone(c.telefone)}
                        </p>
                      </div>
                      <span
                        className={`max-w-full rounded-full px-2.5 py-1 text-xs font-black ring-1 [overflow-wrap:anywhere] ${CONTATO_STATUS_STYLE[status] ?? CONTATO_STATUS_STYLE.sem_classificacao}`}
                      >
                        {CONTATO_STATUS_LABEL[status] ?? status}
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
                      {ddd && (
                        <span className="rounded-full bg-[var(--adm-suave)] px-2.5 py-1 text-[var(--adm-texto-2)]">
                          DDD {ddd}
                          {uf ? ` · ${uf}` : ""}
                          {region ? ` · ${region}` : ""}
                        </span>
                      )}
                    </div>
                    {c.observacao && (
                      <p className="mt-3 min-w-0 break-words text-sm leading-relaxed text-[var(--adm-texto-2)] [overflow-wrap:anywhere]">{c.observacao}</p>
                    )}
                    <div className="mt-4 flex min-w-0 max-w-full flex-wrap items-center gap-2">
                      <label className="sr-only" htmlFor={`contato-status-${c.id}`}>
                        Status do contato
                      </label>
                      <select
                        id={`contato-status-${c.id}`}
                        value={status}
                        disabled={updatingContato === c.id}
                        onChange={(e) =>
                          void changeContatoStatus(c, e.target.value as ContatoStatus)
                        }
                        className="min-h-11 w-full min-w-0 max-w-full flex-[1_1_100%] rounded-2xl border border-[var(--adm-borda)] bg-[var(--adm-card)] px-3 text-sm font-bold text-[var(--adm-texto)] outline-none focus:border-[#0AA676] sm:flex-[1_1_0%]"
                      >
                        {CONTATO_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {CONTATO_STATUS_LABEL[s]}
                          </option>
                        ))}
                      </select>
                      <a
                        href={wa}
                        target="_blank"
                        rel="noreferrer"
                        aria-label="Chamar no WhatsApp"
                        className="grid h-11 w-11 place-items-center rounded-2xl bg-[#0AA676] text-white"
                      >
                        <MessageCircle size={19} />
                      </a>
                      <button
                        type="button"
                        aria-label="Editar contato"
                        onClick={() =>
                          setContatoForm({
                            id: c.id,
                            nome: c.nome ?? "",
                            telefone: formatPhone(c.telefone),
                            status,
                            origem: c.origem ?? "manual",
                            observacao: c.observacao ?? "",
                          })
                        }
                        className="grid h-11 w-11 place-items-center rounded-2xl border border-[var(--adm-borda)] bg-[var(--adm-card)] text-[var(--adm-texto)]"
                      >
                        <Pencil size={17} />
                      </button>
                      <button
                        type="button"
                        aria-label="Excluir contato"
                        disabled={contatoBusy}
                        onClick={() => void deleteContato(c)}
                        className="grid h-11 w-11 place-items-center rounded-2xl border border-[var(--adm-erro-borda)] bg-[var(--adm-erro-fundo)] text-[var(--adm-erro-texto)] disabled:opacity-50"
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                    {updatingContato === c.id && (
                      <p className="mt-2 text-xs text-[var(--adm-texto-3)]">Salvando status…</p>
                    )}
                  </article>
                );
              })}
            </div>

            {contatos.length > 0 && visibleContatos.length === 0 && (
              <p className="mt-5 text-sm text-[var(--adm-texto-3)]">Nada encontrado nesse filtro/busca.</p>
            )}
          </section>
        )}

        {tab === "gateways" && (
          <section aria-label="Gateways">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-2xl font-black">Gateways</h2>
                <p className="mt-1 max-w-xl text-sm leading-relaxed text-[var(--adm-texto-3)]">
                  A primeira ativa e online recebe o checkout. Caiu? Marque offline e a próxima
                  assume.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setGatewayForm(emptyGatewayForm((gateways.at(-1)?.prioridade ?? 0) + 1))
                }
                className={`flex min-h-11 shrink-0 items-center gap-2 rounded-2xl px-3 text-sm font-black ${primaryBtn}`}
              >
                <Plus size={17} /> Nova
              </button>
            </div>

            <div className={`${cardClass} mt-4 p-4 text-sm leading-relaxed text-[var(--adm-texto-2)]`}>
              Em uso agora:{" "}
              <strong className="text-[var(--adm-texto)]">
                {activeGateway ? activeGateway.nome : "fallback Cakto fixo do site"}
              </strong>
              . Chave secreta de gateway não entra aqui — só link público de checkout.
            </div>

            {gatewaySetupNeeded && (
              <p className="mt-3 rounded-2xl border border-[var(--adm-aviso-borda)] bg-[var(--adm-aviso-fundo)] p-4 text-sm leading-relaxed text-[var(--adm-aviso-texto)]">
                Tabela de gateways ainda não criada no banco. O checkout segue no fallback Cakto até
                o SQL do painel v2 ser aplicado.
              </p>
            )}
            {gatewayError && (
              <p className="mt-3 rounded-2xl border border-[var(--adm-erro-borda)] bg-[var(--adm-erro-fundo)] p-4 text-sm text-[var(--adm-erro-texto)]">
                {gatewayError}
              </p>
            )}
            {gatewayNotice && (
              <p className="mt-3 rounded-2xl border border-[var(--adm-borda)] bg-[var(--adm-suave-verde)] p-4 text-sm text-[var(--adm-verde-texto)]">
                {gatewayNotice}
              </p>
            )}

            {gatewayForm && (
              <form onSubmit={saveGateway} className={`${cardClass} mt-4 p-4 sm:p-5`}>
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-black">
                    {gatewayForm.id ? "Editar gateway" : "Nova gateway"}
                  </h3>
                  <button
                    type="button"
                    aria-label="Fechar formulário"
                    onClick={() => setGatewayForm(null)}
                    className="grid h-11 w-11 place-items-center rounded-2xl border border-[var(--adm-borda)] bg-[var(--adm-card)] text-[var(--adm-texto)]"
                  >
                    <X size={18} />
                  </button>
                </div>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <Field label="Nome">
                    <input
                      className={inputClass}
                      value={gatewayForm.nome}
                      onChange={(e) => setGatewayForm({ ...gatewayForm, nome: e.target.value })}
                      placeholder="Ex.: Cakto"
                      required
                    />
                  </Field>
                  <Field label="Provedor">
                    <input
                      className={inputClass}
                      value={gatewayForm.provedor}
                      onChange={(e) => setGatewayForm({ ...gatewayForm, provedor: e.target.value })}
                      placeholder="cakto, outro…"
                    />
                  </Field>
                  <Field label="Prioridade (menor primeiro)">
                    <input
                      className={inputClass}
                      type="number"
                      min={1}
                      value={gatewayForm.prioridade}
                      onChange={(e) =>
                        setGatewayForm({ ...gatewayForm, prioridade: e.target.value })
                      }
                    />
                  </Field>
                  <Field label="Taxa somada ao cliente (R$)">
                    <input
                      className={inputClass}
                      inputMode="decimal"
                      value={gatewayForm.taxa}
                      onChange={(e) => setGatewayForm({ ...gatewayForm, taxa: e.target.value })}
                      placeholder="0,99"
                    />
                  </Field>
                  <Field label="Status">
                    <select
                      className={inputClass}
                      value={gatewayForm.status}
                      onChange={(e) =>
                        setGatewayForm({
                          ...gatewayForm,
                          status: e.target.value as Gateway["status"],
                        })
                      }
                    >
                      <option value="online">Online</option>
                      <option value="offline">Offline</option>
                      <option value="manutencao">Manutenção</option>
                    </select>
                  </Field>
                  <Field label="Repassar dados do cliente">
                    <select
                      className={inputClass}
                      value={gatewayForm.prefill ? "sim" : "nao"}
                      onChange={(e) =>
                        setGatewayForm({
                          ...gatewayForm,
                          prefill: e.target.value === "sim",
                        })
                      }
                    >
                      <option value="sim">Sim (nome/e-mail/telefone/CPF)</option>
                      <option value="nao">Não</option>
                    </select>
                  </Field>
                </div>
                {gatewayForm.prefill && (
                  <div className="mt-4">
                    <Field label="Template de URL (opcional; vazio = padrão Cakto)">
                      <input
                        className={inputClass}
                        value={gatewayForm.prefill_template}
                        onChange={(e) =>
                          setGatewayForm({ ...gatewayForm, prefill_template: e.target.value })
                        }
                        placeholder="?nome={name}&email={email}&cpf={document}&tel={phone}"
                      />
                    </Field>
                  </div>
                )}
                <label className="mt-4 flex min-h-11 items-center justify-between rounded-2xl bg-[var(--adm-fundo)] px-4 text-sm font-bold">
                  Gateway ativa
                  <input
                    type="checkbox"
                    checked={gatewayForm.ativo}
                    onChange={(e) => setGatewayForm({ ...gatewayForm, ativo: e.target.checked })}
                    className="h-6 w-6 accent-[#0AA676]"
                  />
                </label>
                <div className="mt-5 grid gap-3">
                  <p className={labelClass}>Links de checkout por plano</p>
                  {PLAN_NAMES.map((plan) => (
                    <div key={plan} className="grid grid-cols-[1fr_auto] gap-2">
                      <label className="min-w-0">
                        <span className="mb-1 block text-xs font-semibold text-[var(--adm-texto-3)]">
                          {plan}
                        </span>
                        <input
                          className={inputClass}
                          type="url"
                          inputMode="url"
                          placeholder="https://…"
                          value={gatewayForm.links[plan] ?? ""}
                          onChange={(e) =>
                            setGatewayForm({
                              ...gatewayForm,
                              links: { ...gatewayForm.links, [plan]: e.target.value },
                            })
                          }
                        />
                      </label>
                      {gatewayForm.links[plan]?.startsWith("https://") ? (
                        <a
                          href={gatewayForm.links[plan]}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`Testar link ${plan}`}
                          className="mt-5 grid h-11 w-11 place-items-center rounded-2xl border border-[var(--adm-borda)] bg-[var(--adm-card)] text-[var(--adm-texto)]"
                        >
                          <ExternalLink size={17} />
                        </a>
                      ) : (
                        <span className="mt-5 h-11 w-11" />
                      )}
                    </div>
                  ))}
                </div>
                <div className="mt-4">
                  <Field label="Observação">
                    <input
                      className={inputClass}
                      value={gatewayForm.observacao}
                      onChange={(e) =>
                        setGatewayForm({ ...gatewayForm, observacao: e.target.value })
                      }
                      placeholder="Opcional"
                    />
                  </Field>
                </div>
                <button
                  type="submit"
                  disabled={gatewayBusy}
                  className={`mt-5 min-h-12 w-full rounded-2xl px-4 text-sm font-black ${primaryBtn}`}
                >
                  {gatewayBusy ? "Salvando…" : "Salvar gateway"}
                </button>
              </form>
            )}

            <div className="mt-4 grid gap-3">
              {gateways.map((gw, index) => {
                const inUse = activeGateway?.id === gw.id;
                const dot =
                  gw.ativo && gw.status === "online"
                    ? "bg-[#0AA676]"
                    : gw.status === "manutencao"
                      ? "bg-[var(--adm-aviso-texto)]"
                      : "bg-[var(--adm-erro-texto)]";
                return (
                  <article key={gw.id} className={`${cardClass} p-4 sm:p-5`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`h-2.5 w-2.5 rounded-full ${dot}`} />
                          <h3 className="truncate font-black">{gw.nome}</h3>
                          {inUse && (
                            <span className="rounded-full bg-[#8AC038] px-2 py-0.5 text-[11px] font-black text-white">
                              EM USO
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-[var(--adm-texto-3)]">
                          Prioridade {gw.prioridade} · {gw.provedor} · taxa{" "}
                          {brl(Number(gw.taxa) || 0)} · {gw.ativo ? gw.status : "desativada"}
                        </p>
                        {gw.observacao && (
                          <p className="mt-2 text-sm text-[var(--adm-texto-2)]">{gw.observacao}</p>
                        )}
                        <p className="mt-2 text-xs text-[var(--adm-texto-4)]">
                          Links: {PLAN_NAMES.filter((p) => gw.links?.[p]).join(", ") || "nenhum"}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col gap-1">
                        <button
                          type="button"
                          aria-label="Subir prioridade"
                          disabled={index === 0 || gatewayBusy}
                          onClick={() => void moveGateway(index, -1)}
                          className="grid h-10 w-10 place-items-center rounded-xl border border-[var(--adm-borda)] bg-[var(--adm-card)] text-[var(--adm-texto)] disabled:opacity-30"
                        >
                          <ChevronUp size={17} />
                        </button>
                        <button
                          type="button"
                          aria-label="Descer prioridade"
                          disabled={index === gateways.length - 1 || gatewayBusy}
                          onClick={() => void moveGateway(index, 1)}
                          className="grid h-10 w-10 place-items-center rounded-xl border border-[var(--adm-borda)] bg-[var(--adm-card)] text-[var(--adm-texto)] disabled:opacity-30"
                        >
                          <ChevronDown size={17} />
                        </button>
                      </div>
                    </div>
                    <div className="mt-4 grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        disabled={gatewayBusy}
                        onClick={() =>
                          void patchGateway(
                            gw,
                            { ativo: !gw.ativo },
                            gw.ativo && inUse
                              ? "Desativar a gateway em uso? O próximo cliente cai na próxima ativa ou no fallback Cakto."
                              : undefined,
                          )
                        }
                        className="min-h-11 rounded-2xl border border-[var(--adm-borda)] bg-[var(--adm-card)] px-2 text-sm font-bold text-[var(--adm-texto)] disabled:opacity-50"
                      >
                        {gw.ativo ? "Desativar" : "Ativar"}
                      </button>
                      <button
                        type="button"
                        disabled={gatewayBusy}
                        onClick={() =>
                          setGatewayForm({
                            id: gw.id,
                            nome: gw.nome,
                            provedor: gw.provedor,
                            prioridade: String(gw.prioridade),
                            ativo: gw.ativo,
                            status: gw.status,
                            taxa: String(gw.taxa).replace(".", ","),
                            prefill:
                              gw.prefill === true ||
                              gw.prefill === "cakto" ||
                              gw.prefill === "template",
                            prefill_template: gw.prefill_template ?? "",
                            observacao: gw.observacao ?? "",
                            links: Object.fromEntries(
                              PLAN_NAMES.map((p) => [p, gw.links?.[p] ?? ""]),
                            ),
                          })
                        }
                        className="flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-[var(--adm-borda)] bg-[var(--adm-card)] px-2 text-sm font-bold text-[var(--adm-texto)]"
                      >
                        <Pencil size={15} /> Editar
                      </button>
                      <button
                        type="button"
                        disabled={gatewayBusy}
                        onClick={() => void deleteGateway(gw)}
                        className="flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-[var(--adm-erro-borda)] bg-[var(--adm-erro-fundo)] px-2 text-sm font-bold text-[var(--adm-erro-texto)] disabled:opacity-50"
                      >
                        <Trash2 size={15} /> Excluir
                      </button>
                    </div>
                  </article>
                );
              })}
              {!gatewaySetupNeeded && gateways.length === 0 && (
                <p className={`${cardClass} p-5 text-sm text-[var(--adm-texto-2)]`}>
                  Nenhuma gateway cadastrada. O checkout usa o fallback Cakto fixo.
                </p>
              )}
            </div>
          </section>
        )}

        {tab === "jarvis" && (
          <section aria-label="Jarvis">
            <div>
              <h2 className="text-2xl font-black">Jarvis</h2>
              <p className="text-sm text-[var(--adm-texto-3)]">Envie um pedido e acompanhe a resposta.</p>
            </div>

            {jarvisSetupNeeded && (
              <p className="mt-4 rounded-2xl border border-[var(--adm-aviso-borda)] bg-[var(--adm-aviso-fundo)] p-4 text-sm text-[var(--adm-aviso-texto)]">
                Tabela do Jarvis ainda não criada no banco. Roda o SQL do Jarvis para ativar.
              </p>
            )}

            <div className="mt-4 grid gap-3">
              {jarvisMensagens.length === 0 && !jarvisSetupNeeded && (
                <div className={`${cardClass} p-5 text-center`}>
                  <Sparkles className="mx-auto text-[var(--adm-verde-texto)]" size={28} />
                  <p className="mt-3 font-bold">Nenhum pedido ainda</p>
                  <p className="mt-1 text-sm text-[var(--adm-texto-3)]">Ex.: “confere o checkout” ou “corrige essa falha”.</p>
                </div>
              )}
              {jarvisMensagens.map((m) => (
                <article key={m.id} className={`${cardClass} p-4 sm:p-5`}>
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-xs font-bold uppercase tracking-wide text-[var(--adm-texto-3)]">
                      {formatDate(m.created_at)}{m.prioridade === "alta" ? " · alta" : ""}
                    </p>
                    <span className={`flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-black ring-1 ${m.status === "pronto" ? "bg-[var(--adm-suave-verde)] text-[var(--adm-verde-texto)] ring-[var(--adm-borda)]" : m.status === "trabalhando" ? "bg-[#0AA676] text-white ring-[#0AA676]" : "bg-[var(--adm-aviso-fundo)] text-[var(--adm-aviso-texto)] ring-amber-200"}`}>
                      {m.status === "pronto" ? <Check size={13} /> : <span className={`h-2 w-2 rounded-full bg-current ${m.status === "trabalhando" ? "animate-ping" : ""}`} />}
                      {JARVIS_STATUS_LABEL[m.status]}
                    </span>
                  </div>
                  <div className="mt-3" aria-label={`Progresso: ${JARVIS_STATUS_LABEL[m.status]}`}>
                    <div className="h-2 overflow-hidden rounded-full bg-[var(--adm-suave)]">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r from-[#029078] to-[#8AC038] transition-all duration-700 ${m.status === "trabalhando" ? "animate-pulse" : ""}`}
                        style={{ width: `${jarvisProgresso(m.status)}%` }}
                      />
                    </div>
                    <p className="mt-1.5 flex justify-between text-[11px] font-bold text-[var(--adm-texto-4)]">
                      <span>Na fila</span><span>Trabalhando</span><span>Pronto</span>
                    </p>
                    {m.status === "trabalhando" && m.iniciado_em && (
                      <p className="mt-1 text-xs font-semibold text-[var(--adm-verde-texto)]">
                        Começou às {new Date(m.iniciado_em).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })} · executando agora
                      </p>
                    )}
                    {m.status === "pronto" && m.concluido_em && (
                      <p className="mt-1 text-xs font-semibold text-[var(--adm-verde-texto)]">
                        Concluído às {new Date(m.concluido_em).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                      </p>
                    )}
                  </div>
                  <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed">{m.mensagem}</p>
                  {m.anexo_path && m.anexo_tipo === "imagem" && jarvisAnexoUrls[m.anexo_path] && (
                    <img src={jarvisAnexoUrls[m.anexo_path]} alt={m.anexo_nome || "Imagem anexada"} loading="lazy" className="mt-3 max-h-80 w-full rounded-2xl object-contain ring-1 ring-[var(--adm-borda)]" />
                  )}
                  {m.anexo_path && m.anexo_tipo === "audio" && jarvisAnexoUrls[m.anexo_path] && (
                    <audio controls preload="metadata" src={jarvisAnexoUrls[m.anexo_path]} className="mt-3 w-full" />
                  )}
                  {m.resposta && (
                    <div className="mt-4 rounded-2xl bg-[var(--adm-suave-verde)] p-4">
                      <p className="text-xs font-black uppercase tracking-wide text-[var(--adm-lima-texto)]">Jarvis</p>
                      <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-[var(--adm-texto)]">{m.resposta}</p>
                      {m.resposta_anexo_path && m.resposta_anexo_tipo === "imagem" && jarvisAnexoUrls[m.resposta_anexo_path] && (
                        <img src={jarvisAnexoUrls[m.resposta_anexo_path]} alt={m.resposta_anexo_nome || "Imagem do Jarvis"} loading="lazy" className="mt-3 max-h-80 w-full rounded-2xl object-contain ring-1 ring-[var(--adm-borda)]" />
                      )}
                      {m.resposta_anexo_path && m.resposta_anexo_tipo === "audio" && jarvisAnexoUrls[m.resposta_anexo_path] && (
                        <audio controls preload="metadata" src={jarvisAnexoUrls[m.resposta_anexo_path]} className="mt-3 w-full" />
                      )}
                    </div>
                  )}
                </article>
              ))}
            </div>

            <form onSubmit={sendJarvis} className={`${cardClass} mt-4 p-4`}>
              <label className={labelClass} htmlFor="jarvis-pedido">Pedido para o Jarvis</label>
              <textarea
                id="jarvis-pedido"
                value={jarvisTexto}
                onChange={(e) => setJarvisTexto(e.target.value)}
                maxLength={4000}
                rows={3}
                placeholder="O que você quer que eu faça?"
                className={`${inputClass} mt-2 resize-none`}
              />
              {jarvisAnexo && (
                <div className="mt-3 flex items-center gap-3 rounded-2xl bg-[var(--adm-suave)] p-3 ring-1 ring-[var(--adm-borda)]">
                  {jarvisAnexo.tipo === "imagem" ? (
                    <img src={jarvisAnexo.preview} alt="Prévia da imagem anexada" className="h-16 w-16 shrink-0 rounded-xl object-cover ring-1 ring-[var(--adm-borda)]" />
                  ) : (
                    <audio controls preload="metadata" src={jarvisAnexo.preview} className="min-w-0 flex-1" />
                  )}
                  <p className="min-w-0 flex-1 truncate text-xs font-bold text-[var(--adm-texto-2)]">{jarvisAnexo.file.name}</p>
                  <button type="button" onClick={limparJarvisAnexo} aria-label="Remover anexo" className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[var(--adm-borda)] bg-[var(--adm-card)] text-[var(--adm-texto)]">
                    <X size={16} />
                  </button>
                </div>
              )}
              <input
                ref={jarvisFileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif"
                className="hidden"
                onChange={(e) => escolherJarvisImagem(e.target.files?.[0])}
              />
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => jarvisFileRef.current?.click()} disabled={jarvisBusy || jarvisGravando} className={`flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-bold disabled:opacity-50 ${chipIdle}`}>
                  <ImagePlus size={16} /> Imagem
                </button>
                <button type="button" onClick={() => void alternarGravacaoJarvis()} disabled={jarvisBusy} aria-pressed={jarvisGravando} className={`flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-bold disabled:opacity-50 ${jarvisGravando ? "bg-[var(--adm-erro-fundo)] text-[var(--adm-erro-texto)] ring-1 ring-[var(--adm-erro-borda)]" : chipIdle}`}>
                  {jarvisGravando ? <Square size={16} /> : <Mic size={16} />} {jarvisGravando ? "Parar" : "Áudio"}
                </button>
                <button
                  type="button"
                  onClick={() => setJarvisPrioridade((v) => (v === "alta" ? "normal" : "alta"))}
                  className={`min-h-11 rounded-full px-4 text-sm font-bold ${jarvisPrioridade === "alta" ? "bg-[var(--adm-forte)] text-white" : chipIdle}`}
                >
                  Prioridade alta
                </button>
                <button type="submit" disabled={jarvisBusy || jarvisGravando || (!jarvisTexto.trim() && !jarvisAnexo)} className={`ml-auto flex min-h-11 items-center gap-2 rounded-2xl px-5 text-sm font-black ${primaryBtn}`}>
                  <Send size={16} /> {jarvisBusy ? "Enviando…" : "Enviar"}
                </button>
              </div>
              <p className="mt-3 text-xs text-[var(--adm-texto-4)]">Nunca manda senha ou código por aqui.</p>
              {jarvisError && <p className="mt-2 text-sm font-medium text-[var(--adm-erro-texto)]">{jarvisError}</p>}
              {jarvisNotice && <p className="mt-2 text-sm font-medium text-[var(--adm-verde-texto)]">{jarvisNotice}</p>}
            </form>
          </section>
        )}
      </div>

      <nav
        aria-label="Navegação do painel"
        className="fixed inset-x-0 bottom-0 z-40 box-border w-full max-w-full border-t border-[var(--adm-borda)] bg-[var(--adm-card)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl"
      >
        <div className="mx-auto grid w-full max-w-xl grid-cols-5 px-3 py-2">
          <NavButton
            active={tab === "resumo"}
            label="Resumo"
            onClick={() => setTab("resumo")}
            icon={<LayoutDashboard size={20} />}
          />
          <NavButton
            active={tab === "cadastros"}
            label="Cadastros"
            onClick={() => setTab("cadastros")}
            icon={<Users size={20} />}
          />
          <NavButton
            active={tab === "contatos"}
            label="Contatos"
            onClick={() => setTab("contatos")}
            icon={<Phone size={20} />}
          />
          <NavButton
            active={tab === "jarvis"}
            label="Jarvis"
            badge={jarvisAtivos}
            badgePulse={jarvisResumo.trabalhando > 0}
            onClick={() => setTab("jarvis")}
            icon={<Sparkles size={20} />}
          />
          <NavButton
            active={tab === "gateways"}
            label="Gateways"
            onClick={() => setTab("gateways")}
            icon={<CreditCard size={20} />}
          />
        </div>
      </nav>
    </main>
  );
}

function Kpi({
  label,
  value,
  hint,
  highlight = false,
}: {
  label: string;
  value: string;
  hint: string;
  highlight?: boolean;
}) {
  return (
    <div className={`${cardClass} p-4 ${highlight ? "border-[var(--adm-aviso-borda)] bg-[var(--adm-aviso-fundo)]" : ""}`}>
      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--adm-texto-3)]">{label}</p>
      <p className="mt-2 text-3xl font-black tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-[var(--adm-texto-4)]">{hint}</p>
    </div>
  );
}

function RankCard({ title, items, empty }: { title: string; items: RankItem[]; empty: string }) {
  const max = Math.max(1, ...items.map((i) => i.total));
  return (
    <div className={`${cardClass} p-5`}>
      <h2 className="font-bold">{title}</h2>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-[var(--adm-texto-3)]">{empty}</p>
      ) : (
        <div className="mt-4 grid gap-4">
          {items.map((item) => (
            <div key={item.label}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 truncate font-semibold">{item.label}</span>
                <span className="shrink-0 tabular-nums text-[var(--adm-texto-2)]">
                  {item.total} · {item.pct}%
                </span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[var(--adm-suave)]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#029078] via-[#0AA676] to-[#8AC038]"
                  style={{ width: `${Math.max(6, (item.total / max) * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className={labelClass}>{label}</span>
      <span className="mt-2 block">{children}</span>
    </label>
  );
}

function NavButton({
  active,
  label,
  icon,
  onClick,
  badge = 0,
  badgePulse = false,
}: {
  active: boolean;
  label: string;
  icon: ReactNode;
  onClick: () => void;
  badge?: number;
  badgePulse?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      aria-label={badge > 0 ? `${label}, ${badge} em andamento` : label}
      className={`relative flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl text-xs font-black ${
        active ? "bg-[var(--adm-suave-verde)] text-[var(--adm-verde-texto)]" : "text-[var(--adm-texto-3)]"
      }`}
    >
      {icon}
      {label}
      {badge > 0 && (
        <span className={`absolute right-2 top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-[#0AA676] px-1 text-[11px] font-black text-white ${badgePulse ? "animate-pulse" : ""}`}>
          {badge}
        </span>
      )}
    </button>
  );
}
