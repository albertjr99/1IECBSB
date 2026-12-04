import { createFileRoute } from "@tanstack/react-router";

const ipDe = (request: Request) => (request.headers.get("x-forwarded-for") ?? "").split(",")[0]!.trim() || request.headers.get("x-real-ip") || "local";

/**
 * Recepcionista virtual do site (ver server/recepcao).
 * GET  → próximos cultos (para o formulário de visita)
 * POST { mensagens } → resposta da conversa
 * POST { visita: {...} } → registra visita ou pedido de contato (Secretaria + aviso no app)
 */
export const Route = createFileRoute("/api/recepcao")({
  server: {
    handlers: {
      GET: async () => {
        const { proximosCultos } = await import("@/server/recepcao");
        return Response.json({ cultos: await proximosCultos() }, { headers: { "Cache-Control": "public, max-age=300" } });
      },
      POST: async ({ request }) => {
        let corpo: { mensagens?: unknown; visita?: Record<string, unknown> };
        try { corpo = await request.json(); } catch { return Response.json({ erro: "Pedido inválido." }, { status: 400 }); }
        const ip = ipDe(request);

        if (corpo.visita && typeof corpo.visita === "object") {
          const { dentroDoLimite } = await import("@/server/recepcao");
          if (!dentroDoLimite(`visita:${ip}`, 5)) return Response.json({ erro: "Muitos envios seguidos. Tente de novo em alguns minutos." }, { status: 429 });
          // campo invisível: robôs preenchem, pessoas não
          if (corpo.visita.site) return Response.json({ ok: true });
          try {
            const { novaVisita } = await import("@/server/visitas");
            const v = await novaVisita(corpo.visita as never);
            return Response.json({ ok: true, nome: v.nome.split(/\s+/)[0], tipo: v.tipo });
          } catch (e) {
            return Response.json({ erro: e instanceof Error ? e.message : "Não foi possível registrar." }, { status: 400 });
          }
        }

        const { responder } = await import("@/server/recepcao");
        const lista = Array.isArray(corpo.mensagens) ? corpo.mensagens : [];
        const mensagens = lista
          .slice(-12)
          .filter((m): m is { de: "visitante" | "assistente"; texto: string } => !!m && typeof m === "object" && ((m as { de?: string }).de === "visitante" || (m as { de?: string }).de === "assistente") && typeof (m as { texto?: unknown }).texto === "string")
          .map((m) => ({ de: m.de, texto: m.texto.slice(0, 1500) }));
        const r = await responder(mensagens, ip);
        return Response.json(r, { headers: { "Cache-Control": "no-store" } });
      },
    },
  },
});
