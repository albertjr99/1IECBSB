/**
 * Aprovação de cadastros pelo app: quem a administração escolher (Painel ›
 * Membros do app › Aprovação pelo app) recebe um aviso a cada novo cadastro e
 * aprova ou recusa pelo próprio celular.
 */
import { ler, gravar, registrar } from "./armazem";
import type { Membro } from "@/lib/membros";

const CHAVE = "app:aprovadores";

export async function lerAprovadores(): Promise<string[]> { return (await ler<string[]>(CHAVE)) ?? []; }
export async function gravarAprovadores(ids: string[]) { await gravar(CHAVE, [...new Set(ids)].slice(0, 12)); }
export async function ehAprovador(id: string) { return (await lerAprovadores()).includes(id); }

export async function avisarNovoCadastro(m: Pick<Membro, "id" | "nome">) {
  const ids = await lerAprovadores();
  if (!ids.length) return;
  const { enviarPush } = await import("./push");
  await enviarPush(ids, { titulo: "Novo cadastro no app", texto: `${m.nome} pediu acesso ao aplicativo. Toque para aprovar.`, dados: { tela: "cadastros" } });
}

/** Avisa no celular quem estava esperando a aprovação (o aparelho fica guardado desde a tela de espera). */
export async function avisarAprovado(id: string) {
  const { enviarPush } = await import("./push");
  await enviarPush([id], { titulo: "Cadastro aprovado!", texto: "Seu acesso ao aplicativo da igreja foi liberado. Toque para entrar.", dados: { tela: "inicio" } }).catch(() => null);
}

export type CadastroPendente = { id: string; nome: string; celular: string; email: string; nascimento: string; criadoEm: string };

export async function listarPendentes(): Promise<CadastroPendente[]> {
  const { lerMembros } = await import("./membros");
  return (await lerMembros()).filter((m) => m.situacao === "pendente")
    .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))
    .map((m) => ({ id: m.id, nome: m.nome, celular: m.celular, email: m.email, nascimento: m.nascimento, criadoEm: m.criadoEm }));
}

/** Avisa, com respeito, quem teve o pedido de acesso recusado (antes de o pedido ser apagado). */
export async function avisarRecusado(id: string) {
  const { enviarPush } = await import("./push");
  await enviarPush([id], { titulo: "Pedido de acesso ao app", texto: "Não foi possível liberar o seu acesso ao aplicativo da igreja por enquanto. Se quiser, fale com a secretaria da igreja.", dados: { tela: "inicio" } }, { pendentes: true }).catch(() => null);
}

/** Aprova (vira ativo) ou recusa (o pedido é apagado) um cadastro pendente. */
export async function decidirCadastro(id: string, aprovar: boolean, quem: string) {
  const { lerMembros, gravarMembros } = await import("./membros");
  const l = await lerMembros();
  const m = l.find((x) => x.id === id);
  if (!m) throw new Error("Este cadastro não existe mais.");
  if (m.situacao !== "pendente") throw new Error(m.situacao === "ativo" ? `${m.nome} já foi aprovado(a).` : "Este cadastro já foi resolvido.");
  if (aprovar) {
    m.situacao = "ativo"; m.aprovadoEm = new Date().toISOString(); m.aprovadoPor = quem;
    await gravarMembros(l);
    await registrar(quem, "Aprovou cadastro pelo app", m.nome);
    await avisarAprovado(m.id);
  } else {
    await avisarRecusado(m.id);
    await gravarMembros(l.filter((x) => x.id !== id));
    await registrar(quem, "Recusou cadastro pelo app", m.nome);
  }
  return { nome: m.nome };
}
