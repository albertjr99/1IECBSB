/**
 * Bíblia (ARA e NVI): os textos ficam no banco da igreja e vão para o aparelho
 * de cada membro logado. Depois do login o app baixa as duas versões inteiras
 * em segundo plano e guarda no aparelho (arquivos no Android/iOS; IndexedDB no
 * app do iPhone pela tela inicial). Daí em diante, leitura e busca por palavra
 * funcionam sem internet.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { API, chamar } from "./api";

export type Livro = { id: string; nome: string; testamento: "AT" | "NT" };
export type Versao = { id: string; nome: string; sigla: string; credito: string; capitulos: Record<string, number> };
export type LivroTexto = { capitulos: string[][]; titulos: Record<string, string> };
export type Indice = { livros: Livro[]; versoes: Versao[] };
export type Achado = { livro: string; capitulo: number; versiculo: number; texto: string };

let indiceMem: Indice | null = null;
const livrosMem = new Map<string, LivroTexto>();

// ─── Guardar no aparelho ────────────────────────────────────────────────────
// Web: IndexedDB (o localStorage não comporta duas Bíblias inteiras).
let bancoWeb: Promise<IDBDatabase | null> | null = null;
function abrirBanco(): Promise<IDBDatabase | null> {
  bancoWeb ??= new Promise((ok) => {
    try {
      const r = indexedDB.open("iecb-biblia", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("textos");
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ok(null);
    } catch { ok(null); }
  });
  return bancoWeb;
}
async function webLer<T>(nome: string): Promise<T | null> {
  const db = await abrirBanco();
  if (!db) return null;
  return new Promise((ok) => {
    try {
      const r = db.transaction("textos").objectStore("textos").get(nome);
      r.onsuccess = () => ok((r.result as T) ?? null);
      r.onerror = () => ok(null);
    } catch { ok(null); }
  });
}
async function webGravar(nome: string, v: unknown) {
  const db = await abrirBanco();
  if (!db) return;
  await new Promise<void>((ok) => {
    try {
      const t = db.transaction("textos", "readwrite");
      t.objectStore("textos").put(v, nome);
      t.oncomplete = () => ok(); t.onerror = () => ok(); t.onabort = () => ok();
    } catch { ok(); }
  });
}

async function arquivo(nome: string) {
  const { File, Directory, Paths } = await import("expo-file-system");
  const dir = new Directory(Paths.document, "biblia");
  if (!dir.exists) dir.create({ intermediates: true });
  return new File(dir, nome);
}

async function lerLocal<T>(nome: string): Promise<T | null> {
  try {
    if (Platform.OS === "web") return await webLer<T>(nome);
    const f = await arquivo(nome);
    return f.exists ? (JSON.parse(await f.text()) as T) : null;
  } catch { return null; }
}
async function gravarLocal(nome: string, texto: string) {
  try {
    if (Platform.OS === "web") return await webGravar(nome, JSON.parse(texto));
    const f = await arquivo(nome);
    if (f.exists) f.delete();
    f.create(); f.write(texto);
  } catch { /* sem espaço: segue sem guardar */ }
}

export async function obterIndice(): Promise<Indice> {
  if (indiceMem) return indiceMem;
  // o índice (livros e capítulos) vem junto com o app; atualiza em segundo plano
  const local = (await lerLocal<Indice>("indice-v2.json")) ?? (require("../dados/indice-biblia.json") as Indice);
  indiceMem = local;
  fetch(`${API}/biblia/indice.json`).then(async (r) => {
    if (!r.ok) return;
    const t = await r.text();
    const novo = JSON.parse(t) as Indice;
    if (novo.versoes?.length) { indiceMem = novo; await gravarLocal("indice-v2.json", t); }
  }).catch(() => {});
  return local;
}

/** Já está guardado no aparelho? (sem ir à internet) */
async function livroLocal(versao: string, livro: string): Promise<LivroTexto | null> {
  const k = `${versao}/${livro}`;
  const mem = livrosMem.get(k);
  if (mem) return mem;
  const local = await lerLocal<LivroTexto>(`v2-${versao}-${livro}.json`);
  if (local?.capitulos) { livrosMem.set(k, local); return local; }
  return null;
}

export async function obterLivro(versao: string, livro: string): Promise<LivroTexto> {
  const local = await livroLocal(versao, livro);
  if (local) return local;
  let l: LivroTexto;
  try { l = await chamar<LivroTexto>("biblia", { versao, livro }); }
  catch (e) { throw new Error(e instanceof Error && !/conexão/i.test(e.message) ? e.message : "Sem internet: este livro ainda não foi baixado."); }
  await gravarLocal(`v2-${versao}-${livro}.json`, JSON.stringify(l));
  livrosMem.set(`${versao}/${livro}`, l);
  return l;
}

// ─── Baixar tudo para ler sem internet ──────────────────────────────────────
const CHAVE_COMPLETA = (v: string) => `biblia:completa:${v}`;
const ouvintes = new Set<() => void>();
let estado: Record<string, { feitos: number; total: number; completa: boolean }> = {};
export function situacaoDownload() { return estado; }
export function aoMudarDownload(fn: () => void) { ouvintes.add(fn); return () => { ouvintes.delete(fn); }; }
const avisar = (v: string, s: { feitos: number; total: number; completa: boolean }) => { estado = { ...estado, [v]: s }; ouvintes.forEach((f) => f()); };

export async function versaoCompleta(v: string) { return (await AsyncStorage.getItem(CHAVE_COMPLETA(v)).catch(() => null)) === "1"; }

/** Baixa a versão inteira. Livros já guardados não são baixados de novo. */
export async function baixarVersao(v: Versao, progresso?: (feitos: number, total: number) => void) {
  const ids = Object.keys(v.capitulos);
  let feitos = 0, falhas = 0;
  for (let i = 0; i < ids.length; i += 4) {
    await Promise.all(ids.slice(i, i + 4).map(async (id) => {
      try { await obterLivro(v.id, id); } catch { falhas++; }
      feitos++;
      progresso?.(feitos, ids.length);
      avisar(v.id, { feitos, total: ids.length, completa: false });
    }));
    // sem internet no meio: para e tenta de novo outra hora
    if (falhas >= 4 && feitos === falhas) break;
  }
  const completa = falhas === 0 && feitos === ids.length;
  if (completa) await AsyncStorage.setItem(CHAVE_COMPLETA(v.id), "1").catch(() => {});
  avisar(v.id, { feitos: ids.length - falhas, total: ids.length, completa });
  return completa;
}

let baixandoTudo: Promise<void> | null = null;
/** Depois do login: deixa ARA e NVI inteiras no aparelho, uma de cada vez, sem atrapalhar. */
export function baixarTudoEmSegundoPlano() {
  baixandoTudo ??= (async () => {
    try {
      // o app do iPhone guardava livros no localStorage: libera o espaço (agora vão para o IndexedDB)
      if (Platform.OS === "web") {
        const velhos = (await AsyncStorage.getAllKeys().catch(() => [] as readonly string[])).filter((k) => k.startsWith("c:biblia:"));
        if (velhos.length) await AsyncStorage.multiRemove(velhos).catch(() => {});
      }
      const idx = await obterIndice();
      for (const v of idx.versoes) {
        if (await versaoCompleta(v.id)) { avisar(v.id, { feitos: 66, total: 66, completa: true }); continue; }
        await baixarVersao(v);
      }
    } catch { /* sem internet: tenta na próxima abertura */ }
    finally { baixandoTudo = null; }
  })();
  return baixandoTudo;
}

// ─── Busca por palavras no aparelho (mesma regra do servidor) ───────────────
const normal = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export async function buscarNoAparelho(versao: string, termo: string, testamento?: "AT" | "NT", limite = 120): Promise<{ total: number; achados: Achado[] } | null> {
  const idx = await obterIndice();
  const palavras = normal(termo).split(/\s+/).filter((p) => p.length >= 2);
  if (!palavras.length) return { total: 0, achados: [] };
  const testes = palavras.map((p) => new RegExp(`(^|[^a-z0-9])${p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
  const livros = idx.livros.filter((l) => !testamento || l.testamento === testamento);
  const achados: Achado[] = [];
  let total = 0;
  for (const l of livros) {
    const d = await livroLocal(versao, l.id);
    if (!d) return null; // falta livro no aparelho: a busca vai pela internet
    d.capitulos.forEach((cap, ci) => cap.forEach((t, vi) => {
      const n = normal(t);
      if (testes.every((r) => r.test(n))) { total++; if (achados.length < limite) achados.push({ livro: l.id, capitulo: ci + 1, versiculo: vi + 1, texto: t }); }
    }));
  }
  return { total, achados };
}

/** "jo 3:16", "1co 13", "salmos 23" → livro e capítulo/versículo. */
const ABREV: Record<string, string> = {
  gn: "GEN", ex: "EXO", lv: "LEV", nm: "NUM", dt: "DEU", js: "JOS", jz: "JDG", rt: "RUT", "1sm": "1SA", "2sm": "2SA", "1rs": "1KI", "2rs": "2KI",
  "1cr": "1CH", "2cr": "2CH", ed: "EZR", ne: "NEH", et: "EST", "jó": "JOB", sl: "PSA", pv: "PRO", ec: "ECC", ct: "SNG", is: "ISA", jr: "JER",
  lm: "LAM", ez: "EZK", dn: "DAN", os: "HOS", jl: "JOL", am: "AMO", ob: "OBA", jn: "JON", mq: "MIC", na: "NAM", hc: "HAB", sf: "ZEP", ag: "HAG",
  zc: "ZEC", ml: "MAL", mt: "MAT", mc: "MRK", lc: "LUK", jo: "JHN", at: "ACT", rm: "ROM", "1co": "1CO", "2co": "2CO", gl: "GAL", ef: "EPH",
  fp: "PHP", cl: "COL", "1ts": "1TH", "2ts": "2TH", "1tm": "1TI", "2tm": "2TI", tt: "TIT", fm: "PHM", hb: "HEB", tg: "JAS", "1pe": "1PE",
  "2pe": "2PE", "1jo": "1JN", "2jo": "2JN", "3jo": "3JN", jd: "JUD", ap: "REV",
};
const semAcento = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "");

export function interpretar(busca: string, livros: Livro[]): { livro: string; capitulo: number; versiculo?: number } | null {
  const m = busca.trim().toLowerCase().replace(/\s+/g, " ").match(/^(\d?\s?[\p{L}]+\.?)\s*(\d+)?(?:[:.,\s](\d+))?/u);
  if (!m) return null;
  const nome = m[1]!.replace(/\s|\./g, "");
  let id: string | undefined = ABREV[nome];
  if (!id) {
    const alvo = semAcento(nome);
    id = livros.find((l) => semAcento(l.nome.toLowerCase().replace(/\s/g, "")).startsWith(alvo))?.id;
  }
  if (!id) return null;
  return { livro: id, capitulo: Number(m[2] ?? 1), versiculo: m[3] ? Number(m[3]) : undefined };
}
