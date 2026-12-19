# Notificações Web Push do Vantta ADM

Esta implementação envia notificações privadas para os dispositivos em que um administrador autenticado ativou o Web Push. Os eventos são **novo cadastro** e **pagamento confirmado**. A notificação não contém nome, CPF, e-mail, telefone, plano ou valor; o clique sempre abre `/adm-vantta`. O `icon` usa o mesmo ativo oficial declarado no manifest (`https://wiulegwshqyqssnkmlbf.supabase.co/storage/v1/object/public/site-assets/vantta-logo.jpg`); não definimos `badge` porque o ativo é JPEG colorido, não uma imagem monocromática/transparente apropriada para badge.

## 1. Gerar as chaves VAPID

Em um terminal local com Node/npm, execute:

```bash
npx --yes web-push generate-vapid-keys --json
```

Guarde o par gerado localmente. Não envie a chave privada pelo chat, não a coloque no repositório e não use a chave privada no navegador.

Defina as variáveis no terminal local, substituindo os valores pelos que o comando acabou de gerar:

```bash
export VAPID_PUBLIC_KEY='COLE_AQUI_A_CHAVE_PUBLICA_GERADA'
export VAPID_PRIVATE_KEY='COLE_AQUI_A_CHAVE_PRIVADA_GERADA'
export VANTTA_PUSH_INTERNAL_SECRET="$(openssl rand -hex 32)"
```

A chave pública precisa ser a mesma nos dois ambientes:
- **Site (Lovable/ambiente de build):** crie a variável pública `VITE_VAPID_PUBLIC_KEY` com o valor de `VAPID_PUBLIC_KEY`. Depois faça novo build/publicação do site para o Vite incorporá-la.
- **Supabase Edge Functions:** cadastre `VAPID_PUBLIC_KEY` como secret.

A chave privada existe **somente** no Supabase como secret `VAPID_PRIVATE_KEY`.

A aplicação lê exclusivamente `VITE_VAPID_PUBLIC_KEY` em `src/lib/site-config.ts`. O valor deve ser a **chave pública** correspondente ao secret Supabase `VAPID_PUBLIC_KEY` (nunca `VAPID_PRIVATE_KEY`): base64url com 87 caracteres sem padding ou 88 com padding, sem aspas nem espaços, decodificando para exatamente 65 bytes cujo primeiro byte é `0x04` (ponto P-256 não comprimido). Se o valor estiver ausente ou malformado, o ADM informa isso antes de tentar a assinatura. Não versione arquivos `.env`; configure a variável no ambiente de build e gere uma nova publicação após qualquer correção.

## 2. Executar o SQL

No Supabase Dashboard do projeto `wiulegwshqyqssnkmlbf`, abra **SQL Editor → New query**, cole e execute o arquivo:

`supabase/vantta-adm-push.sql`

Ele cria:
- `public.vantta_adm_push_subscriptions`: endpoints e chaves de assinatura por e-mail ADM, com unicidade por endpoint e índices por administrador/expiração;
- `public.vantta_adm_push_events`: registro idempotente de eventos enviados, com estado de processamento e tentativas;
- `public.claim_vantta_adm_push_event(...)`: claim atômico para impedir envios duplicados e permitir recuperação de tentativas interrompidas.

As duas tabelas têm RLS habilitado, sem políticas para `anon` ou `authenticated`; o acesso é restrito ao backend com `service_role`. O SQL é idempotente.

## 3. Cadastrar secrets no Supabase

No terminal local, com o Supabase CLI autenticado, execute:

```bash
supabase secrets set \
  VAPID_PUBLIC_KEY="$VAPID_PUBLIC_KEY" \
  VAPID_PRIVATE_KEY="$VAPID_PRIVATE_KEY" \
  VAPID_SUBJECT="mailto:gabrieldejesuskk@gmail.com" \
  VANTTA_PUSH_INTERNAL_SECRET="$VANTTA_PUSH_INTERNAL_SECRET" \
  --project-ref wiulegwshqyqssnkmlbf
```

`SUPABASE_URL`, `SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY` são variáveis padrão fornecidas ao runtime das Edge Functions do Supabase. Não as copie para o frontend. Mantenha também o secret já existente `CAKTO_WEBHOOK_SECRET`; ele continua sendo usado pelo webhook Cakto.

O mesmo valor local de `VANTTA_PUSH_INTERNAL_SECRET` será usado no header do Database Webhook no passo 5. Não o publique nem o envie pelo chat.

## 4. Fazer deploy das Edge Functions

Depois de cadastrar os secrets, na raiz do repositório execute:

```bash
supabase functions deploy vantta-adm-push --project-ref wiulegwshqyqssnkmlbf
supabase functions deploy cakto-webhook --project-ref wiulegwshqyqssnkmlbf
```

As duas funções estão configuradas com `verify_jwt = false` no `supabase/config.toml` porque validam sua própria autenticação: a função Push valida JWT + allowlist nas ações do painel e o segredo interno nas chamadas de webhook; o webhook Cakto valida a assinatura/segredo Cakto. Não remova essas validações.

Endpoint interno:
`https://wiulegwshqyqssnkmlbf.supabase.co/functions/v1/vantta-adm-push`

## 5. Configurar o evento de novo cadastro

No Supabase Dashboard, abra **Database → Webhooks → Create a new webhook** e configure:

| Campo | Valor |
|---|---|
| Name | `vantta-adm-new-signup-push` |
| Table | `public.heropass_cadastros` |
| Events | somente `INSERT` |
| Type | `HTTP Request` / `POST` |
| URL | `https://wiulegwshqyqssnkmlbf.supabase.co/functions/v1/vantta-adm-push` |
| Header | `Content-Type: application/json` |
| Header | `x-vantta-push-secret: <valor local de VANTTA_PUSH_INTERNAL_SECRET>` |

Use o valor da variável local, sem os sinais `<>`. O payload padrão do Database Webhook é aceito; a função usa somente `schema`, `table`, `type` e `record.id`, ignorando os demais campos do cadastro. Não configure evento UPDATE nesta tabela.

**Pagamento não exige outro Database Webhook.** O próprio `cakto-webhook` chama a função Push somente para itens Cakto com `status = "paid"`, depois de localizar/atualizar o cadastro. Reenvios com o mesmo identificador de transação usam a mesma chave idempotente. O evento pendente/iniciado não gera notificação. Uma falha temporária de despacho retorna erro no webhook Cakto para permitir reenvio do provedor; o status do pagamento já confirmado no banco não é revertido.

Idempotência:
- cadastro: `signup:<cadastro-id>`;
- pagamento: `payment:<cakto-refId-ou-id>:<cadastro-id>`;
- a tabela de eventos impede repetição de evento enviado e libera nova tentativa quando uma tentativa anterior falhou ou ficou presa por mais de cinco minutos;
- o marcador Cakto existente continua protegendo a atualização do cadastro.

## 6. Ativar e testar

1. Configure `VITE_VAPID_PUBLIC_KEY` no ambiente de build do site com o mesmo valor público de `VAPID_PUBLIC_KEY` no Supabase; confirme 87–88 caracteres e decodificação para 65 bytes iniciados por `0x04`. Não versione `.env`; depois de corrigir a variável, publique um novo build. A chave pública não é segredo; não adicione a chave privada a nenhuma variável `VITE_*`.
2. Abra `https://vanttaclube.lovable.app/adm-vantta` (ou o domínio publicado do ADM), entre com um e-mail da allowlist e localize **Notificações do ADM**.
3. No computador, use Chrome/Edge/Firefox atualizado em HTTPS e clique **Ativar neste dispositivo**. Permita notificações quando o navegador perguntar.
4. No iPhone/iPad (iOS/iPadOS 16.4 ou superior): abra no Safari, toque em **Compartilhar → Adicionar à Tela de Início**, abra o ADM pelo ícone instalado, entre e então ative as notificações. Uma aba Safari comum não habilita Web Push no iOS.
5. Com a assinatura ativa, clique **Enviar teste**. A função valida a sessão ADM e envia o teste apenas para o endpoint deste dispositivo.
6. Para testar cadastro, faça uma submissão controlada no formulário em ambiente de teste/produção controlada; o INSERT em `heropass_cadastros` dispara o Database Webhook. Remova o registro de teste conforme o procedimento operacional da equipe.
7. Para testar pagamento, use uma transação de teste/validação da Cakto que realmente emita `purchase_approved` ou `subscription_renewed` com `data.status = "paid"`. Eventos pendentes/iniciados não devem notificar.
8. Toque na notificação: o service worker fecha o aviso e abre/foca `/adm-vantta`.
9. Clique **Desativar** para remover a assinatura deste dispositivo do backend e do navegador. Outros dispositivos permanecem ativos.
10. Se o serviço Push responder HTTP 404/410, a assinatura inválida é removida automaticamente do banco. Ao abrir o ADM, o estado local é reconciliado; o painel informa a expiração no teste e permite ativar novamente.

## Limitações operacionais

- O navegador precisa oferecer Service Worker, Push API e Notifications, estar em HTTPS e ter permissão concedida. Navegadores sem suporte continuam usando o painel normalmente.
- A permissão é por navegador/dispositivo; ativar em um aparelho não ativa os demais.
- O PWA precisa ter o novo build com a chave pública VAPID. O backend precisa do SQL, secrets, deploy das duas funções e Database Webhook de INSERT para os eventos funcionarem de ponta a ponta.
- A função não envia dados pessoais na notificação. Os detalhes completos continuam disponíveis somente após autenticação no ADM.
- A limpeza automática de assinaturas inválidas acontece quando o serviço Push retorna 404/410; não existe varredura periódica de assinaturas sem tentativa de envio.
