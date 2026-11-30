import { createFileRoute } from "@tanstack/react-router";

/**
 * Relatórios da Secretaria em PDF (números, pessoas, aniversariantes,
 * certidões e calendário), na identidade da igreja. Só para quem tem a área.
 */
const TIPOS = ["numeros", "pessoas", "aniversariantes", "certidoes", "calendario"];
const NOMES: Record<string, string> = { numeros: "numeros-da-igreja", pessoas: "pessoas", aniversariantes: "aniversariantes", certidoes: "certidoes-infantil", calendario: "calendario" };

export const Route = createFileRoute("/api/secretaria/relatorio")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { exigirAcesso } = await import("@/server/auth");
        const { tokenImpressao } = await import("@/server/boletins");
        const { gerarPdf } = await import("@/server/pdf");
        try { await exigirAcesso("secretaria"); } catch { return new Response("Não autorizado", { status: 401 }); }
        const u = new URL(request.url);
        const tipo = u.searchParams.get("tipo") ?? "";
        if (!TIPOS.includes(tipo)) return new Response("Relatório desconhecido", { status: 400 });
        const mes = u.searchParams.get("mes") ?? "";
        const pagina = `${u.origin}/impressao/secretaria/${tipo}?t=${encodeURIComponent(tokenImpressao(`sec-${tipo}`))}${/^\d{1,2}$/.test(mes) ? `&mes=${mes}` : ""}`;
        try {
          const pdf = await gerarPdf(pagina, ".rel-pronto");
          const { diaBrasilia } = await import("@/lib/datas");
          return new Response(pdf as unknown as BodyInit, {
            headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="1iecb-${NOMES[tipo]}-${diaBrasilia()}.pdf"`, "Cache-Control": "no-store" },
          });
        } catch (e) {
          console.error("[relatorio]", e);
          return Response.redirect(`${pagina}&imprimir=1`, 302);
        }
      },
    },
  },
});
