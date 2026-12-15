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
      { title: "Contratação | Vantta Clube" },
      { name: "description", content: "Preencha seus dados para solicitar sua associação ao Vantta Clube." },
    ],
  }),
  component: CheckoutPage,
});

const plans = [
  { name: "Individual", price: "R$ 149,90" },
  { name: "Duplo", price: "R$ 269,90" },
  { name: "Triplo", price: "R$ 369,90" },
  { name: "Quarteto", price: "R$ 469,90" },
];
const totalPassPlan = { name: "TotalPass Família", price: "R$ 250,00" };

function formatCpf(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  return digits
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
}

function CheckoutPage() {
  const { plano } = Route.useSearch();
  const [wellhubPlan, setWellhubPlan] = useState(
    () => plans.find((item) => item.name === plano) ?? plans[0],
  );
  const [selectedPlatform, setSelectedPlatform] = useState(
    plano === "TotalPass" ? "TotalPass" : "Wellhub",
  );
  const selectedPlan = selectedPlatform === "TotalPass" ? totalPassPlan : wellhubPlan;
  const [selectedPayment, setSelectedPayment] = useState("Pix");
  const [notice, setNotice] = useState(false);
  const [receipt, setReceipt] = useState<File | null>(null);
  const [receiptError, setReceiptError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  return (
    <main className="checkout-page">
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
            <h1>Vamos preparar sua associação?</h1>
            <p>Informe seus dados, escolha sua plataforma e indique como deseja pagar a associação anual. A mensalidade do app é separada e paga no aplicativo.</p>
          </div>

          <form
            className="checkout-form"
            onSubmit={async (event) => {
              event.preventDefault();
              if (submitting) return;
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
              if (receipt && receipt.size > 10 * 1024 * 1024) {
                setReceiptError("O comprovante passa de 10 MB. Envie uma foto ou PDF menor, por favor.");
                return;
              }

              setSubmitting(true);
              setNotice(false);

              // Open the tab synchronously (still inside the click) so popup
              // blockers don't stop it while we upload; navigate it afterwards.
              // Note: window.open with "noopener" returns null even on success in
              // some browsers, which triggered a false "blocked" notice. Open
              // without it and sever the opener manually instead.
              const opened = window.open("", "_blank");
              if (opened) {
                opened.opener = null;
              }

              const withTimeout = async (promise: Promise<unknown>, ms: number) => {
                let timer: ReturnType<typeof setTimeout> | undefined;
                try {
                  await Promise.race([
                    promise,
                    new Promise((resolve) => { timer = setTimeout(resolve, ms); }),
                  ]);
                } finally {
                  if (timer) clearTimeout(timer);
                }
              };

              // Upload the payment receipt (optional) and save the signup in
              // Supabase so the team can follow up in real time. Never block
              // the customer: any failure still opens WhatsApp.
              let comprovantePath: string | null = null;
              const saveSignup = (async () => {
                if (receipt) {
                  const ext = (receipt.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
                  const path = `${Date.now()}-${crypto.randomUUID()}.${ext}`;
                  try {
                    const upload = await fetch(`${SUPABASE_URL}/storage/v1/object/comprovantes/${path}`, {
                      method: "POST",
                      headers: {
                        apikey: SUPABASE_PUBLISHABLE_KEY,
                        Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
                        "Content-Type": receipt.type || "application/octet-stream",
                        "x-upsert": "false",
                      },
                      body: receipt,
                    });
                    if (upload.ok) {
                      comprovantePath = path;
                    } else {
                      console.error("Falha ao enviar comprovante:", upload.status);
                    }
                  } catch (error) {
                    console.error("Falha ao enviar comprovante:", error);
                  }
                }

                try {
                  const response = await fetch(`${SUPABASE_URL}/rest/v1/heropass_cadastros`, {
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
                      comprovante_path: comprovantePath,
                    }),
                    keepalive: true,
                  });
                  if (!response.ok) {
                    console.error("Falha ao salvar cadastro no Supabase:", response.status);
                  }
                } catch (error) {
                  console.error("Falha ao salvar cadastro no Supabase:", error);
                }
              })();

              // Wait for upload + insert, but never trap the customer.
              await withTimeout(saveSignup, 8000);

              const message = [
                "Olá! Quero solicitar minha associação ao Vantta Clube.",
                "",
                `Plano escolhido: ${selectedPlan.name} (${selectedPlan.price})`,
                `Plataforma: ${selectedPlatform}`,
                `Forma de pagamento: ${selectedPayment}`,
                ...(receipt ? ["Comprovante: anexado no formulário"] : []),
                "",
                `Nome completo: ${field("nome")}`,
                `CPF: ${field("cpf")}`,
                `E-mail: ${field("email")}`,
                `Telefone / WhatsApp: ${field("telefone")}`,
                `CEP: ${field("cep")}`,
              ].join("\n");

              const whatsappUrl = `${WHATSAPP_URL}?text=${encodeURIComponent(message)}`;
              if (opened && !opened.closed) {
                opened.location.href = whatsappUrl;
                setNotice(false);
              } else {
                setNotice(true);
              }
              setSubmitting(false);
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
                  <small>R$ 250,00/ano · titular + 4 dependentes</small>
                </label>
              </div>
              {selectedPlatform === "TotalPass" ? (
                <p className="checkout-payment-note">TotalPass Família: R$ 250,00/ano para 1 titular e até 4 dependentes. Mensalidade do app separada.</p>
              ) : (
                <div className="checkout-plan-options" role="radiogroup" aria-label="Tamanho do plano Wellhub">
                  {plans.map((item) => (
                    <label className={`checkout-payment-option ${wellhubPlan.name === item.name ? "is-selected" : ""}`} key={item.name}>
                      <input type="radio" name="plano-wellhub" value={item.name} checked={wellhubPlan.name === item.name} onChange={() => setWellhubPlan(item)} />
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

            <div className="checkout-choice-group">
              <div className="checkout-choice-heading">
                <span>03</span>
                <div><strong>Já pagou? Anexe o comprovante</strong><small>Opcional — foto ou PDF de até 10 MB. Ajuda a liberar sua adesão mais rápido.</small></div>
              </div>
              <label className="checkout-field checkout-field-full">
                <span>Comprovante de pagamento (foto ou PDF)</span>
                <input
                  name="comprovante"
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0] ?? null;
                    if (file && file.size > 10 * 1024 * 1024) {
                      setReceipt(null);
                      setReceiptError("O comprovante passa de 10 MB. Envie uma foto ou PDF menor, por favor.");
                      event.currentTarget.value = "";
                      return;
                    }
                    setReceipt(file);
                    setReceiptError("");
                  }}
                />
              </label>
              {receipt && <p className="checkout-receipt-name">Arquivo escolhido: {receipt.name}</p>}
              {receiptError && <p className="checkout-receipt-error" role="alert">{receiptError}</p>}
            </div>

            <button className="checkout-submit" type="submit" disabled={submitting}>
              {submitting ? "Enviando..." : "Continuar"} <ArrowRight size={18} />
            </button>
            {notice && (
              <p className="checkout-notice" role="status">
                Não foi possível abrir o WhatsApp automaticamente. Verifique se o navegador bloqueou a nova janela e tente novamente.
              </p>
            )}
            <p className="checkout-privacy">Seus dados serão utilizados para dar andamento à sua solicitação de associação ao Vantta Clube.</p>
          </form>
        </div>
      </section>
      <footer className="checkout-page-footer">© {new Date().getFullYear()} Vantta Clube. Todos os direitos reservados.</footer>
    </main>
  );
}
