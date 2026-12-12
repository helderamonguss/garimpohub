/**
 * Seed de demonstração do GarimpoHub.
 *
 * - Idempotente na primeira camada: categorias/usuários são upsert; se já
 *   existir anúncio, o seed não duplica a vitrine.
 * - As imagens são geradas localmente com sharp (WebP) e gravadas no Postgres
 *   (`StoredImage`), servidas por `/api/images/[name]`. Assim o seed funciona
 *   também em banco remoto (Neon) e em deploy serverless, sem disco local.
 *
 * Credenciais (todas com a mesma senha): garimpo123
 *   ana@garimpohub.dev      (compradora)
 *   carla@garimpohub.dev    (vendedora)
 *   rafael@garimpohub.dev   (vendedor)
 *   marina@garimpohub.dev   (vendedora)
 *   admin@garimpohub.dev    (administração)
 */
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import sharp from "sharp";
import { hashPassword } from "../src/lib/password";

const db = new PrismaClient();
const DEMO_PASSWORD = "garimpo123";

const CATEGORIES = [
  { slug: "eletronicos", name: "Eletrônicos", emoji: "📱" },
  { slug: "moda", name: "Moda e acessórios", emoji: "👗" },
  { slug: "casa", name: "Casa e decoração", emoji: "🛋️" },
  { slug: "games", name: "Games", emoji: "🎮" },
  { slug: "livros", name: "Livros e música", emoji: "📚" },
  { slug: "esporte", name: "Esporte e lazer", emoji: "🚴" },
  { slug: "brinquedos", name: "Brinquedos", emoji: "🧸" },
  { slug: "ferramentas", name: "Ferramentas", emoji: "🔧" },
  { slug: "arte", name: "Arte e colecionáveis", emoji: "🎨" },
  { slug: "outros", name: "Outros achados", emoji: "✨" },
];

const USERS: SeedUser[] = [
  {
    key: "ana",
    name: "Ana Ribeiro",
    email: "ana@garimpohub.dev",
    city: "São Paulo",
    state: "SP",
    bio: "Garimpo discos, câmeras e móveis com história. Sempre aberta a trocar uma ideia antes de fechar negócio.",
    verified: true,
  },
  {
    key: "carla",
    name: "Carla Mendes",
    email: "carla@garimpohub.dev",
    city: "São Paulo",
    state: "SP",
    bio: "Curadoria de peças vintage e eletrônicos testados. Embalo com carinho e envio rapidinho.",
    verified: true,
  },
  {
    key: "rafael",
    name: "Rafael Duarte",
    email: "rafael@garimpohub.dev",
    city: "Belo Horizonte",
    state: "MG",
    bio: "Colecionador de games e livros. Tudo sai daqui funcionando e com procedência.",
    verified: true,
  },
  {
    key: "marina",
    name: "Marina Costa",
    email: "marina@garimpohub.dev",
    city: "Curitiba",
    state: "PR",
    bio: "Designer, restauradora nas horas vagas e mãe de duas plantas grandes. Amo móveis dos anos 60/70.",
    verified: true,
  },
  {
    key: "admin",
    name: "Equipe GarimpoHub",
    email: "admin@garimpohub.dev",
    city: "São Paulo",
    state: "SP",
    bio: "Conta oficial de moderação e suporte da plataforma.",
    verified: true,
    role: "ADMIN" as const,
  },
];

interface SeedListing {
  key: string;
  seller: string;
  category: string;
  title: string;
  description: string;
  condition: "NEW" | "LIKE_NEW" | "USED";
  priceCents: number;
  quantity: number;
  city: string;
  state: string;
  acceptsOffers?: boolean;
  acceptsPickup?: boolean;
  acceptsShipping?: boolean;
  palette: [string, string];
  images: number;
}

const LISTINGS: SeedListing[] = [
  {
    key: "camara",
    seller: "carla",
    category: "eletronicos",
    title: "Câmera analógica Olympus Trip 35 revisada",
    description:
      "Câmera Olympus Trip 35 em ótimo estado, revisada em 2025. Lente limpa, fotômetro funcionando e avanço de filme suave. Acompanha case de couro original, alça e um rolo de filme 35mm lacrado. Testada com filme, sem vazamentos de luz. Ideal para quem quer começar na fotografia analógica sem gastar muito.",
    condition: "LIKE_NEW",
    priceCents: 48_900,
    quantity: 1,
    city: "São Paulo",
    state: "SP",
    palette: ["#7c5c3b", "#c9a26b"],
    images: 2,
  },
  {
    key: "jeans",
    seller: "carla",
    category: "moda",
    title: "Jaqueta jeans Levi's vintage tamanho M",
    description:
      "Jaqueta jeans Levi's dos anos 90, tamanho M, lavagem média. Botões originais, sem furos ou manchas. Tem um leve desgaste nas mangas que dá personalidade. Medidas: 58 cm de ombro a ombro, 62 cm de comprimento. Perfeita para sobreposição no frio.",
    condition: "USED",
    priceCents: 18_900,
    quantity: 2,
    city: "São Paulo",
    state: "SP",
    palette: ["#3f5c7a", "#8fb0c9"],
    images: 1,
  },
  {
    key: "luminaria",
    seller: "carla",
    category: "casa",
    title: "Luminária de mesa anos 60 com cúpula de vidro",
    description:
      "Luminária de mesa com base de madeira e cúpula de vidro âmbar, estilo anos 60. Fiação nova, interruptor revisado e soquete E27. Funciona perfeitamente. Pequenas marcas de uso na base, compatíveis com a idade. Deixa qualquer canto da casa com clima de cinema.",
    condition: "USED",
    priceCents: 24_900,
    quantity: 1,
    city: "São Paulo",
    state: "SP",
    palette: ["#9a5b2e", "#e0b06b"],
    images: 1,
  },
  {
    key: "n64",
    seller: "rafael",
    category: "games",
    title: "Nintendo 64 com dois controles e três jogos",
    description:
      "Nintendo 64 funcionando perfeitamente, com dois controles originais revisados e três jogos: Mario Kart 64, Super Mario 64 e GoldenEye 007. Console limpo, sem amarelamento forte. Acompanha cabos de vídeo e fonte bivolt. Entrego em mãos em BH ou envio com rastreio.",
    condition: "USED",
    priceCents: 74_900,
    quantity: 1,
    city: "Belo Horizonte",
    state: "MG",
    palette: ["#2f4858", "#7f9a8c"],
    images: 2,
  },
  {
    key: "potter",
    seller: "rafael",
    category: "livros",
    title: "Coleção completa Harry Potter (7 livros)",
    description:
      "Coleção completa de Harry Potter em português, edição capa dura da Rocco. Livros em bom estado, sem páginas soltas, rasgos ou anotações. O primeiro volume tem leve desgaste na sobrecapa. Ótima oportunidade para começar ou completar a coleção.",
    condition: "USED",
    priceCents: 21_000,
    quantity: 1,
    city: "Belo Horizonte",
    state: "MG",
    palette: ["#4b2e39", "#a97a8a"],
    images: 1,
  },
  {
    key: "skate",
    seller: "rafael",
    category: "esporte",
    title: "Skate street completo 8.0 com rolamentos novos",
    description:
      "Skate street montado, shape 8.0 em bom estado, lixa trocada recentemente. Trucks e rodas com marcas normais de uso, rolamentos novos. Ideal para quem está começando ou quer um setup reserva. Peso máximo recomendado: 100 kg.",
    condition: "LIKE_NEW",
    priceCents: 33_000,
    quantity: 1,
    city: "Belo Horizonte",
    state: "MG",
    palette: ["#3d3d3d", "#a3a3a3"],
    images: 1,
  },
  {
    key: "poltrona",
    seller: "marina",
    category: "casa",
    title: "Poltrona de leitura anos 70 restaurada",
    description:
      "Poltrona de leitura dos anos 70, estrutura de madeira maciça restaurada e estofado novo em suede verde-musgo. Muito confortável, sem rasgos ou afundamento. Retirada em Curitiba, pois é um móvel grande. Posso ajudar a embalar para transporte.",
    condition: "USED",
    priceCents: 68_000,
    quantity: 1,
    city: "Curitiba",
    state: "PR",
    acceptsShipping: false,
    palette: ["#3f5c45", "#96b39b"],
    images: 2,
  },
  {
    key: "bike",
    seller: "marina",
    category: "esporte",
    title: "Bicicleta urbana aro 29 com cestinha",
    description:
      "Bicicleta urbana aro 29, quadro tamanho M, 21 marchas, freios v-brake revisados. Acompanha cestinha frontal, bagageiro traseiro e farol. Pneus bons, corrente nova. Ideal para deslocamentos diários. Retirada em Curitiba ou envio a combinar.",
    condition: "LIKE_NEW",
    priceCents: 95_000,
    quantity: 1,
    city: "Curitiba",
    state: "PR",
    palette: ["#2c5f6e", "#8fbfc9"],
    images: 2,
  },
  {
    key: "ferramentas",
    seller: "marina",
    category: "ferramentas",
    title: "Kit de ferramentas Stanley com 60 peças",
    description:
      "Kit de ferramentas Stanley com 60 peças, maleta rígida original. Chaves de fenda, philips, soquetes, alicate e martelo. Pouco usado, tudo organizado e funcionando. Excelente para quem está montando a primeira caixa de ferramentas.",
    condition: "LIKE_NEW",
    priceCents: 27_900,
    quantity: 1,
    city: "Curitiba",
    state: "PR",
    palette: ["#8a6f1f", "#d9bf5e"],
    images: 1,
  },
  {
    key: "quadro",
    seller: "marina",
    category: "arte",
    title: "Quadro aquarela original com moldura de madeira",
    description:
      "Aquarela original sobre papel algodão, assinada pela artista, com moldura de madeira e vidro. Tema: paisagem urbana de Curitiba. Tamanho total 40x50 cm. Sem manchas ou umidade. Pronta para pendurar.",
    condition: "NEW",
    priceCents: 45_000,
    quantity: 1,
    city: "Curitiba",
    state: "PR",
    palette: ["#5b7a8c", "#d9c7a8"],
    images: 1,
  },
  {
    key: "fone",
    seller: "carla",
    category: "eletronicos",
    title: "Fone Bluetooth JBL Tune 510BT",
    description:
      "Fone Bluetooth JBL Tune 510BT, cor preta, com cabo de carregamento e case. Bateria dura cerca de 35 horas. Sem riscos relevantes, som limpo e pareamento rápido. Vendo porque ganhei outro. Acompanha nota fiscal.",
    condition: "LIKE_NEW",
    priceCents: 15_900,
    quantity: 3,
    city: "São Paulo",
    state: "SP",
    palette: ["#233142", "#5c7a99"],
    images: 1,
  },
  {
    key: "lego",
    seller: "rafael",
    category: "brinquedos",
    title: "Lego Harry Potter Castelo de Hogwarts 75954",
    description:
      "Lego Harry Potter Castelo de Hogwarts 75954, usado mas completo. Todas as peças conferidas com o manual de instruções. Miniaturas inclusas. Montado uma vez, depois guardado em caixa. Ideal para colecionadores ou presente.",
    condition: "USED",
    priceCents: 39_000,
    quantity: 1,
    city: "Belo Horizonte",
    state: "MG",
    palette: ["#4a3b5c", "#a58bbf"],
    images: 1,
  },
];

interface SeedUser {
  key: string;
  name: string;
  email: string;
  city: string;
  state: string;
  bio: string;
  verified: boolean;
  role?: "USER" | "ADMIN";
}

function xmlEscape(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function wrapTitle(title: string, maxChars = 28): string[] {
  const words = title.split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > maxChars && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 3);
}

/** Gera uma foto ilustrativa local (WebP) para o seed. */
async function createPlaceholderImage(
  title: string,
  emoji: string,
  palette: [string, string],
): Promise<string> {
  const filename = `seed-${randomUUID()}.webp`;
  const lines = wrapTitle(title);
  const titleSvg = lines
    .map(
      (line, index) =>
        `<text x="90" y="${540 + index * 62}" font-family="Georgia, 'Times New Roman', serif" font-size="46" font-weight="700" fill="#ffffff" opacity="0.96">${xmlEscape(line)}</text>`,
    )
    .join("");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900" viewBox="0 0 1200 900">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${palette[0]}"/>
      <stop offset="1" stop-color="${palette[1]}"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="900" fill="url(#bg)"/>
  <circle cx="980" cy="150" r="230" fill="#ffffff" opacity="0.12"/>
  <circle cx="180" cy="800" r="280" fill="#000000" opacity="0.10"/>
  <circle cx="1040" cy="760" r="120" fill="#ffffff" opacity="0.08"/>
  <text x="84" y="420" font-family="'Segoe UI Emoji', 'Apple Color Emoji', sans-serif" font-size="92" fill="#ffffff" opacity="0.92">${emoji}</text>
  ${titleSvg}
  <text x="90" y="800" font-family="Arial, Helvetica, sans-serif" font-size="24" letter-spacing="4" fill="#ffffff" opacity="0.55">GARIMPOHUB · FOTO ILUSTRATIVA</text>
</svg>`;

  const buffer = await sharp(Buffer.from(svg)).webp({ quality: 80 }).toBuffer();
  await db.storedImage.create({
    data: {
      filename,
      data: buffer,
      mimeType: "image/webp",
      byteSize: buffer.byteLength,
    },
  });
  return `/api/images/${filename}`;
}

async function main() {
  const passwordHash = await hashPassword(DEMO_PASSWORD);

  for (const [index, category] of CATEGORIES.entries()) {
    await db.category.upsert({
      where: { slug: category.slug },
      update: { name: category.name, emoji: category.emoji, position: index },
      create: { ...category, position: index },
    });
  }

  const users = new Map<string, { id: string }>();
  for (const user of USERS) {
    const record = await db.user.upsert({
      where: { email: user.email },
      update: {
        name: user.name,
        bio: user.bio,
        city: user.city,
        state: user.state,
        emailVerifiedAt: user.verified ? new Date() : null,
        role: user.role ?? "USER",
      },
      create: {
        name: user.name,
        email: user.email,
        passwordHash,
        bio: user.bio,
        city: user.city,
        state: user.state,
        emailVerifiedAt: user.verified ? new Date() : null,
        role: user.role ?? "USER",
      },
      select: { id: true },
    });
    users.set(user.key, record);
  }

  const existingListings = await db.listing.count();
  if (existingListings > 0) {
    console.info(
      `Seed: ${existingListings} anúncio(s) já existem. Nada duplicado. Contas demo permanecem com a senha "${DEMO_PASSWORD}".`,
    );
    return;
  }

  const categories = new Map(
    (await db.category.findMany()).map((category) => [category.slug, category]),
  );

  const listings = new Map<string, { id: string; title: string; sellerId: string }>();

  for (const item of LISTINGS) {
    const seller = users.get(item.seller);
    const category = categories.get(item.category);
    if (!seller || !category) continue;

    const imageUrls: string[] = [];
    for (let index = 0; index < item.images; index += 1) {
      const palette: [string, string] =
        index === 0
          ? item.palette
          : [item.palette[1], item.palette[0]];
      imageUrls.push(
        await createPlaceholderImage(item.title, category.emoji, palette),
      );
    }

    const listing = await db.listing.create({
      data: {
        sellerId: seller.id,
        categoryId: category.id,
        title: item.title,
        description: item.description,
        condition: item.condition,
        priceCents: item.priceCents,
        quantity: item.quantity,
        city: item.city,
        state: item.state,
        acceptsOffers: item.acceptsOffers ?? true,
        acceptsPickup: item.acceptsPickup ?? true,
        acceptsShipping: item.acceptsShipping ?? true,
        images: {
          create: imageUrls.map((url, index) => ({
            url,
            alt: item.title,
            position: index,
          })),
        },
      },
      select: { id: true, title: true, sellerId: true },
    });

    listings.set(item.key, listing);
  }

  // ── Anúncio vendido + pedido concluído + avaliações mútuas ──────────────
  const marina = users.get("marina");
  const ana = users.get("ana");
  const casa = categories.get("casa");

  if (marina && ana && casa) {
    const soldImage = await createPlaceholderImage(
      "Mesa de jantar de madeira maciça",
      "🪵",
      ["#5c4630", "#b0895f"],
    );

    const sold = await db.listing.create({
      data: {
        sellerId: marina.id,
        categoryId: casa.id,
        title: "Mesa de jantar de madeira maciça (vendida)",
        description:
          "Mesa de jantar de madeira maciça, seis lugares, restaurada. Esta peça já foi vendida pelo GarimpoHub com pagamento protegido.",
        condition: "USED",
        priceCents: 89_000,
        quantity: 0,
        status: "SOLD",
        city: "Curitiba",
        state: "PR",
        acceptsShipping: false,
        images: { create: [{ url: soldImage, alt: "Mesa de jantar", position: 0 }] },
      },
      select: { id: true },
    });

    const order = await db.order.create({
      data: {
        code: "GH-SEED01",
        listingId: sold.id,
        listingTitle: "Mesa de jantar de madeira maciça",
        buyerId: ana.id,
        sellerId: marina.id,
        quantity: 1,
        unitPriceCents: 89_000,
        subtotalCents: 89_000,
        shippingCents: 0,
        platformFeeCents: 7_120,
        sellerNetCents: 81_880,
        totalCents: 89_000,
        fulfillment: "PICKUP",
        paymentMethod: "PIX",
        status: "COMPLETED",
        paidAt: new Date(Date.now() - 12 * 24 * 60 * 60 * 1000),
        deliveredAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
        completedAt: new Date(Date.now() - 9 * 24 * 60 * 60 * 1000),
        payment: {
          create: {
            provider: "sandbox",
            providerRef: `sbx_seed_${randomUUID().slice(0, 12)}`,
            method: "PIX",
            amountCents: 89_000,
            status: "RELEASED",
            escrowReleasedAt: new Date(Date.now() - 9 * 24 * 60 * 60 * 1000),
          },
        },
      },
      select: { id: true },
    });

    await db.review.createMany({
      data: [
        {
          orderId: order.id,
          authorId: ana.id,
          targetId: marina.id,
          rating: 5,
          comment:
            "Mesa linda, exatamente como nas fotos. A Marina foi super atenciosa e ajudou a organizar o transporte.",
        },
        {
          orderId: order.id,
          authorId: marina.id,
          targetId: ana.id,
          rating: 5,
          comment:
            "Compradora tranquila e pontual. Combinamos tudo pelo chat e deu super certo.",
        },
      ],
    });

    await db.user.update({
      where: { id: marina.id },
      data: { ratingAvg: 5, ratingCount: 1 },
    });
    await db.user.update({
      where: { id: ana.id },
      data: { ratingAvg: 5, ratingCount: 1 },
    });
  }

  // ── Conversa de exemplo ────────────────────────────────────────────────
  const camara = listings.get("camara");
  const carla = users.get("carla");
  if (camara && carla && ana) {
    const conversation = await db.conversation.create({
      data: {
        listingId: camara.id,
        buyerId: ana.id,
        sellerId: carla.id,
        lastMessageAt: new Date(Date.now() - 40 * 60 * 1000),
      },
      select: { id: true },
    });

    await db.message.createMany({
      data: [
        {
          conversationId: conversation.id,
          senderId: ana.id,
          body: "Oi, Carla! A câmera ainda está disponível? Você tem alguma foto tirada com ela?",
          createdAt: new Date(Date.now() - 3 * 60 * 60 * 1000),
        },
        {
          conversationId: conversation.id,
          senderId: carla.id,
          body: "Oi, Ana! Está sim. Tenho duas fotos do último rolo, posso anexar aqui pelo chat assim que chegar em casa.",
          createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
        },
        {
          conversationId: conversation.id,
          senderId: ana.id,
          body: "Perfeito! Se estiver tudo certo, quero fechar pelo checkout. Pode enviar para São Paulo?",
          createdAt: new Date(Date.now() - 40 * 60 * 1000),
        },
      ],
    });
  }

  // ── Ofertas e favoritos de exemplo ─────────────────────────────────────
  if (ana) {
    const n64 = listings.get("n64");
    const jeans = listings.get("jeans");
    const quadro = listings.get("quadro");
    const rafael = users.get("rafael");

    if (n64) {
      await db.offer.create({
        data: {
          listingId: n64.id,
          buyerId: ana.id,
          sellerId: n64.sellerId,
          createdById: ana.id,
          amountCents: 68_000,
          message: "Consigo buscar em BH neste fim de semana. Fecha por esse valor?",
          expiresAt: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
        },
      });
    }

    if (jeans) {
      await db.offer.create({
        data: {
          listingId: jeans.id,
          buyerId: ana.id,
          sellerId: jeans.sellerId,
          createdById: jeans.sellerId,
          amountCents: 16_500,
          message: "Aceito R$ 165 se você buscar hoje. Fecho nesse valor!",
          status: "ACCEPTED",
          expiresAt: new Date(Date.now() + 20 * 60 * 60 * 1000),
        },
      });
    }

    if (n64) {
      await db.favorite.create({
        data: { userId: ana.id, listingId: n64.id },
      });
    }
    if (quadro) {
      await db.favorite.create({
        data: { userId: ana.id, listingId: quadro.id },
      });
    }
    if (carla) {
      await db.follow.upsert({
        where: {
          followerId_followingId: { followerId: ana.id, followingId: carla.id },
        },
        update: {},
        create: { followerId: ana.id, followingId: carla.id },
      });
    }
    if (rafael) {
      await db.follow.upsert({
        where: {
          followerId_followingId: { followerId: ana.id, followingId: rafael.id },
        },
        update: {},
        create: { followerId: ana.id, followingId: rafael.id },
      });
    }
  }

  console.info("Seed concluído.");
  console.info(`Contas demo (senha "${DEMO_PASSWORD}"):`);
  for (const user of USERS) console.info(`  ${user.email} — ${user.name}`);
  console.info(`Anúncios ativos: ${LISTINGS.length}`);
}

main()
  .catch((error) => {
    console.error("Falha no seed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });
