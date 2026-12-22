/** Votação online organizada pelo app (pastores, administração e líderes). Só no servidor. */
import { situacaoDa, totalEsperado } from "@/lib/votacao";
import { resultadoDe } from "@/lib/api-votacao";

// ─── Organizar pelo app (pastores, administração e líderes) ─────────────────

type EntradaApp = import("./votacao-gestao").EntradaVotacao & { grupo: string };

/** O que a pessoa pode organizar e as votações que ela organiza. */
export async function appVotOrganizar() {
  const { exigirMembro, lerMembros } = await import("./membros");
  const { podeOrganizar } = await import("./votacao-gestao");
  const { listarVotacoes, votosDa } = await import("./votacao");
  const eu = await exigirMembro();
  const p = await podeOrganizar(eu.id);
  if (!p.igreja && !p.ministerios.length) return { pode: false as const };
  const ativos = (await lerMembros()).filter((m) => m.situacao === "ativo");
  const deMinisterios = new Set(p.ministerios.flatMap((m) => m.membros));
  const pessoas = ativos.filter((m) => p.igreja || deMinisterios.has(m.id)).map((m) => ({ id: m.id, nome: m.nome })).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  const minhas = [];
  for (const v of await listarVotacoes()) {
    if (v.organizadorId !== eu.id && !(p.admin && v.organizadorId)) continue;
    const s = situacaoDa(v);
    if (s === "encerrada" && Date.now() - Date.parse(v.encerradaEm ?? v.fim) > 180 * 864e5) continue;
    minhas.push({ id: v.id, titulo: v.titulo, situacao: s, inicio: v.inicio, fim: v.encerradaEm ?? v.fim, grupo: v.escopo?.tipo === "ministerio" ? v.escopo.nome : "Igreja toda", votaram: (await votosDa(v.id)).presenca.length, esperados: totalEsperado(v), criadaPor: v.criadaPor });
  }
  minhas.sort((a, b) => b.inicio.localeCompare(a.inicio));
  return { pode: true as const, igreja: p.igreja, ministerios: p.ministerios.map((m) => ({ id: m.id, nome: m.nome, icone: m.icone, membros: m.membros })), pessoas, minhas };
}

/** Cria (ou altera) uma votação pelo app: da igreja toda (pastores e administração) ou interna de um ministério (líderes). */
export async function appVotSalvar(d: EntradaApp) {
  const { exigirMembro } = await import("./membros");
  const { podeOrganizar, montarESalvar, exigirOrganizador } = await import("./votacao-gestao");
  const { listarVotacoes } = await import("./votacao");
  const eu = await exigirMembro();
  const p = await podeOrganizar(eu.id);
  const existente = d.id ? (await listarVotacoes()).find((x) => x.id === d.id) : undefined;
  if (existente) await exigirOrganizador(existente, eu.id);
  const grupo = existente ? (existente.escopo?.tipo === "ministerio" ? existente.escopo.ministerioId : "igreja") : d.grupo;
  let escopo: import("@/lib/votacao").Escopo;
  let membros = d.membros ?? [];
  let externo = d.externo;
  if (grupo === "igreja") {
    if (!p.igreja) throw new Error("Votações da igreja toda são abertas pelos pastores e pela administração.");
    escopo = { tipo: "igreja" };
  } else {
    const m = p.ministerios.find((x) => x.id === grupo);
    if (!m) throw new Error("Você só pode abrir votações nos ministérios que lidera.");
    escopo = { tipo: "ministerio", ministerioId: m.id, nome: m.nome };
    membros = membros.filter((x) => m.membros.includes(x));
    externo = null; // votação interna: só a equipe, pelo app
  }
  const v = await montarESalvar({ ...d, membros, externo }, { nome: eu.nome, membroId: eu.id }, { escopo, organizadorId: eu.id });
  return { id: v.id };
}

/** Acompanhar uma votação que a pessoa organiza: participação, apuração, link e senha. */
export async function appVotGestao(d: { id: string }) {
  const { exigirMembro } = await import("./membros");
  const { exigirOrganizador, mensagemExterna } = await import("./votacao-gestao");
  const { listarVotacoes } = await import("./votacao");
  const { SITE_URL } = await import("@/lib/boletim-web");
  const eu = await exigirMembro();
  const v = (await listarVotacoes()).find((x) => x.id === d?.id);
  if (!v) throw new Error("Votação não encontrada.");
  await exigirOrganizador(v, eu.id);
  const r = await resultadoDe(v);
  const sit = situacaoDa(v);
  const oculto = v.sigilo === "secreta" && sit !== "encerrada";
  const votou = new Map(r.presenca.map((x) => [x.eleitorId, x.em]));
  return {
    id: v.id, titulo: v.titulo, descricao: v.descricao, situacao: sit, inicio: v.inicio, fim: v.encerradaEm ?? v.fim, prazo: v.fim, sigilo: v.sigilo, tipo: v.tipo,
    grupo: v.escopo?.tipo === "ministerio" ? v.escopo.nome : "Igreja toda", quorum: v.quorum, quorumAtingido: r.quorumAtingido,
    votaram: r.votaram, esperados: r.totalEleitores, oculto,
    contagem: oculto ? [] : r.contagem, nominal: oculto ? [] : (r.nominal ?? []),
    eleitores: v.eleitores.map((e) => ({ id: e.id, nome: e.nome, origem: e.origem === "link" ? "link" : e.membroId ? "app" : "pessoal", noRol: e.identificacao?.noRol ?? null, votouEm: votou.get(e.id) ?? null }))
      .sort((a, b) => Number(!!b.votouEm) - Number(!!a.votouEm) || a.nome.localeCompare(b.nome, "pt-BR")),
    externo: v.externo ? { link: `${SITE_URL}/votar/${v.externo.token}`, senha: v.externo.senha, vagas: v.externo.vagas, usadas: v.eleitores.filter((e) => e.origem === "link").length, mensagem: mensagemExterna(v, SITE_URL) } : null,
    historico: [...v.historico].reverse().slice(0, 20),
  };
}

/** Liberar, encerrar, reabrir ou excluir pelo app (quem organiza). Excluir só sem votos (ou pela administração). */
export async function appVotAcao(d: { id: string; acao: "abrir" | "encerrar" | "reabrir" | "excluir" }) {
  const { exigirMembro } = await import("./membros");
  const { exigirOrganizador } = await import("./votacao-gestao");
  const { listarVotacoes, salvarVotacoes, apagarVotos, votosDa } = await import("./votacao");
  const { ehAdminApp } = await import("./escalas");
  const { registrar } = await import("./armazem");
  const eu = await exigirMembro();
  const todas = await listarVotacoes();
  const v = todas.find((x) => x.id === d?.id);
  if (!v) throw new Error("Votação não encontrada.");
  await exigirOrganizador(v, eu.id);
  const agora = new Date().toISOString();
  if (d.acao === "excluir") {
    if ((await votosDa(v.id)).presenca.length && !(await ehAdminApp(eu.id))) throw new Error("Esta votação já tem votos: encerre em vez de excluir.");
    await apagarVotos(v.id);
    await salvarVotacoes(todas.filter((x) => x.id !== v.id));
    await registrar(`[app] ${eu.nome}`, "Excluiu votação", v.titulo);
    return { ok: true };
  }
  if (d.acao === "abrir") { v.rascunho = false; if (new Date(v.inicio) > new Date()) v.inicio = agora; v.historico.push({ em: agora, autor: eu.nome, acao: "Abriu a votação" }); }
  if (d.acao === "encerrar") { v.encerradaEm = agora; v.encerradaPor = eu.nome; v.historico.push({ em: agora, autor: eu.nome, acao: "Encerrou a votação" }); }
  if (d.acao === "reabrir") {
    if (new Date(v.fim) <= new Date()) throw new Error("O prazo já terminou. Não é possível reabrir.");
    delete v.encerradaEm; delete v.encerradaPor; v.historico.push({ em: agora, autor: eu.nome, acao: "Reabriu a votação" });
  }
  await salvarVotacoes(todas);
  await registrar(`[app] ${eu.nome}`, `Votação: ${d.acao}`, v.titulo);
  return { ok: true };
}
