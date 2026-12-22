/**
 * Acessos ao painel: quem está nele agora, de onde e em que área.
 * O registro permanente (quem fez o quê) fica em site_auditoria (armazem.registrar).
 */
import { getRequestHeader } from "@tanstack/react-start/server";
import { apagar, gravar, ler, registrar } from "./armazem";

export type Presenca = {
  usuario: string; nome: string;
  /** área aberta agora (rótulo do menu) */
  area: string;
  em: string; desde: string; dispositivo: string;
  /** última vez que cada área foi registrada, para não repetir */
  areas?: Record<string, string>;
};

const chave = (u: string) => `painel:presenca:${u}`;
/** sem sinal por mais que isso: considera que saiu */
export const AUSENTE_MS = 30 * 60_000;
/** mesma área aberta de novo dentro desse tempo não entra no registro */
const REPETE_MS = 20 * 60_000;

/** "Chrome no Windows · Brasília, DF" — a partir do navegador e da localização aproximada da Vercel. */
export function descreverDispositivo() {
  const ua = getRequestHeader("user-agent") ?? "";
  const nav = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Firefox\//.test(ua) ? "Firefox" : /SamsungBrowser/.test(ua) ? "Samsung Internet" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "navegador";
  const so = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "";
  const dec = (v?: string) => { try { return v ? decodeURIComponent(v) : ""; } catch { return v ?? ""; } };
  const cidade = dec(getRequestHeader("x-vercel-ip-city"));
  const uf = getRequestHeader("x-vercel-ip-country-region") ?? "";
  const pais = getRequestHeader("x-vercel-ip-country") ?? "";
  const lugar = cidade ? `${cidade}${uf ? `, ${uf}` : ""}${pais && pais !== "BR" ? ` (${pais})` : ""}` : "";
  return [`${nav}${so ? ` no ${so}` : ""}`, lugar].filter(Boolean).join(" · ");
}

/** Aparelho + IP e cidade aproximada (para o registro de entradas no painel). */
export async function descreverAcesso() {
  const { origemDosCabecalhos } = await import("./origem");
  const origem = await origemDosCabecalhos((n) => getRequestHeader(n) ?? undefined).catch(() => "");
  return [descreverDispositivo(), origem].filter(Boolean).join(" · ");
}

export async function lerPresenca(usuario: string) {
  return ler<Presenca>(chave(usuario));
}

/** Chamado ao entrar: a presença começa agora (o "Entrou no painel" já vai para o registro). */
export async function iniciarPresenca(usuario: string, nome: string, dispositivo: string) {
  const agora = new Date().toISOString();
  await gravar(chave(usuario), { usuario, nome, area: "", em: agora, desde: agora, dispositivo, areas: {} } satisfies Presenca);
}

export async function encerrarPresenca(usuario: string) {
  await apagar(chave(usuario));
}

/** Sinal do painel aberto: atualiza a presença e registra a volta e as áreas abertas. */
export async function pulso(usuario: string, nome: string, area: string) {
  const agora = new Date();
  const p = await lerPresenca(usuario);
  const dispositivo = descreverDispositivo();
  const voltou = !p || agora.getTime() - Date.parse(p.em) > AUSENTE_MS;
  if (voltou) await registrar(nome, "Voltou ao painel", dispositivo);
  const areas = voltou ? {} : { ...(p?.areas ?? {}) };
  if (area && (!areas[area] || agora.getTime() - Date.parse(areas[area]!) > REPETE_MS)) {
    await registrar(nome, "Abriu área do painel", area);
    areas[area] = agora.toISOString();
  }
  await gravar(chave(usuario), {
    usuario, nome, area, em: agora.toISOString(), desde: voltou ? agora.toISOString() : p!.desde, dispositivo, areas,
  } satisfies Presenca);
}
