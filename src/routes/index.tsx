import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Dumbbell,
  HeartPulse,
  FileText,
  MessageCircle,
} from "lucide-react";


export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "HeroPass | Seu próximo nível começa aqui" },
      {
        name: "description",
        content:
          "Escolha entre Gympass e TotalPass. Conheça os planos de adesão do HeroPass e conte com acompanhamento da nossa equipe.",
      },
    ],
    links: [
      {
        rel: "preconnect",
        href: "https://fonts.googleapis.com",
      },
      {
        rel: "preconnect",
        href: "https://fonts.gstatic.com",
        crossOrigin: "anonymous",
      },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&family=Sora:wght@400;500;600;700;800&family=Oswald:wght@500;600;700&display=swap",
      },
    ],
  }),
  component: HomePage,
});

const faqs = [
  {
    question: "O que muda entre Individual, Duplo, Triplo e Quarteto?",
    answer: "O Individual custa R$ 149,90. No Duplo, duas adesões sairiam por R$ 299,80, mas o plano custa R$ 269,90: você economiza R$ 29,90. No Triplo, três individuais sairiam por R$ 449,70, mas o plano custa R$ 369,90: economia de R$ 79,80. No Quarteto, quatro individuais sairiam por R$ 599,60, mas o plano custa R$ 449,90: economia de R$ 149,70. Quanto mais pessoas no plano, maior a economia total.",
  },
  {
    question: "Qual a diferença entre Wellhub e TotalPass?",
    answer: "As redes exclusivas ajudam a diferenciar as opções. No Wellhub: Bodytech/Fórmula, Bluefit, Cia Athletica, Selfit e Panobianco. No TotalPass: Smart Fit, Bio Ritmo, Vidya, Velocity e Race. A disponibilidade depende da cidade e do plano; confira a rede no aplicativo antes de escolher.",
  },
  {
    question: "Como funcionam as contas para mais pessoas?",
    answer: "No Wellhub, cada participante usa sua própria conta. No TotalPass, há um titular e dependentes, conforme as regras da plataforma.",
  },
  {
    question: "A ativação é automática após o pagamento?",
    answer: "Não. Após a confirmação do pagamento, o pedido passa pela validação interna da HeroPass e pelas etapas necessárias da plataforma.",
  },
  {
    question: "Quais são as formas de pagamento?",
    answer: "Pix à vista, cartão de crédito em até 12x (juros por conta do cliente) ou boleto bancário.",
  },
  {
    question: "Qualquer pessoa pode ser aprovada?",
    answer: "Sim. Após o pagamento, a solicitação segue para o processo de validação e aprovação da HeroPass.",
  },
  {
    question: "O valor é uma mensalidade?",
    answer: "Não. A adesão HeroPass é anual. A mensalidade do Wellhub ou TotalPass é paga separadamente à plataforma.",
  },
];

function BrandMark() {
  return (
    <a className="brand" href="#inicio" aria-label="HeroPass - início">
      <span className="brand-symbol" aria-hidden="true">
        H<span />
      </span>
      <span className="brand-word">
        Hero<span>Pass</span>
      </span>
    </a>
  );
}


function HeroMascot() {
  return (
    <div className="hero-mascot-floating">
      <img
        className="hero-mascot-image"
        src="/heropass-mascote-corrigido.webp"
        alt="Mascote original HeroPass"
        loading="eager"
        fetchPriority="high"
      />
    </div>
  );
}

const adhesionPlans = [
  {
    name: "Individual",
    price: "R$ 149,90",
    description: "Adesão anual para uma pessoa. Ideal para quem quer começar a aproveitar os benefícios de bem-estar com a própria conta.",
    detail: "Uma adesão, uma pessoa e acompanhamento da equipe HeroPass durante a validação.",
  },
  {
    name: "Duplo",
    price: "R$ 269,90",
    description: "Adesão anual para duas pessoas. Uma opção para compartilhar a experiência e aproveitar as plataformas acompanhado.",
    detail: "No Wellhub, cada participante utiliza sua própria conta. No TotalPass, a composição segue as regras de titular e dependente.",
  },
  {
    name: "Triplo",
    price: "R$ 369,90",
    description: "Adesão anual para três pessoas. Mais participantes podem começar juntos uma rotina de movimento e bem-estar.",
    detail: "No Wellhub, cada participante utiliza sua própria conta. No TotalPass, a composição segue as regras de titular e dependentes.",
  },
  {
    name: "Quarteto",
    price: "R$ 449,90",
    description: "Adesão anual para quatro pessoas. Uma alternativa para incluir mais gente na jornada de saúde e bem-estar.",
    detail: "No Wellhub, cada participante utiliza sua própria conta. No TotalPass, a composição segue as regras de titular e dependentes.",
  },
];

function HomePage() {
  const [selectedPlan, setSelectedPlan] = useState(0);
  const planTouchStart = useRef<number | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [selectedPlatform, setSelectedPlatform] = useState("Wellhub");
  const [selectedPayment, setSelectedPayment] = useState("Pix");
  const [formNotice, setFormNotice] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return (
    <main>
      <header className="site-header">
        <div className="container header-inner">
          <BrandMark />
          <button
            className="mobile-menu-button"
            type="button"
            aria-label={menuOpen ? "Fechar menu" : "Abrir menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <span />
            <span />
          </button>
          <nav className={`main-nav ${menuOpen ? "is-open" : ""}`}>
            <a href="#inicio" onClick={closeMenu}>Início</a>
            <a href="#plataformas" onClick={closeMenu}>Benefícios</a>
            <a href="#planos" onClick={closeMenu}>Planos</a>
            <a href="#como-funciona" onClick={closeMenu}>Sobre</a>
            <a href="#duvidas" onClick={closeMenu}>Ajuda</a>
            <a className="nav-cta" href="https://wa.me/5511966274674" onClick={closeMenu}>
              Falar com a equipe <ArrowUpRight size={16} />
            </a>
          </nav>
        </div>
      </header>

      <section className="hero-section" id="inicio">
        <div className="hero-backdrop-glow" aria-hidden="true" />
        <div className="container hero-content">
          <div className="hero-copy">
            <h1>
              HeroPass<br />
              Mais vantagens<br />
              <span>para você!</span>
            </h1>
            <p className="hero-platforms">
              Tenha acesso ao <span className="hero-wellhub-word">wellhub</span> ou <span className="hero-totalpass-word"><span className="totalpass-total">Total</span><span className="totalpass-pass">Pass</span></span> através da HeroPass.
            </p>
            </div>
          <div className="hero-art" aria-label="Hiro, mascote super-herói HeroPass em voo">
            <div className="hero-art-glow" aria-hidden="true" />
            <HeroMascot />
          </div>
        </div>
      </section>

      <section className="wellhub-feature" id="plataformas">
        <div className="container wellhub-feature-inner">
          <div className="wellhub-feature-intro">
            <span className="wellhub-feature-eyebrow">BEM-ESTAR TODOS OS DIAS</span>
            <div className="wellhub-feature-word">wellhub</div>
            <h2>Mais possibilidades<br /><span>para cuidar de você.</span></h2>
            <p>Uma experiência que conecta você a opções de atividade física e bem-estar, em uma única assinatura.</p>
            <a className="wellhub-feature-cta" href="#planos">Conhecer minha adesão <ArrowRight size={18} /></a>
          </div>
          <article className="wellhub-story-card">
            <img
              className="wellhub-story-photo"
              src="https://images.unsplash.com/photo-1661439193765-392d81462003?auto=format&fit=crop&fm=jpg&q=85&w=1400"
              alt="Pessoa treinando força em uma academia"
              loading="lazy"
            />
            <div className="wellhub-story-copy">
              <span className="wellhub-feature-label">MOVIMENTO E BEM-ESTAR</span>
              <h3>Seu treino, do seu jeito.</h3>
              <p>O Wellhub reúne acesso a academias, estúdios, atividades e aplicativos de bem-estar em uma assinatura. Você escolhe como cuidar da saúde e se movimentar, conforme as opções disponíveis no seu plano e região.</p>
            </div>
          </article>
        </div>
      </section>

      <section className="totalpass-feature" id="totalpass">
        <div className="container totalpass-feature-inner">
          <article className="totalpass-story-card">
            <img
              className="totalpass-story-photo"
              src="https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?auto=format&fit=crop&fm=jpg&q=85&w=1400"
              alt="Pessoa praticando atividade física em uma academia"
              loading="lazy"
            />
            <div className="totalpass-story-copy">
              <span className="totalpass-story-label">MOVIMENTO E BEM-ESTAR</span>
              <h3>Mais movimento na sua rotina.</h3>
              <p>Explore opções de academias, atividades e experiências de bem-estar para encontrar o que combina com você.</p>
            </div>
          </article>
          <div className="totalpass-feature-intro">
            <span className="totalpass-feature-eyebrow">NÃO ACEITE NADA MENOS QUE O TOTAL</span>
            <div className="totalpass-feature-word"><span>Total</span><span>Pass</span></div>
            <h2>Uma rotina ativa.<br /><span>Um cuidado completo.</span></h2>
            <p>Descubra uma forma de cuidar do corpo e da mente, com opções que acompanham o seu estilo de vida.</p>
            <a className="totalpass-feature-cta" href="#planos">Quero conhecer TotalPass <ArrowRight size={18} /></a>
          </div>
        </div>
      </section>

      <section className="platform-choice-section" id="escolha-plataforma">
        <div className="container platform-choice-inner">
          <div className="platform-choice-heading">
            <h2>Descubra o melhor para você.</h2>
            <p>Escolha a plataforma que combina com a sua rotina.</p>
          </div>
          <div className="platform-choice-grid">
            <a className="platform-choice-card platform-wellhub" href="#planos">
              <div className="platform-choice-symbol" aria-hidden="true"><HeartPulse /></div>
              <div className="platform-choice-body">
                <h3 className="platform-choice-brand platform-choice-brand-wellhub">wellhub</h3>
                <span className="platform-choice-rule" />
                <h4>Bem-estar todos os dias.</h4>
                <p>Encontre academias, estúdios, aulas e experiências que acompanham seus objetivos. Com diferentes caminhos para se movimentar e cuidar da saúde física e mental, você escolhe o que faz sentido para sua rotina — e pode explorar novas possibilidades de bem-estar.</p>
                <span className="platform-choice-link">Conhecer adesão <ArrowRight size={17} /></span>
              </div>
            </a>
            <a className="platform-choice-card platform-totalpass" href="#planos">
              <div className="platform-choice-symbol" aria-hidden="true"><Dumbbell /></div>
              <div className="platform-choice-body">
                <h3 className="platform-choice-brand platform-choice-brand-totalpass"><span>Total</span><span>Pass</span></h3>
                <span className="platform-choice-rule" />
                <h4>Não aceite nada menos que o total.</h4>
                <p>Tenha mais possibilidades para incluir atividade física e bem-estar no seu dia a dia. Explore academias, modalidades e experiências para manter o corpo em movimento, cuidar da mente e construir uma rotina mais ativa, no seu ritmo.</p>
                <span className="platform-choice-link">Conhecer adesão <ArrowRight size={17} /></span>
              </div>
            </a>
          </div>
        </div>
      </section>

      <section className="plans-section plans-mascot-section" id="planos" aria-label="Escolha seu plano HeroPass">
        <div className="container plans-mascot-container">
          <div className="plans-mascot-stage">
            <img
              className="plans-mascot-image"
              src="/5a53c713-b6cf-413f-92a6-84c560a67b8e.png"
              alt="Hiro, mascote HeroPass, apresentando os planos"
              loading="eager"
              fetchPriority="high"
            />

            <h2 className="plans-mobile-heading">NOSSOS PLANOS DISPONÍVEIS</h2>

            <div className="plans-carousel" aria-label="Carrossel de planos">
              <button
                type="button"
                className="plans-carousel-arrow"
                aria-label="Plano anterior"
                onClick={() => setSelectedPlan((current) => Math.max(0, current - 1))}
                disabled={selectedPlan === 0}
              >
                <ChevronLeft size={18} />
              </button>

              <div
                className="plans-carousel-track"
                aria-live="polite"
                onTouchStart={(event) => { planTouchStart.current = event.touches[0]?.clientX ?? null; }}
                onTouchEnd={(event) => {
                  if (planTouchStart.current === null) return;
                  const delta = event.changedTouches[0].clientX - planTouchStart.current;
                  if (Math.abs(delta) > 35) {
                    setSelectedPlan((current) => delta < 0
                      ? Math.min(adhesionPlans.length - 1, current + 1)
                      : Math.max(0, current - 1));
                  }
                  planTouchStart.current = null;
                }}
              >
                {selectedPlan > 0 && (
                  <button
                    type="button"
                    className="plan-mini-card plan-mini-card-neighbor"
                    onClick={() => setSelectedPlan(selectedPlan - 1)}
                    aria-label={`Selecionar plano ${adhesionPlans[selectedPlan - 1].name}`}
                  >
                    <span>{adhesionPlans[selectedPlan - 1].name}</span>
                    <strong>{adhesionPlans[selectedPlan - 1].price}</strong>
                  </button>
                )}

                <button type="button" className="plan-mini-card plan-mini-card-active" aria-current="true">
                  <span>{adhesionPlans[selectedPlan].name}</span>
                  <strong>{adhesionPlans[selectedPlan].price}</strong>
                </button>

                {selectedPlan < adhesionPlans.length - 1 && (
                  <button
                    type="button"
                    className="plan-mini-card plan-mini-card-neighbor"
                    onClick={() => setSelectedPlan(selectedPlan + 1)}
                    aria-label={`Selecionar plano ${adhesionPlans[selectedPlan + 1].name}`}
                  >
                    <span>{adhesionPlans[selectedPlan + 1].name}</span>
                    <strong>{adhesionPlans[selectedPlan + 1].price}</strong>
                  </button>
                )}
              </div>

              <button
                type="button"
                className="plans-carousel-arrow"
                aria-label="Próximo plano"
                onClick={() => setSelectedPlan((current) => Math.min(adhesionPlans.length - 1, current + 1))}
                disabled={selectedPlan === adhesionPlans.length - 1}
              >
                <ChevronRight size={18} />
              </button>
            </div>

            <div className="plans-dynamic-description" aria-live="polite">
              <span className="eyebrow">PLANO HERO PASS</span>
              <h2>{adhesionPlans[selectedPlan].name}</h2>
              <strong className="plans-description-price">{adhesionPlans[selectedPlan].price}</strong>
              {selectedPlan > 0 && (
                <p className="plans-savings">
                  ECONOMIZE {["", "R$ 29,90", "R$ 79,80", "R$ 149,70"][selectedPlan]}
                  <span> em relação a adesões individuais separadas</span>
                </p>
              )}
              <p className="plans-description-summary">{adhesionPlans[selectedPlan].description}</p>
              <small>{adhesionPlans[selectedPlan].detail}</small>
              <a
                className="plans-contract-button"
                href="#atendimento"
                aria-label={`Contratar plano ${adhesionPlans[selectedPlan].name}`}
              >
                CONTRATAR <ArrowRight size={17} />
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className="checkout-section" id="atendimento">
        <div className="container checkout-container">
          <div className="checkout-heading">
            <span className="checkout-eyebrow">SUA JORNADA COMEÇA AQUI</span>
            <h2>Vamos dar o próximo passo?</h2>
            <p>Preencha seus dados e escolha a plataforma e a forma de pagamento para sua adesão.</p>
          </div>

          <form
            className="checkout-form"
            onSubmit={(event) => {
              event.preventDefault();
              setFormNotice(true);
            }}
          >
            <div className="checkout-plan-summary">
              <div>
                <span>PLANO SELECIONADO</span>
                <strong>{adhesionPlans[selectedPlan].name}</strong>
              </div>
              <strong className="checkout-plan-price">{adhesionPlans[selectedPlan].price}</strong>
            </div>

            <div className="checkout-fields">
              <label className="checkout-field checkout-field-full">
                <span>Nome completo</span>
                <input name="nome" type="text" placeholder="Digite seu nome completo" autoComplete="name" required />
              </label>
              <label className="checkout-field">
                <span>E-mail</span>
                <input name="email" type="email" placeholder="seu@email.com" autoComplete="email" required />
              </label>
              <label className="checkout-field">
                <span>Telefone / WhatsApp</span>
                <input name="telefone" type="tel" placeholder="(00) 00000-0000" autoComplete="tel" required />
              </label>
              <label className="checkout-field checkout-field-full">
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
            {formNotice && (
              <p className="checkout-notice" role="status">
                Seus dados foram preenchidos. A etapa de envio e os links de pagamento serão conectados na próxima fase.
              </p>
            )}
            <p className="checkout-privacy">Seus dados serão utilizados para dar andamento à sua solicitação de adesão HeroPass.</p>
          </form>
        </div>
      </section>

      <section className="payment-strip">
        <div className="container payment-inner">
          <div className="payment-heading">
            <h2>Você escolhe como pagar.</h2>
          </div>
          <div className="payment-methods">
            <div className="payment-method">
              <div className="payment-method-icon payment-pix-icon">
                <img src="https://upload.wikimedia.org/wikipedia/commons/5/50/Pix_%28Brazil%29_logo.svg" alt="Marca oficial Pix" />
              </div>
              <span><strong>Pix</strong><small>Pagamento à vista</small></span>
            </div>
            <div className="payment-method">
              <div className="payment-method-icon"><CreditCard size={30} /></div>
              <span><strong>Cartão de crédito</strong><small>Em até 12x, com juros por conta do cliente</small></span>
            </div>
            <div className="payment-method">
              <div className="payment-method-icon"><FileText size={30} /></div>
              <span><strong>Boleto bancário</strong><small>Pagamento via boleto</small></span>
            </div>
          </div>
        </div>
      </section>

      <section className="faq-section section-pad" id="duvidas">
        <div className="container faq-layout">
          <div className="section-heading">
            <h2>Dúvidas frequentes.</h2>
          </div>
          <div className="faq-list">
            {faqs.map((faq, index) => (
              <div className={`faq-item ${openFaq === index ? "faq-open" : ""}`} key={faq.question}>
                <button type="button" onClick={() => setOpenFaq(openFaq === index ? null : index)} aria-expanded={openFaq === index}>
                  <span>{faq.question}</span><ChevronDown size={19} />
                </button>
                {openFaq === index && <p>{faq.answer}</p>}
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="site-footer">
        <div className="container footer-main">
          <div className="footer-brand">
            <BrandMark />
            <p>Seu próximo nível começa aqui.</p>
          </div>
          <div className="footer-links">
            <a href="#inicio">Início</a><a href="#como-funciona">Como funciona</a><a href="#planos">Planos</a><a href="#duvidas">Dúvidas</a>
          </div>
          <a className="footer-top" href="#inicio">Voltar ao topo ↑</a>
        </div>
        <div className="container footer-bottom">
          <span>© {new Date().getFullYear()} HeroPass. Todos os direitos reservados.</span>
          <span>Gympass e TotalPass são marcas de seus respectivos titulares.</span>
        </div>
      </footer>
    </main>
  );
}
