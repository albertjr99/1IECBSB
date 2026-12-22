/**
 * Planos de leitura da Bíblia: os capítulos de cada dia, o progresso (guardado
 * no servidor para valer em qualquer aparelho) e os dias seguidos.
 * Cada dia do plano tem uma data fixa a partir do início (como nos apps de
 * plano de leitura): o dia de hoje é o da data; dias passados sem leitura
 * contam como perdidos e podem ser lidos a qualquer momento.
 */
import { useEffect, useState } from "react";
import { chamar } from "./api";
import { gravarCache, lerCache } from "./cache";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const INDICE = require("../dados/indice-biblia.json") as { livros: { id: string; nome: string; testamento: "AT" | "NT" }[]; versoes: { capitulos: Record<string, number> }[] };
const CAPS = INDICE.versoes[0]!.capitulos;
const nomeLivro = (id: string) => INDICE.livros.find((l) => l.id === id)?.nome ?? id;

export type Plano = { id: string; nome: string; descricao: string; dias: number; trilhas: string[][] };
const AT = INDICE.livros.filter((l) => l.testamento === "AT").map((l) => l.id);
const NT = INDICE.livros.filter((l) => l.testamento === "NT").map((l) => l.id);
export const PLANOS: Plano[] = [
  { id: "ano", nome: "Leitura anual da Bíblia", descricao: "Antigo e Novo Testamento juntos, todos os dias", dias: 365, trilhas: [AT, NT] },
  { id: "nt90", nome: "Novo Testamento em 90 dias", descricao: "Dos Evangelhos ao Apocalipse, uns 3 capítulos por dia", dias: 90, trilhas: [NT] },
  { id: "ev40", nome: "Evangelhos em 40 dias", descricao: "Mateus, Marcos, Lucas e João", dias: 40, trilhas: [["MAT", "MRK", "LUK", "JHN"]] },
  { id: "sp31", nome: "Salmos e Provérbios em 31 dias", descricao: "Uns 5 salmos e 1 capítulo de Provérbios por dia", dias: 31, trilhas: [["PSA"], ["PRO"]] },
];

/** A leitura anual da igreja começa para todos em 01/01/2027. */
export const INICIO_ANUAL = "2027-01-01";

export type Cap = { livro: string; cap: number };
export const chaveCap = (c: Cap) => `${c.livro}.${c.cap}`;

/** Capítulos de cada dia: cada trilha é dividida igualmente pelos dias. */
const cacheDias = new Map<string, Cap[][]>();
export function diasDoPlano(p: Plano): Cap[][] {
  const g = cacheDias.get(p.id);
  if (g) return g;
  const dias: Cap[][] = Array.from({ length: p.dias }, () => []);
  for (const t of p.trilhas) {
    const caps = t.flatMap((livro) => Array.from({ length: CAPS[livro] ?? 0 }, (_, i) => ({ livro, cap: i + 1 })));
    for (let d = 0; d < p.dias; d++) dias[d]!.push(...caps.slice(Math.floor((d * caps.length) / p.dias), Math.floor(((d + 1) * caps.length) / p.dias)));
  }
  cacheDias.set(p.id, dias);
  return dias;
}

/** "Números 8 a 10 · Mateus 5" */
export function textoDoDia(caps: Cap[]) {
  const grupos: { livro: string; de: number; ate: number }[] = [];
  for (const c of caps) {
    const u = grupos[grupos.length - 1];
    if (u && u.livro === c.livro && u.ate === c.cap - 1) u.ate = c.cap;
    else grupos.push({ livro: c.livro, de: c.cap, ate: c.cap });
  }
  return grupos.map((g) => `${nomeLivro(g.livro)} ${g.de === g.ate ? g.de : `${g.de} a ${g.ate}`}`).join(" · ");
}
export const nomeCap = (c: Cap) => `${nomeLivro(c.livro)} ${c.cap}`;

export type Progresso = { planoId: string; inicio: string; lidos: string[]; diasFeitos: string[]; lembrete: string | null };

/** Dias entre duas datas yyyy-mm-dd. */
const entre = (de: string, ate: string) => Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 864e5);
export function somarDias(dia: string, n: number) { const t = new Date(`${dia}T12:00:00Z`); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); }

export function situacao(pr: Progresso | null, hoje: string) {
  const plano = pr ? PLANOS.find((p) => p.id === pr.planoId) : undefined;
  if (!pr || !plano) return null;
  const lidos = new Set(pr.lidos);
  const dias = diasDoPlano(plano);
  const completos = dias.map((d) => d.every((c) => lidos.has(chaveCap(c))));
  // o dia de hoje no calendário do plano (antes do início: dia 1; depois do fim: o último)
  const idx = Math.min(dias.length - 1, Math.max(0, entre(pr.inicio, hoje)));
  // inscrito, esperando o dia de começar (leitura anual da igreja)
  const aguardando = hoje < pr.inicio;
  const faltam = aguardando ? entre(hoje, pr.inicio) : 0;
  const terminou = completos.every(Boolean);
  const perdidos = completos.slice(0, idx).map((ok, i) => (ok ? -1 : i)).filter((i) => i >= 0);
  const feitosDias = completos.filter(Boolean).length;
  // dias seguidos: datas em que um dia do plano foi concluído, até hoje (ou ontem)
  const datas = new Set(pr.diasFeitos);
  let seguidos = 0;
  let d = datas.has(hoje) ? hoje : diaAntes(hoje);
  while (datas.has(d)) { seguidos++; d = diaAntes(d); }
  return {
    plano, dias, completos, idx, dia: idx + 1, aguardando, faltam, caps: dias[idx]!, terminou, hojeFeito: completos[idx]!, perdidos, seguidos,
    lidos, pct: Math.round((feitosDias / dias.length) * 100), feitosDias,
    /** data (yyyy-mm-dd) de um dia do plano (0 = primeiro dia) */
    dataDoDia: (i: number) => somarDias(pr.inicio, i),
  };
}
export type SituacaoLeitura = NonNullable<ReturnType<typeof situacao>>;
function diaAntes(dia: string) { const t = new Date(`${dia}T12:00:00Z`); t.setUTCDate(t.getUTCDate() - 1); return t.toISOString().slice(0, 10); }
export const hojeBR = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);

// ─── estado compartilhado (Início, Bíblia e a tela do plano) ───
let atual: Progresso | null | undefined;
const ouvintes = new Set<(p: Progresso | null) => void>();
const avisar = () => ouvintes.forEach((f) => f(atual ?? null));

export async function carregarLeitura(forcar = false) {
  if (atual === undefined) { atual = (await lerCache<Progresso | null>("leitura")) ?? null; avisar(); }
  if (forcar || !carregado) {
    try { const r = await chamar<{ progresso: Progresso | null }>("leitura"); atual = r.progresso; carregado = true; gravarCache("leitura", atual); avisar(); } catch { /* fica o guardado */ }
  }
  return atual ?? null;
}
let carregado = false;

async function salvar(p: Progresso | null) {
  atual = p; avisar(); gravarCache("leitura", p);
  const hoje = hojeBR();
  const s = p ? situacao(p, hoje) : null;
  await chamar("leituraSalvar", { progresso: p, ...(s ? { resumo: { plano: s.plano.nome, dia: s.dia, texto: textoDoDia(s.caps), data: hoje, hojeFeito: s.hojeFeito } } : {}) }).catch(() => {});
}

/** Leitura anual: todos começam juntos em 01/01/2027 (quem entra depois segue o calendário da igreja ao longo de 2027). */
export function inicioDoPlano(planoId: string, hoje = hojeBR()) {
  if (planoId !== "ano") return hoje;
  return hoje < somarDias(INICIO_ANUAL, 365) ? INICIO_ANUAL : hoje;
}
export async function comecarPlano(planoId: string) {
  await salvar({ planoId, inicio: inicioDoPlano(planoId), lidos: [], diasFeitos: [], lembrete: atual?.lembrete ?? "07:00" });
}
export const pararPlano = () => salvar(null);

/** Marca (ou desmarca) um capítulo; ao fechar o dia, conta para os dias seguidos. */
export async function marcarCapitulo(c: Cap, lido = true) {
  if (!atual) return;
  const hoje = hojeBR();
  const antes = situacao(atual, hoje);
  const lidos = new Set(atual.lidos);
  if (lido) lidos.add(chaveCap(c)); else lidos.delete(chaveCap(c));
  const novo: Progresso = { ...atual, lidos: [...lidos] };
  const depois = situacao(novo, hoje);
  if (antes && depois && (depois.feitosDias > antes.feitosDias) && !novo.diasFeitos.includes(hoje)) novo.diasFeitos = [...novo.diasFeitos, hoje].slice(-400);
  await salvar(novo);
}
/** Ficou para trás: o calendário recomeça hoje a partir do primeiro dia ainda não lido (o que já foi lido continua). */
export async function ajustarCalendario() {
  if (!atual) return;
  const s = situacao(atual, hojeBR());
  if (!s) return;
  const primeiro = s.completos.findIndex((ok) => !ok);
  if (primeiro < 0) return;
  await salvar({ ...atual, inicio: somarDias(hojeBR(), -primeiro) });
}

export const definirLembrete = (hora: string | null) => (atual ? salvar({ ...atual, lembrete: hora }) : Promise.resolve());

export function usePlanoLeitura() {
  const [p, setP] = useState<Progresso | null>(atual ?? null);
  useEffect(() => {
    ouvintes.add(setP);
    void carregarLeitura();
    return () => { ouvintes.delete(setP); };
  }, []);
  return p;
}
