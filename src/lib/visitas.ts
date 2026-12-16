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
  /** pedido de atendimento: com quem, de que forma e sobre o quê */
  para?: string;
  forma?: string;
  assunto?: string;
  /** de onde veio: o chat da recepção ou o formulário da página Contato */
  origem?: "recepcao" | "contato" | "qr";
  /** cartão do visitante (QR no culto): é a primeira vez na igreja? */
  primeiraVez?: boolean;
  /** pediu oração / quer receber mensagem da igreja */
  oracao?: boolean;
  querMensagem?: boolean;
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

/** Com quem a pessoa quer falar (pedido de atendimento). */
export const DESTINOS_ATENDIMENTO = ["Pastor", "Secretaria", "Diretoria da igreja", "Tesouraria", "Liderança de um ministério", "Qualquer pessoa da igreja"] as const;
/** Como prefere ser atendida. */
export const FORMAS_ATENDIMENTO = ["Presencialmente, na igreja", "Por ligação", "Por mensagem (WhatsApp/SMS)", "Por e-mail"] as const;
/** Assuntos do formulário de contato. */
export const ASSUNTOS_ATENDIMENTO = ["Quero conhecer a igreja", "Pedido de oração", "Aconselhamento pastoral", "Batismo / membresia", "Casamento ou cerimônia", "Assunto administrativo", "Outro assunto"] as const;
