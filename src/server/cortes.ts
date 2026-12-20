/**
 * Cortes das mensagens: o culto no YouTube é um vídeo só; aqui se guarda onde
 * começa e onde termina a mensagem (a pregação). O vídeo não é alterado: o
 * player do site abre o mesmo vídeo no trecho marcado (start/end do embed).
 *
 * Os cortes vêm de duas fontes: os capítulos da descrição do vídeo (sugestão
 * automática, nos 3 vídeos mais novos) ou a marcação feita no painel.
 */
import { gravar, ler } from "./armazem";

export type Corte = { inicio: number; fim: number; origem: "manual" | "capitulos" };
type Mapa = Record<string, Corte>;

const CHAVE = "mensagens:cortes";
const CHECADOS = "mensagens:cortes:checados";
/** Quantos vídeos mais recentes recebem corte (os próximos entram sozinhos). */
export const QUANTOS = 3;

export const lerCortes = async (): Promise<Mapa> => (await ler<Mapa>(CHAVE)) ?? {};

export async function gravarCorte(id: string, corte: Corte | null) {
  const m = await lerCortes();
  if (corte) m[id] = corte; else delete m[id];
  // só os mais recentes importam; guarda um histórico razoável
  const ids = Object.keys(m);
  if (ids.length > 60) for (const k of ids.slice(0, ids.length - 60)) delete m[k];
  await gravar(CHAVE, m);
  // quem removeu um corte não quer a sugestão automática de volta
  const c = (await ler<string[]>(CHECADOS)) ?? [];
  if (!c.includes(id)) await gravar(CHECADOS, [...c, id].slice(-200));
}

const HMS = /(?:^|\s|\()(?:(\d{1,2}):)?(\d{1,2}):(\d{2})(?=\s|\)|$|[-–—:.])/;

/** Capítulos da descrição ("1:12:30 Mensagem") → onde a mensagem começa e termina. */
export function sugerirPorCapitulos(descricao: string, duracao: number): { inicio: number; fim: number } | null {
  const caps: { t: number; titulo: string }[] = [];
  for (const linha of descricao.split(/\r?\n/)) {
    const m = HMS.exec(linha);
    if (!m) continue;
    const t = (m[1] ? Number(m[1]) * 3600 : 0) + Number(m[2]) * 60 + Number(m[3]);
    const titulo = linha.replace(HMS, " ").replace(/^[\s\-–—:.)(]+/, "").trim();
    if (titulo) caps.push({ t, titulo });
  }
  caps.sort((a, b) => a.t - b.t);
  const i = caps.findIndex((c) => /mensagem|prega[cç][aã]o|serm[aã]o|palavra|estudo b[ií]blico/i.test(c.titulo));
  if (i < 0) return null;
  const inicio = caps[i]!.t;
  const fim = caps[i + 1]?.t ?? duracao;
  return fim > inicio + 60 ? { inicio, fim } : null;
}

let ultimaChecagem = 0;
/** Nos vídeos mais novos sem corte, procura capítulos na descrição (no máximo 1 vez a cada 10 minutos). */
export async function sugerirNovos(): Promise<void> {
  if (Date.now() - ultimaChecagem < 10 * 60_000) return;
  ultimaChecagem = Date.now();
  try {
    const { completarConteudo } = await import("@/lib/conteudo");
    const { todosOsVideos, descricaoDoVideo } = await import("./youtube");
    const canal = completarConteudo(await ler("conteudo:publicado")).mensagens.canal;
    const recentes = (await todosOsVideos(canal)).filter((v) => v.duracao > 1200).slice(0, QUANTOS);
    const cortes = await lerCortes();
    const checados = (await ler<string[]>(CHECADOS)) ?? [];
    let mudou = false;
    for (const v of recentes) {
      if (cortes[v.id] || checados.includes(v.id)) continue;
      checados.push(v.id);
      mudou = true;
      const s = sugerirPorCapitulos(await descricaoDoVideo(v.id), v.duracao);
      if (s) cortes[v.id] = { ...s, origem: "capitulos" };
    }
    if (mudou) { await gravar(CHAVE, cortes); await gravar(CHECADOS, checados.slice(-200)); }
  } catch (e) { console.error("[cortes]", e); }
}
