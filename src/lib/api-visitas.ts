/** Painel → Secretaria → Visitantes (secretaria e pastores). */
import { createServerFn } from "@tanstack/react-start";
import type { SituacaoVisita } from "./visitas";

export const visitasDados = createServerFn({ method: "GET" }).handler(async () => {
  const { exigirAcesso } = await import("../server/auth");
  await exigirAcesso("secretaria");
  const { lerVisitas, quemAvisar } = await import("../server/visitas");
  const { lerMembros } = await import("../server/membros");
  const avisar = await quemAvisar();
  const membros = (await lerMembros()).filter((m) => m.situacao === "ativo" && !m.exemplo)
    .map((m) => ({ id: m.id, nome: m.nome, temApp: Boolean(m.aparelhos?.length) }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  return { visitas: await lerVisitas(), avisar, membros };
});

export const visitaAtualizar = createServerFn({ method: "POST" })
  .validator((d: { id: string; situacao?: SituacaoVisita; obs?: string; excluir?: boolean }) => d)
  .handler(async ({ data }) => {
    const { exigirAcesso } = await import("../server/auth");
    const s = await exigirAcesso("secretaria");
    const { lerVisitas, gravarVisitas } = await import("../server/visitas");
    const { registrar } = await import("../server/armazem");
    const l = await lerVisitas();
    const v = l.find((x) => x.id === data.id);
    if (!v) throw new Error("Registro não encontrado.");
    if (data.excluir) {
      await gravarVisitas(l.filter((x) => x.id !== data.id));
      await registrar(s.nome, "Visita excluída", v.nome);
      return { ok: true };
    }
    if (data.situacao) v.situacao = data.situacao;
    if (typeof data.obs === "string") v.obs = data.obs.slice(0, 1000);
    v.atualizadoEm = new Date().toISOString();
    v.atualizadoPor = s.nome;
    await gravarVisitas(l);
    await registrar(s.nome, "Visita atualizada", `${v.nome}${data.situacao ? ` → ${data.situacao}` : ""}`);
    return { ok: true };
  });

export const visitasDefinirAvisar = createServerFn({ method: "POST" })
  .validator((d: { ids: string[] | null }) => d)
  .handler(async ({ data }) => {
    const { exigirAcesso } = await import("../server/auth");
    const s = await exigirAcesso("secretaria");
    const { definirQuemAvisar } = await import("../server/visitas");
    const { registrar } = await import("../server/armazem");
    await definirQuemAvisar(data.ids ? data.ids.slice(0, 30) : null);
    await registrar(s.nome, "Avisos de visita no app", data.ids ? `${data.ids.length} pessoa(s)` : "automático");
    return { ok: true };
  });

/** Quantas visitas novas (selo da aba). */
export const visitasNovas = createServerFn({ method: "GET" }).handler(async () => {
  const { exigirAcesso } = await import("../server/auth");
  await exigirAcesso("secretaria");
  const { lerVisitas } = await import("../server/visitas");
  return (await lerVisitas()).filter((v) => v.situacao === "nova").length;
});
