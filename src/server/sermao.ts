/** Sermão de domingo para o app (/api/m). */
import type { Sermao } from "@/lib/sermao";

const CHAVE = "sermoes";

/**
 * Coloca uma vez os sermões enviados pelo pastor (sermoes-semente.ts). Se a data
 * já tiver um esboço completo salvo no painel, não mexe.
 */
export async function semearSermoes() {
  const { ler, gravar, registrar } = await import("./armazem");
  const { SERMOES_SEMENTE } = await import("@/lib/sermoes-semente");
  const feitos = (await ler<string[]>("sermoes:semeados")) ?? [];
  const novos = SERMOES_SEMENTE.filter((x) => !feitos.includes(x.data));
  if (!novos.length) return;
  const todos = (await ler<Record<string, Sermao>>(CHAVE)) ?? {};
  for (const x of novos) {
    if (!todos[x.data]?.roteiro?.trim()) todos[x.data] = { ...x, atualizadoEm: new Date().toISOString(), atualizadoPor: "Sistema" };
  }
  await gravar(CHAVE, todos);
  await gravar("sermoes:semeados", [...feitos, ...novos.map((x) => x.data)]);
  await registrar("Sistema", "Incluiu o sermão enviado pelo pastor", novos.map((x) => x.data).join(", "));
}

/** App: os sermões que já podem ser vistos, do mais novo para o mais antigo. */
export async function appSermoes() {
  const { exigirMembro } = await import("./membros");
  const { ler } = await import("./armazem");
  const { diaBrasilia } = await import("@/lib/datas");
  const { sermaoVisivel } = await import("@/lib/sermao");
  await exigirMembro();
  await semearSermoes().catch(() => {});
  const hoje = diaBrasilia();
  const todos = Object.values((await ler<Record<string, Sermao>>(CHAVE)) ?? {});
  const { semAnotacoes } = await import("@/lib/roteiro-sermao");
  const { pontosDoRoteiro } = await import("@/lib/sermao");
  const visiveis = todos.filter((s) => sermaoVisivel(s, hoje)).sort((a, b) => b.data.localeCompare(a.data)).slice(0, 12);
  const sermoes = await Promise.all(visiveis.map(async ({ atualizadoPor: _p, mostrar: _m, soNoDia: _s, roteiro, ...x }) => {
    if (!roteiro?.trim()) return x;
    // anotações do pregador ([[…]]) nunca saem do servidor; os pontos servem às versões antigas do app
    return { ...x, roteiro: semAnotacoes(roteiro), esboco: x.esboco.length ? x.esboco : await pontosDoRoteiro(roteiro, x.referencias[0]) };
  }));
  return { sermoes };
}
