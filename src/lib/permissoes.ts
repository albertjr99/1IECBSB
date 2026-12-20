/**
 * Perfis de acesso ao painel e o que cada um pode usar.
 *
 * Vale nos dois lados: o menu mostra apagado (cinza, sem clique) o que o
 * perfil não acessa, e o servidor recusa qualquer chamada fora do perfil —
 * esconder o botão não basta.
 */
export type Papel = "admin" | "pastor" | "secretaria" | "comunicacao" | "ebd" | "editor";

/** Áreas do painel. "site" = todas as seções de edição do site. */
export type Area = "site" | "boletim" | "deliberacao" | "financas" | "agentes" | "alteracoes" | "usuarios" | "suporte" | "membros" | "escalas" | "secretaria" | "marca" | "atividades" | "gabinete" | "ebd" | "cortes";

export const PERMISSOES: Record<Papel, readonly Area[]> = {
  admin: ["site", "boletim", "deliberacao", "financas", "agentes", "alteracoes", "usuarios", "suporte", "membros", "escalas", "secretaria", "marca", "atividades", "gabinete", "ebd", "cortes"],
  pastor: ["boletim", "deliberacao", "alteracoes", "suporte", "membros", "escalas", "secretaria", "gabinete", "ebd", "cortes"],
  // a secretaria usa a área dela, a votação online e o suporte de TI
  secretaria: ["secretaria", "deliberacao", "suporte", "ebd"],
  // coordenação da Escola Bíblica Dominical: salas, alunos e chamada
  ebd: ["ebd", "suporte"],
  comunicacao: ["site", "agentes", "suporte", "cortes"],
  // perfil antigo ("Editor"): equivale à comunicação
  editor: ["site", "agentes", "suporte", "cortes"],
};

export const PAPEIS: { valor: Exclude<Papel, "editor">; rotulo: string; descricao: string }[] = [
  { valor: "admin", rotulo: "Administrador", descricao: "Acesso a tudo, inclusive usuários." },
  { valor: "pastor", rotulo: "Pastor", descricao: "Boletim, gabinete pastoral, EBD, Secretaria, membros do app, ministérios e escalas, deliberações, controle de alterações e suporte de TI." },
  { valor: "secretaria", rotulo: "Secretaria", descricao: "A área da Secretaria (membros, aniversariantes, certidões do Departamento Infantil e calendário da igreja), a EBD, a votação online e o suporte de TI." },
  { valor: "ebd", rotulo: "Coordenação da EBD", descricao: "A Escola Bíblica Dominical: salas, alunos, chamada de cada domingo, frequência e QR Codes das salas. E o suporte de TI." },
  { valor: "comunicacao", rotulo: "Comunicação", descricao: "Toda a edição do site, hinário, Agentes de IA e suporte de TI. Sem boletim, deliberações e controle de alterações." },
];

export function rotuloPapel(p: string) {
  return PAPEIS.find((x) => x.valor === p)?.rotulo ?? (p === "editor" ? "Comunicação" : p);
}

export function pode(papel: string | undefined, area: Area) {
  return Boolean(papel && (PERMISSOES[papel as Papel] ?? []).includes(area));
}

/** Área de cada item do menu do painel. */
export function areaDoItem(id: string): Area {
  // o menu faz parte da identidade da igreja: só a administração (cores e fontes são fixas)
  if (id === "menu") return "marca";
  if (["boletim", "deliberacao", "financas", "agentes", "alteracoes", "usuarios", "suporte", "membros", "escalas", "secretaria", "atividades", "gabinete", "ebd", "cortes"].includes(id)) return id as Area;
  return "site";
}

/** Primeira tela ao entrar: a primeira área que o perfil pode usar. */
export function telaInicial(papel: string | undefined) {
  if (papel === "secretaria") return "secretaria";
  if (papel === "ebd") return "ebd";
  if (papel === "pastor") return "gabinete"; // o gabinete é a ferramenta do dia a dia do pastor
  if (pode(papel, "site")) return "editar-site";
  if (pode(papel, "boletim")) return "boletim";
  if (pode(papel, "deliberacao")) return "deliberacao";
  return "alteracoes";
}
