import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Activity,
  Dumbbell,
  HeartPulse,
  Check,
  ChevronDown,
  CreditCard,  MessageCircle,  Sparkles,
  Users,
  Wallet,} from "lucide-react";
import { useRef, useState } from "react";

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
        href: "https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&family=Sora:wght@400;500;600;700;800&display=swap",
      },
    ],
  }),
  component: HomePage,
});

const plans = [
  {
    name: "Individual",
    people: "1 pessoa",
    price: "149,90",
    perPerson: "R$ 149,90 por pessoa",
    label: "Sua jornada começa aqui",
    description: "Uma adesão anual para você escolher sua plataforma e cuidar da sua rotina com mais liberdade.",
    detail: "Ideal para quem quer começar no próprio ritmo.",
  },
  {
    name: "Duplo",
    people: "2 pessoas",
    price: "269,90",
    perPerson: "R$ 134,95 por pessoa",
    label: "Compartilhe o movimento",
    description: "Uma adesão anual para duas pessoas. Mais incentivo para manter a constância e dividir essa escolha.",
    detail: "Duas pessoas. Um objetivo em comum.",
  },
  {
    name: "Trio",
    people: "3 pessoas",
    price: "369,90",
    perPerson: "R$ 123,30 por pessoa",
    label: "Mais gente, mais motivação",
    description: "Reúna três pessoas em uma adesão anual e aproveite um valor proporcional ainda mais vantajoso.",
    detail: "Perfeito para amigos ou família.",
  },
  {
    name: "Quarteto",
    people: "4 pessoas",
    price: "449,90",
    perPerson: "R$ 112,48 por pessoa",
    label: "A escolha para compartilhar",
    description: "A opção com o menor custo por pessoa. Uma adesão anual para juntar até quatro participantes.",
    detail: "Mais economia para o grupo todo.",
  },
];

const faqs = [
  {
    question: "O valor do plano é uma mensalidade?",
    answer:
      "Não. O valor apresentado é a adesão anual ao HeroPass, paga uma vez a cada ano. A mensalidade do Wellhub ou do TotalPass é tratada e paga separadamente, diretamente à plataforma escolhida.",
  },
  {
    question: "Posso escolher entre Gympass e TotalPass?",
    answer:
      "Sim. Você escolhe a plataforma desejada antes de selecionar o plano de adesão.",
  },
  {
    question: "Como funciona um plano com mais de uma pessoa?",
    answer:
      "No Gympass, cada pessoa terá sua própria conta. No TotalPass, a estrutura é familiar, com um titular e seus dependentes, conforme as regras vigentes da plataforma.",
  },
  {
    question: "A ativação acontece automaticamente após o pagamento?",
    answer:
      "Não. Toda contratação passa pela validação da equipe HeroPass. Após a confirmação do pagamento, nossa equipe orienta as próximas etapas e acompanha o processo pelo WhatsApp.",
  },
  {
    question: "Quais são as formas de pagamento?",
    answer:
      "A adesão poderá ser paga por Pix ou cartão de crédito. As condições de parcelamento serão apresentadas no momento da contratação.",
  },
  {
    question: "Qualquer pessoa pode ser aprovada?",
    answer:
      "A solicitação e a ativação dependem da análise e da aceitação pela plataforma escolhida, além do cumprimento das regras e critérios vigentes de cadastro.",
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

function HomePage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [activePlan, setActivePlan] = useState(0);
  const plansTrack = useRef<HTMLDivElement>(null);
  const goToPlan = (index: number) => {
    const track = plansTrack.current;
    const card = track?.children[index] as HTMLElement | undefined;
    if (!track || !card) return;
    const cardLeft = card.offsetLeft - track.offsetLeft;
    const target = index === 0
      ? 0
      : cardLeft - (track.clientWidth - card.offsetWidth) / 2;
    track.scrollTo({ left: target, behavior: "smooth" });
    setActivePlan(index);
  };
  const handlePlansScroll = () => {
    const track = plansTrack.current;
    if (!track) return;
    const center = track.scrollLeft + track.clientWidth / 2;
    let closest = 0;
    let distance = Number.POSITIVE_INFINITY;
    Array.from(track.children).forEach((child, index) => {
      const card = child as HTMLElement;
      const cardCenter = card.offsetLeft - track.offsetLeft + card.offsetWidth / 2;
      const nextDistance = Math.abs(center - cardCenter);
      if (nextDistance < distance) {
        closest = index;
        distance = nextDistance;
      }
    });
    setActivePlan(closest);
  };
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
            <a className="nav-cta" href="#atendimento" onClick={closeMenu}>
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
              <div className="platform-choice-body">
                <h3 className="platform-choice-brand platform-choice-brand-wellhub">wellhub</h3>
                <span className="platform-choice-rule" />
                <h4>Seu bem-estar abre possibilidades.</h4>
                <p>Encontre academias, estúdios, aulas e experiências que acompanham seus objetivos. Com diferentes caminhos para se movimentar e cuidar da saúde física e mental, você escolhe o que faz sentido para sua rotina — e pode explorar novas possibilidades de bem-estar.</p>
                <span className="platform-choice-link">Conhecer adesão <ArrowRight size={17} /></span>
              </div>
            </a>
            <a className="platform-choice-card platform-totalpass" href="#planos">
              <div className="platform-choice-body">
                <h3 className="platform-choice-brand platform-choice-brand-totalpass"><span>Total</span><span>Pass</span></h3>
                <span className="platform-choice-rule" />
                <h4>Mais saúde. Mais vida.</h4>
                <p>Tenha mais possibilidades para incluir atividade física e bem-estar no seu dia a dia. Explore academias, modalidades e experiências para manter o corpo em movimento, cuidar da mente e construir uma rotina mais ativa, no seu ritmo.</p>
                <span className="platform-choice-link">Conhecer adesão <ArrowRight size={17} /></span>
              </div>
            </a>
          </div>
        </div>
      </section>

      <section className="plans-section section-pad" id="planos">
        <div className="container">
          <div className="plans-top">
            <div className="section-heading">
              <span className="eyebrow">ESCOLHA SEU TAMANHO</span>
              <h2>Mais gente.<br /><span>Mais possibilidades.</span></h2>
            </div>
            <p>Os mesmos valores para Gympass e TotalPass. Escolha a quantidade de pessoas e avance com a sua adesão.</p>
          </div>
          <div className="plans-carousel-shell">
            <button className="plans-carousel-arrow plans-carousel-prev" type="button" aria-label="Ver plano anterior" onClick={() => goToPlan(Math.max(0, activePlan - 1))} disabled={activePlan === 0}>
              <ChevronLeft size={22} />
            </button>
            <div className="plans-grid" ref={plansTrack} onScroll={handlePlansScroll}>
              {plans.map((plan, index) => (
                <article
                  className={`price-card price-card-${index + 1} ${index === 1 ? "price-card-featured" : ""} ${activePlan === index ? "price-card-active" : ""}`}
                  key={plan.name}
                  role="button"
                  tabIndex={0}
                  aria-label={`Selecionar plano ${plan.name}`}
                  aria-pressed={activePlan === index}
                  onClick={() => goToPlan(index)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      goToPlan(index);
                    }
                  }}
                >
                  {index === 1 && <span className="popular-tag">MAIS ESCOLHIDO</span>}
                  <span className="price-people">{plan.people}</span>
                  <h3>{plan.name}</h3>
                  <div className="price-value"><small>R$</small>{plan.price}</div>
                  <span className="price-caption">adesão anual HeroPass</span>
                  <div className="price-per-person">{plan.perPerson}</div>
                  <a className={index === 1 ? "button button-primary button-full" : "button button-outline button-full"} href="#atendimento" onClick={(event) => event.stopPropagation()}>
                    Tenho interesse <ArrowRight size={16} />
                  </a>
                </article>
              ))}
            </div>
            <button className="plans-carousel-arrow plans-carousel-next" type="button" aria-label="Ver próximo plano" onClick={() => goToPlan(Math.min(plans.length - 1, activePlan + 1))} disabled={activePlan === plans.length - 1}>
              <ChevronRight size={22} />
            </button>
          </div>
          <div className="plans-carousel-footer">
            <div className="plans-carousel-dots" aria-label="Selecionar plano">
              {plans.map((plan, index) => (
                <button key={plan.name} type="button" aria-label={`Ver plano ${plan.name}`} aria-current={activePlan === index ? "true" : undefined} className={activePlan === index ? "is-active" : ""} onClick={() => goToPlan(index)} />
              ))}
            </div>
            <span>{activePlan + 1} de {plans.length} modalidades</span>
          </div>
          <div className="billing-note">
            <span className="billing-icon"><CreditCard size={20} /></span>
            <p><strong>Importante:</strong> a adesão ao HeroPass é anual e o valor indicado é renovado a cada ano. As mensalidades do Wellhub ou TotalPass são cobradas separadamente pela própria plataforma, conforme o plano contratado.</p>
          </div>
        </div>
      </section>

      <section className="payment-strip">
        <div className="container payment-inner">
          <div><span className="eyebrow eyebrow-light">PAGAMENTO SIMPLES</span><h2>Você escolhe como pagar.</h2></div>
          <div className="payment-method"><Wallet size={22} /><span><strong>Pix</strong><small>Pagamento à vista</small></span></div>
          <div className="payment-method"><CreditCard size={22} /><span><strong>Cartão de crédito</strong><small>Consulte parcelamento</small></span></div>
        </div>
      </section>

      <section className="support-section section-pad" id="atendimento">
        <div className="container support-card">
          <div className="support-icon"><MessageCircle size={27} /></div>
          <div className="support-copy">
            <span className="eyebrow">GENTE DE VERDADE, DO SEU LADO</span>
            <h2>Não precisa resolver tudo sozinho.</h2>
            <p>Toda contratação passa pela validação da nossa equipe. Depois da confirmação do pagamento, você recebe as orientações e acompanha as atualizações pelo WhatsApp.</p>
          </div>
          <div className="support-action">
            <span className="support-status"><i /> Atendimento via WhatsApp</span>
            <a className="button button-primary" href="#planos">Começar minha adesão <ArrowRight size={17} /></a>
            <small>Canal oficial de WhatsApp em configuração.</small>
          </div>
        </div>
      </section>

      <section className="faq-section section-pad" id="duvidas">
        <div className="container faq-layout">
          <div className="section-heading">
            <span className="eyebrow">TIRE SUAS DÚVIDAS</span>
            <h2>Informação clara.<br /><span>Escolha tranquila.</span></h2>
            <p>Se ainda ficou alguma dúvida, nossa equipe poderá orientar você durante a contratação.</p>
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
