import { createFileRoute } from "@tanstack/react-router";

/**
 * Porta de entrada do aplicativo das lojas (iPhone e Android).
 * Um POST com { acao, dados }; a sessão vai no cabeçalho "Authorization: Bearer".
 * Reaproveita as mesmas funções do app web, então o painel controla tudo.
 */
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers": "content-type, authorization, x-iecb-plataforma",
};

const json = (d: unknown, status = 200) => Response.json(d, { status, headers: CORS });

type Acao = (dados: any) => Promise<unknown>;

/** Quem espera a aprovação também guarda o aparelho, para ser avisado quando for aprovado. */
async function membroParaAparelho() {
  const { membroAtual } = await import("@/server/membros");
  const m = await membroAtual();
  if (!m) throw new Error("Entre novamente no aplicativo.");
  if (m.situacao === "inativo") throw new Error("Seu acesso ao aplicativo está desativado. Fale com a secretaria.");
  return m;
}

const ACOES: Record<string, Acao> = {
  async sessao() {
    const { appSessao } = await import("@/lib/api-app");
    return appSessao();
  },
  async entrar(d) {
    const { appEntrar } = await import("@/lib/api-app");
    const { tokenDoMembro } = await import("@/server/membros");
    const r = await appEntrar({ data: d });
    return { ...r, token: tokenDoMembro(r.membro) };
  },
  async cadastrar(d) {
    const { appCadastrar } = await import("@/lib/api-app");
    const { tokenDoMembro } = await import("@/server/membros");
    const r = await appCadastrar({ data: d });
    return { ...r, token: tokenDoMembro(r.membro) };
  },
  async recuperarPergunta() { const { perguntaRecuperacao } = await import("@/server/recuperar-senha"); return perguntaRecuperacao(); },
  async senha(d) { const { appDefinirSenha } = await import("@/lib/api-app"); return appDefinirSenha({ data: d }); },
  async perfil(d) { const { appAtualizarPerfil } = await import("@/lib/api-app"); return appAtualizarPerfil({ data: d }); },
  async inicio() { const { appInicio } = await import("@/lib/api-app"); return appInicio(); },
  async devocional(d) { const { mesDevocional } = await import("@/server/devocional"); return mesDevocional(d?.mes); },
  async hinos() { const { appHinos } = await import("@/lib/api-app"); return appHinos(); },
  async contribuir() { const { appContribuir } = await import("@/lib/api-app"); return appContribuir(); },
  async entrarReuniao(d) { const { appEntrarReuniao } = await import("@/lib/api-app"); return appEntrarReuniao({ data: d }); },
  // eventos com inscrição pelo app
  async eventos() { const { appEventos } = await import("@/server/inscricoes"); return appEventos(); },
  async eventoInscrever(d) { const { appEventoInscrever } = await import("@/server/inscricoes"); return appEventoInscrever({ data: d }); },
  async eventoCancelar(d) { const { appEventoCancelar } = await import("@/server/inscricoes"); return appEventoCancelar({ data: d }); },
  // sermão de domingo
  async cadastros() { const { appCadastros } = await import("@/lib/api-app"); return appCadastros(); },
  async cadastroDecidir(d) { const { appCadastroDecidir } = await import("@/lib/api-app"); return appCadastroDecidir({ data: d }); },
  async leituraComunidade() { const { appComunidadeLeitura } = await import("@/lib/api-app"); return appComunidadeLeitura(); },
  async leituraComunidadeEntrar(d) { const { appComunidadeEntrar } = await import("@/lib/api-app"); return appComunidadeEntrar({ data: d }); },
  async leituraComunidadeLembrar(d) { const { appComunidadeLembrar } = await import("@/lib/api-app"); return appComunidadeLembrar({ data: d }); },
  async aoVivo() { const { appAoVivo } = await import("@/lib/api-app"); return appAoVivo(); },
  async sermoes() { const { appSermoes } = await import("@/server/sermao"); return appSermoes(); },
  // plano de leitura da Bíblia
  async leitura() { const { appLeitura } = await import("@/lib/api-app"); return appLeitura(); },
  async leituraSalvar(d) { const { appLeituraSalvar } = await import("@/lib/api-app"); return appLeituraSalvar({ data: d }); },
  // gabinete pastoral
  async gabinete() { const { appGabinete } = await import("@/server/gabinete-acoes"); return appGabinete(); },
  async gabineteAgenda(d) { const { appGabineteAgenda } = await import("@/server/gabinete-acoes"); return appGabineteAgenda({ data: d }); },
  async minhasInscricoes() { const { appMinhasInscricoes } = await import("@/server/inscricoes"); return appMinhasInscricoes(); },
  // reuniões online (vídeo em grupo)
  async reunioes() { const { appReunioes } = await import("@/server/reunioes"); return appReunioes(); },
  async reuniaoCriar(d) { const { appReuniaoCriar } = await import("@/server/reunioes"); return appReuniaoCriar(d); },
  async reuniaoCancelar(d) { const { appReuniaoCancelar } = await import("@/server/reunioes"); return appReuniaoCancelar(d); },
  async ebd() { const { appEbd } = await import("@/server/ebd"); return appEbd(); },
  async ebdPresenca(d) { const { appEbdPresenca } = await import("@/server/ebd"); return appEbdPresenca(d as never); },
  async ebdChamada(d) { const { appEbdChamada } = await import("@/server/ebd"); return appEbdChamada(d as { domingo?: string }); },
  async ebdLicao(d) { const { appEbdLicao } = await import("@/server/ebd"); return appEbdLicao(d as never); },
  async ebdChamadaPdf(d) { const { appEbdChamadaPdf } = await import("@/server/ebd"); return appEbdChamadaPdf(d as { domingo?: string }); },
  async ebdMarcar(d) { const { appEbdMarcar } = await import("@/server/ebd"); return appEbdMarcar(d as never); },
  async reuniaoLink(d) { const { appReuniaoLink } = await import("@/server/reunioes"); return appReuniaoLink(d as { id: string; ativar: boolean }); },
  async reuniaoEntrar(d) { const { appReuniaoEntrar } = await import("@/server/reunioes"); return appReuniaoEntrar(d); },
  async inscricaoPessoa(d) { const { appInscricaoPessoa } = await import("@/server/inscricoes"); return appInscricaoPessoa({ data: d }); },
  async membrosBusca(d) { const { appMembrosBusca } = await import("@/server/gabinete-acoes"); return appMembrosBusca({ data: d }); },
  async gabinetePedir(d) { const { appGabinetePedir } = await import("@/server/gabinete-acoes"); return appGabinetePedir({ data: d }); },
  async gabineteCancelar(d) { const { appGabineteCancelar } = await import("@/server/gabinete-acoes"); return appGabineteCancelar({ data: d }); },
  async gabineteSugestao(d) { const { appGabineteSugestao } = await import("@/server/gabinete-acoes"); return appGabineteSugestao({ data: d }); },
  async gabinetePastor() { const { appGabinetePastor } = await import("@/server/gabinete-acoes"); return appGabinetePastor(); },
  async gabineteHorarios(d) { const { appGabineteHorarios } = await import("@/server/gabinete-acoes"); return appGabineteHorarios({ data: d as { faixas: [] } }); },
  async gabineteBloqueio(d) { const { appGabineteBloqueio } = await import("@/server/gabinete-acoes"); return appGabineteBloqueio({ data: d as { acao: "fechar" | "reabrir" } }); },
  async gabineteResponder(d) { const { appGabineteResponder } = await import("@/server/gabinete-acoes"); return appGabineteResponder({ data: d }); },
  // escalas dos ministérios
  async escalas() { const { escInicio } = await import("@/lib/api-escalas"); return escInicio(); },
  async ministeriosAdmin() { const { escAdminMinisterios } = await import("@/lib/api-escalas"); return escAdminMinisterios(); },
  async escala(d) { const { escVer } = await import("@/lib/api-escalas"); return escVer({ data: d }); },
  async escalaResponder(d) { const { escResponder } = await import("@/lib/api-escalas"); return escResponder({ data: d }); },
  async ausencia(d) { const { escAusencia } = await import("@/lib/api-escalas"); return escAusencia({ data: d }); },
  async ausenciaRemover(d) { const { escAusenciaRemover } = await import("@/lib/api-escalas"); return escAusenciaRemover({ data: d }); },
  async ministerio(d) { const { escMinisterio } = await import("@/lib/api-escalas"); return escMinisterio({ data: d }); },
  async escalaSalvar(d) { const { escSalvar } = await import("@/lib/api-escalas"); return escSalvar({ data: d }); },
  async escalaExcluir(d) { const { escExcluir } = await import("@/lib/api-escalas"); return escExcluir({ data: d }); },
  async serieSalvar(d) { const { escSerieSalvar } = await import("@/lib/api-escalas"); return escSerieSalvar({ data: d }); },
  async serieExcluir(d) { const { escSerieExcluir } = await import("@/lib/api-escalas"); return escSerieExcluir({ data: d }); },
  async equipe(d) { const { escEquipe } = await import("@/lib/api-escalas"); return escEquipe({ data: d }); },
  async equipeVer(d) { const { escEquipeVer } = await import("@/lib/api-escalas"); return escEquipeVer({ data: d }); },
  async escalaNotificar(d) { const { escNotificar } = await import("@/lib/api-escalas"); return escNotificar({ data: d }); },
  async escalaPrefs(d) { const { escPrefs } = await import("@/lib/api-escalas"); return escPrefs({ data: d }); },
  async escalaDias(d) { const { escDias } = await import("@/lib/api-escalas"); return escDias({ data: d }); },
  async trocaCandidatos(d) { const { escTrocaCandidatos } = await import("@/lib/api-escalas"); return escTrocaCandidatos({ data: d }); },
  async trocaPedir(d) { const { escTrocaPedir } = await import("@/lib/api-escalas"); return escTrocaPedir({ data: d }); },
  async trocaCancelar(d) { const { escTrocaCancelar } = await import("@/lib/api-escalas"); return escTrocaCancelar({ data: d }); },
  async trocaResponder(d) { const { escTrocaResponder } = await import("@/lib/api-escalas"); return escTrocaResponder({ data: d }); },
  async candidatos(d) { const { escCandidatos } = await import("@/lib/api-escalas"); return escCandidatos({ data: d }); },
  async gradeVaga(d) { const { escGradeVaga } = await import("@/lib/api-escalas"); return escGradeVaga({ data: d }); },
  async sugerirMes(d) { const { escSugerirMes } = await import("@/lib/api-escalas"); return escSugerirMes({ data: d }); },
  async publicarMes(d) { const { escPublicarMes } = await import("@/lib/api-escalas"); return escPublicarMes({ data: d }); },
  async preparo(d) { const { escPreparo } = await import("@/lib/api-escalas"); return escPreparo({ data: d }); },
  // repertório do louvor (Drive da igreja + músicas da equipe)
  async repertorio() { const { repLista } = await import("@/lib/api-repertorio"); return repLista(); },
  async repertorioCifra(d) { const { repCifra } = await import("@/lib/api-repertorio"); return repCifra(d); },
  async repertorioSalvar(d) { const { repSalvar } = await import("@/lib/api-repertorio"); return repSalvar(d); },
  async repertorioCifraSalvar(d) { const { repCifraSalvar } = await import("@/lib/api-repertorio"); return repCifraSalvar(d as { id: string; texto: string }); },
  async repertorioCifraHistorico(d) { const { repCifraHistorico } = await import("@/lib/api-repertorio"); return repCifraHistorico(d as { id: string }); },
  async repertorioCifraRestaurar(d) { const { repCifraRestaurar } = await import("@/lib/api-repertorio"); return repCifraRestaurar(d as { id: string; mudanca: string }); },
  async repertorioExcluir(d) { const { repExcluir } = await import("@/lib/api-repertorio"); return repExcluir(d); },
  // calendário do próximo ano (líderes) e certidões do infantil
  async calendario() { const { agVer } = await import("@/lib/api-secretaria"); return agVer(); },
  async calendarioPedir(d) { const { agPedir } = await import("@/lib/api-secretaria"); return agPedir({ data: d }); },
  async calendarioCancelar(d) { const { agCancelar } = await import("@/lib/api-secretaria"); return agCancelar({ data: d }); },
  async certidoesEquipe(d) { const { certEquipe } = await import("@/lib/api-secretaria"); return certEquipe({ data: d }); },
  async certidaoLink(d) { const { certLink } = await import("@/lib/api-secretaria"); return certLink({ data: d }); },
  async certidaoEnviar(d) { const { certEnviarApp } = await import("@/lib/api-secretaria"); return certEnviarApp({ data: d }); },
  async participar() { const { appParticipar } = await import("@/lib/api-app"); return appParticipar(); },
  async boletins() { const { appBoletins } = await import("@/lib/api-app"); return appBoletins(); },
  async boletim(d: { data: string }) {
    const { exigirMembro } = await import("@/server/membros");
    const { obterPorData } = await import("@/server/boletins");
    await exigirMembro();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d?.data ?? "")) throw new Error("Data inválida.");
    return obterPorData(d.data);
  },
  /** Um livro da Bíblia (ARA ou NVI). */
  async biblia(d: { versao: string; livro: string }) {
    const { exigirMembro } = await import("@/server/membros");
    const { lerLivroBiblia } = await import("@/server/biblia");
    await exigirMembro();
    const l = await lerLivroBiblia(d?.versao ?? "", d?.livro ?? "");
    if (!l) throw new Error("Este livro ainda não foi carregado no aplicativo.");
    return l;
  },
  /** Procura palavras na Bíblia. */
  async buscarBiblia(d: { versao: string; termo: string; testamento?: "AT" | "NT" }) {
    const { exigirMembro } = await import("@/server/membros");
    const { buscarNaBiblia } = await import("@/server/biblia");
    await exigirMembro();
    if (!d?.termo || d.termo.trim().length < 2) throw new Error("Digite ao menos uma palavra.");
    return buscarNaBiblia(d.versao ?? "ara", d.termo.slice(0, 80), d.testamento);
  },
  /** Informações da igreja: contatos, endereço, redes, programação e eventos. */
  async igreja() {
    const { exigirMembro } = await import("@/server/membros");
    const { obterConteudoPublico } = await import("@/lib/api");
    await exigirMembro();
    const c = await obterConteudoPublico();
    const hoje = new Date().toISOString().slice(0, 10);
    return {
      geral: c.geral,
      programacao: { titulo: c.programacao.titulo, aviso: c.programacao.aviso, dias: c.programacao.dias },
      eventos: c.eventos.itens.filter((e) => e.publicado !== false && (e.dataFim || e.data) >= hoje).sort((a, b) => a.data.localeCompare(b.data)).slice(0, 8),
      contribua: { texto: c.contribua.texto, versiculo: c.contribua.versiculo, referencia: c.contribua.referencia, contas: c.contribua.contas },
    };
  },
  async votacoesOrganizar() { const { appVotOrganizar } = await import("@/server/votacao-app"); return appVotOrganizar(); },
  async votacaoSalvar(d) { const { appVotSalvar } = await import("@/server/votacao-app"); return appVotSalvar(d as never); },
  async votacaoGestao(d) { const { appVotGestao } = await import("@/server/votacao-app"); return appVotGestao(d as { id: string }); },
  async votacaoAcao(d) { const { appVotAcao } = await import("@/server/votacao-app"); return appVotAcao(d as never); },
  async cedula(d: { token: string }) {
    const eu = await membroDoVoto(d?.token);
    const { cedulaPorToken } = await import("@/lib/api-votacao");
    void eu;
    return cedulaPorToken(d.token);
  },
  async votar(d: { token: string; opcao: string }) {
    await membroDoVoto(d?.token);
    const { votarPorToken } = await import("@/lib/api-votacao");
    return votarPorToken(d.token, d.opcao);
  },
  /** Chave pública para o app da tela de início assinar as notificações (Web Push). */
  async pushChave() {
    await membroParaAparelho();
    const { chavesWebPush } = await import("@/server/push");
    return { chave: (await chavesWebPush()).publicKey };
  },
  /** Guarda o aparelho para receber notificações. */
  async aparelho(d: { token: string; plataforma: string }) {
    const { lerMembros, gravarMembros } = await import("@/server/membros");
    const eu = await membroParaAparelho();
    if (!/^Expo(nent)?PushToken\[[\w-]+\]$/.test(d?.token ?? "") && !/^fcm:[\w:.-]{20,4096}$/.test(d?.token ?? "") && !/^apns:[0-9a-fA-F]{32,200}$/.test(d?.token ?? "") && !webPushValido(d?.token)) throw new Error("Aparelho inválido.");
    const l = await lerMembros();
    for (const m of l) if (m.aparelhos) m.aparelhos = m.aparelhos.filter((a) => a.token !== d.token); // aparelho trocou de dono
    const m = l.find((x) => x.id === eu.id)!;
    m.aparelhos = [{ token: d.token, plataforma: String(d.plataforma ?? "").slice(0, 12), em: new Date().toISOString() }, ...(m.aparelhos ?? [])].slice(0, 5);
    await gravarMembros(l);
    return { ok: true };
  },
  async sair(d: { aparelho?: string }) {
    const { membroAtual, lerMembros, gravarMembros } = await import("@/server/membros");
    const eu = await membroAtual();
    if (eu && d?.aparelho) {
      const l = await lerMembros();
      const m = l.find((x) => x.id === eu.id);
      if (m?.aparelhos) { m.aparelhos = m.aparelhos.filter((a) => a.token !== d.aparelho); await gravarMembros(l); }
    }
    return { ok: true };
  },
  /** Exigência das lojas: o membro pode apagar a própria conta pelo app. */
  async excluirConta(d: { senha: string }) {
    const { membroAtual, lerMembros, gravarMembros, autenticarMembro } = await import("@/server/membros");
    const { registrar } = await import("@/server/armazem");
    const eu = await membroAtual();
    if (!eu) throw new Error("Entre novamente no aplicativo.");
    if (!autenticarMembro(eu, d?.senha ?? "")) throw new Error("Senha incorreta.");
    await gravarMembros((await lerMembros()).filter((m) => m.id !== eu.id));
    await registrar(eu.nome, "Excluiu a própria conta do aplicativo", eu.celular);
    return { ok: true };
  },
};

/** O link de voto precisa ser do próprio membro logado. */
async function membroDoVoto(token: string) {
  const { exigirMembro } = await import("@/server/membros");
  const { acharPorToken } = await import("@/server/votacao");
  const eu = await exigirMembro();
  const r = await acharPorToken(token ?? "");
  if (!r || r.e.membroId !== eu.id) throw new Error("Esta votação não está disponível para você.");
  return eu;
}

/**
 * Ações que só leem. A conta de demonstração (nome com "teste" ou "demonstração",
 * usada pelas lojas na análise e pelo robô de testes do Google) só pode fazer
 * estas; qualquer outra é recusada antes de chegar ao servidor de dados.
 */
const SO_LEITURA = new Set([
  "sessao", "entrar", "sair", "aparelho", "pushChave", "recuperarPergunta",
  "inicio", "devocional", "hinos", "contribuir", "eventos", "leituraComunidade", "aoVivo", "sermoes", "leitura",
  "gabinete", "gabineteAgenda", "gabinetePastor", "minhasInscricoes", "reunioes", "ebd", "ebdLicao",
  "escalas", "escala", "ministerio", "equipeVer", "repertorio", "repertorioCifra", "repertorioCifraHistorico",
  "calendario", "participar", "boletins", "boletim", "biblia", "buscarBiblia", "igreja", "cedula",
]);
const ehContaDemo = (nome: string) => /\bteste\b|demonstra/i.test(nome);

async function tratar(request: Request) {
  let corpo: { acao?: string; dados?: unknown };
  try { corpo = await request.json(); } catch { return json({ erro: "Pedido inválido." }, 400); }
  // esqueci a senha: precisa do IP para limitar tentativas
  if (corpo.acao === "recuperarSenha") {
    try {
      const { recuperarSenha } = await import("@/server/recuperar-senha");
      const { ipDoPedido } = await import("@/server/origem");
      return json({ ok: true, dados: await recuperarSenha(corpo.dados as { celular: string; nascimento: string; pastor: string }, ipDoPedido(request) || "sem-ip") });
    } catch (e) { return json({ erro: e instanceof Error ? e.message : "Erro inesperado." }, 400); }
  }
  const fn = corpo.acao ? ACOES[corpo.acao] : undefined;
  if (!fn) return json({ erro: "Ação desconhecida." }, 404);
  const { anotarApp } = await import("@/server/atividades-app");
  // versão antiga do app (abaixo da mínima definida no painel): tela de aviso para atualizar
  const { bloqueioDeVersao } = await import("@/server/versao-app");
  const velha = await bloqueioDeVersao(request).catch(() => null);
  if (velha) return json({ ok: false, erro: velha.texto, manutencao: true, titulo: velha.titulo, texto: velha.texto }, 503);
  // app instalado por arquivo (APK): descontinuado, só o da Play Store
  const { bloqueioDeApk } = await import("@/server/versao-app");
  const apk = await bloqueioDeApk(request, await import("@/server/membros").then((x) => x.membroAtual()).catch(() => null)).catch(() => null);
  if (apk) return json({ ok: false, erro: apk.texto, manutencao: true, titulo: apk.titulo, texto: apk.texto }, 503);
  // conta de demonstração (a que a Apple e o Google usam na análise): só olha, não muda nada
  if (!SO_LEITURA.has(corpo.acao!)) {
    const eu = await import("@/server/membros").then((x) => x.membroAtual()).catch(() => null);
    if (eu && ehContaDemo(eu.nome)) {
      await anotarApp("demoBloqueada", { acao: corpo.acao }, null, true, request).catch(() => {});
      return json({ erro: "Conta de demonstração: esta ação fica desativada para não alterar os dados reais da igreja." }, 400);
    }
  }
  try {
    const dados = (await fn(corpo.dados ?? {})) ?? null;
    await anotarApp(corpo.acao!, corpo.dados, dados, true, request); // atividades para a administração
    return json({ ok: true, dados });
  } catch (e) {
    if (corpo.acao === "entrar") await anotarApp("entrar", corpo.dados, { erro: e instanceof Error ? e.message : "" }, false, request);
    const msg = e instanceof Error ? e.message : "Erro inesperado.";
    const sessao = /Entre novamente/.test(msg);
    return json({ erro: msg, sessao }, sessao ? 401 : 400);
  }
}

export const Route = createFileRoute("/api/m")({
  server: {
    handlers: {
      POST: ({ request }) => tratar(request),
      OPTIONS: () => new Response(null, { status: 204, headers: CORS }),
    },
  },
});

/** Assinatura de Web Push: "web:" + JSON com endpoint https e as chaves do navegador. */
function webPushValido(t?: string) {
  if (!t?.startsWith("web:") || t.length > 2000) return false;
  try {
    const s = JSON.parse(t.slice(4)) as { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
    return typeof s.endpoint === "string" && s.endpoint.startsWith("https://") && !!s.keys?.p256dh && !!s.keys?.auth;
  } catch { return false; }
}
