import { createFileRoute } from "@tanstack/react-router";

/**
 * Imagem da prévia de link (1200×630) de cada edição publicada. Gerada uma
 * vez por versão do boletim e guardada; depois sai direto do cache.
 */
export const Route = createFileRoute("/api/boletim/$id/og")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const { obterPorData } = await import("@/server/boletins");
        const { ler, gravar } = await import("@/server/armazem");
        const b = await obterPorData(params.id);
        if (!b || !b.publicado) return new Response("Não encontrado.", { status: 404 });
        const chave = `boletim:og:${b.data}`;
        const guardada = await ler<{ v: string; png: string }>(chave);
        let png: Uint8Array | null = guardada?.v === b.atualizadoEm ? Uint8Array.from(atob(guardada.png), (c) => c.charCodeAt(0)) : null;
        if (!png) {
          try {
            const { gerarImagem } = await import("@/server/pdf");
            png = await gerarImagem(`${new URL(request.url).origin}/impressao/boletim-og/${b.data}`, ".og-cartao", 1200, 630);
            await gravar(chave, { v: b.atualizadoEm, png: Buffer.from(png).toString("base64") });
          } catch (e) {
            console.error("[og]", e);
            return Response.redirect(`${new URL(request.url).origin}/og-icone.png`, 302);
          }
        }
        return new Response(png as unknown as BodyInit, {
          headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=3600, s-maxage=604800, stale-while-revalidate=604800" },
        });
      },
    },
  },
});
