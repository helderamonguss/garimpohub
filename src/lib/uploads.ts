import { readFile, unlink } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { db } from "@/lib/db";
import { DomainError } from "@/lib/orders";

/** Imagens de seed antigas continuam servidas do disco em desenvolvimento. */
export const UPLOAD_DIR = path.join(process.cwd(), "var", "uploads");
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB por arquivo
export const MAX_TOTAL_UPLOAD_BYTES = 4 * 1024 * 1024; // limite seguro da Vercel
export const MAX_IMAGES_PER_LISTING = 6;
const IMAGE_NAME_RE = /^[a-z0-9][a-z0-9-]{7,90}\.webp$/;

type Detected = "jpeg" | "png" | "webp" | "gif" | null;

/** Valida pelo conteúdo real, não pelo MIME declarado pelo navegador. */
function detectImage(buffer: Buffer): Detected {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "jpeg";
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return "png";
  }
  if (
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "webp";
  }
  if (buffer.toString("ascii", 0, 3) === "GIF") return "gif";
  return null;
}

export interface SavedImage {
  url: string;
  alt: string;
  position: number;
}

export async function saveListingImages(
  files: File[],
  userId: string,
  startPosition = 0,
): Promise<SavedImage[]> {
  const valid = files.filter((file) => file.size > 0);
  if (valid.length === 0) return [];
  if (valid.length > MAX_IMAGES_PER_LISTING) {
    throw new DomainError(
      `Envie no máximo ${MAX_IMAGES_PER_LISTING} imagens por anúncio.`,
    );
  }
  const totalBytes = valid.reduce((sum, file) => sum + file.size, 0);
  if (totalBytes > MAX_TOTAL_UPLOAD_BYTES) {
    throw new DomainError(
      "As fotos somam mais de 4 MB. Remova alguma ou tente novamente; o navegador deve otimizá-las automaticamente.",
    );
  }

  const saved: SavedImage[] = [];

  for (const [index, file] of valid.entries()) {
    if (file.size > MAX_IMAGE_BYTES) {
      throw new DomainError("Cada imagem deve ter no máximo 8 MB.");
    }

    const original = Buffer.from(await file.arrayBuffer());
    if (!detectImage(original)) {
      throw new DomainError(
        "Formato de imagem inválido. Use JPG, PNG, WebP ou GIF.",
      );
    }

    const filename = `${userId.slice(0, 8)}-${randomUUID()}.webp`;
    const optimized = await sharp(original, { failOn: "error" })
      .rotate() // respeita EXIF
      .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();

    // Postgres/bytea funciona igual em dev e na Vercel (sem disco efêmero).
    await db.storedImage.create({
      data: {
        filename,
        data: optimized,
        mimeType: "image/webp",
        byteSize: optimized.byteLength,
      },
    });

    saved.push({
      url: `/api/images/${filename}`,
      alt: file.name.replace(/\.[^.]+$/, "").slice(0, 120),
      position: startPosition + index,
    });
  }

  return saved;
}

export async function deleteUploadedImage(url: string): Promise<void> {
  const filename = url.split("/").pop() ?? "";
  if (!IMAGE_NAME_RE.test(filename)) return;

  await db.storedImage.deleteMany({ where: { filename } });
  try {
    await unlink(path.join(UPLOAD_DIR, filename));
  } catch {
    // Arquivo já removido — operação idempotente.
  }
}

export async function readUploadedImage(
  filename: string,
): Promise<Buffer | null> {
  if (!IMAGE_NAME_RE.test(filename)) return null;

  const stored = await db.storedImage.findUnique({
    where: { filename },
    select: { data: true },
  });
  if (stored) return Buffer.from(stored.data);

  // Compatibilidade com imagens de seed gravadas em disco antes desta versão.
  try {
    return await readFile(path.join(UPLOAD_DIR, filename));
  } catch {
    return null;
  }
}
