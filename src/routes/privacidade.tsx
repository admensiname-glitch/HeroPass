import { createFileRoute, Link } from "@tanstack/react-router";
export const Route = createFileRoute("/privacidade")({
  head: () => ({ meta: [{ title: "Política de privacidade — Vantta Clube" }, { name: "description", content: "Política de privacidade do Vantta Clube." }] }),
  component: Page,
});
function Page() {
  return (
    <main className="min-h-screen bg-background px-6 py-16">
      <div className="mx-auto max-w-3xl">
        <h1 className="text-3xl font-bold text-foreground">Política de privacidade</h1>
        <p className="mt-3 text-muted-foreground">Vantta Clube. Identificação completa da empresa (razão social, CNPJ e endereço) será publicada aqui antes da divulgação oficial.</p>
        <h2 className="mt-8 text-xl font-bold text-foreground">1. Dados coletados</h2>
        <p className="mt-2 text-muted-foreground">Nome, CPF, data de nascimento, WhatsApp, e-mail e CEP dos participantes, informados no formulário de contratação.</p>
        <h2 className="mt-8 text-xl font-bold text-foreground">2. Finalidade</h2>
        <p className="mt-2 text-muted-foreground">Viabilizar a associação, o cadastro nas plataformas parceiras (Wellhub/TotalPass) e o atendimento.</p>
        <h2 className="mt-8 text-xl font-bold text-foreground">3. Compartilhamento</h2>
        <p className="mt-2 text-muted-foreground">Dados são compartilhados apenas com as plataformas necessárias à ativação e com prestadores de pagamento, na medida necessária.</p>
        <h2 className="mt-8 text-xl font-bold text-foreground">4. Seus direitos</h2>
        <p className="mt-2 text-muted-foreground">Você pode solicitar acesso, correção ou exclusão dos seus dados pelo WhatsApp oficial, conforme a LGPD.</p>
        <h2 className="mt-8 text-xl font-bold text-foreground">5. Segurança</h2>
        <p className="mt-2 text-muted-foreground">Adotamos medidas técnicas e organizacionais para proteger os dados contra acesso não autorizado.</p>
        <Link to="/" className="mt-10 inline-block font-semibold text-primary hover:underline">Voltar ao início</Link>
      </div>
    </main>
  );
}
