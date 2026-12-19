import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, ShieldCheck } from "lucide-react";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, WHATSAPP_URL } from "@/lib/site-config";
import { resolveCheckout, type ResolvedCheckout } from "@/lib/gateways";
import { trackFunnelEvent } from "@/lib/funnel-analytics";

export const Route = createFileRoute("/contratar")({
  validateSearch: (search: Record<string, unknown>) => ({
    plano: typeof search.plano === "string" ? search.plano : "Individual",
  }),
  head: () => ({
    meta: [
      { title: "Contratação | Vantta Clube" },
      { name: "description", content: "Preencha seus dados para solicitar sua associação ao Vantta Clube." },
    ],
  }),
  component: CheckoutPage,
});

const plans = [
  { name: "Individual", price: "R$ 149,90", value: 149.9, people: 1 },
  { name: "Duplo", price: "R$ 269,90", value: 269.9, people: 2 },
  { name: "Triplo", price: "R$ 369,90", value: 369.9, people: 3 },
  { name: "Quarteto", price: "R$ 469,90", value: 469.9, people: 4 },
];
const totalPassPlan = { name: "TotalPass Família", price: "R$ 250,00", value: 250, people: 5 };
const brl = (v:number)=>v.toLocaleString("pt-BR",{style:"currency",currency:"BRL"});

type Person = { nome: string; cpf: string; nascimento: string; telefone: string; email: string };
const emptyPerson = (): Person => ({ nome: "", cpf: "", nascimento: "", telefone: "", email: "" });

function formatCpf(value: string) {
  const d = value.replace(/\D/g, "").slice(0, 11);
  return d.replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2");
}
function isValidCpf(value: string) {
  const cpf = digits(value);
  if (cpf.length !== 11 || new Set(cpf).size === 1) return false;
  const digit = (base: string, factor: number) => {
    let total = 0;
    for (const char of base) total += Number(char) * factor--;
    const remainder = (total * 10) % 11;
    return remainder === 10 ? 0 : remainder;
  };
  const first = digit(cpf.slice(0, 9), 10);
  const second = digit(cpf.slice(0, 9) + first, 11);
  return Number(cpf[9]) === first && Number(cpf[10]) === second;
}
function formatPhone(value: string) {
  const d = value.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}
function formatDate(value: string) {
  const d = value.replace(/\D/g, "").slice(0, 8);
  return d.replace(/(\d{2})(\d)/, "$1/$2").replace(/(\d{2})(\d)/, "$1/$2");
}
function formatCep(value: string) {
  const d = value.replace(/\D/g, "").slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
}
function validBirthDate(value: string) {
  const m = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return false;
  const [, dd, mm, yyyy] = m;
  const date = new Date(Number(yyyy), Number(mm) - 1, Number(dd));
  const now = new Date();
  return date.getDate() === Number(dd) && date.getMonth() === Number(mm) - 1 && date.getFullYear() === Number(yyyy) && date <= now && Number(yyyy) >= now.getFullYear() - 120;
}
const digits = (v: string) => v.replace(/\D/g, "");

function CheckoutPage() {
  const { plano } = Route.useSearch();
  const [wellhubPlan, setWellhubPlan] = useState(() => plans.find((i) => i.name === plano) ?? plans[0]);
  const [selectedPlatform, setSelectedPlatform] = useState(plano === "TotalPass" ? "TotalPass" : "Wellhub");
  const selectedPlan = selectedPlatform === "TotalPass" ? totalPassPlan : wellhubPlan;
  const [selectedPayment, setSelectedPayment] = useState("Pix");
  const [notice, setNotice] = useState(false);
  const [showCheckout, setShowCheckout] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [cep, setCep] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [people, setPeople] = useState<Person[]>(() => Array.from({ length: 5 }, emptyPerson));
  const [resolvedCheckout, setResolvedCheckout] = useState<ResolvedCheckout | null>(null);
  const [checkoutUnavailable, setCheckoutUnavailable] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState("");
  const submittingRef = useRef(false);

  useEffect(() => {
    trackFunnelEvent({ event_name: "checkout_started", route: "/contratar" });
  }, []);

   useEffect(() => {
    const valid = plano === "TotalPass" || plans.some((i) => i.name === plano);
    const current = selectedPlatform === "TotalPass" ? "TotalPass" : wellhubPlan.name;
    if (!valid || plano !== current) {
      const url = new URL(window.location.href);
      url.searchParams.set("plano", current);
      window.history.replaceState(null, "", url);
    }
  }, [plano, selectedPlatform, wellhubPlan]);

  const visibleCount = selectedPlatform === "TotalPass" ? 1 : wellhubPlan.people;
  const visiblePeople = people.slice(0, visibleCount);

  const updatePerson = (index: number, key: keyof Person, value: string) => {
    const formatted = key === "cpf" ? formatCpf(value) : key === "telefone" ? formatPhone(value) : key === "nascimento" ? formatDate(value) : value;
    setPeople((prev) => prev.map((p, i) => (i === index ? { ...p, [key]: formatted } : p)));
    const field = `p${index}-${key}`;
    setFieldErrors((prev) => { const next = { ...prev }; delete next[field]; return next; });
    setSubmitError("");
  };

  const personLabel = (index: number) => (index === 0 ? "Titular" : `Participante ${index + 1}`);

  return (
    <main className="checkout-page" data-payment-in-progress={submitting || showCheckout ? "true" : undefined}>
      <header className="checkout-page-header">
        <div className="container checkout-page-header-inner">
          <a className="vt-brand" href="/" aria-label="Vantta Clube - página inicial">
            <span className="vt-brand-symbol" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none"><path d="M4 4l8 16L20 4h-4.2L12 12.4 8.2 4H4z" fill="currentColor" /><path d="M17.5 3.5c1.8.2 3 1.4 3.2 3.2-1.8-.2-3-1.4-3.2-3.2z" fill="#b8e62e" /></svg></span>
            <span className="vt-brand-word">vantta<small>CLUBE</small></span>
          </a>
          <a className="checkout-back-link" href="/"><ArrowLeft size={16} /> Voltar aos planos</a>
        </div>
      </header>

      <section className="checkout-section checkout-page-section">
        <div className="container checkout-container">
          <div className="checkout-heading">
            <span className="checkout-eyebrow">UM CLUBE, MUITAS VANTAGENS</span>
            <h1>{selectedPlatform === "TotalPass" ? "Crie sua conta Vantta antes do pagamento." : "Informe seus dados para contratar."}</h1>
            <div className="checkout-steps" aria-label={selectedPlatform === "TotalPass" ? "Etapas: plataforma, criação da conta e pagamento" : "Etapas: plataforma, dados para pagamento e Pix"}><span className="is-active">1 · Plataforma</span><span>2 · {selectedPlatform === "TotalPass" ? "Criar conta" : "Seus dados"}</span><span>3 · Pix</span></div>
            <p>{selectedPlatform === "TotalPass" ? "Escolha a plataforma, informe seus dados para criar sua conta Vantta e, em seguida, siga para o pagamento da associação via Pix." : "Escolha a plataforma e informe os dados necessários para preencher o pagamento. A contratação Wellhub segue direto para o Pix, sem criar uma conta Vantta antes."}</p>
          </div>

          {showCheckout ? (
            <div className="checkout-form pay-panel">
              <span className="checkout-eyebrow">PAGAMENTO VIA PIX</span>
              <h2>{selectedPlatform === "TotalPass" ? "Sua conta foi criada. Agora conclua o Pix." : "Seus dados estão prontos. Agora conclua o Pix."}</h2>
              <p className="pay-sub">{selectedPlatform === "TotalPass" ? "Seu cadastro foi recebido e seus dados já vão preenchidos para o pagamento." : "Seus dados serão enviados ao checkout para facilitar o pagamento, sem criar uma conta Vantta nesta etapa."} Para concluir, pague a associação anual via Pix no botão abaixo.</p>
              <div className="pay-lines">
                <div><span>{selectedPlatform === "TotalPass" ? selectedPlan.name : `${selectedPlan.name} · Wellhub`} — associação anual</span><strong>{brl(selectedPlan.value)}</strong></div>
                <div className="pay-total"><span>Total no Pix</span><strong>{brl(selectedPlan.value)}</strong></div>
              </div>
              <p className="pay-note">Mensalidade do app é separada e paga no aplicativo. Após a confirmação do Pix, nossa equipe libera seu acesso e te chama no WhatsApp.</p>
              {resolvedCheckout ? (
                <a
                  className="checkout-submit pay-button"
                  href={resolvedCheckout.url}
                  onClick={() => trackFunnelEvent({
                    event_name: "pix_checkout_opened",
                    route: "/contratar",
                    plan: selectedPlan.name,
                    gateway: resolvedCheckout.gatewayNome,
                    payment_method: "pix",
                  })}
                >
                  Pagar {brl(selectedPlan.value)} no Pix <ArrowRight size={18} />
                </a>
              ) : (
                <p role="status" className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm font-semibold text-amber-900">
                  {checkoutUnavailable
                    ? "No momento, não encontramos uma opção de Pix disponível para este plano. Tente novamente mais tarde ou fale com nossa equipe."
                    : "Estamos verificando as opções de pagamento…"}
                </p>
              )}
              <p className="checkout-secure"><ShieldCheck size={16} /> Pagamento processado com segurança. Precisa de ajuda? <a href={WHATSAPP_URL} target="_blank" rel="noreferrer">Chamar no WhatsApp</a></p>
              <button type="button" className="pay-back" onClick={()=>setShowCheckout(false)}>Voltar e revisar dados</button>
            </div>
          ) : (
          <form
            className="checkout-form"
            noValidate
            onSubmit={async (event) => {
              event.preventDefault();
              if (submittingRef.current) return;
              const form = event.currentTarget;

              // Friendly validation, person by person.
              const problems: Array<[string, string]> = [];
              visiblePeople.forEach((p, i) => {
                const who = personLabel(i);
                if (p.nome.trim().length < 3) problems.push([`p${i}-nome`, `Informe o nome completo do ${who.toLowerCase()}.`]);
                if (!isValidCpf(p.cpf)) problems.push([`p${i}-cpf`, `Informe um CPF válido para o ${who.toLowerCase()}.`]);
                if (!validBirthDate(p.nascimento)) problems.push([`p${i}-nascimento`, `Informe a data de nascimento do ${who.toLowerCase()} (DD/MM/AAAA).`]);
                if (digits(p.telefone).length < 10 || digits(p.telefone).length > 11) problems.push([`p${i}-telefone`, `Informe um WhatsApp válido com DDD para o ${who.toLowerCase()}.`]);
                if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email.trim())) problems.push([`p${i}-email`, `Informe um e-mail válido para o ${who.toLowerCase()}.`]);
              });
              if (digits(cep).length !== 8) problems.push(["cep", "Informe um CEP com 8 dígitos."]);
              if (!accepted) problems.push(["aceite", "É preciso aceitar os Termos e a Política de Privacidade para continuar."]);

              // Clear previous custom validity, then set current ones.
              form.querySelectorAll("input").forEach((input) => input.setCustomValidity(""));
              for (const [name, message] of problems) {
                const input = form.elements.namedItem(name);
                if (input instanceof HTMLInputElement) input.setCustomValidity(message);
              }
              setFieldErrors(Object.fromEntries(problems));
              setSubmitError(problems.length ? "Revise os campos indicados antes de continuar." : "");
              if (problems.length > 0) {
                const first = form.elements.namedItem(problems[0][0]);
                if (first instanceof HTMLElement) first.focus();
                return;
              }
              submittingRef.current = true;
              setSubmitting(true);
              setNotice(false);

              const titular = visiblePeople[0];
              const participantsText = visiblePeople
                .map((p, i) => `${personLabel(i)}: ${p.nome.trim()} | CPF ${p.cpf} | Nasc. ${p.nascimento} | WhatsApp ${p.telefone} | ${p.email.trim()}`)
                .join(" ; ");

              try {
              // Resolve apenas links Pix de gateways cadastradas, ativas e em ordem de prioridade.
              const checkout = await resolveCheckout(selectedPlan.name, titular, selectedPayment);
              setResolvedCheckout(checkout);
              setCheckoutUnavailable(!checkout);

              const basePayload = {
                plano: selectedPlan.name,
                preco: selectedPlan.price,
                plataforma: selectedPlatform,
                // Participants ride along readably until a dedicated column exists.
                pagamento: `${selectedPayment} | Participantes (${visibleCount}): ${participantsText}`,
                nome: titular.nome.trim(),
                cpf: titular.cpf,
                email: titular.email.trim(),
                telefone: titular.telefone,
                cep,
                status: "novo",
              };
              if (selectedPlatform === "TotalPass") {
                const signupController = new AbortController();
                const signupTimeout = window.setTimeout(() => signupController.abort(), 15000);
                const postSignup = (payload: Record<string, unknown>) =>
                  fetch(`${SUPABASE_URL}/rest/v1/heropass_cadastros`, {
                    method: "POST",
                    headers: {
                      apikey: SUPABASE_PUBLISHABLE_KEY,
                      Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
                      "Content-Type": "application/json",
                      Prefer: "return=minimal",
                    },
                    body: JSON.stringify(payload),
                    keepalive: true,
                    signal: signupController.signal,
                  });

                try {
                  let response = await postSignup({
                    ...basePayload,
                    ...(checkout ? { gateway: checkout.gatewayNome, taxa: 0, valor_total: selectedPlan.value } : {}),
                  });
                  if (!response.ok) response = await postSignup(basePayload);
                  if (!response.ok) throw new Error(`HTTP ${response.status}`);
                } finally {
                  window.clearTimeout(signupTimeout);
                }
              }

              if (checkout) {
                trackFunnelEvent({
                  event_name: "checkout_ready",
                  route: "/contratar",
                  plan: selectedPlan.name,
                  gateway: checkout.gatewayNome,
                  payment_method: "pix",
                });
              }
              setShowCheckout(true);
              window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
              } catch {
                setSubmitError("Não foi possível concluir seu cadastro agora. Seus dados continuam preenchidos; tente novamente.");
              } finally {
                submittingRef.current = false;
                setSubmitting(false);
              }
            }}
          >
            <div className="checkout-plan-summary">
              <div>
                <span>RESUMO DA SUA ESCOLHA</span>
                <strong>{selectedPlatform === "TotalPass" ? selectedPlan.name : `${selectedPlan.name} · Wellhub`}</strong>
                <small className="checkout-summary-note">
                  {selectedPlatform === "TotalPass"
                    ? "1 titular + até 4 dependentes"
                    : `${wellhubPlan.people} ${wellhubPlan.people === 1 ? "participante" : "participantes"}`}
                  {" "}· associação anual
                </small>
              </div>
              <div className="checkout-summary-total" aria-live="polite" aria-atomic="true">
                <span>TOTAL DA ASSOCIAÇÃO ANUAL</span>
                <strong className="checkout-plan-price">{selectedPlan.price}<small>/ano</small></strong>
              </div>
              <ul className="checkout-summary-perks">
                <li><Check size={15} /> Mensalidade do app paga separada, no aplicativo</li>
                <li><Check size={15} /> Atendimento da nossa equipe no WhatsApp</li>
              </ul>
            </div>

            <div className="checkout-choice-group checkout-first-group">
              <div className="checkout-choice-heading">
                <span>01</span>
                <div><strong>Qual plataforma você deseja?</strong><small>Escolha uma opção para sua adesão.</small></div>
              </div>
              <div className="checkout-choice-grid">
                <label className={`checkout-choice-card ${selectedPlatform === "Wellhub" ? "is-selected" : ""}`}>
                  <input type="radio" name="plataforma" value="Wellhub" checked={selectedPlatform === "Wellhub"} onChange={() => {
                    setSelectedPlatform("Wellhub");
                    trackFunnelEvent({ event_name: "plan_selected", route: "/contratar", plan: wellhubPlan.name });
                  }} />
                  <span className="checkout-choice-radio" />
                  <strong className="checkout-wellhub-word">Wellhub</strong>
                  <small>a partir de R$ 149,90/ano</small>
                </label>
                <label className={`checkout-choice-card ${selectedPlatform === "TotalPass" ? "is-selected" : ""}`}>
                  <input type="radio" name="plataforma" value="TotalPass" checked={selectedPlatform === "TotalPass"} onChange={() => {
                    setSelectedPlatform("TotalPass");
                    trackFunnelEvent({ event_name: "plan_selected", route: "/contratar", plan: totalPassPlan.name });
                  }} />
                  <span className="checkout-choice-radio" />
                  <strong className="checkout-totalpass-word">TotalPass</strong>
                  <small>R$ 250,00/ano · titular + 4 dependentes</small>
                </label>
              </div>
              {selectedPlatform === "TotalPass" ? null : (
                <div className="checkout-plan-options" role="radiogroup" aria-label="Tamanho do plano Wellhub">
                  {plans.map((item) => (
                    <label className={`checkout-payment-option ${wellhubPlan.name === item.name ? "is-selected" : ""}`} key={item.name}>
                      <input type="radio" name="plano-wellhub" value={item.name} checked={wellhubPlan.name === item.name} onChange={() => {
                        setWellhubPlan(item);
                        trackFunnelEvent({ event_name: "plan_selected", route: "/contratar", plan: item.name });
                      }} />
                      <span className="checkout-choice-radio" />
                      <strong>{item.name}</strong>
                      <small>{item.price}/ano</small>
                    </label>
                  ))}
                </div>
              )}
            </div>

            <div className="checkout-choice-group">
              <div className="checkout-choice-heading">
                <span>02</span>
                <div>
                  <strong>{visibleCount === 1 ? "Dados do titular" : "Dados dos participantes"}</strong>
                  <small>
                    {selectedPlatform === "TotalPass"
                      ? "Só os dados do titular. Os dependentes a gente cadastra com você depois."
                      : `Preencha os dados de ${wellhubPlan.people === 1 ? "você" : `cada um dos ${wellhubPlan.people} participantes`}.`}
                  </small>
                </div>
              </div>

              {visiblePeople.map((person, index) => (
                <fieldset className="checkout-person" key={index}>
                  <legend>
                    {personLabel(index)}
                                      </legend>
                  <div className="checkout-fields">
                    <label className="checkout-field checkout-field-full">
                      <span>Nome completo</span>
                      <input id={`p${index}-nome`} name={`p${index}-nome`} type="text" placeholder="Digite o nome completo" autoComplete={index === 0 ? "name" : "off"} value={person.nome} onChange={(e) => updatePerson(index, "nome", e.target.value)} aria-invalid={!!fieldErrors[`p${index}-nome`]} aria-describedby={fieldErrors[`p${index}-nome`] ? `p${index}-nome-error` : undefined} required />
                      {fieldErrors[`p${index}-nome`] && <small id={`p${index}-nome-error`} className="checkout-field-error">{fieldErrors[`p${index}-nome`]}</small>}
                    </label>
                    <label className="checkout-field">
                      <span>CPF</span>
                      <input id={`p${index}-cpf`} name={`p${index}-cpf`} type="text" inputMode="numeric" placeholder="000.000.000-00" autoComplete="off" maxLength={14} value={person.cpf} onChange={(e) => updatePerson(index, "cpf", e.target.value)} aria-invalid={!!fieldErrors[`p${index}-cpf`]} aria-describedby={fieldErrors[`p${index}-cpf`] ? `p${index}-cpf-error` : undefined} required />
                      {fieldErrors[`p${index}-cpf`] && <small id={`p${index}-cpf-error`} className="checkout-field-error">{fieldErrors[`p${index}-cpf`]}</small>}
                    </label>
                    <label className="checkout-field">
                      <span>Data de nascimento</span>
                      <input id={`p${index}-nascimento`} name={`p${index}-nascimento`} type="text" inputMode="numeric" placeholder="DD/MM/AAAA" autoComplete={index === 0 ? "bday" : "off"} maxLength={10} value={person.nascimento} onChange={(e) => updatePerson(index, "nascimento", e.target.value)} aria-invalid={!!fieldErrors[`p${index}-nascimento`]} aria-describedby={fieldErrors[`p${index}-nascimento`] ? `p${index}-nascimento-error` : undefined} required />
                      {fieldErrors[`p${index}-nascimento`] && <small id={`p${index}-nascimento-error`} className="checkout-field-error">{fieldErrors[`p${index}-nascimento`]}</small>}
                    </label>
                    <label className="checkout-field">
                      <span>WhatsApp</span>
                      <input id={`p${index}-telefone`} name={`p${index}-telefone`} type="tel" placeholder="(00) 00000-0000" autoComplete={index === 0 ? "tel" : "off"} maxLength={15} value={person.telefone} onChange={(e) => updatePerson(index, "telefone", e.target.value)} aria-invalid={!!fieldErrors[`p${index}-telefone`]} aria-describedby={fieldErrors[`p${index}-telefone`] ? `p${index}-telefone-error` : undefined} required />
                      {fieldErrors[`p${index}-telefone`] && <small id={`p${index}-telefone-error`} className="checkout-field-error">{fieldErrors[`p${index}-telefone`]}</small>}
                    </label>
                    <label className="checkout-field">
                      <span>E-mail</span>
                      <input id={`p${index}-email`} name={`p${index}-email`} type="email" placeholder="seu@email.com" autoComplete={index === 0 ? "email" : "off"} value={person.email} onChange={(e) => updatePerson(index, "email", e.target.value)} aria-invalid={!!fieldErrors[`p${index}-email`]} aria-describedby={fieldErrors[`p${index}-email`] ? `p${index}-email-error` : undefined} required />
                      {fieldErrors[`p${index}-email`] && <small id={`p${index}-email-error`} className="checkout-field-error">{fieldErrors[`p${index}-email`]}</small>}
                    </label>
                    {index === 0 && (
                      <label className="checkout-field">
                        <span>CEP</span>
                        <input id="cep" name="cep" type="text" inputMode="numeric" placeholder="00000-000" autoComplete="postal-code" maxLength={9} value={cep} onChange={(e) => { setCep(formatCep(e.target.value)); setFieldErrors((prev) => { const next = { ...prev }; delete next.cep; return next; }); setSubmitError(""); }} aria-invalid={!!fieldErrors.cep} aria-describedby={fieldErrors.cep ? "cep-error" : undefined} required />
                        {fieldErrors.cep && <small id="cep-error" className="checkout-field-error">{fieldErrors.cep}</small>}
                      </label>
                    )}
                  </div>
                </fieldset>
              ))}

                          </div>

            <div className="checkout-choice-group">
              <div className="checkout-choice-heading">
                <span>03</span>
                <div><strong>Como prefere pagar?</strong><small>Selecione a forma de pagamento.</small></div>
              </div>
              <div className="checkout-payment-grid">
                {[
                  { name: "Pix", note: "À vista · aprovação rápida" },
                ].map((method) => (
                  <label className={`checkout-payment-option ${selectedPayment === method.name ? "is-selected" : ""}`} key={method.name}>
                    <input type="radio" name="pagamento" value={method.name} checked={selectedPayment === method.name} onChange={() => setSelectedPayment(method.name)}
                    onClick={() => trackFunnelEvent({
                      event_name: "payment_method_selected",
                      route: "/contratar",
                      plan: selectedPlan.name,
                      payment_method: "pix",
                    })} />
                    <span className="checkout-choice-radio" />
                    <strong>{method.name}</strong>
                    <small>{method.note}</small>
                  </label>
                ))}
              </div>
              <p className="checkout-payment-note">Pagamento somente via Pix, pelo valor do plano escolhido, sem taxa adicional.</p>
            </div>

            <label className="checkout-terms">
              <input
                name="aceite"
                type="checkbox"
                checked={accepted}
                onChange={(e) => { setAccepted(e.target.checked); e.currentTarget.setCustomValidity(""); }}
              />
              <span>
                Li e aceito os <a href="/termos" target="_blank" rel="noreferrer">Termos de Uso</a> e a{" "}
                <a href="/privacidade" target="_blank" rel="noreferrer">Política de Privacidade</a> do Vantta Clube.
              </span>
            </label>

            {submitError && <div className="checkout-error-summary" role="alert" aria-live="assertive">{submitError}</div>}
            <button className="checkout-submit" type="submit" disabled={submitting} aria-busy={submitting}>
              {submitting
                ? selectedPlatform === "TotalPass" ? "Criando sua conta…" : "Preparando pagamento…"
                : selectedPlatform === "TotalPass" ? "Criar conta e continuar para o Pix" : "Continuar para o pagamento Pix"} <ArrowRight size={18} />
            </button>
            {notice && (
              <p className="checkout-notice" role="status">
                Não foi possível abrir o WhatsApp automaticamente. Verifique se o navegador bloqueou a nova janela e tente novamente.
              </p>
            )}
            <p className="checkout-secure"><ShieldCheck size={16} /> Seus dados estão protegidos e são usados só para sua associação.</p>
            <p className="checkout-privacy">Seus dados serão utilizados para dar andamento à sua solicitação de associação ao Vantta Clube.</p>
          </form>
          )}
        </div>
      </section>
      <footer className="checkout-page-footer">© {new Date().getFullYear()} Vantta Clube. Todos os direitos reservados.</footer>
    </main>
  );
}
