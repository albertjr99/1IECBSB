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
  return {
    aberto: inscricoesAbertas(e, hoje), vagas: c.vagas, restantes: c.vagas ? Math.max(0, c.vagas - ocupadas) : null, inscritos: ocupadas,
    ate: c.ate || e.dataFim || e.data, valorCentavos: c.valorCentavos, familiares: c.familiares, gratisAte: c.gratisAte,
    perguntas: perguntasValidas(e),
    minha: minha ? { id: minha.id, pessoas: minha.pessoas, criadoEm: minha.criadoEm, totalCentavos: pagantes(e, minha.pessoas) * c.valorCentavos, respostas: minha.respostas ?? {} } : null,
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
    if (!p.eu && (p.nome ?? "").trim().length < 2) throw new Error("Escreva o nome de cada familiar.");
    if (p.idade !== undefined && !(Number.isInteger(p.idade) && p.idade >= 0 && p.idade < 120)) throw new Error("Idade inválida.");
  }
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
  // ficha de inscrição: perguntas da inscrição e de cada pessoa
  const perguntas = perguntasValidas(e);
  const geral = perguntas.filter((p) => !p.porPessoa);
  const dePessoa = perguntas.filter((p) => p.porPessoa);
  const respostas = conferirRespostas(geral, data.respostas);
  const pessoas = data.pessoas.map((p) => {
    const nome = p.eu ? eu.nome : p.nome.trim().slice(0, 80);
    const rp = dePessoa.length ? conferirRespostas(dePessoa, p.respostas, nome.split(" ")[0]) : {};
    return { nome, ...(p.idade !== undefined ? { idade: p.idade } : {}), ...(p.eu ? { eu: true } : {}), ...(Object.keys(rp).length ? { respostas: rp } : {}) };
  });
  const outras = total(l) - (minha ? minha.pessoas.length : 0);
  if (e.inscricoes.vagas && outras + pessoas.length > e.inscricoes.vagas) {
    const sobra = Math.max(0, e.inscricoes.vagas - outras);
    throw new Error(sobra ? `Restam só ${sobra} vaga${sobra > 1 ? "s" : ""}.` : "As vagas acabaram.");
  }
  const comRespostas = Object.keys(respostas).length ? { respostas } : {};
  if (minha) { minha.pessoas = pessoas; if (comRespostas.respostas) minha.respostas = respostas; else delete minha.respostas; }
  else l.push({ id: novoId("i"), membroId: eu.id, nome: eu.nome, celular: eu.celular, pessoas, criadoEm: new Date().toISOString(), ...comRespostas });
  todas[e.id] = l;
  await gravarTodas(todas);
  await registrar(eu.nome, minha ? "Alterou a inscrição num evento" : "Inscreveu-se num evento", `${e.titulo} · ${pessoas.length} pessoa(s)`);
  return { ok: true };
});

export const appEventoCancelar = comValidacao((d: { eventoId: string }) => d, async ({ data }) => {
  const { exigirMembro } = await import("./membros");
  const { registrar } = await import("./armazem");
  const eu = await exigirMembro();
  const todas = await lerTodas();
  const l = todas[data.eventoId] ?? [];
  if (!l.some((i) => i.membroId === eu.id)) return { ok: true };
  todas[data.eventoId] = l.filter((i) => i.membroId !== eu.id);
  await gravarTodas(todas);
  await registrar(eu.nome, "Cancelou a inscrição num evento", "");
  return { ok: true };
});

