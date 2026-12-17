/** Aviso de manutenção vindo do servidor: o app inteiro mostra uma tela própria. */
import { useSyncExternalStore } from "react";

export type Manutencao = { titulo: string; texto: string };
let atual: Manutencao | null = null;
const ouvintes = new Set<() => void>();

export function definirManutencao(m: Manutencao | null) {
  if ((m?.texto ?? null) === (atual?.texto ?? null)) return;
  atual = m;
  ouvintes.forEach((f) => f());
}
export const useManutencao = () => useSyncExternalStore((f) => { ouvintes.add(f); return () => ouvintes.delete(f); }, () => atual, () => atual);
