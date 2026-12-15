import { createFileRoute, Link } from "@tanstack/react-router";
export const Route = createFileRoute("/termos")({
  head: () => ({ meta: [{ title: "Termos de uso — Vantta Clube" }, { name: "description", content: "Termos de uso do Vantta Clube." }] }),
  component: Page,
});
function Page() {
  return (
    <main className="min-h-screen bg-background px-6 py-16">
      <div className="mx-auto max-w-3xl">
        <h1 className="text-3xl font-bold text-foreground">Termos de uso</h1>
        <p className="mt-3 text-muted-foreground">Vantta Clube. Identificação completa da empresa (razão social, CNPJ e endereço) será publicada aqui antes da divulgação oficial.</p>
        <h2 className="mt-8 text-xl font-bold text-foreground">1. O clube</h2>
        <p className="mt-2 text-muted-foreground">O Vantta Clube é uma associação anual que dá acesso a benefícios de parceiros, incluindo Wellhub e TotalPass, conforme o plano contratado.</p>
        <h2 className="mt-8 text-xl font-bold text-foreground">2. Planos e valores</h2>
        <p className="mt-2 text-muted-foreground">Wellhub: Individual R$ 149,90/ano, Duplo R$ 269,90/ano, Triplo R$ 369,90/ano e Quarteto R$ 469,90/ano. TotalPass Família: R$ 250,00/ano para titular e até 4 dependentes. A mensalidade do aplicativo é separada e paga diretamente no app.</p>
        <h2 className="mt-8 text-xl font-bold text-foreground">3. Pagamento</h2>
        <p className="mt-2 text-muted-foreground">Pix, cartão de crédito em até 12x (juros por conta do cliente) ou boleto, conforme disponibilidade no fechamento.</p>
        <h2 className="mt-8 text-xl font-bold text-foreground">4. Ativação</h2>
        <p className="mt-2 text-muted-foreground">A ativação segue as regras e prazos de cada plataforma parceira após a confirmação do pagamento e dos dados.</p>
        <h2 className="mt-8 text-xl font-bold text-foreground">5. Cancelamento</h2>
        <p className="mt-2 text-muted-foreground">Solicitações de cancelamento e reembolso são tratadas pelo canal oficial de atendimento no WhatsApp, observada a legislação aplicável.</p>
        <h2 className="mt-8 text-xl font-bold text-foreground">6. Contato</h2>
        <p className="mt-2 text-muted-foreground">Atendimento pelo WhatsApp oficial divulgado neste site.</p>
        <Link to="/" className="mt-10 inline-block font-semibold text-primary hover:underline">Voltar ao início</Link>
      </div>
    </main>
  );
}
