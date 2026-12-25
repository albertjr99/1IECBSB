/**
 * Atividades dos membros no aplicativo (Android e iPhone), para a administração
 * ver em "Acessos e atividades" junto com as do painel.
 *
 * - Vai para o mesmo registro do painel, com a ação começando por "[app] ".
 * - Telas abertas entram no máximo uma vez a cada 30 minutos por pessoa e tela,
 *   para o registro não encher com cada toque.
 * - Voto é secreto: registra só que a pessoa votou, nunca em quem.
 * - "Agora no app": quem usou o app nos últimos 10 minutos, onde e em que aparelho.
 */
import { gravar, ler, registrar } from "./armazem";
import { ipDoPedido as ipDe, localDoIp } from "./origem";

export const PREFIXO_APP = "[app] ";
const JANELA_TELA = 30 * 60_000;
const JANELA_PRESENCA = 2 * 60_000;
export const ONLINE_APP_MS = 10 * 60_000;

type Quem = { id: string; nome: string };
export type PresencaApp = { nome: string; em: string; area: string; plataforma: string; telas?: Record<string, string> };

/** Telas: ação de leitura → nome da área no app. */
const TELAS: Record<string, string> = {
  inicio: "Início", hinos: "Hinário", boletins: "Boletim", boletim: "Boletim", escalas: "Escalas", escala: "Escalas",
  participar: "Votações", cedula: "Votações", contribuir: "Dízimos e ofertas", calendario: "Calendário", igreja: "A igreja",
  biblia: "Bíblia", buscarBiblia: "Bíblia", ministerio: "Liderança do ministério", plantao: "Plantão do culto",
  certidoesEquipe: "Certidões da equipe", trocaCandidatos: "Escalas", candidatos: "Liderança do ministério",
  gabinete: "Gabinete pastoral", gabinetePastor: "Gabinete pastoral (pastor)", leitura: "Plano de leitura",
  sermoes: "Sermão de domingo", aoVivo: "Ao vivo", leituraComunidade: "Comunidade da leitura", leituraComunidadeEntrar: "Comunidade da leitura", leituraComunidadeLembrar: "Lembrou alguém de ler", cadastros: "Cadastros no app", cadastroDecidir: "Aprovou ou recusou cadastro", escalaNotificar: "Notificou a equipe", eventos: "Inscrições em eventos", minhasInscricoes: "Minhas inscrições", inscricaoPessoa: "Inscrições em eventos",
};

const ultimoRegistro = new Map<string, number>();
const ultimaPresenca = new Map<string, { em: number; area: string }>();

export function plataformaDe(request: Request) {
  const p = (request.headers.get("x-iecb-plataforma") ?? "").toLowerCase();
  if (p === "android") return "Android";
  if (p === "ios") return "iPhone";
  if (p === "web-iphone") return "iPhone (tela de início)";
  if (p === "web") return "Navegador";
  return "App";
}

/**
 * Por onde a pessoa usa o app, sem precisar de versão nova: o tipo de aparelho
 * vem do cabeçalho que todo app manda; o endereço antigo (Vercel) marca os
 * pedidos que repassa; e o app da Play Store é o único Android que registra
 * código de notificação do Firebase ("fcm:"). Quem instalou pela loja mas não
 * permitiu notificações ainda aparece como APK.
 */
export type CanalApp = { nome: string; canal: string; em: string };
export function canalDe(request: Request, aparelhos?: { token: string }[]) {
  const p = (request.headers.get("x-iecb-plataforma") ?? "").toLowerCase();
  const antigo = request.headers.get("x-iecb-via") === "vercel";
  const fcm = (aparelhos ?? []).some((a) => a.token?.startsWith("fcm:"));
  const apns = (aparelhos ?? []).some((a) => a.token?.startsWith("apns:"));
  // versões novas dizem de onde foram instaladas: "loja" (Play Store) ou "apk"
  const instalador = (request.headers.get("x-iecb-instalador") ?? "").toLowerCase();
  if (p === "android") {
    if (antigo || instalador === "apk") return antigo ? "Android · APK antigo" : "Android · APK";
    // sem o aviso do instalador (versões anteriores), quem está no endereço novo é da loja
    return fcm || !aparelhos ? "Android · Play Store" : "Android · Play Store (sem notificações)";
  }
  if (p === "ios") return apns || !aparelhos ? "iPhone · App Store" : "iPhone · App Store (sem notificações)";
  if (p === "web-iphone") return antigo ? "iPhone · atalho antigo" : "iPhone · atalho na tela de início";
  if (p === "web") return antigo ? "Navegador · endereço antigo" : "Navegador";
  return antigo ? "App · endereço antigo" : "App";
}

const ultimoCanal = new Map<string, { canal: string; em: number }>();
async function anotarCanal(eu: Quem, canal: string) {
  const agora = Date.now();
  const u = ultimoCanal.get(eu.id);
  if (u && u.canal === canal && agora - u.em < 6 * 3600e3) return;
  ultimoCanal.set(eu.id, { canal, em: agora });
  const mapa = (await ler<Record<string, CanalApp>>("app-canais")) ?? {};
  mapa[eu.id] = { nome: eu.nome, canal, em: new Date(agora).toISOString() };
  await gravar("app-canais", mapa);
}
export async function lerCanaisApp() {
  return (await ler<Record<string, CanalApp>>("app-canais")) ?? {};
}

/** Para tentativa sem sucesso: não guarda o login inteiro. */
const quemTentou = (login: string) => {
  const t = String(login ?? "").trim();
  if (t.includes("@")) {
    const [u, dom] = t.toLowerCase().split("@");
    return `E-mail ${u!.slice(0, 2)}•••@${dom ?? ""}`;
  }
  const d = t.replace(/\D/g, "");
  return d.length >= 8 ? `Celular final ${d.slice(-4)}` : "Alguém no app";
};

/**
 * Segurança: de onde veio o acesso (endereço IP, cidade e provedor aproximados
 * pelo IP, aparelho). A cidade vem de um serviço público de localização por IP
 * e pode errar por alguns quilômetros; provedores como Google e Apple aparecem
 * quando quem testa é a equipe de análise das lojas.
 */
function aparelhoDe(request: Request) {
  const ua = request.headers.get("user-agent") ?? "";
  const android = ua.match(/Android [\d.]+/)?.[0];
  const ios = ua.match(/(?:iPhone OS|CPU OS) ([\d_]+)/)?.[1]?.replace(/_/g, ".");
  if (android) return android;
  if (ios) return `iOS ${ios}`;
  if (/okhttp/i.test(ua)) return "app Android";
  if (/CFNetwork|Darwin/i.test(ua)) return "app iPhone";
  return "";
}
async function origemDe(request: Request) {
  const ip = ipDe(request);
  const local = await localDoIp(ip);
  return [ip && `IP ${ip}`, local, aparelhoDe(request)].filter(Boolean).join(" · ");
}
function motivoDe(resultado: unknown) {
  const m = String((resultado as { erro?: string } | null)?.erro ?? "");
  if (/incorretos/.test(m)) return "celular, e-mail ou senha não conferem";
  if (/não tem senha/.test(m)) return "conta ainda sem senha";
  if (/Informe/.test(m)) return "campos em branco";
  return m.slice(0, 80);
}

async function sobreEscala(id?: string) {
  if (!id) return "";
  try {
    const { lerEscalas } = await import("./escalas");
    const e = (await lerEscalas()).find((x) => x.id === id);
    if (!e) return "";
    const b = new Date(Date.parse(e.inicio) - 3 * 3600e3);
    return `${e.titulo} · ${String(b.getUTCDate()).padStart(2, "0")}/${String(b.getUTCMonth() + 1).padStart(2, "0")}`;
  } catch { return ""; }
}

/** O que dizer no registro para cada ação que muda alguma coisa. null = não registra. */
async function descrever(acao: string, d: Record<string, unknown>, r: unknown): Promise<[string, string] | null> {
  const s = (v: unknown) => String(v ?? "");
  switch (acao) {
    case "senha": return ["Criou ou trocou a senha do app", ""];
    case "perfil": return d.prefs && Object.keys(d).length === 1 ? ["Mudou as preferências do app", ""] : ["Atualizou o perfil", ""];
    case "informarContribuicao": return ["Informou uma contribuição", ""];
    case "entrarReuniao": return ["Entrou na reunião on-line", ""];
    case "escalaResponder": {
      const o = s(d.resposta) === "confirmado" ? "Confirmou a escala" : s(d.resposta) === "recusado" ? "Disse que não pode servir" : "Desfez a resposta da escala";
      return [o, [await sobreEscala(s(d.id)), s(d.motivo)].filter(Boolean).join(" — ")];
    }
    case "ausencia": case "escalaDias": return ["Marcou dias em que não pode servir", s(d.mes)];
    case "ausenciaRemover": return ["Tirou um período em que não podia servir", ""];
    case "escalaPrefs": return ["Mudou as preferências de escala", ""];
    case "trocaPedir": return ["Pediu troca de escala", await sobreEscala(s(d.id))];
    case "trocaCancelar": return ["Cancelou um pedido de troca", await sobreEscala(s(d.id))];
    case "trocaResponder": return [d.aceitar ? "Aceitou uma troca de escala" : "Recusou uma troca de escala", await sobreEscala(s(d.id))];
    case "escalaSalvar": return ["Salvou uma escala (liderança)", s(d.titulo)];
    case "escalaExcluir": return ["Excluiu uma escala (liderança)", ""];
    case "demoBloqueada": return ["Conta de demonstração tentou alterar algo (bloqueado)", s(d.acao)];
    case "serieSalvar": return ["Salvou uma repetição de escalas (liderança)", ""];
    case "serieExcluir": return ["Excluiu uma repetição de escalas (liderança)", ""];
    case "equipe": return ["Mudou a equipe do ministério (liderança)", ""];
    case "gradeVaga": return [d.membroId ? "Escalou uma pessoa (liderança)" : "Esvaziou uma vaga (liderança)", await sobreEscala(s(d.id))];
    case "sugerirMes": { const n = (r as { preenchidas?: number } | null)?.preenchidas ?? 0; return ["Pediu sugestões para as vagas do mês (liderança)", `${s(d.mes)} · ${n} vaga${n === 1 ? "" : "s"}`]; }
    case "publicarMes": { const n = (r as { pessoas?: number } | null)?.pessoas ?? 0; return ["Publicou as escalas do mês (liderança)", `${s(d.mes)} · ${n} pessoa${n === 1 ? "" : "s"} avisada${n === 1 ? "" : "s"}`]; }
    case "preparo": return ["Atualizou repertório / preparo da escala", await sobreEscala(s(d.id))];
    case "plantaoAvisar": return ["Avisou os líderes pelo plantão", ""];
    case "calendarioPedir": return ["Pediu datas no calendário", ""];
    case "calendarioCancelar": return ["Cancelou um pedido de datas", ""];
    case "certidaoEnviar": return ["Enviou uma certidão", ""];
    case "votar": return ["Votou", ""]; // o voto é secreto: nunca em quem
    case "sair": return ["Saiu do app", ""];
    default: return null;
  }
}

async function presenca(eu: Quem, area: string, plataforma: string) {
  const agora = Date.now();
  const u = ultimaPresenca.get(eu.id);
  if (u && agora - u.em < JANELA_PRESENCA && u.area === area) return;
  ultimaPresenca.set(eu.id, { em: agora, area });
  const mapa = (await ler<Record<string, PresencaApp>>("app-presenca")) ?? {};
  mapa[eu.id] = { ...mapa[eu.id], nome: eu.nome, em: new Date(agora).toISOString(), area, plataforma };
  // guarda só quem passou pelo app nos últimos 2 dias
  for (const [k, v] of Object.entries(mapa)) if (agora - Date.parse(v.em) > 2 * 86_400_000) delete mapa[k];
  await gravar("app-presenca", mapa);
}

export async function lerPresencaApp() {
  return (await ler<Record<string, PresencaApp>>("app-presenca")) ?? {};
}

/** Quando o registro ao vivo começou (a recuperação vai só até aí, sem repetir). */
const INICIO_REGISTRO = "atividades-app-inicio";
let inicioMarcado = false;
async function marcarInicio() {
  if (inicioMarcado) return;
  inicioMarcado = true;
  if (!(await ler<string>(INICIO_REGISTRO))) await gravar(INICIO_REGISTRO, new Date().toISOString());
}

/** Chamado pela API do app depois de cada pedido. Nunca derruba o pedido. */
export async function anotarApp(acao: string, dados: unknown, resultado: unknown, ok: boolean, request: Request) {
  try {
    await marcarInicio();
    const d = (dados && typeof dados === "object" ? dados : {}) as Record<string, unknown>;
    const plataforma = plataformaDe(request);
    if (acao === "entrar") {
      const origem = await origemDe(request);
      if (!ok) return registrar(quemTentou(String(d.login ?? "")), PREFIXO_APP + "Tentou entrar no app sem sucesso", [canalDe(request), motivoDe(resultado), origem].filter(Boolean).join(" · "));
      const m = (resultado as { membro?: Quem } | null)?.membro;
      if (m) {
        const canal = canalDe(request);
        await registrar(m.nome, PREFIXO_APP + "Entrou no app", [canal, origem].filter(Boolean).join(" · "));
        await presenca(m, "Início", canal);
        await anotarCanal(m, canal);
      }
      return;
    }
    if (!ok) return;
    const { membroAtual } = await import("./membros");
    const membro = await membroAtual();
    if (!membro) return;
    const eu = membro;
    const plataformaDetalhada = canalDe(request, membro.aparelhos);
    await anotarCanal(eu, plataformaDetalhada);
    const tela = acao === "sessao" ? "" : TELAS[acao];
    if (acao === "sessao" || tela) {
      const [o, det] = acao === "sessao" ? ["Abriu o app", plataformaDetalhada] : ["Abriu", tela!];
      const k = `${o}|${det}`;
      const agora = Date.now();
      // 1x a cada 30 min por pessoa e tela: o controle fica no banco (a Vercel usa vários servidores)
      if (agora - (ultimoRegistro.get(`${eu.id}|${k}`) ?? 0) > JANELA_TELA) {
        ultimoRegistro.set(`${eu.id}|${k}`, agora);
        const mapa = (await ler<Record<string, PresencaApp>>("app-presenca")) ?? {};
        const visto = mapa[eu.id]?.telas?.[k];
        if (!visto || agora - Date.parse(visto) > JANELA_TELA) {
          await registrar(eu.nome, PREFIXO_APP + o, det);
          const r = mapa[eu.id] ?? { nome: eu.nome, em: new Date(agora).toISOString(), area: tela || "Início", plataforma: plataformaDetalhada };
          r.telas = Object.fromEntries(Object.entries({ ...(r.telas ?? {}), [k]: new Date(agora).toISOString() }).filter(([, v]) => agora - Date.parse(v) < JANELA_TELA * 2));
          mapa[eu.id] = r;
          await gravar("app-presenca", mapa);
        }
      }
      await presenca(eu, tela || "Início", plataformaDetalhada);
      return;
    }
    const txt = await descrever(acao, d, resultado);
    if (txt) await registrar(eu.nome, PREFIXO_APP + txt[0], txt[1].slice(0, 300));
    await presenca(eu, acao === "sair" ? "" : (TELAS[acao] ?? "Escalas"), plataformaDetalhada);
  } catch (e) {
    console.error("atividade do app", e);
  }
}

/**
 * Recuperação única (pedido da administração em 09/12/2026): as atividades do
 * app desde 06/12, antes de existir este registro, a partir do que já tinha data
 * guardada. Cada uma entra com a data e a hora originais e o detalhe termina em
 * "(recuperado)". Roda uma vez, quando a tela de atividades é aberta.
 */
const DESDE_RECUPERAR = "2026-12-06T03:00:00.000Z"; // 06/12 00h em Brasília
const MARCA_RECUPERADO = "atividades-app-recuperadas-2026-12-06";
const R = " (recuperado)";

/** Ações do histórico das escalas que só quem serve faz, pelo app. */
function doHistorico(o: string): string | null {
  if (o === "Confirmou") return "Confirmou a escala";
  if (o === "Avisou que não poderá") return "Disse que não pode servir";
  if (o === "Desfez a resposta") return "Desfez a resposta da escala";
  if (o.startsWith("Pediu troca para")) return "Pediu troca de escala";
  if (o === "Cancelou o pedido de troca") return "Cancelou um pedido de troca";
  if (o.startsWith("Troca:")) return "Aceitou uma troca de escala";
  if (o === "Atualizou o repertório (ministro)") return "Atualizou repertório / preparo da escala";
  return null;
}

let recuperando: Promise<void> | null = null;
export function recuperarAtividadesApp() {
  recuperando ??= (async () => {
    if (await ler(MARCA_RECUPERADO)) return;
    await gravar(MARCA_RECUPERADO, { em: new Date().toISOString(), rodando: true });
    const itens: { em: string; autor: string; acao: string; detalhe: string }[] = [];
    const ate = (await ler<string>(INICIO_REGISTRO)) ?? new Date().toISOString();
    const depois = (em?: string | null) => !!em && em >= DESDE_RECUPERAR && em < ate;
    const { lerMembros } = await import("./membros");
    const membros = await lerMembros();
    const nomeDe = new Map(membros.map((m) => [m.id, m.nome]));
    const nomes = new Set(membros.map((m) => m.nome));
    const plat = (p: string) => (/android/i.test(p) ? "Android" : /ios/i.test(p) ? "iPhone" : /web/i.test(p) ? "iPhone (tela de início)" : "App");

    // 1. aparelhos conectados (cada um é uma entrada no app)
    for (const m of membros) for (const a of m.aparelhos ?? []) if (depois(a.em)) itens.push({ em: a.em, autor: m.nome, acao: "Entrou no app", detalhe: plat(a.plataforma) + R });

    // 2. respostas, trocas e repertório nas escalas
    try {
      const { lerEscalas } = await import("./escalas");
      for (const e of await lerEscalas()) {
        const b = new Date(Date.parse(e.inicio) - 3 * 3600e3);
        const sobre = `${e.titulo} · ${String(b.getUTCDate()).padStart(2, "0")}/${String(b.getUTCMonth() + 1).padStart(2, "0")}`;
        for (const h of e.historico ?? []) {
          const acao = doHistorico(h.o);
          if (acao && depois(h.em) && nomes.has(h.quem)) itens.push({ em: h.em, autor: h.quem, acao, detalhe: sobre + R });
        }
      }
    } catch (x) { console.error("recuperar escalas", x); }

    // 3. dias marcados como indisponível
    for (const i of (await ler<{ membroId: string; criadoEm?: string; de: string; ate: string }[]>("indisponibilidades")) ?? []) {
      const n = nomeDe.get(i.membroId);
      if (n && depois(i.criadoEm)) itens.push({ em: i.criadoEm!, autor: n, acao: "Marcou dias em que não pode servir", detalhe: (i.de === i.ate ? i.de : `${i.de} a ${i.ate}`) + R });
    }

    // 4. contribuições informadas pelo app
    for (const c of (await ler<{ membroId: string; em: string }[]>("contribuicoes")) ?? []) {
      const n = nomeDe.get(c.membroId);
      if (n && depois(c.em)) itens.push({ em: c.em, autor: n, acao: "Informou uma contribuição", detalhe: R.trim() });
    }

    // 5. votos pelo app (só que votou, nunca em quem)
    try {
      const { listarVotacoes, votosDa } = await import("./votacao");
      for (const v of await listarVotacoes()) {
        const eleitorMembro = new Map(v.eleitores.filter((x) => x.membroId).map((x) => [x.id, x.membroId!]));
        if (!eleitorMembro.size) continue;
        for (const p of (await votosDa(v.id)).presenca) {
          const n = nomeDe.get(eleitorMembro.get(p.eleitorId) ?? "");
          if (n && depois(p.em)) itens.push({ em: p.em, autor: n, acao: "Votou", detalhe: v.titulo + R });
        }
      }
    } catch (x) { console.error("recuperar votos", x); }

    itens.sort((a, b) => a.em.localeCompare(b.em));
    for (const it of itens) await registrar(it.autor, PREFIXO_APP + it.acao, it.detalhe.slice(0, 300), it.em);
    await gravar(MARCA_RECUPERADO, { em: new Date().toISOString(), recuperados: itens.length });
  })().catch((x) => { recuperando = null; console.error("recuperar atividades do app", x); });
  return recuperando;
}
