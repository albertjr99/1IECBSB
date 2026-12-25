/**
 * Escalas dos ministérios — funções de servidor do app (web e lojas) e do painel.
 *
 * Membro: vê as escalas em que está, confirma ou avisa que não poderá, e marca
 * as datas em que estará fora. Líder: monta, publica e repete escalas, cuida
 * das funções e de quem serve no ministério. Painel: cria ministérios e define
 * a liderança.
 */
import { createServerFn } from "@tanstack/react-start";
import { choques as choquesRegra, diaDe as diaDeRegra, indisponivelEm as indisponivelRegra, mesDe as mesDeRegra } from "./escalas";
import type { Escala, Indisponibilidade, ItemRoteiro, MinisterioApp, Musica, PrefsEscala, Resposta, Serie, TemaEscala } from "./escalas";

type Nomes = Record<string, string>;

export type VagaVista = {
  id: string; funcaoId: string; funcao: string; membroId?: string; nome?: string; foto?: string; resposta: Resposta; motivo?: string; respondidoEm?: string;
  /** troca pedida: para quem (id e nome) */
  troca?: { para: string; paraNome: string; pedidoEm: string };
  /** só a liderança vê: sugerida na grade, ainda não enviada */
  sugerida?: boolean;
};

export type EscalaVista = {
  id: string; ministerioId: string; ministerio: string; icone: string; titulo: string; inicio: string; local?: string; observacoes?: string;
  situacao: Escala["situacao"]; serieId?: string; vagas: VagaVista[]; roteiro: ItemRoteiro[]; musicas: Musica[];
  traje?: string; tema?: TemaEscala;
  /** ids das vagas do membro que está vendo */
  minhas: string[]; confirmados: number; preenchidas: number; total: number;
  historico?: Escala["historico"];
  /** pode editar as músicas: líder, ou o(a) ministro(a) escalado(a) */
  podeRepertorio?: boolean;
};

/** Versão da foto de cada membro (o app busca a imagem em /api/foto/<id>?v=…). */
type Fotos = Record<string, string>;
let fotosAtuais: Fotos = {};

/** Quem está escalado como ministro(a) do louvor numa escala também edita o repertório dela. */
function ministroDa(e: Escala, m: MinisterioApp, euId: string) {
  if (!m.repertorio) return false;
  const ministro = new Set(m.funcoes.filter((f) => /ministr/i.test(f.nome)).map((f) => f.id));
  return e.vagas.some((v) => v.membroId === euId && !v.sugerida && v.resposta !== "recusado" && ministro.has(v.funcaoId));
}

function vista(e: Escala, m: MinisterioApp, nomes: Nomes, euId: string, lider: boolean): EscalaVista {
  const fn = new Map(m.funcoes.map((f) => [f.id, f.nome]));
  const ordem = new Map(m.funcoes.map((f, i) => [f.id, i]));
  const vagas = [...e.vagas]
    .sort((a, b) => (ordem.get(a.funcaoId) ?? 99) - (ordem.get(b.funcaoId) ?? 99))
    .map((v) => {
      // quem não lidera não vê as sugestões ainda não enviadas
      const oculta = v.sugerida && !lider;
      const membroId = oculta ? undefined : v.membroId;
      return {
        id: v.id, funcaoId: v.funcaoId, funcao: fn.get(v.funcaoId) ?? "Função removida", membroId, nome: membroId ? nomes[membroId] ?? "Membro removido" : undefined, foto: membroId ? fotosAtuais[membroId] : undefined,
        resposta: oculta ? ("pendente" as const) : v.resposta, respondidoEm: v.respondidoEm, ...(lider || v.membroId === euId ? { motivo: v.motivo } : {}),
        ...(v.troca && (lider || v.membroId === euId || v.troca.para === euId) ? { troca: { ...v.troca, paraNome: nomes[v.troca.para] ?? "" } } : {}),
        ...(lider && v.sugerida ? { sugerida: true } : {}),
      };
    });
  return {
    id: e.id, ministerioId: m.id, ministerio: m.nome, icone: m.icone, titulo: e.titulo, inicio: e.inicio, local: e.local, observacoes: e.observacoes,
    situacao: e.situacao, serieId: e.serieId, vagas, roteiro: e.roteiro, musicas: e.musicas, traje: e.traje, tema: e.tema,
    minhas: e.vagas.filter((v) => v.membroId === euId && !v.sugerida).map((v) => v.id),
    confirmados: e.vagas.filter((v) => v.membroId && !v.sugerida && v.resposta === "confirmado").length,
    preenchidas: e.vagas.filter((v) => v.membroId && (lider || !v.sugerida)).length, total: e.vagas.length,
    ...(lider ? { historico: e.historico.slice(-30) } : {}),
    ...(m.repertorio && (lider || ministroDa(e, m, euId)) ? { podeRepertorio: true } : {}),
  };
}

async function nomesDosMembros(): Promise<Nomes> {
  const { lerMembros } = await import("../server/membros");
  const { versaoDaFoto } = await import("../server/fotos-membros");
  const l = await lerMembros();
  fotosAtuais = Object.fromEntries(l.filter((m) => m.foto).map((m) => [m.id, versaoDaFoto(m.foto!)]));
  return Object.fromEntries(l.map((m) => [m.id, m.nome]));
}

async function avisar(ids: string[], titulo: string, texto: string, escalaId: string) {
  if (!ids.length) return;
  const { enviarPush } = await import("../server/push");
  await enviarPush([...new Set(ids)], { titulo, texto, dados: { tela: "escala", id: escalaId } });
}

/** Ministério com crianças: ninguém sem certidão válida na data entra na escala. */
async function conferirCertidoes(m: MinisterioApp, ids: string[], inicio: string) {
  const { exigeCertidao } = await import("./secretaria");
  if (!exigeCertidao(m) || !ids.length) return;
  const { semCertidaoValida } = await import("../server/secretaria");
  const { diaDe } = await import("./escalas");
  const fora = await semCertidaoValida([...new Set(ids)], diaDe(inicio));
  if (!fora.size) return;
  const nomes = await nomesDosMembros();
  const lista = [...fora].map((id) => nomes[id] ?? "alguém").join(", ");
  throw new Error(`Sem certidão de antecedentes válida nesta data: ${lista}. Para servir com crianças, a certidão precisa estar em dia. Fale com a secretaria.`);
}

const quandoCurto = async (iso: string) => {
  const { dataComDia, hora } = await import("./datas");
  const { diaDe } = await import("./escalas");
  return `${dataComDia(diaDe(iso))} às ${hora(iso)}`;
};

// ─── Membro ─────────────────────────────────────────────────────────────────

/** Tela "Escalas": meus ministérios, próximas escalas e minhas ausências. */
export const escInicio = createServerFn({ method: "GET" }).handler(async () => {
  const { exigirMembro } = await import("../server/membros");
  const { lerMinisterios, lerEscalas, lerIndisponibilidades, ehLider } = await import("../server/escalas");
  const eu = await exigirMembro();
  const ms = await lerMinisterios();
  const meus = ms.filter((m) => m.membros.some((x) => x.membroId === eu.id));
  const nomes = await nomesDosMembros();
  const desde = Date.now() - 4 * 3600e3;
  const escalas = await lerEscalas();
  const porId = new Map(ms.map((m) => [m.id, m]));
  const proximas = escalas
    .filter((e) => e.situacao === "publicada" && new Date(e.inicio).getTime() > desde && e.vagas.some((v) => v.membroId === eu.id && !v.sugerida))
    .map((e) => vista(e, porId.get(e.ministerioId)!, nomes, eu.id, ehLider(porId.get(e.ministerioId)!, eu.id)))
    .filter((e) => e.ministerio);
  const recentes = escalas
    .filter((e) => e.situacao === "publicada" && new Date(e.inicio).getTime() <= desde && new Date(e.inicio).getTime() > Date.now() - 60 * 864e5 && e.vagas.some((v) => v.membroId === eu.id && !v.sugerida))
    .reverse().slice(0, 8)
    .map((e) => vista(e, porId.get(e.ministerioId)!, nomes, eu.id, false));
  return {
    ministerios: meus.map((m) => {
      const eu2 = m.membros.find((x) => x.membroId === eu.id)!;
      const fn = new Map(m.funcoes.map((f) => [f.id, f.nome]));
      const futuras = escalas.filter((e) => e.ministerioId === m.id && new Date(e.inicio).getTime() > desde);
      return {
        id: m.id, nome: m.nome, icone: m.icone, lider: Boolean(eu2.lider), repertorio: m.repertorio, funcoes: eu2.funcoes.map((f) => fn.get(f)).filter(Boolean) as string[],
        pessoas: m.membros.length,
        rascunhos: eu2.lider ? futuras.filter((e) => e.situacao === "rascunho").length : 0,
        recusas: eu2.lider ? futuras.filter((e) => e.situacao === "publicada" && e.vagas.some((v) => v.resposta === "recusado")).length : 0,
      };
    }),
    proximas,
    recentes,
    pendentes: proximas.reduce((n, e) => n + e.vagas.filter((v) => v.membroId === eu.id && !v.sugerida && v.resposta === "pendente").length, 0)
      + escalas.filter((e) => e.situacao === "publicada" && new Date(e.inicio).getTime() > Date.now()).reduce((n, e) => n + e.vagas.filter((v) => v.troca?.para === eu.id).length, 0),
    ausencias: (await lerIndisponibilidades()).filter((i) => i.membroId === eu.id).sort((a, b) => a.de.localeCompare(b.de)),
    ...(await extrasDoVoluntario(eu.id, meus, escalas, porId, nomes)),
    lideranca: resumoLideranca(meus.filter((m) => ehLider(m, eu.id)), escalas, nomes, await (await import("../server/mensagens-lider")).lerMensagensLider(), eu.id),
  };
});

/**
 * Participar › Notificar: a liderança manda uma mensagem (notificação no
 * celular e aviso na área do escalado) para quem escolher da equipe, ou para todos.
 */
export const escNotificar = createServerFn({ method: "POST" })
  .validator((d: { ministerioId: string; para: string[] | "todos"; texto: string }) => {
    if (!d?.ministerioId) throw new Error("Escolha o ministério.");
    const t = (d.texto ?? "").trim();
    if (t.length < 3) throw new Error("Escreva a mensagem.");
    if (t.length > 300) throw new Error("A mensagem pode ter até 300 letras.");
    if (d.para !== "todos" && (!Array.isArray(d.para) || !d.para.length)) throw new Error("Escolha quem vai receber.");
    return { ...d, texto: t };
  })
  .handler(async ({ data }) => {
    const { exigirMembro } = await import("../server/membros");
    const { lerMinisterios, ehLider } = await import("../server/escalas");
    const { lerMensagensLider, gravarMensagensLider } = await import("../server/mensagens-lider");
    const { enviarPush } = await import("../server/push");
    const { registrar } = await import("../server/armazem");
    const eu = await exigirMembro();
    const m = (await lerMinisterios()).find((x) => x.id === data.ministerioId);
    if (!m || !(ehLider(m, eu.id) || (await (await import("../server/escalas")).ehAdminApp(eu.id)))) throw new Error("Só a liderança do ministério pode mandar mensagens para a equipe.");
    const equipe = new Set(m.membros.map((x) => x.membroId));
    const para = (data.para === "todos" ? [...equipe] : data.para.filter((id) => equipe.has(id))).filter((id) => id !== eu.id);
    if (!para.length) throw new Error("Escolha ao menos uma pessoa da equipe.");
    const l = await lerMensagensLider();
    const umaHora = new Date(Date.now() - 3600e3).toISOString();
    if (l.filter((x) => x.de === eu.id && x.em >= umaHora).length >= 10) throw new Error("Você já mandou 10 mensagens na última hora. Espere um pouco.");
    const msg = { id: `n${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, ministerioId: m.id, de: eu.id, deNome: eu.nome, para, texto: data.texto, em: new Date().toISOString() };
    await gravarMensagensLider([...l, msg]);
    const r = await enviarPush(para, { titulo: `${m.nome} · ${eu.nome.split(" ")[0]}`, texto: data.texto, dados: { tela: "escalas-avisos" } });
    await registrar(eu.nome, `Notificou a equipe (${m.nome})`, `${para.length} pessoa(s)`);
    return { pessoas: para.length, aparelhos: r.aparelhos };
  });

/**
 * Área do líder: o que pede atenção em cada ministério que a pessoa lidera
 * (recusas, vagas vazias, trocas em aberto, rascunhos) e o preenchimento do mês.
 */
function resumoLideranca(lidera: MinisterioApp[], escalas: Escala[], nomes: Nomes, mensagens: import("../server/mensagens-lider").MensagemLider[] = [], euId = "") {
  const agora = Date.now();
  const mes = new Date(agora - 3 * 3600e3).toISOString().slice(0, 7);
  return lidera.map((m) => {
    const fn = new Map(m.funcoes.map((f) => [f.id, f.nome]));
    const futuras = escalas.filter((e) => e.ministerioId === m.id && new Date(e.inicio).getTime() > agora).sort((a, b) => a.inicio.localeCompare(b.inicio));
    const doMes = escalas.filter((e) => e.ministerioId === m.id && new Date(new Date(e.inicio).getTime() - 3 * 3600e3).toISOString().startsWith(mes));
    type Pend = { tipo: "recusa" | "vazia" | "troca" | "rascunho"; escalaId: string; titulo: string; inicio: string; funcao: string; nome: string };
    const pend: Pend[] = [];
    for (const e of futuras) {
      if (e.situacao === "rascunho") { pend.push({ tipo: "rascunho", escalaId: e.id, titulo: e.titulo, inicio: e.inicio, funcao: "", nome: "" }); continue; }
      for (const v of e.vagas) {
        const funcao = fn.get(v.funcaoId) ?? "";
        if (v.membroId && v.resposta === "recusado") pend.push({ tipo: "recusa", escalaId: e.id, titulo: e.titulo, inicio: e.inicio, funcao, nome: nomes[v.membroId] ?? "" });
        else if (!v.membroId && new Date(e.inicio).getTime() < agora + 21 * 864e5) pend.push({ tipo: "vazia", escalaId: e.id, titulo: e.titulo, inicio: e.inicio, funcao, nome: "" });
        else if (v.membroId && v.troca) pend.push({ tipo: "troca", escalaId: e.id, titulo: e.titulo, inicio: e.inicio, funcao, nome: nomes[v.membroId] ?? "" });
      }
    }
    const vagas = doMes.flatMap((e) => e.vagas);
    // escalas publicadas dos próximos 30 dias com alguém que ainda não respondeu
    const naoConfirmaram = futuras
      .filter((e) => e.situacao === "publicada" && new Date(e.inicio).getTime() < agora + 30 * 864e5)
      .flatMap((e) => e.vagas.filter((v) => v.membroId && v.membroId !== euId && !v.sugerida && v.resposta === "pendente" && !v.troca).map((v) => ({
        escalaId: e.id, titulo: e.titulo, inicio: e.inicio, funcao: fn.get(v.funcaoId) ?? "", membroId: v.membroId!, nome: nomes[v.membroId!] ?? "", foto: fotosAtuais[v.membroId!],
      })))
      .slice(0, 60);
    return {
      id: m.id, nome: m.nome, icone: m.icone, repertorio: Boolean(m.repertorio), pessoas: m.membros.length,
      mes: { escalas: doMes.length, preenchidas: vagas.filter((v) => v.membroId && !v.sugerida).length, total: vagas.length, confirmadas: vagas.filter((v) => v.resposta === "confirmado").length },
      pendencias: pend.slice(0, 25),
      naoConfirmaram,
      equipe: m.membros.map((x) => ({ membroId: x.membroId, nome: nomes[x.membroId] ?? "", foto: fotosAtuais[x.membroId], lider: Boolean(x.lider) }))
        .filter((x) => x.nome).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
      enviadas: mensagens.filter((x) => x.ministerioId === m.id).slice(-8).reverse().map((x) => ({ id: x.id, texto: x.texto, em: x.em, deNome: x.deNome, pessoas: x.para.length })),
    };
  });
}

/** Uma escala: quem participa do ministério vê a publicada; a liderança vê também o rascunho. */
export const escVer = createServerFn({ method: "GET" })
  .validator((d: { id: string }) => d)
  .handler(async ({ data }) => {
    const { exigirMembro } = await import("../server/membros");
    const { lerMinisterios, lerEscalas, lerIndisponibilidades, ehLider, participa } = await import("../server/escalas");
    const { choques, diaDe, indisponivelEm } = await import("./escalas");
    const eu = await exigirMembro();
    const escalas = await lerEscalas();
    const e = escalas.find((x) => x.id === data.id);
    if (!e) throw new Error("Esta escala não existe mais.");
    const m = (await lerMinisterios()).find((x) => x.id === e.ministerioId);
    if (!m) throw new Error("Ministério não encontrado.");
    const { ehAdminApp } = await import("../server/escalas");
    const lider = ehLider(m, eu.id) || (await ehAdminApp(eu.id));
    const estou = e.vagas.some((v) => v.membroId === eu.id);
    if (!lider && !(e.situacao === "publicada" && (estou || participa(m, eu.id)))) throw new Error("Você não tem acesso a esta escala.");
    const nomes = await nomesDosMembros();
    let alertas: Record<string, string[]> = {};
    if (lider) {
      const ind = await lerIndisponibilidades();
      const dia = diaDe(e.inicio);
      const porMin = new Map((await lerMinisterios()).map((x) => [x.id, x.nome]));
      const { exigeCertidao } = await import("./secretaria");
      const { semCertidaoValida } = await import("../server/secretaria");
      const semCert = exigeCertidao(m) ? await semCertidaoValida(e.vagas.map((v) => v.membroId).filter(Boolean) as string[], dia) : new Set<string>();
      for (const v of e.vagas) {
        if (!v.membroId) continue;
        const a: string[] = [];
        const i = indisponivelEm(ind, v.membroId, dia);
        if (i) a.push(`Marcou ausência${i.motivo ? ` (${i.motivo})` : ""} nesta data`);
        // escala repetida do mesmo ministério não é choque da pessoa (vira um aviso só, abaixo)
        for (const c of choques(escalas, e, v.membroId).filter((x) => x.ministerioId !== e.ministerioId)) a.push(`Também escalado(a) em ${porMin.get(c.ministerioId) ?? "outro ministério"} · ${c.titulo}`);
        if (e.vagas.filter((x) => x.membroId === v.membroId).length > 1) a.push("Está em mais de uma função nesta escala");
        if (semCert.has(v.membroId)) a.push("Sem certidão de antecedentes válida nesta data — não pode servir com crianças");
        if (a.length) alertas[v.id] = a;
      }
    }
    // outra escala do mesmo ministério no mesmo horário: provavelmente repetida
    const repetidas = lider ? escalas.filter((x) => x.id !== e.id && x.ministerioId === e.ministerioId && Math.abs(new Date(x.inicio).getTime() - new Date(e.inicio).getTime()) < 3 * 3600e3).map((x) => ({ id: x.id, titulo: x.titulo, situacao: x.situacao })) : [];
    return {
      escala: vista(e, m, nomes, eu.id, lider),
      ministerio: { id: m.id, nome: m.nome, icone: m.icone, repertorio: m.repertorio, funcoes: m.funcoes },
      lider, alertas, repetidas,
    };
  });

/** Confirmar ou avisar que não poderá (a própria vaga). */
export const escResponder = createServerFn({ method: "POST" })
  .validator((d: { id: string; vagaId: string; resposta: Resposta; motivo?: string }) => {
    if (!["confirmado", "recusado", "pendente"].includes(d?.resposta)) throw new Error("Resposta inválida.");
    if ((d.motivo ?? "").length > 300) throw new Error("Escreva um motivo mais curto.");
    return d;
  })
  .handler(async ({ data }) => {
    const { exigirMembro } = await import("../server/membros");
    const { lerMinisterios, lerEscalas, gravarEscalas } = await import("../server/escalas");
    const eu = await exigirMembro();
    const l = await lerEscalas();
    const e = l.find((x) => x.id === data.id);
    const v = e?.vagas.find((x) => x.id === data.vagaId);
    if (!e || !v || v.membroId !== eu.id || v.sugerida) throw new Error("Esta vaga não é sua (a escala pode ter mudado).");
    if (e.situacao !== "publicada") throw new Error("Esta escala ainda não foi publicada.");
    if (new Date(e.inicio).getTime() < Date.now() - 3 * 3600e3) throw new Error("Esta escala já passou.");
    const antes = v.resposta;
    v.resposta = data.resposta;
    v.motivo = data.resposta === "recusado" ? (data.motivo ?? "").trim() || undefined : undefined;
    v.respondidoEm = new Date().toISOString();
    if (data.resposta === "recusado") v.troca = undefined;
    e.historico.push({ em: v.respondidoEm, quem: eu.nome, o: data.resposta === "confirmado" ? "Confirmou" : data.resposta === "recusado" ? "Avisou que não poderá" : "Desfez a resposta" });
    await gravarEscalas(l);
    if (data.resposta === "recusado" && antes !== "recusado") {
      const m = (await lerMinisterios()).find((x) => x.id === e.ministerioId);
      const fn = m?.funcoes.find((f) => f.id === v.funcaoId)?.nome ?? "";
      const lideres = (m?.membros ?? []).filter((x) => x.lider && x.membroId !== eu.id).map((x) => x.membroId);
      await avisar(lideres, `${eu.nome.split(" ")[0]} não poderá servir`, `${m?.nome} · ${e.titulo}, ${await quandoCurto(e.inicio)} (${fn})${v.motivo ? `: ${v.motivo}` : ""}`, e.id);
    }
    return { ok: true };
  });

/** Datas em que o membro estará fora (aparece como alerta para quem escala). */
export const escAusencia = createServerFn({ method: "POST" })
  .validator((d: { de: string; ate: string; motivo?: string }) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d?.de ?? "") || !/^\d{4}-\d{2}-\d{2}$/.test(d?.ate ?? "")) throw new Error("Informe as datas.");
    if (d.ate < d.de) throw new Error("A data final vem antes da inicial.");
    if ((d.motivo ?? "").length > 120) throw new Error("Escreva um motivo mais curto.");
    return d;
  })
  .handler(async ({ data }) => {
    const { exigirMembro, novoId } = await import("../server/membros");
    const { lerIndisponibilidades, gravarIndisponibilidades } = await import("../server/escalas");
    const eu = await exigirMembro();
    const l = await lerIndisponibilidades();
    l.push({ id: novoId("ind"), membroId: eu.id, de: data.de, ate: data.ate, motivo: data.motivo?.trim() || undefined, criadoEm: new Date().toISOString() });
    await gravarIndisponibilidades(l);
    return { ok: true };
  });

export const escAusenciaRemover = createServerFn({ method: "POST" })
  .validator((d: { id: string }) => d)
  .handler(async ({ data }) => {
    const { exigirMembro } = await import("../server/membros");
    const { lerIndisponibilidades, gravarIndisponibilidades } = await import("../server/escalas");
    const eu = await exigirMembro();
    await gravarIndisponibilidades((await lerIndisponibilidades()).filter((i) => !(i.id === data.id && i.membroId === eu.id)));
    return { ok: true };
  });

// ─── Liderança ──────────────────────────────────────────────────────────────

/** Tudo que a liderança precisa para cuidar do ministério. */
/** Equipe do ministério só para ver (foto, nome e funções). Qualquer integrante; editar continua só com o líder. */
export const escEquipeVer = createServerFn({ method: "GET" })
  .validator((d: { id: string }) => d)
  .handler(async ({ data }) => {
    const { exigirMembro } = await import("../server/membros");
    const { lerMinisterios } = await import("../server/escalas");
    const eu = await exigirMembro();
    const m = (await lerMinisterios()).find((x) => x.id === data?.id);
    if (!m) throw new Error("Ministério não encontrado.");
    if (!m.membros.some((x) => x.membroId === eu.id)) throw new Error("Só quem faz parte do ministério vê a equipe.");
    const nomes = await nomesDosMembros();
    const fn = new Map(m.funcoes.map((f) => [f.id, f.nome]));
    const pessoas = m.membros
      .filter((x) => nomes[x.membroId])
      .map((x) => ({ membroId: x.membroId, nome: nomes[x.membroId]!, foto: fotosAtuais[x.membroId], lider: Boolean(x.lider), eu: x.membroId === eu.id, funcoes: x.funcoes.map((f) => fn.get(f)).filter(Boolean) as string[] }))
      .sort((a, b) => Number(b.lider) - Number(a.lider) || a.nome.localeCompare(b.nome, "pt-BR"));
    return { ministerio: { id: m.id, nome: m.nome, icone: m.icone }, funcoes: m.funcoes.map((f) => f.nome), pessoas, souLider: pessoas.some((x) => x.eu && x.lider) };
  });

export const escMinisterio = createServerFn({ method: "GET" })
  .validator((d: { id: string }) => d)
  .handler(async ({ data }) => {
    const { exigirMembro, lerMembros } = await import("../server/membros");
    const { lerEscalas, lerSeries, lerIndisponibilidades, exigirLider } = await import("../server/escalas");
    const eu = await exigirMembro();
    const { m, admin } = await exigirLider(data.id, eu.id);
    const membros = await lerMembros();
    const { exigeCertidao, situacaoCertidoes, somarDias } = await import("./secretaria");
    const exige = exigeCertidao(m);
    const bloqueios: { membroId: string; desde: string; motivo: string }[] = [];
    if (exige) {
      const { lerCertidoes } = await import("../server/secretaria");
      const { diaBrasilia } = await import("./datas");
      const certs = await lerCertidoes();
      const hoje = diaBrasilia();
      for (const x of m.membros) {
        const st = situacaoCertidoes(certs, x.membroId, hoje);
        if (!st.habilitado) bloqueios.push({ membroId: x.membroId, desde: "0000-01-01", motivo: st.geral === "vencida" ? "Certidão de antecedentes vencida" : "Ainda não apresentou a certidão de antecedentes" });
        else if (st.venceEm) bloqueios.push({ membroId: x.membroId, desde: somarDias(st.venceEm, 1), motivo: "Certidão de antecedentes vence antes desta data" });
      }
    }
    const nomes = await nomesDosMembros();
    const todas = await lerEscalas();
    const doMin = todas.filter((e) => e.ministerioId === m.id);
    const agora = Date.now();
    const fn = new Map(m.funcoes.map((f) => [f.id, f.nome]));
    const ind = await lerIndisponibilidades();
    const ids = new Set(m.membros.map((x) => x.membroId));
    // participação de cada um nos últimos 90 dias (para escalar com justiça)
    const passadas = doMin.filter((e) => e.situacao === "publicada" && new Date(e.inicio).getTime() < agora && new Date(e.inicio).getTime() > agora - 90 * 864e5);
    const musicasUsadas = new Map<string, Musica & { vezes: number }>();
    for (const e of doMin.filter((x) => x.situacao === "publicada")) for (const mu of e.musicas) {
      const k = mu.hino ? `h${mu.hino}` : mu.titulo.trim().toLowerCase();
      const ja = musicasUsadas.get(k);
      musicasUsadas.set(k, { ...(ja ?? mu), tom: mu.tom || ja?.tom, link: mu.link || ja?.link, cifra: mu.cifra || ja?.cifra, vezes: (ja?.vezes ?? 0) + 1 });
    }
    return {
      ministerio: m,
      souAdmin: admin,
      equipe: m.membros.map((x) => {
        const minhas = passadas.filter((e) => e.vagas.some((v) => v.membroId === x.membroId));
        return {
          membroId: x.membroId, nome: nomes[x.membroId] ?? "Membro removido", foto: fotosAtuais[x.membroId], lider: Boolean(x.lider), funcoes: x.funcoes,
          funcoesNomes: x.funcoes.map((f) => fn.get(f)).filter(Boolean) as string[],
          vezes90: minhas.length, ultima: minhas[minhas.length - 1]?.inicio,
          faltas: minhas.filter((e) => e.vagas.some((v) => v.membroId === x.membroId && v.resposta === "recusado")).length,
        };
      }).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
      escalas: doMin.filter((e) => new Date(e.inicio).getTime() > agora - 45 * 864e5).map((e) => vista(e, m, nomes, eu.id, true)),
      series: (await lerSeries()).filter((s) => s.ministerioId === m.id),
      ausencias: ind.filter((i) => ids.has(i.membroId)).map((i) => ({ ...i, nome: nomes[i.membroId] ?? "" })).sort((a, b) => a.de.localeCompare(b.de)),
      /** para incluir gente nova no ministério */
      membrosIgreja: membros.filter((x) => x.situacao === "ativo" && !ids.has(x.id)).map((x) => ({ id: x.id, nome: x.nome, foto: fotosAtuais[x.id] })).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
      musicasUsadas: [...musicasUsadas.values()].sort((a, b) => b.vezes - a.vezes).slice(0, 200),
      /** com crianças: quem está sem certidão válida não pode ser escalado a partir de `desde` */
      exigeCertidao: exige,
      bloqueios,
    };
  });

type EscalaEntrada = {
  id?: string; ministerioId: string; titulo: string; inicio: string; local?: string; observacoes?: string;
  vagas: { id?: string; funcaoId: string; membroId?: string }[]; roteiro: ItemRoteiro[]; musicas: Musica[];
  traje?: string; tema?: TemaEscala | null;
  publicar?: boolean;
};

/** Cria ou altera uma escala (rascunho, ou já publicada). Quem entrou ou saiu recebe aviso. */
export const escSalvar = createServerFn({ method: "POST" })
  .validator((d: EscalaEntrada) => {
    if (!(d?.titulo ?? "").trim()) throw new Error("Dê um nome para a escala (ex.: Culto de domingo).");
    if (Number.isNaN(new Date(d.inicio).getTime())) throw new Error("Informe a data e o horário.");
    if (!Array.isArray(d.vagas) || d.vagas.length > 60) throw new Error("Vagas inválidas.");
    if ((d.musicas ?? []).length > 40 || (d.roteiro ?? []).length > 60) throw new Error("Lista grande demais.");
    return d;
  })
  .handler(async ({ data }) => {
    const { exigirMembro } = await import("../server/membros");
    const { lerEscalas, gravarEscalas, exigirLider, novoId } = await import("../server/escalas");
    const eu = await exigirMembro();
    const { m } = await exigirLider(data.ministerioId, eu.id);
    const funcoes = new Set(m.funcoes.map((f) => f.id));
    const pessoas = new Set(m.membros.map((x) => x.membroId));
    for (const v of data.vagas) {
      if (!funcoes.has(v.funcaoId)) throw new Error("Há uma função que não existe mais neste ministério.");
      if (v.membroId && !pessoas.has(v.membroId)) throw new Error("Há uma pessoa que não faz parte do ministério.");
    }
    await conferirCertidoes(m, data.vagas.map((v) => v.membroId).filter(Boolean) as string[], new Date(data.inicio).toISOString());
    const l = await lerEscalas();
    const agora = new Date().toISOString();
    let e = data.id ? l.find((x) => x.id === data.id) : undefined;
    if (data.id && (!e || e.ministerioId !== m.id)) throw new Error("Esta escala não existe mais.");
    const antes = new Map((e?.vagas ?? []).map((v) => [v.id, v]));
    const vagas = data.vagas.map((v) => {
      const a = v.id ? antes.get(v.id) : undefined;
      // mesma pessoa na mesma vaga: mantém a resposta; mudou: volta a "aguardando"
      if (a && a.membroId === v.membroId && a.funcaoId === v.funcaoId) return { ...a };
      return { id: v.id && a ? v.id : novoId("v"), funcaoId: v.funcaoId, membroId: v.membroId || undefined, resposta: "pendente" as const };
    });
    const limpa = (s?: string) => (s ?? "").trim().slice(0, 600) || undefined;
    const url = (s?: string) => { const t = (s ?? "").trim(); return !t ? undefined : /^https?:\/\//i.test(t) ? t.slice(0, 400) : /^[\w-]+(\.[\w-]+)+(\/|$)/.test(t) ? `https://${t}`.slice(0, 400) : undefined; };
    const base = {
      titulo: data.titulo.trim().slice(0, 80), inicio: new Date(data.inicio).toISOString(), local: limpa(data.local)?.slice(0, 80), observacoes: limpa(data.observacoes),
      vagas,
      roteiro: (data.roteiro ?? []).filter((r) => r.item.trim()).map((r) => ({ id: r.id || novoId("r"), item: r.item.trim().slice(0, 120), minutos: r.minutos && r.minutos > 0 ? Math.min(600, Math.round(r.minutos)) : undefined, obs: limpa(r.obs)?.slice(0, 200) })),
      musicas: (data.musicas ?? []).filter((x) => x.titulo.trim()).map((x) => ({ id: x.id || novoId("mu"), hino: x.hino, repertorioId: typeof x.repertorioId === "string" && /^(dr|rep)-[\w-]{2,40}$/.test(x.repertorioId) ? x.repertorioId : undefined, titulo: x.titulo.trim().slice(0, 120), artista: limpa(x.artista)?.slice(0, 80), tom: limpa(x.tom)?.slice(0, 8), link: url(x.link), cifra: url(x.cifra), obs: limpa(x.obs)?.slice(0, 200) })),
      // preparo: quando o editor não manda, fica o que já estava
      ...("traje" in data ? { traje: limpa(data.traje)?.slice(0, 120) } : {}),
      ...("tema" in data ? { tema: limparTema(data.tema) } : {}),
    };
    const eraPublicada = e?.situacao === "publicada";
    const mudouHorario = e && e.inicio !== base.inicio;
    if (!e) {
      e = { id: novoId("esc"), ministerioId: m.id, situacao: "rascunho", criadoEm: agora, alteradoEm: agora, historico: [{ em: agora, quem: eu.nome, o: "Criou a escala" }], ...base };
      l.push(e);
    } else {
      Object.assign(e, base, { alteradoEm: agora });
      e.historico.push({ em: agora, quem: eu.nome, o: "Alterou a escala" });
    }
    const publicarAgora = data.publicar && e.situacao === "rascunho";
    if (publicarAgora) {
      e.situacao = "publicada";
      for (const v of e.vagas) if (v.sugerida) { v.sugerida = undefined; v.resposta = "pendente"; }
      e.historico.push({ em: agora, quem: eu.nome, o: "Publicou" });
    }
    await gravarEscalas(l);

    if (e.situacao === "publicada") {
      const q = await quandoCurto(e.inicio);
      const fn = new Map(m.funcoes.map((f) => [f.id, f.nome]));
      const funcoesDe = (id: string) => e!.vagas.filter((v) => v.membroId === id).map((v) => fn.get(v.funcaoId)).join(", ");
      const novos = publicarAgora || !eraPublicada
        ? e.vagas.filter((v) => v.membroId && !v.sugerida && v.membroId !== eu.id)
        : e.vagas.filter((v) => v.membroId && !v.sugerida && v.membroId !== eu.id && !(antes.get(v.id)?.membroId === v.membroId));
      for (const id of new Set(novos.map((v) => v.membroId!))) await avisar([id], `Você foi escalado(a): ${m.nome}`, `${e.titulo}, ${q} · ${funcoesDe(id)}. Toque para confirmar.`, e.id);
      if (eraPublicada) {
        const sairam = [...antes.values()].filter((a) => a.membroId && !e!.vagas.some((v) => v.membroId === a.membroId)).map((a) => a.membroId!);
        await avisar(sairam.filter((x) => x !== eu.id), `Mudança na escala: ${m.nome}`, `Você não está mais em ${e.titulo}, ${q}.`, e.id);
        if (mudouHorario) {
          const ficaram = e.vagas.filter((v) => v.membroId && v.membroId !== eu.id && antes.get(v.id)?.membroId === v.membroId).map((v) => v.membroId!);
          await avisar(ficaram, `Novo horário: ${m.nome}`, `${e.titulo} agora é ${q}.`, e.id);
        }
      }
    }
    return { id: e.id, situacao: e.situacao };
  });

/** Apaga uma escala. Se já estava publicada, avisa quem estava nela. */
export const escExcluir = createServerFn({ method: "POST" })
  .validator((d: { id: string }) => d)
  .handler(async ({ data }) => {
    const { exigirMembro } = await import("../server/membros");
    const { lerEscalas, gravarEscalas, exigirLider, lerSeries, gravarSeries } = await import("../server/escalas");
    const { diaDe } = await import("./escalas");
    const eu = await exigirMembro();
    const l = await lerEscalas();
    const e = l.find((x) => x.id === data.id);
    if (!e) return { ok: true };
    const { m } = await exigirLider(e.ministerioId, eu.id);
    await gravarEscalas(l.filter((x) => x.id !== e.id));
    // fica no registro de atividades qual escala foi apagada e por quem
    const { registrar } = await import("../server/armazem");
    const b = new Date(Date.parse(e.inicio) - 3 * 3600e3);
    const quando = `${String(b.getUTCDate()).padStart(2, "0")}/${String(b.getUTCMonth() + 1).padStart(2, "0")}/${b.getUTCFullYear()} ${String(b.getUTCHours()).padStart(2, "0")}h${String(b.getUTCMinutes()).padStart(2, "0")}`;
    await registrar(eu.nome, "Excluiu a escala", `${m.nome}: ${e.titulo}, ${quando} (${e.situacao}, ${e.vagas.filter((v) => v.membroId).length} pessoa(s))`).catch(() => {});
    if (e.serieId) {
      // não deixa a série recriar a data apagada
      const ss = await lerSeries();
      const s = ss.find((x) => x.id === e.serieId);
      if (s) { s.excluidas = [...(s.excluidas ?? []), diaDe(e.inicio)].slice(-120); await gravarSeries(ss); }
    }
    if (e.situacao === "publicada" && new Date(e.inicio).getTime() > Date.now()) {
      await avisar(e.vagas.map((v) => v.membroId).filter((x): x is string => !!x && x !== eu.id), `Escala cancelada: ${m.nome}`, `${e.titulo}, ${await quandoCurto(e.inicio)} foi cancelada.`, "");
    }
    return { ok: true };
  });

/** Cria ou altera uma repetição. "aplicar" leva as mudanças às próximas datas ainda em rascunho. */
export const escSerieSalvar = createServerFn({ method: "POST" })
  .validator((d: Omit<Serie, "id" | "ativa" | "excluidas"> & { id?: string; aplicar?: boolean }) => {
    if (!(d?.titulo ?? "").trim()) throw new Error("Dê um nome (ex.: Culto de domingo).");
    if (!/^\d{2}:\d{2}$/.test(d.hora ?? "")) throw new Error("Informe o horário.");
    if (!(d.diaSemana >= 0 && d.diaSemana <= 6)) throw new Error("Escolha o dia da semana.");
    if (!["semanal", "quinzenal", "mensal"].includes(d.frequencia)) throw new Error("Escolha a repetição.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.desde ?? "")) throw new Error("Informe a partir de quando.");
    if (!d.vagas?.length) throw new Error("Inclua ao menos uma função na escala.");
    return d;
  })
  .handler(async ({ data }) => {
    const { exigirMembro } = await import("../server/membros");
    const { lerSeries, gravarSeries, lerEscalas, gravarEscalas, exigirLider, novoId } = await import("../server/escalas");
    const { instante, diaDe } = await import("./escalas");
    const eu = await exigirMembro();
    const { m } = await exigirLider(data.ministerioId, eu.id);
    const funcoes = new Set(m.funcoes.map((f) => f.id));
    const pessoas = new Set(m.membros.map((x) => x.membroId));
    const fixos = Object.fromEntries(Object.entries(data.fixos ?? {}).filter(([f, p]) => funcoes.has(f) && p && pessoas.has(p)));
    const ss = await lerSeries();
    const nova: Serie = {
      id: data.id ?? novoId("ser"), ministerioId: m.id, titulo: data.titulo.trim().slice(0, 80), hora: data.hora, diaSemana: data.diaSemana,
      frequencia: data.frequencia, semanaDoMes: data.frequencia === "mensal" ? data.semanaDoMes ?? 1 : undefined,
      desde: data.desde, ate: data.ate || undefined, local: data.local?.trim() || undefined, observacoes: data.observacoes?.trim() || undefined,
      vagas: data.vagas.filter((f) => funcoes.has(f)), roteiro: (data.roteiro ?? []).filter((r) => r.item.trim()), fixos, ativa: true,
    };
    const i = ss.findIndex((x) => x.id === nova.id);
    if (i >= 0) { if (ss[i]!.ministerioId !== m.id) throw new Error("Repetição não encontrada."); nova.excluidas = ss[i]!.excluidas; ss[i] = nova; } else ss.push(nova);
    await gravarSeries(ss);
    if (i >= 0 && data.aplicar) {
      // próximas datas ainda em rascunho: refaz com o novo modelo, mantendo quem já foi escolhido
      const l = await lerEscalas();
      const agora = Date.now();
      const manter = l.filter((e) => !(e.serieId === nova.id && e.situacao === "rascunho" && new Date(e.inicio).getTime() > agora));
      const refazer = l.filter((e) => e.serieId === nova.id && e.situacao === "rascunho" && new Date(e.inicio).getTime() > agora);
      for (const e of refazer) {
        const sobra = [...e.vagas];
        e.titulo = nova.titulo; e.local = nova.local; e.observacoes = nova.observacoes;
        e.inicio = instante(diaDe(e.inicio), nova.hora);
        e.vagas = nova.vagas.map((f) => {
          const k = sobra.findIndex((v) => v.funcaoId === f);
          const v = k >= 0 ? sobra.splice(k, 1)[0]! : undefined;
          return { id: v?.id ?? novoId("v"), funcaoId: f, membroId: v?.membroId ?? nova.fixos?.[f], resposta: "pendente" as const };
        });
        e.roteiro = nova.roteiro.map((r) => ({ ...r, id: novoId("r") }));
        e.historico.push({ em: new Date().toISOString(), quem: eu.nome, o: "Atualizada pela repetição" });
      }
      // datas que deixaram de existir (mudou o dia) saem; as novas a série cria
      const { datasDaSerie } = await import("./escalas");
      const validas = new Set(datasDaSerie(nova, diaDe(new Date().toISOString()), diaDe(new Date(agora + 400 * 864e5).toISOString())));
      await gravarEscalas([...manter, ...refazer.filter((e) => validas.has(diaDe(e.inicio)))]);
    }
    return { id: nova.id };
  });

/** Para a repetição; as datas futuras em rascunho saem junto (as publicadas ficam). */
export const escSerieExcluir = createServerFn({ method: "POST" })
  .validator((d: { id: string }) => d)
  .handler(async ({ data }) => {
    const { exigirMembro } = await import("../server/membros");
    const { lerSeries, gravarSeries, lerEscalas, gravarEscalas, exigirLider } = await import("../server/escalas");
    const eu = await exigirMembro();
    const ss = await lerSeries();
    const s = ss.find((x) => x.id === data.id);
    if (!s) return { ok: true };
    await exigirLider(s.ministerioId, eu.id);
    await gravarSeries(ss.filter((x) => x.id !== s.id));
    const agora = Date.now();
    await gravarEscalas((await lerEscalas()).filter((e) => !(e.serieId === s.id && e.situacao === "rascunho" && new Date(e.inicio).getTime() > agora)).map((e) => (e.serieId === s.id ? { ...e, serieId: undefined } : e)));
    return { ok: true };
  });

/** A liderança cuida da equipe: funções do ministério e de cada pessoa. */
export const escEquipe = createServerFn({ method: "POST" })
  .validator((d: { ministerioId: string; funcoes?: { id?: string; nome: string }[]; pessoa?: { membroId: string; funcoes: string[]; remover?: boolean; lider?: boolean } }) => {
    if (d.funcoes && (d.funcoes.length > 40 || d.funcoes.some((f) => !f.nome.trim()))) throw new Error("Confira os nomes das funções.");
    return d;
  })
  .handler(async ({ data }) => {
    const { exigirMembro, lerMembros } = await import("../server/membros");
    const { gravarMinisterios, exigirLider, novoId } = await import("../server/escalas");
    const eu = await exigirMembro();
    const { m, ms, admin } = await exigirLider(data.ministerioId, eu.id);
    if (data.funcoes) {
      m.funcoes = data.funcoes.map((f) => ({ id: f.id || novoId("f"), nome: f.nome.trim().slice(0, 40) }));
      const ok = new Set(m.funcoes.map((f) => f.id));
      for (const p of m.membros) p.funcoes = p.funcoes.filter((f) => ok.has(f));
    }
    if (data.pessoa) {
      const p = data.pessoa;
      const i = m.membros.findIndex((x) => x.membroId === p.membroId);
      if (typeof p.lider === "boolean" && !admin) throw new Error("Só a administração muda a liderança do ministério.");
      if (p.remover) {
        if (i >= 0 && m.membros[i]!.lider && !admin) throw new Error("Para tirar alguém da liderança, fale com a secretaria (painel).");
        if (i >= 0 && m.membros[i]!.lider && m.membros.filter((x) => x.lider).length === 1) throw new Error("O ministério precisa de pelo menos um líder. Escolha outro líder antes.");
        if (i >= 0) m.membros.splice(i, 1);
      } else {
        const ativo = (await lerMembros()).find((x) => x.id === p.membroId && x.situacao === "ativo");
        if (!ativo) throw new Error("Membro não encontrado (ou ainda não aprovado).");
        const fs = p.funcoes.filter((f) => m.funcoes.some((x) => x.id === f));
        if (i >= 0) m.membros[i]!.funcoes = fs; else m.membros.push({ membroId: p.membroId, funcoes: fs });
        if (typeof p.lider === "boolean") {
          const x = m.membros.find((y) => y.membroId === p.membroId)!;
          if (!p.lider && x.lider && m.membros.filter((y) => y.lider).length === 1) throw new Error("O ministério precisa de pelo menos um líder. Escolha outro líder antes.");
          if (p.lider) x.lider = true; else delete x.lider;
        }
      }
      const { registrar } = await import("../server/armazem");
      if (admin) await registrar(`[app] ${eu.nome}`, "Mudou a equipe do ministério", `${m.nome}: ${(await lerMembros()).find((x) => x.id === p.membroId)?.nome ?? p.membroId}${p.remover ? " (saiu)" : typeof p.lider === "boolean" ? (p.lider ? " (liderança)" : " (saiu da liderança)") : ""}`).catch(() => {});
    }
    await gravarMinisterios(ms);
    return { ok: true };
  });

/** Administração no app (Albert e Renan): todos os ministérios, com equipe, liderança e escalas. */
export const escAdminMinisterios = createServerFn({ method: "GET" }).handler(async () => {
  const { exigirMembro } = await import("../server/membros");
  const { lerMinisterios, lerEscalas, ehAdminApp } = await import("../server/escalas");
  const eu = await exigirMembro();
  if (!(await ehAdminApp(eu.id))) throw new Error("A gestão de todos os ministérios é da administração.");
  const [ms, escalas, nomes] = await Promise.all([lerMinisterios(), lerEscalas(), nomesDosMembros()]);
  const agora = Date.now();
  return {
    ministerios: ms.filter((m) => !m.exemplo).map((m) => {
      const futuras = escalas.filter((e) => e.ministerioId === m.id && new Date(e.inicio).getTime() > agora);
      const prox = futuras.filter((e) => e.situacao === "publicada").sort((a, b) => a.inicio.localeCompare(b.inicio))[0];
      return {
        id: m.id, nome: m.nome, icone: m.icone, pessoas: m.membros.length, funcoes: m.funcoes.length,
        lideres: m.membros.filter((x) => x.lider).map((x) => nomes[x.membroId] ?? "").filter(Boolean),
        semFuncao: m.membros.filter((x) => !x.funcoes.length).length,
        rascunhos: futuras.filter((e) => e.situacao === "rascunho").length,
        vagasAbertas: futuras.filter((e) => e.situacao === "publicada").reduce((n, e) => n + e.vagas.filter((v) => !v.membroId || v.resposta === "recusado").length, 0),
        proxima: prox ? { id: prox.id, titulo: prox.titulo, inicio: prox.inicio } : null,
      };
    }).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
  };
});

// ─── Painel ─────────────────────────────────────────────────────────────────

export const ministeriosPainel = createServerFn({ method: "GET" }).handler(async () => {
  const { exigirAcesso } = await import("../server/auth");
  const { lerMinisterios, lerEscalas } = await import("../server/escalas");
  const { lerMembros } = await import("../server/membros");
  await exigirAcesso("escalas");
  const membros = (await lerMembros()).filter((m) => m.situacao === "ativo").map((m) => ({ id: m.id, nome: m.nome })).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  const escalas = await lerEscalas();
  const agora = Date.now();
  return {
    ministerios: (await lerMinisterios()).map((m) => ({
      ...m,
      proximas: escalas.filter((e) => e.ministerioId === m.id && e.situacao === "publicada" && new Date(e.inicio).getTime() > agora).length,
    })),
    membros,
  };
});

export const salvarMinisterioPainel = createServerFn({ method: "POST" })
  .validator((d: Pick<MinisterioApp, "nome" | "icone" | "repertorio" | "funcoes" | "membros"> & { id?: string; descricao?: string }) => {
    if ((d?.nome ?? "").trim().length < 2) throw new Error("Informe o nome do ministério.");
    if (d.funcoes.some((f) => !f.nome.trim())) throw new Error("Há uma função sem nome.");
    return d;
  })
  .handler(async ({ data }) => {
    const { exigirAcesso } = await import("../server/auth");
    const { registrar } = await import("../server/armazem");
    const { lerMinisterios, gravarMinisterios, novoId } = await import("../server/escalas");
    const s = await exigirAcesso("escalas");
    const ms = await lerMinisterios();
    const funcoes = data.funcoes.map((f) => ({ id: f.id || novoId("f"), nome: f.nome.trim().slice(0, 40) }));
    const ok = new Set(funcoes.map((f) => f.id));
    const vistos = new Set<string>();
    const membros = data.membros.filter((x) => x.membroId && !vistos.has(x.membroId) && vistos.add(x.membroId)).map((x) => ({ membroId: x.membroId, funcoes: x.funcoes.filter((f) => ok.has(f)), ...(x.lider ? { lider: true } : {}) }));
    const novo = { nome: data.nome.trim().slice(0, 60), descricao: data.descricao?.trim() || undefined, icone: data.icone || "estrela", repertorio: Boolean(data.repertorio), funcoes, membros };
    const i = data.id ? ms.findIndex((x) => x.id === data.id) : -1;
    const lideresAntes = new Set(i >= 0 ? ms[i]!.membros.filter((x) => x.lider).map((x) => x.membroId) : []);
    let id = data.id;
    if (i >= 0) Object.assign(ms[i]!, novo);
    else { id = novoId("min"); ms.push({ id, criadoEm: new Date().toISOString(), ...novo }); }
    await gravarMinisterios(ms);
    await registrar(s.nome, i >= 0 ? "Alterou ministério (escalas)" : "Criou ministério (escalas)", novo.nome);
    const novosLideres = membros.filter((x) => x.lider && !lideresAntes.has(x.membroId)).map((x) => x.membroId);
    if (novosLideres.length) {
      const { enviarPush } = await import("../server/push");
      await enviarPush(novosLideres, { titulo: `Liderança: ${novo.nome}`, texto: "Agora você pode montar e publicar as escalas do ministério pelo app.", dados: { tela: "escalas" } });
    }
    return { id };
  });

export const excluirMinisterioPainel = createServerFn({ method: "POST" })
  .validator((d: { id: string }) => d)
  .handler(async ({ data }) => {
    const { exigirAcesso } = await import("../server/auth");
    const { registrar } = await import("../server/armazem");
    const { lerMinisterios, gravarMinisterios, lerEscalas, gravarEscalas, lerSeries, gravarSeries } = await import("../server/escalas");
    const s = await exigirAcesso("escalas");
    const ms = await lerMinisterios();
    const m = ms.find((x) => x.id === data.id);
    if (!m) return { ok: true };
    await gravarMinisterios(ms.filter((x) => x.id !== m.id));
    await gravarEscalas((await lerEscalas()).filter((e) => e.ministerioId !== m.id));
    await gravarSeries((await lerSeries()).filter((x) => x.ministerioId !== m.id));
    await registrar(s.nome, "Excluiu ministério (escalas)", m.nome);
    return { ok: true };
  });

// ─── Preparo, preferências, trocas, grade do mês e plantão ──────────────────

function limparTema(t?: TemaEscala | null): TemaEscala | undefined {
  if (!t || !(t.titulo ?? "").trim()) return undefined;
  const c = (s: string | undefined, n: number) => (s ?? "").trim().slice(0, n) || undefined;
  const link = (t.link ?? "").trim();
  return {
    rotulo: c(t.rotulo, 40), titulo: t.titulo.trim().slice(0, 140), base: c(t.base, 80), decorar: c(t.decorar, 120), detalhe: c(t.detalhe, 400),
    link: /^https?:\/\//i.test(link) ? link.slice(0, 400) : undefined,
  };
}

const semAcento = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/^(pr|pb|dc|dca|sem|rev)\.?\s+/, "").trim();

/** Cônjuge de cada membro do app, pelo nome na ficha da secretaria. */
async function conjuges(): Promise<Map<string, { id?: string; nome: string }>> {
  const { lerFichas } = await import("../server/secretaria");
  const { lerMembros } = await import("../server/membros");
  const membros = (await lerMembros()).filter((m) => m.situacao === "ativo");
  const porNome = new Map(membros.map((m) => [semAcento(m.nome), m.id]));
  const achar = (nome: string) => {
    const n = semAcento(nome);
    if (porNome.has(n)) return porNome.get(n);
    const p = n.split(/\s+/);
    return membros.find((m) => { const q = semAcento(m.nome).split(/\s+/); return q[0] === p[0] && q.at(-1) === p.at(-1); })?.id;
  };
  const out = new Map<string, { id?: string; nome: string }>();
  for (const f of await lerFichas()) if (f.conjuge?.nome) out.set(f.membroId, { id: achar(f.conjuge.nome), nome: f.conjuge.nome });
  return out;
}

/** Quantas vezes cada pessoa serve no mês (todas as escalas publicadas ou sugeridas, sem recusas). */
function vezesNoMes(escalas: Escala[], mes: string) {
  const conta = new Map<string, number>();
  for (const e of escalas) {
    if (mesDeRegra(e.inicio) !== mes) continue;
    const ja = new Set<string>();
    for (const v of e.vagas) if (v.membroId && v.resposta !== "recusado" && !ja.has(v.membroId)) { ja.add(v.membroId); conta.set(v.membroId, (conta.get(v.membroId) ?? 0) + 1); }
  }
  return conta;
}

export type Candidato = { membroId: string; nome: string; foto?: string; ok: boolean; motivo: string; vezesMes: number; melhor?: boolean };

/**
 * Quem pode ficar numa vaga, do mais indicado ao bloqueado: tem a função, não
 * está nesta escala nem em outra no mesmo horário, não marcou ausência, não
 * passou do limite do mês, tem certidão (com crianças) e respeita a preferência
 * de servir junto ou separado do cônjuge. Primeiro quem serviu menos no mês e há mais tempo.
 */
type Contexto = {
  todas: Escala[]; ind: Indisponibilidade[]; prefs: Record<string, PrefsEscala>; cj: Map<string, { id?: string; nome: string }>; nomes: Nomes;
  semCert: Map<string, Set<string>>;
};
async function contextoCandidatos(todas?: Escala[]): Promise<Contexto> {
  const { lerEscalas, lerIndisponibilidades, lerPrefsEscala } = await import("../server/escalas");
  return { todas: todas ?? (await lerEscalas()), ind: await lerIndisponibilidades(), prefs: await lerPrefsEscala(), cj: await conjuges(), nomes: await nomesDosMembros(), semCert: new Map() };
}

async function candidatosDaVaga(e: Escala, m: MinisterioApp, vagaId: string, excluir: string[] = [], ctx?: Contexto): Promise<Candidato[]> {
  const x0 = ctx ?? (await contextoCandidatos());
  const { todas, ind, prefs, cj, nomes } = x0;
  const v = e.vagas.find((x) => x.id === vagaId);
  if (!v) throw new Error("Vaga não encontrada.");
  const dia = diaDeRegra(e.inicio);
  const mes = mesDeRegra(e.inicio);
  const vezes = vezesNoMes(todas.filter((x) => x.situacao === "publicada" || x.vagas.some((y) => y.sugerida)), mes);
  const { exigeCertidao } = await import("./secretaria");
  let semCert = new Set<string>();
  if (exigeCertidao(m)) {
    const k = `${m.id}|${dia}`;
    if (!x0.semCert.has(k)) x0.semCert.set(k, await (await import("../server/secretaria")).semCertidaoValida(m.membros.map((x) => x.membroId), dia));
    semCert = x0.semCert.get(k)!;
  }
  const nesta = new Set(e.vagas.filter((x) => x.id !== vagaId && x.membroId).map((x) => x.membroId!));
  // última vez que serviu neste ministério
  const ultima = new Map<string, string>();
  for (const x of todas) if (x.ministerioId === m.id && x.situacao === "publicada" && new Date(x.inicio).getTime() < Date.now()) for (const y of x.vagas) if (y.membroId && (ultima.get(y.membroId) ?? "") < x.inicio) ultima.set(y.membroId, x.inicio);
  const noHorario = (id: string) => choquesRegra(todas, e, id).length > 0;
  const lista = m.membros.filter((x) => x.funcoes.includes(v.funcaoId) && !excluir.includes(x.membroId)).map((x) => {
    const id = x.membroId;
    const n = vezes.get(id) ?? 0;
    const p = prefs[id] ?? {};
    const conj = cj.get(id);
    const conjAqui = conj?.id && (nesta.has(conj.id) || noHorario(conj.id));
    let ok = true, motivo = "";
    const aus = indisponivelRegra(ind as Indisponibilidade[], id, dia);
    if (nesta.has(id)) { ok = false; motivo = "Já está nesta escala"; }
    else if (aus) { ok = false; motivo = "Marcou que não pode neste dia"; }
    else if (noHorario(id)) { ok = false; motivo = "Já está em outra escala neste horário"; }
    else if (semCert.has(id)) { ok = false; motivo = "Sem certidão de antecedentes válida"; }
    else if (p.limiteMes && n >= p.limiteMes) { ok = false; motivo = `Já atingiu ${p.limiteMes} vez${p.limiteMes > 1 ? "es" : ""} no mês (limite dela)`; }
    else if (conjAqui && p.juntoConjuge === false) { ok = false; motivo = "O cônjuge serve neste culto e preferem revezar"; }
    else {
      const u = ultima.get(id);
      const semanas = u ? Math.max(1, Math.round((Date.now() - new Date(u).getTime()) / (7 * 864e5))) : 0;
      motivo = [n ? `${n} vez${n > 1 ? "es" : ""} no mês` : "Ainda não serviu no mês", u ? `serviu há ${semanas} semana${semanas > 1 ? "s" : ""}` : null, conjAqui && p.juntoConjuge ? "cônjuge no mesmo culto" : null].filter(Boolean).join(" · ");
    }
    return { membroId: id, nome: nomes[id] ?? "", foto: fotosAtuais[id], ok, motivo, vezesMes: n, u: ultima.get(id) ?? "", junto: Boolean(conjAqui && p.juntoConjuge) };
  });
  lista.sort((a, b) => Number(b.ok) - Number(a.ok) || Number(b.junto) - Number(a.junto) || a.vezesMes - b.vezesMes || a.u.localeCompare(b.u) || a.nome.localeCompare(b.nome, "pt-BR"));
  return lista.map(({ u: _u, junto: _j, ...x }, i) => ({ ...x, ...(i === 0 && x.ok ? { melhor: true } : {}) }));
}

/** O que só o voluntário vê: preferências, dias com culto, pedidos de troca e avisos. */
async function extrasDoVoluntario(euId: string, meus: MinisterioApp[], escalas: Escala[], porId: Map<string, MinisterioApp>, nomes: Nomes) {
  const { lerPrefsEscala } = await import("../server/escalas");
  const { dataComDia, hora } = await import("./datas");
  const agora = Date.now();
  const meusIds = new Set(meus.map((m) => m.id));
  const futuras = escalas.filter((e) => new Date(e.inicio).getTime() > agora - 4 * 3600e3);
  // dias em que os meus ministérios têm culto (para o calendário do "Não posso")
  const dias = new Map<string, string>();
  for (const e of futuras) if (meusIds.has(e.ministerioId)) { const d = diaDeRegra(e.inicio); if (!dias.has(d)) dias.set(d, e.titulo); }
  const fn = (m: MinisterioApp, id: string) => m.funcoes.find((f) => f.id === id)?.nome ?? "";
  const pedidos = futuras.filter((e) => e.situacao === "publicada").flatMap((e) => e.vagas.filter((v) => v.troca?.para === euId && v.membroId).map((v) => {
    const m = porId.get(e.ministerioId)!;
    return { escalaId: e.id, vagaId: v.id, de: nomes[v.membroId!] ?? "", funcao: fn(m, v.funcaoId), ministerio: m.nome, titulo: e.titulo, inicio: e.inicio, pedidoEm: v.troca!.pedidoEm };
  }));
  type Aviso = { id: string; tipo: "troca" | "escalado" | "lembrete" | "troca-minha" | "recusa" | "lider"; titulo: string; sub: string; em: string; novo: boolean; escalaId?: string; vagaId?: string };
  const avisos: Aviso[] = [];
  {
    const { lerMensagensLider } = await import("../server/mensagens-lider");
    const desde = new Date(agora - 30 * 864e5).toISOString();
    const recente = new Date(agora - 2 * 864e5).toISOString();
    for (const x of (await lerMensagensLider()).filter((y) => y.em >= desde && y.para.includes(euId))) {
      avisos.push({ id: x.id, tipo: "lider", titulo: x.texto, sub: `${porId.get(x.ministerioId)?.nome ?? "Liderança"} · ${x.deNome.split(" ")[0]}`, em: x.em, novo: x.em >= recente });
    }
  }
  for (const p of pedidos) avisos.push({ id: `t${p.vagaId}`, tipo: "troca", titulo: `${p.de.split(" ")[0]} pediu para você ficar no lugar`, sub: `${p.ministerio} · ${p.funcao} · ${dataComDia(diaDeRegra(p.inicio))} às ${hora(p.inicio)}`, em: p.pedidoEm, novo: true, escalaId: p.escalaId, vagaId: p.vagaId });
  for (const e of futuras.filter((x) => x.situacao === "publicada")) {
    const m = porId.get(e.ministerioId);
    if (!m) continue;
    for (const v of e.vagas.filter((x) => x.membroId === euId && !x.sugerida)) {
      const quando = `${dataComDia(diaDeRegra(e.inicio))} às ${hora(e.inicio)}`;
      const pub = [...e.historico].reverse().find((h) => h.o === "Publicou" || h.o.startsWith("Publicou"))?.em ?? e.alteradoEm;
      if (v.troca) avisos.push({ id: `m${v.id}`, tipo: "troca-minha", titulo: `Troca pedida a ${(nomes[v.troca.para] ?? "").split(" ")[0]}`, sub: `${m.nome} · ${e.titulo} · ${quando}. Até aceitar, a escala continua com você.`, em: v.troca.pedidoEm, novo: false, escalaId: e.id, vagaId: v.id });
      const t = new Date(e.inicio).getTime() - agora;
      if (t > 0 && t < 3 * 864e5 && v.resposta !== "recusado") avisos.push({ id: `l${v.id}`, tipo: "lembrete", titulo: `Lembrete: ${dataComDia(diaDeRegra(e.inicio)).split(",")[0].toLowerCase()}, você está em ${fn(m, v.funcaoId).toLowerCase()}`, sub: `${m.nome} · ${e.titulo} · ${hora(e.inicio)}`, em: new Date(agora - 1000).toISOString(), novo: v.resposta === "pendente", escalaId: e.id });
      avisos.push({ id: `e${v.id}`, tipo: "escalado", titulo: `Você foi escalado(a): ${m.nome}`, sub: `${e.titulo} · ${quando} · ${fn(m, v.funcaoId)}`, em: pub, novo: v.resposta === "pendente", escalaId: e.id });
    }
    // troca aceita: aparece para quem pediu
    for (const h of e.historico.filter((x) => x.o.startsWith("Troca:") && x.o.includes(`[${euId}]`))) avisos.push({ id: `h${e.id}${h.em}`, tipo: "troca-minha", titulo: h.o.replace(/\s*\[[^\]]+\]/g, "").replace(/^Troca:\s*/, ""), sub: `${m.nome} · ${e.titulo}`, em: h.em, novo: false, escalaId: e.id });
  }
  avisos.sort((a, b) => Number(b.tipo === "troca") - Number(a.tipo === "troca") || b.em.localeCompare(a.em));
  const p = (await lerPrefsEscala())[euId] ?? {};
  const cj = (await conjuges()).get(euId);
  const ehLiderAlgum = meus.some((m) => m.membros.some((x) => x.membroId === euId && x.lider));
  const plantao = ehLiderAlgum || meus.some((m) => /plant|oficia|diacon|presb/i.test(m.nome));
  return {
    prefs: { limiteMes: p.limiteMes ?? 0, juntoConjuge: p.juntoConjuge ?? true },
    conjuge: cj?.nome ?? null,
    diasCulto: [...dias.entries()].map(([dia, titulo]) => ({ dia, titulo })).sort((a, b) => a.dia.localeCompare(b.dia)),
    pedidosTroca: pedidos,
    avisos: avisos.slice(0, 30),
    plantao,
  };
}

/** Preferências: servir até N vezes por mês e junto ou separado do cônjuge. */
export const escPrefs = createServerFn({ method: "POST" })
  .validator((d: PrefsEscala) => {
    if (d.limiteMes !== undefined && !(Number.isInteger(d.limiteMes) && d.limiteMes >= 0 && d.limiteMes <= 12)) throw new Error("Limite inválido.");
    return d;
  })
  .handler(async ({ data }) => {
    const { exigirMembro } = await import("../server/membros");
    const { lerPrefsEscala, gravarPrefsEscala } = await import("../server/escalas");
    const eu = await exigirMembro();
    const p = await lerPrefsEscala();
    p[eu.id] = { ...(p[eu.id] ?? {}), ...(data.limiteMes !== undefined ? { limiteMes: data.limiteMes || undefined } : {}), ...(data.juntoConjuge !== undefined ? { juntoConjuge: data.juntoConjuge } : {}) };
    await gravarPrefsEscala(p);
    return { ok: true };
  });

/**
 * "Não posso": define de uma vez os dias fora num mês (calendário). Os períodos
 * longos que cruzam o mês são cortados nas bordas e o mês fica exatamente como marcado.
 */
export const escDias = createServerFn({ method: "POST" })
  .validator((d: { mes: string; dias: string[] }) => {
    if (!/^\d{4}-\d{2}$/.test(d?.mes ?? "")) throw new Error("Mês inválido.");
    if (!Array.isArray(d.dias) || d.dias.some((x) => !x.startsWith(d.mes) || !/^\d{4}-\d{2}-\d{2}$/.test(x))) throw new Error("Dias inválidos.");
    return d;
  })
  .handler(async ({ data }) => {
    const { exigirMembro, novoId } = await import("../server/membros");
    const { lerIndisponibilidades, gravarIndisponibilidades } = await import("../server/escalas");
    const eu = await exigirMembro();
    const ini = `${data.mes}-01`;
    const fimD = new Date(`${ini}T12:00:00Z`); fimD.setUTCMonth(fimD.getUTCMonth() + 1); fimD.setUTCDate(0);
    const fim = fimD.toISOString().slice(0, 10);
    const mais = (dia: string, n: number) => { const x = new Date(`${dia}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
    const agora = new Date().toISOString();
    const saida: Indisponibilidade[] = [];
    for (const i of await lerIndisponibilidades()) {
      if (i.membroId !== eu.id || i.ate < ini || i.de > fim) { saida.push(i); continue; }
      // fica só o que está fora deste mês
      if (i.de < ini) saida.push({ ...i, id: novoId("ind"), ate: mais(ini, -1) });
      if (i.ate > fim) saida.push({ ...i, id: novoId("ind"), de: mais(fim, 1) });
    }
    // dias seguidos viram um período só
    const dias = [...new Set(data.dias)].sort();
    for (let k = 0; k < dias.length; ) {
      let j = k;
      while (j + 1 < dias.length && dias[j + 1] === mais(dias[j]!, 1)) j++;
      saida.push({ id: novoId("ind"), membroId: eu.id, de: dias[k]!, ate: dias[j]!, criadoEm: agora });
      k = j + 1;
    }
    await gravarIndisponibilidades(saida);
    return { ok: true };
  });

async function minhaVagaPublicada(id: string, vagaId: string, euId: string) {
  const { lerEscalas, lerMinisterios } = await import("../server/escalas");
  const l = await lerEscalas();
  const e = l.find((x) => x.id === id);
  const v = e?.vagas.find((x) => x.id === vagaId);
  if (!e || !v) throw new Error("Esta escala mudou. Atualize a tela.");
  if (e.situacao !== "publicada") throw new Error("Esta escala ainda não foi publicada.");
  if (new Date(e.inicio).getTime() < Date.now()) throw new Error("Esta escala já passou.");
  const m = (await lerMinisterios()).find((x) => x.id === e.ministerioId);
  if (!m) throw new Error("Ministério não encontrado.");
  return { l, e, v, m, eu: euId };
}

/** Pedir troca: colegas com a mesma função, os bloqueados com o motivo. */
export const escTrocaCandidatos = createServerFn({ method: "GET" })
  .validator((d: { id: string; vagaId: string }) => d)
  .handler(async ({ data }) => {
    const { exigirMembro } = await import("../server/membros");
    const eu = await exigirMembro();
    const { e, v, m } = await minhaVagaPublicada(data.id, data.vagaId, eu.id);
    if (v.membroId !== eu.id) throw new Error("Esta vaga não é sua.");
    return { candidatos: (await candidatosDaVaga(e, m, v.id, [eu.id])).slice(0, 12) };
  });

export const escTrocaPedir = createServerFn({ method: "POST" })
  .validator((d: { id: string; vagaId: string; para: string }) => d)
  .handler(async ({ data }) => {
    const { exigirMembro } = await import("../server/membros");
    const { gravarEscalas } = await import("../server/escalas");
    const eu = await exigirMembro();
    const { l, e, v, m } = await minhaVagaPublicada(data.id, data.vagaId, eu.id);
    if (v.membroId !== eu.id) throw new Error("Esta vaga não é sua.");
    const c = (await candidatosDaVaga(e, m, v.id, [eu.id])).find((x) => x.membroId === data.para);
    if (!c) throw new Error("Essa pessoa não serve nesta função.");
    if (!c.ok) throw new Error(c.motivo);
    v.troca = { para: data.para, pedidoEm: new Date().toISOString() };
    e.historico.push({ em: v.troca.pedidoEm, quem: eu.nome, o: `Pediu troca para ${c.nome}` });
    await gravarEscalas(l);
    const fn = m.funcoes.find((f) => f.id === v.funcaoId)?.nome ?? "";
    await avisar([data.para], `${eu.nome.split(" ")[0]} pediu uma troca`, `${m.nome} · ${e.titulo}, ${await quandoCurto(e.inicio)} (${fn}). Toque para aceitar ou recusar.`, e.id);
    return { ok: true };
  });

export const escTrocaCancelar = createServerFn({ method: "POST" })
  .validator((d: { id: string; vagaId: string }) => d)
  .handler(async ({ data }) => {
    const { exigirMembro } = await import("../server/membros");
    const { gravarEscalas } = await import("../server/escalas");
    const eu = await exigirMembro();
    const { l, e, v } = await minhaVagaPublicada(data.id, data.vagaId, eu.id);
    if (v.membroId !== eu.id || !v.troca) return { ok: true };
    v.troca = undefined;
    e.historico.push({ em: new Date().toISOString(), quem: eu.nome, o: "Cancelou o pedido de troca" });
    await gravarEscalas(l);
    return { ok: true };
  });

/** O colega responde ao pedido de troca. Aceitou: a vaga passa para ele, já confirmada. */
export const escTrocaResponder = createServerFn({ method: "POST" })
  .validator((d: { id: string; vagaId: string; aceitar: boolean }) => d)
  .handler(async ({ data }) => {
    const { exigirMembro } = await import("../server/membros");
    const { gravarEscalas } = await import("../server/escalas");
    const eu = await exigirMembro();
    const { l, e, v, m } = await minhaVagaPublicada(data.id, data.vagaId, eu.id);
    if (v.troca?.para !== eu.id || !v.membroId) throw new Error("Este pedido de troca não está mais aberto.");
    const quem = v.membroId;
    const nomes = await nomesDosMembros();
    const fn = m.funcoes.find((f) => f.id === v.funcaoId)?.nome ?? "";
    const em = new Date().toISOString();
    v.troca = undefined;
    if (data.aceitar) {
      const c = (await candidatosDaVaga(e, m, v.id, [quem])).find((x) => x.membroId === eu.id);
      if (c && !c.ok) throw new Error(`Não dá para aceitar: ${c.motivo.toLowerCase()}.`);
      v.membroId = eu.id; v.resposta = "confirmado"; v.respondidoEm = em; v.motivo = undefined;
      e.historico.push({ em, quem: eu.nome, o: `Troca: ${eu.nome.split(" ")[0]} aceitou ficar no lugar de ${(nomes[quem] ?? "").split(" ")[0]} [${quem}]` });
    } else {
      e.historico.push({ em, quem: eu.nome, o: `Troca: ${eu.nome.split(" ")[0]} não pôde trocar [${quem}]` });
    }
    await gravarEscalas(l);
    const q = await quandoCurto(e.inicio);
    await avisar([quem], data.aceitar ? `${eu.nome.split(" ")[0]} aceitou a troca` : `${eu.nome.split(" ")[0]} não pôde trocar`, `${m.nome} · ${e.titulo}, ${q} (${fn}).${data.aceitar ? " A escala agora é dele(a)." : " A escala continua com você."}`, e.id);
    if (data.aceitar) {
      const lideres = m.membros.filter((x) => x.lider && x.membroId !== eu.id && x.membroId !== quem).map((x) => x.membroId);
      await avisar(lideres, `Troca na escala: ${m.nome}`, `${e.titulo}, ${q}: ${(nomes[eu.id] ?? eu.nome).split(" ")[0]} no lugar de ${(nomes[quem] ?? "").split(" ")[0]} (${fn}).`, e.id);
    }
    return { ok: true };
  });

// ─── Grade do mês (liderança) ───

async function escalaDoLider(id: string, euId: string) {
  const { lerEscalas, exigirLider } = await import("../server/escalas");
  const l = await lerEscalas();
  const e = l.find((x) => x.id === id);
  if (!e) throw new Error("Esta escala não existe mais.");
  const { m } = await exigirLider(e.ministerioId, euId);
  return { l, e, m };
}

/** Quem pode ficar numa vaga (para o líder escolher). */
export const escCandidatos = createServerFn({ method: "GET" })
  .validator((d: { id: string; vagaId: string }) => d)
  .handler(async ({ data }) => {
    const { exigirMembro } = await import("../server/membros");
    const eu = await exigirMembro();
    const { e, m } = await escalaDoLider(data.id, eu.id);
    return { candidatos: (await candidatosDaVaga(e, m, data.vagaId)).slice(0, 15) };
  });

/** Grade: põe (como sugestão, ainda sem avisar) ou tira alguém de uma vaga. */
export const escGradeVaga = createServerFn({ method: "POST" })
  .validator((d: { id: string; vagaId: string; membroId?: string | null }) => d)
  .handler(async ({ data }) => {
    const { exigirMembro } = await import("../server/membros");
    const { gravarEscalas } = await import("../server/escalas");
    const eu = await exigirMembro();
    const { l, e, m } = await escalaDoLider(data.id, eu.id);
    const v = e.vagas.find((x) => x.id === data.vagaId);
    if (!v) throw new Error("Vaga não encontrada.");
    if (new Date(e.inicio).getTime() < Date.now() - 3 * 3600e3) throw new Error("Esta escala já passou.");
    const saiu = v.membroId && !v.sugerida && e.situacao === "publicada" ? v.membroId : null;
    if (data.membroId) {
      if (!m.membros.some((x) => x.membroId === data.membroId && x.funcoes.includes(v.funcaoId))) throw new Error("Essa pessoa não tem esta função no ministério.");
      await conferirCertidoes(m, [data.membroId], e.inicio);
      Object.assign(v, { membroId: data.membroId, sugerida: true, resposta: "pendente", motivo: undefined, troca: undefined, respondidoEm: undefined });
    } else Object.assign(v, { membroId: undefined, sugerida: undefined, resposta: "pendente", motivo: undefined, troca: undefined });
    e.alteradoEm = new Date().toISOString();
    e.historico.push({ em: e.alteradoEm, quem: eu.nome, o: data.membroId ? "Sugeriu um nome na grade" : "Esvaziou uma vaga na grade" });
    await gravarEscalas(l);
    if (saiu && saiu !== data.membroId && saiu !== eu.id) await avisar([saiu], `Mudança na escala: ${m.nome}`, `Você não está mais em ${e.titulo}, ${await quandoCurto(e.inicio)}.`, e.id);
    return { ok: true };
  });

const doMes = (l: Escala[], ministerioId: string, mes: string) => l.filter((e) => e.ministerioId === ministerioId && mesDeRegra(e.inicio) === mes && new Date(e.inicio).getTime() > Date.now() - 3 * 3600e3).sort((a, b) => a.inicio.localeCompare(b.inicio));

/** Preenche as vagas vazias (e as recusadas) do mês com o mais indicado de cada uma. */
export const escSugerirMes = createServerFn({ method: "POST" })
  .validator((d: { ministerioId: string; mes: string }) => d)
  .handler(async ({ data }) => {
    const { exigirMembro } = await import("../server/membros");
    const { lerEscalas, gravarEscalas, exigirLider } = await import("../server/escalas");
    const eu = await exigirMembro();
    const { m } = await exigirLider(data.ministerioId, eu.id);
    let n = 0;
    const l = await lerEscalas();
    const ctx = await contextoCandidatos(l);
    // uma vaga de cada vez: a contagem do mês acompanha as sugestões já feitas
    for (const e of doMes(l, m.id, data.mes)) {
      for (const v of e.vagas) {
        if (v.membroId && v.resposta !== "recusado") continue;
        const sai = v.membroId;
        if (sai) v.membroId = undefined;
        const c = (await candidatosDaVaga(e, m, v.id, sai ? [sai] : [], ctx)).find((x) => x.ok);
        if (!c) { if (sai) v.membroId = sai; continue; }
        Object.assign(v, { membroId: c.membroId, sugerida: true, resposta: "pendente", motivo: undefined, troca: undefined });
        n++;
      }
    }
    if (n) await gravarEscalas(l);
    return { preenchidas: n };
  });

/** Publica o mês: rascunhos viram escalas e as sugestões viram convites (um aviso por pessoa). */
export const escPublicarMes = createServerFn({ method: "POST" })
  .validator((d: { ministerioId: string; mes: string }) => d)
  .handler(async ({ data }) => {
    const { exigirMembro } = await import("../server/membros");
    const { lerEscalas, gravarEscalas, exigirLider } = await import("../server/escalas");
    const eu = await exigirMembro();
    const { m } = await exigirLider(data.ministerioId, eu.id);
    const l = await lerEscalas();
    const agora = new Date().toISOString();
    const convites = new Map<string, number>();
    let escalas = 0;
    for (const e of doMes(l, m.id, data.mes)) {
      const temGente = e.vagas.some((v) => v.membroId);
      if (!temGente && e.situacao === "rascunho") continue;
      let mudou = false;
      const novos = new Set<string>();
      if (e.situacao === "rascunho") { e.situacao = "publicada"; mudou = true; for (const v of e.vagas) if (v.membroId) novos.add(v.membroId); }
      for (const v of e.vagas) if (v.sugerida) { v.sugerida = undefined; v.resposta = "pendente"; mudou = true; if (v.membroId) novos.add(v.membroId); }
      novos.delete(eu.id);
      for (const id of novos) convites.set(id, (convites.get(id) ?? 0) + 1);
      if (mudou) { e.historico.push({ em: agora, quem: eu.nome, o: "Publicou (mês)" }); e.alteradoEm = agora; escalas++; }
    }
    await gravarEscalas(l);
    const [ano, mm] = data.mes.split("-");
    const nomeMes = new Date(Date.UTC(Number(ano), Number(mm) - 1, 15)).toLocaleDateString("pt-BR", { month: "long", timeZone: "UTC" });
    for (const [id, k] of convites) await avisar([id], `Escala de ${nomeMes} publicada: ${m.nome}`, `Você está em ${k} data${k > 1 ? "s" : ""}. Toque para ver e confirmar.`, "");
    return { escalas, pessoas: convites.size };
  });

/** Preparo de uma data (músicas, dress code, lição/estudo), direto da grade. */
export const escPreparo = createServerFn({ method: "POST" })
  .validator((d: { id: string; musicas?: Musica[]; traje?: string; tema?: TemaEscala | null }) => {
    if ((d.musicas ?? []).length > 40) throw new Error("Lista grande demais.");
    return d;
  })
  .handler(async ({ data }) => {
    const { exigirMembro } = await import("../server/membros");
    const { gravarEscalas, novoId } = await import("../server/escalas");
    const eu = await exigirMembro();
    // o líder edita tudo; o(a) ministro(a) escalado(a) edita só as músicas (título, tom, cifra e link)
    const { l, e, ministro } = await escalaDoLider(data.id, eu.id).then((r) => ({ ...r, ministro: false })).catch(async (erro) => {
      const { lerEscalas, lerMinisterios } = await import("../server/escalas");
      const l = await lerEscalas();
      const e = l.find((x) => x.id === data.id);
      const m = e && (await lerMinisterios()).find((x) => x.id === e.ministerioId);
      if (!e || !m || !ministroDa(e, m, eu.id)) throw erro;
      return { l, e, m, ministro: true };
    });
    if (ministro) { delete data.traje; delete data.tema; }
    const url = (s?: string) => { const t = (s ?? "").trim(); return /^https?:\/\//i.test(t) ? t.slice(0, 400) : undefined; };
    if (data.musicas) e.musicas = data.musicas.filter((x) => (x.titulo ?? "").trim()).map((x) => ({ id: x.id || novoId("mu"), hino: x.hino, repertorioId: typeof x.repertorioId === "string" && /^(dr|rep)-[\w-]{2,40}$/.test(x.repertorioId) ? x.repertorioId : undefined, titulo: x.titulo.trim().slice(0, 120), artista: (x.artista ?? "").trim().slice(0, 80) || undefined, tom: (x.tom ?? "").trim().slice(0, 8) || undefined, link: url(x.link), cifra: url(x.cifra) }));
    if ("traje" in data) e.traje = (data.traje ?? "").trim().slice(0, 120) || undefined;
    if ("tema" in data) e.tema = limparTema(data.tema);
    e.alteradoEm = new Date().toISOString();
    e.historico.push({ em: e.alteradoEm, quem: eu.nome, o: ministro ? "Atualizou o repertório (ministro)" : "Atualizou o preparo" });
    await gravarEscalas(l);
    return { ok: true };
  });

// ─── Plantão: o culto de hoje, todos os ministérios ───

async function podePlantao(euId: string) {
  const { lerMinisterios } = await import("../server/escalas");
  const ms = await lerMinisterios();
  return ms.some((m) => m.membros.some((x) => x.membroId === euId && (x.lider || /plant|oficia|diacon|presb/i.test(m.nome))));
}

async function diaDoPlantao(l: Escala[]) {
  const { diaBrasilia } = await import("./datas");
  const hoje = diaBrasilia();
  const publicadas = l.filter((e) => e.situacao === "publicada");
  if (publicadas.some((e) => diaDeRegra(e.inicio) === hoje)) return hoje;
  // sem culto hoje: o próximo dia com escalas (até 7 dias)
  return publicadas.map((e) => diaDeRegra(e.inicio)).filter((d) => d > hoje).sort()[0] ?? hoje;
}

export const escHoje = createServerFn({ method: "GET" }).handler(async () => {
  const { exigirMembro } = await import("../server/membros");
  const { lerEscalas, lerMinisterios } = await import("../server/escalas");
  const eu = await exigirMembro();
  if (!(await podePlantao(eu.id))) throw new Error("O plantão é para a liderança e os oficiais.");
  const l = await lerEscalas();
  const dia = await diaDoPlantao(l);
  const ms = new Map((await lerMinisterios()).map((m) => [m.id, m]));
  const nomes = await nomesDosMembros();
  const doDia = l.filter((e) => e.situacao === "publicada" && diaDeRegra(e.inicio) === dia).sort((a, b) => a.inicio.localeCompare(b.inicio));
  const grupos = doDia.flatMap((e) => {
    const m = ms.get(e.ministerioId);
    if (!m) return [];
    const ordem = new Map(m.funcoes.map((f, i) => [f.id, i]));
    return [{
      escalaId: e.id, ministerio: m.nome, icone: m.icone, titulo: e.titulo, inicio: e.inicio,
      pessoas: [...e.vagas].filter((v) => !v.sugerida).sort((a, b) => (ordem.get(a.funcaoId) ?? 99) - (ordem.get(b.funcaoId) ?? 99)).map((v) => ({
        vagaId: v.id, funcao: m.funcoes.find((f) => f.id === v.funcaoId)?.nome ?? "", membroId: v.membroId, nome: v.membroId ? nomes[v.membroId] ?? "" : undefined, foto: v.membroId ? fotosAtuais[v.membroId] : undefined, resposta: v.resposta,
      })),
    }];
  });
  const pessoas = grupos.flatMap((g) => g.pessoas);
  const { diaBrasilia } = await import("./datas");
  const avisado = (await (await import("../server/armazem")).ler<string>(`escalas:plantao-avisado:${dia}`)) ?? null;
  return {
    dia, ehHoje: dia === diaBrasilia(),
    cultos: [...new Map(doDia.map((e) => [e.inicio, e.titulo])).entries()].map(([inicio, titulo]) => ({ inicio, titulo })),
    grupos,
    total: pessoas.length, confirmados: pessoas.filter((p) => p.membroId && p.resposta === "confirmado").length,
    avisadoEm: avisado,
  };
});

/** Plantão: avisa os líderes dos ministérios com pendências no dia. */
export const escHojeAvisar = createServerFn({ method: "POST" }).handler(async () => {
  const { exigirMembro } = await import("../server/membros");
  const { lerEscalas, lerMinisterios } = await import("../server/escalas");
  const { ler, gravar } = await import("../server/armazem");
  const eu = await exigirMembro();
  if (!(await podePlantao(eu.id))) throw new Error("O plantão é para a liderança e os oficiais.");
  const l = await lerEscalas();
  const dia = await diaDoPlantao(l);
  const chave = `escalas:plantao-avisado:${dia}`;
  const ja = await ler<string>(chave);
  if (ja && Date.now() - new Date(ja).getTime() < 60 * 60_000) throw new Error("Os líderes já foram avisados há menos de 1 hora.");
  const ms = new Map((await lerMinisterios()).map((m) => [m.id, m]));
  let lideres = 0;
  for (const e of l.filter((x) => x.situacao === "publicada" && diaDeRegra(x.inicio) === dia)) {
    const pend = e.vagas.filter((v) => !v.sugerida && (!v.membroId || v.resposta !== "confirmado")).length;
    const m = ms.get(e.ministerioId);
    if (!pend || !m) continue;
    const ids = m.membros.filter((x) => x.lider && x.membroId !== eu.id).map((x) => x.membroId);
    lideres += ids.length;
    await avisar(ids, `Plantão: ${pend} pendência${pend > 1 ? "s" : ""} no ${m.nome}`, `${e.titulo}, ${await quandoCurto(e.inicio)}. Veja quem ainda não confirmou.`, e.id);
  }
  await gravar(chave, new Date().toISOString());
  return { lideres };
});
