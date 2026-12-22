/**
 * Votação online: montar e salvar (painel e app), quem pode organizar pelo
 * app, e a participação de quem não usa o app (link da votação + senha).
 *
 * Votantes: membros do aplicativo (votam logados) e, se ligado, quem entra
 * pelo link com a senha. Quem entra pelo link se identifica (nome e celular);
 * o servidor procura a pessoa no rol de membros: achando, ela vota como ela
 * mesma (e não consegue votar de novo pelo app); não achando, entra como
 * participante identificado. Cada pessoa vota uma vez só, e o link tem um
 * número de vagas definido por quem organiza.
 */
import { randomInt, timingSafeEqual } from "node:crypto";
import { opcoesDa, situacaoDa, type Escopo, type Opcao, type Sigilo, type TipoVotacao, type Votacao } from "@/lib/votacao";

export type EntradaVotacao = {
  id?: string;
  titulo: string;
  descricao: string;
  tipo: TipoVotacao;
  opcoes: Opcao[];
  sigilo: Sigilo;
  inicio: string;
  fim: string;
  quorum: number;
  encerrarQuandoTodosVotarem: boolean;
  rascunho: boolean;
  /** membros do app que votam */
  membros: string[];
  /** participação pelo link (com senha) para quem não usa o app */
  externo: { ativo: boolean; vagas: number } | null;
  /** votantes antigos (de antes do app) que continuam na lista */
  manterAntigos?: string[];
};

// gravações em fila: duas pessoas entrando pelo link ao mesmo tempo não se atropelam
let fila: Promise<unknown> = Promise.resolve();
function emFila<T>(fn: () => Promise<T>): Promise<T> {
  const r = fila.then(fn, fn);
  fila = r.catch(() => {});
  return r;
}

const soDigitos = (t: string) => (t ?? "").replace(/\D/g, "");
const normal = (t: string) => (t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
/** Mesmo celular: compara os 8 últimos dígitos (com ou sem DDD, com ou sem o 9). */
const mesmoCelular = (a: string, b: string) => { const x = soDigitos(a), y = soDigitos(b); return x.length >= 8 && y.length >= 8 && x.slice(-8) === y.slice(-8); };
const novaSenha = () => String(randomInt(0, 1_000_000)).padStart(6, "0");

function validar(d: EntradaVotacao) {
  if (!d.titulo?.trim()) throw new Error("Dê um título à votação.");
  if (!d.inicio || !d.fim || new Date(d.fim) <= new Date(d.inicio)) throw new Error("O término precisa ser depois do início.");
  if (d.tipo === "personalizada" && (d.opcoes ?? []).filter((o) => o.texto.trim()).length < 2) throw new Error("Cadastre ao menos duas opções.");
  if (d.externo?.ativo && !(d.externo.vagas >= 1 && d.externo.vagas <= 2000)) throw new Error("Diga quantas pessoas podem votar pelo link (de 1 a 2000).");
}

/** Cria ou altera a votação. `autor` assina o histórico; `organizadorId` só quando vem do app. */
export async function montarESalvar(d: EntradaVotacao, autor: { nome: string; membroId?: string }, extra: { escopo?: Escopo; organizadorId?: string } = {}) {
  validar(d);
  return emFila(async () => {
    const { listarVotacoes, salvarVotacoes, novoToken, votosDa } = await import("./votacao");
    const { lerMembros } = await import("./membros");
    const { registrar } = await import("./armazem");
    const todas = await listarVotacoes();
    const existente = d.id ? todas.find((x) => x.id === d.id) : undefined;
    if (d.id && !existente) throw new Error("Votação não encontrada.");
    const presenca = existente ? (await votosDa(existente.id)).presenca : [];
    const votou = new Set(presenca.map((p) => p.eleitorId));
    if (existente && presenca.length && (existente.tipo !== d.tipo || existente.sigilo !== d.sigilo || JSON.stringify(opcoesDa(existente)) !== JSON.stringify(opcoesDa(d)))) {
      throw new Error("Esta votação já recebeu votos: não é possível mudar o tipo, as opções ou o sigilo.");
    }
    const membros = new Map((await lerMembros()).filter((m) => m.situacao === "ativo").map((m) => [m.id, m]));
    const antigos = existente?.eleitores ?? [];
    const pedidos = [...new Set(d.membros ?? [])].filter((id) => membros.has(id));
    // quem entrou pelo link fica; quem já votou também (não dá para tirar um voto dado)
    const eleitores = antigos.filter((e) => e.origem === "link" || votou.has(e.id) || (!e.membroId && d.manterAntigos?.includes(e.id)));
    for (const id of pedidos) {
      if (eleitores.some((e) => e.membroId === id)) continue;
      const a = antigos.find((e) => e.membroId === id);
      eleitores.push(a ?? { id: `e${Math.random().toString(36).slice(2, 10)}`, nome: membros.get(id)!.nome, contato: "", token: novoToken(), membroId: id, origem: "app" });
    }
    // externo: mantém link e senha já enviados
    const doLink = eleitores.filter((e) => e.origem === "link").length;
    let externo = existente?.externo;
    if (d.externo?.ativo) {
      const vagas = Math.max(Math.round(d.externo.vagas), doLink);
      externo = externo ? { ...externo, vagas } : { token: novoToken(), senha: novaSenha(), vagas };
    } else if (externo) {
      if (doLink) throw new Error(`${doLink} ${doLink === 1 ? "pessoa já entrou" : "pessoas já entraram"} pelo link: não é possível desligar o link.`);
      externo = undefined;
    }
    if (!d.rascunho && !eleitores.length && !externo) throw new Error("Escolha quem vota: membros do app e/ou participação pelo link.");
    const agora = new Date().toISOString();
    const v: Votacao = {
      id: existente?.id ?? `vt${Date.now().toString(36)}`,
      titulo: d.titulo.trim().slice(0, 160),
      descricao: (d.descricao ?? "").trim().slice(0, 4000),
      tipo: d.tipo,
      opcoes: d.tipo === "personalizada" ? d.opcoes.filter((o) => o.texto.trim()).map((o, i) => ({ id: o.id || `o${i + 1}`, texto: o.texto.trim().slice(0, 120) })) : [],
      sigilo: d.sigilo,
      inicio: d.inicio,
      fim: d.fim,
      quorum: Math.max(0, Math.round(Number(d.quorum) || 0)),
      encerrarQuandoTodosVotarem: !!d.encerrarQuandoTodosVotarem,
      eleitores,
      ...(externo ? { externo } : {}),
      ...((extra.escopo ?? existente?.escopo) ? { escopo: extra.escopo ?? existente!.escopo } : {}),
      ...((extra.organizadorId ?? existente?.organizadorId) ? { organizadorId: existente?.organizadorId ?? extra.organizadorId } : {}),
      rascunho: !!d.rascunho,
      ...(existente?.encerradaEm ? { encerradaEm: existente.encerradaEm, encerradaPor: existente.encerradaPor } : {}),
      criadaPor: existente?.criadaPor ?? autor.nome,
      criadaEm: existente?.criadaEm ?? agora,
      historico: [...(existente?.historico ?? []), { em: agora, autor: autor.nome, acao: existente ? "Alterou a votação" : "Criou a votação" }],
    };
    await salvarVotacoes([v, ...todas.filter((x) => x.id !== v.id)]);
    await registrar(autor.membroId ? `[app] ${autor.nome}` : autor.nome, existente ? "Alterou votação" : "Criou votação", v.titulo).catch(() => {});
    const doApp = v.eleitores.flatMap((e) => (e.membroId ? [e.membroId] : []));
    if (!v.rascunho && doApp.length) {
      const { avisarUmaVez } = await import("./push");
      await avisarUmaVez(`votacao:${v.id}`, doApp, { titulo: v.escopo?.tipo === "ministerio" ? `Votação · ${v.escopo.nome}` : "Nova votação", texto: `${v.titulo}. Abra o aplicativo para votar.`, dados: { tela: "votacao" } }).catch(() => {});
    }
    return v;
  });
}

// ─── Quem organiza pelo app ─────────────────────────────────────────────────

/** Pastores e administração: votações da igreja toda. Líderes: internas do ministério. */
export async function podeOrganizar(membroId: string) {
  const { ehAdminApp, lerMinisterios, ehLider } = await import("./escalas");
  const { lerPastoresGabinete } = await import("./gabinete");
  const admin = await ehAdminApp(membroId);
  const pastor = (await lerPastoresGabinete().catch(() => [])).some((p) => p.membroId === membroId);
  const ms = (await lerMinisterios()).filter((m) => !m.exemplo && (admin || ehLider(m, membroId)));
  return { igreja: admin || pastor, admin, ministerios: ms.map((m) => ({ id: m.id, nome: m.nome, icone: m.icone, membros: m.membros.map((x) => x.membroId) })) };
}

/** Organizador da votação no app (ou administração). */
export async function exigirOrganizador(v: Votacao, membroId: string) {
  if (v.organizadorId === membroId) return;
  const { ehAdminApp } = await import("./escalas");
  if (await ehAdminApp(membroId)) return;
  throw new Error("Só quem organiza esta votação pode ver a apuração e fazer mudanças.");
}

/** Mensagem padrão para quem participa pelo link. */
export function mensagemExterna(v: Votacao, base: string) {
  if (!v.externo) return "";
  const fim = new Date(v.encerradaEm ?? v.fim).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }).replace(",", " às");
  return [
    `*Votação: ${v.titulo}*`,
    "Primeira Igreja Evangélica Congregacional de Brasília",
    "",
    "Você está convidado(a) a votar. Abra o link, digite a senha e identifique-se com seu nome e celular:",
    `${base}/votar/${v.externo.token}`,
    `Senha: *${v.externo.senha}*`,
    "",
    `Prazo: até ${fim}.`,
    v.sigilo === "secreta" ? "O voto é secreto: sua identificação serve só para garantir um voto por pessoa." : v.sigilo === "presidencia" ? "Seu voto só é visto pela presidência da votação." : "Votação aberta: os votos aparecem com o nome de quem votou.",
    "Quem usa o aplicativo da igreja também pode votar direto por ele.",
  ].join("\n");
}

// ─── Entrada pelo link ──────────────────────────────────────────────────────

export async function acharPorLink(token: string) {
  const { listarVotacoes } = await import("./votacao");
  if (!token || token.length < 10) return null;
  return (await listarVotacoes()).find((v) => v.externo?.token === token) ?? null;
}

/** O que a página do link mostra antes da identificação. */
export async function capaDoLink(token: string) {
  const v = await acharPorLink(token);
  if (!v || v.rascunho) return null;
  const usadas = v.eleitores.filter((e) => e.origem === "link").length;
  return {
    titulo: v.titulo, descricao: v.descricao, sigilo: v.sigilo, inicio: v.inicio, fim: v.encerradaEm ?? v.fim,
    situacao: situacaoDa(v), vagasRestantes: Math.max(0, (v.externo?.vagas ?? 0) - usadas),
    grupo: v.escopo?.tipo === "ministerio" ? v.escopo.nome : null,
  };
}

const erros = new Map<string, { n: number; desde: number }>();
function contarErro(token: string) {
  const agora = Date.now();
  const e = erros.get(token);
  if (!e || agora - e.desde > 15 * 60_000) erros.set(token, { n: 1, desde: agora });
  else e.n++;
}
const bloqueado = (token: string) => { const e = erros.get(token); return !!e && Date.now() - e.desde < 15 * 60_000 && e.n >= 25; };

/**
 * Identificação de quem entra pelo link: confere a senha, procura no rol e
 * devolve o link pessoal de voto (o mesmo, se a pessoa já tinha entrado).
 */
export async function identificarPeloLink(d: { token: string; senha: string; nome: string; celular: string }) {
  if (bloqueado(d.token)) throw new Error("Muitas tentativas com a senha errada. Espere 15 minutos e tente de novo.");
  const nome = (d.nome ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
  const celular = soDigitos(d.celular).slice(0, 13);
  return emFila(async () => {
    const { listarVotacoes, salvarVotacoes, novoToken, jaVotou } = await import("./votacao");
    const todas = await listarVotacoes();
    const v = todas.find((x) => x.externo?.token === d.token);
    if (!v?.externo || v.rascunho) throw new Error("Este link de votação não existe ou foi removido.");
    const a = Buffer.from(String(d.senha ?? "").replace(/\D/g, "").padEnd(6, "x").slice(0, 12));
    const b = Buffer.from(v.externo.senha.padEnd(6, "x").slice(0, 12));
    if (a.length !== b.length || !timingSafeEqual(a, b)) { contarErro(d.token); throw new Error("Senha incorreta. Confira a senha que veio junto com o link."); }
    if (situacaoDa(v) === "encerrada") throw new Error("Esta votação já foi encerrada.");
    if (nome.length < 5 || !nome.includes(" ")) throw new Error("Escreva seu nome completo.");
    if (celular.length < 10) throw new Error("Escreva seu celular com DDD.");
    // procura no rol de membros: pelo celular ou pelo nome completo
    const { lerMembros } = await import("./membros");
    const ativos = (await lerMembros()).filter((m) => m.situacao === "ativo");
    // celular + primeiro nome batem: é a pessoa; só o nome completo: é do rol, mas não usa o lugar de quem vota pelo app
    const primeiro = (t: string) => normal(t).split(" ")[0];
    const porCel = ativos.filter((m) => m.celular && mesmoCelular(m.celular, celular) && primeiro(m.nome) === primeiro(nome));
    const porNome = ativos.filter((m) => normal(m.nome) === normal(nome));
    const membro = porCel.length === 1 ? porCel[0] : porNome.length === 1 ? porNome[0] : undefined;
    const confirmado = !!membro && porCel.length === 1;
    const agora = new Date().toISOString();
    let e = membro ? v.eleitores.find((x) => x.membroId === membro.id) : v.eleitores.find((x) => x.origem === "link" && !x.membroId && x.identificacao && mesmoCelular(x.identificacao.celular, celular));
    if (membro && e && e.origem !== "link" && !confirmado) throw new Error(`${membro.nome.split(" ")[0]}, você está na lista de quem vota pelo aplicativo. Vote pelo app da igreja (ou use o celular cadastrado no rol).`);
    if (e && (await jaVotou(v.id, e.id))) throw new Error(membro ? `${membro.nome.split(" ")[0]}, o seu voto já foi registrado${e.origem === "link" ? "" : " pelo aplicativo"}.` : "Já há um voto registrado com este celular.");
    if (!e) {
      const usadas = v.eleitores.filter((x) => x.origem === "link").length;
      if (usadas >= v.externo.vagas) throw new Error("As vagas para votar pelo link já foram preenchidas. Fale com quem organiza a votação.");
      e = { id: `e${Math.random().toString(36).slice(2, 10)}`, nome: membro?.nome ?? nome, contato: celular, token: novoToken(), origem: "link", identificacao: { celular, noRol: !!membro, em: agora }, ...(membro ? { membroId: membro.id } : {}) };
      v.eleitores.push(e);
      v.historico.push({ em: agora, autor: e.nome, acao: membro ? "Entrou pelo link (encontrado no rol de membros)" : "Entrou pelo link (identificou-se; não está no rol)" });
      await salvarVotacoes(todas);
    }
    return { token: e.token, nome: e.nome, noRol: !!membro };
  });
}
