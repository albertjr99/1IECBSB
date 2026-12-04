/** Visitas e pedidos de contato que chegam pela recepcionista do site. */

export type TipoVisita = "visita" | "contato";
export type SituacaoVisita = "nova" | "contatada" | "veio" | "nao-veio" | "arquivada";

export type Visita = {
  id: string;
  tipo: TipoVisita;
  nome: string;
  celular: string;
  email: string;
  /** yyyy-mm-dd do dia combinado, ou vazio ("ainda não sei") */
  data: string;
  /** "Culto Matutino · 9h" etc. */
  culto: string;
  pessoas: number;
  criancas: boolean;
  mensagem: string;
  situacao: SituacaoVisita;
  obs: string;
  criadoEm: string;
  atualizadoEm?: string;
  atualizadoPor?: string;
};

export const SITUACOES_VISITA: { valor: SituacaoVisita; rotulo: string }[] = [
  { valor: "nova", rotulo: "Nova" },
  { valor: "contatada", rotulo: "Contatada" },
  { valor: "veio", rotulo: "Veio à igreja" },
  { valor: "nao-veio", rotulo: "Não veio" },
  { valor: "arquivada", rotulo: "Arquivada" },
];

export const rotuloSituacaoVisita = (s: SituacaoVisita) => SITUACOES_VISITA.find((x) => x.valor === s)?.rotulo ?? s;
