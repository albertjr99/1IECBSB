/** Sermão de domingo para o app (/api/m). */
import type { Sermao } from "@/lib/sermao";

const CHAVE = "sermoes";

/** App: os sermões que já podem ser vistos, do mais novo para o mais antigo. */
export async function appSermoes() {
  const { exigirMembro } = await import("./membros");
  const { ler } = await import("./armazem");
  const { diaBrasilia } = await import("@/lib/datas");
  const { sermaoVisivel } = await import("@/lib/sermao");
  await exigirMembro();
  const hoje = diaBrasilia();
  const todos = Object.values((await ler<Record<string, Sermao>>(CHAVE)) ?? {});
  return { sermoes: todos.filter((s) => sermaoVisivel(s, hoje)).sort((a, b) => b.data.localeCompare(a.data)).slice(0, 12).map(({ atualizadoPor: _p, mostrar: _m, soNoDia: _s, ...x }) => x) };
}
