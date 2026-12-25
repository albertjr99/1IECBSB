/**
 * "Dia e Noite com Spurgeon": meditações diárias (manhã e noite) de C. H. Spurgeon,
 * Morning and Evening (domínio público, texto da CCEL), em tradução própria da igreja.
 * Um arquivo por mês em src/data/devocional/MM.json; o app baixa o mês e guarda.
 */
export type Meditacao = {
  id: string; mes: number; dia: number; periodo: "manha" | "noite";
  versiculo: string; ref: string; paragrafos: string[];
};

const MESES = import.meta.glob<{ default: Meditacao[] }>("../data/devocional/*.json");

export const CREDITO = "C. H. Spurgeon · Tradução: 1ª IEC Brasília";

export async function mesDevocional(mes: number): Promise<{ mes: number; meditacoes: Meditacao[]; credito: string }> {
  const m = Math.trunc(Number(mes));
  if (!(m >= 1 && m <= 12)) throw new Error("Mês inválido.");
  const carregar = MESES[`../data/devocional/${String(m).padStart(2, "0")}.json`];
  const meditacoes = carregar ? (await carregar()).default : [];
  return { mes: m, meditacoes, credito: CREDITO };
}
