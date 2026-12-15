/**
 * Tour do aplicativo: abre sozinho no primeiro acesso (e uma vez para quem já
 * usava o app, como novidade) e sempre que a pessoa pedir em Mais › Conhecer o app.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";

export type ModoTour = "primeiro" | "novidade" | "manual";

// fora do prefixo "c:" do cache: sair da conta não faz o tour voltar sozinho
const CHAVE = "tour:visto:v1";
const ouvintes = new Set<(m: ModoTour) => void>();

export function abrirTour(modo: ModoTour = "manual") { ouvintes.forEach((f) => f(modo)); }
export function aoAbrirTour(f: (m: ModoTour) => void) { ouvintes.add(f); return () => { ouvintes.delete(f); }; }

export async function tourVisto() {
  try { return !!(await AsyncStorage.getItem(CHAVE)); } catch { return true; }
}
export async function marcarTourVisto() {
  try { await AsyncStorage.setItem(CHAVE, new Date().toISOString()); } catch { /* segue */ }
}
