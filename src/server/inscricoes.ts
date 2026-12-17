/** Inscrições em eventos: armazenamento e funções do app (/api/m). */
import type { Evento } from "@/lib/conteudo";
import { conferirRespostas, inscricoesAbertas, pagantes, type Inscricao, type PessoaInscrita, type Respostas } from "@/lib/inscricoes";

const CHAVE = "eventos:inscricoes";
const comValidacao = <T, R>(validar: (d: T) => T, h: (a: { data: T }) => Promise<R>) => ({ data }: { data: T }) => h({ data: validar(data) });

export async function lerTodas() { const { ler } = await import("./armazem"); return (await ler<Record<string, Inscricao[]>>(CHAVE)) ?? {}; }
export async function gravarTodas(t: Record<string, Inscricao[]>) { const { gravar } = await import("./armazem"); await gravar(CHAVE, t); }
/**
 * Eventos com inscrição: os publicados no site e os compromissos da agenda da
 * secretaria com "Inscrições pelo app" ligado (id "ag-<id>").
 */
export async function eventosPublicados(): Promise<Evento[]> {
  const { obterConteudoPublico } = await import("@/lib/api");
  const site = (await obterConteudoPublico()).eventos.itens.filter((e) => e.publicado !== false);
  return [...site, ...(await eventosDaAgenda())];
}
export async function eventosDaAgenda(): Promise<Evento[]> {
  try {
    const { lerAgenda, ANO_AGENDA } = await import("./secretaria");
    const { diaBrasilia } = await import("@/lib/datas");
    const anoAtual = Number(diaBrasilia().slice(0, 4));
    const anos = [...new Set([anoAtual, ANO_AGENDA])];
    const evs = (await Promise.all(anos.map((a) => lerAgenda(a)))).flatMap((a) => a.eventos);
    return evs.filter((e) => e.inscricoes?.ativo).map((e) => ({
      id: `ag-${e.id}`, titulo: e.titulo, data: e.data, dataFim: e.dataFim ?? "", horario: e.hora ? e.hora.replace(/^0/, "").replace(":00", "h").replace(":", "h") : "",
      local: e.local ?? "", descricao: e.descricao ?? "", imagem: "", rotuloLink: "", link: "", destaque: false, publicado: true, inscricoes: e.inscricoes,
    }) as Evento);
  } catch { return []; }
}
/** Perguntas da ficha que valem (com texto e, se for de opções, com opções). */
const perguntasValidas = (e: Evento) => (e.inscricoes?.perguntas ?? []).filter((p) => p.texto.trim() && (!(p.tipo === "escolha" || p.tipo === "varias") || (p.opcoes ?? []).some((o) => o.trim())))
  .map((p) => ({ ...p, opcoes: p.opcoes?.map((o) => o.trim()).filter(Boolean) }));
const total = (l: Inscricao[]) => l.reduce((n, i) => n + i.pessoas.length, 0);

function resumo(e: Evento, l: Inscricao[], euId: string, hoje: string) {
  const c = e.inscricoes!;
  const ocupadas = total(l);
  const minha = l.find((i) => i.membroId === euId);
  const deOutro = minha ? undefined : l.find((i) => i.pessoas.some((p) => p.membroId === euId));
  const eu = deOutro?.pessoas.find((p) => p.membroId === euId);
  return {
    aberto: inscricoesAbertas(e, hoje), vagas: c.vagas, restantes: c.vagas ? Math.max(0, c.vagas - ocupadas) : null, inscritos: ocupadas,
    ate: c.ate || e.dataFim || e.data, valorCentavos: c.valorCentavos, familiares: c.familiares, gratisAte: c.gratisAte,
    perguntas: perguntasValidas(e),
    minha: minha ? { id: minha.id, pessoas: minha.pessoas, criadoEm: minha.criadoEm, totalCentavos: pagantes(e, minha.pessoas) * c.valorCentavos, respostas: minha.respostas ?? {} } : null,
    incluido: deOutro && eu ? { id: deOutro.id, por: deOutro.nome, pessoa: eu, pessoas: deOutro.pessoas.map((p) => p.eu ? deOutro.nome : p.nome), totalCentavos: pagantes(e, deOutro.pessoas) * c.valorCentavos } : null,
  };
}


/** Eventos futuros com o estado das inscrições (para a aba Eventos e a tela do evento). */
export const appEventos = async () => {
  const { exigirMembro } = await import("./membros");
  const { diaBrasilia } = await import("@/lib/datas");
  const eu = await exigirMembro();
  const hoje = diaBrasilia();
  const todas = await lerTodas();
  const evs = (await eventosPublicados()).filter((e) => (e.dataFim || e.data) >= hoje).sort((a, b) => a.data.localeCompare(b.data)).slice(0, 12);
  return {
    eventos: evs.map((e) => ({
      id: e.id, titulo: e.titulo, data: e.data, dataFim: e.dataFim, horario: e.horario, local: e.local, descricao: e.descricao, imagem: e.imagem,
      inscricoes: e.inscricoes?.ativo ? resumo(e, todas[e.id] ?? [], eu.id, hoje) : null,
    })),
  };
};

export const appEventoInscrever = comValidacao((d: { eventoId: string; pessoas: PessoaInscrita[]; respostas?: Respostas }) => {
  if (!d?.eventoId || !Array.isArray(d.pessoas) || !d.pessoas.length || d.pessoas.length > 12) throw new Error("Escolha quem vai.");
  for (const p of d.pessoas) {
    if (!p.eu && !p.membroId && (p.nome ?? "").trim().length < 2) throw new Error("Escreva o nome de cada familiar.");
    if (p.idade !== undefined && !(Number.isInteger(p.idade) && p.idade >= 0 && p.idade < 120)) throw new Error("Idade inválida.");
    if (p.membroId !== undefined && (typeof p.membroId !== "string" || p.membroId.length > 40)) throw new Error("Pessoa inválida.");
  }
  const ids = d.pessoas.map((p) => p.membroId).filter(Boolean);
  if (new Set(ids).size !== ids.length) throw new Error("A mesma pessoa aparece duas vezes.");
  return d;
}, async ({ data }) => {
  const { exigirMembro, novoId } = await import("./membros");
  const { diaBrasilia } = await import("@/lib/datas");
  const { registrar } = await import("./armazem");
  const eu = await exigirMembro();
  const hoje = diaBrasilia();
  const e = (await eventosPublicados()).find((x) => x.id === data.eventoId);
  if (!e || !e.inscricoes?.ativo) throw new Error("Este evento não tem inscrições pelo app.");
  if (!inscricoesAbertas(e, hoje)) throw new Error("As inscrições deste evento já fecharam.");
  if (!e.inscricoes.familiares && data.pessoas.length > 1) throw new Error("Este evento aceita só a inscrição da própria pessoa.");
  const todas = await lerTodas();
  const l = todas[e.id] ?? [];
  const minha = l.find((i) => i.membroId === eu.id);
  const porOutro = l.find((i) => i.membroId !== eu.id && i.pessoas.some((p) => p.membroId === eu.id));
  if (!minha && porOutro) throw new Error(`Você já foi inscrito(a) por ${porOutro.nome.split(" ")[0]}.`);
  // quem também usa o app: nome do cadastro e sem inscrição dupla
  const { lerMembros } = await import("./membros");
  const rol = new Map((await lerMembros()).filter((m) => m.situacao === "ativo").map((m) => [m.id, m]));
  for (const p of data.pessoas) {
    if (!p.membroId || p.eu) continue;
    const m = rol.get(p.membroId);
    if (!m || m.id === eu.id) throw new Error("Uma das pessoas escolhidas não está mais no aplicativo.");
    const ja = l.find((i) => i !== minha && (i.membroId === m.id || i.pessoas.some((x) => x.membroId === m.id)));
    if (ja) throw new Error(`${m.nome.split(" ")[0]} já está inscrito(a)${ja.membroId === m.id ? "" : ` por ${ja.nome.split(" ")[0]}`}.`);
  }
  // ficha de inscrição: perguntas da inscrição e de cada pessoa
  const perguntas = perguntasValidas(e);
  const geral = perguntas.filter((p) => !p.porPessoa);
  const dePessoa = perguntas.filter((p) => p.porPessoa);
  const respostas = conferirRespostas(geral, data.respostas);
  const pessoas = data.pessoas.map((p) => {
    const m = !p.eu && p.membroId ? rol.get(p.membroId) : undefined;
    const nome = p.eu ? eu.nome : m ? m.nome : p.nome.trim().slice(0, 80);
    const rp = dePessoa.length ? conferirRespostas(dePessoa, p.respostas, nome.split(" ")[0]) : {};
    return { nome, ...(p.idade !== undefined ? { idade: p.idade } : {}), ...(p.eu ? { eu: true } : {}), ...(m ? { membroId: m.id } : {}), ...(Object.keys(rp).length ? { respostas: rp } : {}) };
  });
  const outras = total(l) - (minha ? minha.pessoas.length : 0);
  if (e.inscricoes.vagas && outras + pessoas.length > e.inscricoes.vagas) {
    const sobra = Math.max(0, e.inscricoes.vagas - outras);
    throw new Error(sobra ? `Restam só ${sobra} vaga${sobra > 1 ? "s" : ""}.` : "As vagas acabaram.");
  }
  const comRespostas = Object.keys(respostas).length ? { respostas } : {};
  const antes = new Set((minha?.pessoas ?? []).map((p) => p.membroId).filter(Boolean));
  const novos = pessoas.map((p) => p.membroId).filter((x): x is string => !!x && !antes.has(x));
  if (minha) { minha.pessoas = pessoas; if (comRespostas.respostas) minha.respostas = respostas; else delete minha.respostas; }
  else l.push({ id: novoId("i"), membroId: eu.id, nome: eu.nome, celular: eu.celular, pessoas, criadoEm: new Date().toISOString(), ...comRespostas });
  todas[e.id] = l;
  await gravarTodas(todas);
  await registrar(eu.nome, minha ? "Alterou a inscrição num evento" : "Inscreveu-se num evento", `${e.titulo} · ${pessoas.length} pessoa(s)`);
  if (novos.length) {
    const { enviarPush } = await import("./push");
    await enviarPush(novos, { titulo: "Você foi incluído(a) numa inscrição", texto: `${eu.nome.split(" ")[0]} inscreveu você em ${e.titulo}. Toque para ver o ingresso.`, dados: { tela: "evento", id: e.id } }).catch(() => null);
  }
  return { ok: true };
});

export const appEventoCancelar = comValidacao((d: { eventoId: string }) => d, async ({ data }) => {
  const { exigirMembro } = await import("./membros");
  const { registrar } = await import("./armazem");
  const eu = await exigirMembro();
  const todas = await lerTodas();
  const l = todas[data.eventoId] ?? [];
  if (!l.some((i) => i.membroId === eu.id)) {
    // incluído por outra pessoa: sai só ele
    const dela = l.find((i) => i.pessoas.some((p) => p.membroId === eu.id));
    if (!dela) return { ok: true };
    dela.pessoas = dela.pessoas.filter((p) => p.membroId !== eu.id);
    await gravarTodas(todas);
    await registrar(eu.nome, "Saiu de uma inscrição feita por outra pessoa", dela.nome);
    const { enviarPush } = await import("./push");
    await enviarPush([dela.membroId], { titulo: "Inscrição alterada", texto: `${eu.nome.split(" ")[0]} saiu da sua inscrição.`, dados: { tela: "evento", id: data.eventoId } }).catch(() => null);
    return { ok: true };
  }
  todas[data.eventoId] = l.filter((i) => i.membroId !== eu.id);
  await gravarTodas(todas);
  await registrar(eu.nome, "Cancelou a inscrição num evento", "");
  return { ok: true };
});


const semAcento = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
function idadeEm(nasc: string, dia: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(nasc)) return undefined;
  const n = Number(dia.slice(0, 4)) - Number(nasc.slice(0, 4)) - (dia.slice(5) < nasc.slice(5) ? 1 : 0);
  return n >= 0 && n < 120 ? n : undefined;
}

/**
 * Ao incluir alguém do rol do app (ou a si mesmo) numa inscrição: devolve o
 * nome, a idade no dia do evento e a ficha já preenchida com o que o app sabe
 * (nascimento, celular, e-mail e respostas iguais de outras inscrições).
 */
export const appInscricaoPessoa = comValidacao((d: { eventoId: string; membroId: string }) => {
  if (!d?.eventoId || !d.membroId) throw new Error("Escolha a pessoa.");
  return d;
}, async ({ data }) => {
  const { exigirMembro, lerMembros } = await import("./membros");
  const { versaoDaFoto } = await import("./fotos-membros");
  const eu = await exigirMembro();
  const m = (await lerMembros()).find((x) => x.id === data.membroId && x.situacao === "ativo");
  if (!m) throw new Error("Essa pessoa não está no aplicativo.");
  const e = (await eventosPublicados()).find((x) => x.id === data.eventoId);
  if (!e?.inscricoes?.ativo) throw new Error("Este evento não tem inscrições pelo app.");
  const todas = await lerTodas();
  const l = todas[e.id] ?? [];
  const ja = m.id === eu.id ? undefined : l.find((i) => i.membroId !== eu.id && (i.membroId === m.id || i.pessoas.some((p) => p.membroId === m.id)));
  // respostas que a pessoa já deu em outros eventos (pela mesma pergunta)
  const antigas = new Map<string, string | string[]>();
  for (const [id, lista] of Object.entries(todas)) {
    if (id === e.id) continue;
    for (const i of lista) for (const p of i.pessoas) {
      if (!(p.membroId === m.id || (p.eu && i.membroId === m.id))) continue;
      for (const [qid, v] of Object.entries(p.respostas ?? {})) antigas.set(qid, v);
    }
  }
  const textoDe = new Map<string, string>();
  for (const ev of await eventosPublicados()) for (const q of ev.inscricoes?.perguntas ?? []) textoDe.set(q.id, semAcento(q.texto.trim()));
  const porTexto = new Map<string, string | string[]>();
  for (const [qid, v] of antigas) { const t = textoDe.get(qid); if (t) porTexto.set(t, v); }
  const respostas: Respostas = {};
  for (const q of perguntasValidas(e).filter((x) => x.porPessoa && x.tipo !== "aceite")) {
    const t = semAcento(q.texto);
    if (q.tipo === "data" && /nasc/.test(t) && /^\d{4}-\d{2}-\d{2}$/.test(m.nascimento)) respostas[q.id] = m.nascimento;
    else if (q.tipo === "curta" && !/emerg|respons/.test(t) && /celular|telefone|whats|contato/.test(t) && m.celular) respostas[q.id] = m.celular;
    else if (q.tipo === "curta" && /e-?mail/.test(t) && m.email) respostas[q.id] = m.email;
    else {
      const v = porTexto.get(semAcento(q.texto.trim()));
      if (v !== undefined && (q.tipo !== "escolha" || (typeof v === "string" && q.opcoes?.includes(v)))) respostas[q.id] = v;
    }
  }
  return {
    id: m.id, nome: m.nome, foto: m.foto ? versaoDaFoto(m.foto) : undefined,
    idade: idadeEm(m.nascimento, e.data), respostas,
    ja: ja ? (ja.membroId === m.id ? `${m.nome.split(" ")[0]} já está inscrito(a) neste evento.` : `${m.nome.split(" ")[0]} já foi inscrito(a) por ${ja.nome.split(" ")[0]}.`) : undefined,
  };
});

/**
 * Inscrições de uma pessoa (as dela e as em que alguém a incluiu): próximas e
 * dos últimos 60 dias, com o que o ingresso mostra.
 */
export async function inscricoesDe(euId: string, opcoes: { soProximas?: boolean } = {}) {
  const { diaBrasilia } = await import("@/lib/datas");
  const hoje = diaBrasilia();
  const corte = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10);
  const todas = await lerTodas();
  const evs = await eventosPublicados();
  const fora: {
    eventoId: string; inscricaoId: string; titulo: string; data: string; dataFim: string; horario: string; local: string; imagem: string;
    pessoas: string[]; por?: string; totalCentavos: number; passou: boolean; chegou?: string;
  }[] = [];
  for (const e of evs) {
    if (!e.inscricoes) continue;
    const fim = e.dataFim || e.data;
    if (fim < (opcoes.soProximas ? hoje : corte)) continue;
    for (const i of todas[e.id] ?? []) {
      const minha = i.membroId === euId;
      if (!minha && !i.pessoas.some((p) => p.membroId === euId)) continue;
      fora.push({
        eventoId: e.id, inscricaoId: i.id, titulo: e.titulo, data: e.data, dataFim: e.dataFim ?? "", horario: e.horario ?? "", local: e.local ?? "", imagem: e.imagem ?? "",
        pessoas: i.pessoas.map((p) => (p.eu ? i.nome : p.nome)), ...(minha ? {} : { por: i.nome }),
        totalCentavos: minha ? pagantes(e, i.pessoas) * (e.inscricoes.valorCentavos || 0) : 0, passou: fim < hoje, ...(i.chegou ? { chegou: i.chegou } : {}),
      });
    }
  }
  return fora.sort((a, b) => (a.passou === b.passou ? (a.passou ? b.data.localeCompare(a.data) : a.data.localeCompare(b.data)) : a.passou ? 1 : -1));
}

export const appMinhasInscricoes = async () => {
  const { exigirMembro } = await import("./membros");
  const eu = await exigirMembro();
  return { inscricoes: await inscricoesDe(eu.id) };
};
