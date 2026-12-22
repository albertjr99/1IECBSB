/**
 * Repertório do Louvor: as músicas da pasta de cifras do Drive da igreja e as
 * que a equipe adiciona pelo app. Regras puras (sem servidor): ler o nome dos
 * arquivos, reconhecer linhas de acordes e mudar o tom da cifra.
 *
 * Copiado em aplicativo/src/lib/repertorio-regras.ts. Mantenha os dois iguais.
 */

export type ArquivoRep = { id: string; chave?: string; nome: string; tipo: "docx" | "doc" | "gdoc" | "txt" | "pdf" | "audio"; rotulo?: string };

export type MusicaRep = {
  id: string;
  titulo: string;
  artista?: string;
  tom?: string;
  origem: "drive" | "igreja";
  /** arquivos da pasta do Drive (cifras, PDFs e áudios) */
  arquivos?: ArquivoRep[];
  /** cifra digitada pela equipe (músicas da igreja) */
  cifra?: string;
  /** áudio ou vídeo para ouvir (YouTube, Spotify, Drive…) */
  link?: string;
  criadoPor?: string;
  criadoPorNome?: string;
  criadoEm: string;
  alteradoEm?: string;
  /** cifra corrigida pela equipe no app (vale no lugar da do Drive) */
  edicao?: CifraRica;
  /** última correção da cifra */
  cifraPor?: { nome: string; em: string };
};

/** O que o app recebe na lista (sem o texto das cifras). */
export type MusicaRepLista = {
  id: string; titulo: string; artista?: string; tom?: string; origem: "drive" | "igreja";
  temCifra: boolean; pdf?: string; audios: { rotulo: string; url: string }[]; link?: string; podeEditar?: boolean;
};

// ─── Nome dos arquivos: "Artista - Título - Tom - extras.ext" ───────────────

const TOM = /^[A-G](#|b)?m?$/;
const EXT = /\.(docx|doc|pdf|mp3|wma|txt|mid|jpg|jpeg|png)$/i;
const RUIDO = /^(iecbsb|ok|ptbr|pt-br|\d+\s*kbps|\d+\s*kpbs|final|nova|novo)$/i;

export const semAcento = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
export const chaveTexto = (t: string) => semAcento(t).replace(/[^a-z0-9]+/g, "");

export function lerNomeArquivo(nome: string) {
  const ext = (nome.match(EXT)?.[1] ?? "").toLowerCase();
  const base = nome.replace(EXT, "").replace(/^c[óo]pia de\s+/i, "").replace(/^1 e 2\s+-\s+/, "").replace(/\s+-\s+c[óo]pia$/i, "").replace(/^\s*\d+\s+-\s+/, "").replace(/^HCC\s+-\s+(\d+)\s+-\s+/, "HCC $1 - ").trim();
  const partes = base.split(/\s+-\s+/).map((p) => p.trim()).filter(Boolean);
  let artista: string | undefined, titulo = partes[0] ?? base, tom: string | undefined, resto: string[] = [];
  const iTom = partes.findIndex((p, i) => i > 0 && TOM.test(p));
  if (iTom === 1) { titulo = partes[0]!; tom = partes[1]; resto = partes.slice(2); }
  else if (partes.length >= 2) { artista = partes[0]; titulo = partes[1]!; if (iTom > 1) { tom = partes[iTom]; resto = partes.slice(2).filter((_, i) => i + 2 !== iTom); } else resto = partes.slice(2); }
  // "HCC 080 - Bendito seja…": hinário Hinos e Cânticos (o número é o "artista")
  if (artista && /^HCC \d+$/.test(artista)) { titulo = `${titulo} (HCC ${artista.slice(4)})`; artista = "Hinos e Cânticos"; }
  // "Vem Espírito de Deus 3" / "Aos Pés Da Cruz CIFRA"
  titulo = titulo.replace(/\s+cifra$/i, "").replace(/\s+\d$/, "").trim();
  const extras = resto.filter((r) => !RUIDO.test(r));
  return { ext, artista, titulo, tom, extras };
}

/** Junta os arquivos da pasta em músicas. */
export function montarRepertorio(arquivos: { id: string; chave?: string; nome: string; gdoc?: boolean }[], hash: (s: string) => string) {
  type Grupo = { titulo: string; artista?: string; toms: Record<string, number>; arquivos: ArquivoRep[] };
  const grupos = new Map<string, Grupo>();
  for (const a of arquivos) {
    const l = lerNomeArquivo(a.nome);
    if (/^(jpg|jpeg|png|mid)$/.test(l.ext) || /^albumart/i.test(a.nome)) continue;
    const tipo: ArquivoRep["tipo"] | null = a.gdoc ? "gdoc" : l.ext === "docx" ? "docx" : l.ext === "doc" ? "doc" : l.ext === "pdf" ? "pdf" : l.ext === "txt" ? "txt" : l.ext === "mp3" ? "audio" : null;
    if (!tipo) continue;
    const k = `${chaveTexto(l.artista ?? "")}|${chaveTexto(l.titulo)}`;
    const g = grupos.get(k) ?? { titulo: l.titulo, artista: l.artista, toms: {}, arquivos: [] };
    if (l.tom && tipo !== "audio") g.toms[l.tom] = (g.toms[l.tom] ?? 0) + (/iecbsb/i.test(a.nome) ? 3 : 1);
    if (l.tom && tipo === "audio") g.toms[l.tom] = (g.toms[l.tom] ?? 0) + 0.5;
    const rotulo = tipo === "audio" ? (l.extras.find((e) => /playback|ao vivo|original|cd|vers|instrumental|renovo/i.test(e)) ?? (l.extras[0] || "Gravação")) : l.extras.find((e) => /partitura|sax|flauta|letra/i.test(e)) ?? undefined;
    g.arquivos.push({ id: a.id, chave: a.chave || undefined, nome: a.nome, tipo, rotulo });
    grupos.set(k, g);
  }
  // sem artista no nome: junta com a música de mesmo título, se houver uma só
  for (const [k, g] of [...grupos]) {
    if (g.artista) continue;
    const t = k.split("|")[1];
    const outros = [...grupos.entries()].filter(([k2, g2]) => k2 !== k && g2.artista && k2.split("|")[1] === t);
    if (outros.length === 1) { const alvo = outros[0]![1]; alvo.arquivos.push(...g.arquivos); for (const [tm, n] of Object.entries(g.toms)) alvo.toms[tm] = (alvo.toms[tm] ?? 0) + n; grupos.delete(k); }
  }
  const lista: MusicaRep[] = [];
  for (const [k, g] of grupos) {
    const tom = Object.entries(g.toms).sort((a, b) => b[1] - a[1])[0]?.[0];
    lista.push({ id: `dr-${hash(k)}`, titulo: g.titulo, artista: g.artista, tom, origem: "drive", arquivos: g.arquivos, criadoEm: "2026-12-14T00:00:00.000Z" });
  }
  return lista.sort((a, b) => semAcento(a.titulo).localeCompare(semAcento(b.titulo)));
}

/** Melhor arquivo para ler a cifra no app (texto) e melhor PDF. */
export function arquivoCifra(m: MusicaRep) {
  const a = m.arquivos ?? [];
  const nota = (x: ArquivoRep) => (/iecbsb/i.test(x.nome) ? 2 : 0) + (/original/i.test(x.nome) ? -1 : 0) + (x.rotulo ? -3 : 0);
  const docs = a.filter((x) => x.tipo === "docx" || x.tipo === "gdoc" || x.tipo === "txt").sort((x, y) => nota(y) - nota(x));
  const pdfs = a.filter((x) => x.tipo === "pdf").sort((x, y) => nota(y) - nota(x));
  return { texto: docs[0], pdf: pdfs[0] };
}

export const urlBaixar = (a: { id: string; chave?: string }) => `https://drive.usercontent.google.com/download?id=${a.id}&export=download${a.chave ? `&resourcekey=${a.chave}` : ""}`;
export const urlVer = (a: { id: string; chave?: string }) => `https://drive.google.com/file/d/${a.id}/view${a.chave ? `?resourcekey=${a.chave}` : ""}`;

// ─── Acordes e mudança de tom ───────────────────────────────────────────────

const NOTAS_S = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const NOTAS_B = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
const IDX: Record<string, number> = { C: 0, "B#": 0, "C#": 1, Db: 1, D: 2, "D#": 3, Eb: 3, E: 4, Fb: 4, F: 5, "E#": 5, "F#": 6, Gb: 6, G: 7, "G#": 8, Ab: 8, A: 9, "A#": 10, Bb: 10, B: 11, Cb: 11 };
/** Tons que se escrevem com bemóis. */
const BEMOL = new Set(["F", "Bb", "Eb", "Ab", "Db", "Gb", "Dm", "Gm", "Cm", "Fm", "Bbm", "Ebm"]);

export const ACORDE = /^\(?([A-G](?:#|b)?)((?:m(?!aj)|maj|min|dim|aug|sus|add|M|º|°|\+|-|[0-9]|\(|\)|b(?=[0-9])|#(?=[0-9]))*)(?:\/([A-G](?:#|b)?))?\)?$/;

export function ehAcorde(t: string) { return ACORDE.test(t); }

/** Uma linha só de acordes (aceita "Intro:", "|", "x4", "(2x)" etc.). */
export function linhaDeAcordes(linha: string) {
  const toks = linha.replace(/[|]/g, " ").split(/\s+/).filter(Boolean);
  if (!toks.length) return false;
  let acordes = 0, outros = 0;
  for (const t of toks) {
    if (ehAcorde(t)) acordes++;
    else if (/^(-|–|x\d+|\d+x|\(\d+x\)|\(x\d+\)|\.+|\/|intro:?|final:?|solo:?|ponte:?|refrão:?|\(.*\))$/i.test(t)) continue;
    else outros++;
  }
  return acordes > 0 && acordes >= outros * 2;
}

export const semitons = (de?: string, para?: string) => {
  const a = de?.match(/^[A-G](#|b)?/)?.[0], b = para?.match(/^[A-G](#|b)?/)?.[0];
  if (!a || !b || IDX[a] === undefined || IDX[b] === undefined) return 0;
  return (IDX[b]! - IDX[a]! + 12) % 12;
};

export function transporNota(n: string, d: number, bemol: boolean) {
  const i = IDX[n];
  if (i === undefined) return n;
  return (bemol ? NOTAS_B : NOTAS_S)[(i + d + 120) % 12]!;
}

export function transporAcorde(c: string, d: number, bemol: boolean) {
  const m = c.match(ACORDE);
  if (!m) return c;
  const abre = c.startsWith("(") ? "(" : "", fecha = c.endsWith(")") && abre ? ")" : "";
  return `${abre}${transporNota(m[1]!, d, bemol)}${m[2] ?? ""}${m[3] ? `/${transporNota(m[3], d, bemol)}` : ""}${fecha}`;
}

/** Tom n semitons acima (ex.: G + 2 = A). */
export function tomMais(tom: string, d: number) {
  const m = tom.match(/^([A-G](?:#|b)?)(m?)$/);
  if (!m) return tom;
  const menor = m[2] === "m";
  const alvoS = NOTAS_S[(IDX[m[1]!]! + d + 120) % 12]!;
  const bemol = BEMOL.has(`${NOTAS_B[(IDX[m[1]!]! + d + 120) % 12]}${menor ? "m" : ""}`);
  return `${bemol ? NOTAS_B[(IDX[m[1]!]! + d + 120) % 12] : alvoS}${menor ? "m" : ""}`;
}

// ─── Cifra "rica": cada linha com o texto e o estilo de cada caractere ──────
// Estilo: um caractere por letra do texto, índice na paleta ("0" = padrão).
// A paleta vem do Word original (cor e negrito), para a cifra ficar com as
// mesmas cores da pasta do Drive.

export type EstiloRep = { c?: string; b?: boolean };
export type LinhaRica = { t: string; e: string };
export type CifraRica = { texto: string; cores?: string[]; paleta?: EstiloRep[] };

export function linhasDe(c: CifraRica): LinhaRica[] {
  return c.texto.split("\n").map((t, i) => {
    const e = c.cores?.[i] ?? "";
    return { t, e: e.length === t.length ? e : e.slice(0, t.length).padEnd(t.length, e.at(-1) ?? "0") };
  });
}

const fatia = (l: LinhaRica, a: number, b?: number): LinhaRica => ({ t: l.t.slice(a, b), e: l.e.slice(a, b) });
const semFim = (l: LinhaRica): LinhaRica => fatia(l, 0, l.t.trimEnd().length);

/** Muda o tom mantendo os acordes alinhados sobre a letra (e as cores). */
export function transporRico(linhas: LinhaRica[], d: number, tomAlvo?: string): LinhaRica[] {
  if (!d) return linhas;
  const bemol = tomAlvo ? BEMOL.has(tomAlvo) : false;
  return linhas.map((l) => {
    if (!linhaDeAcordes(l.t)) {
      const m = l.t.match(/^(\s*tom\s*:\s*)([A-G](?:#|b)?m?)/i);
      if (!m) return l;
      const novo = tomMais(m[2]!, d), fim = m[0].length, ch = l.e[fim - 1] ?? "0";
      return { t: m[1] + novo + l.t.slice(fim), e: l.e.slice(0, m[1]!.length) + ch.repeat(novo.length) + l.e.slice(fim) };
    }
    // troca cada acorde mantendo a coluna onde começa o próximo
    let t = "", e = "", sobra = 0, pos = 0;
    for (const p of l.t.split(/(\s+)/)) {
      if (!p) continue;
      const ch = l.e[pos] ?? "0";
      if (/^\s+$/.test(p)) {
        const n = Math.max(1, p.length - sobra);
        t += " ".repeat(n); e += ch.repeat(n);
        sobra = Math.max(0, sobra - p.length + 1);
      } else {
        const nova = p.split("|").map((x) => (ehAcorde(x) ? transporAcorde(x, d, bemol) : x)).join("|");
        sobra += nova.length - p.length;
        t += nova; e += ch.repeat(nova.length);
      }
      pos += p.length;
    }
    return { t, e };
  });
}

export function transporCifra(texto: string, d: number, tomAlvo?: string) {
  return transporRico(linhasDe({ texto }), d, tomAlvo).map((l) => l.t).join("\n");
}

/** Tira do começo as linhas com título, artista e "Tom:" (já aparecem no cabeçalho). */
export function semCabecalhoRico(linhas: LinhaRica[], titulo?: string, artista?: string) {
  const t = chaveTexto(titulo ?? ""), a = chaveTexto(artista ?? "");
  let i = 0;
  while (i < linhas.length && i < 8) {
    const k = chaveTexto(linhas[i]!.t);
    if (!k || (t && (k === t || k.startsWith(t))) || (a && k === a) || /^\s*tom\s*:/i.test(linhas[i]!.t)) { i++; continue; }
    break;
  }
  return linhas.slice(i);
}
export const semCabecalho = (texto: string, titulo?: string, artista?: string) => semCabecalhoRico(linhasDe({ texto }), titulo, artista).map((l) => l.t).join("\n");

/**
 * Quebra as linhas compridas para caber em `cols` colunas. Linha de acordes e
 * a letra logo abaixo quebram juntas, no mesmo ponto, para os acordes
 * continuarem em cima da sílaba certa.
 */
export function ajustarRico(linhas: LinhaRica[], cols: number): LinhaRica[] {
  if (cols < 12) return linhas;
  const saida: LinhaRica[] = [];
  const corte = (s: string, max: number) => { if (s.length <= max) return s.length; const i = s.lastIndexOf(" ", max); return i > max * 0.4 ? i : max; };
  const pad = (l: LinhaRica, n: number): LinhaRica => (l.t.length >= n ? l : { t: l.t.padEnd(n), e: l.e.padEnd(n, "0") });
  for (let i = 0; i < linhas.length; i++) {
    let a = linhas[i]!;
    const prox = linhas[i + 1];
    if (linhaDeAcordes(a.t) && prox && prox.t.trim() && !linhaDeAcordes(prox.t) && Math.max(a.t.length, prox.t.length) > cols) {
      let b = prox;
      i++;
      while (Math.max(a.t.trimEnd().length, b.t.trimEnd().length) > cols) {
        let p = corte(pad(b, a.t.length).t, cols);
        // não corta no meio de um acorde
        while (p > 0 && a.t[p - 1] && a.t[p - 1] !== " " && a.t[p] && a.t[p] !== " ") p--;
        if (p <= 0) p = cols;
        saida.push(semFim(fatia(a, 0, p)), semFim(fatia(b, 0, p)));
        a = fatia(a, p); b = fatia(b, p);
        const tira = Math.min(a.t.length - a.t.trimStart().length, b.t.length - b.t.trimStart().length);
        a = fatia(a, tira); b = fatia(b, tira);
      }
      saida.push(semFim(a), semFim(b));
      continue;
    }
    while (a.t.trimEnd().length > cols) {
      const p = corte(a.t, cols);
      saida.push(semFim(fatia(a, 0, p)));
      a = fatia(a, p);
      a = fatia(a, a.t.length - a.t.trimStart().length);
    }
    saida.push(a);
  }
  return saida;
}
export const ajustarCifra = (texto: string, cols: number) => ajustarRico(linhasDe({ texto }), cols).map((l) => l.t).join("\n");

/** Maior linha (em colunas) da cifra. */
export const larguraCifra = (texto: string) => texto.split("\n").reduce((m, l) => Math.max(m, l.trimEnd().length), 0);
