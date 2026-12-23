/**
 * Versão mínima do aplicativo das lojas. Abaixo dela, o servidor responde a
 * qualquer pedido do app com a tela de aviso "Atualize o aplicativo" — vale
 * também para versões antigas, que ainda não têm a atualização obrigatória
 * dentro do app (e para o APK antigo, que não manda a versão).
 */
import { gravar, ler } from "./armazem";

export type VersaoMinima = { android?: string; ios?: string; em?: string; por?: string; /** false = ainda aceita o app instalado por arquivo (APK) */ bloquearApk?: boolean };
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
    ? { titulo: "Atualize o aplicativo", texto: "Para continuar, é preciso atualizar o app da igreja: a versão nova traz melhorias e correções, e seus dados e login continuam os mesmos. Abra a Play Store, procure “IEC de Brasília” e toque em Atualizar." }
    : { titulo: "Atualize o aplicativo", texto: "Para continuar, é preciso atualizar o app da igreja: a versão nova traz melhorias e correções, e seus dados e login continuam os mesmos. Abra a App Store, procure “IEC de Brasília” e toque em Atualizar." };
}

const LOJA_ANDROID = "https://play.google.com/store/apps/details?id=iecbrasilia.app";
const MSG_APK = {
  titulo: "Este aplicativo foi descontinuado",
  texto: `O app instalado por arquivo (APK) não funciona mais. Desinstale-o e instale o novo app “IEC de Brasília” na Google Play: ${LOJA_ANDROID} — Dúvidas? Fale com o Albert.`,
};

/**
 * App Android instalado por arquivo (APK), antigo ou novo: não pode mais usar.
 * Versões novas dizem de onde vieram (x-iecb-instalador); as anteriores à 1.39
 * não dizem: o APK de antes da 1.36 chama o endereço antigo (Vercel); os
 * seguintes recebem a tela de atualização obrigatória que leva à Play Store.
 */
export async function bloqueioDeApk(request: Request, membro: { aparelhos?: { token: string }[] } | null) {
  if ((request.headers.get("x-iecb-plataforma") ?? "").toLowerCase() !== "android") return null;
  if ((await lerVersaoMinima()).bloquearApk === false) return null;
  const inst = (request.headers.get("x-iecb-instalador") ?? "").toLowerCase();
  if (inst === "loja") return null;
  if (inst === "apk") return MSG_APK;
  if (request.headers.get("x-iecb-via") === "vercel") return MSG_APK;
  // APK 1.36–1.38 (endereço novo, sem o cabeçalho): quem bloqueia é o próprio app, pela
  // tela de atualização obrigatória (public/app/versao-android.json aponta para a Play Store).
  // Não dá para separar aqui do app 1.38.1 da Play Store, então não bloqueia pelo servidor.
  void membro;
  return null;
}
