/**
 * "Esqueci a senha" no app: a pessoa confirma o celular, a data de nascimento
 * e responde "Quem é pastor na sua igreja?" (um pastor de verdade entre nomes
 * inventados). Acertando tudo, recebe uma senha provisória e, ao entrar, cria
 * uma nova. Erros não dizem qual dado falhou, e há limite de tentativas.
 */
import { randomInt } from "node:crypto";

const FALSOS = [
  "Pr. Marcos Vieira", "Pr. Ricardo Albuquerque", "Pr. Fernando Teixeira", "Pr. Eduardo Moraes", "Pr. Sérgio Cavalcanti",
  "Pr. Rogério Matos", "Pr. Leandro Siqueira", "Pr. Gustavo Rezende", "Pr. Otávio Brandão", "Pr. Júlio Fontes", "Pr. Renato Peixoto", "Pr. Cláudio Barreto",
];
const normal = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/^(pr|pra|pastor|pastora)\.?\s+/, "").replace(/\s+/g, " ").trim();
const soDigitos = (t: string) => (t ?? "").replace(/\D/g, "");

async function nomesDosPastores() {
  const { lerPastoresGabinete } = await import("./gabinete");
  return (await lerPastoresGabinete()).map((p) => (/^pr/i.test(p.nome) ? p.nome : `Pr. ${p.nome}`));
}

/** A pergunta-chave: um pastor da igreja e três nomes inventados, em ordem aleatória. */
export async function perguntaRecuperacao() {
  const reais = await nomesDosPastores();
  const certo = reais[randomInt(reais.length)] ?? "Pr. Aluízio";
  const bloqueados = new Set(reais.map(normal));
  const falsos = [...FALSOS].filter((f) => !bloqueados.has(normal(f))).sort(() => randomInt(3) - 1).slice(0, 3);
  const opcoes = [certo, ...falsos];
  for (let i = opcoes.length - 1; i > 0; i--) { const j = randomInt(i + 1); [opcoes[i], opcoes[j]] = [opcoes[j]!, opcoes[i]!]; }
  return { pergunta: "Quem é pastor na sua igreja?", opcoes };
}

const tentativas = new Map<string, { n: number; desde: number }>();
const JANELA = 60 * 60_000;
function contar(chave: string, limite: number) {
  const agora = Date.now();
  const t = tentativas.get(chave);
  if (!t || agora - t.desde > JANELA) { tentativas.set(chave, { n: 1, desde: agora }); return true; }
  t.n++;
  return t.n <= limite;
}

export async function recuperarSenha(d: { celular: string; nascimento: string; pastor: string }, origem: string) {
  const cel = soDigitos(d.celular);
  if (cel.length < 10 || !/^\d{4}-\d{2}-\d{2}$/.test(d.nascimento ?? "") || !d.pastor) throw new Error("Preencha o celular, a data de nascimento e responda a pergunta.");
  if (!contar(`cel:${cel.slice(-8)}`, 5) || !contar(`ip:${origem}`, 15)) throw new Error("Muitas tentativas. Espere uma hora e tente de novo, ou peça à secretaria uma senha provisória.");
  const { lerMembros, gravarMembros } = await import("./membros");
  const { gerarHash } = await import("./auth");
  const { registrar } = await import("./armazem");
  const pastorOk = (await nomesDosPastores()).some((p) => normal(p) === normal(d.pastor));
  const l = await lerMembros();
  const achados = l.filter((m) => m.situacao !== "inativo" && soDigitos(m.celular ?? "").length >= 10 && soDigitos(m.celular).slice(-8) === cel.slice(-8) && soDigitos(m.celular).slice(0, 2) === cel.slice(0, 2));
  const m = achados.find((x) => x.nascimento === d.nascimento);
  if (!m || !pastorOk) {
    await registrar(m?.nome ?? `Celular final ${cel.slice(-4)}`, "[app] Tentou recuperar a senha sem sucesso", m ? "Resposta da pergunta-chave errada" : "Celular e data de nascimento não conferem", undefined).catch(() => {});
    throw new Error("Não conseguimos confirmar os seus dados. Confira o celular, a data de nascimento e a resposta.");
  }
  if (m.situacao === "pendente") throw new Error("Seu cadastro ainda está aguardando a aprovação da secretaria.");
  const palavras = ["Monte", "Cruz", "Graca", "Rocha", "Farol", "Aurora", "Sinai", "Jordao", "Oliveira", "Videira"];
  const senha = `${palavras[randomInt(palavras.length)]}-${String(randomInt(1_000_000)).padStart(6, "0")}`;
  m.hash = gerarHash(senha);
  m.trocarSenha = true;
  await gravarMembros(l);
  await registrar(m.nome, "[app] Recuperou a senha (senha provisória)", `celular final ${cel.slice(-4)} · ${origem}`).catch(() => {});
  return { senha, nome: m.nome.split(" ")[0], login: m.celular };
}
