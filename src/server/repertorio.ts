/**
 * Repertório do Louvor no servidor: lê a pasta "1 - Cifras - IECBSB" do Drive
 * (compartilhada por link), monta a lista de músicas e guarda no banco. O
 * texto de cada cifra é baixado do Drive na primeira vez que alguém abre e
 * fica guardado. Músicas novas da equipe ficam junto, no mesmo repertório.
 */
import { inflateRawSync } from "node:zlib";
import { ler, gravar } from "./armazem";
import { arquivoCifra, montarRepertorio, urlBaixar, type ArquivoRep, type MusicaRep } from "@/lib/repertorio";

/** Pasta de cifras do Louvor (link enviado pela igreja em 14/12/2026). */
const PASTA = { id: "0B3A4tCNOvq_xWllkSFVRY2lXNG8", chave: "0-XsJJAOKeWOVbv4hf0R_Tiw" };
const CHAVE = "repertorio";
const SYNC = "repertorio-sincronizado";
const DOZE_HORAS = 12 * 3600e3;

const hash = (s: string) => { let x = 2166136261; for (const c of s) { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619) >>> 0; } return x.toString(36); };

export async function lerRepertorio(): Promise<MusicaRep[]> { return (await ler<MusicaRep[]>(CHAVE)) ?? []; }
export async function gravarRepertorio(l: MusicaRep[]) { await gravar(CHAVE, l); }

const ent = (t: string) => t.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#(\d+);/g, (_, n: string) => String.fromCharCode(Number(n)));

/** Lista os arquivos da pasta pela visão "embutida" pública do Drive. */
async function listarPasta() {
  const r = await fetch(`https://drive.google.com/embeddedfolderview?id=${PASTA.id}&resourcekey=${PASTA.chave}`, { headers: { "accept-language": "pt-BR" } });
  if (!r.ok) throw new Error(`Drive respondeu ${r.status}`);
  const html = await r.text();
  const itens: { id: string; chave?: string; nome: string; gdoc?: boolean }[] = [];
  const re = /<div class="flip-entry" id="entry-([^"]+)"[\s\S]*?<a href="([^"]+)"[\s\S]*?<div class="flip-entry-title">([\s\S]*?)<\/div>/g;
  for (let m; (m = re.exec(html));) {
    const href = ent(m[2]!);
    const chave = href.match(/[?&]resourcekey=([^&]+)/)?.[1];
    itens.push({ id: m[1]!, chave, nome: ent(m[3]!).trim(), gdoc: /\/document\//.test(href) });
  }
  return itens;
}

/** Atualiza as músicas do Drive (no máximo a cada 12 h). As da igreja ficam como estão. */
export async function sincronizarRepertorio(forcar = false) {
  const ultima = await ler<string>(SYNC);
  if (!forcar && ultima && Date.now() - new Date(ultima).getTime() < DOZE_HORAS) return false;
  await gravar(SYNC, new Date().toISOString());
  try {
    const arquivos = await listarPasta();
    if (arquivos.length < 20) return false; // resposta estranha: não apaga nada
    const drive = montarRepertorio(arquivos, hash);
    const atual = await lerRepertorio();
    const antes = new Map(atual.filter((m) => m.origem === "drive").map((m) => [m.id, m]));
    // mantém ajustes feitos pela equipe (título, artista, tom)
    const novas = drive.map((m) => { const a = antes.get(m.id); return a ? { ...m, titulo: a.titulo, artista: a.artista, tom: a.tom ?? m.tom, alteradoEm: a.alteradoEm } : m; });
    await gravarRepertorio([...novas, ...atual.filter((m) => m.origem === "igreja")]);
    return true;
  } catch { return false; }
}

// ─── Texto das cifras ───────────────────────────────────────────────────────

/** Lê um arquivo de dentro de um .docx (zip) sem bibliotecas. */
function lerDoZip(buf: Buffer, nome: string): Buffer | null {
  let fim = buf.length - 22;
  while (fim >= 0 && buf.readUInt32LE(fim) !== 0x06054b50) fim--;
  if (fim < 0) return null;
  const total = buf.readUInt16LE(fim + 10);
  let p = buf.readUInt32LE(fim + 16);
  for (let i = 0; i < total; i++) {
    const metodo = buf.readUInt16LE(p + 10), tam = buf.readUInt32LE(p + 20);
    const nN = buf.readUInt16LE(p + 28), nX = buf.readUInt16LE(p + 30), nC = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const n = buf.toString("utf8", p + 46, p + 46 + nN);
    if (n === nome) {
      const ini = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
      const dados = buf.subarray(ini, ini + tam);
      return metodo === 0 ? dados : inflateRawSync(dados);
    }
    p += 46 + nN + nX + nC;
  }
  return null;
}

/** document.xml do Word → texto (parágrafos, quebras e tabulações). */
function textoDoWord(xml: string) {
  const corpo = xml.replace(/<w:tab\/>/g, "\t").replace(/<w:br[^>]*\/>/g, "\n").replace(/<\/w:p>/g, "\n").replace(/<w:instrText[\s\S]*?<\/w:instrText>/g, "").replace(/<[^>]+>/g, "");
  return limpar(ent(corpo));
}

function limpar(t: string) {
  return t.replace(/\r\n?/g, "\n").replace(/\t/g, "    ").replace(/ /g, " ").replace(/[ ]+$/gm, "").replace(/^\n+/, "").replace(/\n{3,}/g, "\n\n").trimEnd();
}

async function baixar(a: ArquivoRep) {
  const url = a.tipo === "gdoc" ? `https://docs.google.com/document/d/${a.id}/export?format=txt${a.chave ? `&resourcekey=${a.chave}` : ""}` : urlBaixar(a);
  const r = await fetch(url, { redirect: "follow" });
  if (!r.ok) throw new Error(`Drive respondeu ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}

/** Texto da cifra de uma música (Drive: baixa uma vez e guarda; igreja: o digitado). */
export async function textoDaCifra(m: MusicaRep): Promise<string | null> {
  if (m.origem === "igreja") return m.cifra ?? null;
  const { texto } = arquivoCifra(m);
  if (!texto) return null;
  const chave = `repertorio-cifra:${texto.id}`;
  const guardado = await ler<string>(chave);
  if (guardado) return guardado;
  try {
    const buf = await baixar(texto);
    let t: string | null = null;
    if (texto.tipo === "docx") { const x = lerDoZip(buf, "word/document.xml"); t = x ? textoDoWord(x.toString("utf8")) : null; }
    else if (texto.tipo === "gdoc") t = limpar(buf.toString("utf8").replace(/^﻿/, ""));
    else if (texto.tipo === "txt") { const u = buf.toString("utf8"); t = limpar(u.includes("�") ? buf.toString("latin1") : u); }
    if (!t) return null;
    await gravar(chave, t);
    return t;
  } catch { return null; }
}

/** Aos poucos (a cada rodada do agendador), deixa as cifras do Drive já guardadas no banco. */
export async function preaquecerCifras(limite = 12) {
  await sincronizarRepertorio().catch(() => false);
  const l = await lerRepertorio();
  let feitas = 0;
  for (const m of l) {
    if (feitas >= limite) break;
    if (m.origem !== "drive") continue;
    const { texto } = arquivoCifra(m);
    if (!texto || (await ler<string>(`repertorio-cifra:${texto.id}`)) || (await ler<string>(`repertorio-cifra-falhou:${texto.id}`))) continue;
    const t = await textoDaCifra(m);
    if (!t) await gravar(`repertorio-cifra-falhou:${texto.id}`, new Date().toISOString());
    feitas++;
  }
  return feitas;
}
