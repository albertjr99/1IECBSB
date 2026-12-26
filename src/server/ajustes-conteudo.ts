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
  g.membros[i] = { ...g.membros[i]!, nome: "Kivo de Souza Pessoa", cargo: "2º Tesoureiro", foto: "/fotos/kivo-souza-pessoa-2.jpg", bio: "" };
  return true;
}

/** 26/12/2026 (2): fotos novas do Pb. Ricardo e do Kivo. */
function fotosDiretoria(c: Conteudo): boolean {
  const g = (c.lideranca?.grupos ?? []).find((x) => x.id === "diretoria");
  if (!g) return false;
  let mudou = false;
  for (const m of g.membros as Membro[]) {
    if (/ricardo rog/i.test(m.nome)) { m.foto = "/fotos/pb-ricardo-santos.jpg"; mudou = true; }
    if (/^kivo/i.test(m.nome)) { m.foto = "/fotos/kivo-souza-pessoa-2.jpg"; mudou = true; }
  }
  return mudou;
}

/** Aplica um ajuste uma única vez: guarda versão, muda publicado e rascunho, registra. */
async function umaVez(marca: string, resumo: string, detalhe: string, ajuste: (c: Conteudo) => boolean) {
  const { ler, gravar, criarVersao, registrar } = await import("./armazem");
  if (await ler(marca)) return;
  const { completarConteudo } = await import("@/lib/conteudo");
  const pub = completarConteudo(await ler("conteudo:publicado"));
  await criarVersao("Sistema", `Antes de: ${resumo}`, pub);
  if (ajuste(pub)) await gravar("conteudo:publicado", pub);
  const rasc = await ler<{ conteudo: unknown; em: string; autor: string }>("conteudo:rascunho");
  if (rasc) { const c = completarConteudo(rasc.conteudo); if (ajuste(c)) await gravar("conteudo:rascunho", { ...rasc, conteudo: c }); }
  await gravar(marca, new Date().toISOString());
  await registrar("Sistema", resumo, detalhe);
}

/** 26/12/2026 (3): foto do Cristian Caixeta Fernandes (1º Tesoureiro). */
function fotoCristian(c: Conteudo): boolean {
  const g = (c.lideranca?.grupos ?? []).find((x) => x.id === "diretoria");
  const m = (g?.membros as Membro[] | undefined)?.find((x) => /cristian caixeta/i.test(x.nome));
  if (!m) return false;
  m.foto = "/fotos/cristian-caixeta-fernandes-2.jpg";
  return true;
}

export async function aplicarAjustesConteudo() {
  await aplicarTesoureiro();
  await umaVez("ajuste:fotos-diretoria-2026-12", "Atualizou fotos da diretoria no site", "Pb. Ricardo Rogério D. Santos e Kivo de Souza Pessoa", fotosDiretoria);
  await umaVez("ajuste:foto-cristian-2026-12", "Atualizou a foto do Cristian no site", "1º Tesoureiro: Cristian Caixeta Fernandes", fotoCristian);
  await umaVez("ajuste:foto-cristian-2-2026-12", "Atualizou a foto do Cristian no site", "Foto nova, com ombros", fotoCristian);
  await umaVez("ajuste:foto-kivo-2-2026-12", "Atualizou a foto do Kivo no site", "Foto com ombros, sem a mão", fotosDiretoria);
}

async function aplicarTesoureiro() {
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
