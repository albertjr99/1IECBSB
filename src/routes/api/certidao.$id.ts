import { createFileRoute } from "@tanstack/react-router";

/**
 * PDF de uma certidão de antecedentes. Só abre para quem tem a área
 * "secretaria" no painel ou, no app, para a liderança do ministério com
 * crianças em que a pessoa serve (e para a própria pessoa).
 */
async function arquivo(id: string) {
  const { lerCertidoes, lerArquivoCertidao } = await import("@/server/secretaria");
  const c = (await lerCertidoes()).find((x) => x.id === id);
  if (!c) return new Response("Não encontrada", { status: 404 });
  let ok = false;
  const { sessaoFresca } = await import("@/server/auth");
  const { pode } = await import("@/lib/permissoes");
  const s = await sessaoFresca().catch(() => null);
  if (s && !s.trocarSenha && pode(s.papel, "secretaria")) ok = true;
  if (!ok) {
    const { membroAtual } = await import("@/server/membros");
    const { lerMinisterios } = await import("@/server/escalas");
    const { exigeCertidao } = await import("@/lib/secretaria");
    const eu = await membroAtual();
    if (eu && eu.situacao === "ativo") {
      ok = eu.id === c.membroId || (await lerMinisterios()).some((m) => exigeCertidao(m) && m.membros.some((x) => x.membroId === eu.id && x.lider) && m.membros.some((x) => x.membroId === c.membroId));
    }
  }
  if (!ok) return new Response("Não autorizado", { status: 401 });
  const a = await lerArquivoCertidao(id);
  if (!a) return new Response("Arquivo não encontrado", { status: 404 });
  return new Response(Buffer.from(a.base64, "base64"), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `inline; filename="${c.arquivoNome.replace(/[^\w.\- ]/g, "_")}"`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}

export const Route = createFileRoute("/api/certidao/$id")({
  server: { handlers: { GET: ({ params }) => arquivo(params.id) } },
});
