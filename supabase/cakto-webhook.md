# Webhook Cakto — HeroPass / Vantta

## Configuração

1. No Supabase, abra o projeto `wiulegwshqyqssnkmlbf` e execute `supabase/painel-adm-pago-em.sql` (se ainda não executado) e `supabase/cakto-webhook-columns.sql`. A segunda migration cria `observacoes`, usada para idempotência.
2. Cadastre o secret no ambiente das Edge Functions:
   ```sh
   supabase secrets set CAKTO_WEBHOOK_SECRET="COLE_AQUI_O_SECRET_GERADO_NA_CAKTO" --project-ref wiulegwshqyqssnkmlbf
   ```
   Não coloque esse valor no site, no repositório ou em variáveis públicas. `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` são lidas do ambiente da função.
3. Faça o deploy:
   ```sh
   supabase functions deploy cakto-webhook --project-ref wiulegwshqyqssnkmlbf
   ```
4. Cadastre na Cakto a URL:
   `https://wiulegwshqyqssnkmlbf.supabase.co/functions/v1/cakto-webhook`
5. Ative os eventos `purchase_approved` e `subscription_renewed`. A função está configurada com `verify_jwt = false`; a autenticação é feita pelo HMAC ou pelo campo `secret` do corpo, nunca por JWT.

## Como funciona e como testar

- Aceita somente POST. Lê o corpo bruto antes de validar `X-Cakto-Timestamp` + `X-Cakto-Signature: v1=...` (HMAC-SHA256) com tolerância de cinco minutos. Se a assinatura não vier, compara em tempo constante o campo `secret` do JSON com `CAKTO_WEBHOOK_SECRET`. Se a assinatura vier e for inválida, não usa o fallback.
- Aceita `data` como objeto ou array. Só processa os dois eventos acima quando `data.status = "paid"`; outros eventos/status retornam HTTP 200 sem alteração.
- Localiza por e-mail (trim/lowercase, comparação case-insensitive) e, se não houver resultado, por telefone normalizado (DDD+número, sem DDI 55). Atualiza todos os cadastros encontrados; não cria cadastro novo.
- `novo`/`conversando` passam para `pagou`; `pagou` permanece; `ativado` permanece ativado e recebe a nova data de pagamento/renovação. Usa `paidAt` ou a hora atual.
- Registra `[Cakto:refId]` em `observacoes`, preservando o texto existente. Reenvio do mesmo pedido não duplica o marcador nem regride status.
- Para um teste seguro, use primeiro o botão de teste da Cakto: o payload fictício deve retornar `matched: 0` e não inserir nada. Para validar uma atualização ponta a ponta, faça uma compra de teste com e-mail/telefone que já pertença a um cadastro de teste controlado e confira o status no ADM.
- Resposta de sucesso: `{ ok, event, matched, updated }`. Falhas de autenticação retornam 401; erro interno retorna 500 genérico. Logs contêm somente evento, refId e contagens, nunca dados pessoais.

## Limitações e observações

- Se nenhum cadastro casar, a resposta é HTTP 200 com `matched: 0`; a função deliberadamente não insere lead. O teste fictício da Cakto não deve poluir o painel.
- Se `pago_em` ainda não existir, a função tenta preservar o marcador e repete a atualização somente com `status`; a resposta sinaliza `pago_em_missing: true`. Execute a migration existente para gravar datas.
- Se `observacoes` não existir, o marcador idempotente não pode ser persistido; a resposta sinaliza `observacoes_missing: true`. Execute a migration acima antes de ativar o webhook.
- O telefone da Cakto pode vir em E.164 sem o sinal `+`; a normalização remove pontuação e o DDI 55.
- A função não valida produto/plano/valor: qualquer compra paga dos eventos configurados que casar por e-mail ou telefone confirma o cadastro correspondente. Revise os eventos habilitados na Cakto.
