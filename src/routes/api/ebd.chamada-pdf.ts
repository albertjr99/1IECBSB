import { createFileRoute } from "@tanstack/react-router";

/**
 * PDF da chamada da EBD de um domingo. O app pede o endereço (com selo
 * assinado de 10 minutos) e abre no celular; sem selo, vale a sessão do painel.
 */
export const Route = createFileRoute("/api/ebd/chamada-pdf")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { tokenValido, tokenImpressao } = await import("@/server/boletins");
        const u = new URL(request.url);
        const domingo = u.searchParams.get("domingo") ?? "";
        if (!/^\d{4}-\d{2}-\d{2}$/.test(domingo)) return new Response("Domingo inválido", { status: 400 });
        let t = u.searchParams.get("t") ?? "";
        if (!tokenValido(`ebd-${domingo}`, t)) {
          try { const { exigirAcesso } = await import("@/server/auth"); await exigirAcesso("ebd"); } catch { return new Response("Link vencido. Gere o PDF de novo pelo app.", { status: 401, headers: { "content-type": "text/plain; charset=utf-8" } }); }
          t = tokenImpressao(`ebd-${domingo}`);
        }
        const pagina = `${u.origin}/impressao/ebd/${domingo}?t=${encodeURIComponent(t)}`;
        try {
          const { gerarPdf } = await import("@/server/pdf");
          const pdf = await gerarPdf(pagina, ".rel-pronto");
          return new Response(pdf as unknown as BodyInit, {
            headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="ebd-chamada-${domingo.split("-").reverse().join("-")}.pdf"`, "Cache-Control": "no-store" },
          });
        } catch (e) {
          console.error("[ebd pdf]", e);
          return Response.redirect(`${pagina}&imprimir=1`, 302);
        }
      },
    },
  },
});
