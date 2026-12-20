/** Gabinete pastoral: funções do painel (a lógica fica em src/server/gabinete-acoes.ts). */
import { createServerFn } from "@tanstack/react-start";
import type { FaixaAtendimento, Bloqueio, DataAtendimento } from "./gabinete";

type Resposta = { id: string; acao: "confirmar" | "sugerir" | "recusar" | "cancelar"; inicio?: string; mensagem?: string };
const validarResposta = (d: Resposta) => {
  if (!d?.id || !["confirmar", "sugerir", "recusar", "cancelar"].includes(d.acao)) throw new Error("Resposta inválida.");
  if (d.acao === "sugerir" && !d.inicio) throw new Error("Escolha o horário que quer sugerir.");
  if (d.mensagem && d.mensagem.length > 280) throw new Error("O recado pode ter até 280 letras.");
  return d;
};

// ─── painel ───

export const gabPainel = createServerFn({ method: "GET" }).handler(async () => {
  const { exigirAcesso } = await import("../server/auth");
  const { lerPastoresGabinete, lerPedidosGabinete } = await import("../server/gabinete");
  const { dadosDoPastor } = await import("../server/gabinete-acoes");
  const { lerMembros } = await import("../server/membros");
  const s = await exigirAcesso("gabinete");
  const pastores = await lerPastoresGabinete();
  const pedidos = await lerPedidosGabinete();
  const agendas = await Promise.all(pastores.map(async (p) => ({ pastor: p, ...(await dadosDoPastor(p, pedidos)) })));
  const membros = (await lerMembros()).filter((m) => m.situacao === "ativo" && !m.exemplo).map((m) => ({ id: m.id, nome: m.nome })).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  const meu = pastores.find((p) => p.usuarioPainel === s.usuario)?.id ?? null;
  return { agendas, membros, meu, podeTodos: s.papel === "admin" || !meu };
});

export const gabPainelResponder = createServerFn({ method: "POST" }).validator(validarResposta).handler(async ({ data }) => {
  const { exigirAcesso } = await import("../server/auth");
  const { responder } = await import("../server/gabinete-acoes");
  const s = await exigirAcesso("gabinete");
  return responder(data, () => true, s.nome);
});

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
export const gabPainelConfig = createServerFn({ method: "POST" })
  .validator((d: { pastorId: string; faixas: FaixaAtendimento[]; duracao: number; local: string; membroId?: string | null; bloqueios: Bloqueio[]; datas?: DataAtendimento[]; restrito?: boolean }) => {
    if (!d?.pastorId) throw new Error("Pastor inválido.");
    if (!Array.isArray(d.faixas) || d.faixas.length > 30) throw new Error("Horários inválidos.");
    for (const f of d.faixas) {
      if (!(Number.isInteger(f.dia) && f.dia >= 0 && f.dia <= 6) || !HORA.test(f.inicio) || !HORA.test(f.fim)) throw new Error("Confira os horários de atendimento.");
      if (f.fim <= f.inicio) throw new Error(`Em ${["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"][f.dia]}, o fim precisa ser depois do início.`);
    }
    if (d.datas !== undefined) {
      if (!Array.isArray(d.datas) || d.datas.length > 400) throw new Error("Datas de atendimento inválidas.");
      for (const x of d.datas) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(x.data) || !HORA.test(x.inicio) || !HORA.test(x.fim)) throw new Error("Confira as datas e horas de atendimento.");
        if (x.fim <= x.inicio) throw new Error("Nas datas do calendário, o fim precisa ser depois do início.");
      }
    }
    if (![20, 30, 40, 45, 50, 60, 90].includes(d.duracao)) throw new Error("Duração inválida.");
    if (!Array.isArray(d.bloqueios) || d.bloqueios.some((b) => !/^\d{4}-\d{2}-\d{2}$/.test(b.de) || !/^\d{4}-\d{2}-\d{2}$/.test(b.ate) || b.ate < b.de)) throw new Error("Confira as datas bloqueadas.");
    return d;
  })
  .handler(async ({ data }) => {
    const { exigirAcesso } = await import("../server/auth");
    const { lerPastoresGabinete, gravarConfigPastor } = await import("../server/gabinete");
    const { registrar } = await import("../server/armazem");
    const s = await exigirAcesso("gabinete");
    const pastores = await lerPastoresGabinete();
    const p = pastores.find((x) => x.id === data.pastorId);
    if (!p) throw new Error("Pastor não encontrado.");
    const meu = pastores.find((x) => x.usuarioPainel === s.usuario);
    if (meu && meu.id !== p.id && s.papel !== "admin") throw new Error("Cada pastor configura a própria agenda.");
    await gravarConfigPastor(p.id, {
      faixas: data.faixas.map((f) => ({ dia: f.dia, inicio: f.inicio, fim: f.fim })),
      datas: (data.datas ?? []).map((x) => ({ data: x.data, inicio: x.inicio, fim: x.fim })).sort((a, b) => a.data.localeCompare(b.data) || a.inicio.localeCompare(b.inicio)),
      restrito: Boolean(data.restrito),
      duracao: data.duracao, local: (data.local || "Gabinete pastoral").trim().slice(0, 80),
      membroId: data.membroId || undefined,
      bloqueios: data.bloqueios.map((b) => ({ id: b.id || `b${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, de: b.de, ate: b.ate, ...(b.motivo?.trim() ? { motivo: b.motivo.trim().slice(0, 60) } : {}) })),
    });
    if (data.membroId) await import("../server/fotos-pastores").then((m) => m.aplicarRostosAosMembros()).catch(() => {});
    await registrar(s.nome, "Alterou a agenda do gabinete", p.nome);
    return { ok: true };
  });

