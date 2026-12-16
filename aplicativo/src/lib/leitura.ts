/**
 * Planos de leitura da Bíblia: os capítulos de cada dia, o progresso (guardado
 * no servidor para valer em qualquer aparelho) e os dias seguidos.
 * O dia do plano é o primeiro ainda não lido: quem atrasa continua de onde parou.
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
  { id: "ano", nome: "Bíblia em 1 ano", descricao: "Antigo e Novo Testamento juntos, todos os dias", dias: 365, trilhas: [AT, NT] },
  { id: "nt90", nome: "Novo Testamento em 90 dias", descricao: "Dos Evangelhos ao Apocalipse, uns 3 capítulos por dia", dias: 90, trilhas: [NT] },
  { id: "ev40", nome: "Evangelhos em 40 dias", descricao: "Mateus, Marcos, Lucas e João", dias: 40, trilhas: [["MAT", "MRK", "LUK", "JHN"]] },
  { id: "sp31", nome: "Salmos e Provérbios em 31 dias", descricao: "Uns 5 salmos e 1 capítulo de Provérbios por dia", dias: 31, trilhas: [["PSA"], ["PRO"]] },
];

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

export function situacao(pr: Progresso | null, hoje: string) {
  const plano = pr ? PLANOS.find((p) => p.id === pr.planoId) : undefined;
  if (!pr || !plano) return null;
  const lidos = new Set(pr.lidos);
  const dias = diasDoPlano(plano);
  let idx = dias.findIndex((d) => d.some((c) => !lidos.has(chaveCap(c))));
  const terminou = idx === -1;
  if (terminou) idx = dias.length - 1;
  const caps = dias[idx]!;
  const feitosDias = dias.filter((d) => d.every((c) => lidos.has(chaveCap(c)))).length;
  // dias seguidos: datas em que um dia do plano foi concluído, até hoje (ou ontem)
  const datas = new Set(pr.diasFeitos);
  let seguidos = 0;
  let d = datas.has(hoje) ? hoje : diaAntes(hoje);
  while (datas.has(d)) { seguidos++; d = diaAntes(d); }
  return {
    plano, dia: idx + 1, caps, terminou, hojeFeito: datas.has(hoje), seguidos,
    lidos, pct: Math.round((feitosDias / dias.length) * 100), feitosDias,
  };
}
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
  const s = p ? situacao(p, hojeBR()) : null;
  await chamar("leituraSalvar", { progresso: p, ...(s ? { resumo: { plano: s.plano.nome, dia: s.dia, texto: textoDoDia(s.caps) } } : {}) }).catch(() => {});
}

export async function comecarPlano(planoId: string) {
  await salvar({ planoId, inicio: hojeBR(), lidos: [], diasFeitos: [], lembrete: atual?.lembrete ?? "07:00" });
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
