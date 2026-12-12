# Arquitetura — GarimpoHub

Documento técnico do MVP: camadas, modelo de dados, fluxos, concorrência, segurança e caminho para produção.

> **Escopo:** marketplace C2C brasileiro com pagamento em custódia. O gateway é um **sandbox** atrás de uma interface; pedido, reserva de estoque, máquina de estados, custódia e repasse são reais e testados contra PostgreSQL.

---

## 1. Princípios de arquitetura

1. **O servidor é a fonte da verdade.** Preço, frete, taxa, estoque e permissões são recalculados/validados no servidor. O cliente envia apenas intenção (`quantity`, `fulfillment`, `paymentMethod`, `offerId`).
2. **Dinheiro em centavos inteiros.** Nada de `float` para valores monetários.
3. **Toda mutation passa por um serviço de domínio.** Server Actions cuidam de sessão, parsing e resposta; regras ficam em `src/lib/services` e `src/lib/*`.
4. **Transições explícitas.** O pedido só muda de estado se a transição existir na máquina de estados e a atualização for condicionada ao estado anterior no `WHERE`.
5. **Snapshots no pedido.** Título, endereço e valores são congelados no checkout para que edições futuras no anúncio/perfil não alterem o histórico.
6. **Falha segura.** Erros de domínio são mensagens curtas para o usuário; detalhes inesperados vão para o log, nunca para a tela.
7. **Mobile-first e progressivo.** Formulários funcionam com Server Actions, sem exigir uma API REST paralela.

---

## 2. Stack e decisões estruturais

| Camada | Tecnologia | Papel |
| --- | --- | --- |
| Framework | Next.js 16 (App Router, RSC, Server Actions, Turbopack) | UI + mutations + rotas de API no mesmo deploy |
| Linguagem | TypeScript strict | Contratos de domínio em tempo de compilação |
| UI | Tailwind CSS 4, lucide-react, Inter + Fraunces | Design system próprio, responsivo |
| Banco | PostgreSQL 17 + Prisma 6 | Transações, enums nativos, índices |
| Validação | Zod 4 | Schemas compartilhados entre formulário e servidor |
| Imagens | sharp | Validação binária, correção de EXIF, WebP 1600 px |
| Sessão | Cookie HttpOnly + token opaco + HMAC no banco | Controle total, sem Auth.js no MVP |
| Pagamentos | `PaymentProvider` + `SandboxProvider` | Troca por gateway real sem tocar no domínio |

### Por que sessão própria em vez de Auth.js

- O fluxo exige apenas e-mail/senha, verificação de e-mail e sessão persistente.
- O token opaco com hash HMAC permite revogação imediata e não expõe dados no cookie.
- Menos dependências e menos superfície de configuração para o MVP. O custo é implementar recuperação de senha/OAuth manualmente depois.

### Por que Prisma 6 (e não 7)

O projeto foi fixado em `prisma@6.19.3` / `@prisma/client@6.19.3` para evitar mudanças de configuração e de seed da versão 7 durante o MVP. O aviso de `package.json#prisma` deprecado é esperado e pode ser migrado para `prisma.config.ts` em uma atualização dedicada.

---

## 3. Camadas

```
Browser
  │  formulários HTML + Server Actions
  ▼
src/app/**/page.tsx        → RSC: busca dados, monta a tela, aplica force-dynamic
src/components/**          → UI e formulários client quando há estado local
  │
  ▼
src/actions/*.ts           → "use server": sessão, Zod, redirect/revalidate
  │
  ▼
src/lib/services/*.ts      → regras transacionais (checkout, custódia, disputa)
src/lib/{fees,orders,...}  → regras puras e reutilizáveis
  │
  ▼
src/lib/db.ts (Prisma)     → PostgreSQL
```

- **Páginas** nunca confiam em parâmetros para autorização; chamam `requireUser` ou verificam participante.
- **Actions** não contêm regra de negócio complexa; traduzem `FormData` → input tipado e erros → `FormState`.
- **Services** podem lançar `DomainError` com código (`VALIDATION`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `RATE_LIMITED`).
- **Libs puras** (`fees`, `orders`, `redact`, `money`) não dependem de banco e são triviais de testar.

---

## 4. Estrutura de pastas

```
.
├── prisma/
│   ├── schema.prisma                  # modelo canônico, enums e índices
│   ├── seed.ts                        # dados demo + imagens WebP locais
│   └── migrations/
│       └── 20261212000000_init/
│           └── migration.sql
├── src/
│   ├── app/
│   │   ├── layout.tsx                 # fontes, header/footer, cookies
│   │   ├── page.tsx                   # vitrine + busca + filtros + paginação
│   │   ├── globals.css                # tokens Tailwind 4
│   │   ├── error.tsx / not-found.tsx
│   │   ├── anunciar/page.tsx          # criação de anúncio
│   │   ├── anuncios/[id]/page.tsx     # detalhe, oferta, denúncia, compra
│   │   ├── anuncios/[id]/editar/      # edição pelo dono
│   │   ├── checkout/[listingId]/      # checkout protegido
│   │   ├── pedidos/[id]/              # pedido, pagamento, envio, disputa
│   │   ├── painel/page.tsx            # abas: anúncios, pedidos, favoritos…
│   │   ├── mensagens/[id]/            # chat da conversa
│   │   ├── vendedores/[id]/           # perfil público + avaliações
│   │   ├── entrar / cadastrar / verificar-email
│   │   └── api/
│   │       ├── auth/verify-email/     # consome token e redireciona
│   │       ├── images/[name]/         # serve WebP com nome validado
│   │       └── cron/orders/           # reservas vencidas + auto-conclusão
│   ├── actions/                       # auth, listings, messages, offers,
│   │                                  # orders, reports, reviews
│   ├── components/                    # header, cards, formulários, UI base
│   └── lib/
│       ├── auth.ts                    # sessão, requireUser, safeNextPath
│       ├── db.ts                      # singleton Prisma
│       ├── services/orders.ts         # checkout/estoque/custódia/disputa
│       ├── orders.ts                  # máquina de estados, labels, DomainError
│       ├── fees.ts                    # taxa 8%, frete por região
│       ├── payments.ts                # PaymentProvider + sandbox
│       ├── uploads.ts                 # validação e otimização de imagens
│       ├── redact.ts                  # oculta contato no chat
│       ├── validation.ts              # schemas Zod + parse de preço
│       ├── rate-limit.ts              # buckets em memória
│       ├── money.ts                   # BRL, datas, tempo relativo
│       ├── password.ts / tokens.ts    # scrypt + HMAC
│       ├── email-verification.ts
│       └── utils.ts / form.ts
├── var/uploads/                       # cache legado (imagens agora vão ao Postgres)
├── docs/ARCHITECTURE.md
├── next.config.ts                     # headers de segurança, bodySizeLimit
└── .env / .env.example
```

---

## 5. Modelo de dados

### 5.1 ERD

```mermaid
erDiagram
  User ||--o{ Session : "abre"
  User ||--o{ EmailVerificationToken : "verifica"
  User ||--o{ Listing : "vende"
  User ||--o{ Favorite : "favorita"
  User ||--o{ Follow : "segue"
  User ||--o{ Conversation : "compra (buyer)"
  User ||--o{ Conversation : "vende (seller)"
  User ||--o{ Message : "envia"
  User ||--o{ Offer : "propõe (buyer)"
  User ||--o{ Offer : "recebe (seller)"
  User ||--o{ Order : "compra (buyer)"
  User ||--o{ Order : "vende (seller)"
  User ||--o{ Review : "escreve"
  User ||--o{ Review : "recebe"
  User ||--o{ Report : "denuncia"
  User ||--o{ Report : "é denunciado"
  User ||--o{ Dispute : "abre"

  Category ||--o{ Listing : "classifica"
  Listing ||--o{ ListingImage : "tem"
  Listing ||--o{ Favorite : "é favoritado"
  Listing ||--o{ Conversation : "origina"
  Listing ||--o{ Offer : "recebe"
  Listing ||--o{ Order : "é comprado"
  Listing ||--o{ Report : "pode ser alvo"

  Conversation ||--o{ Message : "contém"
  Message ||--o{ Report : "pode ser alvo"

  Offer ||--o{ Offer : "contrapropõe"

  Order ||--o| Payment : "tem"
  Order ||--o| Dispute : "tem"
  Order ||--o{ Review : "gera"

  User {
    string id PK
    string name
    string email UK
    string passwordHash
    enum role
    float ratingAvg
    int ratingCount
    datetime emailVerifiedAt
    datetime documentVerifiedAt
  }
  Session {
    string id PK
    string tokenHash UK
    string userId FK
    datetime expiresAt
  }
  Category {
    string id PK
    string slug UK
    string name
    string emoji
    int position
  }
  Listing {
    string id PK
    string sellerId FK
    string categoryId FK
    string title
    text description
    enum condition
    int priceCents
    int quantity
    enum status
    string city
    char state
    boolean acceptsOffers
    boolean acceptsPickup
    boolean acceptsShipping
  }
  ListingImage {
    string id PK
    string listingId FK
    string url
    int position
  }
  Favorite {
    string userId PK
    string listingId PK
  }
  Follow {
    string followerId PK
    string followingId PK
  }
  Conversation {
    string id PK
    string listingId FK
    string buyerId FK
    string sellerId FK
    datetime lastMessageAt
  }
  Message {
    string id PK
    string conversationId FK
    string senderId FK
    string body
    boolean redacted
  }
  Offer {
    string id PK
    string listingId FK
    string buyerId FK
    string sellerId FK
    string createdById
    int amountCents
    enum status
    string parentId FK
    datetime expiresAt
  }
  Order {
    string id PK
    string code UK
    string listingId FK
    string buyerId FK
    string sellerId FK
    int quantity
    int unitPriceCents
    int subtotalCents
    int shippingCents
    int platformFeeCents
    int sellerNetCents
    int totalCents
    enum fulfillment
    enum paymentMethod
    enum status
    string idempotencyKey UK
    datetime reservationExpiresAt
  }
  Payment {
    string id PK
    string orderId UK
    string provider
    string providerRef UK
    enum method
    int amountCents
    enum status
    datetime escrowReleasedAt
  }
  Dispute {
    string id PK
    string orderId UK
    string openedById FK
    string reason
    string details
    enum status
    string resolution
  }
  Review {
    string id PK
    string orderId FK
    string authorId FK
    string targetId FK
    int rating
    string comment
  }
  Report {
    string id PK
    string reporterId FK
    enum targetType
    string targetListingId FK
    string targetUserId FK
    string targetMessageId FK
    enum reason
    enum status
  }
```

### 5.2 Convenções

- **IDs:** `cuid()` em texto, legíveis para URLs e estáveis em migrações.
- **Enums nativos do PostgreSQL:** status inválido é rejeitado pelo banco, não só pela aplicação.
- **Valores monetários:** `Int` em centavos (`priceCents`, `totalCents`, …).
- **Snapshots:** `Order.listingTitle`, `ship*` e todos os valores são copiados no checkout.
- **Cascade:** imagens, sessões, favoritos, mensagens, pagamento, disputa e reviews acompanham o pai. Pedidos e usuários **não** são apagados em cascata para preservar histórico.
- **Datas:** `createdAt`/`updatedAt` padrão do Prisma; marcos do pedido (`paidAt`, `shippedAt`, …) são explícitos.

### 5.3 Índices e justificativa

| Índice | Consulta que atende |
| --- | --- |
| `Listing(status, categoryId, createdAt desc)` | Vitrine por categoria, mais recentes |
| `Listing(status, state)` | Filtro por UF |
| `Listing(status, priceCents)` | Ordenação por preço |
| `Listing(sellerId, status)` | Painel e perfil do vendedor |
| `Listing(title)` | Busca textual do MVP (extensão: `pg_trgm`/full-text) |
| `Conversation(sellerId/buyerId, lastMessageAt desc)` | Caixa de mensagens |
| `Offer(listingId, status)`, `Offer(buyerId/sellerId, status)`, `Offer(expiresAt)` | Ofertas por anúncio/parte e expiração |
| `Order(buyerId/sellerId, status, createdAt desc)` | Meus pedidos e vendas |
| `Order(status, reservationExpiresAt)` | Cron de reservas vencidas |
| `Order(listingId)` | Histórico do anúncio |
| `Review(targetId, createdAt desc)` | Reputação do vendedor |
| `Report(status, createdAt desc)` | Fila de moderação |

---

## 6. Fluxos de domínio

### 6.1 Checkout com custódia (Pix/cartão)

```mermaid
sequenceDiagram
  autonumber
  actor B as Comprador
  participant UI as /checkout/[id]
  participant A as createOrderAction
  participant S as createOrder
  participant DB as PostgreSQL
  participant P as PaymentProvider

  B->>UI: abre checkout
  UI->>DB: anúncio + oferta aceita + dados do comprador
  UI-->>B: formulário + idempotencyKey (UUID)
  B->>A: envia quantidade, entrega, pagamento
  A->>A: requireUser + Zod
  A->>S: createOrder(input)
  S->>DB: BEGIN SERIALIZABLE
  S->>DB: valida anúncio, autocompra, estoque, oferta
  S->>DB: reivindica oferta (ACCEPTED -> USED)
  S->>DB: decrementa estoque com WHERE quantity >= n
  S->>DB: cria Order PENDING_PAYMENT + Payment PENDING
  S->>DB: COMMIT
  S-->>A: order
  A-->>B: redirect /pedidos/{id}?novo=1
  B->>A: pagar (payOrderAction)
  A->>S: payOrder(orderId, buyerId)
  S->>P: charge(totalCents, método)
  P-->>S: PAID + providerRef
  S->>DB: PENDING_PAYMENT -> PAID (condicional)
  S->>DB: Payment PENDING -> PAID
  S-->>B: pedido pago, valor em custódia
```

**Regras aplicadas na mesma transação do checkout:**

- bloqueio de autocompra (`sellerId === buyerId`);
- anúncio precisa estar `ACTIVE` e aceitar a modalidade escolhida;
- oferta precisa pertencer ao comprador/anúncio, estar `ACCEPTED` e não expirada;
- oferta é consumida com `updateMany` condicional (`ACCEPTED → USED`), impedindo reuso;
- estoque é decrementado com `updateMany` condicional; se chegar a zero, o anúncio vira `SOLD`;
- frete e taxa são recalculados no servidor;
- `Payment` nasce `PENDING`; em `DIRECT` não há `Payment`.

### 6.2 “Combinar com o vendedor” (retirada em mãos)

1. Checkout exige `PICKUP` + `paymentMethod = DIRECT`.
2. Pedido nasce `RESERVED`; estoque é reservado; **não** há cobrança nem `Payment`.
3. Comprador e vendedor combinam pelo chat (contato liberado).
4. Após o encontro, o comprador marca `COMPLETED`; estoque já estava baixado.
5. Taxa da plataforma é **zero**; frete é zero; `sellerNetCents = subtotal`.

### 6.3 Oferta e contraproposta

- Comprador cria oferta entre 30% e o preço anunciado (exclusivo), válida por 48 h.
- Vendedor aceita, recusa ou contrapropõe. Contraproposta referencia `parentId` e nasce com o papel invertido.
- Oferta aceita **não** reserva estoque; ela apenas fecha o preço.
- No checkout com `offerId`, a oferta é validada e marcada `USED` atomicamente.
- O cron não expira ofertas automaticamente; a validação de `expiresAt` ocorre na leitura e no aceite/checkout. Um job dedicado pode marcar `EXPIRED` em lote.

### 6.4 Chat e proteção de contato

- Uma `Conversation` por par `(listingId, buyerId)`; seller vem do anúncio.
- Mensagens têm até 1.000 caracteres e passam por `redactContactInfo`.
- São mascarados e-mail, telefone, `@handles`, menções a WhatsApp/Instagram/Telegram e URLs.
- O contato é liberado quando existe pedido `RESERVED`, `PAID`, `SHIPPED`, `DELIVERED` ou `COMPLETED` entre as partes.
- A mensagem guarda `redacted = true` para auditoria e para a UI sinalizar a máscara.

### 6.5 Pós-compra, avaliações e disputas

```text
PAID ──envio──▶ SHIPPED ──confirmação──▶ DELIVERED ──comprador──▶ COMPLETED
  │                                        │                         │
  └──── retirada: PAID ────────────────────┘                         │
                                                                      ▼
                                              Payment PAID → RELEASED (custódia)
```

- **Review:** uma por `(orderId, authorId)`, nota 1–5, liberada após `COMPLETED` para comprador e vendedor. `ratingAvg`/`ratingCount` do alvo são recalculados na mesma operação.
- **Disputa:** aberta por comprador ou vendedor nos estados `RESERVED`, `PAID`, `SHIPPED` ou `DELIVERED`. O pedido vai para `DISPUTED`.
- **Resolução (ADMIN):**
  - a favor do comprador → `REFUNDED` + estorno no provider (se pago);
  - a favor do vendedor → `COMPLETED` + liberação da custódia.

---

## 7. Máquina de estados

```mermaid
stateDiagram-v2
  [*] --> PENDING_PAYMENT: checkout Pix/cartão
  [*] --> RESERVED: combinar (retirada)

  PENDING_PAYMENT --> PAID: pagamento aprovado
  PENDING_PAYMENT --> CANCELLED: cancelar / reserva expirada

  PAID --> SHIPPED: vendedor envia
  PAID --> DELIVERED: retirada em mãos
  PAID --> CANCELLED: cancelar antes do envio
  PAID --> DISPUTED: abrir disputa
  PAID --> REFUNDED: estorno

  SHIPPED --> DELIVERED: comprador confirma
  SHIPPED --> DISPUTED: problema no envio

  DELIVERED --> COMPLETED: comprador libera custódia
  DELIVERED --> COMPLETED: auto-conclusão em 7 dias
  DELIVERED --> DISPUTED: problema pós-entrega

  RESERVED --> COMPLETED: comprador confirma o encontro
  RESERVED --> CANCELLED: desistência
  RESERVED --> DISPUTED: problema no encontro

  DISPUTED --> COMPLETED: admin a favor do vendedor
  DISPUTED --> REFUNDED: admin a favor do comprador

  COMPLETED --> [*]
  CANCELLED --> [*]
  REFUNDED --> [*]
```

| Estado | Significado | Quem age |
| --- | --- | --- |
| `PENDING_PAYMENT` | Estoque reservado por 30 min, aguardando pagamento | Comprador |
| `RESERVED` | Pedido “combinar”, sem cobrança na plataforma | Comprador/vendedor |
| `PAID` | Valor em custódia | Vendedor (enviar) |
| `SHIPPED` | Enviado com rastreio | Comprador (confirmar) |
| `DELIVERED` | Recebido | Comprador (concluir) |
| `COMPLETED` | Custódia liberada / encontro concluído | — |
| `CANCELLED` | Cancelado; estoque devolvido | — |
| `DISPUTED` | Intervenção da plataforma | Admin |
| `REFUNDED` | Estorno ao comprador | — |

A fonte única é `ORDER_TRANSITIONS` em `src/lib/orders.ts`. Cada serviço valida a transição **e** usa `updateMany` com `where: { status: estadoAnterior }`, de modo que duas requisições concorrentes não apliquem a mesma transição duas vezes.

---

## 8. Concorrência, idempotência e tempo

### Reserva atômica de estoque

```ts
const reserved = await tx.listing.updateMany({
  where: { id, status: "ACTIVE", quantity: { gte: quantity } },
  data: { quantity: { decrement: quantity } },
});
if (reserved.count !== 1) throw new DomainError("…", "CONFLICT");
```

O `UPDATE` condicional é atômico no PostgreSQL: dois checkouts simultâneos não vendem a mesma última unidade. O teste de corrida executado contra o banco confirmou **1 venda + 1 conflito** para um anúncio de estoque 1.

Além disso, o checkout roda em `SERIALIZABLE` com até 3 tentativas em `P2034` (conflito de serialização).

### Idempotência do checkout

- A página gera um `UUID` por render e o envia como `idempotencyKey`.
- `Order.idempotencyKey` é `UNIQUE`. Duplo clique/retry retorna o pedido existente sem reservar estoque duas vezes.
- A violação `P2002` também é recuperada: o serviço busca o pedido pela chave e o retorna.

### Transições sem lost update

Toda mudança crítica usa:

```ts
const updated = await tx.order.updateMany({
  where: { id, status: estadoAnterior },
  data: { status: estadoNovo, ... },
});
if (updated.count !== 1) throw new DomainError("O pedido mudou de status…", "CONFLICT");
```

### Expiração e auto-conclusão

| Job | Regra | Efeito |
| --- | --- | --- |
| `expireStaleOrders` | `PENDING_PAYMENT` com `reservationExpiresAt < now` | Cancela, devolve estoque e marca `Payment` pendente como `FAILED` |
| `autoCompleteDelivered` | `DELIVERED` há mais de 7 dias | Conclui e libera a custódia |

Ambos rodam em lotes de 100, são idempotentes e ficam em `GET /api/cron/orders` com `Authorization: Bearer $CRON_SECRET` (ou `x-cron-secret`). No MVP não há worker/fila: o agendador externo (cron da plataforma, GitHub Actions, etc.) chama o endpoint.

---

## 9. Preço, frete e taxas

Centralizados em `src/lib/fees.ts`:

- **Taxa da plataforma:** 8% do subtotal, mínimo **R$ 1,49**, limitada ao subtotal.
- **Quem paga:** vendedor (`sellerNetCents = subtotal + frete − taxa`).
- **Frete:** fixo por região do destinatário no MVP:
  - Sudeste **R$ 19,90**; Sul **R$ 24,90**; Centro-Oeste **R$ 27,90**; Nordeste **R$ 32,90**; Norte **R$ 37,90**.
- **Frete grátis:** subtotal ≥ **R$ 300,00**.
- **Retirada:** frete zero.
- **Combinar direto:** taxa zero e sem `Payment`.

O cliente exibe uma prévia, mas o valor final sempre vem de `calculateOrderTotals` no servidor. O ponto de extensão para Correios/Melhor Envio é `quoteShippingCents`.

---

## 10. Segurança

| Vetor | Mitigação implementada |
| --- | --- |
| Senhas | `scrypt` com salt por usuário; parâmetros embutidos no hash |
| Sessão | Token aleatório de 32 bytes; só o HMAC-SHA256 fica no banco; cookie `HttpOnly`, `SameSite=Lax`, `Secure` em produção, TTL de 30 dias |
| CSRF | Server Actions do Next + `SameSite`; nenhuma mutation por `GET` |
| Autorização | `requireUser` em toda action + checagem de dono/participante no serviço; admin verificado por `role` |
| Open redirect | `safeNextPath` aceita apenas caminhos internos |
| SQL injection | Prisma com queries parametrizadas |
| XSS | React escapa texto; não há `dangerouslySetInnerHTML` |
| Upload | Assinatura binária (não MIME), limite de 8 MB, até 6 imagens, reencode via sharp, nome validado por regex, arquivo fora de `public/` |
| Path traversal | `/api/images/[name]` valida `^[a-z0-9][a-z0-9-]{7,90}\.webp$` |
| Força bruta/spam | Rate limit em memória para login, cadastro, ofertas, mensagens e verificação |
| Exposição de contato | Redaction no chat até existir pedido reservado/pago |
| Headers | `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy` |
| Segredos | `.env` fora do versionamento; `CRON_SECRET` obrigatório no endpoint de manutenção |
| Logs | Sem senhas/tokens; link de verificação só em desenvolvimento |

**Limite conhecido:** o rate limit em memória vale para uma instância. Em múltiplas réplicas, trocar por Redis/Upstash.

---

## 11. Operação

### Banco e dados

```bash
npm install
npx prisma migrate deploy   # ou npm run db:migrate em desenvolvimento
npm run db:seed             # contas demo + 12 anúncios + imagens no Postgres
npm run dev
```

- `prisma/seed.ts` é idempotente para usuários/categorias; só cria anúncios se ainda não existir nenhum.
- As imagens demo são geradas com sharp (WebP) e gravadas na tabela `StoredImage`.
- `npm run typecheck` e `npm run build` devem passar antes de publicar.

### Armazenamento de imagens

- `StoredImage` (bytea no Postgres), servido por `/api/images/[name]` com cache imutável.
- Funciona igual em desenvolvimento e em produção serverless (Vercel), sem disco persistente.
- O navegador comprime para WebP antes do envio; o servidor valida, reencoda e limita o total a 4 MB.
- Produção em maior escala: trocar `saveListingImages`/`readUploadedImage` por S3/R2 + CDN; a URL já é abstraída no banco.

### Cron

```bash
curl -H "Authorization: Bearer $CRON_SECRET" https://app.exemplo.com/api/cron/orders
```

Agendar a cada 5–15 minutos. O endpoint é idempotente e pode ser chamado mais de uma vez.

---

## 12. Decisões e trade-offs

| Decisão | Ganho | Custo/limite |
| --- | --- | --- |
| Sessão própria com HMAC | Controle, revogação, menos deps | Sem OAuth/recuperação pronta |
| Dinheiro em `Int` centavos | Exatidão e simplicidade | Conversão explícita na borda |
| Enums nativos | Integridade no banco | Migração de enum exige cuidado |
| Snapshot do pedido | Histórico imutável | Duplicação de dados |
| Transação serializable + retry | Consistência sob concorrência | Pode abortar e repetir; timeout maior |
| Reserva de 30 min | Evita estoque preso | Requer cron ativo |
| Sandbox síncrono | Fluxo completo testável | Gateway real precisa de webhook/assíncrono |
| Frete fixo por região | Entrega rápida do MVP | Não reflete peso/CEP real |
| Imagens no Postgres (bytea) | Deploy serverless sem disco externo | Cresce com o banco; migrar para S3/R2 ao escalar |
| Rate limit em memória | Simples | Não compartilha entre réplicas |
| Sem fila/worker | Menos peças | Jobs dependem de cron externo |

---

## 13. Roadmap para produção

1. **Gateway real** (`StripeProvider`/`MercadoPagoProvider`) com cobrança assíncrona, webhook idempotente, split e estorno/repasses.
2. **E-mail transacional** (Resend/SES): verificação, recuperação de senha, mudanças de pedido.
3. **Storage S3/R2 + CDN** e limpeza de imagens órfãs.
4. **Rate limit distribuído** (Redis/Upstash) e proteção de login por IP + conta.
5. **KYC/telefone** para selos de confiança e limites de venda.
6. **Painel administrativo** para denúncias, disputas, auditoria e reembolsos.
7. **Observabilidade**: logs estruturados, métricas de funil, alertas de payout e falhas de webhook.
8. **Testes automatizados**: unitários de `fees`/`orders`/`redact`; integração de checkout concorrente; E2E dos fluxos críticos.
9. **Busca escalável**: `pg_trgm` ou full-text no PostgreSQL; depois um índice dedicado se necessário.
10. **Notificações** in-app/e-mail para ofertas, mensagens e mudanças de status.

---

## 14. Como validar o MVP

```bash
npm run typecheck
npm run build
npm run db:seed
npm run dev
```

Fluxo manual sugerido (contas demo com senha `garimpo123`):

1. Entrar como `ana@garimpohub.dev`, buscar um anúncio de `carla@garimpohub.dev`.
2. Favoritar, seguir a vendedora e abrir conversa; testar o mascaramento de telefone/e-mail.
3. Fazer oferta; entrar como Carla, aceitar e voltar como Ana para o checkout com preço fechado.
4. Pagar com Pix (sandbox), ver o pedido `PAID` e o valor em custódia.
5. Como Carla, marcar envio com rastreio; como Ana, confirmar entrega e concluir.
6. Avaliar a vendedora; conferir reputação no perfil público.
7. Repetir com “combinar” (retirada + pagamento direto) e testar uma disputa.
8. Abrir `/painel` e conferir anúncios, pedidos, favoritos, ofertas e mensagens.

> O sandbox aprova o pagamento imediatamente por design. Em produção, o webhook do gateway é quem confirma `PAID`, e a UI deve refletir o estado `PENDING` enquanto isso.
