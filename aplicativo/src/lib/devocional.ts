/**
 * "Dia e Noite com Spurgeon": uma meditação pela manhã e outra à noite.
 * O texto vem do servidor, um mês por vez, e fica guardado no aparelho
 * (abre sem internet). O que a pessoa já leu e o lembrete ficam no aparelho.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { useEffect, useState } from "react";
import { Platform } from "react-native";
import { chamar } from "./api";
import { gravarCache, lerCache } from "./cache";
import { emBrasilia, hojeBrasilia } from "./util";

export type Periodo = "manha" | "noite";
export type Meditacao = { id: string; mes: number; dia: number; periodo: Periodo; versiculo: string; ref: string; paragrafos: string[] };
type Mes = { mes: number; meditacoes: Meditacao[]; credito: string };

export const TITULO_DEVOCIONAL = "Dia e Noite com Spurgeon";
export const NOME_PERIODO: Record<Periodo, string> = { manha: "Manhã", noite: "Noite" };

/** Até as 17h vale a meditação da manhã; depois, a da noite. */
export const periodoAgora = (): Periodo => (emBrasilia().hora < 17 ? "manha" : "noite");
export const idMeditacao = (iso: string, p: Periodo) => `${iso.slice(5, 7)}-${iso.slice(8, 10)}-${p}`;

/** Hino: parágrafo que começa com espaço largo, versos separados por quebra de linha. */
export const ehHino = (p: string) => p.startsWith("\u2003");

const memoria = new Map<number, Mes>();
export async function carregarMes(mes: number): Promise<Mes> {
  const m = memoria.get(mes);
  if (m) return m;
  const chave = `devocional:${mes}`;
  const guardado = await lerCache<Mes>(chave);
  const buscar = chamar<Mes>("devocional", { mes }).then((r) => {
    if (r.meditacoes.length) { memoria.set(mes, r); gravarCache(chave, r); }
    return r;
  });
  if (guardado?.meditacoes.length) { memoria.set(mes, guardado); buscar.catch(() => {}); return guardado; }
  return buscar;
}

/** A meditação de um dia ("aaaa-mm-dd") e período. 29/02 só existe nos anos bissextos. */
export function useMeditacao(iso: string, periodo: Periodo) {
  const chave = `${iso}-${periodo}`;
  const [estado, setEstado] = useState<{ chave: string; m: Meditacao | null; credito: string; erro: string }>({ chave: "", m: null, credito: "", erro: "" });
  useEffect(() => {
    let vivo = true;
    carregarMes(Number(iso.slice(5, 7)))
      .then((r) => { if (vivo) setEstado({ chave, m: r.meditacoes.find((x) => x.id === idMeditacao(iso, periodo)) ?? null, credito: r.credito, erro: "" }); })
      .catch((e) => { if (vivo) setEstado((x) => ({ ...x, chave, m: x.chave === chave ? x.m : null, erro: e instanceof Error ? e.message : "Sem conexão." })); });
    return () => { vivo = false; };
  }, [chave, iso, periodo]);
  const atual = estado.chave === chave;
  return { m: atual ? estado.m : null, credito: estado.credito, erro: atual ? estado.erro : "", carregando: !atual };
}

/* ---------- já lidas ---------- */

const CHAVE_LIDAS = "devocional:lidas";
let lidas: Set<string> | null = null;
const ouvintes = new Set<() => void>();
async function lerLidas() {
  if (lidas) return lidas;
  try { lidas = new Set(JSON.parse((await AsyncStorage.getItem(CHAVE_LIDAS)) ?? "[]") as string[]); } catch { lidas = new Set(); }
  return lidas;
}
/** Marca pela data completa ("2027-01-01-manha"), para o ano seguinte começar limpo. */
export async function marcarLida(iso: string, p: Periodo, lida = true) {
  const s = await lerLidas();
  const k = `${iso}-${p}`;
  if (lida) s.add(k); else s.delete(k);
  AsyncStorage.setItem(CHAVE_LIDAS, JSON.stringify([...s].slice(-800))).catch(() => {});
  ouvintes.forEach((f) => f());
}
export function useLidas() {
  const [, setN] = useState(0);
  useEffect(() => {
    const f = () => setN((n) => n + 1);
    ouvintes.add(f);
    lerLidas().then(f);
    return () => { ouvintes.delete(f); };
  }, []);
  return (iso: string, p: Periodo) => !!lidas?.has(`${iso}-${p}`);
}
export const lidaHoje = (lida: (iso: string, p: Periodo) => boolean, p = periodoAgora()) => lida(hojeBrasilia(), p);

/* ---------- preferências de leitura ---------- */

export type ModoLeitura = "livro" | "rolagem";
const CHAVE_MODO = "devocional:modo";
export async function lerModo(): Promise<ModoLeitura> {
  try { return ((await AsyncStorage.getItem(CHAVE_MODO)) as ModoLeitura) || "rolagem"; } catch { return "rolagem"; }
}
export const gravarModo = (m: ModoLeitura) => AsyncStorage.setItem(CHAVE_MODO, m).catch(() => {});

/* ---------- lembretes (no próprio aparelho, sem servidor) ---------- */

export type Lembretes = { manha: string | null; noite: string | null };
const CHAVE_LEMBRETES = "devocional:lembretes";
export async function lerLembretes(): Promise<Lembretes> {
  try { return { manha: null, noite: null, ...(JSON.parse((await AsyncStorage.getItem(CHAVE_LEMBRETES)) ?? "{}") as Partial<Lembretes>) }; } catch { return { manha: null, noite: null }; }
}

/** Agenda (ou cancela) o lembrete diário de cada período. Horários "HH:MM". */
export async function definirLembretes(l: Lembretes) {
  await AsyncStorage.setItem(CHAVE_LEMBRETES, JSON.stringify(l)).catch(() => {});
  if (Platform.OS === "web") return;
  const agendados = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
  await Promise.all(agendados.filter((n) => (n.content.data as { tipo?: string } | undefined)?.tipo === "devocional").map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier).catch(() => {})));
  for (const p of ["manha", "noite"] as const) {
    const h = l[p];
    if (!h) continue;
    const [hour, minute] = h.split(":").map(Number);
    await Notifications.scheduleNotificationAsync({
      content: {
        title: p === "manha" ? "Manhã com Spurgeon" : "Noite com Spurgeon",
        body: p === "manha" ? "A meditação desta manhã está esperando por você." : "Termine o dia com a meditação desta noite.",
        data: { tipo: "devocional", tela: "devocional", periodo: p },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: hour ?? 6, minute: minute ?? 30, channelId: "avisos" },
    }).catch(() => {});
  }
}
