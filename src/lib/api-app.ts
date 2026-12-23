/**
 * Funções de servidor do app dos membros (Android e iPhone), chamadas só pela
 * API do app (/api/m). Funções comuns: não precisam de registro no cliente.
 */
import type { Preferencias, TipoContribuicao } from "./membros";

/** Valida os dados e chama a função, no mesmo formato ({ data }) das antigas funções de servidor. */
const comValidacao = <T, R>(validar: (d: T) => T, h: (a: { data: T }) => Promise<R>) => ({ data }: { data: T }) => h({ data: validar(data) });
const sem = <R>(h: () => Promise<R>) => h;

const SENHA_MIN = 8;

export const appSessao = sem(async () => {
  const { membroAtual, publico } = await import("../server/membros");
  const m = await membroAtual();
  return { membro: m ? publico(m) : null };
});

export const appCadastrar = comValidacao((d: { nome: string; celular: string; email?: string; nascimento?: string; senha: string }) => {
    if ((d.nome ?? "").trim().split(/\s+/).length < 2) throw new Error("Escreva o nome completo.");
    if ((d.celular ?? "").replace(/\D/g, "").length < 10) throw new Error("Informe o celular com DDD.");
    // número de exemplo da tela (ex.: 99999-9999) ou todo repetido: os robôs de teste das lojas usam esse
    if (/^(\d)\1+$/.test((d.celular ?? "").replace(/\D/g, "").slice(2))) throw new Error("Informe o seu número de celular de verdade, com DDD.");
    if (d.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email)) throw new Error("E-mail inválido.");
    if ((d.senha ?? "").length < SENHA_MIN) throw new Error(`A senha precisa ter ao menos ${SENHA_MIN} caracteres.`);
    return d;
  },
  async ({ data }) => {
    const { lerMembros, gravarMembros, acharPorLogin, abrirSessaoMembro, novoId, publico } = await import("../server/membros");
    const { gerarHash } = await import("../server/auth");
    const { registrar } = await import("../server/armazem");
    const { PREFS_PADRAO, formatarCelular } = await import("./membros");
    const l = await lerMembros();
    if (acharPorLogin(l, data.celular) || (data.email && acharPorLogin(l, data.email))) throw new Error("Já existe um cadastro com este celular ou e-mail. Use “Entrar”.");
    const m = {
      id: novoId("m"), nome: data.nome.trim().replace(/\s+/g, " "), celular: formatarCelular(data.celular), email: (data.email ?? "").trim().toLowerCase(),
      nascimento: data.nascimento ?? "", situacao: "pendente" as const, hash: gerarHash(data.senha), criadoEm: new Date().toISOString(),
      prefs: { ...PREFS_PADRAO }, favoritos: { versos: [], hinos: [] },
    };
    l.push(m);
    await gravarMembros(l);
    await registrar(m.nome, "Pediu cadastro no aplicativo", m.celular);
    try { const { avisarNovoCadastro } = await import("../server/cadastros"); await avisarNovoCadastro(m); } catch { /* o cadastro vale mesmo sem o aviso */ }
    abrirSessaoMembro(m);
    return { membro: publico(m) };
  });

export const appEntrar = comValidacao((d: { login: string; senha: string }) => {
    if (!d?.login || !d?.senha) throw new Error("Informe o celular (ou e-mail) e a senha.");
    return d;
  },
  async ({ data }) => {
    const { lerMembros, acharPorLogin, autenticarMembro, abrirSessaoMembro, publico } = await import("../server/membros");
    const m = acharPorLogin(await lerMembros(), data.login);
    if (m && !m.hash) throw new Error("Seu acesso ainda não tem senha. Peça à secretaria a senha provisória.");
    if (!autenticarMembro(m, data.senha)) throw new Error("Celular ou senha incorretos.");
    abrirSessaoMembro(m!);
    return { membro: publico(m!) };
  });

export const appSair = sem(async () => {
  const { encerrarSessaoMembro } = await import("../server/membros");
  encerrarSessaoMembro();
  return { ok: true };
});

/** Primeiro acesso com senha provisória, ou troca normal (com a atual). */
export const appDefinirSenha = comValidacao((d: { nova: string; atual?: string }) => {
    if ((d?.nova ?? "").length < SENHA_MIN) throw new Error(`A senha precisa ter ao menos ${SENHA_MIN} caracteres.`);
    return d;
  },
  async ({ data }) => {
    const { membroAtual, alterarMembro } = await import("../server/membros");
    const { gerarHash, conferirSenha } = await import("../server/auth");
    const m = await membroAtual();
    if (!m) throw new Error("Entre novamente no aplicativo.");
    if (!m.trocarSenha && !(data.atual && conferirSenha(data.atual, m.hash))) throw new Error("Senha atual incorreta.");
    await alterarMembro(m.id, (x) => { x.hash = gerarHash(data.nova); delete x.trocarSenha; });
    return { ok: true };
  });

export const appAtualizarPerfil = comValidacao((d: { foto?: string | null; celular?: string; email?: string; nascimento?: string; prefs?: Partial<Preferencias>; favoritos?: { versos?: string[]; hinos?: number[] }; ultimaLeitura?: { versao: string; livro: string; capitulo: number } }) => {
    if (d.foto && (!/^data:image\/(jpeg|png|webp);base64,/.test(d.foto) || d.foto.length > 400_000)) throw new Error("Foto inválida ou grande demais.");
    return d;
  },
  async ({ data }) => {
    const { exigirMembro, alterarMembro, publico } = await import("../server/membros");
    const { formatarCelular } = await import("./membros");
    const eu = await exigirMembro();
    const m = await alterarMembro(eu.id, (x) => {
      if (data.foto !== undefined) { if (data.foto) x.foto = data.foto; else delete x.foto; }
      if (data.celular) x.celular = formatarCelular(data.celular);
      if (data.email !== undefined) x.email = data.email.trim().toLowerCase();
      if (data.nascimento !== undefined) x.nascimento = data.nascimento;
      if (data.prefs) x.prefs = { ...x.prefs, ...data.prefs };
      if (data.favoritos?.versos) x.favoritos.versos = data.favoritos.versos.slice(0, 500);
      if (data.favoritos?.hinos) x.favoritos.hinos = data.favoritos.hinos.slice(0, 300);
      if (data.ultimaLeitura) x.ultimaLeitura = data.ultimaLeitura;
    });
    return { membro: publico(m) };
  });

/** Tudo que a tela inicial do membro precisa, de uma vez. */
export const appInicio = sem(async () => {
  const { exigirMembro, lerReunioes } = await import("../server/membros");
  const { listarVotacoes, votosDa } = await import("../server/votacao");
  const { indice, obter } = await import("../server/boletins");
  const { situacaoDa } = await import("./votacao");
  const { partes } = await import("./boletim-facil");
  const eu = await exigirMembro();
  const pub = (await indice()).filter((b) => b.publicado);
  const ultimo = pub[0] ? await obter(pub[0].id) : null;
  const pt = ultimo ? partes(ultimo) : null;
  const avisos = pt?.avisos?.itens.filter((a) => a.estilo !== "caixa").slice(0, 4).map((a) => ({ titulo: a.titulo, texto: a.texto, destaque: a.estilo === "destaque" })) ?? [];
  const votacoes = [];
  for (const v of await listarVotacoes()) {
    const e = v.eleitores.find((x) => x.membroId === eu.id);
    if (!e || v.rascunho) continue;
    const s = situacaoDa(v);
    if (s === "encerrada" && Date.now() - new Date(v.encerradaEm ?? v.fim).getTime() > 7 * 864e5) continue;
    const votou = (await votosDa(v.id)).presenca.some((p) => p.eleitorId === e.id);
    votacoes.push({ id: v.id, titulo: v.titulo, situacao: s, fim: v.fim, inicio: v.inicio, token: e.token, votou });
  }
  const agora = Date.now();
  const reunioes = (await lerReunioes()).filter((r) => !r.cancelada && new Date(r.inicio).getTime() + r.duracaoMin * 60_000 > agora).slice(0, 3).map(({ presencas: _p, ...r }) => r);
  return {
    gabinete: await resumoGabinete(eu.id),
    aoVivo: await aoVivoAgora(),
    cadastros: await cadastrosParaMim(eu.id),
    adminApp: await import("../server/escalas").then((x) => x.ehAdminApp(eu.id)).catch(() => false),
    // EBD: liberada para todos, ou conta de teste
    ebd: await import("../server/ebd").then((x) => x.podeVerEbd(eu.id)).catch(() => false),
    inscricoes: await inscricoesParaMim(eu.id),
    ingressos: await (await import("../server/inscricoes")).inscricoesDe(eu.id, { soProximas: true }).then((l) => l.slice(0, 3)).catch(() => []),
    reuniao: await (await import("../server/reunioes")).proximaReuniao(eu.id).catch(() => null),
    boletim: ultimo ? { data: ultimo.data, versiculo: ultimo.versiculo ?? "", referencia: ultimo.versiculoRef ?? "", pastoral: pt?.pastoral?.titulo ?? "", autor: pt?.pastoral?.autor ?? "" } : null,
    avisos,
    votacoes,
    // reuniões online saíram do app (fica só a votação); lista vazia para apps antigos
    reunioes: [] as typeof reunioes,
  };
});

/** Eventos com inscrição aberta pelo app (o Início mostra o primeiro). */
async function inscricoesParaMim(euId: string) {
  try {
    const { eventosPublicados } = await import("../server/inscricoes");
    const { ler } = await import("../server/armazem");
    const { diaBrasilia } = await import("./datas");
    const { inscricoesAbertas } = await import("./inscricoes");
    const hoje = diaBrasilia();
    const todas = (await ler<Record<string, { membroId: string; pessoas: { membroId?: string }[] }[]>>("eventos:inscricoes")) ?? {};
    return (await eventosPublicados())
      .filter((e) => inscricoesAbertas(e, hoje))
      .sort((a, b) => a.data.localeCompare(b.data)).slice(0, 3)
      .map((e) => ({ id: e.id, titulo: e.titulo, data: e.data, inscrito: (todas[e.id] ?? []).some((i) => i.membroId === euId || i.pessoas.some((p) => p.membroId === euId)) }));
  } catch { return []; }
}

/** App: cadastros esperando aprovação (só para quem a administração escolheu). */
export const appCadastros = sem(async () => {
  const { exigirMembro } = await import("../server/membros");
  const { ehAprovador, listarPendentes } = await import("../server/cadastros");
  const eu = await exigirMembro();
  if (!(await ehAprovador(eu.id))) throw new Error("A aprovação de cadastros é feita pela administração.");
  return { pendentes: await listarPendentes() };
});

export const appCadastroDecidir = comValidacao((d: { id: string; aprovar: boolean }) => {
    if (!d?.id || typeof d.aprovar !== "boolean") throw new Error("Pedido inválido.");
    return d;
  },
  async ({ data }) => {
    const { exigirMembro } = await import("../server/membros");
    const { ehAprovador, decidirCadastro } = await import("../server/cadastros");
    const eu = await exigirMembro();
    if (!(await ehAprovador(eu.id))) throw new Error("A aprovação de cadastros é feita pela administração.");
    return decidirCadastro(data.id, data.aprovar, eu.nome);
  });

async function cadastrosParaMim(euId: string) {
  try {
    const { ehAprovador, listarPendentes } = await import("../server/cadastros");
    if (!(await ehAprovador(euId))) return null;
    return (await listarPendentes()).length;
  } catch { return null; }
}

/** Transmissão no YouTube agora (o cache do servidor segura a cota: 1 consulta a cada 90 s). */
async function aoVivoAgora() {
  try {
    const { obterConteudoPublico } = await import("./api");
    const { situacaoAoVivo } = await import("../server/youtube");
    const s = await Promise.race([situacaoAoVivo((await obterConteudoPublico()).mensagens.canal), new Promise<null>((r) => setTimeout(() => r(null), 3500))]);
    return s?.aoVivo ? { id: s.aoVivo.id, titulo: s.aoVivo.titulo } : null;
  } catch { return null; }
}

/** App: tela Ao vivo (transmissão, a próxima agendada e os cultos recentes). */
export const appAoVivo = sem(async () => {
  const { exigirMembro } = await import("../server/membros");
  await exigirMembro();
  const { obterConteudoPublico } = await import("./api");
  const yt = await import("../server/youtube");
  const c = await obterConteudoPublico();
  const handle = c.mensagens.canal;
  const [situacao, lista] = await Promise.all([
    yt.situacaoAoVivo(handle).catch(() => ({ aoVivo: null, agendado: null, verificadoEm: new Date().toISOString() })),
    yt.todosOsVideos(handle).catch(() => [] as import("../server/youtube").Video[]),
  ]);
  const recentes = lista.filter((v) => v.duracao === 0 || v.duracao > 180).slice(0, 12);
  // onde está a mensagem em cada culto (cortes marcados no painel): "culto inteiro" ou "só a mensagem"
  const { lerCortes, sugerirNovos } = await import("../server/cortes");
  await sugerirNovos().catch(() => {});
  const todos = await lerCortes().catch(() => ({}) as Awaited<ReturnType<typeof lerCortes>>);
  const cortes = Object.fromEntries(recentes.filter((v) => todos[v.id]).map((v) => [v.id, { inicio: todos[v.id]!.inicio, fim: todos[v.id]!.fim }]));
  return { ...situacao, recentes, cortes, canal: c.geral.redes.youtube || `https://www.youtube.com/@${handle.replace(/^@/, "")}` };
});

/** O que o Início mostra do gabinete pastoral: sugestão a responder, próxima conversa, pedidos para o pastor. */
async function resumoGabinete(euId: string) {
  try {
    const { lerPastoresGabinete, lerPedidosGabinete } = await import("../server/gabinete");
    const pastores = await lerPastoresGabinete();
    const pedidos = await lerPedidosGabinete();
    const agora = Date.now();
    const nome = (id: string) => pastores.find((p) => p.id === id)?.nome ?? "Pastor";
    const meus = pedidos.filter((p) => p.membroId === euId);
    const sug = meus.find((p) => p.situacao === "sugerido" && p.sugestao && Date.parse(p.sugestao.inicio) > agora);
    const prox = meus.filter((p) => p.situacao === "confirmado" && Date.parse(p.fim) > agora).sort((a, b) => a.inicio.localeCompare(b.inicio))[0];
    const souPastor = pastores.find((p) => p.membroId === euId);
    return {
      sugestao: sug ? { pastor: nome(sug.pastorId), inicio: sug.sugestao!.inicio } : null,
      proximo: prox ? { pastor: nome(prox.pastorId), inicio: prox.inicio } : null,
      pastorPendentes: souPastor ? pedidos.filter((p) => p.pastorId === souPastor.id && p.situacao === "aguardando" && Date.parse(p.inicio) > agora).length : null,
      // o dia do pastor: conversas confirmadas de hoje e a próxima delas
      pastorHoje: souPastor ? (() => {
        const hoje = new Date(agora - 3 * 3600e3).toISOString().slice(0, 10);
        const doDia = pedidos.filter((p) => p.pastorId === souPastor.id && p.situacao === "confirmado" && new Date(Date.parse(p.inicio) - 3 * 3600e3).toISOString().slice(0, 10) === hoje)
          .sort((a, b) => a.inicio.localeCompare(b.inicio));
        const prox = doDia.find((p) => Date.parse(p.fim) > agora);
        return { total: doDia.length, proxima: prox ? { nome: prox.membroNome, inicio: prox.inicio } : null };
      })() : null,
    };
  } catch { return null; }
}

export const appHinos = sem(async () => {
  const { exigirMembro } = await import("../server/membros");
  const { HINARIO, letraDe } = await import("./hinario");
  await exigirMembro();
  // "letra" mantém compatível o app 1.0; "partes" traz estrofes e coro separados
  return HINARIO.map((h) => ({ ...h, letra: letraDe(h) }));
});

/** Dados do Pix da igreja. A contribuição é feita no app do banco; o aplicativo não registra nada. */
export const appContribuir = sem(async () => {
  const { exigirMembro } = await import("../server/membros");
  const { obterConteudoPublico } = await import("./api");
  await exigirMembro();
  const c = await obterConteudoPublico();
  return { pix: { chave: c.contribua.pixChave, tipo: c.contribua.pixTipo, favorecido: c.contribua.pixFavorecido } };
});

/** Entrar numa reunião: registra a presença e devolve o endereço da sala. */
export const appEntrarReuniao = comValidacao((d: { id: string }) => d,
  async ({ data }) => {
    const { exigirMembro, lerReunioes, gravarReunioes } = await import("../server/membros");
    const { linkDaSala, salaAberta } = await import("./membros");
    const eu = await exigirMembro();
    const l = await lerReunioes();
    const r = l.find((x) => x.id === data.id);
    if (!r) throw new Error("Reunião não encontrada.");
    if (!salaAberta(r)) throw new Error("A sala abre 15 minutos antes do início.");
    if (!r.presencas.some((p) => p.membroId === eu.id)) {
      r.presencas.push({ membroId: eu.id, nome: eu.nome, em: new Date().toISOString() });
      await gravarReunioes(l);
    }
    return { url: linkDaSala(r.sala, eu.nome) };
  });

export const appBoletins = sem(async () => {
  const { exigirMembro } = await import("../server/membros");
  const { indice } = await import("../server/boletins");
  await exigirMembro();
  return (await indice()).filter((b) => b.publicado).slice(0, 12).map((b) => ({ id: b.id, data: b.data }));
});

/** Votações e reuniões online do membro: abertas, próximas e o histórico recente. */
export const appParticipar = sem(async () => {
  const { exigirMembro, lerReunioes } = await import("../server/membros");
  const { listarVotacoes, votosDa } = await import("../server/votacao");
  const { situacaoDa } = await import("./votacao");
  const { salaAberta } = await import("./membros");
  const eu = await exigirMembro();
  const agora = Date.now();
  const votacoes = [];
  for (const v of await listarVotacoes()) {
    const e = v.eleitores.find((x) => x.membroId === eu.id);
    if (!e || v.rascunho) continue;
    const s = situacaoDa(v);
    const fim = v.encerradaEm ?? v.fim;
    if (s === "encerrada" && agora - new Date(fim).getTime() > 120 * 864e5) continue;
    const votos = await votosDa(v.id);
    votacoes.push({
      id: v.id, titulo: v.titulo, descricao: v.descricao, situacao: s, inicio: v.inicio, fim, token: e.token, sigilo: v.sigilo,
      votou: votos.presenca.some((p) => p.eleitorId === e.id),
      participacao: { votaram: votos.presenca.length, eleitores: (await import("./votacao")).totalEsperado(v) },
    });
  }
  const ordemSit = { em_andamento: 0, agendada: 1, encerrada: 2, rascunho: 3 } as const;
  votacoes.sort((a, b) => ordemSit[a.situacao] - ordemSit[b.situacao] || (a.situacao === "encerrada" ? b.fim.localeCompare(a.fim) : a.inicio.localeCompare(b.inicio)));
  const reunioes = (await lerReunioes())
    .filter((r) => new Date(r.inicio).getTime() + r.duracaoMin * 60_000 > agora - 60 * 864e5)
    .map(({ presencas, ...r }) => {
      const fimR = new Date(r.inicio).getTime() + r.duracaoMin * 60_000;
      return { ...r, aoVivo: salaAberta({ ...r, presencas: [] }), passou: fimR < agora, participei: presencas.some((p) => p.membroId === eu.id), presentes: presencas.length };
    })
    .sort((a, b) => (a.passou === b.passou ? (a.passou ? b.inicio.localeCompare(a.inicio) : a.inicio.localeCompare(b.inicio)) : a.passou ? 1 : -1));
  return { votacoes, reunioes: [] as typeof reunioes };
});

// ─── plano de leitura da Bíblia ───
type ProgressoLeitura = { planoId: string; inicio: string; lidos: string[]; diasFeitos: string[]; lembrete: string | null };
type ResumoLeitura = { plano: string; dia: number; texto: string; data?: string; hojeFeito?: boolean };
type LeituraGuardada = ProgressoLeitura & { resumo?: ResumoLeitura; avisadoEm?: string };
const CHAVE_LEITURA = "leitura-planos";

/** Início da leitura anual com a igreja (todos começam juntos). */
const INICIO_LEITURA_ANUAL = "2027-01-01";

export const appLeitura = sem(async () => {
  const { exigirMembro } = await import("../server/membros");
  const { ler } = await import("../server/armazem");
  const eu = await exigirMembro();
  const g = ((await ler<Record<string, LeituraGuardada>>(CHAVE_LEITURA)) ?? {})[eu.id];
  if (!g) return { progresso: null };
  const { resumo: _r, avisadoEm: _a, ...progresso } = g;
  // a leitura anual da igreja começa em 01/01/2027: quem entrou antes fica inscrito para essa data
  const { diaBrasilia } = await import("./datas");
  if (progresso.planoId === "ano" && progresso.inicio < INICIO_LEITURA_ANUAL && diaBrasilia() < INICIO_LEITURA_ANUAL) progresso.inicio = INICIO_LEITURA_ANUAL;
  return { progresso };
});

/** Comunidade da leitura anual (quem leu hoje, dias seguidos, lembrar quem não leu). */
export const appComunidadeLeitura = sem(async () => {
  const { exigirMembro } = await import("../server/membros");
  const { verComunidade } = await import("../server/comunidade-leitura");
  const eu = await exigirMembro();
  return verComunidade(eu.id);
});

export const appComunidadeEntrar = comValidacao((d: { entrar: boolean }) => {
  if (typeof d?.entrar !== "boolean") throw new Error("Pedido inválido.");
  return d;
}, async ({ data }) => {
  const { exigirMembro } = await import("../server/membros");
  const { entrarNaComunidade, verComunidade } = await import("../server/comunidade-leitura");
  const { registrar } = await import("../server/armazem");
  const eu = await exigirMembro();
  await entrarNaComunidade(eu.id, data.entrar);
  await registrar(eu.nome, data.entrar ? "Entrou na comunidade da leitura" : "Saiu da comunidade da leitura", "");
  return verComunidade(eu.id);
});

export const appComunidadeLembrar = comValidacao((d: { para: string }) => {
  if (!d?.para) throw new Error("Escolha quem lembrar.");
  return d;
}, async ({ data }) => {
  const { exigirMembro } = await import("../server/membros");
  const { lembrarLeitura } = await import("../server/comunidade-leitura");
  const eu = await exigirMembro();
  return lembrarLeitura(eu, data.para);
});

export const appLeituraSalvar = comValidacao((d: { progresso: ProgressoLeitura | null; resumo?: ResumoLeitura }) => {
  const p = d?.progresso;
  if (p) {
    if (!/^[a-z0-9]{2,8}$/.test(p.planoId) || !/^\d{4}-\d{2}-\d{2}$/.test(p.inicio)) throw new Error("Plano inválido.");
    if (!Array.isArray(p.lidos) || p.lidos.length > 1300 || p.lidos.some((x) => !/^[1-3A-Z]{3}\.\d{1,3}$/.test(x))) throw new Error("Leitura inválida.");
    if (!Array.isArray(p.diasFeitos) || p.diasFeitos.length > 400 || p.diasFeitos.some((x) => !/^\d{4}-\d{2}-\d{2}$/.test(x))) throw new Error("Datas inválidas.");
    if (p.lembrete !== null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(p.lembrete)) throw new Error("Horário inválido.");
  }
  return d;
}, async ({ data }) => {
  const { exigirMembro } = await import("../server/membros");
  const { ler, gravar } = await import("../server/armazem");
  const eu = await exigirMembro();
  const todos = (await ler<Record<string, LeituraGuardada>>(CHAVE_LEITURA)) ?? {};
  if (!data.progresso) delete todos[eu.id];
  else todos[eu.id] = { ...data.progresso, ...(data.resumo ? { resumo: { plano: String(data.resumo.plano).slice(0, 60), dia: Number(data.resumo.dia) || 1, texto: String(data.resumo.texto).slice(0, 160), ...(typeof data.resumo.data === "string" ? { data: data.resumo.data.slice(0, 10), hojeFeito: Boolean(data.resumo.hojeFeito) } : {}) } } : {}), ...(todos[eu.id]?.avisadoEm ? { avisadoEm: todos[eu.id]!.avisadoEm } : {}) };
  await gravar(CHAVE_LEITURA, todos);
  return { ok: true };
});

/** Lembrete diário do plano de leitura, na hora que a pessoa escolheu (se ainda não leu hoje). */
export async function lembretesLeitura() {
  const { ler, gravar } = await import("../server/armazem");
  const { enviarPush } = await import("../server/push");
  const { emBrasilia, diaBrasilia } = await import("./datas");
  const todos = (await ler<Record<string, LeituraGuardada>>(CHAVE_LEITURA)) ?? {};
  const b = emBrasilia();
  const agoraMin = b.hora * 60 + b.minuto;
  const hoje = diaBrasilia();
  let n = 0;
  for (const [id, p] of Object.entries(todos)) {
    if (!p.lembrete || p.avisadoEm === hoje) continue;
    // inscrito, mas a leitura ainda não começou
    if (p.inicio > hoje || (p.planoId === "ano" && hoje < INICIO_LEITURA_ANUAL)) continue;
    // app novo: sabe se a leitura do dia de hoje foi feita; app antigo: qualquer dia concluído hoje
    if (p.resumo?.data ? p.resumo.data === hoje && p.resumo.hojeFeito : p.diasFeitos.includes(hoje)) continue;
    const [h, m] = p.lembrete.split(":").map(Number);
    const alvo = (h ?? 7) * 60 + (m ?? 0);
    if (agoraMin < alvo || agoraMin > alvo + 45) continue;
    p.avisadoEm = hoje;
    const estreia = p.planoId === "ano" && (hoje === INICIO_LEITURA_ANUAL || hoje === p.inicio);
    await enviarPush([id], estreia ? { titulo: "Começa hoje a leitura anual!", texto: "A igreja começa hoje a ler a Bíblia inteira junto. O dia 1 está esperando você.", dados: { tela: "leitura" } } : { titulo: "Leitura de hoje", texto: p.resumo && (!p.resumo.data || p.resumo.data === hoje) ? `${p.resumo.plano} · dia ${p.resumo.dia}: ${p.resumo.texto}` : p.resumo ? `${p.resumo.plano}: a leitura de hoje está esperando você.` : "Seu plano de leitura da Bíblia está esperando você.", dados: { tela: "leitura" } }).catch(() => null);
    n++;
  }
  if (n) await gravar(CHAVE_LEITURA, todos);
  return n;
}
