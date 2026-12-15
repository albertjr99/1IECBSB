/**
 * Repertório do louvor no app: lista (guardada no aparelho), cifras (ficam
 * guardadas depois da primeira vez, para usar sem internet) e músicas novas.
 */
import { useEffect, useState } from "react";
import { Linking } from "react-native";
import { router } from "expo-router";
import { chamar } from "./api";
import { gravarCache, lerCache } from "./cache";
import { chaveTexto, type EstiloRep, type MusicaRepLista } from "./repertorio-regras";

export type { MusicaRepLista };
export type ListaRep = { musicas: MusicaRepLista[]; lider: boolean };
export type CifraRep = { texto: string | null; cores?: string[]; paleta?: EstiloRep[]; pdf?: string; tom?: string; titulo: string; artista?: string };

export const listaGuardada = () => lerCache<ListaRep>("repertorio:lista");

export async function carregarRepertorio() {
  const r = await chamar<ListaRep>("repertorio");
  gravarCache("repertorio:lista", r);
  return r;
}

export async function carregarCifra(id: string, guardadaPrimeiro = true): Promise<CifraRep> {
  const chave = `repertorio:cifra2:${id}`;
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
  if (d.id) gravarCache(`repertorio:cifra2:${d.id}`, null);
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

// ─── Abrir a música de uma escala ───────────────────────────────────────────

type MusicaEscala = { titulo: string; artista?: string; tom?: string; hino?: number; repertorioId?: string; link?: string; cifra?: string };

let listaMem: MusicaRepLista[] | null = null;
let pedindo: Promise<void> | null = null;

/** Liga as músicas da escala às do repertório (pelo id ou pelo nome). */
export function useRepertorioDaEscala() {
  const [l, setL] = useState<MusicaRepLista[] | null>(listaMem);
  useEffect(() => {
    let vivo = true;
    if (!listaMem) {
      pedindo ??= (async () => {
        const g = await listaGuardada(); if (g) listaMem = g.musicas;
        try { listaMem = (await carregarRepertorio()).musicas; } catch { /* quem não é do louvor fica sem */ }
      })();
      pedindo.then(() => { if (vivo) setL(listaMem); });
    }
    return () => { vivo = false; };
  }, []);
  const achar = (m: MusicaEscala) => {
    if (m.repertorioId) return l?.find((x) => x.id === m.repertorioId) ?? ({ id: m.repertorioId } as MusicaRepLista);
    if (!l || m.hino) return undefined;
    const t = chaveTexto(m.titulo), a = chaveTexto(m.artista ?? "");
    const mesmas = l.filter((x) => chaveTexto(x.titulo) === t);
    return mesmas.find((x) => a && chaveTexto(x.artista ?? "") === a) ?? (mesmas.length === 1 ? mesmas[0] : undefined);
  };
  /** Toque na música: hino, cifra do repertório, ou os links que a escala tiver. */
  const abrir = (m: MusicaEscala) => {
    if (m.hino) return router.push(`/hino/${m.hino}`);
    const r = achar(m);
    if (r) return router.push(`/repertorio/${r.id}${m.tom ? `?tom=${encodeURIComponent(m.tom)}` : ""}`);
    if (m.cifra) return Linking.openURL(m.cifra);
    if (m.link) return Linking.openURL(m.link);
  };
  return { achar, abrir };
}
