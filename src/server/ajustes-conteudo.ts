/**
 * Ajustes pontuais no conteúdo do site, pedidos pela igreja e aplicados uma vez
 * pelo servidor (cada um com sua marca). Antes de mudar, guarda uma versão do
 * site, para poder voltar pelo painel (Versões).
 */
import type { Conteudo } from "@/lib/conteudo";

type Membro = { id: string; nome: string; cargo: string; foto: string; bio: string };

/** 26/12/2026: na diretoria, sai a Dca. Vera Nascimento e entra Kivo de Souza Pessoa (2º Tesoureiro). */
function trocarTesoureiro(c: Conteudo): boolean {
  const g = (c.lideranca?.grupos ?? []).find((x) => x.id === "diretoria");
  const i = g?.membros.findIndex((m: Membro) => /vera nascimento/i.test(m.nome)) ?? -1;
  if (!g || i < 0) return false;
  g.membros[i] = { ...g.membros[i]!, nome: "Kivo de Souza Pessoa", cargo: "2º Tesoureiro", foto: "/fotos/kivo-pessoa.jpg", bio: "" };
  return true;
}

export async function aplicarAjustesConteudo() {
  const { ler, gravar, criarVersao, registrar } = await import("./armazem");
  const MARCA = "ajuste:diretoria-kivo-2026-12";
  if (await ler(MARCA)) return;
  const { completarConteudo } = await import("@/lib/conteudo");
  const pub = completarConteudo(await ler("conteudo:publicado"));
  await criarVersao("Sistema", "Antes de trocar a 2ª tesouraria (Vera → Kivo)", pub);
  if (trocarTesoureiro(pub)) await gravar("conteudo:publicado", pub);
  // o rascunho aberto no painel também, para não voltar a Vera ao publicar
  const rasc = await ler<{ conteudo: unknown; em: string; autor: string }>("conteudo:rascunho");
  if (rasc) {
    const c = completarConteudo(rasc.conteudo);
    if (trocarTesoureiro(c)) await gravar("conteudo:rascunho", { ...rasc, conteudo: c });
  }
  await gravar(MARCA, new Date().toISOString());
  await registrar("Sistema", "Atualizou a diretoria no site", "2º Tesoureiro: Kivo de Souza Pessoa (no lugar da Dca. Vera Nascimento)");
}
