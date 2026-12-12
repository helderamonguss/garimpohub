import { readUploadedImage } from "@/lib/uploads";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Serve as imagens otimizadas de `var/uploads` sem expor o diretório público.
 * O nome é validado por regex em `readUploadedImage` (sem path traversal).
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ name: string }> },
) {
  const { name } = await params;
  const image = await readUploadedImage(name);

  if (!image) {
    return new Response("Imagem não encontrada", { status: 404 });
  }

  return new Response(new Uint8Array(image), {
    headers: {
      "Content-Type": "image/webp",
      "Content-Length": String(image.byteLength),
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
