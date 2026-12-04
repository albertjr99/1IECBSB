import { createFileRoute } from "@tanstack/react-router";

/** Recepcionista virtual do site (ver server/recepcao). */
export const Route = createFileRoute("/api/recepcao")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { responder } = await import("@/server/recepcao");
        let corpo: { mensagens?: unknown };
        try { corpo = await request.json(); } catch { return Response.json({ erro: "Pedido inválido." }, { status: 400 }); }
        const lista = Array.isArray(corpo.mensagens) ? corpo.mensagens : [];
        const mensagens = lista
          .slice(-12)
          .filter((m): m is { de: "visitante" | "assistente"; texto: string } => !!m && typeof m === "object" && (m.de === "visitante" || m.de === "assistente") && typeof m.texto === "string")
          .map((m) => ({ de: m.de, texto: m.texto.slice(0, 1500) }));
        const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0]!.trim() || request.headers.get("x-real-ip") || "local";
        const r = await responder(mensagens, ip);
        return Response.json(r, { headers: { "Cache-Control": "no-store" } });
      },
    },
  },
});
