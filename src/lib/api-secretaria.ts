/**
 * Secretaria — funções de servidor.
 *
 * Painel (área "secretaria"): fichas, aniversariantes, certidões do
 * Departamento Infantil e o calendário do próximo ano.
 * App (líderes): calendário e pedidos de datas; certidões da equipe infantil.
 */
import { createServerFn } from "@tanstack/react-start";
import type { Certidao, EstadoCivil, Ficha, PedidoAgenda, TipoAdmissao, TipoCertidao, TipoEvento } from "./secretaria";
import { DIRETORIA_ROTULO } from "./secretaria";

export type PessoaVista = {
  id: string; nome: string; celular: string; email: string; nascimento: string; foto?: string;
  situacaoApp: "pendente" | "ativo" | "inativo"; usaApp: boolean; exemplo?: boolean; ficha?: Ficha;
};

const diaHoje = async () => (await import("./datas")).diaBrasilia();

async function fotos() {
  const { versaoDaFoto } = await import("../server/fotos-membros");
  return (foto?: string) => (foto ? versaoDaFoto(foto) : undefined);
}

// ─── Painel: tudo de uma vez ────────────────────────────────────────────────

/** Tudo o que a área da Secretaria mostra (usado pelo painel e pelos relatórios em PDF). */
async function dadosSecretaria(eu: { nome: string; papel: string }) {
  const { lerMembros } = await import("../server/membros");
  const { lerMinisterios } = await import("../server/escalas");
  const { lerFichas, lerCertidoes, lerAgenda } = await import("../server/secretaria");
  const { exigeCertidao } = await import("./secretaria");
  const s = eu;
  const versao = await fotos();
  const fichas = new Map((await lerFichas()).map((f) => [f.membroId, f]));
  const membros = await lerMembros();
  const pessoas: PessoaVista[] = membros.map((m) => ({
    id: m.id, nome: m.nome, celular: m.celular, email: m.email, nascimento: m.nascimento, foto: versao(m.foto),
    situacaoApp: m.situacao, usaApp: Boolean(m.hash), exemplo: m.exemplo, ficha: fichas.get(m.id),
  })).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  const ministerios = (await lerMinisterios()).map((m) => ({
    id: m.id, nome: m.nome, icone: m.icone, exige: exigeCertidao(m),
    membros: m.membros.map((x) => ({ membroId: x.membroId, lider: Boolean(x.lider), funcoes: x.funcoes.map((f) => m.funcoes.find((y) => y.id === f)?.nome).filter(Boolean) as string[] })),
  }));
  return {
    hoje: await diaHoje(),
    pessoas,
    ministerios,
    certidoes: await lerCertidoes(),
    agenda: await lerAgenda(),
    eu: { nome: s.nome, papel: s.papel },
  };
}

export const secDados = createServerFn({ method: "GET" }).handler(async () => {
  const { exigirAcesso } = await import("../server/auth");
  const s = await exigirAcesso("secretaria");
  // sobras dos antigos dados de exemplo saem uma vez (a igreja já usa com pessoas reais)
  const { removerSobrasDeExemplo } = await import("../server/exemplos-sobras");
  await removerSobrasDeExemplo().catch(() => null);
  return dadosSecretaria(s);
});

/** Quantos alertas a secretaria tem agora (para o selo do menu). */
export const secAlertas = createServerFn({ method: "GET" }).handler(async () => {
  const { exigirAcesso } = await import("../server/auth");
  const { lerMinisterios } = await import("../server/escalas");
  const { lerCertidoes, lerAgenda } = await import("../server/secretaria");
  const { exigeCertidao, situacaoCertidoes } = await import("./secretaria");
  await exigirAcesso("secretaria");
  const hoje = await diaHoje();
  const certs = await lerCertidoes();
  const ids = new Set((await lerMinisterios()).filter(exigeCertidao).flatMap((m) => m.membros.map((x) => x.membroId)));
  const certidoes = [...ids].filter((id) => situacaoCertidoes(certs, id, hoje).geral !== "valida").length;
  const pedidos = (await lerAgenda()).pedidos.filter((p) => p.situacao === "pendente").length;
  const { lerFichas } = await import("../server/secretaria");
  const { faltaIngresso } = await import("./secretaria");
  const todas = await lerFichas();
  const fichas = todas.filter((f) => f.recebidaPeloLink && !f.vistaEm).length;
  const ingresso = todas.filter((f) => faltaIngresso(f)).length;
  return { certidoes, pedidos, fichas, ingresso, total: certidoes + pedidos + Math.max(fichas, ingresso) };
});

// ─── Fichas ─────────────────────────────────────────────────────────────────

export type FichaEntrada = {
  membroId?: string;
  basico: { nome: string; celular: string; email: string; nascimento: string };
  ficha: Omit<Ficha, "membroId" | "numero" | "atualizadoEm" | "atualizadoPor" | "parabens" | "exemplo" | "ingressoConferido"> & { numero?: number };
};

const limpa = (t: string | undefined, max = 120) => (t ?? "").trim().slice(0, max) || undefined;
const dataOk = (t?: string) => (t && /^\d{4}-\d{2}-\d{2}$/.test(t) ? t : undefined);

/** Grava a ficha (e os dados básicos e a foto da pessoa). Pessoa nova vira membro ativo, ainda sem senha. */
async function aplicarFicha(data: FichaEntrada & { foto?: string | null }, autor: string, opcoes: { pelo?: "link" } = {}) {
    const { registrar } = await import("../server/armazem");
    const { lerMembros, gravarMembros, novoId } = await import("../server/membros");
    const { lerFichas, gravarFichas } = await import("../server/secretaria");
    const { PREFS_PADRAO } = await import("./membros");
    const membros = await lerMembros();
    const s = { nome: autor };
    const agora = new Date().toISOString();
    let m = data.membroId ? membros.find((x) => x.id === data.membroId) : undefined;
    if (data.membroId && !m) throw new Error("Cadastro não encontrado.");
    const b = data.basico;
    if (!m) {
      // pessoa só da secretaria (ainda sem o app): entra como membro ativo, sem senha
      m = { id: novoId(), nome: "", celular: "", email: "", nascimento: "", situacao: "ativo", hash: "", trocarSenha: true, criadoEm: agora, aprovadoEm: agora, aprovadoPor: s.nome, prefs: { ...PREFS_PADRAO }, favoritos: { versos: [], hinos: [] } };
      membros.push(m);
    }
    Object.assign(m, { nome: b.nome.trim().slice(0, 80), celular: (b.celular ?? "").trim().slice(0, 30), email: (b.email ?? "").trim().toLowerCase().slice(0, 120), nascimento: b.nascimento });
    // a foto é uma só: a do app, do painel e da ficha
    if (data.foto !== undefined) { if (data.foto) m.foto = data.foto; else delete m.foto; }
    await gravarMembros(membros);

    const fichas = await lerFichas();
    const atual = fichas.find((f) => f.membroId === m!.id);
    const f = data.ficha;
    const numero = atual?.numero ?? (f.numero && !fichas.some((x) => x.numero === f.numero) ? f.numero : Math.max(0, ...fichas.map((x) => x.numero)) + 1);
    const nova: Ficha = {
      membroId: m.id, numero,
      vinculo: f.vinculo, congregaEm: limpa(f.congregaEm, 80) ?? "Sede", sexo: f.sexo,
      nacionalidade: limpa(f.nacionalidade, 40) ?? "Brasileira", naturalidade: limpa(f.naturalidade, 60) ?? "", ufNatal: limpa(f.ufNatal, 2) ?? "",
      pai: limpa(f.pai, 80), mae: limpa(f.mae, 80),
      endereco: { logradouro: limpa(f.endereco?.logradouro, 120) ?? "", bairro: limpa(f.endereco?.bairro, 60) ?? "", cidade: limpa(f.endereco?.cidade, 60) ?? "", uf: limpa(f.endereco?.uf, 2) ?? "", cep: limpa(f.endereco?.cep, 10) ?? "" },
      telResidencial: limpa(f.telResidencial, 20), identidade: limpa(f.identidade, 30), cpf: limpa(f.cpf, 14),
      estadoCivil: f.estadoCivil as EstadoCivil, casamento: dataOk(f.casamento),
      conjuge: f.conjuge?.nome?.trim() ? { nome: f.conjuge.nome.trim().slice(0, 80), nascimento: dataOk(f.conjuge.nascimento), celular: limpa(f.conjuge.celular, 30) } : undefined,
      filhos: (f.filhos ?? []).filter((x) => x.nome.trim()).map((x) => ({ nome: x.nome.trim().slice(0, 80), nascimento: dataOk(x.nascimento) })),
      escolaridade: f.escolaridade, area: limpa(f.area, 60), profissao: limpa(f.profissao, 60), localTrabalho: limpa(f.localTrabalho, 80), telTrabalho: limpa(f.telTrabalho, 20),
      procedencia: limpa(f.procedencia, 80),
      admissao: dataOk(f.admissao?.data) && f.admissao?.tipo ? { data: f.admissao.data, tipo: f.admissao.tipo } : undefined,
      batismo: f.batismo && (dataOk(f.batismo.data) || f.batismo.igreja || f.batismo.pastor) ? { data: dataOk(f.batismo.data), igreja: limpa(f.batismo.igreja, 80), pastor: limpa(f.batismo.pastor, 80) } : undefined,
      oficio: f.oficio ?? "membro", consagracao: dataOk(f.consagracao),
      diretoria: f.diretoria && f.diretoria in DIRETORIA_ROTULO ? f.diretoria : undefined,
      ministeriosAntes: limpa(f.ministeriosAntes, 400), interesses: (f.interesses ?? []).slice(0, 20).map((x) => x.slice(0, 40)), observacoes: limpa(f.observacoes, 2000),
      atualizadoEm: agora, atualizadoPor: s.nome, parabens: atual?.parabens,
      // pela secretaria: pôr a data de ingresso (ou salvar como congregado) já resolve a pendência
      ingressoConferido: opcoes.pelo === "link" ? atual?.ingressoConferido : (atual?.ingressoConferido ?? (dataOk(f.admissao?.data) || f.vinculo !== "congregado" ? agora : undefined)),
      ...(opcoes.pelo === "link" ? { recebidaPeloLink: agora } : atual?.recebidaPeloLink ? { recebidaPeloLink: atual.recebidaPeloLink } : {}),
    };
    if (atual) Object.assign(atual, nova); else fichas.push(nova);
    await gravarFichas(fichas);
    await registrar(s.nome, opcoes.pelo === "link" ? "Preencheu a ficha pelo link" : atual ? "Alterou ficha de membro" : "Criou ficha de membro", `Nº ${numero} · ${m.nome}`);
    return { membroId: m.id, numero };
}

const fotoOk = (f?: string | null) => { if (f && (!/^data:image\/(jpeg|png|webp);base64,/.test(f) || f.length > 400_000)) throw new Error("Foto inválida ou grande demais."); };

export const secSalvarFicha = createServerFn({ method: "POST" })
  .validator((d: FichaEntrada & { foto?: string | null }) => {
    fotoOk(d.foto);
    if ((d?.basico?.nome ?? "").trim().length < 3) throw new Error("Informe o nome completo.");
    if (!dataOk(d.basico.nascimento)) throw new Error("Informe a data de nascimento.");
    if (d.ficha.sexo !== "M" && d.ficha.sexo !== "F") throw new Error("Informe o sexo.");
    if ((d.ficha.filhos ?? []).length > 15) throw new Error("Lista de filhos grande demais.");
    return d;
  })
  .handler(async ({ data }) => {
    const { exigirAcesso } = await import("../server/auth");
    const s = await exigirAcesso("secretaria");
    return aplicarFicha(data, s.nome);
  });

/** Data de ingresso na 1ª IEC (vira membro) ou "é congregado(a) mesmo". Só a secretaria. */
export const secIngresso = createServerFn({ method: "POST" })
  .validator((d: { membroId: string; data?: string; tipo?: TipoAdmissao; congregado?: boolean }) => {
    if (!d?.congregado && !dataOk(d?.data)) throw new Error("Escolha a data de ingresso.");
    if (d.data && d.data > new Date().toISOString().slice(0, 10)) throw new Error("A data de ingresso não pode ser no futuro.");
    if (d.tipo && !["batismo", "profissao", "transferencia", "aclamacao", "reconciliacao"].includes(d.tipo)) throw new Error("Forma de ingresso inválida.");
    return d;
  })
  .handler(async ({ data }) => {
    const { exigirAcesso } = await import("../server/auth");
    const { registrar } = await import("../server/armazem");
    const { lerFichas, gravarFichas } = await import("../server/secretaria");
    const { lerMembros } = await import("../server/membros");
    const s = await exigirAcesso("secretaria");
    const fichas = await lerFichas();
    const f = fichas.find((x) => x.membroId === data.membroId);
    if (!f) throw new Error("Esta pessoa ainda não tem ficha.");
    const agora = new Date().toISOString();
    if (data.congregado) { f.vinculo = "congregado"; delete f.admissao; }
    else { f.admissao = { data: data.data!, tipo: data.tipo ?? "batismo" }; if (f.vinculo === "congregado") f.vinculo = "membro"; }
    Object.assign(f, { ingressoConferido: agora, vistaEm: f.vistaEm ?? agora, atualizadoEm: agora, atualizadoPor: s.nome });
    await gravarFichas(fichas);
    const nome = (await lerMembros()).find((m) => m.id === f.membroId)?.nome ?? "";
    await registrar(s.nome, data.congregado ? "Confirmou como congregado(a)" : "Pôs a data de ingresso na 1ª IEC", `Nº ${f.numero} · ${nome}${data.data ? ` · ${data.data.split("-").reverse().join("/")}` : ""}`);
    return { ok: true };
  });

/** Marca que a pessoa (ou o casal) já recebeu os parabéns deste ano. */
export const secParabens = createServerFn({ method: "POST" })
  .validator((d: { membroId: string; meio: string; bodas?: boolean; desfazer?: boolean }) => d)
  .handler(async ({ data }) => {
    const { exigirAcesso } = await import("../server/auth");
    const { lerFichas, gravarFichas } = await import("../server/secretaria");
    const s = await exigirAcesso("secretaria");
    const fichas = await lerFichas();
    const f = fichas.find((x) => x.membroId === data.membroId);
    if (!f) throw new Error("Esta pessoa ainda não tem ficha.");
    const chave = `${(await diaHoje()).slice(0, 4)}${data.bodas ? "-bodas" : ""}`;
    f.parabens = { ...f.parabens };
    if (data.desfazer) delete f.parabens[chave];
    else f.parabens[chave] = { em: new Date().toISOString(), por: s.nome, meio: data.meio.slice(0, 20) };
    await gravarFichas(fichas);
    return { ok: true };
  });

// ─── Certidões ──────────────────────────────────────────────────────────────

type CertidaoEntrada = { membroId: string; tipo: TipoCertidao; emitidaEm: string; validaAte: string; codigo?: string; nome: string; base64: string };

function validarCertidao(d: CertidaoEntrada) {
  if (d?.tipo !== "pf" && d?.tipo !== "pcdf") throw new Error("Escolha o tipo da certidão.");
  if (!dataOk(d.emitidaEm) || !dataOk(d.validaAte)) throw new Error("Informe a data de emissão e a validade.");
  if (d.validaAte < d.emitidaEm) throw new Error("A validade não pode ser antes da emissão.");
  if (!d.base64 || d.base64.length > 6_000_000) throw new Error("Envie o PDF da certidão (até 4 MB).");
  if (!atob(d.base64.slice(0, 12)).startsWith("%PDF")) throw new Error("O arquivo precisa ser um PDF.");
  return d;
}

async function guardarCertidao(d: CertidaoEntrada, quem: string) {
  const { lerCertidoes, gravarCertidoes, gravarArquivoCertidao } = await import("../server/secretaria");
  const { novoId } = await import("../server/membros");
  const c: Certidao = {
    id: novoId("cert"), membroId: d.membroId, tipo: d.tipo, emitidaEm: d.emitidaEm, validaAte: d.validaAte, codigo: limpa(d.codigo, 60),
    arquivoNome: (d.nome || "certidao.pdf").slice(0, 80), arquivoTamanho: Math.round((d.base64.length * 3) / 4), enviadaEm: new Date().toISOString(), enviadaPor: quem,
  };
  await gravarArquivoCertidao(c.id, { tipo: "application/pdf", base64: d.base64 });
  await gravarCertidoes([...(await lerCertidoes()), c]);
  return c;
}

export const secCertidaoEnviar = createServerFn({ method: "POST" })
  .validator(validarCertidao)
  .handler(async ({ data }) => {
    const { exigirAcesso } = await import("../server/auth");
    const { registrar } = await import("../server/armazem");
    const { lerMembros } = await import("../server/membros");
    const s = await exigirAcesso("secretaria");
    const m = (await lerMembros()).find((x) => x.id === data.membroId);
    if (!m) throw new Error("Pessoa não encontrada.");
    const c = await guardarCertidao(data, s.nome);
    await registrar(s.nome, "Recebeu certidão de antecedentes", `${m.nome} · ${data.tipo.toUpperCase()} · válida até ${data.validaAte}`);
    return { id: c.id };
  });

export const secCertidaoExcluir = createServerFn({ method: "POST" })
  .validator((d: { id: string }) => d)
  .handler(async ({ data }) => {
    const { exigirAcesso } = await import("../server/auth");
    const { registrar } = await import("../server/armazem");
    const { lerCertidoes, gravarCertidoes, apagarArquivoCertidao } = await import("../server/secretaria");
    const s = await exigirAcesso("secretaria");
    const l = await lerCertidoes();
    const c = l.find((x) => x.id === data.id);
    if (!c) return { ok: true };
    await gravarCertidoes(l.filter((x) => x.id !== c.id));
    await apagarArquivoCertidao(c.id);
    await registrar(s.nome, "Excluiu certidão de antecedentes", `${c.tipo.toUpperCase()} · ${c.membroId}`);
    return { ok: true };
  });

// ─── Calendário do próximo ano (painel) ─────────────────────────────────────

type EventoEntrada = { id?: string; data: string; dataFim?: string; hora?: string; titulo: string; tipo: TipoEvento; local?: string; bloqueia?: boolean; responsavel?: string; apoio?: string; acao?: string; situacao?: string; obs?: string; inscricoes?: import("./conteudo").InscricoesEvento; descricao?: string };

export const secEventoSalvar = createServerFn({ method: "POST" })
  .validator((d: EventoEntrada) => {
    if (!dataOk(d?.data)) throw new Error("Escolha a data.");
    if ((d.titulo ?? "").trim().length < 3) throw new Error("Dê um nome ao compromisso.");
    if (d.dataFim && (!dataOk(d.dataFim) || d.dataFim < d.data)) throw new Error("A data final precisa ser depois da inicial.");
    return d;
  })
  .handler(async ({ data }) => {
    const { exigirAcesso } = await import("../server/auth");
    const { registrar } = await import("../server/armazem");
    const { lerAgenda, gravarAgenda } = await import("../server/secretaria");
    const { novoId } = await import("../server/membros");
    const s = await exigirAcesso("secretaria");
    const a = await lerAgenda();
    if (!data.data.startsWith(String(a.ano))) throw new Error(`O calendário é de ${a.ano}.`);
    const ins = data.inscricoes;
    const inscricoes = ins ? {
      ativo: Boolean(ins.ativo), vagas: Math.max(0, Math.round(Number(ins.vagas) || 0)), ate: dataOk(ins.ate) ? ins.ate : "",
      valorCentavos: Math.max(0, Math.round(Number(ins.valorCentavos) || 0)), familiares: Boolean(ins.familiares), gratisAte: Math.max(0, Math.round(Number(ins.gratisAte) || 0)),
      ...(Array.isArray(ins.perguntas) ? { perguntas: ins.perguntas.slice(0, 30) } : {}),
    } : undefined;
    const base = { data: data.data, dataFim: data.dataFim && data.dataFim > data.data ? data.dataFim : undefined, hora: limpa(data.hora, 5), titulo: data.titulo.trim().slice(0, 90), tipo: data.tipo, local: limpa(data.local, 80), bloqueia: Boolean(data.bloqueia), responsavel: limpa(data.responsavel, 80), apoio: limpa(data.apoio, 80), acao: limpa(data.acao, 200), situacao: limpa(data.situacao, 30), obs: limpa(data.obs, 600), inscricoes, descricao: limpa(data.descricao, 1200) };
    const e = data.id ? a.eventos.find((x) => x.id === data.id) : undefined;
    if (e) Object.assign(e, base); else a.eventos.push({ id: novoId("ev"), ...base });
    await gravarAgenda(a);
    await registrar(s.nome, e ? "Alterou compromisso do calendário" : "Incluiu compromisso no calendário", `${base.data} · ${base.titulo}`);
    return { ok: true };
  });

export const secEventoExcluir = createServerFn({ method: "POST" })
  .validator((d: { id: string }) => d)
  .handler(async ({ data }) => {
    const { exigirAcesso } = await import("../server/auth");
    const { registrar } = await import("../server/armazem");
    const { lerAgenda, gravarAgenda } = await import("../server/secretaria");
    const s = await exigirAcesso("secretaria");
    const a = await lerAgenda();
    const e = a.eventos.find((x) => x.id === data.id);
    if (!e) return { ok: true };
    a.eventos = a.eventos.filter((x) => x.id !== e.id);
    // evento vindo de pedido: o pedido volta a "aguardando"
    const p = e.pedidoId ? a.pedidos.find((x) => x.id === e.pedidoId) : undefined;
    if (p) { p.situacao = "pendente"; delete p.decididoEm; delete p.decididoPor; }
    await gravarAgenda(a);
    await registrar(s.nome, "Tirou compromisso do calendário", `${e.data} · ${e.titulo}`);
    return { ok: true };
  });

export const secPedidoDecidir = createServerFn({ method: "POST" })
  .validator((d: { id: string; aprovar: boolean; motivo?: string; data?: string; dataFim?: string }) => d)
  .handler(async ({ data }) => {
    const { exigirAcesso } = await import("../server/auth");
    const { registrar } = await import("../server/armazem");
    const { lerAgenda, gravarAgenda } = await import("../server/secretaria");
    const { novoId } = await import("../server/membros");
    const { enviarPush } = await import("../server/push");
    const { dataBR } = await import("./datas");
    const s = await exigirAcesso("secretaria");
    const a = await lerAgenda();
    const p = a.pedidos.find((x) => x.id === data.id);
    if (!p) throw new Error("Pedido não encontrado.");
    const agora = new Date().toISOString();
    // aprovar com outra data (combinada com o líder)
    if (data.aprovar && dataOk(data.data)) { p.data = data.data!; p.dataFim = dataOk(data.dataFim) && data.dataFim! > data.data! ? data.dataFim : undefined; }
    a.eventos = a.eventos.filter((e) => e.pedidoId !== p.id);
    p.situacao = data.aprovar ? "aprovado" : "recusado";
    p.motivo = limpa(data.motivo, 600);
    p.decididoPor = s.nome;
    p.decididoEm = agora;
    if (data.aprovar) a.eventos.push({ id: novoId("ev"), data: p.data, dataFim: p.dataFim, hora: p.hora, titulo: p.titulo, tipo: "departamento", local: p.local, pedidoId: p.id, departamento: p.departamento, exemplo: p.exemplo });
    await gravarAgenda(a);
    await registrar(s.nome, data.aprovar ? "Aprovou data no calendário" : "Não aprovou data no calendário", `${p.departamento} · ${p.data} · ${p.titulo}`);
    await enviarPush([p.membroId], {
      titulo: data.aprovar ? `Data aprovada: ${p.titulo}` : `Data não aprovada: ${p.titulo}`,
      texto: data.aprovar ? `${dataBR(p.data)} entrou no calendário da igreja.` : p.motivo ? `Motivo: ${p.motivo}` : "Fale com a secretaria para combinar outra data.",
      dados: { tela: "calendario" },
    });
    return { ok: true };
  });

/** Painel: compromissos dos boletins e do site que ainda não estão no calendário da secretaria. */
export const secAgendaSugestoes = createServerFn({ method: "GET" }).handler(async () => {
  const { exigirAcesso } = await import("../server/auth");
  const { lerAgenda } = await import("../server/secretaria");
  const { eventosDaIgreja } = await import("../server/agenda-unificada");
  await exigirAcesso("secretaria");
  const a = await lerAgenda();
  const hoje = await diaHoje();
  const desde = hoje > `${a.ano}-01-01` ? hoje : `${a.ano}-01-01`;
  const base = a.eventos.map(({ exemplo: _e, pedidoId: _p, obs: _o, inscricoes: _i, descricao: _d, ...e }) => e);
  return { sugestoes: (await eventosDaIgreja(desde, `${a.ano}-12-31`, base)).sort((x, y) => x.data.localeCompare(y.data)) };
});

export const secAgendaConfig = createServerFn({ method: "POST" })
  .validator((d: { pedidosAte?: string }) => d)
  .handler(async ({ data }) => {
    const { exigirAcesso } = await import("../server/auth");
    const { registrar } = await import("../server/armazem");
    const { lerAgenda, gravarAgenda } = await import("../server/secretaria");
    const s = await exigirAcesso("secretaria");
    const a = await lerAgenda();
    a.pedidosAte = dataOk(data.pedidosAte);
    await gravarAgenda(a);
    await registrar(s.nome, a.pedidosAte ? "Abriu pedidos de datas" : "Fechou pedidos de datas", a.pedidosAte ?? "");
    return { ok: true };
  });

// ─── App: líderes ───────────────────────────────────────────────────────────

/** Calendário do próximo ano para quem lidera algum ministério. */
export const agVer = createServerFn({ method: "GET" }).handler(async () => {
  const { exigirMembro } = await import("../server/membros");
  const { lerMinisterios } = await import("../server/escalas");
  const { lerAgenda } = await import("../server/secretaria");
  const eu = await exigirMembro();
  const meus = (await lerMinisterios()).filter((m) => m.membros.some((x) => x.membroId === eu.id && x.lider)).map((m) => ({ id: m.id, nome: m.nome, icone: m.icone }));
  const a = await lerAgenda();
  const hoje = await diaHoje();
  // agenda da igreja: do mês atual até o fim do ano do calendário; junta o calendário
  // da secretaria (deste ano também), os boletins publicados e os eventos do site
  const anoAtual = Number(hoje.slice(0, 4));
  const desde = `${hoje.slice(0, 7)}-01`;
  const ate = `${Math.max(a.ano, anoAtual)}-12-31`;
  const antes = anoAtual < a.ano ? (await lerAgenda(anoAtual)).eventos : [];
  const { eventosDaIgreja } = await import("../server/agenda-unificada");
  const base: import("../server/agenda-unificada").EventoUnificado[] = [...antes.filter((e) => (e.dataFim ?? e.data) >= desde), ...a.eventos].map(({ exemplo: _e, pedidoId: _p, obs: _o, inscricoes: ins, descricao: _d, ...e }) => ({ ...e, ...(ins?.ativo ? { eventoId: `ag-${e.id}`, inscricoes: true } : {}) }));
  const extras = await eventosDaIgreja(desde, ate, base);
  return {
    ano: a.ano,
    /** meses que o app mostra (aaaa-mm) */
    de: desde.slice(0, 7), ate: ate.slice(0, 7),
    aberto: Boolean(a.pedidosAte && a.pedidosAte >= hoje),
    pedidosAte: a.pedidosAte,
    lider: meus.length > 0,
    ministerios: meus,
    eventos: [...base, ...extras].sort((x, y) => x.data.localeCompare(y.data)),
    /** dias com pedidos de outros departamentos ainda em análise */
    emAnalise: [...new Set(a.pedidos.filter((p) => p.situacao === "pendente" && p.membroId !== eu.id).map((p) => p.data))],
    meusPedidos: a.pedidos.filter((p) => meus.some((m) => m.id === p.ministerioId)).map(({ exemplo: _e, ...p }) => p).sort((x, y) => x.data.localeCompare(y.data)),
  };
});

export const agPedir = createServerFn({ method: "POST" })
  .validator((d: Pick<PedidoAgenda, "ministerioId" | "data" | "dataFim" | "hora" | "titulo" | "descricao" | "publico" | "local">) => {
    if (!dataOk(d?.data)) throw new Error("Escolha o dia.");
    if ((d.titulo ?? "").trim().length < 3) throw new Error("Diga o que é o evento.");
    if (d.dataFim && (!dataOk(d.dataFim) || d.dataFim < d.data)) throw new Error("A data final precisa ser depois da inicial.");
    return d;
  })
  .handler(async ({ data }) => {
    const { exigirMembro, novoId } = await import("../server/membros");
    const { lerMinisterios } = await import("../server/escalas");
    const { lerAgenda, gravarAgenda } = await import("../server/secretaria");
    const { registrar } = await import("../server/armazem");
    const eu = await exigirMembro();
    const m = (await lerMinisterios()).find((x) => x.id === data.ministerioId);
    if (!m || !m.membros.some((x) => x.membroId === eu.id && x.lider)) throw new Error("Só a liderança do departamento pode pedir datas.");
    const a = await lerAgenda();
    const hoje = await diaHoje();
    if (!a.pedidosAte || a.pedidosAte < hoje) throw new Error("O prazo para pedir datas está fechado. Fale com a secretaria.");
    if (!data.data.startsWith(String(a.ano))) throw new Error(`Os pedidos são para ${a.ano}.`);
    const { diasDoEvento } = await import("./secretaria");
    const bloqueados = new Set(a.eventos.filter((e) => e.bloqueia).flatMap(diasDoEvento));
    if (diasDoEvento({ data: data.data, dataFim: data.dataFim }).some((d) => bloqueados.has(d))) throw new Error("Esse dia já está reservado pelo pastor para a igreja toda. Escolha outro.");
    if (a.pedidos.filter((p) => p.membroId === eu.id && p.situacao === "pendente").length >= 40) throw new Error("Você já tem muitos pedidos aguardando.");
    const p: PedidoAgenda = {
      id: novoId("ped"), ministerioId: m.id, departamento: m.nome, membroId: eu.id, solicitante: eu.nome,
      data: data.data, dataFim: data.dataFim && data.dataFim > data.data ? data.dataFim : undefined, hora: limpa(data.hora, 5),
      titulo: data.titulo.trim().slice(0, 90), descricao: limpa(data.descricao, 800), publico: limpa(data.publico, 80), local: limpa(data.local, 80),
      situacao: "pendente", criadoEm: new Date().toISOString(),
    };
    a.pedidos.push(p);
    await gravarAgenda(a);
    await registrar(eu.nome, "Pediu data no calendário", `${m.nome} · ${p.data} · ${p.titulo}`);
    return { id: p.id };
  });

export const agCancelar = createServerFn({ method: "POST" })
  .validator((d: { id: string }) => d)
  .handler(async ({ data }) => {
    const { exigirMembro } = await import("../server/membros");
    const { lerMinisterios } = await import("../server/escalas");
    const { lerAgenda, gravarAgenda } = await import("../server/secretaria");
    const eu = await exigirMembro();
    const a = await lerAgenda();
    const p = a.pedidos.find((x) => x.id === data.id);
    if (!p) return { ok: true };
    const m = (await lerMinisterios()).find((x) => x.id === p.ministerioId);
    if (!m?.membros.some((x) => x.membroId === eu.id && x.lider)) throw new Error("Só a liderança do departamento pode cancelar.");
    if (p.situacao !== "pendente") throw new Error("Este pedido já foi analisado. Fale com a secretaria.");
    p.situacao = "cancelado";
    await gravarAgenda(a);
    return { ok: true };
  });

/** Certidões de quem serve num ministério com crianças (para a liderança). */
export const certEquipe = createServerFn({ method: "GET" })
  .validator((d: { ministerioId: string }) => d)
  .handler(async ({ data }) => {
    const { exigirMembro } = await import("../server/membros");
    const { exigirLider } = await import("../server/escalas");
    const { lerCertidoes } = await import("../server/secretaria");
    const { exigeCertidao, situacaoCertidoes } = await import("./secretaria");
    const eu = await exigirMembro();
    const { m } = await exigirLider(data.ministerioId, eu.id);
    if (!exigeCertidao(m)) return { exige: false, pessoas: [] };
    const hoje = await diaHoje();
    const certs = await lerCertidoes();
    return {
      exige: true,
      pessoas: m.membros.map((x) => {
        const st = situacaoCertidoes(certs, x.membroId, hoje);
        return { membroId: x.membroId, geral: st.geral, habilitado: st.habilitado, venceEm: st.venceEm, tipos: st.tipos.map((t) => ({ tipo: t.tipo, curto: t.curto, situacao: t.situacao, validaAte: t.certidao?.validaAte, id: t.certidao?.id })) };
      }),
    };
  });

/** A liderança do infantil (ou a própria pessoa) envia a certidão pelo app. */
export const certEnviarApp = createServerFn({ method: "POST" })
  .validator((d: CertidaoEntrada & { ministerioId: string }) => validarCertidao(d) && d)
  .handler(async ({ data }) => {
    const { exigirMembro } = await import("../server/membros");
    const { lerMinisterios } = await import("../server/escalas");
    const { registrar } = await import("../server/armazem");
    const eu = await exigirMembro();
    const m = (await lerMinisterios()).find((x) => x.id === data.ministerioId);
    const lider = m?.membros.some((x) => x.membroId === eu.id && x.lider);
    const participa = m?.membros.some((x) => x.membroId === data.membroId);
    if (!m || !participa || !(lider || data.membroId === eu.id)) throw new Error("Você não pode enviar a certidão desta pessoa.");
    const c = await guardarCertidao(data, eu.nome);
    await registrar(eu.nome, "Enviou certidão de antecedentes (app)", `${m.nome} · ${data.tipo.toUpperCase()} · válida até ${data.validaAte}`);
    return { id: c.id };
  });

/** Link de 5 minutos para abrir o PDF de uma certidão no navegador do celular. */
export const certLink = createServerFn({ method: "POST" })
  .validator((d: { id: string }) => d)
  .handler(async ({ data }) => {
    const { exigirMembro } = await import("../server/membros");
    const { lerMinisterios } = await import("../server/escalas");
    const { lerCertidoes } = await import("../server/secretaria");
    const { exigeCertidao } = await import("./secretaria");
    const { assinar } = await import("../server/auth");
    const eu = await exigirMembro();
    const c = (await lerCertidoes()).find((x) => x.id === data.id);
    if (!c) throw new Error("Certidão não encontrada.");
    const pode = eu.id === c.membroId || (await lerMinisterios()).some((m) => exigeCertidao(m) && m.membros.some((x) => x.membroId === eu.id && x.lider) && m.membros.some((x) => x.membroId === c.membroId));
    if (!pode) throw new Error("Você não pode abrir esta certidão.");
    const e = Date.now() + 5 * 60_000;
    return { url: `/api/certidao/${c.id}?e=${e}&k=${assinar(`certidao.${c.id}.${e}`)}` };
  });

// ─── Ficha por link ─────────────────────────────────────────────────────────

export const secConvites = createServerFn({ method: "GET" }).handler(async () => {
  const { exigirAcesso } = await import("../server/auth");
  const { lerConvites } = await import("../server/secretaria");
  await exigirAcesso("secretaria");
  return (await lerConvites()).map(({ senhaHash: _s, ...c }) => c).reverse();
});

export const secConviteCriar = createServerFn({ method: "POST" })
  .validator((d: { nome?: string; celular?: string; membroId?: string; senha: string; dias: number }) => {
    if ((d?.senha ?? "").length < 6) throw new Error("A senha do link precisa ter ao menos 6 caracteres.");
    if (!(d.dias >= 1 && d.dias <= 60)) throw new Error("Validade inválida.");
    return d;
  })
  .handler(async ({ data }) => {
    const { exigirAcesso, gerarHash } = await import("../server/auth");
    const { registrar } = await import("../server/armazem");
    const { lerConvites, gravarConvites } = await import("../server/secretaria");
    const { novoId } = await import("../server/membros");
    const { randomBytes } = await import("node:crypto");
    const s = await exigirAcesso("secretaria");
    const agora = new Date();
    const c = {
      id: novoId("conv"), token: randomBytes(24).toString("base64url"),
      membroId: data.membroId || undefined, nome: limpa(data.nome, 80), celular: limpa(data.celular, 30),
      senhaHash: gerarHash(data.senha), criadoPor: s.nome, criadoEm: agora.toISOString(), expiraEm: new Date(agora.getTime() + data.dias * 864e5).toISOString(), tentativas: 0,
    };
    const l = await lerConvites();
    // um link novo para a mesma pessoa cancela o anterior que ainda esperava
    for (const x of l) if (!x.usadoEm && !x.canceladoEm && ((c.membroId && x.membroId === c.membroId))) x.canceladoEm = c.criadoEm;
    l.push(c);
    await gravarConvites(l);
    await registrar(s.nome, "Criou link de ficha", c.nome ?? c.membroId ?? "pessoa nova");
    return { id: c.id, caminho: `/ficha/${c.token}`, expiraEm: c.expiraEm };
  });

export const secConviteCancelar = createServerFn({ method: "POST" })
  .validator((d: { id: string }) => d)
  .handler(async ({ data }) => {
    const { exigirAcesso } = await import("../server/auth");
    const { lerConvites, gravarConvites } = await import("../server/secretaria");
    await exigirAcesso("secretaria");
    const l = await lerConvites();
    const c = l.find((x) => x.id === data.id);
    if (c && !c.usadoEm) c.canceladoEm = new Date().toISOString();
    await gravarConvites(l);
    return { ok: true };
  });

/** A secretaria abriu a ficha recebida pelo link: sai do aviso. */
export const secFichaVista = createServerFn({ method: "POST" })
  .validator((d: { membroId: string }) => d)
  .handler(async ({ data }) => {
    const { exigirAcesso } = await import("../server/auth");
    const { lerFichas, gravarFichas } = await import("../server/secretaria");
    await exigirAcesso("secretaria");
    const l = await lerFichas();
    const f = l.find((x) => x.membroId === data.membroId);
    if (f?.recebidaPeloLink && !f.vistaEm) { f.vistaEm = new Date().toISOString(); await gravarFichas(l); }
    return { ok: true };
  });

const COOKIE_FICHA = "iecb_ficha";

async function conviteDoToken(token: string) {
  const { lerConvites } = await import("../server/secretaria");
  const l = await lerConvites();
  const c = l.find((x) => x.token === token);
  return { l, c };
}

/** Página pública: o link existe e ainda vale? (não mostra nada da pessoa) */
export const fichaEstado = createServerFn({ method: "GET" })
  .validator((d: { token: string }) => d)
  .handler(async ({ data }) => {
    const { situacaoConvite } = await import("./secretaria");
    const { c } = await conviteDoToken(String(data.token ?? "").slice(0, 80));
    if (!c) return { situacao: "invalido" as const };
    return { situacao: situacaoConvite(c), atualizacao: Boolean(c.membroId) };
  });

/** Confere a senha do link e devolve o que já se sabe da pessoa para pré-preencher. */
export const fichaEntrar = createServerFn({ method: "POST" })
  .validator((d: { token: string; senha: string }) => d)
  .handler(async ({ data }) => {
    const { conferirSenha, assinar } = await import("../server/auth");
    const { gravarConvites, lerFichas } = await import("../server/secretaria");
    const { lerMembros } = await import("../server/membros");
    const { situacaoConvite, TENTATIVAS_MAX } = await import("./secretaria");
    const { setCookie } = await import("@tanstack/react-start/server");
    const { l, c } = await conviteDoToken(String(data.token ?? "").slice(0, 80));
    if (!c) throw new Error("Este link não existe. Confira com a secretaria.");
    const st = situacaoConvite(c);
    if (st !== "aguardando") throw new Error(st === "preenchido" ? "Esta ficha já foi enviada. Obrigado!" : st === "expirado" ? "Este link expirou. Peça um novo à secretaria." : st === "bloqueado" ? "O link foi bloqueado por excesso de tentativas. Peça um novo à secretaria." : "Este link foi cancelado. Peça um novo à secretaria.");
    // uma tentativa a cada 2 segundos, no máximo
    if (c.ultimaTentativa && Date.now() - Date.parse(c.ultimaTentativa) < 2000) throw new Error("Aguarde um instante e tente de novo.");
    if (!conferirSenha(String(data.senha ?? ""), c.senhaHash)) {
      c.tentativas++; c.ultimaTentativa = new Date().toISOString();
      await gravarConvites(l);
      const resta = TENTATIVAS_MAX - c.tentativas;
      throw new Error(resta > 0 ? `Senha incorreta. Você ainda tem ${resta} ${resta === 1 ? "tentativa" : "tentativas"}.` : "Senha incorreta. O link foi bloqueado; peça um novo à secretaria.");
    }
    c.ultimaTentativa = new Date().toISOString();
    await gravarConvites(l);
    const dados = Buffer.from(JSON.stringify({ id: c.id, exp: Date.now() + 3 * 3600e3 })).toString("base64url");
    setCookie(COOKIE_FICHA, `${dados}.${assinar(`ficha.${dados}`)}`, { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 3 * 3600 });
    // pré-preenche: a ficha de quem já existe, ou o nome/celular que a secretaria digitou
    const m = c.membroId ? (await lerMembros()).find((x) => x.id === c.membroId) : undefined;
    const f = m ? (await lerFichas()).find((x) => x.membroId === m.id) : undefined;
    return {
      basico: { nome: m?.nome ?? c.nome ?? "", celular: m?.celular ?? c.celular ?? "", email: m?.email ?? "", nascimento: m?.nascimento ?? "" },
      foto: m?.foto ?? null,
      ficha: f ? (({ parabens: _p, exemplo: _e, atualizadoEm: _a, atualizadoPor: _b, membroId: _m, recebidaPeloLink: _r, vistaEm: _v, ingressoConferido: _i, ...x }) => x)(f) : null,
    };
  });

export const fichaEnviar = createServerFn({ method: "POST" })
  .validator((d: FichaEntrada & { token: string; foto?: string | null; consentimento: boolean }) => {
    if (!d?.consentimento) throw new Error("Para enviar, confirme que autoriza a igreja a guardar estes dados.");
    if ((d?.basico?.nome ?? "").trim().split(/\s+/).length < 2) throw new Error("Escreva o nome completo.");
    if (!dataOk(d.basico.nascimento)) throw new Error("Informe a data de nascimento.");
    if (d.ficha?.sexo !== "M" && d.ficha?.sexo !== "F") throw new Error("Informe o sexo.");
    if ((d.basico.celular ?? "").replace(/\D/g, "").length < 10) throw new Error("Informe o celular com DDD.");
    if ((d.ficha.filhos ?? []).length > 15) throw new Error("Lista de filhos grande demais.");
    fotoOk(d.foto);
    return d;
  })
  .handler(async ({ data }) => {
    const { assinar } = await import("../server/auth");
    const { getCookie, deleteCookie } = await import("@tanstack/react-start/server");
    const { gravarConvites } = await import("../server/secretaria");
    const { lerMembros, acharPorLogin } = await import("../server/membros");
    const { situacaoConvite } = await import("./secretaria");
    const { timingSafeEqual } = await import("node:crypto");
    const { l, c } = await conviteDoToken(String(data.token ?? "").slice(0, 80));
    if (!c || situacaoConvite(c) !== "aguardando") throw new Error("Este link não vale mais. Peça um novo à secretaria.");
    // só quem acabou de digitar a senha deste link
    const bruto = getCookie(COOKIE_FICHA) ?? "";
    const [dados, sig] = bruto.split(".");
    const esperado = dados ? assinar(`ficha.${dados}`) : "";
    let ok = Boolean(dados && sig && esperado.length === sig.length && timingSafeEqual(Buffer.from(esperado), Buffer.from(sig)));
    if (ok) { try { const x = JSON.parse(Buffer.from(dados!, "base64url").toString()) as { id: string; exp: number }; ok = x.id === c.id && x.exp > Date.now(); } catch { ok = false; } }
    if (!ok) throw new Error("A sessão desta ficha terminou. Abra o link e digite a senha de novo.");
    // pessoa já cadastrada (no app ou pela secretaria) com o mesmo celular: atualiza a mesma
    let membroId = c.membroId;
    if (!membroId) {
      const ja = acharPorLogin(await lerMembros(), data.basico.celular);
      const primeiro = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().split(/\s+/)[0];
      if (ja && primeiro(ja.nome) !== primeiro(data.basico.nome)) throw new Error("Este celular já está cadastrado em nome de outra pessoa. Fale com a secretaria.");
      membroId = ja?.id;
    }
    const { token: _t, consentimento: _c, ...resto } = data;
    // o que só a secretaria define não vem do formulário da pessoa
    const { lerFichas } = await import("../server/secretaria");
    const atual = membroId ? (await lerFichas()).find((x) => x.membroId === membroId) : undefined;
    const ficha = {
      ...resto.ficha,
      vinculo: atual?.vinculo ?? ("congregado" as const), congregaEm: atual?.congregaEm ?? "Sede – SHCS SQ 415, Asa Sul",
      admissao: atual?.admissao, oficio: atual?.oficio ?? ("membro" as const), consagracao: atual?.consagracao, numero: atual?.numero, diretoria: atual?.diretoria,
    };
    const r = await aplicarFicha({ ...resto, ficha, membroId }, data.basico.nome.trim(), { pelo: "link" });
    c.usadoEm = new Date().toISOString();
    c.membroId = r.membroId;
    await gravarConvites(l);
    deleteCookie(COOKIE_FICHA, { path: "/" });
    return { ok: true };
  });

/** Dados para o relatório em PDF (a página de impressão chega com um selo assinado de poucos minutos). */
export const secRelatorio = createServerFn({ method: "GET" })
  .validator((d: { tipo: string; t?: string }) => d)
  .handler(async ({ data }) => {
    const { tokenValido } = await import("../server/boletins");
    const { sessaoFresca } = await import("../server/auth");
    const { pode } = await import("./permissoes");
    const s = await sessaoFresca().catch(() => null);
    const ok = tokenValido(`sec-${data.tipo}`, data.t) || (s && !s.trocarSenha && pode(s.papel, "secretaria"));
    if (!ok) throw new Error("Relatório indisponível.");
    return dadosSecretaria({ nome: s?.nome ?? "Secretaria", papel: s?.papel ?? "secretaria" });
  });
