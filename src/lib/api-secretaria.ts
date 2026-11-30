/**
 * Secretaria — funções de servidor.
 *
 * Painel (área "secretaria"): fichas, aniversariantes, certidões do
 * Departamento Infantil e o calendário do próximo ano.
 * App (líderes): calendário e pedidos de datas; certidões da equipe infantil.
 */
import { createServerFn } from "@tanstack/react-start";
import type { Certidao, EstadoCivil, Ficha, PedidoAgenda, TipoCertidao, TipoEvento } from "./secretaria";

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

export const secDados = createServerFn({ method: "GET" }).handler(async () => {
  const { exigirAcesso } = await import("../server/auth");
  const { lerMembros } = await import("../server/membros");
  const { lerMinisterios } = await import("../server/escalas");
  const { lerFichas, lerCertidoes, lerAgenda } = await import("../server/secretaria");
  const { exigeCertidao } = await import("./secretaria");
  const s = await exigirAcesso("secretaria");
  // primeira vez: a área já abre com os 100 exemplos (uma vez só; removidos, não voltam)
  const { ler, gravar } = await import("../server/armazem");
  if (!(await ler<boolean>("secretaria:exemplo:auto"))) {
    await gravar("secretaria:exemplo:auto", true);
    if (!(await lerFichas()).length) {
      const { criarExemplosSecretaria } = await import("../server/exemplo-secretaria");
      await criarExemplosSecretaria().catch(() => null);
    }
  }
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
    exemplos: membros.some((m) => m.exemplo && fichas.get(m.id)?.exemplo),
  };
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
  return { certidoes, pedidos, total: certidoes + pedidos };
});

// ─── Fichas ─────────────────────────────────────────────────────────────────

export type FichaEntrada = {
  membroId?: string;
  basico: { nome: string; celular: string; email: string; nascimento: string };
  ficha: Omit<Ficha, "membroId" | "numero" | "atualizadoEm" | "atualizadoPor" | "parabens" | "exemplo"> & { numero?: number };
};

const limpa = (t: string | undefined, max = 120) => (t ?? "").trim().slice(0, max) || undefined;
const dataOk = (t?: string) => (t && /^\d{4}-\d{2}-\d{2}$/.test(t) ? t : undefined);

export const secSalvarFicha = createServerFn({ method: "POST" })
  .validator((d: FichaEntrada) => {
    if ((d?.basico?.nome ?? "").trim().length < 3) throw new Error("Informe o nome completo.");
    if (!dataOk(d.basico.nascimento)) throw new Error("Informe a data de nascimento.");
    if (d.ficha.sexo !== "M" && d.ficha.sexo !== "F") throw new Error("Informe o sexo.");
    if ((d.ficha.filhos ?? []).length > 15) throw new Error("Lista de filhos grande demais.");
    return d;
  })
  .handler(async ({ data }) => {
    const { exigirAcesso } = await import("../server/auth");
    const { registrar } = await import("../server/armazem");
    const { lerMembros, gravarMembros, novoId } = await import("../server/membros");
    const { lerFichas, gravarFichas } = await import("../server/secretaria");
    const { PREFS_PADRAO } = await import("./membros");
    const s = await exigirAcesso("secretaria");
    const membros = await lerMembros();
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
      conjuge: f.conjuge?.nome?.trim() ? { nome: f.conjuge.nome.trim().slice(0, 80), nascimento: dataOk(f.conjuge.nascimento) } : undefined,
      filhos: (f.filhos ?? []).filter((x) => x.nome.trim()).map((x) => ({ nome: x.nome.trim().slice(0, 80), nascimento: dataOk(x.nascimento) })),
      escolaridade: f.escolaridade, area: limpa(f.area, 60), profissao: limpa(f.profissao, 60), localTrabalho: limpa(f.localTrabalho, 80), telTrabalho: limpa(f.telTrabalho, 20),
      procedencia: limpa(f.procedencia, 80),
      admissao: dataOk(f.admissao?.data) && f.admissao?.tipo ? { data: f.admissao.data, tipo: f.admissao.tipo } : undefined,
      batismo: f.batismo && (dataOk(f.batismo.data) || f.batismo.igreja || f.batismo.pastor) ? { data: dataOk(f.batismo.data), igreja: limpa(f.batismo.igreja, 80), pastor: limpa(f.batismo.pastor, 80) } : undefined,
      oficio: f.oficio ?? "membro", consagracao: dataOk(f.consagracao),
      ministeriosAntes: limpa(f.ministeriosAntes, 400), interesses: (f.interesses ?? []).slice(0, 20).map((x) => x.slice(0, 40)), observacoes: limpa(f.observacoes, 2000),
      atualizadoEm: agora, atualizadoPor: s.nome, parabens: atual?.parabens, exemplo: atual?.exemplo,
    };
    if (atual) Object.assign(atual, nova); else fichas.push(nova);
    await gravarFichas(fichas);
    await registrar(s.nome, atual ? "Alterou ficha de membro" : "Criou ficha de membro", `Nº ${numero} · ${m.nome}`);
    return { membroId: m.id, numero };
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

type EventoEntrada = { id?: string; data: string; dataFim?: string; hora?: string; titulo: string; tipo: TipoEvento; local?: string; bloqueia?: boolean };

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
    const base = { data: data.data, dataFim: data.dataFim && data.dataFim > data.data ? data.dataFim : undefined, hora: limpa(data.hora, 5), titulo: data.titulo.trim().slice(0, 90), tipo: data.tipo, local: limpa(data.local, 80), bloqueia: Boolean(data.bloqueia) };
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

// ─── Exemplos ───────────────────────────────────────────────────────────────

export const secExemplos = createServerFn({ method: "POST" })
  .validator((d: { acao: "criar" | "remover" }) => d)
  .handler(async ({ data }) => {
    const { exigirAcesso } = await import("../server/auth");
    const { registrar } = await import("../server/armazem");
    const { criarExemplosSecretaria, removerExemplosSecretaria } = await import("../server/exemplo-secretaria");
    const s = await exigirAcesso("secretaria");
    if (data.acao === "criar") {
      const r = await criarExemplosSecretaria();
      await registrar(s.nome, "Criou dados de exemplo (secretaria)", `${r.pessoas} pessoas`);
      return r;
    }
    const r = await removerExemplosSecretaria();
    await registrar(s.nome, "Removeu dados de exemplo (secretaria)", `${r.pessoas} pessoas`);
    return r;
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
  return {
    ano: a.ano,
    aberto: Boolean(a.pedidosAte && a.pedidosAte >= hoje),
    pedidosAte: a.pedidosAte,
    lider: meus.length > 0,
    ministerios: meus,
    eventos: a.eventos.map(({ exemplo: _e, pedidoId: _p, ...e }) => e),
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
