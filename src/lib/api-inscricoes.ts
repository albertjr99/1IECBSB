/** Inscrições em eventos: funções do painel (lista, chegada, aviso). */
import { createServerFn } from "@tanstack/react-start";
export type { Inscricao } from "./inscricoes";

// ─── painel ───

async function exigirEventos() {
  const { sessaoFresca } = await import("../server/auth");
  const { pode } = await import("./permissoes");
  const s = await sessaoFresca();
  if (!s) throw new Error("Sessão expirada. Entre novamente.");
  if (!(pode(s.papel, "site") || pode(s.papel, "membros") || pode(s.papel, "secretaria"))) throw new Error("O seu perfil não tem acesso às inscrições.");
  return s;
}

export const inscritosEvento = createServerFn({ method: "GET" })
  .validator((d: { eventoId: string }) => d)
  .handler(async ({ data }) => {
    await exigirEventos();
    return { inscricoes: ((await (await import("../server/inscricoes")).lerTodas())[data.eventoId] ?? []).sort((a, b) => a.criadoEm.localeCompare(b.criadoEm)) };
  });

export const marcarChegada = createServerFn({ method: "POST" })
  .validator((d: { eventoId: string; id: string; chegou: boolean }) => d)
  .handler(async ({ data }) => {
    await exigirEventos();
    const { lerTodas, gravarTodas } = await import("../server/inscricoes");
    const todas = await lerTodas();
    const i = (todas[data.eventoId] ?? []).find((x) => x.id === data.id);
    if (!i) throw new Error("Inscrição não encontrada.");
    if (data.chegou) i.chegou = new Date().toISOString(); else delete i.chegou;
    await gravarTodas(todas);
    return { ok: true };
  });

export const avisarInscritos = createServerFn({ method: "POST" })
  .validator((d: { eventoId: string; titulo: string; texto: string }) => {
    if ((d?.texto ?? "").trim().length < 3) throw new Error("Escreva o aviso.");
    return { ...d, titulo: d.titulo.trim().slice(0, 60), texto: d.texto.trim().slice(0, 240) };
  })
  .handler(async ({ data }) => {
    const s = await exigirEventos();
    const { enviarPush } = await import("../server/push");
    const { registrar } = await import("../server/armazem");
    const ids = [...new Set(((await (await import("../server/inscricoes")).lerTodas())[data.eventoId] ?? []).map((i) => i.membroId))];
    const r = await enviarPush(ids, { titulo: data.titulo || "Aviso do evento", texto: data.texto, dados: { tela: "evento", id: data.eventoId } });
    await registrar(s.nome, "Avisou os inscritos de um evento", `${ids.length} inscrição(ões)`);
    return { inscritos: ids.length, aparelhos: r.aparelhos };
  });
