/**
 * Esboço completo do sermão, no formato que o pastor escreve (o mesmo do
 * documento que ele manda): seções, tópicos com parágrafos, transições e
 * aplicações numeradas. É texto simples, uma linha por bloco:
 *
 *   ## INTRODUÇÃO              seção (I., II., APLICAÇÕES…)
 *   - texto                    tópico (●)
 *     texto                    (recuado) outro parágrafo do mesmo tópico
 *   1. texto                   aplicação numerada
 *   > texto                    transição
 *   texto                      parágrafo solto
 *   **negrito**                destaque dentro do texto
 *   [[anotação]]               anotação do pregador: só no painel, o app não mostra
 *
 * Mantenha este arquivo igual ao de aplicativo/src/lib/roteiro-sermao.ts.
 */
export type BlocoRoteiro =
  | { t: "secao"; texto: string }
  | { t: "item"; partes: string[] }
  | { t: "num"; n: string; texto: string }
  | { t: "trans"; texto: string }
  | { t: "par"; texto: string };

const NOTA = /\[\[[\s\S]*?\]\]/g;

/** Tira as anotações do pregador ([[…]]) e o que ficar vazio por causa delas. */
export function semAnotacoes(roteiro: string) {
  return roteiro
    .replace(NOTA, "")
    .split("\n")
    .map((l) => l.replace(/[ \t]+$/, "").replace(/(\S)[ \t]{2,}/g, "$1 ").replace(/\s+([.,;:!?])/g, "$1"))
    .filter((l) => !/^\s*(?:-|>|\d+\.|##)?\s*[.,;:]?\s*$/.test(l) || l.trim() === "")
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Lê o texto e devolve os blocos, na ordem. */
export function lerRoteiro(roteiro: string): BlocoRoteiro[] {
  const out: BlocoRoteiro[] = [];
  for (const bruta of roteiro.replace(/\r/g, "").split("\n")) {
    if (!bruta.trim()) continue;
    const recuo = /^(\s{2,}|\t)/.test(bruta);
    const l = bruta.trim();
    let m: RegExpMatchArray | null;
    if ((m = l.match(/^#{1,3}\s+(.+)$/))) out.push({ t: "secao", texto: m[1]!.trim() });
    else if ((m = l.match(/^[-•●*]\s+(.+)$/))) out.push({ t: "item", partes: [m[1]!.trim()] });
    else if ((m = l.match(/^(\d{1,2})[.)]\s+(.+)$/))) out.push({ t: "num", n: m[1]!, texto: m[2]!.trim() });
    else if ((m = l.match(/^>\s*(.+)$/))) out.push({ t: "trans", texto: m[1]!.replace(/^\*{0,2}transição:?\*{0,2}:?\s*/i, "").trim() });
    else {
      const ult = out[out.length - 1];
      if (recuo && ult?.t === "item") ult.partes.push(l);
      else out.push({ t: "par", texto: l });
    }
  }
  return out;
}

/** Divide um texto em trechos normais e em **negrito**. */
export function trechos(texto: string): { texto: string; negrito: boolean }[] {
  return texto.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((p) =>
    p.startsWith("**") && p.endsWith("**") && p.length > 4 ? { texto: p.slice(2, -2), negrito: true } : { texto: p, negrito: false });
}

/** Texto sem as marcas de formatação (para resumos). */
export const textoPuro = (t: string) => t.replace(/\*\*/g, "").replace(NOTA, "").replace(/\s{2,}/g, " ").trim();
