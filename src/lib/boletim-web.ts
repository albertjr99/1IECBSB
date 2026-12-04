/**
 * O boletim organizado para a página do site (5 abas: Resumo, Palavra,
 * Avisos, Agenda, Escalas), a partir dos mesmos blocos das folhas impressas.
 * Os motivos de oração ficam fora da versão pública (dados de saúde).
 */
import { juntarContinuacoes } from "./boletim";
import type { Bloco, BlocoAgenda, BlocoArtigo, BlocoAvisos, BlocoEscala, Boletim, ItemAviso } from "./boletim";

/** Endereço público do site (para o link curto e as prévias no WhatsApp). */
export const SITE_URL = "https://1iecbsb.vercel.app";

export const limpo = (t: string) => t.replace(/\*+/g, "").replace(/\s+/g, " ").trim();
const blocos = (b: Boletim) => juntarContinuacoes(b.paginas.flatMap((p) => p.blocos));
const doTipo = <T extends Bloco["tipo"]>(b: Boletim, t: T) => blocos(b).filter((x): x is Extract<Bloco, { tipo: T }> => x.tipo === t);

export const ehOracao = (a: ItemAviso) => /ora[çc][ãa]o/i.test(a.titulo) && (a.estilo === "caixa" || /motivo/i.test(a.titulo));

export function pastorais(b: Boletim): BlocoArtigo[] {
  return doTipo(b, "artigo").filter((a) => limpo(a.titulo) || limpo(a.texto));
}

/** Rótulo curto de um artigo ("Pastoral", "Segunda pastoral"). */
export function rotuloArtigo(a: BlocoArtigo) {
  const r = limpo(a.rotulo || "") || "Pastoral";
  return /^segunda/i.test(r) ? "Segunda pastoral" : r.charAt(0).toUpperCase() + r.slice(1).toLowerCase();
}

export function avisosPublicos(b: Boletim) {
  const todos = doTipo(b, "avisos").flatMap((x: BlocoAvisos) => x.itens);
  return { avisos: todos.filter((a) => !ehOracao(a)), temOracao: todos.some(ehOracao) };
}

/** Título do aviso sem os enfeites do impresso ("Escola Dominical – Anotar!" → "Escola Dominical"). */
export function tituloAviso(a: ItemAviso) {
  return limpo(a.titulo).replace(/\s*[–—-]\s*anot(ar|e)!?$/i, "").trim();
}
export const avisoAnotar = (a: ItemAviso) => /anot(ar|e)/i.test(a.titulo);

// ─── Agenda ─────────────────────────────────────────────────────────────────

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const sem = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export type ItemAgendaWeb = { id: string; iso: string | null; dia: string; semana: string; hora: string; texto: string };
export type GrupoAgendaWeb = { id: string; titulo: string; itens: ItemAgendaWeb[] };

/** Lê "4 (sex)" + "DEZEMBRO" (ou "JANEIRO 2027") como data, a partir do ano do boletim. */
export function agenda(b: Boletim): GrupoAgendaWeb[] {
  const ano = Number(b.data.slice(0, 4));
  const mesBol = Number(b.data.slice(5, 7));
  return doTipo(b, "agenda").flatMap((ag: BlocoAgenda) => ag.grupos).map((g) => {
    const t = sem(g.titulo);
    const m = MESES.findIndex((x) => t.includes(sem(x))) + 1;
    const anoG = Number(t.match(/\b(20\d\d)\b/)?.[1] ?? (m && m < mesBol - 2 ? ano + 1 : ano));
    const titulo = m ? `${MESES[m - 1]!.charAt(0).toUpperCase()}${MESES[m - 1]!.slice(1)}${anoG !== ano ? ` ${anoG}` : ""}` : limpo(g.titulo);
    return {
      id: g.id,
      titulo,
      itens: g.itens.map((i) => {
        const d = Number(i.data.match(/\d+/)?.[0] ?? 0);
        const semana = (i.data.match(/\(([^)]+)\)/)?.[1] ?? "").replace(/^sab$/i, "sáb").toLowerCase();
        const iso = m && d ? `${anoG}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}` : null;
        const hora = i.hora && i.hora.trim() !== "-" ? i.hora.trim() : "";
        return { id: i.id, iso, dia: i.data.replace(/\s*\(.*\)\s*/, "").trim(), semana, hora, texto: i.texto };
      }),
    };
  });
}

/** Os próximos compromissos a partir de uma data (padrão: o domingo do boletim). */
export function proximosDias(b: Boletim, desde = b.data, n = 4) {
  return agenda(b).flatMap((g) => g.itens).filter((i) => i.iso && i.iso >= desde).sort((x, y) => x.iso!.localeCompare(y.iso!)).slice(0, n);
}

// ─── Escalas ────────────────────────────────────────────────────────────────

export function escala(b: Boletim): BlocoEscala | undefined {
  return doTipo(b, "escala")[0];
}

const vazio = (v: string | undefined) => !v || !limpo(v) || /^-+$/.test(limpo(v));

/** "Quem serve hoje": plantão, culto infantil, som e recepção da coluna "Hoje". */
export function quemServeHoje(b: Boletim) {
  const e = escala(b);
  if (!e) return [];
  const pedidos: [RegExp, string][] = [[/plant/i, "Oficial de plantão"], [/infantil/i, "Culto infantil"], [/som/i, "Som"], [/portaria|recep/i, "Recepção"]];
  return pedidos.flatMap(([re, rotulo]) => {
    const l = e.linhas.find((x) => re.test(x.celulas[0]));
    const v = l?.celulas[1];
    return l && !vazio(v) ? [{ rotulo, nome: limpo(v!).replace(/\s*\/\s*/g, " / ") }] : [];
  });
}

export const ehSuspenso = (v: string) => /suspens|recesso|sem ativ/i.test(v);
export const celulaVazia = vazio;

// ─── Prévia ao compartilhar (WhatsApp, Telegram…) ───────────────────────────

const dmCurta = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

/** Título, descrição e imagem de cada edição para as prévias de link. */
export function metaBoletim(b: Boletim, caminho: string) {
  const p = pastorais(b)[0];
  const titulo = `Boletim de ${dmCurta(b.data)}${p ? ` · ${limpo(p.titulo)}` : ""}`;
  const descricao = "Pastoral, avisos, agenda e escalas da semana · 1ª IEC Brasília";
  const imagem = `${SITE_URL}/api/boletim/${b.data}/og?v=${encodeURIComponent(b.atualizadoEm)}`;
  return [
    { title: titulo },
    { name: "description", content: descricao },
    { property: "og:type", content: "article" },
    { property: "og:title", content: titulo },
    { property: "og:description", content: descricao },
    { property: "og:url", content: `${SITE_URL}${caminho}` },
    { property: "og:image", content: imagem },
    { property: "og:image:width", content: "1200" },
    { property: "og:image:height", content: "630" },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:image", content: imagem },
  ];
}
