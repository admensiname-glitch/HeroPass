import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  ChevronDown,
  ChevronUp,
  CreditCard,
  ExternalLink,
  Eye,
  EyeOff,
  LayoutDashboard,
  LogOut,
  Mail,
  MessageCircle,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Users,
  X,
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
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/site-config";

/**
 * Painel administrativo da Vantta Clube (rota escondida, sem link no site).
 * Login OTP por e-mail, allowlist + RLS no Supabase. Nenhum dado antes do login.
 * Venda/faturamento só contam status pagou/ativado; nada aqui aprova pagamento.
 */

const ADMIN_EMAIL = "gabrieldejesuskk@gmail.com";
const SESSION_KEY = "vantta-adm-session";
const PLAN_NAMES = ["Individual", "Duplo", "Triplo", "Quarteto", "TotalPass Família"] as const;
const STATUSES = ["novo", "conversando", "pagou", "ativado"] as const;
type Status = (typeof STATUSES)[number];
type Tab = "resumo" | "cadastros" | "gateways";

const STATUS_LABEL: Record<string, string> = {
  novo: "Novo",
  conversando: "Conversando",
  pagou: "Pagou",
  ativado: "Ativado",
};
const STATUS_STYLE: Record<string, string> = {
  novo: "bg-amber-400/15 text-amber-300 ring-amber-300/30",
  conversando: "bg-sky-400/15 text-sky-300 ring-sky-300/30",
  pagou: "bg-emerald-400/15 text-emerald-300 ring-emerald-300/30",
  ativado: "bg-lime-400/15 text-lime-300 ring-lime-300/30",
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

type Session = { access_token: string; email: string };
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
    meta: [{ title: "Painel Vantta" }, { name: "robots", content: "noindex, nofollow" }],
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
  if (digits.length < 5) return "•••";
  return `•••.•••.${digits.slice(-5, -2)}-${digits.slice(-2)}`;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const cardClass =
  "rounded-3xl border border-white/10 bg-white/[0.06] shadow-[0_18px_50px_rgba(0,0,0,0.22)] backdrop-blur";
const inputClass =
  "min-h-11 w-full rounded-2xl border border-white/10 bg-black/20 px-3.5 py-2.5 text-sm text-white outline-none placeholder:text-[#8fb0b7] focus:border-lime-300/60 focus:ring-2 focus:ring-lime-300/20";
const labelClass = "block text-xs font-semibold uppercase tracking-[0.12em] text-[#9fc0c7]";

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
      className={`${className} shrink-0 rounded-2xl bg-white object-contain p-0.5 shadow-[0_10px_28px_rgba(0,0,0,0.24)] ring-1 ring-white/25`}
    />
  );
}

function Page() {
  const [session, setSession] = useState<Session | null>(null);
  const [checking, setChecking] = useState(true);
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState(ADMIN_EMAIL);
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
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<string>("todos");
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [updating, setUpdating] = useState("");
  const [gatewayForm, setGatewayForm] = useState<GatewayForm | null>(null);
  const [gatewayBusy, setGatewayBusy] = useState(false);
  const [gatewayError, setGatewayError] = useState("");
  const [gatewayNotice, setGatewayNotice] = useState("");

  const logout = useCallback(() => {
    sessionStorage.removeItem(SESSION_KEY);
    setSession(null);
    setRows([]);
    setGateways([]);
  }, []);

  const loadGateways = useCallback(async (token: string) => {
    try {
      const res = await authFetch(
        "/rest/v1/vantta_gateways?select=id,nome,provedor,prioridade,ativo,status,taxa,links,prefill,prefill_template,observacao,last_checked_at,last_error,created_at,updated_at&order=prioridade.asc,created_at.asc",
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (!res.ok) {
        // Antes do SQL v2 a tabela não existe: painel funciona e checkout usa fallback Cakto.
        setGateways([]);
        setGatewaySetupNeeded(true);
        return;
      }
      setGateways((await res.json()) as Gateway[]);
      setGatewaySetupNeeded(false);
    } catch {
      setGateways([]);
      setGatewaySetupNeeded(true);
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
          return;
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
        void loadGateways(token);
      } catch {
        setLoadError("Não consegui carregar os dados. Tenta atualizar.");
      } finally {
        setLoading(false);
      }
    },
    [loadGateways, logout],
  );

  useEffect(() => {
    (async () => {
      try {
        const raw = sessionStorage.getItem(SESSION_KEY);
        if (!raw) return;
        const saved = JSON.parse(raw) as Session;
        const res = await authFetch("/auth/v1/user", {
          headers: { Authorization: `Bearer ${saved.access_token}` },
        });
        if (!res.ok) {
          sessionStorage.removeItem(SESSION_KEY);
          return;
        }
        const user = (await res.json()) as { email?: string };
        if (user.email !== ADMIN_EMAIL) {
          sessionStorage.removeItem(SESSION_KEY);
          return;
        }
        setSession({ access_token: saved.access_token, email: user.email });
        void loadRows(saved.access_token);
      } catch {
        sessionStorage.removeItem(SESSION_KEY);
      } finally {
        setChecking(false);
      }
    })();
  }, [loadRows]);

  async function handleAuth(e: FormEvent) {
    e.preventDefault();
    setAuthError("");
    setAuthNotice("");
    const mail = email.trim().toLowerCase();
    if (mail !== ADMIN_EMAIL) {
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
      const sess = { access_token: data.access_token, email: mail };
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
      const res = await authFetch(
        `/rest/v1/heropass_cadastros?id=eq.${encodeURIComponent(row.id)}`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            Prefer: "return=representation",
          },
          body: JSON.stringify({ status }),
        },
      );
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

  if (checking) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#041e24] px-4 text-white">
        <p className="text-sm text-[#b7d3d9]">Carregando painel…</p>
      </main>
    );
  }

  if (!session) {
    return (
      <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#041e24] px-4 py-10 text-white">
        <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-emerald-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -right-20 h-80 w-80 rounded-full bg-lime-300/10 blur-3xl" />
        <form onSubmit={handleAuth} className={`relative w-full max-w-sm p-6 sm:p-7 ${cardClass}`}>
          <div className="flex items-center gap-3">
            <VanttaLogo className="h-14 w-14" />
            <div>
              <h1 className="text-xl font-bold leading-tight">Painel Vantta</h1>
              <p className="text-xs uppercase tracking-[0.18em] text-[#9fc0c7]">Clube · ADM</p>
            </div>
          </div>
          <p className="mt-5 text-sm leading-relaxed text-[#c4dde2]">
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
          {authError && <p className="mt-3 text-sm text-red-300">{authError}</p>}
          {authNotice && <p className="mt-3 text-sm text-emerald-300">{authNotice}</p>}
          <button
            type="submit"
            disabled={busy}
            className="mt-5 min-h-12 w-full rounded-2xl bg-lime-300 px-4 py-3 text-sm font-black text-[#073D46] transition hover:bg-lime-200 disabled:opacity-60"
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
              className="mt-3 min-h-11 w-full text-center text-sm font-semibold text-lime-200"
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

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,rgba(52,211,153,0.20),transparent_34rem),linear-gradient(180deg,#05252d_0%,#041e24_55%,#03161b_100%)] text-white">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#05252d]/90 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <VanttaLogo className="h-11 w-11" />
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold leading-tight sm:text-lg">
                vantta <span className="tracking-[0.22em] text-lime-200">CLUBE</span>
              </h1>
              <p className="truncate text-xs text-[#9fc0c7]">Painel · {session.email}</p>
            </div>
          </div>
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              aria-label="Atualizar"
              onClick={() => void loadRows(session.access_token)}
              className="grid h-11 w-11 place-items-center rounded-2xl border border-white/10 bg-white/[0.06] text-white"
            >
              <RefreshCw size={18} className={loading ? "animate-spin" : ""} />
            </button>
            <button
              type="button"
              aria-label="Sair"
              onClick={logout}
              className="grid h-11 w-11 place-items-center rounded-2xl bg-white text-[#073D46]"
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-5xl px-4 pb-32 pt-5 sm:px-6 sm:pt-7">
        {loadError && (
          <p className="mb-4 rounded-2xl border border-red-300/20 bg-red-400/10 p-4 text-sm text-red-200">
            {loadError}
          </p>
        )}
        {loading && rows.length === 0 && (
          <p className="mb-4 text-sm text-[#b7d3d9]">Carregando dados…</p>
        )}

        {tab === "resumo" && (
          <section aria-label="Resumo">
            <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
              {PERIODS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPeriod(p.id)}
                  className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-bold ${
                    period === p.id
                      ? "bg-lime-300 text-[#073D46]"
                      : "border border-white/10 bg-white/[0.06] text-[#c4dde2]"
                  }`}
                >
                  {p.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setHideTests((v) => !v)}
                className="min-h-11 shrink-0 rounded-full border border-white/10 bg-white/[0.06] px-4 text-sm font-semibold text-[#c4dde2]"
              >
                Testes: {hideTests ? "ocultos" : "visíveis"}
              </button>
            </div>

            <div className="relative mt-4 overflow-hidden rounded-[2rem] border border-lime-200/20 bg-gradient-to-br from-[#0a4a56] via-[#073D46] to-[#042b33] p-5 shadow-[0_24px_70px_rgba(0,0,0,0.35)] sm:p-7">
              <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-lime-300/20 blur-3xl" />
              <p className="relative text-xs font-bold uppercase tracking-[0.2em] text-lime-200">
                Faturamento do período
              </p>
              <p className="relative mt-2 text-4xl font-black tabular-nums tracking-tight sm:text-6xl">
                {brl(metrics.faturamento)}
              </p>
              <p className="relative mt-3 text-sm text-[#c4dde2]">
                {metrics.vendas} {metrics.vendas === 1 ? "conta vendida" : "contas vendidas"} ·
                ticket médio {brl(metrics.ticketMedio)}
              </p>
              <p className="relative mt-1 text-xs text-[#8fb0b7]">
                Taxa de gateway estimada à parte: {brl(metrics.taxasEstimadas)} (não é receita).
              </p>
              {metrics.vendas === 0 && (
                <p className="relative mt-4 rounded-2xl bg-black/20 p-3 text-sm text-[#d7e9ec]">
                  Nenhuma venda confirmada no período ainda. Lead novo não entra como faturamento.
                </p>
              )}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Kpi label="Cadastros" value={String(metrics.cadastros)} hint="no período" />
              <Kpi label="Conversão" value={`${metrics.conversao}%`} hint="vendas ÷ cadastros" />
              <Kpi
                label="Pessoas cobertas"
                value={String(metrics.pessoasCobertas)}
                hint="nas contas vendidas"
              />
              <Kpi
                label="Aguardando ativação"
                value={String(metrics.aguardandoAtivacao)}
                hint="pagou, falta ativar"
                highlight={metrics.aguardandoAtivacao > 0}
              />
            </div>

            <div className={`${cardClass} mt-4 p-5`}>
              <div className="flex items-end justify-between gap-3">
                <div>
                  <h2 className="font-bold">Wellhub × TotalPass</h2>
                  <p className="text-xs text-[#9fc0c7]">Vendas confirmadas no período</p>
                </div>
                <p className="text-sm font-bold tabular-nums">{platformTotal} vendas</p>
              </div>
              <div className="mt-4 flex h-4 overflow-hidden rounded-full bg-black/30">
                <div
                  className="bg-pink-400"
                  style={{
                    width: platformTotal
                      ? `${((wellhub?.total ?? 0) / platformTotal) * 100}%`
                      : "50%",
                  }}
                />
                <div className="flex-1 bg-lime-300" />
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                <p>
                  <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-pink-400" />
                  Wellhub
                  <strong className="block tabular-nums">
                    {wellhub?.total ?? 0} · {brl(wellhub?.faturamento ?? 0)}
                  </strong>
                </p>
                <p className="text-right">
                  <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-lime-300" />
                  TotalPass
                  <strong className="block tabular-nums">
                    {totalpass?.total ?? 0} · {brl(totalpass?.faturamento ?? 0)}
                  </strong>
                </p>
              </div>
            </div>

            <div className="mt-4 grid gap-4 lg:grid-cols-3">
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
              <RankCard
                title="UF que mais compra"
                items={metrics.porUf.slice(0, 5)}
                empty="Sem venda com CEP no período."
              />
            </div>

            <div className={`${cardClass} mt-4 p-5`}>
              <h2 className="font-bold">Funil do período</h2>
              <div className="mt-4 grid grid-cols-4 gap-2">
                {metrics.funnel.map((f) => (
                  <div key={f.status} className="rounded-2xl bg-black/20 p-3 text-center">
                    <p className="text-2xl font-black tabular-nums">{f.total}</p>
                    <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-[#9fc0c7]">
                      {STATUS_LABEL[f.status]}
                    </p>
                  </div>
                ))}
              </div>
              {metrics.leadsPorRegiao.length > 0 && (
                <p className="mt-4 text-xs leading-relaxed text-[#9fc0c7]">
                  Demanda por região (cadastros):{" "}
                  {metrics.leadsPorRegiao.map((i) => `${i.label} ${i.total}`).join(" · ")}
                </p>
              )}
            </div>
          </section>
        )}

        {tab === "cadastros" && (
          <section aria-label="Cadastros">
            <div className="flex items-end justify-between gap-3">
              <div>
                <h2 className="text-2xl font-black">Cadastros</h2>
                <p className="text-sm text-[#9fc0c7]">
                  CRM simples: novo → conversando → pagou → ativado
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHideTests((v) => !v)}
                className="min-h-11 shrink-0 rounded-full border border-white/10 bg-white/[0.06] px-3 text-xs font-bold text-[#c4dde2]"
              >
                Testes {hideTests ? "ocultos" : "visíveis"}
              </button>
            </div>

            <div className="relative mt-4">
              <Search
                size={18}
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#8fb0b7]"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar nome, e-mail, telefone, plano ou CEP"
                className={`${inputClass} pl-11`}
              />
            </div>

            <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
              {["todos", ...STATUSES].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setFilter(s)}
                  className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-bold ${
                    filter === s
                      ? "bg-lime-300 text-[#073D46]"
                      : "border border-white/10 bg-white/[0.06] text-[#c4dde2]"
                  }`}
                >
                  {s === "todos" ? "Todos" : STATUS_LABEL[s]} · {counts[s] ?? 0}
                </button>
              ))}
            </div>

            <p className="mt-3 rounded-2xl border border-amber-300/20 bg-amber-300/10 p-3 text-xs leading-relaxed text-amber-100">
              Pagou só com confirmação da gateway ou sua. Conta primeiro somente TotalPass.
            </p>

            {!loading && rows.length === 0 && (
              <p className={`${cardClass} mt-4 p-5 text-sm text-[#c4dde2]`}>
                Nenhum cadastro visível ainda.
              </p>
            )}

            <div className="mt-4 grid gap-3">
              {visible.map((r) => {
                const status = r.status ?? "novo";
                const phoneDigits = (r.telefone ?? "").replace(/\D/g, "");
                const wa = phoneDigits
                  ? `https://wa.me/${phoneDigits.length <= 11 ? "55" + phoneDigits : phoneDigits}`
                  : "";
                const uf = ufFromCep(r.cep);
                const region = regionFromCep(r.cep);
                return (
                  <article key={r.id} className={`${cardClass} p-4 sm:p-5`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="truncate font-bold">{r.nome || "Sem nome"}</h3>
                        <p className="mt-1 text-xs text-[#9fc0c7]">
                          {formatDate(r.created_at)}
                          {uf ? ` · ${uf}` : ""}
                          {region ? ` · ${region}` : ""}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-black ring-1 ${STATUS_STYLE[status] ?? "bg-white/10 text-white ring-white/20"}`}
                      >
                        {STATUS_LABEL[status] ?? status}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
                      <span className="rounded-full bg-white/[0.08] px-2.5 py-1">
                        {r.plataforma || "—"}
                      </span>
                      <span className="rounded-full bg-white/[0.08] px-2.5 py-1">
                        {r.plano || "—"}
                      </span>
                      <span className="rounded-full bg-lime-300/15 px-2.5 py-1 text-lime-200">
                        {brl(parsePreco(r.preco))}
                      </span>
                      {r.gateway && (
                        <span className="rounded-full bg-white/[0.08] px-2.5 py-1">
                          {r.gateway}
                        </span>
                      )}
                    </div>

                    <dl className="mt-4 grid gap-2 text-sm text-[#d7e9ec] sm:grid-cols-2">
                      <div className="break-all">E-mail: {r.email || "—"}</div>
                      <div>Telefone: {r.telefone || "—"}</div>
                      <div>
                        CPF: {revealed[r.id] ? r.cpf || "—" : maskCpf(r.cpf)}{" "}
                        {r.cpf && (
                          <button
                            type="button"
                            className="ml-1 inline-flex min-h-8 items-center gap-1 font-bold text-lime-200"
                            onClick={() => setRevealed((p) => ({ ...p, [r.id]: !p[r.id] }))}
                          >
                            {revealed[r.id] ? <EyeOff size={14} /> : <Eye size={14} />}
                            {revealed[r.id] ? "ocultar" : "mostrar"}
                          </button>
                        )}
                      </div>
                      <div>CEP: {r.cep || "—"}</div>
                    </dl>

                    {r.pagamento && (
                      <details className="mt-3 rounded-2xl bg-black/20 p-3 text-xs text-[#b7d3d9]">
                        <summary className="min-h-8 cursor-pointer font-bold text-[#d7e9ec]">
                          Participantes e pagamento
                        </summary>
                        <p className="mt-2 break-words leading-relaxed">{r.pagamento}</p>
                      </details>
                    )}

                    <div className="mt-4 grid grid-cols-[1fr_auto_auto] items-center gap-2">
                      <label className="sr-only" htmlFor={`status-${r.id}`}>
                        Status
                      </label>
                      <select
                        id={`status-${r.id}`}
                        value={status}
                        disabled={updating === r.id}
                        onChange={(e) => void changeStatus(r, e.target.value as Status)}
                        className="min-h-11 w-full rounded-2xl border border-white/10 bg-[#073D46] px-3 text-sm font-bold text-white outline-none"
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {STATUS_LABEL[s]}
                          </option>
                        ))}
                      </select>
                      {wa ? (
                        <a
                          href={wa}
                          target="_blank"
                          rel="noreferrer"
                          aria-label="Chamar no WhatsApp"
                          className="grid h-11 w-11 place-items-center rounded-2xl bg-emerald-400 text-[#05252d]"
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
                          className="grid h-11 w-11 place-items-center rounded-2xl border border-white/10 bg-white/[0.06] text-white"
                        >
                          <Mail size={19} />
                        </a>
                      ) : (
                        <span className="h-11 w-11" />
                      )}
                    </div>
                    {updating === r.id && (
                      <p className="mt-2 text-xs text-[#9fc0c7]">Salvando status…</p>
                    )}
                  </article>
                );
              })}
            </div>

            {!loading && rows.length > 0 && visible.length === 0 && (
              <p className="mt-5 text-sm text-[#9fc0c7]">Nada encontrado nesse filtro/busca.</p>
            )}
          </section>
        )}

        {tab === "gateways" && (
          <section aria-label="Gateways">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-2xl font-black">Gateways</h2>
                <p className="mt-1 max-w-xl text-sm leading-relaxed text-[#9fc0c7]">
                  O checkout tenta a primeira ativa e online, na ordem de prioridade. Se ela cair e
                  você marcar offline, o próximo cliente cai automaticamente na seguinte.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setGatewayForm(emptyGatewayForm((gateways.at(-1)?.prioridade ?? 0) + 1))
                }
                className="flex min-h-11 shrink-0 items-center gap-2 rounded-2xl bg-lime-300 px-3 text-sm font-black text-[#073D46]"
              >
                <Plus size={17} /> Nova
              </button>
            </div>

            <div className={`${cardClass} mt-4 p-4 text-sm leading-relaxed text-[#c4dde2]`}>
              Em uso agora:{" "}
              <strong className="text-white">
                {activeGateway ? activeGateway.nome : "fallback Cakto fixo do site"}
              </strong>
              . Chave secreta de gateway não entra aqui — só link público de checkout.
            </div>

            {gatewaySetupNeeded && (
              <p className="mt-3 rounded-2xl border border-amber-300/20 bg-amber-300/10 p-4 text-sm leading-relaxed text-amber-100">
                Tabela de gateways ainda não criada no banco. O checkout segue no fallback Cakto até
                o SQL do painel v2 ser aplicado.
              </p>
            )}
            {gatewayError && (
              <p className="mt-3 rounded-2xl border border-red-300/20 bg-red-400/10 p-4 text-sm text-red-200">
                {gatewayError}
              </p>
            )}
            {gatewayNotice && (
              <p className="mt-3 rounded-2xl border border-emerald-300/20 bg-emerald-400/10 p-4 text-sm text-emerald-200">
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
                    className="grid h-11 w-11 place-items-center rounded-2xl border border-white/10 bg-white/[0.06]"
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
                      className={`${inputClass} bg-[#073D46]`}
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
                      className={`${inputClass} bg-[#073D46]`}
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
                <label className="mt-4 flex min-h-11 items-center justify-between rounded-2xl bg-black/20 px-4 text-sm font-bold">
                  Gateway ativa
                  <input
                    type="checkbox"
                    checked={gatewayForm.ativo}
                    onChange={(e) => setGatewayForm({ ...gatewayForm, ativo: e.target.checked })}
                    className="h-6 w-6 accent-lime-300"
                  />
                </label>
                <div className="mt-5 grid gap-3">
                  <p className={labelClass}>Links de checkout por plano</p>
                  {PLAN_NAMES.map((plan) => (
                    <div key={plan} className="grid grid-cols-[1fr_auto] gap-2">
                      <label className="min-w-0">
                        <span className="mb-1 block text-xs font-semibold text-[#9fc0c7]">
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
                          className="mt-5 grid h-11 w-11 place-items-center rounded-2xl border border-white/10 bg-white/[0.06]"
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
                  className="mt-5 min-h-12 w-full rounded-2xl bg-lime-300 px-4 text-sm font-black text-[#073D46] disabled:opacity-60"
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
                    ? "bg-emerald-300"
                    : gw.status === "manutencao"
                      ? "bg-amber-300"
                      : "bg-red-300";
                return (
                  <article key={gw.id} className={`${cardClass} p-4 sm:p-5`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`h-2.5 w-2.5 rounded-full ${dot}`} />
                          <h3 className="truncate font-black">{gw.nome}</h3>
                          {inUse && (
                            <span className="rounded-full bg-lime-300 px-2 py-0.5 text-[11px] font-black text-[#073D46]">
                              EM USO
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-[#9fc0c7]">
                          Prioridade {gw.prioridade} · {gw.provedor} · taxa{" "}
                          {brl(Number(gw.taxa) || 0)} · {gw.ativo ? gw.status : "desativada"}
                        </p>
                        {gw.observacao && (
                          <p className="mt-2 text-sm text-[#c4dde2]">{gw.observacao}</p>
                        )}
                        <p className="mt-2 text-xs text-[#8fb0b7]">
                          Links: {PLAN_NAMES.filter((p) => gw.links?.[p]).join(", ") || "nenhum"}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col gap-1">
                        <button
                          type="button"
                          aria-label="Subir prioridade"
                          disabled={index === 0 || gatewayBusy}
                          onClick={() => void moveGateway(index, -1)}
                          className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/[0.06] disabled:opacity-30"
                        >
                          <ChevronUp size={17} />
                        </button>
                        <button
                          type="button"
                          aria-label="Descer prioridade"
                          disabled={index === gateways.length - 1 || gatewayBusy}
                          onClick={() => void moveGateway(index, 1)}
                          className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/[0.06] disabled:opacity-30"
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
                        className="min-h-11 rounded-2xl border border-white/10 bg-white/[0.06] px-2 text-sm font-bold disabled:opacity-50"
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
                        className="flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.06] px-2 text-sm font-bold"
                      >
                        <Pencil size={15} /> Editar
                      </button>
                      <button
                        type="button"
                        disabled={gatewayBusy}
                        onClick={() => void deleteGateway(gw)}
                        className="flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-red-300/20 bg-red-400/10 px-2 text-sm font-bold text-red-200 disabled:opacity-50"
                      >
                        <Trash2 size={15} /> Excluir
                      </button>
                    </div>
                  </article>
                );
              })}
              {!gatewaySetupNeeded && gateways.length === 0 && (
                <p className={`${cardClass} p-5 text-sm text-[#c4dde2]`}>
                  Nenhuma gateway cadastrada. O checkout usa o fallback Cakto fixo.
                </p>
              )}
            </div>
          </section>
        )}
      </div>

      <nav
        aria-label="Navegação do painel"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#04252d]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl"
      >
        <div className="mx-auto grid w-full max-w-md grid-cols-3 px-3 py-2">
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
    <div className={`${cardClass} p-4 ${highlight ? "border-amber-300/30 bg-amber-300/10" : ""}`}>
      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#9fc0c7]">{label}</p>
      <p className="mt-2 text-3xl font-black tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-[#8fb0b7]">{hint}</p>
    </div>
  );
}

function RankCard({ title, items, empty }: { title: string; items: RankItem[]; empty: string }) {
  const max = Math.max(1, ...items.map((i) => i.total));
  return (
    <div className={`${cardClass} p-5`}>
      <h2 className="font-bold">{title}</h2>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-[#9fc0c7]">{empty}</p>
      ) : (
        <div className="mt-4 grid gap-4">
          {items.map((item) => (
            <div key={item.label}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 truncate font-semibold">{item.label}</span>
                <span className="shrink-0 tabular-nums text-[#c4dde2]">
                  {item.total} · {brl(item.faturamento)} · {item.pct}%
                </span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-black/30">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-lime-300"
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
}: {
  active: boolean;
  label: string;
  icon: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl text-xs font-black ${
        active ? "bg-lime-300 text-[#073D46]" : "text-[#b7d3d9]"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}
