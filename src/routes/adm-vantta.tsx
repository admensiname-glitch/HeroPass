import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/site-config";

/**
 * Painel administrativo da Vantta Clube (rota escondida, sem link no site).
 *
 * Segurança:
 * - Nenhum dado é buscado antes do login (a página renderiza só o formulário).
 * - Login via Supabase Auth com código (OTP) enviado por e-mail, sem link.
 * - Só o e-mail abaixo entra; a trava de verdade é a RLS no Supabase
 *   (policies de SELECT/UPDATE apenas para esse e-mail autenticado).
 *   Sem login, a leitura da tabela retorna 401.
 * - Sessão guardada em sessionStorage (some ao fechar a aba).
 */

const ADMIN_EMAIL = "gabrieldejesuskk@gmail.com";
const SESSION_KEY = "vantta-adm-session";

const STATUSES = ["novo", "conversando", "pagou", "ativado"] as const;
type Status = (typeof STATUSES)[number];

const STATUS_LABEL: Record<string, string> = {
  novo: "Novo",
  conversando: "Conversando",
  pagou: "Pagou",
  ativado: "Ativado",
};

const STATUS_COLOR: Record<string, string> = {
  novo: "#b45309",
  conversando: "#1d4ed8",
  pagou: "#15803d",
  ativado: "#073D46",
};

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
};

type Session = { access_token: string; email: string };

export const Route = createFileRoute("/adm-vantta")({
  head: () => ({
    meta: [
      { title: "Painel Vantta" },
      { name: "robots", content: "noindex, nofollow" },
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
  if (digits.length < 5) return "•••";
  return `•••.•••.${digits.slice(-5, -2)}-${digits.slice(-2)}`;
}

function formatDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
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

  const [rows, setRows] = useState<Cadastro[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<string>("todos");
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [updating, setUpdating] = useState<string>("");

  const logout = useCallback(() => {
    sessionStorage.removeItem(SESSION_KEY);
    setSession(null);
    setRows([]);
  }, []);

  const loadRows = useCallback(
    async (token: string) => {
      setLoading(true);
      setLoadError("");
      try {
        const res = await authFetch(
          "/rest/v1/heropass_cadastros?select=id,created_at,plano,preco,plataforma,pagamento,nome,cpf,email,telefone,cep,status&order=created_at.desc&limit=200",
          { headers: { Authorization: `Bearer ${token}` } },
        );
        if (res.status === 401 || res.status === 403) {
          logout();
          setAuthError("Sessão expirada. Entre de novo.");
          return;
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        setRows((await res.json()) as Cadastro[]);
      } catch {
        setLoadError("Não consegui carregar os cadastros. Tenta atualizar.");
      } finally {
        setLoading(false);
      }
    },
    [logout],
  );

  // Restaura sessão da aba e valida no servidor antes de buscar qualquer dado.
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

  async function handleAuth(e: React.FormEvent) {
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
            data.msg || data.message || data.error_description || "Não consegui enviar o código. Tenta de novo em 1 minuto.",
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
          data.msg || data.message || data.error_description || "Código inválido ou expirado. Pede um código novo.",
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
      setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, status } : r)));
    } catch {
      setLoadError("Não consegui mudar o status. Tenta de novo.");
    } finally {
      setUpdating("");
    }
  }

  const counts = useMemo(() => {
    const c: Record<string, number> = { todos: rows.length };
    for (const s of STATUSES) c[s] = rows.filter((r) => (r.status ?? "novo") === s).length;
    return c;
  }, [rows]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (filter !== "todos" && (r.status ?? "novo") !== filter) return false;
      if (!q) return true;
      return [r.nome, r.email, r.telefone, r.plano, r.plataforma]
        .filter(Boolean)
        .some((v) => (v as string).toLowerCase().includes(q));
    });
  }, [rows, search, filter]);

  if (checking) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f4f7f5] px-4">
        <p className="text-sm text-[#073D46]">Carregando painel…</p>
      </main>
    );
  }

  if (!session) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#073D46] px-4 py-10">
        <form
          onSubmit={handleAuth}
          className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
        >
          <h1 className="text-xl font-bold text-[#073D46]">Painel Vantta</h1>
          <p className="mt-1 text-sm text-gray-500">
            {step === "email" ? "Receba um código no e-mail para entrar." : "Digite o código que chegou no seu e-mail."}
          </p>

          <label className="mt-5 block text-sm font-medium text-gray-700" htmlFor="adm-email">
            E-mail
          </label>
          <input
            id="adm-email"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#073D46]"
            required
          />

          {step === "code" && (
            <>
              <label className="mt-4 block text-sm font-medium text-gray-700" htmlFor="adm-code">
                Código do e-mail
              </label>
              <input
                id="adm-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="Ex.: 123456"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 10))}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-center text-lg tracking-[0.3em] outline-none focus:border-[#073D46]"
                required
              />
            </>
          )}

          {authError && <p className="mt-3 text-sm text-red-600">{authError}</p>}
          {authNotice && <p className="mt-3 text-sm text-green-700">{authNotice}</p>}

          <button
            type="submit"
            disabled={busy}
            className="mt-5 w-full rounded-lg bg-[#073D46] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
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
              className="mt-3 w-full text-center text-sm font-medium text-[#073D46] hover:underline"
            >
              Não chegou? Enviar código de novo
            </button>
          )}
        </form>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f4f7f5] px-4 py-6">
      <div className="mx-auto w-full max-w-5xl">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#073D46]">Cadastros Vantta</h1>
            <p className="text-sm text-gray-500">{session.email}</p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void loadRows(session.access_token)}
              className="rounded-lg border border-[#073D46] px-3 py-2 text-sm font-medium text-[#073D46]"
            >
              Atualizar
            </button>
            <button
              type="button"
              onClick={logout}
              className="rounded-lg bg-[#073D46] px-3 py-2 text-sm font-medium text-white"
            >
              Sair
            </button>
          </div>
        </header>

        <div className="mt-5 flex flex-wrap gap-2">
          {["todos", ...STATUSES].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setFilter(s)}
              className={`rounded-full px-3 py-1.5 text-sm font-medium ${
                filter === s ? "bg-[#073D46] text-white" : "bg-white text-gray-700 border border-gray-200"
              }`}
            >
              {s === "todos" ? "Todos" : STATUS_LABEL[s]} · {counts[s] ?? 0}
            </button>
          ))}
        </div>

        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nome, e-mail, telefone ou plano"
          className="mt-4 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#073D46]"
        />

        {loadError && <p className="mt-4 text-sm text-red-600">{loadError}</p>}
        {loading && <p className="mt-4 text-sm text-gray-500">Carregando cadastros…</p>}

        {!loading && rows.length === 0 && (
          <p className="mt-6 rounded-xl bg-white p-5 text-sm text-gray-600">
            Nenhum cadastro visível ainda. Se já houve cadastro pelo site, a liberação de leitura
            no banco ainda não foi aplicada.
          </p>
        )}

        <div className="mt-5 grid gap-3">
          {visible.map((r) => {
            const status = r.status ?? "novo";
            const phoneDigits = (r.telefone ?? "").replace(/\D/g, "");
            const wa = phoneDigits
              ? `https://wa.me/${phoneDigits.length <= 11 ? "55" + phoneDigits : phoneDigits}`
              : "";
            return (
              <article key={r.id} className="rounded-xl bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-semibold text-gray-900">{r.nome || "Sem nome"}</h2>
                    <p className="text-sm text-gray-500">
                      {formatDate(r.created_at)} · {r.plataforma || "—"} · {r.plano || "—"}
                      {r.preco ? ` · R$ ${r.preco}` : ""}
                    </p>
                  </div>
                  <span
                    className="rounded-full px-2.5 py-1 text-xs font-semibold text-white"
                    style={{ backgroundColor: STATUS_COLOR[status] ?? "#374151" }}
                  >
                    {STATUS_LABEL[status] ?? status}
                  </span>
                </div>

                <dl className="mt-3 grid gap-1 text-sm text-gray-700 sm:grid-cols-2">
                  <div>
                    E-mail:{" "}
                    {r.email ? (
                      <a className="text-[#073D46] underline" href={`mailto:${r.email}`}>
                        {r.email}
                      </a>
                    ) : (
                      "—"
                    )}
                  </div>
                  <div>
                    Telefone:{" "}
                    {wa ? (
                      <a className="text-[#073D46] underline" href={wa} target="_blank" rel="noreferrer">
                        {r.telefone}
                      </a>
                    ) : (
                      r.telefone || "—"
                    )}
                  </div>
                  <div>
                    CPF: {revealed[r.id] ? r.cpf || "—" : maskCpf(r.cpf)}{" "}
                    {r.cpf && (
                      <button
                        type="button"
                        className="font-medium text-[#073D46] underline"
                        onClick={() => setRevealed((p) => ({ ...p, [r.id]: !p[r.id] }))}
                      >
                        {revealed[r.id] ? "ocultar" : "mostrar"}
                      </button>
                    )}
                  </div>
                  <div>CEP: {r.cep || "—"}</div>
                  {r.pagamento && <div className="sm:col-span-2">Pagamento: {r.pagamento}</div>}
                </dl>

                <div className="mt-3 flex items-center gap-2">
                  <label className="text-sm text-gray-600" htmlFor={`status-${r.id}`}>
                    Status
                  </label>
                  <select
                    id={`status-${r.id}`}
                    value={status}
                    disabled={updating === r.id}
                    onChange={(e) => void changeStatus(r, e.target.value as Status)}
                    className="rounded-lg border border-gray-300 px-2 py-1.5 text-sm"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {STATUS_LABEL[s]}
                      </option>
                    ))}
                  </select>
                  {updating === r.id && <span className="text-sm text-gray-500">salvando…</span>}
                </div>
              </article>
            );
          })}
        </div>

        {!loading && rows.length > 0 && visible.length === 0 && (
          <p className="mt-6 text-sm text-gray-500">Nada encontrado nesse filtro/busca.</p>
        )}

        <p className="mt-6 text-xs text-gray-400">
          Regra: só marcar “Pagou” com confirmação da Cakto ou do Gabriel. Conta primeiro somente
          TotalPass.
        </p>
      </div>
    </main>
  );
}
