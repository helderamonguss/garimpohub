# GarimpoHub

Marketplace C2C brasileiro para comprar e vender usados e novos com **pagamento em custódia**, chat com proteção de contato, ofertas/contrapropostas, reputação mútua e moderação.

> MVP funcional construído com Next.js (App Router), TypeScript, Tailwind CSS, PostgreSQL e Prisma. O gateway de pagamento é um **sandbox isolado atrás de uma interface** — todo o fluxo de pedido, reserva de estoque, custódia e repasse é real.

---

## Sumário

- [Stack](#stack)
- [Funcionalidades](#funcionalidades)
- [Como rodar](#como-rodar)
- [Contas demo](#contas-demo)
- [Scripts](#scripts)
- [Estrutura de pastas](#estrutura-de-pastas)
- [Regras de negócio](#regras-de-negócio)
- [Fluxos principais](#fluxos-principais)
- [Segurança](#segurança)
- [Rotas](#rotas)
- [Documentação técnica](#documentação-técnica)
- [Produção](#produção)

---

## Stack

| Camada | Escolha | Por quê |
| --- | --- | --- |
| Framework | Next.js 16 (App Router, RSC, Server Actions) | Um único deploy para UI + API, formulários progressivos e mutations tipadas. |
| Linguagem | TypeScript strict | Contratos de domínio e segurança em tempo de compilação. |
| UI | Tailwind CSS v4 + lucide-react + fontes Inter/Fraunces | Design system enxuto, mobile-first, sem dependência de biblioteca de componentes. |
| Banco | PostgreSQL + Prisma 6 | Transações, enums nativos, índices e modelagem relacional. |
| Validação | Zod 4 | Mesmas regras no cliente e no servidor. |
| Imagens | sharp | Validação por assinatura binária, correção de EXIF e conversão para WebP. |
| Sessão | Cookie HttpOnly + token opaco com hash HMAC no banco | Simples, auditável e sem dependência de Auth.js no MVP. |
| Pagamentos | Interface `PaymentProvider` + sandbox | Troca por Stripe/Mercado Pago sem alterar o domínio. |

---

## Funcionalidades

### Conta e confiança
- Cadastro/login com scrypt, sessões persistentes e logout.
- Verificação de e-mail por token de uso único (link no console em desenvolvimento).
- Perfil público de vendedor com selos, reputação, seguidores e vitrine.
- Seguir vendedor, favoritar anúncios e denunciar anúncios/perfis/mensagens.

### Catálogo
- CRUD de anúncios com múltiplas fotos, estoque, condição, localização e opções de entrega/oferta.
- Busca por texto, filtros por categoria/condição/UF/preço e ordenação.
- Paginação, favoritos e anúncios semelhantes.
- Upload seguro: até 6 imagens de 8 MB, validação por conteúdo, correção de orientação e WebP 1600 px.
- Visitas contabilizadas, pausar/reativar/remover anúncio com proteção contra remoção com pedidos ativos.

### Negociação
- Chat por anúncio (comprador ↔ vendedor) com remoção de telefone, e-mail, redes e links até existir pedido reservado/pago.
- Ofertas com prazo (48 h), aceite, recusa e contraproposta encadeada.
- Oferta aceita vira preço fechado no checkout e é consumida uma única vez.

### Pedido, pagamento e custódia
- Checkout com envio (frete fixo por região) ou retirada em mãos.
- Pagamento Pix/cartão no sandbox com aprovação imediata ou compra “combinar” sem pagamento na plataforma.
- Reserva atômica de estoque com transação serializável e chave de idempotência.
- Máquina de estados explícita: `PENDING_PAYMENT → PAID → SHIPPED → DELIVERED → COMPLETED`, com `RESERVED`, `CANCELLED`, `DISPUTED` e `REFUNDED`.
- Custódia: o vendedor só recebe o repasse quando o comprador confirma o recebimento e conclui (ou após 7 dias via cron).
- Cancelamento com devolução de estoque e estorno no provedor.
- Disputas com análise administrativa e resolução para comprador (reembolso) ou vendedor (repasse).

### Reputação e moderação
- Avaliações mútuas após pedido concluído; média recalculada no perfil.
- Denúncias com motivo, detalhes e fila de moderação.
- Rate limiting em memória para login, cadastro, ofertas, mensagens e reenvio de verificação.

---

## Como rodar

### 1. Pré-requisitos
- Node.js 20+ (o projeto foi validado em Node 26).
- PostgreSQL 15+ local, em container ou gerenciado.

### 2. Instalar dependências

```bash
npm install
```

> Se o npm bloquear scripts de ciclo de vida (Prisma/sharp), rode `npm rebuild` ou aprove os scripts. O Prisma Client é gerado no passo abaixo.

### 3. Configurar variáveis

```bash
cp .env.example .env
```

Ajuste `DATABASE_URL` e gere segredos fortes:

```bash
# macOS/Linux
openssl rand -base64 48
```

```powershell
# Windows PowerShell
[Convert]::ToBase64String((1..48 | ForEach-Object { Get-Random -Maximum 256 }))
```

`SESSION_SECRET` precisa ter pelo menos 32 caracteres.

### 4. Banco de dados

Com Docker:

```bash
docker run --name garimpohub-db \
  -e POSTGRES_USER=garimpo \
  -e POSTGRES_PASSWORD=garimpo \
  -e POSTGRES_DB=garimpohub \
  -p 5432:5432 -d postgres:17
```

Aplique a migração e o seed:

```bash
npm run db:generate
npm run db:migrate
npm run db:seed
```

### 5. Desenvolver

```bash
npm run dev
```

Abra <http://localhost:3000>. Em desenvolvimento, os links de verificação de e-mail aparecem no console do servidor.

### 6. Build de produção

```bash
npm run build
npm run start
```

---

## Contas demo

Todas usam a senha **`garimpo123`**:

| E-mail | Papel |
| --- | --- |
| `ana@garimpohub.dev` | Compradora com favoritos, ofertas e conversa |
| `carla@garimpohub.dev` | Vendedora (vintage/eletrônicos) |
| `rafael@garimpohub.dev` | Vendedor (games/livros) |
| `marina@garimpohub.dev` | Vendedora (casa/esporte) com venda concluída |
| `admin@garimpohub.dev` | Administração (resolve disputas) |

O seed cria 10 categorias, 12 anúncios ativos, um anúncio vendido com pedido concluído, avaliações, favoritos, seguidores, uma conversa e ofertas. As imagens são geradas localmente com sharp e ficam em `var/uploads` (fora de `public/`).

> O seed é idempotente para categorias e contas. Se já existir qualquer anúncio, ele não recria a vitrine. Para começar do zero: `npm run db:reset` (quando disponível) ou `prisma migrate reset`.

---

## Scripts

| Script | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento. |
| `npm run build` / `npm run start` | Build e execução de produção. |
| `npm run typecheck` | `tsc --noEmit`. |
| `npm run db:generate` | Gera o Prisma Client. |
| `npm run db:migrate` | Cria/aplica migrações em desenvolvimento. |
| `npm run db:deploy` | Aplica migrações em produção/CI. |
| `npm run db:push` | Sincroniza o schema sem migração (uso pontual). |
| `npm run db:seed` | Executa `prisma/seed.ts`. |
| `npm run db:studio` | Abre o Prisma Studio. |

---

## Estrutura de pastas

```text
.
├── prisma/
│   ├── schema.prisma                  # modelo de dados + índices + enums
│   ├── migrations/                    # SQL versionado
│   └── seed.ts                        # dados demo + imagens locais
├── src/
│   ├── app/                           # rotas (App Router)
│   │   ├── page.tsx                   # vitrine/busca
│   │   ├── anuncios/[id]/             # detalhe + edição
│   │   ├── anunciar/                  # criação
│   │   ├── checkout/[listingId]/      # checkout
│   │   ├── pedidos/[id]/              # pedido, custódia, disputa, avaliação
│   │   ├── painel/                    # anúncios, pedidos, favoritos, ofertas, chat
│   │   ├── mensagens/[id]/            # conversa
│   │   ├── vendedores/[id]/           # perfil público
│   │   ├── api/auth/verify-email/     # consome token de verificação
│   │   ├── api/cron/orders/           # manutenção protegida por CRON_SECRET
│   │   └── api/images/[name]/         # serve WebP de var/uploads
│   ├── actions/                       # Server Actions (auth, listings, orders...)
│   ├── components/                    # UI reutilizável e formulários
│   └── lib/
│       ├── services/orders.ts         # transações de checkout/custódia
│       ├── auth.ts / password.ts      # sessão e senha
│       ├── orders.ts                  # máquina de estados
│       ├── fees.ts                    # taxa e frete
│       ├── validation.ts              # schemas Zod
│       ├── uploads.ts                 # sharp + armazenamento
│       ├── payments.ts                # interface do gateway sandbox
│       ├── redact.ts                  # anti-desintermediação
│       └── rate-limit.ts              # limites em memória
└── var/uploads/                       # imagens otimizadas (gitignored)
```

Detalhes de camadas, ERD, diagramas de sequência e decisões: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

---

## Regras de negócio

- **Taxa da plataforma:** 8% do subtotal, mínimo R$ 1,49, paga pelo vendedor. Pedidos “combinar” (retirada com pagamento fora da plataforma) têm taxa zero.
- **Frete:** valor fixo por região do destino no MVP — Sudeste R$ 19,90; Sul R$ 24,90; Centro-Oeste R$ 27,90; Nordeste R$ 32,90; Norte R$ 37,90. Grátis a partir de R$ 300,00 de subtotal.
- **Estoque:** reservado no ato do pedido com `UPDATE ... WHERE quantity >= n` em transação serializável. O pedido não pago expira em 30 minutos; o cron devolve o estoque.
- **Custódia:** o pagamento fica `PAID` até o comprador confirmar entrega e concluir. Aí o `Payment` vira `RELEASED` e o provedor recebe `release`.
- **Combinar:** cria pedido `RESERVED`, segura estoque, não cria `Payment`. O comprador conclui após a entrega em mãos.
- **Auto-preenchimento:** snapshots de título, preço e endereço no pedido não mudam se o anúncio/usuário for editado depois.
- **Auto-conclusão:** pedidos `DELIVERED` há mais de 7 dias são concluídos pelo cron, liberando a custódia.
- **Auto-negociação:** ofertas valem 48 h; aceitas ganham 24 h para checkout e só podem ser usadas uma vez.
- **Bloqueios:** não é possível comprar/ofertar no próprio anúncio, nem comprar item pausado/esgotado.

---

## Fluxos principais

### Compra protegida
1. Comprador escolhe envio/retirada, endereço e Pix/cartão.
2. `createOrder` valida tudo, reserva estoque atomicamente e cria `Order + Payment`.
3. Pagamento sandbox aprova, pedido vira `PAID` e o valor fica em custódia.
4. Vendedor envia e informa rastreio (`SHIPPED`).
5. Comprador confirma recebimento (`DELIVERED`) e conclui (`COMPLETED`); repasse é liberado.
6. As duas partes podem se avaliar.

### Combinar com o vendedor
1. Comprador escolhe retirada + “combinar”.
2. Pedido nasce `RESERVED` e o estoque é segurado.
3. Partes combinam pelo chat (contatos liberados a partir da reserva).
4. Comprador conclui após receber em mãos; sem taxa e sem custódia.

### Oferta
1. Comprador propõe valor ≥ 30% do preço.
2. Vendedor aceita, recusa ou contrapropõe (thread).
3. Oferta aceita aparece no anúncio e no checkout com o valor fechado.
4. `createOrder` marca a oferta como `USED` na mesma transação.

---

## Segurança

- Senhas com **scrypt** (N=16384) e salt por usuário; parâmetros guardados no hash.
- Sessão por token aleatório de 32 bytes; apenas o **hash HMAC** fica no banco; cookie `HttpOnly`, `SameSite=Lax`, `Secure` em produção.
- Server Actions validam autorização em toda mutation (`requireUser`, checagem de dono/participante).
- CSRF mitigado pelo modelo de Server Actions do Next + cookies `SameSite`; nenhuma API de escrita aberta por GET.
- SQL injection evitada pelo Prisma (queries parametrizadas); conteúdo do usuário é renderizado como texto pelo React (sem `dangerouslySetInnerHTML`).
- Uploads validados pela assinatura binária (não pelo MIME), reprocessados pelo sharp (remove metadados/EXIF) e servidos por rota com nome validado por regex — sem path traversal e fora de `public/`.
- Headers de segurança em `next.config.ts` (`nosniff`, `DENY` para frames, Referrer-Policy, Permissions-Policy).
- Rate limiting em memória para login/cadastro/ofertas/mensagens/verificação.
- Chat remove telefone, e-mail, @handles, WhatsApp/Instagram e URLs até existir pedido `RESERVED+`.
- Logs não registram senhas nem tokens em claro (exceto o link de verificação em desenvolvimento).
- Segredos via `.env` (gitignored) e `CRON_SECRET` obrigatório no endpoint de manutenção.

> **Nota:** o rate limit em memória é adequado a uma instância. Em produção com múltiplas réplicas, troque por Redis/Upstash.

---

## Rotas

| Rota | Descrição |
| --- | --- |
| `/` | Vitrine, busca, filtros e categorias. |
| `/anuncios/[id]` | Detalhe, ofertas, vendedor, denúncia e compra. |
| `/anunciar` | Criar anúncio (autenticado). |
| `/anuncios/[id]/editar` | Editar anúncio do próprio usuário. |
| `/checkout/[listingId]` | Checkout protegido (ou com oferta aceita). |
| `/pedidos/[id]` | Pedido, pagamento, envio, disputa, avaliação. |
| `/painel` | Painel com abas `anuncios`, `pedidos`, `favoritos`, `ofertas`, `mensagens`. |
| `/mensagens/[id]` | Chat da negociação. |
| `/vendedores/[id]` | Perfil público, vitrine e avaliações. |
| `/entrar`, `/cadastrar` | Autenticação. |
| `/verificar-email` | Resultado da verificação. |
| `/api/images/[name]` | Imagens WebP otimizadas. |
| `/api/auth/verify-email` | Consome token e redireciona. |
| `/api/cron/orders` | Reservas vencidas + auto-conclusão. Requer `Authorization: Bearer $CRON_SECRET`. |

---

## Documentação técnica

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — camadas, ERD, máquina de estados, diagramas de sequência, concorrência, decisões e roadmap de produção.

---

## Produção

Itens deliberadamente fora do MVP, com pontos de extensão já preparados:

1. **Gateway real:** implementar `StripeProvider`/`MercadoPagoProvider` em `src/lib/payments.ts` + webhook idempotente para `charge/refund/release`.
2. **E-mail transacional:** Resend/SES em `src/lib/email-verification.ts` e recuperação de senha.
3. **Storage de imagens:** S3/R2 + CDN no lugar de `var/uploads` (a URL já é abstraída).
4. **Rate limit distribuído:** Redis/Upstash em `src/lib/rate-limit.ts`.
5. **KYC/documentos:** fluxo de verificação de identidade e telefone.
6. **Moderação:** painel administrativo para denúncias/disputas e histórico de auditoria.
7. **Observabilidade:** logs estruturados, métricas de funil, alertas de payout e fila de retentativas.
8. **Testes:** unitários de `fees`/`orders`, integração de checkout concorrente e E2E dos fluxos críticos.
