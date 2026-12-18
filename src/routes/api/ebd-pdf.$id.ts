import { createFileRoute } from "@tanstack/react-router";

/**
 * PDF da revista da EBD guardado no banco (quando não há Vercel Blob). O
 * endereço tem um código aleatório de 64 bits e só aparece para quem vê a
 * lição no app ou no painel (como um link do Blob); o navegador do celular
 * abre sem a sessão, por isso não pede login.
 */
async function pdf(id: string) {
  if (!/^[a-f0-9]{16}$/.test(id)) return new Response("Não encontrado", { status: 404 });
  const { lerPdf } = await import("@/server/ebd");
  const b = await lerPdf(id);
  if (!b) return new Response("Não encontrado", { status: 404 });
  return new Response(Buffer.from(b, "base64"), { headers: { "content-type": "application/pdf", "content-disposition": "inline; filename=licao.pdf", "cache-control": "private, max-age=86400", "x-robots-tag": "noindex" } });
}

export const Route = createFileRoute("/api/ebd-pdf/$id")({
  server: { handlers: { GET: ({ params }) => pdf(params.id) } },
});
