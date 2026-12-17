import { createFileRoute } from "@tanstack/react-router";

/**
 * Foto de alguém da liderança (pastores) guardada no conteúdo do site como
 * data URL: o app recebe só o endereço e baixa a imagem uma vez (?v= muda
 * quando a foto muda). As fotos da liderança já são públicas no site.
 */
async function foto(id: string) {
  const { obterConteudoPublico } = await import("@/lib/api");
  const c = await obterConteudoPublico();
  const m = c.lideranca.grupos.flatMap((g) => g.membros).find((x) => x.id === id);
  const r = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(m?.foto ?? "");
  if (!r) return new Response("Sem foto", { status: 404 });
  return new Response(Buffer.from(r[2]!, "base64"), {
    headers: { "content-type": r[1]!, "cache-control": "public, max-age=31536000, immutable", "access-control-allow-origin": "*" },
  });
}

export const Route = createFileRoute("/api/lideranca-foto/$id")({
  server: { handlers: { GET: ({ params }) => foto(params.id) } },
});
