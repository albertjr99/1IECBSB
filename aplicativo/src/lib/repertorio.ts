/**
 * Repertório do louvor no app: lista (guardada no aparelho), cifras (ficam
 * guardadas depois da primeira vez, para usar sem internet) e músicas novas.
 */
import { chamar } from "./api";
import { gravarCache, lerCache } from "./cache";
import type { MusicaRepLista } from "./repertorio-regras";

export type { MusicaRepLista };
export type ListaRep = { musicas: MusicaRepLista[]; lider: boolean };
export type CifraRep = { texto: string | null; pdf?: string; tom?: string; titulo: string; artista?: string };

export const listaGuardada = () => lerCache<ListaRep>("repertorio:lista");

export async function carregarRepertorio() {
  const r = await chamar<ListaRep>("repertorio");
  gravarCache("repertorio:lista", r);
  return r;
}

export async function carregarCifra(id: string, guardadaPrimeiro = true): Promise<CifraRep> {
  const chave = `repertorio:cifra:${id}`;
  const g = guardadaPrimeiro ? await lerCache<CifraRep>(chave) : null;
  if (g?.texto) return g;
  try {
    const r = await chamar<CifraRep>("repertorioCifra", { id });
    gravarCache(chave, r);
    return r;
  } catch (e) {
    const velha = await lerCache<CifraRep>(chave);
    if (velha) return velha;
    throw e;
  }
}

export async function salvarMusica(d: { id?: string; titulo: string; artista?: string; tom?: string; cifra?: string; link?: string }) {
  const r = await chamar<{ id: string }>("repertorioSalvar", d);
  if (d.id) gravarCache(`repertorio:cifra:${d.id}`, null);
  return r;
}

export const excluirMusica = (id: string) => chamar("repertorioExcluir", { id });

/** Busca sem acento por título ou artista. */
export function filtrar(l: MusicaRepLista[], q: string) {
  const n = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const p = n(q).trim().split(/\s+/).filter(Boolean);
  if (!p.length) return l;
  return l.filter((m) => { const t = n(`${m.titulo} ${m.artista ?? ""}`); return p.every((x) => t.includes(x)); });
}
