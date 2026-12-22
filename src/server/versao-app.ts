/**
 * Versão mínima do aplicativo das lojas. Abaixo dela, o servidor responde a
 * qualquer pedido do app com a tela de aviso "Atualize o aplicativo" — vale
 * também para versões antigas, que ainda não têm a atualização obrigatória
 * dentro do app (e para o APK antigo, que não manda a versão).
 */
import { gravar, ler } from "./armazem";

export type VersaoMinima = { android?: string; ios?: string; em?: string; por?: string };
const CHAVE = "app:versao-minima";
let cache: { v: VersaoMinima; em: number } | null = null;

export async function lerVersaoMinima(): Promise<VersaoMinima> {
  if (cache && Date.now() - cache.em < 60_000) return cache.v;
  const v = (await ler<VersaoMinima>(CHAVE)) ?? {};
  cache = { v, em: Date.now() };
  return v;
}
export async function gravarVersaoMinima(v: VersaoMinima) {
  await gravar(CHAVE, v);
  cache = { v, em: Date.now() };
}

/** "1.39.0" < "1.40" → -1 */
export function compararVersao(a: string, b: string) {
  const x = a.split(".").map((n) => Number(n) || 0), y = b.split(".").map((n) => Number(n) || 0);
  for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] ?? 0) - (y[i] ?? 0); if (d) return d < 0 ? -1 : 1; }
  return 0;
}
export const versaoValida = (v: string) => /^\d{1,3}(\.\d{1,3}){1,2}$/.test(v);

/** O pedido vem de uma versão do app abaixo da mínima? Devolve a mensagem da tela de aviso. */
export async function bloqueioDeVersao(request: Request) {
  const p = (request.headers.get("x-iecb-plataforma") ?? "").toLowerCase();
  if (p !== "android" && p !== "ios") return null;
  const min = (await lerVersaoMinima())[p];
  if (!min) return null;
  const v = request.headers.get("x-iecb-versao") ?? "0";
  if (compararVersao(v, min) >= 0) return null;
  return p === "android"
    ? { titulo: "Atualize o aplicativo", texto: "Saiu uma versão nova do app da igreja. Abra a Play Store, procure “IEC de Brasília” e toque em Atualizar. Se o seu app foi instalado por arquivo, desinstale-o e instale o da Play Store." }
    : { titulo: "Atualize o aplicativo", texto: "Saiu uma versão nova do app da igreja. Abra a App Store, procure “IEC de Brasília” e toque em Atualizar." };
}
