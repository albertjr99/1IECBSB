/**
 * Endereço da foto de uma pessoa. A foto pede a sessão no cabeçalho; no celular
 * o <Image> manda o cabeçalho, mas no navegador (iPhone pela tela de início)
 * não dá, então a foto é baixada com o cabeçalho e vira um endereço local.
 */
import { useEffect, useState } from "react";
import { Platform, type ImageSourcePropType } from "react-native";
import { API, tokenAtual } from "./api";

const cache = new Map<string, Promise<string | null>>();

function baixar(url: string) {
  let p = cache.get(url);
  if (!p) {
    const t = tokenAtual();
    p = fetch(url, { headers: t ? { Authorization: `Bearer ${t}` } : {} })
      .then((r) => (r.ok ? r.blob() : null))
      .then((b) => (b ? URL.createObjectURL(b) : null))
      .catch(() => null);
    cache.set(url, p);
  }
  return p;
}

/** Fonte da imagem pronta para o <Image>, ou null enquanto carrega / sem foto. */
export function useFoto(id?: string, foto?: string): ImageSourcePropType | null {
  const embutida = foto?.startsWith("data:") ? foto : ""; // a própria foto já vem inteira no perfil
  const url = id && foto && !embutida ? `${API}/api/foto/${id}?v=${foto}` : "";
  const web = Platform.OS === "web";
  const [local, setLocal] = useState<{ url: string; uri: string | null } | null>(null);
  useEffect(() => {
    if (!web || !url) return;
    let vivo = true;
    baixar(url).then((uri) => { if (vivo) setLocal({ url, uri }); });
    return () => { vivo = false; };
  }, [url, web]);
  if (embutida) return { uri: embutida };
  if (!url) return null;
  if (!web) { const t = tokenAtual(); return { uri: url, headers: t ? { Authorization: `Bearer ${t}` } : undefined }; }
  return local?.url === url && local.uri ? { uri: local.uri } : null;
}
