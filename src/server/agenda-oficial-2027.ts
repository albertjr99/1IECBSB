/**
 * Calendário 2027 – Compromissos Gerais, entregue pelo pastor (planilha
 * "Calendário 2027 Compromissos Gerais.xlsm"). Entra uma vez no calendário da
 * Secretaria no lugar dos compromissos fictícios; depois disso a secretaria
 * edita pelo painel normalmente.
 *
 * `data` é o dia da programação na igreja; `dataOficial`, a data comemorativa
 * quando ela é outra.
 */
import type { Agenda, EventoAgenda } from "@/lib/secretaria";

export const VERSAO_AGENDA_OFICIAL = "2027-v1";

type Linha = Omit<EventoAgenda, "id" | "oficial">;
const L = (x: Linha) => x;

const LINHAS: Linha[] = [
  L({ data: "2027-03-28", titulo: "Páscoa", categoria: "Universal", tipo: "magna", bloqueia: true, responsavel: "Coral IECB e oficiais", acao: "Coral, participação das crianças e Ceia do Senhor pela manhã", situacao: "A definir" }),
  L({ data: "2027-04-22", dataFim: "2027-04-29", titulo: "Missão – La Fuente del Peregrino", categoria: "Local", tipo: "igreja", responsavel: "Pr. Hilário José", apoio: "Pb. Jorge Bonacorso", acao: "Trabalhar durante uma semana na Fonte do Peregrino", situacao: "Em planejamento" }),
  L({ data: "2027-05-09", titulo: "Dia das Mães", categoria: "Universal", tipo: "magna", responsavel: "UHEC", apoio: "Liderança da UHEC", acao: "Promover homenagem às mães", situacao: "A definir" }),
  L({ data: "2027-05-10", titulo: "Dia do Missionário Congregacional", categoria: "Denominacional", tipo: "magna", responsavel: "Pastores", situacao: "A definir" }),
  L({ data: "2027-05-15", titulo: "Encontro Teológico AIECCO", categoria: "Associação", tipo: "conferencia", local: "Igreja Cidade Satélite", responsavel: "AIECCO", apoio: "AIECCO", acao: "Evento promovido pela Associação na Igreja Cidade Satélite", situacao: "Em planejamento" }),
  L({ data: "2027-06-13", dataOficial: "2027-06-12", titulo: "Dia do Oficial Congregacional", categoria: "Denominacional", tipo: "magna", responsavel: "Pastores", apoio: "Pr. Hilário José", acao: "Presentear todos os oficiais da igreja", situacao: "Em planejamento", obs: "O Pr. Hilário José irá comprar os presentes dos oficiais da igreja." }),
  L({ data: "2027-06-12", titulo: "Dia dos Namorados", categoria: "Universal", tipo: "magna", responsavel: "Ministério de Casais (Ivo e Gleice)", apoio: "UMEC", acao: "Jantar temático para os casais da igreja", situacao: "Em planejamento" }),
  L({ data: "2027-07-11", titulo: "Dia da Mulher Congregacional", categoria: "Denominacional", tipo: "magna", responsavel: "UAF", apoio: "UAF", acao: "Presentear todas as mulheres da igreja", situacao: "Em planejamento" }),
  L({ data: "2027-07-11", titulo: "Dia de Missões Congregacionais", categoria: "Denominacional", tipo: "magna", responsavel: "Escola Dominical", apoio: "Professores da ED", acao: "Promover classe conjunta para trabalhar o tema", situacao: "Em planejamento" }),
  L({ data: "2027-07-17", dataFim: "2027-07-25", titulo: "Projeto Nilson Braga", categoria: "Denominacional", tipo: "magna", responsavel: "DEM", apoio: "DEM", acao: "Trabalhar durante uma semana no PNB 2027", situacao: "Em planejamento" }),
  L({ data: "2027-07-25", dataOficial: "2027-07-26", titulo: "Dia dos Avós", categoria: "Universal", tipo: "magna", responsavel: "Departamento Infantil", apoio: "Professores da ED", acao: "Promover uma breve homenagem aos avós", situacao: "Em planejamento" }),
  L({ data: "2027-07-25", dataOficial: "2027-07-28", titulo: "Aniversário do Pr. Aluizio Lourenço", categoria: "Local", tipo: "igreja", responsavel: "Oficiais", apoio: "Diaconisas", acao: "Presentear o pastor no culto noturno", situacao: "Em planejamento", obs: "As diaconisas irão comprar o presente para o pastor e, dentro das possibilidades, promover um bolo para comemorar com a igreja no culto noturno. O oficial mais antigo presenteia o pastor durante o culto." }),
  L({ data: "2027-08-08", titulo: "Dia dos Pais", categoria: "Universal", tipo: "magna", responsavel: "UAF", apoio: "Liderança da UAF", acao: "Promover homenagem aos pais", situacao: "Em planejamento" }),
  L({ data: "2027-08-22", dataOficial: "2027-08-24", titulo: "Aniversário do Pr. Hilário José", categoria: "Local", tipo: "igreja", responsavel: "Oficiais", apoio: "Diaconisas", acao: "Presentear o pastor no culto noturno", situacao: "Em planejamento", obs: "As diaconisas irão comprar o presente para o pastor e, dentro das possibilidades, promover um bolo para comemorar com a igreja no culto noturno. O oficial mais antigo presenteia o pastor durante o culto." }),
  L({ data: "2027-08-27", dataOficial: "2027-08-19", titulo: "Aniversário da Denominação no Brasil", categoria: "Denominacional", tipo: "magna", local: "Congregação em Itaipu – GO", responsavel: "Associação AIECCO", apoio: "AIECCO", acao: "Evento promovido pela Associação na congregação em Itaipu (GO)", situacao: "Em planejamento" }),
  L({ data: "2027-09-05", titulo: "Dia de Vocações", categoria: "Denominacional", tipo: "magna", situacao: "Em planejamento" }),
  L({ data: "2027-09-19", dataOficial: "2027-09-15", titulo: "Dia da Esposa do Pastor Congregacional", categoria: "Denominacional", tipo: "magna", responsavel: "Oficiais", apoio: "Diaconisas", acao: "Presentear as esposas dos pastores locais no culto da noite", situacao: "Em planejamento", obs: "As diaconisas irão comprar os presentes das esposas. Pedir o devido ressarcimento à tesouraria da igreja." }),
  L({ data: "2027-09-19", dataOficial: "2027-09-21", titulo: "Dia da Escola Bíblica Dominical (ED)", categoria: "Denominacional", tipo: "magna", responsavel: "Escola Dominical", apoio: "Diretoria da ED", acao: "Promover programação especial durante a Escola Dominical", situacao: "Em planejamento" }),
  L({ data: "2027-10-03", dataOficial: "2027-10-02", titulo: "Dia do Pastor Congregacional", categoria: "Denominacional", tipo: "magna", responsavel: "Presbíteros", apoio: "Pb. Jorge Bonacorso", acao: "Presentear os pastores locais no culto noturno", situacao: "A definir", obs: "O Pb. Jorge Bonacorso irá comprar a lembrança dos pastores." }),
  L({ data: "2027-10-12", titulo: "Dia das Crianças", categoria: "Universal", tipo: "magna", responsavel: "Departamento Infantil", apoio: "Professores", situacao: "A definir" }),
  L({ data: "2027-10-20", titulo: "Dia da Revista Vida Cristã", categoria: "Denominacional", tipo: "magna", situacao: "A definir" }),
  L({ data: "2027-10-31", titulo: "Dia da Reforma Protestante", categoria: "Cristã geral", tipo: "magna", situacao: "A definir" }),
  L({ data: "2027-11-14", titulo: "Dia de Missões Mundiais", categoria: "Denominacional", tipo: "magna", situacao: "A definir" }),
  L({ data: "2027-11-23", titulo: "Dia do Jovem Congregacional / Mocidade", categoria: "Denominacional", tipo: "magna", situacao: "A definir" }),
  L({ data: "2027-11-27", titulo: "Dia do Homem Congregacional / Encerramento das atividades da AIECCO", categoria: "Denominacional", tipo: "magna", responsavel: "AIECCO", apoio: "AIECCO", acao: "Evento promovido pela Associação do Centro-Oeste", situacao: "A definir" }),
  L({ data: "2027-12-04", dataFim: "2027-12-05", titulo: "Aniversário da Igreja", categoria: "Igreja local", tipo: "igreja", bloqueia: true, responsavel: "Pr. Hilário José", apoio: "Departamentos", acao: "Organizar toda a programação", situacao: "Em planejamento" }),
  L({ data: "2027-12-12", titulo: "Dia da Bíblia", categoria: "Cristã geral", tipo: "magna", responsavel: "Escola Dominical", apoio: "Professores", acao: "Promover programação sobre o tema", situacao: "A definir" }),
  L({ data: "2027-12-26", titulo: "Cantata de Natal", categoria: "Cristã geral", tipo: "magna", bloqueia: true, responsavel: "Equipe pastoral", apoio: "Coral 2027", acao: "Organizar toda a programação", situacao: "A definir" }),
  L({ data: "2027-12-31", titulo: "Culto da Virada", categoria: "Cristã geral", tipo: "magna", bloqueia: true, responsavel: "Equipe pastoral", apoio: "Departamentos", acao: "Organizar toda a programação", situacao: "Em planejamento" }),
];

export const EVENTOS_OFICIAIS_2027: EventoAgenda[] = LINHAS.map((l, i) => ({ id: `of27-${String(i + 1).padStart(2, "0")}`, oficial: true, ...l }));

/**
 * Troca os compromissos fictícios do pastor pelos oficiais. Mantém o que a
 * secretaria incluiu à mão e os eventos de pedidos aprovados.
 */
export function aplicarAgendaOficial(a: Agenda): Agenda {
  const ids = new Set(EVENTOS_OFICIAIS_2027.map((e) => e.id));
  const manter = a.eventos.filter((e) => !ids.has(e.id) && !(e.exemplo && !e.pedidoId));
  return { ...a, eventos: [...manter, ...EVENTOS_OFICIAIS_2027.map((e) => ({ ...e }))] };
}
