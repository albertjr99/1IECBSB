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
  /** aparece no app */
  mostrar: boolean;
  /** só a partir do dia do culto (o esboço não fica à vista antes) */
  soNoDia: boolean;
  atualizadoEm: string;
  atualizadoPor: string;
};

export const sermaoVisivel = (s: Sermao, hoje: string) => s.mostrar && !!s.titulo.trim() && (!s.soNoDia || hoje >= s.data);
