import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  CreditCard,
  Dumbbell,
  FileText,
  GraduationCap,
  HeartPulse,
  Instagram,
  MessageCircle,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Stethoscope,
  Ticket,
  Users,
} from "lucide-react";
import { INSTAGRAM_URL, WHATSAPP_URL, whatsappUrl } from "@/lib/site-config";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Vantta Clube | Wellhub e TotalPass para pessoa física" },
      {
        name: "description",
        content:
          "Associe-se ao Vantta Clube e tenha acesso ao Wellhub (Gympass) a partir de R$ 149,90/ano ou ao TotalPass Família por R$ 250,00/ano, sem precisar de empresa. Mensalidade do app separada.",
      },
      { name: "robots", content: "index, follow" },
      {
        name: "keywords",
        content:
          "Vantta Clube, Wellhub, Gympass, TotalPass, academia, bem-estar, clube de benefícios, pessoa física",
      },
      { property: "og:title", content: "Vantta Clube | Wellhub e TotalPass para pessoa física" },
      { property: "og:url", content: "https://vanttaclube.lovable.app/" },
      { property: "og:site_name", content: "Vantta Clube" },
      { property: "og:locale", content: "pt_BR" },
      { property: "og:image:alt", content: "Vantta Clube, um clube, muitas vantagens" },
      {
        property: "og:description",
        content:
          "Wellhub a partir de R$ 149,90/ano e TotalPass Família por R$ 250,00/ano, sem precisar de empresa. Mensalidade do app separada.",
      },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "https://wiulegwshqyqssnkmlbf.supabase.co/storage/v1/object/public/site-assets/vantta-hero.jpg" },
      { property: "og:image:alt", content: "Vantta Clube — benefícios Wellhub e TotalPass" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Vantta Clube | Wellhub e TotalPass para pessoa física" },
      {
        name: "twitter:description",
        content: "Wellhub a partir de R$ 149,90/ano e TotalPass Família por R$ 250,00/ano, sem precisar de empresa.",
      },
      { name: "twitter:image", content: "https://wiulegwshqyqssnkmlbf.supabase.co/storage/v1/object/public/site-assets/vantta-hero.jpg" },
    ],
    links: [
      { rel: "canonical", href: "https://vanttaclube.lovable.app/" },
      { rel: "preload", as: "image", href: "https://wiulegwshqyqssnkmlbf.supabase.co/storage/v1/object/public/site-assets/vantta-hero.jpg", fetchPriority: "high" },
    ],
  }),
  component: HomePage,
});

export function VanttaBrand({ href = "#inicio" }: { href?: string }) {
  return (
    <a className="vt-brand" href={href} aria-label="Vantta Clube - início">
      <img
        className="vt-brand-logo"
        src="https://wiulegwshqyqssnkmlbf.supabase.co/storage/v1/object/public/site-assets/vantta-logo.jpg"
        alt="Vantta Clube"
        loading="eager"
        decoding="async"
      />
    </a>
  );
}

const benefits = [
  {
    icon: Stethoscope,
    title: "Saúde",
    text: "Consultas, telemedicina e exames com condições especiais.",
  },
  {
    icon: Sparkles,
    title: "Odontologia",
    text: "Cuide do seu sorriso com benefícios e condições especiais.",
  },
  {
    icon: Dumbbell,
    title: "Bem-estar",
    text: "Academias, estúdios e apps de bem-estar.",
  },
  {
    icon: GraduationCap,
    title: "Educação",
    text: "Cursos e idiomas com condições para associados.",
  },
  {
    icon: ShoppingBag,
    title: "Compras",
    text: "Descontos em lojas e e-commerces parceiros.",
  },
  {
    icon: Ticket,
    title: "Lazer",
    text: "Cinema, parques e viagens com vantagens para sua família.",
  },
];

const plans = [
  {
    name: "Individual",
    price: "R$ 149,90",
    perPerson: "R$ 149,90 por pessoa/ano",
    savings: "",
    people: "Para 1 pessoa",
    highlight: false,
    features: [
      "Acesso ao Wellhub",
      "Saúde e odontologia",
      "Educação, lazer e descontos",
    ],
  },
  {
    name: "Duplo",
    price: "R$ 269,90",
    perPerson: "R$ 134,95 por pessoa/ano",
    savings: "Economize R$ 29,90 vs. 2 individuais",
    people: "Para 2 pessoas",
    highlight: true,
    features: [
      "Acesso ao Wellhub",
      "Saúde e odontologia",
      "Educação, lazer e descontos",
    ],
  },
  {
    name: "Triplo",
    price: "R$ 369,90",
    perPerson: "R$ 123,30 por pessoa/ano",
    savings: "Economize R$ 79,80 vs. 3 individuais",
    people: "Para 3 pessoas",
    highlight: false,
    features: [
      "Acesso ao Wellhub",
      "Saúde e odontologia",
      "Educação, lazer e descontos",
    ],
  },
  {
    name: "Quarteto",
    price: "R$ 469,90",
    perPerson: "R$ 117,48 por pessoa/ano",
    savings: "Economize R$ 129,70 vs. 4 individuais",
    people: "Para 4 pessoas",
    highlight: false,
    features: [
      "Acesso ao Wellhub",
      "Saúde e odontologia",
      "Educação, lazer e descontos",
    ],
  },
];

const steps = [
  { n: "01", title: "Escolha seu plano", text: "Wellhub ou TotalPass Família, no tamanho da sua família." },
  { n: "02", title: "Faça sua associação", text: "Preencha o formulário e pague via Pix." },
  { n: "03", title: "Ative e aproveite", text: "Validamos seu cadastro e acompanhamos sua ativação." },
];

const faqs = [
  { question: "Quanto custa a associação?", answer: "No Wellhub, os planos anuais são: Individual R$ 149,90, Duplo R$ 269,90, Triplo R$ 369,90 e Quarteto R$ 469,90. O TotalPass Família custa R$ 250,00/ano. A mensalidade do aplicativo é separada e paga diretamente nele." },
  { question: "Como posso pagar?", answer: "A associação é paga à vista via Pix. O total corresponde ao valor anual do plano escolhido." },
  { question: "Quando preciso criar minha conta Vantta?", answer: "A criação da conta antes do pagamento é necessária somente para o TotalPass. Na contratação Wellhub, você informa os dados para o checkout e segue diretamente para o pagamento via Pix." },
  { question: "O que está incluído no TotalPass Família?", answer: "A associação TotalPass Família custa R$ 250,00/ano e inclui 1 titular e até 4 dependentes. A mensalidade do aplicativo é separada." },
  { question: "Como faço para contratar?", answer: "Escolha Wellhub ou TotalPass e siga as etapas indicadas. No TotalPass, você cria sua conta Vantta antes do pagamento; no Wellhub, segue diretamente para o checkout Pix. Se precisar, fale com nossa equipe pelo WhatsApp." },
];

function HomePage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const closeMenu = () => setMenuOpen(false);

  return (
    <main className="vt-page" id="conteudo">
      <a className="vt-skip-link" href="#planos">Pular para os planos</a>
      <header className="vt-header">
        <div className="container vt-header-inner">
          <VanttaBrand />
          <button
            className="vt-menu-button"
            type="button"
            aria-label={menuOpen ? "Fechar menu" : "Abrir menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <span />
            <span />
          </button>
          <nav className={`vt-nav ${menuOpen ? "is-open" : ""}`}>
            <a href="#inicio" onClick={closeMenu}>Início</a>
            <a href="#beneficios" onClick={closeMenu}>Benefícios</a>
            <a href="#planos" onClick={closeMenu}>Planos</a>
            <a href="#como-funciona" onClick={closeMenu}>Como funciona</a>
            <a href="#duvidas" onClick={closeMenu}>Ajuda</a>
            <a className="vt-nav-cta" href={whatsappUrl("Olá! Quero saber mais sobre o Vantta Clube.")} onClick={closeMenu}>
              Falar com a equipe <ArrowUpRight size={16} />
            </a>
          </nav>
        </div>
      </header>

      <section className="vt-hero" id="inicio">
        <div className="container vt-hero-inner">
          <div className="vt-hero-copy">
            <span className="vt-eyebrow">WELLHUB E TOTALPASS PARA PESSOA FÍSICA</span>
            <h1>Wellhub e TotalPass sem vínculo com empresa.<span style={{ display: "block" }}>Wellhub a partir de R$ 149,90/ano.</span></h1>
            <p>Escolha sua plataforma e siga para a contratação com os dados necessários.</p>
            <div className="vt-hero-actions">
              <a className="vt-button vt-button-primary" href="/contratar?plano=Individual" aria-label="Contratar plano Wellhub Individual por R$ 149,90 ao ano">Contratar agora <ArrowRight size={18} /></a>
              <a className="vt-button vt-button-ghost" href="#planos">Ver todos os planos</a>
            </div>
          </div>
          <div className="vt-hero-art">
            <img
              src="https://wiulegwshqyqssnkmlbf.supabase.co/storage/v1/object/public/site-assets/vantta-hero.jpg"
              alt="Vantta Clube — Wellhub em destaque"
              loading="eager"
              fetchPriority="high"
              decoding="async"
            />
          </div>
        </div>
      </section>

      <section className="vt-wellhub" id="wellhub">
        <div className="container vt-wellhub-inner">
          <div className="vt-wellhub-copy">
            <span className="vt-eyebrow vt-eyebrow-dark">EM DESTAQUE · BENEFÍCIO CAMPEÃO</span>
            <h2>Seu bem-estar começa aqui.</h2>
            <p>
              O Wellhub é uma plataforma completa de bem-estar com opções de
              academias, estúdios e aplicativos.
            </p>
            <ul className="vt-check-list">
              <li><Check size={18} /> Academias</li>
              <li><Check size={18} /> Estúdios</li>
              <li><Check size={18} /> Apps de bem-estar</li>
              <li><Check size={18} /> Bem-estar</li>
            </ul>
            <p className="vt-note">
              * Wellhub é um dos benefícios disponíveis para associados Vantta.
            </p>
            <a className="vt-button vt-button-primary" href="#planos">
              Quero ser associado <ArrowRight size={18} />
            </a>
          </div>
          <div className="vt-wellhub-card">
            <div className="vt-wellhub-logo-box">
            <img
              className="vt-wellhub-logo"
              src="https://wiulegwshqyqssnkmlbf.supabase.co/storage/v1/object/public/site-assets/wellhub-logo.svg"
              alt="Wellhub"
              loading="lazy"
              decoding="async"
            />
            <p className="vt-wellhub-card-text">Academias, estúdios e apps de bem-estar em um só lugar.</p>
                        </div>
          </div>
        </div>
      </section>

      <section className="vt-section" id="como-funciona">
        <div className="container">
          <div className="vt-section-heading">
            <span className="vt-eyebrow vt-eyebrow-dark">COMO FUNCIONA</span>
            <h2>Simples assim, em 3 passos.</h2>
<p>Da escolha do plano à ativação, nossa equipe te acompanha em cada etapa.</p>
          </div>
          <div className="vt-steps-grid vt-timeline">
            {steps.map((step) => (
              <article className="vt-step-card" key={step.n}>
                <span className="vt-step-index">{step.n}</span>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="vt-section" id="beneficios">
        <div className="container">
          <div className="vt-section-heading">
            <span className="vt-eyebrow vt-eyebrow-dark">BENEFÍCIOS</span>
            <h2>Tudo isso em um só clube.</h2>
            <p>Benefícios essenciais para cuidar de você e da sua família.</p>
          </div>
          <div className="vt-benefits-grid">
            {benefits.map((benefit) => (
              <article className="vt-benefit-card" key={benefit.title}>
                <span className="vt-benefit-icon">
                  <benefit.icon size={24} />
                </span>
                <h3>{benefit.title}</h3>
                <p>{benefit.text}</p>
              </article>
            ))}
          </div>

        </div>
      </section>

      <section className="vt-section vt-plans-section" id="planos">
        <div className="container">
          <div className="vt-section-heading">
            <span className="vt-eyebrow vt-eyebrow-dark">PLANOS WELLHUB</span>
            <h2>Associação com Wellhub, no tamanho da sua família.</h2>
            <p>
              Escolha quantas pessoas entram: Individual, Duplo, Triplo ou Quarteto.
            </p>
          </div>
          <div className="vt-plans-grid">
            {plans.map((plan) => (
              <article
                className={`vt-plan-card ${plan.highlight ? "is-highlight" : ""}`}
                key={plan.name}
              >
                <span className={`vt-plan-badge ${plan.highlight ? "" : "is-placeholder"}`} aria-hidden={!plan.highlight}>MELHOR ESCOLHA</span>
                <h3>Associação{" "}{plan.name}</h3>
                <p className="vt-plan-people">{plan.people}</p>
                <p className="vt-plan-price">
                  {plan.price}
                  <small> /ano</small>
                </p>
                <p className="vt-plan-per">{plan.perPerson}</p>
                <p className={`vt-plan-savings ${plan.savings ? "" : "is-placeholder"}`} aria-hidden={!plan.savings}>{plan.savings || "\u00A0"}</p>
                <ul className="vt-plan-features">
                  {plan.features.map((feature) => (
                    <li key={feature}>
                      <Check size={17} /> {feature}
                    </li>
                  ))}
                </ul>
                <a
                  className="vt-button vt-button-primary vt-plan-cta"
                  href={`/contratar?plano=${encodeURIComponent(plan.name)}`}
                  aria-label={`Contratar plano ${plan.name}`}
                >
                  Contratar <ArrowRight size={17} />
                </a>
              </article>
            ))}
          </div>

        </div>
      </section>

      <section className="vt-section vt-totalpass-section" id="totalpass">
        <div className="container">
          <div className="vt-section-heading">
            <span className="vt-eyebrow vt-eyebrow-dark">TOTALPASS</span>
            <h2>Um plano só para a família inteira.</h2>
            <p>
              Titular e mais até 4 dependentes, sem escolher tamanho de plano.
            </p>
          </div>
          <article className="vt-totalpass-card">
            <div className="vt-totalpass-info">
              <span className="vt-plan-badge vt-totalpass-badge">TITULAR + 4 DEPENDENTES</span>
              <h3>TotalPass Família</h3>
              <p className="vt-totalpass-for">
                Associação anual para até 5 pessoas.
              </p>
              <ul className="vt-plan-features vt-totalpass-features">
                <li><Check size={17} /> 1 titular + até 4 dependentes</li>
                <li><Check size={17} /> Academias e estúdios</li>
                <li><Check size={17} /> Saúde, odonto, educação e lazer</li>
                <li><Check size={17} /> Sem escolher tamanho de plano</li>
              </ul>
            </div>
            <div className="vt-totalpass-price-box">
              <p className="vt-totalpass-price">R$ 250,00<small> /ano</small></p>
              <p className="vt-totalpass-per">R$ 50,00 por pessoa/ano · titular + até 4 dependentes</p>
              <p className="vt-totalpass-payment-note">Associação anual. Mensalidade do aplicativo paga separadamente.</p>
              <a className="vt-button vt-button-primary vt-plan-cta" href="/contratar?plano=TotalPass" aria-label="Contratar TotalPass Família por R$ 250,00 ao ano">
                Contratar por R$ 250,00/ano <ArrowRight size={17} />
              </a>
            </div>
          </article>
        </div>
      </section>



      <section className="vt-section vt-trust">
        <div className="container">
          <div className="vt-trust-grid">
            <article><ShieldCheck size={26} /><h3>Sem precisar de empresa</h3><p>Associação para pessoa física, direto pelo site.</p></article>
            <article><MessageCircle size={26} /><h3>Atendimento humano</h3><p>Equipe no WhatsApp antes, durante e depois da contratação.</p></article>
            <article><Check size={26} /><h3>Preço claro</h3><p>Valor anual no card, sem surpresa.</p></article>
            <article><Users size={26} /><h3>Para toda a família</h3><p>Planos para 1 pessoa ou para a família inteira.</p></article>
          </div>
        </div>
      </section>

      <section className="vt-section vt-testimonial" id="depoimentos">
        <div className="container">
          <div className="vt-section-heading">
            <span className="vt-eyebrow vt-eyebrow-dark">DEPOIMENTOS REAIS</span>
            <h2>Quem já é Vantta, recomenda</h2>
            <p>Mensagens enviadas por associados pelo WhatsApp, do jeitinho que eles escreveram.</p>
          </div>
          <div className="vt-testimonial-grid">
          <figure className="vt-testimonial-card">
            <div className="vt-testimonial-head">
              <span className="vt-testimonial-avatar" aria-hidden="true">R</span>
              <div>
                <strong>Raíssa Lage</strong>
                <span>Associada Vantta · Wellhub</span>
              </div>
              <span className="vt-testimonial-time">15/12 · 08:43</span>
            </div>
            <blockquote>
              <p>Utilizo o Vantta Clube desde agosto para ter acesso ao Wellhub e, sinceramente, foi um achado! 🙏</p>
              <p>Além de conseguir utilizar várias academias, ainda tenho acesso a diversos outros benefícios que o clube oferece. É super vantajoso, vale super a pena!!!</p>
              <p>Podem confiar, estou super satisfeita com a experiência e recomendo de olhos fechados a todos!!!</p>
            </blockquote>
            <figcaption>Depoimento enviado pelo WhatsApp em 15/12/2026, às 08:43.</figcaption>
          </figure>
          <figure className="vt-testimonial-card">
            <div className="vt-testimonial-head">
              <span className="vt-testimonial-avatar" aria-hidden="true">D</span>
              <div>
                <strong>Diego Santos</strong>
                <span>Associado Vantta · Wellhub</span>
              </div>
              <span className="vt-testimonial-time">15/12 · 13:10</span>
            </div>
            <blockquote>
              <p>Boa tarde, tudo bem? Gratidão! Usar o Gympass/Wellhub pelo Vantta Clube tem sido uma experiência formidável, bem prático de usar. Consigo manter minha rotina de treino de boa, super indico. Pra quem tá pensando em começar, eu recomendo demais. Valeu!</p>
            </blockquote>
            <figcaption>Depoimento enviado pelo WhatsApp em 15/12/2026, às 13:10.</figcaption>
          </figure>
          </div>
        </div>
      </section>

      <section className="vt-section vt-faq-section" id="duvidas">
        <div className="container vt-faq-layout">
          <div className="vt-section-heading vt-faq-heading">
            <span className="vt-eyebrow vt-eyebrow-dark">AJUDA</span>
            <h2>Dúvidas Frequentes</h2>
            <p>Tudo o que você precisa saber sobre o clube.</p>
            <a className="vt-button vt-button-ghost-dark" href={whatsappUrl("Olá! Tenho uma dúvida sobre o Vantta Clube.")}>
              <MessageCircle size={18} /> Falar com a equipe
            </a>
          </div>
          <div className="vt-faq-list">
            {faqs.map((faq, index) => (
              <article className={`vt-faq-item ${openFaq === index ? "is-open" : ""}`} key={faq.question}>
                <h3 className="vt-faq-question">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(openFaq === index ? null : index)}
                    aria-expanded={openFaq === index}
                    aria-controls={`faq-resposta-${index}`}
                    id={`faq-pergunta-${index}`}
                  >
                    <span>{faq.question}</span>
                    <ChevronDown size={19} aria-hidden="true" />
                  </button>
                </h3>
                <div id={`faq-resposta-${index}`} role="region" aria-labelledby={`faq-pergunta-${index}`} hidden={openFaq !== index}>
                  <p>{faq.answer}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="vt-final">
        <div className="container vt-final-inner">
          <h2>Mais benefícios para sua vida. Menos preocupações no seu dia a dia.</h2>
          <p>
            Faça parte do Vantta Clube e tenha acesso a um universo de
            benefícios em um só lugar.
          </p>
          <p className="vt-final-areas">
            Saúde • Bem-estar • Odontologia • Educação • Compras • Lazer • Apps
          </p>
          <div className="vt-final-actions">
            <a className="vt-button vt-button-lime" href="#planos">
              Quero fazer parte <ArrowRight size={18} />
            </a>
            <a className="vt-button vt-button-ghost" href={whatsappUrl("Olá! Quero fazer parte do Vantta Clube.")} target="_blank" rel="noreferrer">
              <MessageCircle size={18} /> Falar no WhatsApp
            </a>
            <a className="vt-button vt-button-ghost" href={INSTAGRAM_URL} target="_blank" rel="noreferrer">
              <Instagram size={18} /> @vantta_clube
            </a>
          </div>
        </div>
      </section>

      <footer className="vt-footer">
        <div className="container vt-footer-main">
          <div>
            <VanttaBrand />
            <p>Um clube, muitas vantagens.</p>
          </div>
          <nav className="vt-footer-links" aria-label="Links do rodapé">
            <a href="#inicio">Início</a>
            <a href="#beneficios">Benefícios</a>
            <a href="#planos">Planos</a>
            <a href="#como-funciona">Como funciona</a>
            <a href="#duvidas">Dúvidas</a>
            <a href="/termos">Termos de uso</a>
            <a href="/privacidade">Privacidade</a>
            <a href={whatsappUrl("Olá! Quero saber mais sobre o Vantta Clube.")} target="_blank" rel="noreferrer">WhatsApp</a>
            <a href={INSTAGRAM_URL} target="_blank" rel="noreferrer">Instagram</a>
          </nav>
          <a className="vt-footer-top" href="#inicio">Voltar ao topo ↑</a>
        </div>
        <div className="container vt-footer-bottom">
          <span>©{" "}{new Date().getFullYear()}{" "}Vantta Clube. Todos os direitos reservados.</span>
          <span>Wellhub e TotalPass são marcas de seus respectivos titulares.</span>
        </div>
      </footer>
    </main>
  );
}
