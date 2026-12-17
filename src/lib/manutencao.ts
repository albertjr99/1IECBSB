/**
 * Modo de manutenção: o site mostra uma página de aviso e a API do app responde
 * com a mesma mensagem (o app mostra uma tela própria). Para desligar, troque
 * `ativa` para false e publique.
 */
export const MANUTENCAO = {
  ativa: false,
  titulo: "Estamos em ajustes",
  texto: "Desculpe o transtorno. Voltamos em breve.",
};
export const mensagemManutencao = () => `${MANUTENCAO.titulo}. ${MANUTENCAO.texto}`;
