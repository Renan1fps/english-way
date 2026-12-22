# Deploy do TeacherHub

Guia do primeiro deploy, do ambiente de desenvolvimento e do dia a dia. Preços, planos e telas de
terceiros foram consultados em **22/12/2026** e mudam: confira antes de contratar.

## Índice

1. [Visão geral](#1-visão-geral)
2. [Antes de começar: o que ainda não funciona](#2-antes-de-começar-o-que-ainda-não-funciona)
3. [Onde hospedar o front](#3-onde-hospedar-o-front)
4. [Enviar o código para o GitHub](#4-enviar-o-código-para-o-github)
5. [Railway: banco, API e worker](#5-railway-banco-api-e-worker)
6. [Vercel: o site](#6-vercel-o-site)
7. [Domínios](#7-domínios)
8. [Arquivos (Cloudflare R2)](#8-arquivos-cloudflare-r2)
9. [E-mail (Resend)](#9-e-mail-resend)
10. [Google: login e Agenda](#10-google-login-e-agenda)
11. [Ambiente de desenvolvimento na nuvem](#11-ambiente-de-desenvolvimento-na-nuvem)
12. [Desenvolvimento local](#12-desenvolvimento-local)
13. [Variáveis de ambiente](#13-variáveis-de-ambiente)
14. [Checklist pós-deploy](#14-checklist-pós-deploy)
15. [Rollback](#15-rollback)
16. [Erros comuns](#16-erros-comuns)
17. [Opcional: Railway como código](#17-opcional-railway-como-código)
18. [O que não foi verificado](#18-o-que-não-foi-verificado)
19. [Assinatura do professor (AbacatePay)](#19-assinatura-do-professor-abacatepay)

## 1. Visão geral

```
navegador ──► Vercel (Next.js) ── /api/* ──► Railway: api ──► Railway: Postgres
     │                                       Railway: worker ──┘   (filas e tarefas agendadas)
     └── upload/download direto ──► Cloudflare R2
```

- O navegador só fala com o site. O Next.js repassa `/api/*` para a API, então o cookie de sessão é
  do próprio domínio do site. Não há CORS na API.
- `api` e `worker` são **dois serviços do mesmo código e da mesma imagem Docker**
  (`apps/api/Dockerfile`), com comandos de início diferentes. Sem o worker, nenhum e-mail sai e
  nenhuma cobrança é gerada.

Arquivos deste repositório usados no deploy:

| Arquivo                              | Para quê                                       |
| ------------------------------------ | ---------------------------------------------- |
| `apps/api/Dockerfile`                | Imagem da API e do worker                      |
| `.dockerignore`                      | O que fica fora da imagem                      |
| `deploy/railway.api.env.example`     | Variáveis do serviço `api`, produção           |
| `deploy/railway.api.dev.env.example` | Variáveis do serviço `api`, ambiente `dev`     |
| `deploy/railway.worker.env.example`  | Variáveis do serviço `worker`, os dois         |
| `deploy/vercel.env.example`          | Variáveis do site na Vercel                    |
| `apps/web/vercel.json`               | Build e região na Vercel (fica na raiz do web) |
| `.railway/railway.ts`                | Opcional: serviços do Railway como código      |

Não existe `railway.json`: o Railway descontinuou esse formato. Serviços novos não podem usá-lo, e
os antigos deixam de lê-lo em 01/01/2027
([documentação](https://docs.railway.com/config-as-code)).

**Ordem recomendada:** código no GitHub (4) → Railway (5) → Vercel (6) → conferir (14). Depois
domínio, arquivos, e-mail e Google (7 a 10). O sistema sobe sem os quatro últimos.

## 2. Antes de começar: o que ainda não funciona

- **Alunos não pagam pela plataforma.** O professor recebe por fora (Pix, dinheiro) e marca como
  pago. Deixe `PLATFORM_PAYMENTS_ENABLED=false`.
- **A assinatura do professor usa a AbacatePay, mas ainda não foi testada com uma conta real.** O
  padrão é `SUBSCRIPTION_BILLING_PROVIDER=fake`: ninguém consegue assinar e, depois de
  `TRIAL_DAYS` (14) dias mais `SUBSCRIPTION_GRACE_DAYS` (7), a conta vira somente leitura. Para
  cobrar, siga o [passo 19](#19-assinatura-do-professor-abacatepay).
- **Os textos de `/privacidade` e `/termos` são provisórios.** Precisam de revisão jurídica antes do
  lançamento. O Railway não tem região no Brasil: os dados ficarão nos EUA, o que a política de
  privacidade precisa informar (LGPD).
- Não foi feito teste de invasão (ver [docs/operations.md](docs/operations.md)).

## 3. Onde hospedar o front

**Recomendação: Vercel, no plano Pro.**

- É a empresa que mantém o Next.js: build, `rewrites` e o proxy do app funcionam sem adaptador.
- Foi a escolha de arquitetura do projeto.
- A Vercel sobrescreve o `X-Forwarded-For` com o IP real do visitante
  ([documentação](https://vercel.com/docs/headers/request-headers)), do que depende o limite de
  tentativas de login.

**Atenção ao plano (consultado em 22/12/2026):** o plano gratuito (Hobby) é **proibido para uso
comercial**. Os termos dizem: _"You shall only use the Services under a Hobby plan for your personal
or non-commercial use."_ ([termos](https://vercel.com/legal/terms)). O TeacherHub é um produto pago,
então use o **Pro: US$ 20/mês** por pessoa que faz deploy, com US$ 20 de crédito de uso
([preços](https://vercel.com/pricing)).

Alternativas, **nenhuma testada com este projeto**:

| Opção                         | A favor                                                    | Contra                                                                                                |
| ----------------------------- | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Railway (um terceiro serviço) | Uma conta e uma fatura só                                  | Falta um Dockerfile do web; consome crédito; o limite de tentativas precisa ser revisto               |
| Netlify                       | Tem plano gratuito de 300 créditos/mês (~15 GB de tráfego) | A página de preços não fala sobre uso comercial (leia os termos); esgotados os créditos, o site pausa |

**Railway, custo:** o plano Hobby custa US$ 5/mês e inclui US$ 5 de uso; o excedente é cobrado à
parte ([planos](https://docs.railway.com/pricing/plans)). Com `api`, `worker` e Postgres em dois
ambientes, conte com passar disso. Acompanhe em **Usage** e defina um limite de gasto.

## 4. Enviar o código para o GitHub

O repositório é `github.com/Renan1fps/english-way`. O deploy de produção sai da branch `main`.

1. Rode as verificações na raiz:

   ```bash
   npm ci
   npm run format:check && npm run lint && npm run typecheck && npm test && npm run build
   ```

   (No PowerShell 5, rode um comando por vez: ele não aceita `&&`.)

2. Confirme que nenhum segredo vai junto: `git status` não pode listar `.env`.
3. Envie a branch com o trabalho, abra um Pull Request para `main` e faça o merge com o CI verde.
4. Crie a branch do ambiente de desenvolvimento:

   ```bash
   git switch main
   git pull
   git switch -c dev
   git push -u origin dev
   ```

## 5. Railway: banco, API e worker

### 5.1 Projeto e banco

1. Crie uma conta em <https://railway.com>, entre com o GitHub e assine o plano Hobby.
2. **New Project → Empty Project**. Renomeie para `teacherhub`.
3. **Create → Database → PostgreSQL**. O serviço precisa se chamar exatamente `Postgres` (as
   variáveis o referenciam por esse nome). Em **Settings**, escolha a região **US East**.
4. No serviço `Postgres`, aba **Backups**, ative os agendamentos diário e semanal. No Hobby eles
   começam desligados; se a opção não aparecer no seu plano, programe um `pg_dump` você mesmo.

### 5.2 Segredos

Gere **um valor diferente** para `SESSION_SECRET` e outro para `ENCRYPTION_KEY`:

```bash
openssl rand -base64 32
# ou, sem openssl (funciona no PowerShell):
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Guarde os dois em um gerenciador de senhas. **Trocar a `ENCRYPTION_KEY` depois invalida os dados
cifrados** (conexões com a Agenda, links de e-mail ainda na fila).

### 5.3 Serviço `api`

1. **Create → Empty Service**. Nome: `api`. (Se o Railway criar serviços sozinho a partir do
   monorepo, apague-os e crie vazios: evita builds errados.)
2. **Settings → Networking → Generate Domain**, porta `3000`. Anote o endereço: é o `API_URL` que a
   Vercel vai usar. Faça isso **antes** do primeiro deploy, senão `API_URL` fica vazio e a API não
   sobe.
3. **Variables → Raw Editor**: cole `deploy/railway.api.env.example` (se o editor recusar as linhas
   com `#`, apague-as). Depois preencha:
   - `SESSION_SECRET` e `ENCRYPTION_KEY` (5.2);
   - `APP_URL`: o endereço do site. Se ainda não sabe, deixe um provisório
     (`https://exemplo.vercel.app`) e corrija no passo 6;
   - o resto pode ficar vazio por enquanto. Mantenha `MAIL_DRIVER=console`.
4. **Settings**:

   | Campo                | Valor                                                                                               |
   | -------------------- | --------------------------------------------------------------------------------------------------- |
   | Source → Repo        | `Renan1fps/english-way`, branch `main`                                                              |
   | Root Directory       | vazio (a imagem é construída da raiz)                                                               |
   | Watch Paths          | `apps/api/**`, `package.json`, `package-lock.json`, `tsconfig.base.json`                            |
   | Custom Start Command | `node dist/main.js`                                                                                 |
   | Pre-deploy Command   | `node /app/node_modules/typeorm/cli.js -d /app/apps/api/dist/database/data-source.js migration:run` |
   | Healthcheck Path     | `/api/v1/health`                                                                                    |
   | Region               | **US East**                                                                                         |
   | Replicas             | **1** (o limite de tentativas é contado na memória de cada instância)                               |

   O Dockerfile é indicado pela variável `RAILWAY_DOCKERFILE_PATH=apps/api/Dockerfile`, que já está
   no arquivo colado.

5. Clique em **Deploy**. O _pre-deploy_ aplica as migrations antes de a nova versão entrar; se
   falhar, o deploy é cancelado e a versão anterior continua no ar. Nos logs deve aparecer
   `Migration ... has been executed successfully`.
6. Teste: abra `https://SEU-DOMINIO-DA-API/api/v1/health`. Esperado: `"status":"ok"`.

Em **Settings → Source**, ative **Wait for CI** para o Railway só publicar com o GitHub Actions
verde.

### 5.4 Serviço `worker`

1. **Create → Empty Service**, nome `worker`.
2. **Variables → Raw Editor**: cole `deploy/railway.worker.env.example`. Não preencha nada: tudo
   aponta para as variáveis da `api`.
3. **Settings**: mesmo repositório, branch, Watch Paths, região e 1 réplica da `api`, mas:
   - Custom Start Command: `node dist/worker.js`
   - **sem** Pre-deploy Command, **sem** Healthcheck e **sem** domínio (não é um servidor web).
4. **Deploy**. Nos logs não deve haver erros. Se o worker subir antes de as migrations terminarem
   na primeira vez, ele reinicia sozinho.

## 6. Vercel: o site

1. Crie a conta em <https://vercel.com> com o GitHub e assine o **Pro**.
2. **Add New → Project** e importe `english-way`.
3. Configure antes do primeiro deploy:
   - **Root Directory:** `apps/web` (mantenha ligado "Include files outside the root directory": o
     build usa o `package-lock.json` e o `tsconfig.base.json` da raiz);
   - **Framework Preset:** Next.js. O `apps/web/vercel.json` já define o comando de build e a região
     `iad1` (Virgínia, ao lado da API);
   - **Node.js Version:** 22.x.
4. **Environment Variables** (ambiente _Production_), veja `deploy/vercel.env.example`:
   - `API_URL` = `https://SEU-DOMINIO-DA-API` (sem barra no final);
   - `STORAGE_ORIGIN` = origem do R2 (passo 8). Pode ficar para depois: até lá os uploads são
     bloqueados.
5. **Deploy**. O build baixa a fonte General Sans de `cdn.fontshare.com` e confere o arquivo.
6. Copie o endereço do site e volte ao Railway: em `api`, ajuste `APP_URL` (e
   `GOOGLE_REDIRECT_URI`, se já usa Google). O `worker` acompanha sozinho; faça o redeploy dos dois.

**As variáveis do site são lidas no build.** Depois de mudar uma, faça **Redeploy** na Vercel.

## 7. Domínios

Opcional para testar, **obrigatório para enviar e-mail** (passo 9). Compre em
<https://registro.br> (`.com.br`) ou em qualquer registrador.

1. **Site:** Vercel → Settings → Domains → adicione `app.seudominio.com.br` e crie no DNS o registro
   que a Vercel mostrar (CNAME). O HTTPS é automático.
2. **API (opcional):** o navegador não a chama direto, então o domínio `*.up.railway.app` basta. Se
   quiser `api.seudominio.com.br`: Railway → `api` → Settings → Networking → Custom Domain.
3. Atualize `APP_URL` e `GOOGLE_REDIRECT_URI` no Railway, a CORS do R2 e as URLs no Google. Se o
   domínio da API mudou, atualize `API_URL` nos dois lados e refaça o build do site.

## 8. Arquivos (Cloudflare R2)

Sem isto, só o upload de materiais fica indisponível (erro 503). O plano gratuito inclui 10 GB de
armazenamento, 1 milhão de escritas e 10 milhões de leituras por mês, sem taxa de saída
([preços](https://developers.cloudflare.com/r2/pricing/); o preço do excedente muda em 2027).

1. Conta em <https://dash.cloudflare.com> → **R2** (pede cartão).
2. Crie o bucket `teacherhub-prod` (e `teacherhub-dev` para o outro ambiente). **Não** ative acesso
   público.
3. No bucket → **Settings → CORS Policy**, com o endereço exato do site:

   ```json
   [
     {
       "AllowedOrigins": ["https://app.seudominio.com.br"],
       "AllowedMethods": ["PUT"],
       "AllowedHeaders": ["content-type"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```

4. **Manage R2 API Tokens → Create**: permissão _Object Read & Write_, restrito ao bucket. Copie
   Access Key ID, Secret Access Key e o endpoint `https://SEU_ACCOUNT_ID.r2.cloudflarestorage.com`.
5. No Railway (`api`): `S3_ENDPOINT` (o endpoint, **sem** o nome do bucket), `S3_REGION=auto`,
   `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_FORCE_PATH_STYLE=false`.
6. Na Vercel: `STORAGE_ORIGIN=https://teacherhub-prod.SEU_ACCOUNT_ID.r2.cloudflarestorage.com`
   (**com** o nome do bucket na frente) e Redeploy.

## 9. E-mail (Resend)

Com `MAIL_DRIVER=console` **nada é enviado** (em produção nem o link aparece no log). Serve para o
primeiro teste: dá para se cadastrar e entrar, mas não confirmar e-mail, recuperar senha nem
convidar alunos.

Plano gratuito: 3.000 e-mails/mês, **100 por dia**, até 3 domínios ([preços](https://resend.com/pricing)).

1. Conta em <https://resend.com> → **Domains → Add Domain**. Prefira um subdomínio, como
   `mail.seudominio.com.br`.
2. Crie no DNS exatamente os registros mostrados (DKIM e SPF/MX). Recomendado também um DMARC: TXT
   em `_dmarc.seudominio.com.br` com `v=DMARC1; p=none;`.
3. Espere o status **Verified** (de minutos a algumas horas).
4. **API Keys → Create**, permissão _Sending access_.
5. No Railway (`api`):

   ```
   MAIL_DRIVER=resend
   RESEND_API_KEY=re_...
   MAIL_FROM=TeacherHub <nao-responda@mail.seudominio.com.br>
   ```

   Sem a chave ou o remetente, a API **não sobe** com `MAIL_DRIVER=resend`. Faça o redeploy de `api`
   e `worker`.

## 10. Google: login e Agenda

Opcional. Sem as três variáveis `GOOGLE_*`, o login com Google não funciona.

1. <https://console.cloud.google.com> → crie o projeto `teacherhub`.
2. **APIs & Services → Library** → ative a **Google Calendar API**.
3. **OAuth consent screen** (Google Auth Platform): tipo _External_, nome, e-mail de suporte,
   domínio, links de privacidade (`<APP_URL>/privacidade`) e termos (`<APP_URL>/termos`). Escopos:
   `openid`, `email`, `profile` e `https://www.googleapis.com/auth/calendar.events`.
4. **Credentials → Create credentials → OAuth client ID → Web application**. Em **Authorized
   redirect URIs**, as duas (usam o endereço do **site**, não o da API):

   ```
   https://app.seudominio.com.br/api/v1/auth/google/callback
   https://app.seudominio.com.br/api/v1/teacher/calendar/callback
   ```

5. No Railway (`api`): `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` e
   `GOOGLE_REDIRECT_URI=https://app.seudominio.com.br/api/v1/auth/google/callback`.

Enquanto o app estiver em modo **Testing**, só entram os usuários de teste cadastrados (até 100), e
a conexão com a Agenda expira em 7 dias. Para liberar ao público, **publique** o app; o escopo da
Agenda é sensível e exige a verificação do Google, que pode levar semanas. Peça cedo.

## 11. Ambiente de desenvolvimento na nuvem

Um segundo ambiente, com banco, variáveis e branch (`dev`) próprios. Nunca aponte o `dev` para o
banco, o bucket ou os segredos de produção.

**Railway**

1. No topo do projeto, menu de ambientes → **New Environment → Duplicate Environment** (de
   `production`), nome `dev`. O banco novo nasce vazio.
2. **Antes de aprovar o deploy** das mudanças pendentes:
   - `api` → Variables → Raw Editor: **substitua tudo** por `deploy/railway.api.dev.env.example`,
     com `SESSION_SECRET` e `ENCRYPTION_KEY` **novos**;
   - `api` e `worker` → Settings → Source: branch `dev`;
   - `api` → Settings → Networking: gere um domínio para o `dev`.
3. Aplique as mudanças e confira o `/api/v1/health` do novo domínio.

**Vercel** (branch `dev` gera um deploy _Preview_ com endereço fixo, algo como
`https://english-way-git-dev-sua-equipe.vercel.app`)

1. **Settings → Environment Variables**: crie `API_URL` e `STORAGE_ORIGIN` para **Preview**, com a
   opção de branch `dev` e os valores do ambiente `dev`.
2. Faça um push na `dev`, copie o endereço e coloque-o em `APP_URL` na `api` do ambiente `dev` (e
   na CORS do bucket `teacherhub-dev`; no Google, crie outro cliente OAuth com essas URLs).
3. Previews vêm protegidos por login da Vercel (**Deployment Protection**). Para outras pessoas
   testarem, desative em Settings → Deployment Protection ou compartilhe o link.
4. Outras branches também geram Preview. Defina um `API_URL` de Preview geral apontando para a API
   `dev`, para nenhuma cair na produção.

**E-mail no `dev`:** o arquivo vem com `MAIL_DRIVER=console`. Para testar convites e senha, use
`resend` com o mesmo domínio e um remetente como `TeacherHub DEV <dev@mail.seudominio.com.br>`; a
cota de 100 por dia é compartilhada com a produção.

**Fluxo:** trabalhe em uma branch → PR para `dev` → teste no ambiente `dev` → PR de `dev` para
`main` → produção publica sozinha.

## 12. Desenvolvimento local

Precisa de Node 22.12+ e Docker.

```bash
npm install
cp .env.example .env              # preencha SESSION_SECRET e ENCRYPTION_KEY (passo 5.2)
docker compose up -d              # PostgreSQL
npm run migration:run -w apps/api
npm run start:dev -w apps/api            # terminal 1: API em :3000
npm run start:worker:dev -w apps/api     # terminal 2: worker
npm run dev -w apps/web                  # terminal 3: site em http://localhost:3001
```

Com `MAIL_DRIVER=console` e o worker rodando, os links de e-mail aparecem no log do worker. Para
arquivos (MinIO) e caixa de e-mail local (Mailpit), veja o [README](README.md#local-setup).

## 13. Variáveis de ambiente

### `api` e `worker` (Railway)

O `worker` recebe os mesmos valores por referência. "Sim" = o processo não sobe sem ela.

| Variável                          | Obrigatória      | Exemplo / observação                                                               |
| --------------------------------- | ---------------- | ---------------------------------------------------------------------------------- |
| `RAILWAY_DOCKERFILE_PATH`         | Sim (Railway)    | `apps/api/Dockerfile`                                                              |
| `DATABASE_URL`                    | Sim              | `${{Postgres.DATABASE_URL}}` (rede privada)                                        |
| `DATABASE_DIRECT_URL`             | Sim              | Igual à anterior. Se usar um pooler, esta tem que ser a conexão direta             |
| `APP_URL`                         | Sim              | `https://app.seudominio.com.br`; usada nos links de e-mail e redirecionamentos     |
| `API_URL`                         | Sim              | `https://${{RAILWAY_PUBLIC_DOMAIN}}`                                               |
| `SESSION_SECRET`                  | Sim              | 32+ caracteres: `openssl rand -base64 32`                                          |
| `ENCRYPTION_KEY`                  | Sim              | Exatamente 32 bytes em base64: `openssl rand -base64 32`                           |
| `NODE_ENV`                        | Sim em produção  | `production` (cookie seguro, sem Swagger e sem rotas de teste)                     |
| `PORT`                            | Não (`api`)      | `3000`, a mesma porta do domínio                                                   |
| `MAIL_DRIVER`                     | Não (`console`)  | `console` ou `resend`. `mailpit` é recusado em produção; `memory` é só para testes |
| `RESEND_API_KEY`                  | Com `resend`     | `re_...`                                                                           |
| `MAIL_FROM`                       | Com `resend`     | `TeacherHub <nao-responda@mail.seudominio.com.br>`                                 |
| `GOOGLE_CLIENT_ID`                | Não              | As três juntas ligam o Google                                                      |
| `GOOGLE_CLIENT_SECRET`            | Não              |                                                                                    |
| `GOOGLE_REDIRECT_URI`             | Não              | `<APP_URL>/api/v1/auth/google/callback`                                            |
| `S3_ENDPOINT`                     | Não              | `https://SEU_ACCOUNT_ID.r2.cloudflarestorage.com` (vazio só na AWS S3)             |
| `S3_REGION`                       | Para arquivos    | `auto` no R2                                                                       |
| `S3_BUCKET`                       | Para arquivos    | `teacherhub-prod`                                                                  |
| `S3_ACCESS_KEY_ID`                | Para arquivos    |                                                                                    |
| `S3_SECRET_ACCESS_KEY`            | Para arquivos    |                                                                                    |
| `S3_FORCE_PATH_STYLE`             | Não (`false`)    | `false` no R2; `true` no MinIO                                                     |
| `PLATFORM_PAYMENTS_ENABLED`       | Não (`false`)    | **`false` em produção**                                                            |
| `PAYMENT_GATEWAY`                 | Não (`fake`)     | Só existe `fake`                                                                   |
| `FAKE_GATEWAY_SECRET`             | Não              | Deixe sem definir em produção: cada processo sorteia um, e ninguém forja webhooks  |
| `FAKE_PLATFORM_GATEWAY_SECRET`    | Não              | Idem                                                                               |
| `TRIAL_DAYS`                      | Não (`14`)       | Inteiro maior que zero                                                             |
| `SUBSCRIPTION_GRACE_DAYS`         | Não (`7`)        |                                                                                    |
| `SUBSCRIPTION_BILLING_PROVIDER`   | Não (`fake`)     | `fake` ou `abacatepay`                                                             |
| `ABACATEPAY_API_KEY`              | Com `abacatepay` | `abc_dev_...` (teste) ou `abc_prod_...`; é segredo                                 |
| `ABACATEPAY_WEBHOOK_SECRET`       | Com `abacatepay` | 32+ caracteres: `openssl rand -hex 32`; é segredo                                  |
| `ABACATEPAY_PRODUCT_INICIO`       | Com `abacatepay` | `prod_...` do plano Início                                                         |
| `ABACATEPAY_PRODUCT_PROFISSIONAL` | Com `abacatepay` | `prod_...` do plano Profissional                                                   |
| `ABACATEPAY_PRODUCT_SEM_LIMITE`   | Com `abacatepay` | `prod_...` do plano Sem limite                                                     |
| `ABACATEPAY_METHODS`              | Não (`CARD`)     | `CARD`, `PIX` ou `CARD,PIX`                                                        |
| `CHARGE_GRACE_DAYS`               | Não (`0`)        | Dias após o vencimento antes de marcar atraso                                      |
| `E2E_TEST_ENDPOINTS`              | Não (`false`)    | Só para testes; ignorada em produção                                               |
| `MAILPIT_URL`                     | Não              | Só local                                                                           |
| `SENTRY_DSN`                      | Não              | Liga o Sentry                                                                      |
| `GIT_SHA`                         | Não              | `${{RAILWAY_GIT_COMMIT_SHA}}`                                                      |
| `LOG_LEVEL`                       | Não (`info`)     | `debug` no `dev`                                                                   |

### Site (Vercel, lidas no build)

| Variável                 | Obrigatória  | Exemplo / observação                                                |
| ------------------------ | ------------ | ------------------------------------------------------------------- |
| `API_URL`                | Sim          | `https://api-production-xxxx.up.railway.app`. Sem ela, `/api` falha |
| `STORAGE_ORIGIN`         | Para uploads | `https://teacherhub-prod.SEU_ACCOUNT_ID.r2.cloudflarestorage.com`   |
| `NEXT_PUBLIC_SENTRY_DSN` | Não          | DSN do Sentry (é público)                                           |
| `SENTRY_AUTH_TOKEN`      | Não          | Envia os source maps; é segredo                                     |
| `SENTRY_ORG`             | Com o token  |                                                                     |
| `SENTRY_PROJECT`         | Com o token  |                                                                     |
| `GIT_SHA`                | Não          | A Vercel já informa o commit                                        |

## 14. Checklist pós-deploy

- [ ] `https://SUA-API/api/v1/health` → `status: ok`, `queue.degraded: false`.
- [ ] `https://SEU-SITE/api/v1/health` → a mesma resposta (o repasse `/api` funciona).
- [ ] `https://SUA-API/api/v1/docs` → 404 (Swagger desligado em produção).
- [ ] Logs do `worker` sem erros.
- [ ] Cadastro de professor, sair e entrar de novo.
- [ ] Com Resend: o e-mail de confirmação chega e o link abre no seu domínio.
- [ ] Criar aluno, convidar e aceitar o convite em uma janela anônima.
- [ ] Criar uma aula e uma cobrança, e marcá-la como paga.
- [ ] Com R2: enviar e baixar um material (console do navegador sem erro de CSP ou CORS).
- [ ] Com Google: entrar com Google e conectar a Agenda.
- [ ] Monitor externo (ex.: UptimeRobot) em `/api/v1/health`, alertando se o corpo tiver
      `"degraded":true`: é assim que se percebe um worker parado.
- [ ] Backup do Postgres ativo.

### Conferir o IP do visitante (importante)

Os limites de tentativas usam o **primeiro** endereço do `X-Forwarded-For`. A Vercel coloca ali o IP
do visitante, mas a documentação do Railway não diz se o proxy dele **acrescenta** ou **substitui**
esse cabeçalho. Só dá para saber no ambiente real:

1. Descubra seu IP (ex.: <https://ifconfig.me>).
2. Entre no site **pelo endereço da Vercel**.
3. No Railway, logs da `api`, abra a linha do `POST /api/v1/auth/login` e veja
   `req.headers["x-forwarded-for"]`.

- O primeiro endereço é o seu → correto, nada a fazer.
- É outro (um IP da Vercel) → o Railway substituiu o cabeçalho e **todos os visitantes dividem o
  mesmo limite** (ex.: 5 cadastros por hora no total, por servidor da Vercel). Não abra cadastro ao
  público antes de corrigir no código (`apps/api/src/modules/auth/client-address.ts`).

Quem chama a API direto pode forjar esse endereço; por isso login, cadastro e convite têm também um
teto pelo IP que o proxy viu.

## 15. Rollback

- **Site:** Vercel → Deployments → deploy anterior → **Instant Rollback** (ou _Promote to
  Production_).
- **API e worker:** Railway → serviço → **Deployments** → `⋮` no deploy anterior → **Rollback**.
  Faça nos **dois**. Só há rollback dentro da retenção do seu plano; fora dela, `git revert` e push.
- **Banco:** o rollback **não desfaz migrations**. Versão antiga com schema novo costuma funcionar
  quando a migration só adiciona coisas. Se precisar desfazer a última, faça **antes** de voltar o
  código, a partir da versão que a contém:

  ```bash
  # dentro do container da api (CLI do Railway: railway link; railway ssh)
  node /app/node_modules/typeorm/cli.js -d /app/apps/api/dist/database/data-source.js migration:revert
  ```

  Reverter pode apagar dados. Faça um backup antes; para perda de dados, restaure o backup na aba
  **Backups** do Postgres.

## 16. Erros comuns

| Sintoma                                                 | Causa e solução                                                                                                            |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `Invalid environment variables` no log                  | A mensagem diz qual. Frequentes: `API_URL` sem domínio gerado; `ENCRYPTION_KEY` com tamanho errado                         |
| `MAIL_DRIVER=resend needs RESEND_API_KEY and MAIL_FROM` | Preencha as duas ou volte para `console`                                                                                   |
| Build do Railway usa outra coisa que não o Dockerfile   | Falta `RAILWAY_DOCKERFILE_PATH`, ou Root Directory não está vazio                                                          |
| Pre-deploy falha                                        | Veja o log: quase sempre `DATABASE_URL` errada ou serviço do banco com outro nome                                          |
| Healthcheck expira                                      | Caminho diferente de `/api/v1/health` ou a API caiu ao subir (veja o log)                                                  |
| Site abre, mas tudo que chama `/api` falha              | `API_URL` ausente ou errada na Vercel; corrija e faça **Redeploy**                                                         |
| Build do site falha baixando a fonte                    | `cdn.fontshare.com` indisponível; tente de novo                                                                            |
| E-mails não chegam                                      | `worker` parado, `MAIL_DRIVER=console`, domínio não verificado ou cota diária. O log do `worker` mostra a recusa do Resend |
| Upload falha com erro de CSP                            | `STORAGE_ORIGIN` ausente ou sem o nome do bucket; Redeploy do site                                                         |
| Upload falha com erro de CORS                           | A CORS do R2 não tem o endereço exato do site                                                                              |
| `STORAGE_NOT_CONFIGURED` (503)                          | Faltam `S3_REGION`, `S3_BUCKET` ou as chaves                                                                               |
| `redirect_uri_mismatch` no Google                       | A URL cadastrada precisa ser idêntica, com o domínio do site                                                               |
| `RATE_LIMITED` para gente diferente                     | Veja [Conferir o IP do visitante](#conferir-o-ip-do-visitante-importante)                                                  |
| Professor preso em somente leitura                      | Fim do período de teste. Estenda pelo SQL abaixo                                                                           |

Estender o teste de um professor (Railway → `Postgres` → Data/Query, ou `psql` com a
`DATABASE_PUBLIC_URL`):

```sql
UPDATE teachers t
SET subscription_status = 'trialing', trial_ends_at = now() + interval '1 year'
FROM users u
WHERE u.id = t.user_id AND u.email = 'professor@exemplo.com';
```

## 17. Opcional: Railway como código

`.railway/railway.ts` descreve o Postgres, a `api` e o `worker` (o mesmo que a seção 5, com a branch
`dev` no ambiente `dev`). Ele **não toca em variáveis** nem cria domínios: esses continuam no painel.
Use depois que entender o caminho manual. Ainda **não foi aplicado em uma conta real**.

```bash
npm install -g @railway/cli          # 5.42.1 ou mais novo
npm install --prefix .railway        # SDK usado só por esse arquivo
railway login
railway link                         # escolha o projeto e o ambiente
railway config plan                  # só mostra as diferenças
railway config apply                 # pede confirmação
```

**Leia o plano inteiro.** O `apply` pode **apagar** recursos e configurações que não estão no
arquivo. Se aparecer qualquer remoção (especialmente do banco, de volume ou de domínio), não
confirme.

## 18. O que não foi verificado

Verificado localmente: a imagem Docker; migrations, API e worker com as variáveis dos arquivos de
`deploy/`, em PostgreSQL 16 e 18; o build do site com as variáveis da Vercel e o repasse `/api`.

**Não verificado, por exigir contas reais:** qualquer deploy no Railway ou na Vercel, os nomes dos
botões nos painéis, o `railway config plan/apply`, o cabeçalho de IP atrás do Railway, envio real
pelo Resend, R2, o fluxo do Google, Sentry, domínios e backups.

## 19. Assinatura do professor (AbacatePay)

Os planos e os limites estão no código (`apps/api/src/modules/teachers/domain/plans.ts`). A
AbacatePay só cobra; os preços dos produtos lá precisam ser **iguais** aos do código.

Faça primeiro tudo em **Modo Teste**, no ambiente `dev`; depois repita em produção, com outra chave,
outros produtos e outro webhook.

1. **Conta.** Crie a conta em <https://www.abacatepay.com> e, para produção, conclua a verificação
   com o **CNPJ**. Confirme que **Assinaturas** está liberado para a conta.
2. **Chave.** Crie uma chave de API (`abc_dev_...` no Modo Teste) com permissão para criar e
   cancelar assinaturas.
3. **Produtos.** Crie três, com ciclo **mensal** e **sem período de teste** (o teste de 14 dias é
   nosso):

   | Plano        | Preço    | Variável                          |
   | ------------ | -------- | --------------------------------- |
   | Início       | R$ 29,90 | `ABACATEPAY_PRODUCT_INICIO`       |
   | Profissional | R$ 49,90 | `ABACATEPAY_PRODUCT_PROFISSIONAL` |
   | Sem limite   | R$ 89,90 | `ABACATEPAY_PRODUCT_SEM_LIMITE`   |

4. **Webhook.** Gere o secret (`openssl rand -hex 32`) e crie um webhook **v2**:
   - URL: `https://SEU-DOMINIO-DA-API/api/v1/webhooks/subscriptions/abacatepay` (HTTPS, inclusive no
     Modo Teste; não acrescente o secret à URL, a AbacatePay faz isso);
   - eventos: `subscription.completed`, `subscription.renewed`, `subscription.trial_started`,
     `subscription.payment_failed` e `subscription.cancelled`.

   Um webhook não pode ser editado: para trocar URL, eventos ou secret, crie outro e apague o antigo.

5. **Variáveis** na `api` (o `worker` as recebe por referência, veja
   `deploy/railway.worker.env.example`): `SUBSCRIPTION_BILLING_PROVIDER=abacatepay`, a chave, o
   secret e os três produtos. Faça o redeploy dos dois. Nunca coloque esses valores no git.
6. **Teste** no Modo Teste: assine pela tela Assinatura, simule o pagamento e confira que a tela
   mostra o plano; troque de plano e confira, no dashboard, que **só uma** assinatura continua ativa;
   cancele e confira o mesmo. A lista completa do que só um teste real confirma está em
   [docs/operations.md](docs/operations.md#teacher-subscription-abacatepay).

### Antes de cobrar de verdade

- [ ] CNPJ ativo e conta AbacatePay verificada, com assinaturas liberadas.
- [ ] Site no domínio próprio, com **Termos de uso** e **Política de privacidade** definitivos.
- [ ] Rodapé do site com o **CNPJ** e links para os termos e a privacidade (hoje o CNPJ não está
      lá: é preciso acrescentá-lo no código).
- [ ] Os itens do Modo Teste conferidos.
- [ ] Chave `abc_prod_`, três produtos e webhook criados com o Modo Teste **desligado**.
- [ ] Uma assinatura real feita e cancelada por você, com o estorno se for o caso.
