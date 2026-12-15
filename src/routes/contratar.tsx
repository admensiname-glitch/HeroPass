import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, WHATSAPP_URL } from "@/lib/site-config";

export const Route = createFileRoute("/contratar")({
  validateSearch: (search: Record<string, unknown>) => ({
    plano: typeof search.plano === "string" ? search.plano : "Individual",
  }),
  head: () => ({
    meta: [
      { title: "Contratação | HeroPass" },
      { name: "description", content: "Preencha seus dados para solicitar sua adesão HeroPass." },
    ],
  }),
  component: CheckoutPage,
});

const plans = [
  { name: "Individual", price: "R$ 149,90" },
  { name: "Duplo", price: "R$ 269,90" },
  { name: "Triplo", price: "R$ 369,90" },
  { name: "Quarteto", price: "R$ 449,90" },
];

function formatCpf(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  return digits
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
}

function CheckoutPage() {
  const { plano } = Route.useSearch();
  const selectedPlan = plans.find((item) => item.name === plano) ?? plans[0];
  const [selectedPlatform, setSelectedPlatform] = useState("Wellhub");
  const [selectedPayment, setSelectedPayment] = useState("Pix");
  const [notice, setNotice] = useState(false);

  return (
    <main className="checkout-page">
      <header className="checkout-page-header">
        <div className="container checkout-page-header-inner">
          <a className="brand" href="/" aria-label="HeroPass - página inicial">
            <span className="brand-symbol" aria-hidden="true">H<span /></span>
            <span className="brand-word">Hero<span>Pass</span></span>
          </a>
          <a className="checkout-back-link" href="/"><ArrowLeft size={16} /> Voltar aos planos</a>
        </div>
      </header>

      <section className="checkout-section checkout-page-section">
        <div className="container checkout-container">
          <div className="checkout-heading">
            <span className="checkout-eyebrow">SUA JORNADA COMEÇA AQUI</span>
            <h1>Vamos preparar sua adesão?</h1>
            <p>Informe seus dados, escolha sua plataforma e indique como deseja pagar.</p>
          </div>

          <form
            className="checkout-form"
            onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const data = new FormData(form);
              const field = (name: string) => String(data.get(name) ?? "").trim();
              const digits = (name: string) => field(name).replace(/\D/g, "");

              const validations: Array<[string, boolean, string]> = [
                ["nome", field("nome").length >= 3, "Informe seu nome completo."],
                ["cpf", digits("cpf").length === 11, "Informe um CPF com 11 dígitos."],
                ["email", /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(field("email")), "Informe um e-mail válido."],
                ["telefone", digits("telefone").length >= 10 && digits("telefone").length <= 11, "Informe um telefone/WhatsApp válido com DDD."],
                ["cep", digits("cep").length === 8, "Informe um CEP com 8 dígitos."],
              ];

              for (const [name, valid, message] of validations) {
                const input = form.elements.namedItem(name);
                if (input instanceof HTMLInputElement) {
                  input.setCustomValidity(valid ? "" : message);
                }
              }
              if (!form.reportValidity()) return;

              // Save the signup in Supabase so the team can follow up in real time.
              // Never block the customer: if the insert fails, still open WhatsApp.
              fetch(`${SUPABASE_URL}/rest/v1/heropass_cadastros`, {
                method: "POST",
                headers: {
                  apikey: SUPABASE_PUBLISHABLE_KEY,
                  Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
                  "Content-Type": "application/json",
                  Prefer: "return=minimal",
                },
                body: JSON.stringify({
                  plano: selectedPlan.name,
                  preco: selectedPlan.price,
                  plataforma: selectedPlatform,
                  pagamento: selectedPayment,
                  nome: field("nome"),
                  cpf: field("cpf"),
                  email: field("email"),
                  telefone: field("telefone"),
                  cep: field("cep"),
                }),
                keepalive: true,
              })
                .then((response) => {
                  if (!response.ok) {
                    console.error("Falha ao salvar cadastro no Supabase:", response.status);
                  }
                })
                .catch((error) => {
                  console.error("Falha ao salvar cadastro no Supabase:", error);
                });

              const message = [
                "Olá! Quero solicitar minha adesão ao HeroPass.",
                "",
                `Plano escolhido: ${selectedPlan.name} (${selectedPlan.price})`,
                `Plataforma: ${selectedPlatform}`,
                `Forma de pagamento: ${selectedPayment}`,
                "",
                `Nome completo: ${field("nome")}`,
                `CPF: ${field("cpf")}`,
                `E-mail: ${field("email")}`,
                `Telefone / WhatsApp: ${field("telefone")}`,
                `CEP: ${field("cep")}`,
              ].join("\n");

              // Note: window.open with "noopener" returns null even on success in
              // some browsers, which triggered a false "blocked" notice. Open
              // without it and sever the opener manually instead.
              const opened = window.open(
                `${WHATSAPP_URL}?text=${encodeURIComponent(message)}`,
                "_blank",
              );
              if (opened) {
                opened.opener = null;
              }
              setNotice(!opened || opened.closed);
            }}
          >
            <div className="checkout-plan-summary">
              <div>
                <span>PLANO ESCOLHIDO</span>
                <strong>{selectedPlan.name}</strong>
              </div>
              <strong className="checkout-plan-price">{selectedPlan.price}</strong>
            </div>

            <div className="checkout-fields">
              <label className="checkout-field checkout-field-full">
                <span>Nome completo</span>
                <input name="nome" type="text" placeholder="Digite seu nome completo" autoComplete="name" required />
              </label>
              <label className="checkout-field">
                <span>CPF</span>
                <input
                  name="cpf"
                  type="text"
                  inputMode="numeric"
                  placeholder="000.000.000-00"
                  autoComplete="off"
                  maxLength={14}
                  onChange={(event) => { event.currentTarget.value = formatCpf(event.currentTarget.value); }}
                  required
                />
              </label>
              <label className="checkout-field">
                <span>E-mail</span>
                <input name="email" type="email" placeholder="seu@email.com" autoComplete="email" required />
              </label>
              <label className="checkout-field">
                <span>Telefone / WhatsApp</span>
                <input name="telefone" type="tel" placeholder="(00) 00000-0000" autoComplete="tel" required />
              </label>
              <label className="checkout-field">
                <span>CEP</span>
                <input name="cep" type="text" inputMode="numeric" placeholder="00000-000" autoComplete="postal-code" maxLength={9} required />
              </label>
            </div>

            <div className="checkout-choice-group">
              <div className="checkout-choice-heading">
                <span>01</span>
                <div><strong>Qual plataforma você deseja?</strong><small>Escolha uma opção para sua adesão.</small></div>
              </div>
              <div className="checkout-choice-grid">
                <label className={`checkout-choice-card ${selectedPlatform === "Wellhub" ? "is-selected" : ""}`}>
                  <input type="radio" name="plataforma" value="Wellhub" checked={selectedPlatform === "Wellhub"} onChange={() => setSelectedPlatform("Wellhub")} />
                  <span className="checkout-choice-radio" />
                  <strong className="checkout-wellhub-word">wellhub</strong>
                </label>
                <label className={`checkout-choice-card ${selectedPlatform === "TotalPass" ? "is-selected" : ""}`}>
                  <input type="radio" name="plataforma" value="TotalPass" checked={selectedPlatform === "TotalPass"} onChange={() => setSelectedPlatform("TotalPass")} />
                  <span className="checkout-choice-radio" />
                  <strong className="checkout-totalpass-word"><span>Total</span><span>Pass</span></strong>
                </label>
              </div>
            </div>

            <div className="checkout-choice-group">
              <div className="checkout-choice-heading">
                <span>02</span>
                <div><strong>Como prefere pagar?</strong><small>Selecione a forma de pagamento.</small></div>
              </div>
              <div className="checkout-payment-grid">
                {[
                  { name: "Pix", note: "À vista" },
                  { name: "Cartão de crédito", note: "Em até 12x*" },
                  { name: "Boleto", note: "Pagamento via boleto" },
                ].map((method) => (
                  <label className={`checkout-payment-option ${selectedPayment === method.name ? "is-selected" : ""}`} key={method.name}>
                    <input type="radio" name="pagamento" value={method.name} checked={selectedPayment === method.name} onChange={() => setSelectedPayment(method.name)} />
                    <span className="checkout-choice-radio" />
                    <strong>{method.name}</strong>
                    <small>{method.note}</small>
                  </label>
                ))}
              </div>
              <p className="checkout-payment-note">*No cartão de crédito, os juros são por conta do cliente.</p>
            </div>

            <button className="checkout-submit" type="submit">Continuar <ArrowRight size={18} /></button>
            {notice && (
              <p className="checkout-notice" role="status">
                Não foi possível abrir o WhatsApp automaticamente. Verifique se o navegador bloqueou a nova janela e tente novamente.
              </p>
            )}
            <p className="checkout-privacy">Seus dados serão utilizados para dar andamento à sua solicitação de adesão HeroPass.</p>
          </form>
        </div>
      </section>
      <footer className="checkout-page-footer">© {new Date().getFullYear()} HeroPass. Todos os direitos reservados.</footer>
    </main>
  );
}
