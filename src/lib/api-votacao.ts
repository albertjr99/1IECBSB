import { createServerFn } from "@tanstack/react-start";
import { opcoesDa, situacaoDa, totalEsperado, type Resultado, type Votacao } from "./votacao";
import type { EntradaVotacao } from "../server/votacao-gestao";

export async function resultadoDe(v: Votacao): Promise<Resultado> {
  const { votosDa } = await import("../server/votacao");
  const { presenca, cedulas } = await votosDa(v.id);
  const opcoes = opcoesDa(v);
  const contagem = opcoes.map((o) => ({ id: o.id, texto: o.texto, votos: cedulas.filter((c) => c.opcao === o.id).length }));
  const nomes = new Map(v.eleitores.map((e) => [e.id, e.nome]));
  const r: Resultado = {
    totalEleitores: totalEsperado(v),
    votaram: presenca.length,
    quorumAtingido: presenca.length >= (v.quorum || 0),
    contagem,
    presenca,
  };
  if (v.sigilo !== "secreta") {
    r.nominal = cedulas
      .filter((c) => c.eleitorId)
      .map((c) => ({ nome: nomes.get(c.eleitorId!) ?? "—", opcao: opcoes.find((o) => o.id === c.opcao)?.texto ?? c.opcao, em: c.em ?? "" }))
      .sort((a, b) => a.nome.localeCompare(b.nome));
  }
  return r;
}

/** Encerra sozinha quando todos votaram (se configurado). */
async function talvezEncerrar(v: Votacao) {
  if (!v.encerrarQuandoTodosVotarem || v.encerradaEm) return;
  const { votosDa, listarVotacoes, salvarVotacoes } = await import("../server/votacao");
  const { presenca } = await votosDa(v.id);
  if (presenca.length < totalEsperado(v)) return;
  const todas = await listarVotacoes();
  const alvo = todas.find((x) => x.id === v.id);
  if (!alvo || alvo.encerradaEm) return;
  alvo.encerradaEm = new Date().toISOString();
  alvo.encerradaPor = "Sistema";
  alvo.historico.push({ em: alvo.encerradaEm, autor: "Sistema", acao: "Encerrada automaticamente: todos votaram" });
  await salvarVotacoes(todas);
}

// ─── Painel ─────────────────────────────────────────────────────────────────

export const listarVotacoesPainel = createServerFn({ method: "GET" }).handler(async () => {
  const { exigirAcesso } = await import("../server/auth");
  const { listarVotacoes, votosDa } = await import("../server/votacao");
  await exigirAcesso("deliberacao");
  const l = await listarVotacoes();
  return Promise.all(
    l.map(async (v) => ({ ...v, votaram: (await votosDa(v.id)).presenca.length })),
  ).then((x) => x.sort((a, b) => b.criadaEm.localeCompare(a.criadaEm)));
});

export const obterVotacaoPainel = createServerFn({ method: "GET" })
  .validator((d: { id: string }) => d)
  .handler(async ({ data }) => {
    const { exigirAcesso } = await import("../server/auth");
    const { listarVotacoes } = await import("../server/votacao");
    await exigirAcesso("deliberacao");
    const v = (await listarVotacoes()).find((x) => x.id === data.id);
    if (!v) throw new Error("Votação não encontrada.");
    const resultado = await resultadoDe(v);
    // Voto secreto: a contagem só aparece depois de encerrada — antes, somada à
    // lista de quem já votou, ela permitiria deduzir o voto de cada pessoa.
    const ocultar = v.sigilo === "secreta" && situacaoDa(v) !== "encerrada";
    const { mensagemExterna } = await import("../server/votacao-gestao");
    const { SITE_URL } = await import("./boletim-web");
    return { mensagem: mensagemExterna(v, SITE_URL), votacao: v, resultado: ocultar ? { ...resultado, contagem: resultado.contagem.map((c) => ({ ...c, votos: 0 })), oculto: true } : { ...resultado, oculto: false } };
  });

export const salvarVotacao = createServerFn({ method: "POST" })
  .validator((d: EntradaVotacao) => d)
  .handler(async ({ data }) => {
    const { exigirAcesso } = await import("../server/auth");
    const { montarESalvar } = await import("../server/votacao-gestao");
    const s = await exigirAcesso("deliberacao");
    const v = await montarESalvar(data, { nome: s.nome }, data.id ? {} : { escopo: { tipo: "igreja" } });
    return { id: v.id };
  });

export const acaoVotacao = createServerFn({ method: "POST" })
  .validator((d: { id: string; acao: "abrir" | "encerrar" | "reabrir" | "excluir" }) => d)
  .handler(async ({ data }) => {
    const { exigirAcesso } = await import("../server/auth");
    const { listarVotacoes, salvarVotacoes, apagarVotos } = await import("../server/votacao");
    const { registrar } = await import("../server/armazem");
    const s = await exigirAcesso("deliberacao");
    const todas = await listarVotacoes();
    const v = todas.find((x) => x.id === data.id);
    if (!v) throw new Error("Votação não encontrada.");
    const agora = new Date().toISOString();
    if (data.acao === "excluir") {
      if (s.papel !== "admin") throw new Error("Apenas administradores podem excluir votações.");
      await apagarVotos(v.id);
      await salvarVotacoes(todas.filter((x) => x.id !== v.id));
      await registrar(s.nome, "Excluiu votação", v.titulo);
      return { ok: true };
    }
    if (data.acao === "abrir") {
      v.rascunho = false;
      if (new Date(v.inicio) > new Date()) v.inicio = agora;
      if (!v.eleitores.length) throw new Error("Inclua ao menos um votante.");
      v.historico.push({ em: agora, autor: s.nome, acao: "Abriu a votação" });
    }
    if (data.acao === "encerrar") {
      v.encerradaEm = agora;
      v.encerradaPor = s.nome;
      v.historico.push({ em: agora, autor: s.nome, acao: "Encerrou a votação" });
    }
    if (data.acao === "reabrir") {
      delete v.encerradaEm;
      delete v.encerradaPor;
      if (new Date(v.fim) <= new Date()) throw new Error("O prazo já terminou. Altere a data de término para reabrir.");
      v.historico.push({ em: agora, autor: s.nome, acao: "Reabriu a votação" });
    }
    await salvarVotacoes(todas);
    await registrar(s.nome, `Votação: ${data.acao}`, v.titulo);
    return { ok: true };
  });

// ─── Cédula (link individual) ───────────────────────────────────────────────

/** Cédula pelo token individual (site e app). */
export async function cedulaPorToken(token: string) {
  const { acharPorToken, jaVotou } = await import("../server/votacao");
  const r = await acharPorToken(token);
  if (!r) return { encontrada: false as const };
  const { v, e } = r;
  const situacao = situacaoDa(v);
  return {
    encontrada: true as const,
    externo: false as const,
    pessoalDoLink: e.origem === "link",
    titulo: v.titulo,
    descricao: v.descricao,
    sigilo: v.sigilo,
    inicio: v.inicio,
    fim: v.encerradaEm ?? v.fim,
    situacao,
    eleitor: e.nome,
    opcoes: opcoesDa(v),
    jaVotou: await jaVotou(v.id, e.id),
    resultado: situacao === "encerrada" ? await resultadoDe(v).then(({ nominal: _n, presenca: _p, ...r }) => r) : null,
  };
}

export async function votarPorToken(token: string, opcao: string) {
  const { acharPorToken, registrarVoto } = await import("../server/votacao");
  const r = await acharPorToken(token);
  if (!r) return { ok: false as const, erro: "Link inválido." };
  const { v, e } = r;
  const sit = situacaoDa(v);
  if (sit === "agendada") return { ok: false as const, erro: "A votação ainda não começou." };
  if (sit !== "em_andamento") return { ok: false as const, erro: "Esta votação está encerrada." };
  if (!opcoesDa(v).some((o) => o.id === opcao)) return { ok: false as const, erro: "Opção inválida." };
  const res = await registrarVoto(v, e.id, opcao);
  if (res.ok) await talvezEncerrar(v);
  return res;
}

export const abrirCedula = createServerFn({ method: "GET" })
  .validator((d: { token: string }) => {
    if (!d?.token || d.token.length < 10 || d.token.length > 80) throw new Error("Link inválido.");
    return d;
  })
  .handler(async ({ data }) => {
    const r = await cedulaPorToken(data.token);
    if (r.encontrada) return r;
    // link da votação (quem não usa o app): pede senha e identificação
    const { capaDoLink } = await import("../server/votacao-gestao");
    const capa = await capaDoLink(data.token);
    return capa ? { encontrada: true as const, externo: true as const, ...capa } : { encontrada: false as const };
  });

/** Quem entra pelo link da votação: senha + identificação → link pessoal de voto. */
export const identificarVotante = createServerFn({ method: "POST" })
  .validator((d: { token: string; senha: string; nome: string; celular: string }) => d)
  .handler(async ({ data }) => {
    const { identificarPeloLink } = await import("../server/votacao-gestao");
    return identificarPeloLink(data);
  });

export const votar = createServerFn({ method: "POST" })
  .validator((d: { token: string; opcao: string }) => {
    if (!d?.token || !d.opcao) throw new Error("Escolha uma opção.");
    return d;
  })
  .handler(({ data }) => votarPorToken(data.token, data.opcao));

/** Membros ativos do app e os ministérios, para escolher quem vota (votam logados, pelo app). */
export const membrosParaVotar = createServerFn({ method: "GET" }).handler(async () => {
  const { exigirAcesso } = await import("../server/auth");
  const { lerMembros } = await import("../server/membros");
  const { lerMinisterios } = await import("../server/escalas");
  await exigirAcesso("deliberacao");
  const pessoas = (await lerMembros()).filter((m) => m.situacao === "ativo").map((m) => ({ id: m.id, nome: m.nome })).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  const ministerios = (await lerMinisterios()).filter((m) => !m.exemplo && m.membros.length).map((m) => ({ id: m.id, nome: m.nome, membros: m.membros.map((x) => x.membroId) })).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  return { pessoas, ministerios };
});

