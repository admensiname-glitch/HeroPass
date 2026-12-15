import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BadgePercent,
  Check,
  ChevronDown,
  CreditCard,
  Dumbbell,
  FileText,
  GraduationCap,
  HeartPulse,
  Instagram,
  MessageCircle,
  QrCode,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Stethoscope,
  Ticket,
  Users,
} from "lucide-react";
import { INSTAGRAM_URL, WHATSAPP_URL, whatsappUrl } from "@/lib/site-config";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Vantta Clube | Um clube, muitas vantagens" },
      {
        name: "description",
        content:
          "Um clube completo com vantagens em saúde, bem-estar, odontologia, educação, compras, lazer, aplicativos e muito mais. Wellhub em destaque para associados Vantta.",
      },
      { property: "og:title", content: "Vantta Clube | Um clube, muitas vantagens" },
      {
        property: "og:description",
        content:
          "Mais benefícios para sua vida. Menos preocupações no seu dia a dia.",
      },
      { property: "og:image", content: "https://wiulegwshqyqssnkmlbf.supabase.co/storage/v1/object/public/site-assets/vantta-hero.jpg" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Vantta Clube | Um clube, muitas vantagens" },
      {
        name: "twitter:description",
        content: "Mais benefícios para sua vida. Menos preocupações no seu dia a dia.",
      },
      { name: "twitter:image", content: "https://wiulegwshqyqssnkmlbf.supabase.co/storage/v1/object/public/site-assets/vantta-hero.jpg" },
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
    text: "Consultas presenciais, telemedicina e exames com condições especiais.",
  },
  {
    icon: Sparkles,
    title: "Odontologia",
    text: "Cuide do seu sorriso com benefícios e condições especiais.",
  },
  {
    icon: Dumbbell,
    title: "Bem-estar",
    text: "Wellhub, academias, estúdios e apps para sua qualidade de vida.",
  },
  {
    icon: GraduationCap,
    title: "Educação",
    text: "Cursos, graduação e idiomas com condições para associados.",
  },
  {
    icon: ShoppingBag,
    title: "Compras",
    text: "Descontos exclusivos em grandes lojas e e-commerces parceiros.",
  },
  {
    icon: Smartphone,
    title: "Apps & Serviços",
    text: "Condições especiais em aplicativos de delivery, transporte e serviços.",
  },
  {
    icon: Ticket,
    title: "Lazer",
    text: "Cinema, parques e viagens com vantagens para sua família.",
  },
  {
    icon: Users,
    title: "Família",
    text: "Saúde, lazer e proteção para quem você mais ama.",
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
      "Telemedicina e Saúde",
      "Clube de Descontos exclusivo",
      "Plano Odontológico",
      "Educação e Cursos",
      "Lazer e Entretenimento",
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
      "Tudo do Individual, para duas pessoas",
      "Economia em relação a duas adesões separadas",
      "Acesso ao Wellhub",
      "Saúde, odonto, educação e lazer",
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
      "Tudo do Individual, para três pessoas",
      "Mais economia por pessoa",
      "Acesso ao Wellhub",
      "Saúde, odonto, educação e lazer",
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
      "Tudo do Individual, para quatro pessoas",
      "A maior economia por pessoa",
      "Acesso ao Wellhub",
      "Saúde, odonto, educação e lazer",
    ],
  },
];

const steps = [
  { n: "01", title: "Escolha seu plano", text: "Wellhub Individual, Duplo, Triplo ou Quarteto — ou TotalPass Família, titular + 4 dependentes por R$ 250,00/ano." },
  { n: "02", title: "Faça sua associação", text: "Preencha o formulário e pague a adesão anual via Pix." },
  { n: "03", title: "Ative e aproveite", text: "Nossa equipe valida seu cadastro e te acompanha na ativação dos benefícios." },
];

const faqs = [
  {
    question: "O que é o Vantta Clube?",
    answer:
      "O Vantta Clube é um clube completo de benefícios que reúne grandes vantagens em um só lugar, como saúde, bem-estar, odontologia, educação, compras, lazer e muito mais.",
  },
  {
    question: "O valor da associação é mensal?",
    answer:
      "Não. A associação Vantta é anual: você paga uma vez por ano pelo acesso ao clube de benefícios. A mensalidade do aplicativo escolhido (Wellhub ou TotalPass) é separada e paga diretamente no app, no plano que você escolher por lá.",
  },
  {
    question: "Qual a diferença entre Individual, Duplo, Triplo e Quarteto?",
    answer:
      "É a quantidade de pessoas incluídas na associação anual: Individual para 1 pessoa (R$ 149,90), Duplo para 2 (R$ 269,90), Triplo para 3 (R$ 369,90) e Quarteto para 4 (R$ 469,90). Quanto mais pessoas, menor o custo por pessoa.",
  },
  {
    question: "Como funciona o Wellhub no Vantta?",
    answer:
      "O Wellhub é um dos benefícios disponíveis para associados Vantta: uma plataforma completa de bem-estar com opções de academias, estúdios e aplicativos. Você escolhe o plano dentro do app e paga a mensalidade por lá.",
  },
  {
    question: "Como funciona o TotalPass no Vantta?",
    answer:
      "O TotalPass tem um plano só, de R$ 250,00/ano: 1 titular e mais até 4 dependentes (5 pessoas no total), sem precisar escolher tamanho de plano. A mensalidade do aplicativo é separada e paga no app.",
  },
  {
    question: "Quais são as formas de pagamento da associação?",
    answer:
      "Pix à vista, com taxa de processamento de R$ 0,99 somada ao total.",
  },
  {
    question: "A ativação é automática após o pagamento?",
    answer:
      "Não. Após a confirmação do pagamento, sua solicitação passa pela validação da nossa equipe, que te acompanha nos próximos passos de ativação.",
  },
  {
    question: "Preciso ter empresa para entrar?",
    answer:
      "Não. O Vantta Clube foi feito para pessoa física: você se associa pelo site, sem precisar de CNPJ ou vínculo com empresa.",
  },
  {
    question: "Por que pago a associação e ainda a mensalidade do app?",
    answer:
      "São coisas diferentes: a associação anual do Vantta te dá acesso ao clube e aos benefícios. A mensalidade do Wellhub ou do TotalPass é o plano que você usa dentro do aplicativo, pago direto no app, no nível que você escolher.",
  },
  {
    question: "Posso colocar minha família?",
    answer:
      "Pode. No Wellhub, os planos Duplo, Triplo e Quarteto incluem 2, 3 ou 4 pessoas. No TotalPass Família, são 1 titular e até 4 dependentes no mesmo plano de R$ 250,00/ano.",
  },
  {
    question: "E se eu já tiver academia?",
    answer:
      "Você pode trocar a mensalidade de uma academia só pelo acesso a várias academias e estúdios pelo app, além dos outros benefícios do clube, como saúde, odontologia, educação e lazer.",
  },
  {
    question: "Meus dados estão seguros?",
    answer:
      "Sim. Pedimos só os dados necessários para sua associação e ativação, e tratamos suas informações conforme nossa Política de Privacidade. Nunca pedimos sua senha do aplicativo.",
  },
  {
    question: "Ainda estou na dúvida. Com quem falo?",
    answer:
      "Fale com nossa equipe no WhatsApp antes de contratar. A gente te ajuda a escolher entre Wellhub e TotalPass e tira qualquer dúvida, sem compromisso.",
  },
];

function HomePage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const closeMenu = () => setMenuOpen(false);

  return (
    <main className="vt-page">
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
            <span className="vt-eyebrow">UM CLUBE COMPLETO. MUITOS BENEFÍCIOS.</span>
            <h1>
              Mais benefícios para sua vida.{" "}
              <span>Menos preocupações no seu dia a dia.</span>
            </h1>
            <p>
              Um clube completo com vantagens em saúde, bem-estar, odontologia,
              educação, compras, lazer, aplicativos e muito mais.
            </p>
            <div className="vt-hero-actions">
              <a className="vt-button vt-button-primary" href="#beneficios">
                Ver benefícios <ArrowRight size={18} />
              </a>
              <a className="vt-button vt-button-ghost" href="#planos">
                Ver planos
              </a>
            </div>
            <ul className="vt-hero-tags">
              <li>Economia</li>
              <li>Bem-estar</li>
              <li>Saúde</li>
              <li>Benefícios exclusivos</li>
            </ul>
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
              A mensalidade do app é separada, escolhida e paga dentro do aplicativo.
            </p>
            <a className="vt-button vt-button-primary" href="#planos">
              Quero ser associado <ArrowRight size={18} />
            </a>
          </div>
          <div className="vt-wellhub-card">
            <img
              className="vt-wellhub-logo"
              src="https://wiulegwshqyqssnkmlbf.supabase.co/storage/v1/object/public/site-assets/wellhub-logo.svg"
              alt="Wellhub"
              loading="lazy"
              decoding="async"
            />
            <p className="vt-wellhub-card-text">Academias, estúdios e apps de bem-estar em um só lugar.</p>
            <div className="vt-wellhub-card-badges">
              <span>Academias</span>
              <span>Estúdios</span>
              <span>Apps de bem-estar</span>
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
          <div className="vt-steps-grid">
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
            <p>
              Um universo de benefícios pensado para facilitar sua vida e ajudar
              você a economizar de verdade no dia a dia.
            </p>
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

          <div className="vt-discover">
            <h3>Você provavelmente ainda não conhece tudo o que pode aproveitar.</h3>
            <p>
              O Vantta reúne benefícios para diferentes momentos da sua vida.
              Converse com nossa equipe e descubra quais vantagens estão
              disponíveis para você.
            </p>
            <div className="vt-discover-grid">
              <div>
                <BadgePercent size={26} />
                <strong>MAIS ECONOMIA</strong>
                <p>Benefícios que ajudam seu dinheiro render muito mais.</p>
              </div>
              <div>
                <HeartPulse size={26} />
                <strong>MAIS CUIDADO</strong>
                <p>Saúde e bem-estar para você e toda a sua família.</p>
              </div>
              <div>
                <ShieldCheck size={26} />
                <strong>MAIS PRATICIDADE</strong>
                <p>Vários benefícios reunidos em um único lugar.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="vt-section vt-plans-section" id="planos">
        <div className="container">
          <div className="vt-section-heading">
            <span className="vt-eyebrow vt-eyebrow-dark">PLANOS WELLHUB</span>
            <h2>Associação com Wellhub, no tamanho da sua família.</h2>
            <p>
              Individual, Duplo, Triplo ou Quarteto: escolha quantas pessoas
              entram na associação anual ao clube. A mensalidade do Wellhub
              é separada e paga no aplicativo.
            </p>
          </div>
          <div className="vt-plans-grid">
            {plans.map((plan) => (
              <article
                className={`vt-plan-card ${plan.highlight ? "is-highlight" : ""}`}
                key={plan.name}
              >
                {plan.highlight && <span className="vt-plan-badge">MELHOR ESCOLHA</span>}
                <h3>Associação{" "}{plan.name}</h3>
                <p className="vt-plan-people">{plan.people}</p>
                <p className="vt-plan-price">
                  {plan.price}
                  <small> /ano</small>
                </p>
                <p className="vt-plan-per">{plan.perPerson}</p>
                {plan.savings && <p className="vt-plan-savings">{plan.savings}</p>}
                <p className="vt-plan-note">
                  Adesão anual ao Vantta Clube com Wellhub. Mensalidade do
                  app separada, paga no aplicativo.
                </p>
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
              No TotalPass não tem tamanho de plano para escolher: a
              associação anual cobre o titular e mais até 4 dependentes.
            </p>
          </div>
          <article className="vt-totalpass-card">
            <div className="vt-totalpass-info">
              <span className="vt-plan-badge vt-totalpass-badge">TITULAR + 4 DEPENDENTES</span>
              <h3>TotalPass Família</h3>
              <p className="vt-totalpass-for">
                Para até 5 pessoas, com o menor custo por pessoa do clube.
              </p>
              <ul className="vt-plan-features vt-totalpass-features">
                <li><Check size={17} /> 1 titular + até 4 dependentes</li>
                <li><Check size={17} /> Academias, estúdios e diversas atividades</li>
                <li><Check size={17} /> Saúde, odonto, educação e lazer</li>
                <li><Check size={17} /> Sem escolher tamanho de plano</li>
              </ul>
            </div>
            <div className="vt-totalpass-price-box">
              <p className="vt-totalpass-price">R$ 250,00<small> /ano</small></p>
              <p className="vt-totalpass-per">R$ 50,00 por pessoa/ano</p>
              <p className="vt-totalpass-note">
                Adesão anual ao Vantta Clube com TotalPass. Mensalidade do
                app separada, paga no aplicativo.
              </p>
              <a className="vt-button vt-button-primary vt-plan-cta" href="/contratar?plano=TotalPass" aria-label="Contratar TotalPass Família">
                Contratar TotalPass <ArrowRight size={17} />
              </a>
            </div>
          </article>

          <div className="vt-payment">
            <h3>Você escolhe como pagar</h3>
            <div className="vt-payment-grid">
              <div className="vt-payment-method">
                <QrCode size={30} />
                <span><strong>Pix</strong><small>Pagamento à vista · taxa de R$ 0,99</small></span>
              </div>
            </div>
          </div>
        </div>
      </section>


      <section className="vt-section" id="comparacao">
        <div className="container">
          <div className="vt-section-heading">
            <span className="vt-eyebrow vt-eyebrow-dark">WELLHUB OU TOTALPASS?</span>
            <h2>Qual combina mais com você?</h2>
            <p>Os dois estão disponíveis para associados Vantta. A mensalidade do app é separada da associação anual e paga dentro do aplicativo.</p>
          </div>
          <div className="vt-compare-grid">
            <article className="vt-compare-card">
              <h3 className="vt-compare-logo"><img src="https://wiulegwshqyqssnkmlbf.supabase.co/storage/v1/object/public/site-assets/wellhub-logo.svg" alt="Wellhub" loading="lazy" decoding="async" /></h3>
              <p className="vt-compare-for">Para quem quer bem-estar completo, além do treino.</p>
              <ul className="vt-plan-features">
                <li><Check size={17} /> Academias e estúdios</li>
                <li><Check size={17} /> Apps de bem-estar, nutrição e sono</li>
                <li><Check size={17} /> Aulas ao vivo e on-demand</li>
                <li><Check size={17} /> Saúde mental e meditação</li>
              </ul>
              <a className="vt-button vt-button-primary vt-plan-cta" href="#planos">Quero Wellhub <ArrowRight size={17} /></a>
            </article>
            <article className="vt-compare-card is-totalpass">
              <span className="vt-plan-badge">TITULAR + 4 DEPENDENTES</span>
              <h3>TotalPass</h3>
              <p className="vt-compare-for">Para quem quer treinar sem limites, com liberdade total.</p>
              <ul className="vt-plan-features">
                <li><Check size={17} /> Academias e estúdios</li>
                <li><Check size={17} /> Diversas atividades em um só app</li>
                <li><Check size={17} /> Flexibilidade de horários e locais</li>
                <li><Check size={17} /> Seu treino, seu ritmo, suas escolhas</li>
                <li><Check size={17} /> <strong>Um plano só: R$ 250,00/ano para titular + até 4 dependentes</strong></li>
              </ul>
              <p className="vt-compare-price">R$ 250,00<small>/ano · até 5 pessoas</small></p>
              <a className="vt-button vt-button-primary vt-plan-cta" href="/contratar?plano=TotalPass">Quero TotalPass <ArrowRight size={17} /></a>
            </article>
          </div>
          <p className="vt-note vt-compare-note">Na dúvida, fale com nossa equipe no WhatsApp — a gente te ajuda a escolher.</p>
        </div>
      </section>

      <section className="vt-section vt-trust">
        <div className="container">
          <div className="vt-trust-grid">
            <article><ShieldCheck size={26} /><h3>Sem precisar de empresa</h3><p>Associação para pessoa física, direto pelo site.</p></article>
            <article><MessageCircle size={26} /><h3>Atendimento humano</h3><p>Equipe no WhatsApp antes, durante e depois da contratação.</p></article>
            <article><Check size={26} /><h3>Preço claro</h3><p>Associação anual e mensalidade do app separadas, sem surpresa.</p></article>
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
              <div className={`vt-faq-item ${openFaq === index ? "is-open" : ""}`} key={faq.question}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === index ? null : index)}
                  aria-expanded={openFaq === index}
                >
                  <span>{faq.question}</span>
                  <ChevronDown size={19} />
                </button>
                {openFaq === index && <p>{faq.answer}</p>}
              </div>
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
          <nav className="vt-footer-links">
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
