/**
 * Escola Bíblica Dominical: salas (classes), alunos de cada sala e a chamada
 * de cada domingo.
 *
 * A pessoa bate a própria presença pelo app no domingo: perto da igreja (pela
 * localização do celular) ou lendo o QR Code da sala. Presença manual (e
 * retirar uma presença) só quem coordena a EBD: os líderes do ministério da
 * EBD, as pessoas escolhidas no painel e quem tem a área EBD no painel.
 *
 * Nada de localização fica guardado: o servidor só confere a distância na hora
 * e grava "pela localização".
 *
 * Em teste: enquanto não for liberada no painel (EBD › Ajustes), só aparece
 * no painel para a administração e para o perfil "Coordenação da EBD", e no
 * app para as contas escolhidas como teste (começa com o Albert e o Renan).
 */
import { randomBytes } from "node:crypto";
import { versaoDaFoto } from "./fotos-membros";
import { emBrasilia } from "@/lib/datas";
import { gravar, ler, registrar } from "./armazem";

const CONFIG = "ebd:config";
const chaveChamada = (domingo: string) => `ebd:chamada:${domingo}`;

/** Igreja (SHCS SQS 416, Asa Sul) e o raio aceito, em metros. */
const LOCAL_PADRAO = { lat: -15.8375055, lng: -47.9192545, raio: 250 };
/** Classes iniciais (as mesmas funções do modelo "Professores da EBD"). */
const SALAS_PADRAO = ["Berçário", "Cordeirinhos", "Ovelhinhas", "Juniores", "Adolescentes", "Jovens", "Jovens casados", "Homens", "Mulheres"];

/** Lição atual da sala (a revista do trimestre e onde a turma está). */
export type LicaoEbd = { revista: string; numero?: string; titulo: string; texto?: string; pdf?: { url: string; nome: string }; em: string; por: string };
export type SalaEbd = { id: string; nome: string; descricao?: string; professores: string[]; qr: string; ordem: number; idadeMin?: number; idadeMax?: number; licao?: LicaoEbd };
export type ConfigEbd = {
  salas: SalaEbd[];
  /** membroId → salaId */
  alunos: Record<string, string>;
  /** coordenação escolhida no painel (além dos líderes do ministério da EBD) */
  gestores: string[];
  local: { lat: number; lng: number; raio: number };
  /** dias da semana com aula (0 = domingo … 6 = sábado); padrão: só domingo */
  dias: number[];
  /** horário para bater presença; desligado = livre durante o dia */
  janela: { ativa: boolean; inicio: string; fim: string };
  /** liberada para todos? Enquanto não, só a administração e as contas de teste veem */
  liberada: boolean;
  /** contas do app que veem a EBD durante o teste */
  testadores: string[];
  /** o Renan (líder da EBD) já entrou no teste? (feito uma vez só) */
  renanNoTeste?: boolean;
};
export type Via = "local" | "qr" | "manual";
export type PresencaEbd = { salaId: string; em: string; via: Via; por?: string };
export type ChamadaEbd = Record<string, PresencaEbd>;

const novoId = () => `s${Date.now().toString(36)}${randomBytes(2).toString("hex")}`;
const novoQr = () => randomBytes(9).toString("base64url");

export async function lerConfigEbd(): Promise<ConfigEbd> {
  const c = await ler<Partial<ConfigEbd>>(CONFIG);
  if (c?.salas) {
    const cfg: ConfigEbd = { dias: c.dias?.length ? c.dias : [0], salas: c.salas, alunos: c.alunos ?? {}, gestores: c.gestores ?? [], local: c.local ?? LOCAL_PADRAO, janela: c.janela ?? { ativa: false, inicio: "10:00", fim: "12:00" }, liberada: true, testadores: c.testadores ?? [], renanNoTeste: c.renanNoTeste };
    if (!cfg.renanNoTeste) { await incluirRenan(cfg); await gravar(CONFIG, cfg); }
    return cfg;
  }
  // em teste: começa só com a conta do app do Albert (administrador), se houver
  const { lerMembros } = await import("./membros");
  const albert = (await lerMembros()).filter((m) => m.situacao === "ativo" && /^albert\b/i.test(m.nome.trim())).map((m) => m.id);
  const nova: ConfigEbd = {
    dias: [0],
    salas: SALAS_PADRAO.map((nome, i) => ({ id: novoId() + i, nome, professores: [], qr: novoQr(), ordem: i })),
    alunos: {}, gestores: [], local: LOCAL_PADRAO, janela: { ativa: false, inicio: "10:00", fim: "12:00" }, liberada: true, testadores: albert,
  };
  await incluirRenan(nova);
  await gravar(CONFIG, nova);
  return nova;
}
export const gravarConfigEbd = (c: ConfigEbd) => gravar(CONFIG, c);

/** O Renan (líder da EBD) entra no teste e na coordenação do app — uma vez só. */
async function incluirRenan(c: ConfigEbd) {
  const { lerMembros } = await import("./membros");
  const ativos = (await lerMembros()).filter((m) => m.situacao === "ativo" && /^renan\b/i.test(m.nome.trim()));
  const renan = ativos.filter((m) => /bonacorso/i.test(m.nome));
  for (const m of renan.length ? renan : ativos) {
    if (!c.testadores.includes(m.id)) c.testadores.push(m.id);
    if (!c.gestores.includes(m.id)) c.gestores.push(m.id);
  }
  c.renanNoTeste = true;
}

export const lerChamada = async (domingo: string) => (await ler<ChamadaEbd>(chaveChamada(domingo))) ?? {};
const gravarChamada = (domingo: string, c: ChamadaEbd) => gravar(chaveChamada(domingo), c);

const hojeBR = () => { const b = emBrasilia(); return `${b.ano}-${String(b.mes).padStart(2, "0")}-${String(b.dia).padStart(2, "0")}`; };
const somarDias = (dia: string, n: number) => { const d = new Date(`${dia}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const semana = (dia: string) => new Date(`${dia}T12:00:00Z`).getUTCDay();
const ehAula = (c: ConfigEbd, dia: string) => c.dias.includes(semana(dia));

/** O dia de aula de uma data: ela mesma, se for dia de aula; senão o último dia de aula antes dela. */
export function aulaDe(c: ConfigEbd, dia?: string) {
  let d = dia && /^\d{4}-\d{2}-\d{2}$/.test(dia) ? dia : hojeBR();
  if (d > hojeBR()) d = hojeBR();
  for (let i = 0; i < 7 && !ehAula(c, d); i++) d = somarDias(d, -1);
  return d;
}
/** Os últimos n dias de aula (até hoje), do mais recente para o mais antigo. */
export function ultimasAulas(c: ConfigEbd, n: number) {
  const out: string[] = [];
  for (let d = aulaDe(c), i = 0; out.length < n && i < n * 7 + 7; i++, d = somarDias(d, -1)) if (ehAula(c, d)) out.push(d);
  return out;
}
/** Dia de aula anterior e seguinte (para navegar na chamada). */
function vizinhas(c: ConfigEbd, dia: string) {
  let ant = somarDias(dia, -1); for (let i = 0; i < 7 && !ehAula(c, ant); i++) ant = somarDias(ant, -1);
  let prox = somarDias(dia, 1); for (let i = 0; i < 7 && !ehAula(c, prox); i++) prox = somarDias(prox, 1);
  return { anterior: ant, proxima: prox <= hojeBR() ? prox : null };
}
const NOMES_DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
/** "domingo", "domingo e sexta"… */
export const diasRotulo = (c: ConfigEbd) => { const l = [...c.dias].sort().map((d) => NOMES_DIAS[d]!); return l.length > 1 ? `${l.slice(0, -1).join(", ")} e ${l.at(-1)}` : l[0] ?? "domingo"; };

function distanciaM(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371000, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Hoje é dia de EBD e está no horário? */
function situacaoDoDia(c: ConfigEbd) {
  const b = emBrasilia();
  const hoje = hojeBR();
  const domingo = ehAula(c, hoje); // "domingo" = dia de aula (configurável no painel)
  const agora = `${String(b.hora).padStart(2, "0")}:${String(b.minuto).padStart(2, "0")}`;
  const noHorario = !c.janela.ativa || (agora >= c.janela.inicio && agora <= c.janela.fim);
  return { hoje, domingo, noHorario, aberta: domingo && noHorario };
}

export async function ministerioEbdLideres() {
  const { lerMinisterios } = await import("./escalas");
  return (await lerMinisterios()).filter((m) => /\bebd\b|escola b[ií]blica/i.test(m.nome)).flatMap((m) => m.membros.filter((x) => x.lider).map((x) => x.membroId));
}

/** Coordena a EBD pelo app (chamada, quem marcou presença, PDF)? Só quem está em "gestores" (o Renan). */
export async function coordenaEbd(membroId: string, c?: ConfigEbd) {
  const cfg = c ?? (await lerConfigEbd());
  return cfg.gestores.includes(membroId);
}

/** A pessoa vê a EBD no app? Desde 22/12/2026 a EBD está liberada para todos. */
export async function podeVerEbd(_membroId: string, _c?: ConfigEbd) {
  return true;
}

/** Idade completa hoje, a partir de "aaaa-mm-dd". */
export function idade(nascimento?: string) {
  const m = nascimento?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const b = emBrasilia();
  let i = b.ano - Number(m[1]);
  if (b.mes < Number(m[2]) || (b.mes === Number(m[2]) && b.dia < Number(m[3]))) i--;
  return i >= 0 && i < 120 ? i : null;
}
const cabeNaSala = (s: SalaEbd, i: number) => (s.idadeMin != null || s.idadeMax != null) && (s.idadeMin == null || i >= s.idadeMin) && (s.idadeMax == null || i <= s.idadeMax);
/** Salas em que a idade cabe (só as que têm faixa de idade). */
export const salasPelaIdade = (c: ConfigEbd, nascimento?: string) => { const i = idade(nascimento); return i == null ? [] : c.salas.filter((s) => cabeNaSala(s, i)); };

const faixa = (s: SalaEbd) => (s.idadeMin != null && s.idadeMax != null ? `${s.idadeMin} a ${s.idadeMax} anos` : s.idadeMin != null ? `a partir de ${s.idadeMin} anos` : s.idadeMax != null ? `até ${s.idadeMax} anos` : "");
const salaPublica = (s: SalaEbd) => ({ id: s.id, nome: s.nome, descricao: s.descricao ?? "", faixa: faixa(s), licao: s.licao ? { revista: s.licao.revista, numero: s.licao.numero ?? "", titulo: s.licao.titulo, texto: s.licao.texto ?? "", pdf: s.licao.pdf?.url ?? "", em: s.licao.em } : null });

// ---------------------------------------------------------------- app: aluno

export async function ebdDoMembro(eu: { id: string; nascimento?: string }) {
  const c = await lerConfigEbd();
  if (!(await podeVerEbd(eu.id, c))) throw new Error("Esta área ainda não está disponível.");
  const dia = situacaoDoDia(c);
  const domingos = ultimasAulas(c, 12);
  const chamadas = await Promise.all(domingos.map(lerChamada));
  const minha = dia.domingo && domingos[0] === dia.hoje ? chamadas[0]![eu.id] : undefined;
  const salaId = c.alunos[eu.id];
  return {
    salas: [...c.salas].sort((a, b) => a.ordem - b.ordem).map(salaPublica),
    minhaSala: salaId ?? null,
    hoje: { domingo: dia.domingo, aberta: dia.aberta, data: dia.hoje, dias: diasRotulo(c), janela: c.janela.ativa ? { inicio: c.janela.inicio, fim: c.janela.fim } : null,
      presenca: dia.domingo && minha ? { em: minha.em, via: minha.via, sala: c.salas.find((s) => s.id === minha.salaId)?.nome ?? "" } : null },
    // do mais antigo para o mais recente (12 domingos)
    historico: domingos.map((d, i) => ({ data: d, presente: !!chamadas[i]![eu.id] })).reverse(),
    coordena: await coordenaEbd(eu.id, c),
    // salas em que a pessoa dá aula (edita a lição atual)
    professorDe: c.salas.filter((s) => s.professores.includes(eu.id)).map((s) => s.id),
    // sala sugerida pela idade, para quem ainda não tem sala
    sugerida: salaId ? null : (salasPelaIdade(c, eu.nascimento)[0]?.id ?? null),
    raio: c.local.raio,
  };
}

/** A pessoa bate a presença dela: pela localização ou pelo QR Code da sala. */
export async function baterPresenca(eu: { id: string; nome: string; nascimento?: string }, d: { via: "local" | "qr"; lat?: number; lng?: number; precisao?: number; codigo?: string; salaId?: string }) {
  const c = await lerConfigEbd();
  if (!(await podeVerEbd(eu.id, c))) throw new Error("Esta área ainda não está disponível.");
  const dia = situacaoDoDia(c);
  if (!dia.domingo) throw new Error(`A presença da EBD é marcada no dia de aula (${diasRotulo(c)}).`);
  if (!dia.noHorario) throw new Error(`A presença da EBD vale das ${c.janela.inicio} às ${c.janela.fim}.`);
  let salaId = c.alunos[eu.id];
  if (d.via === "qr") {
    const sala = c.salas.find((s) => s.qr === String(d.codigo ?? ""));
    if (!sala) throw new Error("Este QR Code não é de uma sala da EBD (ou foi trocado). Peça o novo à coordenação.");
    salaId = sala.id;
  } else {
    if (typeof d.lat !== "number" || typeof d.lng !== "number") throw new Error("Não foi possível ler a sua localização.");
    const folga = Math.min(Math.max(d.precisao ?? 0, 0), 150);
    const dist = distanciaM(c.local, { lat: d.lat, lng: d.lng });
    if (dist - folga > c.local.raio) throw new Error(`Você parece estar a ${dist >= 1000 ? `${(dist / 1000).toFixed(1).replace(".", ",")} km` : `${Math.round(dist)} m`} da igreja. A presença pela localização vale só na igreja; se estiver lá, use o QR Code da sala.`);
    if (!salaId && d.salaId && c.salas.some((s) => s.id === d.salaId)) salaId = d.salaId;
  }
  if (!salaId) throw new Error("Escolha a sua sala para marcar a presença.");
  // primeira vez: a pessoa fica nessa sala (a coordenação pode trocar)
  if (!c.alunos[eu.id]) { c.alunos[eu.id] = salaId; await gravarConfigEbd(c); }
  const chamada = await lerChamada(dia.hoje);
  if (!chamada[eu.id]) {
    chamada[eu.id] = { salaId, em: new Date().toISOString(), via: d.via };
    await gravarChamada(dia.hoje, chamada);
    // a coordenação recebe um aviso a cada presença
    avisarCoordenacao(c, eu, salaId, Object.keys(chamada).length).catch((e) => console.error("[ebd] push", e));
  }
  const p = chamada[eu.id]!;
  return { ok: true as const, em: p.em, sala: c.salas.find((s) => s.id === p.salaId)?.nome ?? "" };
}

async function avisarCoordenacao(c: ConfigEbd, quem: { id: string; nome: string }, salaId: string, total: number) {
  const ids = c.gestores.filter((g) => g !== quem.id);
  if (!ids.length) return;
  const { enviarPush } = await import("./push");
  const sala = c.salas.find((s) => s.id === salaId)?.nome ?? "EBD";
  await enviarPush(ids, { titulo: `Presença na EBD · ${sala}`, texto: `${quem.nome} marcou presença. ${total} ${total === 1 ? "presente" : "presentes"} hoje.`, dados: { tipo: "ebd", tela: "ebd-chamada" } });
}

// ---------------------------------------------------------- chamada (gestão)

/** A chamada de um domingo, sala por sala, com quem é aluno e quem veio. */
export async function chamadaDoDomingo(domingo: string) {
  const { lerMembros } = await import("./membros");
  const c = await lerConfigEbd();
  const dia = aulaDe(c, domingo);
  const [chamada, membros] = await Promise.all([lerChamada(dia), lerMembros()]);
  const ativos = membros.filter((m) => m.situacao === "ativo");
  const nomeDe = new Map(ativos.map((m) => [m.id, m]));
  const salas = [...c.salas].sort((a, b) => a.ordem - b.ordem).map((s) => {
    const alunos = new Set(Object.entries(c.alunos).filter(([id, sid]) => sid === s.id && nomeDe.has(id)).map(([id]) => id));
    // quem veio nesta sala sem ser aluno dela (visitou) também aparece
    for (const [id, p] of Object.entries(chamada)) if (p.salaId === s.id && nomeDe.has(id)) alunos.add(id);
    const lista = [...alunos].map((id) => {
      const m = nomeDe.get(id)!;
      const p = chamada[id];
      return { id, nome: m.nome, foto: m.foto ? versaoDaFoto(m.foto) : "", presente: !!p && p.salaId === s.id, em: p?.em ?? null, via: p?.via ?? null, por: p?.por ?? null, visitante: c.alunos[id] !== s.id };
    }).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    return { id: s.id, nome: s.nome, faixa: faixa(s), professores: s.professores.map((id) => nomeDe.get(id)?.nome).filter(Boolean) as string[], alunos: lista, presentes: lista.filter((x) => x.presente).length };
  });
  const semSala = ativos.filter((m) => !c.alunos[m.id]).length;
  return { domingo: dia, ...vizinhas(c, dia), salas, total: Object.keys(chamada).length, semSala };
}

/** Presença manual (ou retirar) — só a coordenação. */
export async function marcarManual(por: string, d: { domingo: string; membroId: string; salaId?: string; presente: boolean }) {
  const c = await lerConfigEbd();
  const dia = /^\d{4}-\d{2}-\d{2}$/.test(d.domingo) ? d.domingo : aulaDe(c);
  if (dia > hojeBR()) throw new Error("Esse dia ainda não chegou.");
  const chamada = await lerChamada(dia);
  if (d.presente) {
    const salaId = d.salaId && c.salas.some((s) => s.id === d.salaId) ? d.salaId : c.alunos[d.membroId];
    if (!salaId) throw new Error("Coloque a pessoa em uma sala primeiro.");
    chamada[d.membroId] = { salaId, em: chamada[d.membroId]?.em ?? new Date().toISOString(), via: chamada[d.membroId]?.via ?? "manual", ...(chamada[d.membroId] ? {} : { por }) };
  } else delete chamada[d.membroId];
  await gravarChamada(dia, chamada);
  await registrar(por, d.presente ? "Marcou presença na EBD" : "Retirou presença da EBD", dia);
  return { ok: true as const };
}

/** Frequência por aluno nos últimos domingos (para a coordenação). */
export async function frequencia(n = 13) {
  const { lerMembros } = await import("./membros");
  const c = await lerConfigEbd();
  const domingos = ultimasAulas(c, n);
  const [chamadas, membros] = await Promise.all([Promise.all(domingos.map(lerChamada)), lerMembros()]);
  const ativos = new Map(membros.filter((m) => m.situacao === "ativo").map((m) => [m.id, m]));
  const alunos = Object.entries(c.alunos).filter(([id]) => ativos.has(id)).map(([id, salaId]) => {
    const marcas = domingos.map((_, i) => !!chamadas[i]![id]);
    // faltas seguidas a partir do domingo mais recente
    let seguidas = 0; for (const x of marcas) { if (x) break; seguidas++; }
    return { id, nome: ativos.get(id)!.nome, salaId, presencas: marcas.filter(Boolean).length, marcas: [...marcas].reverse(), faltasSeguidas: seguidas };
  }).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  const porDomingo = domingos.map((d, i) => ({ data: d, presentes: Object.keys(chamadas[i]!).length })).reverse();
  return { domingos: [...domingos].reverse(), alunos, porDomingo, salas: [...c.salas].sort((a, b) => a.ordem - b.ordem).map((s) => ({ id: s.id, nome: s.nome })) };
}

// ------------------------------------------------------------ painel: salas

export async function salvarSalas(por: string, salas: { id?: string; nome: string; descricao?: string; professores?: string[]; idadeMin?: number | null; idadeMax?: number | null }[]) {
  const c = await lerConfigEbd();
  const antigas = new Map(c.salas.map((s) => [s.id, s]));
  const novas: SalaEbd[] = salas.filter((s) => s.nome?.trim()).slice(0, 40).map((s, i) => {
    const a = s.id ? antigas.get(s.id) : undefined;
    const idadeOk = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 120 ? Math.round(v) : undefined);
    const min = idadeOk(s.idadeMin), max = idadeOk(s.idadeMax);
    if (min != null && max != null && max < min) throw new Error(`Na sala ${s.nome}, a idade máxima está menor que a mínima.`);
    return { id: a?.id ?? novoId() + i, nome: s.nome.trim().slice(0, 50), ...(s.descricao?.trim() ? { descricao: s.descricao.trim().slice(0, 120) } : {}), professores: (s.professores ?? a?.professores ?? []).slice(0, 10), qr: a?.qr ?? novoQr(), ordem: i,
      ...(min != null ? { idadeMin: min } : {}), ...(max != null ? { idadeMax: max } : {}), ...(a?.licao ? { licao: a.licao } : {}) };
  });
  const ids = new Set(novas.map((s) => s.id));
  // quem estava numa sala apagada fica sem sala
  for (const [m, s] of Object.entries(c.alunos)) if (!ids.has(s)) delete c.alunos[m];
  c.salas = novas;
  await gravarConfigEbd(c);
  await registrar(por, "Alterou as salas da EBD", `${novas.length} salas`);
  return c;
}

export async function definirAlunos(por: string, salaId: string, membros: string[]) {
  const c = await lerConfigEbd();
  if (!c.salas.some((s) => s.id === salaId)) throw new Error("Sala não encontrada.");
  for (const [m, s] of Object.entries(c.alunos)) if (s === salaId && !membros.includes(m)) delete c.alunos[m];
  for (const m of membros) c.alunos[m] = salaId; // quem estava em outra sala muda para esta
  await gravarConfigEbd(c);
  await registrar(por, "Alterou os alunos de uma sala da EBD", c.salas.find((s) => s.id === salaId)?.nome ?? "");
  return c;
}

export async function trocarQr(por: string, salaId: string) {
  const c = await lerConfigEbd();
  const s = c.salas.find((x) => x.id === salaId);
  if (!s) throw new Error("Sala não encontrada.");
  s.qr = novoQr();
  await gravarConfigEbd(c);
  await registrar(por, "Trocou o QR Code de uma sala da EBD", s.nome);
  return c;
}

export async function salvarAjustes(por: string, d: { dias?: number[]; gestores?: string[]; raio?: number; janela?: ConfigEbd["janela"]; testadores?: string[]; liberada?: boolean }) {
  const c = await lerConfigEbd();
  if (d.gestores) c.gestores = d.gestores.slice(0, 20);
  if (d.dias) {
    const dias = [...new Set(d.dias.filter((x) => Number.isInteger(x) && x >= 0 && x <= 6))].sort();
    if (!dias.length) throw new Error("Escolha pelo menos um dia de aula.");
    c.dias = dias;
  }
  if (d.testadores) c.testadores = d.testadores.slice(0, 20);
  if (typeof d.liberada === "boolean") c.liberada = d.liberada;
  if (typeof d.raio === "number") c.local.raio = Math.min(Math.max(Math.round(d.raio), 100), 1000);
  if (d.janela) {
    const hh = /^\d{2}:\d{2}$/;
    if (d.janela.ativa && (!hh.test(d.janela.inicio) || !hh.test(d.janela.fim) || d.janela.fim <= d.janela.inicio)) throw new Error("Confira o horário da presença.");
    c.janela = { ativa: !!d.janela.ativa, inicio: d.janela.inicio || "10:00", fim: d.janela.fim || "12:00" };
  }
  await gravarConfigEbd(c);
  await registrar(por, "Alterou os ajustes da EBD", "");
  return c;
}

// --------------------------------------------------------- wrappers do app

const eu = async () => { const { exigirMembro } = await import("./membros"); return exigirMembro(); };
async function exigirCoordenacao() {
  const m = await eu();
  if (!(await podeVerEbd(m.id))) throw new Error("Esta área ainda não está disponível.");
  if (!(await coordenaEbd(m.id))) throw new Error("Esta área é da coordenação da EBD.");
  return m;
}
export const appEbd = async () => ebdDoMembro(await eu());
export const appEbdPresenca = async (d: Parameters<typeof baterPresenca>[1]) => baterPresenca(await eu(), d ?? { via: "local" });
export const appEbdChamada = async (d: { domingo?: string }) => { await exigirCoordenacao(); return chamadaDoDomingo(String(d?.domingo ?? "")); };
/** Endereço do PDF da chamada (vale 10 minutos), para abrir no celular. */
export const appEbdChamadaPdf = async (d: { domingo?: string }) => {
  await exigirCoordenacao();
  const c = await lerConfigEbd();
  const dia = aulaDe(c, /^\d{4}-\d{2}-\d{2}$/.test(String(d?.domingo ?? "")) ? String(d!.domingo) : undefined);
  const { tokenImpressao } = await import("./boletins");
  const { SITE_URL } = await import("@/lib/boletim-web");
  return { url: `${SITE_URL}/api/ebd/chamada-pdf?domingo=${dia}&t=${encodeURIComponent(tokenImpressao(`ebd-${dia}`, 10 * 60_000))}` };
};
/** Dados do relatório da chamada (página de impressão). */
export async function relatorioChamada(domingo: string) {
  const [ch, fr] = await Promise.all([chamadaDoDomingo(domingo), frequencia(8)]);
  return { ...ch, frequencia: fr.porDomingo };
}
export const appEbdMarcar = async (d: { domingo: string; membroId: string; presente: boolean; salaId?: string }) => { const m = await exigirCoordenacao(); return marcarManual(m.nome, { domingo: String(d?.domingo ?? ""), membroId: String(d?.membroId ?? ""), presente: !!d?.presente, salaId: d?.salaId }); };

// ------------------------------------------------- enquadrar pela idade

/** Coloca nas salas, pela idade, quem ainda não tem sala (só quando cabe em uma sala só). */
export async function enquadrarPorIdade(por: string) {
  const { lerMembros } = await import("./membros");
  const c = await lerConfigEbd();
  const ativos = (await lerMembros()).filter((m) => m.situacao === "ativo" && !c.alunos[m.id]);
  let colocados = 0;
  const duvidas: { nome: string; salas: string[] }[] = [];
  let semData = 0;
  for (const m of ativos) {
    if (idade(m.nascimento) == null) { semData++; continue; }
    const opcoes = salasPelaIdade(c, m.nascimento);
    if (opcoes.length === 1) { c.alunos[m.id] = opcoes[0]!.id; colocados++; }
    else if (opcoes.length > 1) duvidas.push({ nome: m.nome, salas: opcoes.map((s) => s.nome) });
  }
  if (colocados) { await gravarConfigEbd(c); await registrar(por, "Colocou alunos nas salas da EBD pela idade", `${colocados} pessoas`); }
  return { colocados, duvidas: duvidas.slice(0, 60), semData };
}

// ------------------------------------------------------------- lições

const chavePdf = (id: string) => `ebd:pdf:${id}`;

/** Atualiza a lição atual de uma sala (professor da sala ou coordenação). */
export async function salvarLicao(por: string, salaId: string, d: { revista: string; numero?: string; titulo: string; texto?: string; pdf?: { url: string; nome: string } | null }) {
  const c = await lerConfigEbd();
  const s = c.salas.find((x) => x.id === salaId);
  if (!s) throw new Error("Sala não encontrada.");
  if (!d.titulo?.trim() && !d.revista?.trim()) { delete s.licao; }
  else {
    const pdf = d.pdf === null ? undefined : d.pdf ?? s.licao?.pdf;
    s.licao = { revista: (d.revista ?? "").trim().slice(0, 80), titulo: (d.titulo ?? "").trim().slice(0, 120), em: new Date().toISOString(), por,
      ...(d.numero?.trim() ? { numero: d.numero.trim().slice(0, 12) } : {}), ...(d.texto?.trim() ? { texto: d.texto.trim().slice(0, 80) } : {}), ...(pdf ? { pdf } : {}) };
  }
  await gravarConfigEbd(c);
  await registrar(por, "Atualizou a lição da EBD", s.nome);
  return { ok: true as const };
}

/** Guarda o PDF da revista: no Blob, se houver; senão no próprio banco (servido por /api/ebd-pdf/<id>). */
export async function guardarPdf(nome: string, base64: string) {
  const { tokenBlob } = await import("./armazem");
  const token = tokenBlob();
  const base = nome.replace(/\.pdf$/i, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40) || "licao";
  if (token) {
    const { put } = await import("@vercel/blob");
    const r = await put(`ebd/${base}.pdf`, Buffer.from(base64, "base64"), { access: "public", contentType: "application/pdf", addRandomSuffix: true, token });
    return { url: r.url, nome: nome.slice(0, 80) };
  }
  const id = randomBytes(8).toString("hex");
  await gravar(chavePdf(id), base64);
  return { url: `/api/ebd-pdf/${id}`, nome: nome.slice(0, 80) };
}
export const lerPdf = (id: string) => ler<string>(chavePdf(id));

export async function professorOuCoordenacao(membroId: string, salaId: string) {
  const c = await lerConfigEbd();
  return c.salas.some((s) => s.id === salaId && s.professores.includes(membroId)) || (await coordenaEbd(membroId, c));
}
export const appEbdLicao = async (d: { salaId: string; revista: string; numero?: string; titulo: string; texto?: string }) => {
  const m = await eu();
  if (!(await podeVerEbd(m.id))) throw new Error("Esta área ainda não está disponível.");
  if (!(await professorOuCoordenacao(m.id, String(d?.salaId ?? "")))) throw new Error("Só o professor da sala (ou a coordenação) muda a lição.");
  return salvarLicao(m.nome, String(d.salaId), { revista: String(d.revista ?? ""), numero: d.numero, titulo: String(d.titulo ?? ""), texto: d.texto });
};
