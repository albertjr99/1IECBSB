/** Sermão de domingo: o que o pastor prepara para a igreja acompanhar no app. */
export type PontoSermao = { id: string; texto: string; ref?: string };
export type Sermao = {
  /** yyyy-mm-dd: o domingo (o mesmo do boletim) */
  data: string;
  culto: string;
  titulo: string;
  pregador: string;
  /** "João 1.1-14", "Isaías 9.6"… */
  referencias: string[];
  esboco: PontoSermao[];
  /** esboço completo, no formato do documento do pastor (ver roteiro-sermao.ts) */
  roteiro?: string;
  /** aparece no app */
  mostrar: boolean;
  /** só a partir do dia do culto (o esboço não fica à vista antes) */
  soNoDia: boolean;
  atualizadoEm: string;
  atualizadoPor: string;
};

export const sermaoVisivel = (s: Sermao, hoje: string) => s.mostrar && !!s.titulo.trim() && (!s.soNoDia || hoje >= s.data);

/**
 * Pontos principais tirados do esboço completo (as seções e as aplicações),
 * para as versões do app que ainda não sabem mostrar o esboço completo.
 */
export async function pontosDoRoteiro(roteiro: string, base?: string): Promise<PontoSermao[]> {
  const { lerRoteiro, semAnotacoes, textoPuro } = await import("./roteiro-sermao");
  const livroCap = base?.match(/^(.+?\s\d{1,3})\./)?.[1];
  const out: PontoSermao[] = [];
  for (const b of lerRoteiro(semAnotacoes(roteiro))) {
    if (b.t === "secao") {
      const m = b.texto.match(/^(.*?)\s*\((?:vv?\.)\s*([\d–-]+)\)\s*$/);
      const texto = textoPuro(m ? m[1]! : b.texto);
      if (/^introdução$|^aplicações:?$/i.test(texto)) continue;
      out.push({ id: `r${out.length}`, texto: texto.slice(0, 160), ...(m && livroCap ? { ref: `${livroCap}.${m[2]}`.slice(0, 40) } : {}) });
    } else if (b.t === "num") out.push({ id: `r${out.length}`, texto: textoPuro(b.texto).slice(0, 160) });
  }
  return out.slice(0, 12);
}
