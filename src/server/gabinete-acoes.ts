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
/** Foto guardada no conteúdo como data URL vira um endereço leve (/api/lideranca-foto/…). */
function fotoLeve(id: string, foto: string) {
  if (!foto.startsWith("data:")) return foto;
  let h = 0;
  for (let i = 0; i < foto.length; i += 97) h = (h * 31 + foto.charCodeAt(i)) | 0;
  return `/api/lideranca-foto/${encodeURIComponent(id)}?v=${(h >>> 0).toString(36)}`;
}
function pastorPublico(p: PastorGabinete, atende = true) {
  return { id: p.id, nome: p.nome, cargo: p.cargo, foto: fotoLeve(p.id, p.foto), local: p.local, duracao: p.duracao, atende };
}
/** Quem recebe os avisos do membro: quem pediu e quem vai junto. */
const doMembro = (p: PedidoGabinete) => [p.membroId, ...(p.acompanhantes ?? []).map((a) => a.id)];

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
  const { agendaDoPastor } = await import("@/lib/gabinete");
  const { diaBrasilia } = await import("@/lib/datas");
  // com a agenda restrita, o pastor só "atende" se tiver algum horário livre nas datas que definiu
  const atende = (p: PastorGabinete) => !p.restrito || agendaDoPastor(p, pedidos, diaBrasilia(), Date.now(), 90, 3, undefined, true).some((d) => d.horas.some((h) => h.livre));
  // conversas em que alguém incluiu esta pessoa
  const comigo = pedidos.filter((p) => p.acompanhantes?.some((a) => a.id === eu.id) && ["aguardando", "confirmado", "sugerido"].includes(p.situacao) && Date.parse(p.fim) > Date.now())
    .sort((a, b) => a.inicio.localeCompare(b.inicio)).map(({ lembretes: _l, ...p }) => p);
  return {
    // o pastor não aparece na própria lista: com ele mesmo não se marca conversa
    pastores: pastores.filter((p) => p.membroId !== eu.id).map((p) => pastorPublico(p, atende(p))),
    meus,
    comigo,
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
  return { dias: agendaDoPastor(p, await lerPedidosGabinete(), diaBrasilia(), Date.now(), p.restrito ? 90 : 60, 3, undefined, true) };
});

/** Busca no rol de membros do app (para incluir quem vai junto): nome e foto, de 2 letras em diante. */
export const appMembrosBusca = comValidacao((d: { q: string }) => {
  if ((d?.q ?? "").trim().length < 2) throw new Error("Digite ao menos 2 letras.");
  return d;
}, async ({ data }) => {
  const { exigirMembro, lerMembros } = await import("./membros");
  const { versaoDaFoto } = await import("./fotos-membros");
  const eu = await exigirMembro();
  const norm = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const q = norm(data.q.trim());
  const l = (await lerMembros()).filter((m) => m.situacao === "ativo" && m.id !== eu.id && !m.exemplo && norm(m.nome).split(/\s+/).some((p, i, arr) => p.startsWith(q) || arr.slice(i).join(" ").startsWith(q)));
  return { membros: l.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")).slice(0, 20).map((m) => ({ id: m.id, nome: m.nome, foto: m.foto ? versaoDaFoto(m.foto) : undefined })) };
});

export const appGabinetePedir = comValidacao((d: { pastorId: string; assunto: Assunto; inicio: string; acompanhantes?: string[] }) => {
  if (d?.assunto !== "pessoal" && d?.assunto !== "administrativo") throw new Error("Escolha o assunto.");
  if (d.acompanhantes && (!Array.isArray(d.acompanhantes) || d.acompanhantes.length > 4)) throw new Error("Escolha até 4 pessoas para ir junto.");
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
  if (p.membroId === eu.id) throw new Error("Este é o seu próprio gabinete. Escolha outro pastor.");
  const pedidos = await lerPedidosGabinete();
  if (pedidos.some((x) => x.membroId === eu.id && x.situacao === "aguardando" && Date.parse(x.inicio) > Date.now()))
    throw new Error("Você já tem um pedido aguardando resposta. Espere o pastor responder ou cancele o pedido.");
  // a trava é aqui, no servidor: quem tentar um dia ou hora fora do que o pastor definiu é recusado
  const h = agendaDoPastor(p, pedidos, diaBrasilia(), Date.now(), p.restrito ? 90 : 60, 3, undefined, true).flatMap((x) => x.horas).find((x) => x.inicio === new Date(data.inicio).toISOString());
  if (!h) throw new Error(p.restrito ? "Este pastor atende só nos dias e horários que ele definiu. Escolha um dos horários disponíveis." : "Escolha um horário a partir de 3 horas de agora, das 8h às 21h.");
  if (!h.livre) throw new Error("O pastor já tem uma conversa neste horário. Escolha outro.");
  let acompanhantes: { id: string; nome: string }[] = [];
  if (data.acompanhantes?.length) {
    const { lerMembros } = await import("./membros");
    const ativos = new Map((await lerMembros()).filter((m) => m.situacao === "ativo").map((m) => [m.id, m.nome]));
    acompanhantes = [...new Set(data.acompanhantes)].filter((id) => id !== eu.id && ativos.has(id)).map((id) => ({ id, nome: ativos.get(id)! }));
  }
  const pedido: PedidoGabinete = { id: novoId("g"), membroId: eu.id, membroNome: eu.nome, pastorId: p.id, assunto: data.assunto, inicio: h.inicio, fim: h.fim, situacao: "aguardando", criadoEm: new Date().toISOString(), ...(acompanhantes.length ? { acompanhantes } : {}) };
  pedidos.push(pedido);
  await gravarPedidosGabinete(pedidos);
  await registrar(eu.nome, "Pediu gabinete pastoral", `${p.nome} · ${ASSUNTO_CURTO[data.assunto]}`);
  await avisar([p.membroId], "Novo pedido de gabinete", `${eu.nome}${acompanhantes.length ? ` e mais ${acompanhantes.length}` : ""} · ${ASSUNTO_CURTO[data.assunto]} · ${await quandoTexto(h.inicio)}`, { tela: "gabinete-pastor" });
  if (acompanhantes.length) await avisar(acompanhantes.map((a) => a.id), "Gabinete pastoral", `${eu.nome} incluiu você na conversa com ${p.nome} (${await quandoTexto(h.inicio)}). Aguardando o pastor confirmar.`);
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
  if (p.acompanhantes?.length) await avisar(p.acompanhantes.map((a) => a.id), "Gabinete cancelado", `${eu.nome} cancelou a conversa de ${await quandoTexto(p.inicio)}.`);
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
    if (p.acompanhantes?.length) await avisar(p.acompanhantes.map((a) => a.id), "Gabinete confirmado", `Conversa com ${pastor?.nome ?? "o pastor"} ${await quandoTexto(p.inicio)}${pastor?.local ? ` · ${pastor.local}` : ""}.`);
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
    await avisar(doMembro(p), "Gabinete confirmado", `${nome} confirmou ${await quandoTexto(p.inicio)} · ${pastor.local}.`);
  } else if (d.acao === "sugerir") {
    if (p.situacao !== "aguardando" && p.situacao !== "sugerido") throw new Error("Este pedido já foi respondido.");
    const h = agendaDoPastor(pastor, l, diaBrasilia(), Date.now(), 90, 1, p.id).flatMap((x) => x.horas).find((x) => x.inicio === new Date(d.inicio!).toISOString());
    if (!h || !h.livre) throw new Error("Este horário não está livre. Escolha outro.");
    p.situacao = "sugerido"; p.sugestao = { inicio: h.inicio, fim: h.fim };
    await avisar([p.membroId], "O pastor sugeriu outro horário", `${nome} sugeriu ${await quandoTexto(h.inicio)}. Abra o app para aceitar.`);
  } else if (d.acao === "recusar") {
    if (p.situacao !== "aguardando" && p.situacao !== "sugerido") throw new Error("Este pedido já foi respondido.");
    p.situacao = "recusado"; delete p.sugestao;
    await avisar(doMembro(p), "Pedido de gabinete", `${nome} não poderá atender neste horário.${msg ? ` “${msg}”` : " Você pode pedir outro."}`);
  } else {
    if (p.situacao !== "confirmado") throw new Error("Só dá para desmarcar um gabinete confirmado.");
    p.situacao = "cancelado"; p.canceladoPor = "pastor";
    await avisar(doMembro(p), "Gabinete desmarcado", `${nome} precisou desmarcar ${await quandoTexto(p.inicio)}.${msg ? ` “${msg}”` : ""}`);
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
    agenda: agendaDoPastor(pastor, pedidos, diaBrasilia(), agora, 60, 1),
  };
}

export const appGabinetePastor = async () => {
  const { exigirMembro } = await import("./membros");
  const { lerPastoresGabinete, lerPedidosGabinete } = await import("./gabinete");
  const eu = await exigirMembro();
  const pastor = (await lerPastoresGabinete()).find((p) => p.membroId === eu.id);
  if (!pastor) throw new Error("Esta área é dos pastores.");
  return { pastor: { ...pastorPublico(pastor), faixas: pastor.faixas, bloqueios: pastor.bloqueios, datas: pastor.datas ?? [], restrito: Boolean(pastor.restrito) }, ...(await dadosDoPastor(pastor, await lerPedidosGabinete())) };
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
      await avisar(doMembro(p), "Amanhã: gabinete pastoral", `${pastor?.nome ?? "O pastor"} espera você ${hora} · ${pastor?.local ?? ""}.`);
      await avisar([pastor?.membroId], "Amanhã: gabinete", `${p.membroNome} · ${hora}.`, { tela: "gabinete-pastor" });
      ja.add("v"); n++;
    }
    if (!ja.has("2h") && t - agora <= 2 * 3600e3) {
      await avisar(doMembro(p), "Daqui a pouco: gabinete pastoral", `Sua conversa com ${pastor?.nome ?? "o pastor"} é ${hora}.`);
      await avisar([pastor?.membroId], "Daqui a pouco: gabinete", `${p.membroNome} · ${hora}.`, { tela: "gabinete-pastor" });
      ja.add("2h"); n++;
    }
    if (ja.size !== (p.lembretes ?? []).length) p.lembretes = [...ja];
  }
  if (n) await gravarPedidosGabinete(l);
  return n;
}

/** O pastor fecha (ou reabre) dias na própria agenda pelo app: viagem, compromisso, férias. */
export const appGabineteBloqueio = comValidacao((d: { acao: "fechar" | "reabrir"; de?: string; ate?: string; motivo?: string; id?: string }) => {
  if (d?.acao === "fechar") {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.de ?? "") || !/^\d{4}-\d{2}-\d{2}$/.test(d.ate ?? "") || d.ate! < d.de!) throw new Error("Escolha o dia (ou o primeiro e o último dia).");
  } else if (d?.acao !== "reabrir" || !d.id) throw new Error("Pedido inválido.");
  return d;
}, async ({ data }) => {
  const { exigirMembro } = await import("./membros");
  const { lerPastoresGabinete, gravarConfigPastor } = await import("./gabinete");
  const { registrar } = await import("./armazem");
  const eu = await exigirMembro();
  const pastor = (await lerPastoresGabinete()).find((p) => p.membroId === eu.id);
  if (!pastor) throw new Error("Esta área é dos pastores.");
  let bloqueios = pastor.bloqueios;
  if (data.acao === "fechar") {
    bloqueios = [...bloqueios, { id: `b${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, de: data.de!, ate: data.ate!, ...(data.motivo?.trim() ? { motivo: data.motivo.trim().slice(0, 60) } : {}) }];
  } else bloqueios = bloqueios.filter((b) => b.id !== data.id);
  await gravarConfigPastor(pastor.id, { bloqueios });
  await registrar(eu.nome, data.acao === "fechar" ? "Fechou dias na agenda do gabinete" : "Reabriu dias na agenda do gabinete", data.acao === "fechar" ? `${data.de} a ${data.ate}` : "");
  return { ok: true as const, bloqueios };
});

/** O pastor define pelo app os horários de atendimento (semana-padrão), a duração, o local e se só atende neles. */
const hojeBR = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);

export const appGabineteHorarios = comValidacao((d: { faixas: { dia: number; inicio: string; fim: string }[]; datas?: { data: string; inicio: string; fim: string }[]; duracao?: number; local?: string; restrito?: boolean }) => {
  const hh = /^([01]\d|2[0-3]):[0-5]\d$/;
  if (!Array.isArray(d?.faixas) || d.faixas.length > 40) throw new Error("Horários inválidos.");
  for (const f of d.faixas) {
    if (!(Number.isInteger(f.dia) && f.dia >= 0 && f.dia <= 6) || !hh.test(f.inicio) || !hh.test(f.fim) || f.fim <= f.inicio) throw new Error("Confira os horários: o fim precisa ser depois do início.");
  }
  if (d.duracao != null && ![20, 30, 40, 45, 50, 60, 75, 90].includes(d.duracao)) throw new Error("Duração inválida.");
  if (d.datas !== undefined) {
    if (!Array.isArray(d.datas) || d.datas.length > 400) throw new Error("Datas de atendimento inválidas.");
    for (const x of d.datas) if (!/^\d{4}-\d{2}-\d{2}$/.test(x.data) || !hh.test(x.inicio) || !hh.test(x.fim) || x.fim <= x.inicio) throw new Error("Confira as datas: o fim precisa ser depois do início.");
  }
  return d;
}, async ({ data }) => {
  const { exigirMembro } = await import("./membros");
  const { lerPastoresGabinete, gravarConfigPastor } = await import("./gabinete");
  const { registrar } = await import("./armazem");
  const eu = await exigirMembro();
  const pastor = (await lerPastoresGabinete()).find((p) => p.membroId === eu.id);
  if (!pastor) throw new Error("Esta área é dos pastores.");
  const faixas = [...data.faixas].sort((a, b) => a.dia - b.dia || a.inicio.localeCompare(b.inicio));
  await gravarConfigPastor(pastor.id, {
    faixas,
    ...(data.duracao ? { duracao: data.duracao } : {}),
    ...(typeof data.local === "string" && data.local.trim() ? { local: data.local.trim().slice(0, 60) } : {}),
    ...(typeof data.restrito === "boolean" ? { restrito: data.restrito } : {}),
    // datas avulsas (como no calendário do painel); as que já passaram saem
    ...(data.datas ? { datas: data.datas.filter((x) => x.data >= hojeBR()).map((x) => ({ data: x.data, inicio: x.inicio, fim: x.fim })).sort((a, b) => a.data.localeCompare(b.data) || a.inicio.localeCompare(b.inicio)) } : {}),
  });
  await registrar(eu.nome, "Alterou os horários de atendimento do gabinete (pelo app)", faixas.map((f) => `${"DSTQQSS"[f.dia]} ${f.inicio}-${f.fim}`).join(", "));
  return { ok: true as const };
});
