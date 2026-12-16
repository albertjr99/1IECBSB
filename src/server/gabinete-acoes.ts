/**
 * Gabinete pastoral (servidor): funções do app dos membros (/api/m), do pastor
 * no app, lembretes e a lógica que o painel usa. O assunto é só uma de duas opções: nada do conteúdo da conversa
 * é guardado.
 */
import type { Assunto, FaixaAtendimento, Bloqueio, PedidoGabinete, PastorGabinete } from "@/lib/gabinete";

const comValidacao = <T, R>(validar: (d: T) => T, h: (a: { data: T }) => Promise<R>) => ({ data }: { data: T }) => h({ data: validar(data) });

async function quandoTexto(iso: string) {
  const { emBrasilia, DIAS } = await import("@/lib/datas");
  const b = emBrasilia(iso);
  const p2 = (n: number) => String(n).padStart(2, "0");
  return `${DIAS[b.semana]}, ${p2(b.dia)}/${p2(b.mes)} às ${p2(b.hora)}h${p2(b.minuto)}`;
}

/** Pastor como o app vê: sem os vínculos internos. */
function pastorPublico(p: PastorGabinete) {
  return { id: p.id, nome: p.nome, cargo: p.cargo, foto: p.foto, local: p.local, duracao: p.duracao, atende: p.faixas.length > 0 };
}

async function avisar(membroIds: (string | undefined)[], titulo: string, texto: string, dados: Record<string, string> = { tela: "gabinete" }) {
  const ids = membroIds.filter(Boolean) as string[];
  if (!ids.length) return;
  const { enviarPush } = await import("./push");
  await enviarPush(ids, { titulo, texto, dados }).catch(() => null);
}

// ─── membro ───

export const appGabinete = async () => {
  const { exigirMembro } = await import("./membros");
  const { lerPastoresGabinete, lerPedidosGabinete } = await import("./gabinete");
  const eu = await exigirMembro();
  const pastores = await lerPastoresGabinete();
  const pedidos = await lerPedidosGabinete();
  const corte = Date.now() - 45 * 864e5;
  const meus = pedidos.filter((p) => p.membroId === eu.id && Date.parse(p.inicio) > corte).sort((a, b) => {
    const ativo = (x: PedidoGabinete) => (x.situacao === "sugerido" ? 0 : x.situacao === "aguardando" ? 1 : x.situacao === "confirmado" && Date.parse(x.fim) > Date.now() ? 2 : 3);
    return ativo(a) - ativo(b) || a.inicio.localeCompare(b.inicio);
  }).map(({ lembretes: _l, ...p }) => p);
  const souPastor = pastores.find((p) => p.membroId === eu.id);
  return {
    pastores: pastores.map(pastorPublico),
    meus,
    pastor: souPastor ? { id: souPastor.id, pendentes: pedidos.filter((p) => p.pastorId === souPastor.id && p.situacao === "aguardando" && Date.parse(p.inicio) > Date.now()).length } : null,
  };
};

export const appGabineteAgenda = comValidacao((d: { pastorId: string }) => d, async ({ data }) => {
  const { exigirMembro } = await import("./membros");
  const { lerPastoresGabinete, lerPedidosGabinete } = await import("./gabinete");
  const { agendaDoPastor } = await import("@/lib/gabinete");
  const { diaBrasilia } = await import("@/lib/datas");
  await exigirMembro();
  const p = (await lerPastoresGabinete()).find((x) => x.id === data.pastorId);
  if (!p) throw new Error("Pastor não encontrado.");
  return { dias: agendaDoPastor(p, await lerPedidosGabinete(), diaBrasilia()) };
});

export const appGabinetePedir = comValidacao((d: { pastorId: string; assunto: Assunto; inicio: string }) => {
  if (d?.assunto !== "pessoal" && d?.assunto !== "administrativo") throw new Error("Escolha o assunto.");
  if (!d.pastorId || !d.inicio) throw new Error("Escolha o pastor, o dia e o horário.");
  return d;
}, async ({ data }) => {
  const { exigirMembro, novoId } = await import("./membros");
  const { lerPastoresGabinete, lerPedidosGabinete, gravarPedidosGabinete } = await import("./gabinete");
  const { agendaDoPastor, ASSUNTO_CURTO } = await import("@/lib/gabinete");
  const { diaBrasilia } = await import("@/lib/datas");
  const { registrar } = await import("./armazem");
  const eu = await exigirMembro();
  const p = (await lerPastoresGabinete()).find((x) => x.id === data.pastorId);
  if (!p) throw new Error("Pastor não encontrado.");
  const pedidos = await lerPedidosGabinete();
  if (pedidos.some((x) => x.membroId === eu.id && x.situacao === "aguardando" && Date.parse(x.inicio) > Date.now()))
    throw new Error("Você já tem um pedido aguardando resposta. Espere o pastor responder ou cancele o pedido.");
  const h = agendaDoPastor(p, pedidos, diaBrasilia()).flatMap((x) => x.horas).find((x) => x.inicio === new Date(data.inicio).toISOString());
  if (!h) throw new Error("Este horário não está mais na agenda do pastor. Escolha outro.");
  if (!h.livre) throw new Error("Alguém acabou de pedir este horário. Escolha outro.");
  const pedido: PedidoGabinete = { id: novoId("g"), membroId: eu.id, membroNome: eu.nome, pastorId: p.id, assunto: data.assunto, inicio: h.inicio, fim: h.fim, situacao: "aguardando", criadoEm: new Date().toISOString() };
  pedidos.push(pedido);
  await gravarPedidosGabinete(pedidos);
  await registrar(eu.nome, "Pediu gabinete pastoral", `${p.nome} · ${ASSUNTO_CURTO[data.assunto]}`);
  await avisar([p.membroId], "Novo pedido de gabinete", `${eu.nome} · ${ASSUNTO_CURTO[data.assunto]} · ${await quandoTexto(h.inicio)}`, { tela: "gabinete-pastor" });
  return { ok: true, id: pedido.id };
});

export const appGabineteCancelar = comValidacao((d: { id: string }) => d, async ({ data }) => {
  const { exigirMembro } = await import("./membros");
  const { lerPastoresGabinete, lerPedidosGabinete, gravarPedidosGabinete } = await import("./gabinete");
  const { registrar } = await import("./armazem");
  const eu = await exigirMembro();
  const l = await lerPedidosGabinete();
  const p = l.find((x) => x.id === data.id && x.membroId === eu.id);
  if (!p) throw new Error("Pedido não encontrado.");
  if (!["aguardando", "confirmado", "sugerido"].includes(p.situacao)) return { ok: true };
  const estava = p.situacao;
  p.situacao = "cancelado"; p.canceladoPor = "membro"; p.respondidoEm = new Date().toISOString();
  await gravarPedidosGabinete(l);
  await registrar(eu.nome, "Cancelou pedido de gabinete", "");
  if (estava === "confirmado") {
    const pastor = (await lerPastoresGabinete()).find((x) => x.id === p.pastorId);
    await avisar([pastor?.membroId], "Gabinete cancelado", `${eu.nome} cancelou a conversa de ${await quandoTexto(p.inicio)}.`, { tela: "gabinete-pastor" });
  }
  return { ok: true };
});

/** O membro aceita (ou não) o horário que o pastor sugeriu. */
export const appGabineteSugestao = comValidacao((d: { id: string; aceitar: boolean }) => d, async ({ data }) => {
  const { exigirMembro } = await import("./membros");
  const { lerPastoresGabinete, lerPedidosGabinete, gravarPedidosGabinete } = await import("./gabinete");
  const eu = await exigirMembro();
  const l = await lerPedidosGabinete();
  const p = l.find((x) => x.id === data.id && x.membroId === eu.id);
  if (!p || p.situacao !== "sugerido" || !p.sugestao) throw new Error("Esta sugestão não está mais valendo.");
  const pastor = (await lerPastoresGabinete()).find((x) => x.id === p.pastorId);
  if (data.aceitar) {
    p.inicio = p.sugestao.inicio; p.fim = p.sugestao.fim; p.situacao = "confirmado";
    await avisar([pastor?.membroId], "Horário aceito", `${eu.nome} aceitou ${await quandoTexto(p.inicio)}.`, { tela: "gabinete-pastor" });
  } else {
    p.situacao = "cancelado"; p.canceladoPor = "membro";
    await avisar([pastor?.membroId], "Horário sugerido não serviu", `${eu.nome} não pode ${await quandoTexto(p.sugestao.inicio)}.`, { tela: "gabinete-pastor" });
  }
  delete p.sugestao;
  p.respondidoEm = new Date().toISOString();
  await gravarPedidosGabinete(l);
  return { ok: true };
});

// ─── resposta do pastor (app e painel) ───

export type Resposta = { id: string; acao: "confirmar" | "sugerir" | "recusar" | "cancelar"; inicio?: string; mensagem?: string };
export const validarResposta = (d: Resposta) => {
  if (!d?.id || !["confirmar", "sugerir", "recusar", "cancelar"].includes(d.acao)) throw new Error("Resposta inválida.");
  if (d.acao === "sugerir" && !d.inicio) throw new Error("Escolha o horário que quer sugerir.");
  if (d.mensagem && d.mensagem.length > 280) throw new Error("O recado pode ter até 280 letras.");
  return d;
};

export async function responder(d: Resposta, pastorPermitido: (pastorId: string) => boolean, autor: string) {
  const { lerPastoresGabinete, lerPedidosGabinete, gravarPedidosGabinete } = await import("./gabinete");
  const { agendaDoPastor } = await import("@/lib/gabinete");
  const { diaBrasilia } = await import("@/lib/datas");
  const { registrar } = await import("./armazem");
  const l = await lerPedidosGabinete();
  const p = l.find((x) => x.id === d.id);
  if (!p || !pastorPermitido(p.pastorId)) throw new Error("Pedido não encontrado.");
  const pastor = (await lerPastoresGabinete()).find((x) => x.id === p.pastorId)!;
  const msg = d.mensagem?.trim() || undefined;
  const nome = pastor.nome;
  if (d.acao === "confirmar") {
    if (p.situacao !== "aguardando") throw new Error("Este pedido já foi respondido.");
    p.situacao = "confirmado";
    await avisar([p.membroId], "Gabinete confirmado", `${nome} confirmou ${await quandoTexto(p.inicio)} · ${pastor.local}.`);
  } else if (d.acao === "sugerir") {
    if (p.situacao !== "aguardando" && p.situacao !== "sugerido") throw new Error("Este pedido já foi respondido.");
    const h = agendaDoPastor(pastor, l, diaBrasilia(), Date.now(), 60, 2, p.id).flatMap((x) => x.horas).find((x) => x.inicio === new Date(d.inicio!).toISOString());
    if (!h || !h.livre) throw new Error("Este horário não está livre. Escolha outro.");
    p.situacao = "sugerido"; p.sugestao = { inicio: h.inicio, fim: h.fim };
    await avisar([p.membroId], "O pastor sugeriu outro horário", `${nome} sugeriu ${await quandoTexto(h.inicio)}. Abra o app para aceitar.`);
  } else if (d.acao === "recusar") {
    if (p.situacao !== "aguardando" && p.situacao !== "sugerido") throw new Error("Este pedido já foi respondido.");
    p.situacao = "recusado"; delete p.sugestao;
    await avisar([p.membroId], "Pedido de gabinete", `${nome} não poderá atender neste horário.${msg ? ` “${msg}”` : " Você pode pedir outro."}`);
  } else {
    if (p.situacao !== "confirmado") throw new Error("Só dá para desmarcar um gabinete confirmado.");
    p.situacao = "cancelado"; p.canceladoPor = "pastor";
    await avisar([p.membroId], "Gabinete desmarcado", `${nome} precisou desmarcar ${await quandoTexto(p.inicio)}.${msg ? ` “${msg}”` : ""}`);
  }
  if (msg) p.mensagem = msg; else delete p.mensagem;
  p.respondidoEm = new Date().toISOString();
  await gravarPedidosGabinete(l);
  const rot = { confirmar: "Confirmou gabinete", sugerir: "Sugeriu outro horário de gabinete", recusar: "Recusou pedido de gabinete", cancelar: "Desmarcou gabinete" }[d.acao];
  await registrar(autor, rot, `${nome} · ${p.membroNome}`);
  return { ok: true };
}

/** Pedidos de uma agenda, como o pastor vê (app e painel). */
export async function dadosDoPastor(pastor: PastorGabinete, pedidos: PedidoGabinete[]) {
  const { agendaDoPastor } = await import("@/lib/gabinete");
  const { diaBrasilia } = await import("@/lib/datas");
  const agora = Date.now();
  const deste = pedidos.filter((p) => p.pastorId === pastor.id).map(({ lembretes: _l, ...p }) => p);
  return {
    pendentes: deste.filter((p) => p.situacao === "aguardando" && Date.parse(p.inicio) > agora).sort((a, b) => a.criadoEm.localeCompare(b.criadoEm)),
    sugeridos: deste.filter((p) => p.situacao === "sugerido" && Date.parse(p.sugestao?.inicio ?? p.inicio) > agora),
    proximos: deste.filter((p) => p.situacao === "confirmado" && Date.parse(p.fim) > agora).sort((a, b) => a.inicio.localeCompare(b.inicio)),
    agenda: agendaDoPastor(pastor, pedidos, diaBrasilia(), agora, 42, 0),
  };
}

export const appGabinetePastor = async () => {
  const { exigirMembro } = await import("./membros");
  const { lerPastoresGabinete, lerPedidosGabinete } = await import("./gabinete");
  const eu = await exigirMembro();
  const pastor = (await lerPastoresGabinete()).find((p) => p.membroId === eu.id);
  if (!pastor) throw new Error("Esta área é dos pastores.");
  return { pastor: { ...pastorPublico(pastor), faixas: pastor.faixas, bloqueios: pastor.bloqueios }, ...(await dadosDoPastor(pastor, await lerPedidosGabinete())) };
};

export const appGabineteResponder = comValidacao(validarResposta, async ({ data }) => {
  const { exigirMembro } = await import("./membros");
  const { lerPastoresGabinete } = await import("./gabinete");
  const eu = await exigirMembro();
  const meus = new Set((await lerPastoresGabinete()).filter((p) => p.membroId === eu.id).map((p) => p.id));
  return responder(data, (id) => meus.has(id), eu.nome);
});

/** Lembretes dos gabinetes confirmados: na véspera (por volta das 18h) e 2 horas antes. */
export async function lembretesGabinete() {
  const { lerPastoresGabinete, lerPedidosGabinete, gravarPedidosGabinete } = await import("./gabinete");
  const { emBrasilia, diaBrasilia } = await import("@/lib/datas");
  const l = await lerPedidosGabinete();
  const pastores = new Map((await lerPastoresGabinete()).map((p) => [p.id, p]));
  const agora = Date.now();
  const amanha = diaBrasilia(agora + 864e5);
  const tardinha = emBrasilia(agora).hora >= 18;
  let n = 0;
  for (const p of l) {
    if (p.situacao !== "confirmado") continue;
    const t = Date.parse(p.inicio);
    if (t < agora) continue;
    const pastor = pastores.get(p.pastorId);
    const ja = new Set(p.lembretes ?? []);
    const hora = await quandoTexto(p.inicio);
    if (!ja.has("v") && tardinha && diaBrasilia(t) === amanha) {
      await avisar([p.membroId], "Amanhã: gabinete pastoral", `${pastor?.nome ?? "O pastor"} espera você ${hora} · ${pastor?.local ?? ""}.`);
      await avisar([pastor?.membroId], "Amanhã: gabinete", `${p.membroNome} · ${hora}.`, { tela: "gabinete-pastor" });
      ja.add("v"); n++;
    }
    if (!ja.has("2h") && t - agora <= 2 * 3600e3) {
      await avisar([p.membroId], "Daqui a pouco: gabinete pastoral", `Sua conversa com ${pastor?.nome ?? "o pastor"} é ${hora}.`);
      await avisar([pastor?.membroId], "Daqui a pouco: gabinete", `${p.membroNome} · ${hora}.`, { tela: "gabinete-pastor" });
      ja.add("2h"); n++;
    }
    if (ja.size !== (p.lembretes ?? []).length) p.lembretes = [...ja];
  }
  if (n) await gravarPedidosGabinete(l);
  return n;
}
