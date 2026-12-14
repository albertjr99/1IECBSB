/**
 * Sobras dos antigos dados de exemplo (pessoas, ministérios, escalas, fichas,
 * certidões e agenda marcados com `exemplo: true`). Criar exemplos não existe
 * mais: a igreja já usa o sistema com pessoas reais. Isto só apaga o que tiver
 * ficado para trás, uma vez.
 */
import { gravar, ler } from "./armazem";
import { gravarMembros, lerMembros } from "./membros";
import { gravarEscalas, gravarIndisponibilidades, gravarMinisterios, gravarSeries, lerEscalas, lerIndisponibilidades, lerMinisterios, lerSeries } from "./escalas";
import { ANO_AGENDA, apagarArquivoCertidao, gravarAgenda, gravarCertidoes, gravarFichas, lerAgenda, lerCertidoes, lerFichas } from "./secretaria";
import { exigeCertidao } from "@/lib/secretaria";

const CHAVE_CRIADOS = "secretaria:exemplo:criados";
const MARCA = "exemplos-removidos-2026-12-14";

export async function removerExemplos() {
  const membros = await lerMembros();
  const fict = new Set(membros.filter((m) => m.exemplo).map((m) => m.id));
  await gravarMembros(membros.filter((m) => !m.exemplo));
  const ms = (await lerMinisterios()).filter((m) => !m.exemplo);
  for (const m of ms) m.membros = m.membros.filter((p) => !fict.has(p.membroId));
  await gravarMinisterios(ms);
  const ok = new Set(ms.map((m) => m.id));
  const seriesEx = new Set((await lerSeries()).filter((s) => s.exemplo).map((s) => s.id));
  await gravarEscalas((await lerEscalas()).filter((e) => !e.exemplo && ok.has(e.ministerioId) && !(e.serieId && seriesEx.has(e.serieId))).map((e) => ({ ...e, vagas: e.vagas.map((v) => (v.membroId && fict.has(v.membroId) ? { ...v, membroId: undefined, resposta: "pendente" as const } : v)) })));
  await gravarSeries((await lerSeries()).filter((s) => !s.exemplo && ok.has(s.ministerioId)));
  await gravarIndisponibilidades((await lerIndisponibilidades()).filter((i) => !i.exemplo && !fict.has(i.membroId)));
  // fichas e certidões de quem saiu também saem
  const { lerFichas, gravarFichas, lerCertidoes, gravarCertidoes, apagarArquivoCertidao } = await import("./secretaria");
  await gravarFichas((await lerFichas()).filter((f) => !fict.has(f.membroId)));
  const certs = await lerCertidoes();
  for (const c of certs.filter((x) => fict.has(x.membroId))) await apagarArquivoCertidao(c.id);
  await gravarCertidoes(certs.filter((c) => !fict.has(c.membroId)));
  return { pessoas: fict.size };
}

export async function removerExemplosSecretaria() {
  const criados = (await ler<{ membros: string[]; ministerios: string[] }>(CHAVE_CRIADOS)) ?? { membros: [], ministerios: [] };
  const fichas = await lerFichas();
  const n = fichas.filter((f) => f.exemplo).length;
  await gravarFichas(fichas.filter((f) => !f.exemplo));
  const certs = await lerCertidoes();
  for (const c of certs.filter((x) => x.exemplo)) await apagarArquivoCertidao(c.id);
  await gravarCertidoes(certs.filter((c) => !c.exemplo));
  const a = await lerAgenda(ANO_AGENDA);
  a.eventos = a.eventos.filter((e) => !e.exemplo);
  a.pedidos = a.pedidos.filter((p) => !p.exemplo);
  await gravarAgenda(a);
  const fora = new Set(criados.membros);
  if (fora.size) await gravarMembros((await lerMembros()).filter((m) => !fora.has(m.id)));
  const ms = (await lerMinisterios()).filter((m) => !criados.ministerios.includes(m.id));
  for (const m of ms) if (exigeCertidao(m) || fora.size) m.membros = m.membros.filter((x) => !fora.has(x.membroId));
  await gravarMinisterios(ms);
  await gravar(CHAVE_CRIADOS, { membros: [], ministerios: [] });
  return { pessoas: n };
}

/** Uma vez: tira qualquer dado de exemplo que tenha sobrado. */
export async function removerSobrasDeExemplo() {
  if (await ler<string>(MARCA)) return;
  await gravar(MARCA, new Date().toISOString());
  await removerExemplos();
  await removerExemplosSecretaria();
}
