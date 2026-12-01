/**
 * Dados de exemplo da Secretaria: 100 pessoas fictícias com ficha completa,
 * certidões do Departamento Infantil (em dia, vencendo, vencidas e faltando),
 * a agenda do pastor para o próximo ano e pedidos dos departamentos.
 *
 * Tudo marcado com `exemplo: true`. Telefones na faixa (61) 90000-xxxx e
 * e-mails em example.com (domínio reservado): ninguém de verdade recebe nada.
 * CPFs com dígito verificador propositalmente inválido.
 */
import { gravar, ler } from "./armazem";
import { gravarMembros, lerMembros, novoId } from "./membros";
import { gravarMinisterios, lerMinisterios } from "./escalas";
import {
  ANO_AGENDA, apagarArquivoCertidao, gravarAgenda, gravarArquivoCertidao, gravarCertidoes, gravarFichas, lerAgenda, lerCertidoes, lerFichas,
} from "./secretaria";
import { MODELOS_MINISTERIO, type MinisterioApp } from "@/lib/escalas";
import { PREFS_PADRAO, type Membro } from "@/lib/membros";
import { diaBrasilia } from "@/lib/datas";
import {
  INTERESSES, enesimo, exigeCertidao, pascoa, somarDias,
  type Certidao, type Escolaridade, type EstadoCivil, type EventoAgenda, type Ficha, type Oficio, type PedidoAgenda, type Sexo, type TipoAdmissao, type TipoEvento, type Vinculo,
} from "@/lib/secretaria";

const TOTAL = 100;
const CHAVE_CRIADOS = "secretaria:exemplo:criados";

// ─── sorteio com semente (sempre o mesmo resultado) ─────────────────────────

function sorteador(semente: number) {
  let s = semente >>> 0;
  const r = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const int = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
  const um = <T,>(l: readonly T[]) => l[Math.floor(r() * l.length)]!;
  const peso = <T,>(l: readonly [T, number][]) => { const tot = l.reduce((a, x) => a + x[1], 0); let x = r() * tot; for (const [v, p] of l) { x -= p; if (x <= 0) return v; } return l[l.length - 1]![0]; };
  const alguns = <T,>(l: readonly T[], n: number) => [...l].sort(() => r() - 0.5).slice(0, n);
  return { r, int, um, peso, alguns };
}

const NOMES_F = ["Ana", "Beatriz", "Camila", "Daniela", "Débora", "Elaine", "Ester", "Fernanda", "Gabriela", "Helena", "Isabela", "Joana", "Júlia", "Karina", "Larissa", "Lídia", "Luana", "Márcia", "Maria Clara", "Mariana", "Marta", "Miriam", "Natália", "Noemi", "Patrícia", "Priscila", "Raquel", "Rebeca", "Rute", "Sara", "Simone", "Sílvia", "Tatiana", "Talita", "Vanessa", "Vera", "Yasmin", "Lúcia", "Cecília", "Eunice", "Ivone", "Rosângela", "Valéria", "Sônia", "Alice", "Lívia", "Letícia", "Heloísa"];
const NOMES_M = ["André", "Arthur", "Benjamim", "Caio", "Carlos", "Daniel", "Davi", "Eduardo", "Elias", "Emanuel", "Fábio", "Felipe", "Gabriel", "Gustavo", "Henrique", "Isaque", "Jonas", "José", "Josué", "Leonardo", "Lucas", "Marcelo", "Marcos", "Mateus", "Natanael", "Paulo", "Pedro", "Rafael", "Renato", "Ricardo", "Rodrigo", "Samuel", "Sérgio", "Silas", "Tiago", "Vinícius", "Wagner", "Otávio", "Raimundo", "Antônio", "Francisco", "Joel", "Miguel", "Heitor", "Bernardo", "Calebe"];
const SOBRENOMES = ["Almeida", "Alves", "Andrade", "Araújo", "Barbosa", "Barros", "Batista", "Cardoso", "Carvalho", "Castro", "Costa", "Cunha", "Dias", "Duarte", "Farias", "Fernandes", "Ferreira", "Freitas", "Gomes", "Lima", "Lopes", "Macedo", "Machado", "Martins", "Medeiros", "Melo", "Mendes", "Monteiro", "Moraes", "Moreira", "Nascimento", "Nogueira", "Nunes", "Oliveira", "Pereira", "Pinto", "Queiroz", "Ramos", "Rezende", "Ribeiro", "Rocha", "Sampaio", "Santana", "Santos", "Siqueira", "Soares", "Souza", "Teixeira", "Vasconcelos", "Vieira"];
const FEMININOS_EXTRA = /^(isabel|ester|raquel|rute|miriam|noemi|lídia|alice|beatriz|eunice|ivone|cecília|helena|sara|yasmin|natália|marta|dc\. marta)/i;

const BAIRROS: [{ bairro: string; cidade: string; uf: string; cep: string; rua: () => string }, number][] = [
  [{ bairro: "Asa Sul", cidade: "Brasília", uf: "DF", cep: "70390", rua: () => `SQS ${q(["108", "208", "308", "407", "415", "416", "212", "112"])}, Bloco ${q(["A", "B", "C", "D", "E", "F", "H", "J"])}, Apto ${q(["101", "204", "302", "405", "506", "603"])}` }, 22],
  [{ bairro: "Asa Norte", cidade: "Brasília", uf: "DF", cep: "70750", rua: () => `SQN ${q(["105", "209", "310", "406", "414", "211"])}, Bloco ${q(["A", "C", "E", "G", "K"])}, Apto ${q(["103", "208", "311", "402", "504"])}` }, 9],
  [{ bairro: "Sudoeste", cidade: "Brasília", uf: "DF", cep: "70673", rua: () => `SQSW ${q(["104", "300", "302", "304", "306"])}, Bloco ${q(["A", "B", "D", "F", "I"])}, Apto ${q(["105", "204", "306", "601"])}` }, 6],
  [{ bairro: "Lago Sul", cidade: "Brasília", uf: "DF", cep: "71600", rua: () => `SHIS QI ${q(["5", "9", "11", "15", "23", "25"])}, Conjunto ${q(["3", "6", "8", "12"])}, Casa ${q(["4", "9", "15", "20"])}` }, 4],
  [{ bairro: "Guará", cidade: "Brasília", uf: "DF", cep: "71010", rua: () => `QE ${q(["7", "11", "19", "26", "38", "40"])}, Conjunto ${q(["A", "C", "F", "H", "L"])}, Casa ${q(["3", "12", "18", "27"])}` }, 9],
  [{ bairro: "Águas Claras", cidade: "Brasília", uf: "DF", cep: "71900", rua: () => `Rua ${q(["24 Norte", "31 Sul", "36 Sul", "Copaíba", "Pau-Brasil", "Araucárias"])}, Lote ${q(["2", "5", "9", "12"])}, Apto ${q(["704", "1203", "1501", "2006", "908"])}` }, 10],
  [{ bairro: "Taguatinga", cidade: "Brasília", uf: "DF", cep: "72010", rua: () => `QNC ${q(["3", "7", "10", "14"])}, Casa ${q(["5", "11", "22", "30"])}` }, 7],
  [{ bairro: "Cruzeiro", cidade: "Brasília", uf: "DF", cep: "70640", rua: () => `SHCES Quadra ${q(["605", "703", "807", "1105"])}, Bloco ${q(["A", "B", "C", "E"])}, Apto ${q(["101", "203", "304"])}` }, 5],
  [{ bairro: "Núcleo Bandeirante", cidade: "Brasília", uf: "DF", cep: "71705", rua: () => `3ª Avenida, Bloco ${q(["1060", "1180", "1290"])}, Casa ${q(["2", "6", "11"])}` }, 4],
  [{ bairro: "Park Way", cidade: "Brasília", uf: "DF", cep: "71735", rua: () => `SMPW Quadra ${q(["5", "8", "14", "26"])}, Conjunto ${q(["2", "4", "7"])}, Lote ${q(["1", "3", "8"])}` }, 3],
  [{ bairro: "Vicente Pires", cidade: "Brasília", uf: "DF", cep: "72005", rua: () => `Rua ${q(["4", "8", "10", "12"])}, Chácara ${q(["32", "117", "153", "201"])}, Casa ${q(["2", "7", "15"])}` }, 4],
  [{ bairro: "Noroeste", cidade: "Brasília", uf: "DF", cep: "70686", rua: () => `SQNW ${q(["108", "110", "309", "311"])}, Bloco ${q(["B", "D", "F", "H"])}, Apto ${q(["204", "308", "512"])}` }, 3],
  [{ bairro: "Samambaia", cidade: "Brasília", uf: "DF", cep: "72300", rua: () => `QR ${q(["302", "406", "512", "614"])}, Conjunto ${q(["3", "9", "14"])}, Casa ${q(["5", "18", "26"])}` }, 3],
  [{ bairro: "Gama", cidade: "Brasília", uf: "DF", cep: "72405", rua: () => `Quadra ${q(["4", "12", "21", "33"])}, Setor ${q(["Leste", "Oeste", "Sul"])}, Casa ${q(["7", "14", "38"])}` }, 2],
  [{ bairro: "Sobradinho", cidade: "Brasília", uf: "DF", cep: "73010", rua: () => `Quadra ${q(["6", "10", "14"])}, Conjunto ${q(["A", "C", "E"])}, Casa ${q(["9", "21", "30"])}` }, 2],
  [{ bairro: "Centro", cidade: "Valparaíso de Goiás", uf: "GO", cep: "72870", rua: () => `Rua ${q(["3", "10", "17", "22"])}, Quadra ${q(["5", "12", "20"])}, Lote ${q(["4", "11", "16"])}` }, 2],
];
// sorteio usado pelas ruas (definido em criar)
let q: <T>(l: readonly T[]) => T = (l) => l[0]!;

const NATURAIS: [{ cidade: string; uf: string }, number][] = [
  [{ cidade: "Brasília", uf: "DF" }, 38], [{ cidade: "Goiânia", uf: "GO" }, 7], [{ cidade: "Anápolis", uf: "GO" }, 3], [{ cidade: "Belo Horizonte", uf: "MG" }, 6],
  [{ cidade: "Montes Claros", uf: "MG" }, 2], [{ cidade: "Rio de Janeiro", uf: "RJ" }, 6], [{ cidade: "São Paulo", uf: "SP" }, 4], [{ cidade: "Fortaleza", uf: "CE" }, 5],
  [{ cidade: "Salvador", uf: "BA" }, 4], [{ cidade: "Recife", uf: "PE" }, 4], [{ cidade: "Teresina", uf: "PI" }, 4], [{ cidade: "São Luís", uf: "MA" }, 3],
  [{ cidade: "Belém", uf: "PA" }, 3], [{ cidade: "Campina Grande", uf: "PB" }, 2], [{ cidade: "Vitória", uf: "ES" }, 2], [{ cidade: "Natal", uf: "RN" }, 2],
  [{ cidade: "Porto Alegre", uf: "RS" }, 1], [{ cidade: "Cuiabá", uf: "MT" }, 1], [{ cidade: "Palmas", uf: "TO" }, 1],
];

const PROFISSOES: [{ profissao: string; area: string; trabalho: string[] }, number][] = [
  [{ profissao: "Servidor(a) público(a)", area: "Administração pública", trabalho: ["Ministério da Saúde", "Ministério da Educação", "Câmara dos Deputados", "Senado Federal", "Tribunal de Contas da União", "GDF – Secretaria de Economia", "Banco Central", "Receita Federal"] }, 22],
  [{ profissao: "Professor(a)", area: "Educação", trabalho: ["SEEDF – Escola Classe 405 Sul", "Centro de Ensino Médio Elefante Branco", "Colégio Marista", "Universidade de Brasília", "IFB – Campus Brasília"] }, 9],
  [{ profissao: "Enfermeiro(a)", area: "Saúde", trabalho: ["Hospital de Base", "Hospital Regional da Asa Norte", "Hospital Sírio-Libanês Brasília", "UBS 1 Asa Sul"] }, 4],
  [{ profissao: "Médico(a)", area: "Saúde", trabalho: ["Hospital de Base", "Hospital Santa Lúcia", "Hospital Brasília", "Clínica própria"] }, 3],
  [{ profissao: "Advogado(a)", area: "Direito", trabalho: ["Escritório próprio", "OAB-DF", "Advocacia-Geral da União", "Defensoria Pública do DF"] }, 5],
  [{ profissao: "Engenheiro(a)", area: "Engenharia", trabalho: ["Caesb", "Novacap", "Construtora do DF", "CEB Distribuição"] }, 4],
  [{ profissao: "Analista de sistemas", area: "Tecnologia", trabalho: ["Serpro", "Dataprev", "Banco do Brasil", "Empresa de software"] }, 5],
  [{ profissao: "Contador(a)", area: "Finanças", trabalho: ["Escritório de contabilidade", "Caixa Econômica Federal", "Banco do Brasil"] }, 3],
  [{ profissao: "Administrador(a)", area: "Gestão", trabalho: ["Sebrae-DF", "Empresa privada", "Correios"] }, 4],
  [{ profissao: "Psicólogo(a)", area: "Saúde", trabalho: ["Consultório próprio", "Secretaria de Saúde do DF"] }, 2],
  [{ profissao: "Militar", area: "Defesa e segurança", trabalho: ["Exército Brasileiro", "Força Aérea Brasileira", "Polícia Militar do DF", "Corpo de Bombeiros do DF"] }, 3],
  [{ profissao: "Comerciante", area: "Comércio", trabalho: ["Loja própria – CLS 405", "Feira do Guará", "Loja própria – Taguatinga"] }, 3],
  [{ profissao: "Autônomo(a)", area: "Serviços", trabalho: ["Trabalho por conta própria"] }, 3],
  [{ profissao: "Do lar", area: "Lar", trabalho: [] }, 3],
];

const IGREJAS_ORIGEM = ["Igreja Batista Memorial de Brasília", "Igreja Presbiteriana Nacional", "Assembleia de Deus – Ministério Madureira", "Igreja Metodista Central", "Igreja Evangélica Congregacional de Goiânia", "Igreja Católica", "Igreja Batista da Lagoinha", "Comunidade Cristã de Brasília"];
const PASTORES = ["Pr. Hilário José", "Pr. Aluízio Lourenço", "Pr. Joaquim Pereira (in memoriam)", "Pr. Davi Monteiro", "Pr. Samuel Rocha"];

const p2 = (n: number) => String(n).padStart(2, "0");

/** CPF de mentira (dígitos verificadores errados de propósito). */
function cpfFalso(rnd: ReturnType<typeof sorteador>) {
  const n = Array.from({ length: 9 }, () => rnd.int(0, 9));
  const dv = (base: number[]) => { const s = base.reduce((a, x, i) => a + x * (base.length + 1 - i), 0); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
  const d1 = dv(n), d2 = dv([...n, d1]);
  const e1 = (d1 + 3) % 10, e2 = (d2 + 5) % 10; // trocados: nunca é um CPF válido
  return `${n.slice(0, 3).join("")}.${n.slice(3, 6).join("")}.${n.slice(6, 9).join("")}-${e1}${e2}`;
}

function dataAleatoria(rnd: ReturnType<typeof sorteador>, ano: number) {
  return `${ano}-${p2(rnd.int(1, 12))}-${p2(rnd.int(1, 28))}`;
}

const sexoDoNome = (nome: string): Sexo => {
  const p = nome.replace(/^(pr|dc|sem|pb)\.\s+/i, "").split(" ")[0]!;
  if (NOMES_F.includes(p) || FEMININOS_EXTRA.test(nome)) return "F";
  if (NOMES_M.includes(p)) return "M";
  return /a$/i.test(p) ? "F" : "M";
};

// ─── PDF de exemplo ─────────────────────────────────────────────────────────

/** Um PDF de uma página, simples e válido, avisando que é fictício. */
export function pdfDeExemplo(linhas: string[]) {
  const esc = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[()\\]/g, "\\$&");
  const texto = ["BT", "/F1 16 Tf", "72 760 Td", `(${esc(linhas[0] ?? "")}) Tj`, "/F1 11 Tf", ...linhas.slice(1).flatMap((l) => ["0 -22 Td", `(${esc(l)}) Tj`]), "ET"].join("\n");
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${texto.length} >>\nstream\n${texto}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let pdf = "%PDF-1.4\n";
  const pos: number[] = [];
  objs.forEach((o, i) => { pos.push(pdf.length); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${pos.map((p) => `${String(p).padStart(10, "0")} 00000 n \n`).join("")}`;
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, "latin1").toString("base64");
}

// ─── Criar ──────────────────────────────────────────────────────────────────

export async function criarExemplosSecretaria() {
  const rnd = sorteador(20271);
  q = rnd.um;
  const hoje = diaBrasilia();
  const anoHoje = Number(hoje.slice(0, 4));
  const agora = new Date().toISOString();
  const membros = await lerMembros();
  const fichas = await lerFichas();
  if (fichas.some((f) => f.exemplo)) throw new Error("Os exemplos da secretaria já foram criados. Remova antes de criar de novo.");
  const criados: { membros: string[]; ministerios: string[] } = { membros: [], ministerios: [] };

  // 1. pessoas: aproveita as fictícias das escalas e completa até 100
  const jaFicticias = membros.filter((m) => m.exemplo);
  const usados = new Set(membros.map((m) => m.nome));
  const novas: Membro[] = [];
  let tel = 2000;
  while (jaFicticias.length + novas.length < TOTAL) {
    const sexo: Sexo = rnd.r() < 0.56 ? "F" : "M";
    const nome = `${rnd.um(sexo === "F" ? NOMES_F : NOMES_M)} ${rnd.um(SOBRENOMES)} ${rnd.um(SOBRENOMES)}`;
    if (usados.has(nome)) continue;
    usados.add(nome);
    // idades: mais adultos, uma boa turma de adolescentes e jovens, e a melhor idade
    const faixa = rnd.peso<[number, number]>([[[12, 17], 10], [[18, 29], 20], [[30, 44], 27], [[45, 59], 22], [[60, 74], 15], [[75, 92], 6]]);
    const ano = anoHoje - rnd.int(faixa[0], faixa[1]);
    const id = novoId("mx");
    const usaApp = rnd.r() < 0.8;
    novas.push({
      id, nome, celular: `(61) 90000-${String(tel++).padStart(4, "0")}`, email: `${nome.split(" ")[0]!.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")}.${nome.split(" ")[2]!.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")}${tel}@example.com`,
      nascimento: dataAleatoria(rnd, ano), situacao: "ativo", hash: usaApp ? "exemplo-sem-senha" : "", trocarSenha: !usaApp, criadoEm: agora, aprovadoEm: agora, aprovadoPor: "Exemplo",
      prefs: { ...PREFS_PADRAO }, favoritos: { versos: [], hinos: [] }, exemplo: true,
    });
    criados.membros.push(id);
  }
  const todas = [...jaFicticias, ...novas];

  // aniversariantes garantidos neste mês e hoje (para ver a tela funcionando)
  const mesHoje = hoje.slice(5, 7);
  todas.slice(0, 3).forEach((m, i) => { if (!m.nascimento.startsWith("19") && !m.nascimento.startsWith("20")) return; m.nascimento = `${m.nascimento.slice(0, 4)}-${mesHoje}-${i === 0 ? hoje.slice(8, 10) : p2(Math.min(28, Number(hoje.slice(8, 10)) + i * 2))}`; });

  // 2. fichas
  let numero = Math.max(0, ...fichas.map((f) => f.numero)) + 1;
  const novasFichas: Ficha[] = [];
  const porId = new Map<string, Ficha>();
  for (const m of todas) {
    const sexo = sexoDoNome(m.nome);
    const idade = anoHoje - Number(m.nascimento.slice(0, 4));
    const end = rnd.peso(BAIRROS);
    const nat = idade < 40 ? rnd.peso<{ cidade: string; uf: string }>([[{ cidade: "Brasília", uf: "DF" }, 6], ...NATURAIS.slice(1).map(([v]) => [v, 1] as [{ cidade: string; uf: string }, number])]) : rnd.peso(NATURAIS);
    // nomes compostos (Ana Beatriz Lima) têm um sobrenome só
    const partes = m.nome.replace(/^(pr|dc|sem|pb)\.\s+/i, "").split(" ");
    const composto = partes.length >= 3 && [...NOMES_F, ...NOMES_M, "Beatriz", "Victor", "Clara", "Paula"].includes(partes[1]!);
    const sobrenome = composto || partes.length < 3 ? partes.slice(composto ? 2 : 1).join(" ") : partes.slice(-2).join(" ");
    const estadoCivil: EstadoCivil = idade < 22 ? "solteiro" : rnd.peso<EstadoCivil>([["casado", idade < 30 ? 30 : 62], ["solteiro", idade < 30 ? 60 : 14], ["divorciado", 8], ["viuvo", idade > 60 ? 18 : 1], ["uniao", 3]]);
    const casado = estadoCivil === "casado" || estadoCivil === "uniao";
    const anoCas = casado ? Math.min(anoHoje - 1, Number(m.nascimento.slice(0, 4)) + rnd.int(22, 32)) : 0;
    const nFilhos = idade < 24 ? 0 : rnd.peso<number>([[0, 22], [1, 26], [2, 32], [3, 14], [4, 5], [5, 1]]);
    // filhos nascem quando os pais têm de 22 a 40 anos (quem é jovem demais fica sem)
    const anoPai = Number(m.nascimento.slice(0, 4));
    const filhos = Array.from({ length: casado || estadoCivil !== "solteiro" ? nFilhos : rnd.r() < 0.1 ? 1 : 0 }, () => Math.max(anoPai + rnd.int(22, 40), anoCas ? anoCas + rnd.int(1, 8) : 0))
      .filter((a) => a <= anoHoje - 1)
      .map((a) => ({ nome: `${rnd.um(rnd.r() < 0.5 ? NOMES_F : NOMES_M)} ${sobrenome}`, nascimento: dataAleatoria(rnd, a) }))
      .sort((a, b) => (a.nascimento ?? "").localeCompare(b.nascimento ?? ""));
    const prof = idade < 18 ? { profissao: "Estudante", area: "Educação", trabalho: [] as string[] } : idade >= 66 && rnd.r() < 0.75 ? { profissao: "Aposentado(a)", area: "Aposentadoria", trabalho: [] as string[] } : idade < 23 && rnd.r() < 0.6 ? { profissao: "Estudante universitário(a)", area: "Educação", trabalho: ["Universidade de Brasília", "UniCEUB", "IESB"] } : rnd.peso(PROFISSOES);
    const escolaridade: Escolaridade = idade < 15 ? "fundamental" : idade < 18 ? "medio" : rnd.peso<Escolaridade>([["medio", 18], ["tecnico", 7], ["superior", 38], ["pos", 24], ["mestrado", 9], ["doutorado", 4]]);
    const vinculo: Vinculo = rnd.peso<Vinculo>([["membro", 78], ["congregado", 15], ["afastado", 5], ["transferido", 2]]);
    const anoAdm = Math.max(Number(m.nascimento.slice(0, 4)) + 12, anoHoje - rnd.peso<number>([[rnd.int(0, 2), 18], [rnd.int(3, 9), 30], [rnd.int(10, 24), 32], [rnd.int(25, 52), 20]]));
    const tipoAdm: TipoAdmissao = rnd.peso<TipoAdmissao>([["batismo", 46], ["transferencia", 32], ["profissao", 12], ["aclamacao", 8], ["reconciliacao", 2]]);
    const oficio: Oficio = idade >= 30 && vinculo === "membro" ? rnd.peso<Oficio>([["membro", 80], ["diacono", 12], [sexo === "M" ? "presbitero" : "diacono", 6], [sexo === "M" ? "evangelista" : "missionario", 2]]) : "membro";
    const f: Ficha = {
      membroId: m.id, numero: numero++, vinculo, congregaEm: "Sede – SHCS SQ 415, Asa Sul", sexo,
      nacionalidade: "Brasileira", naturalidade: nat.cidade, ufNatal: nat.uf,
      pai: `${rnd.um(NOMES_M)} ${sobrenome}`, mae: `${rnd.um(NOMES_F)} ${rnd.um(SOBRENOMES)} ${sobrenome.split(" ")[0]}`,
      endereco: { logradouro: end.rua(), bairro: end.bairro, cidade: end.cidade, uf: end.uf, cep: `${end.cep}-${String(rnd.int(0, 999)).padStart(3, "0")}` },
      telResidencial: rnd.r() < 0.35 ? `(61) 3000-${String(rnd.int(1000, 9999))}` : undefined,
      identidade: `${rnd.int(1, 4)}.${rnd.int(100, 999)}.${rnd.int(100, 999)} SSP/${nat.uf === "DF" || rnd.r() < 0.4 ? "DF" : nat.uf}`, cpf: cpfFalso(rnd),
      estadoCivil, casamento: casado ? dataAleatoria(rnd, anoCas) : undefined,
      conjuge: casado ? { nome: `${rnd.um(sexo === "F" ? NOMES_M : NOMES_F)} ${rnd.um(SOBRENOMES)} ${sobrenome.split(" ").pop()}`, nascimento: dataAleatoria(rnd, Number(m.nascimento.slice(0, 4)) + rnd.int(-4, 4)) } : undefined,
      filhos,
      escolaridade, area: prof.area, profissao: prof.profissao, localTrabalho: prof.trabalho.length ? rnd.um(prof.trabalho) : undefined,
      telTrabalho: prof.trabalho.length && rnd.r() < 0.5 ? `(61) 3000-${String(rnd.int(1000, 9999))}` : undefined,
      procedencia: tipoAdm === "transferencia" ? rnd.um(IGREJAS_ORIGEM.filter((x) => x !== "Igreja Católica")) : tipoAdm === "profissao" || tipoAdm === "batismo" ? (rnd.r() < 0.3 ? "Igreja Católica" : "Sem procedência religiosa") : rnd.um(IGREJAS_ORIGEM),
      admissao: { data: dataAleatoria(rnd, Math.min(anoHoje, anoAdm)), tipo: tipoAdm },
      batismo: { data: dataAleatoria(rnd, Math.min(anoHoje, Math.max(Number(m.nascimento.slice(0, 4)) + 12, anoAdm - (tipoAdm === "batismo" ? 0 : rnd.int(1, 15))))), igreja: tipoAdm === "batismo" ? "1ª IEC Brasília" : rnd.um(IGREJAS_ORIGEM.filter((x) => x !== "Igreja Católica")), pastor: rnd.um(PASTORES) },
      oficio, consagracao: oficio !== "membro" ? dataAleatoria(rnd, Math.min(anoHoje, anoAdm + rnd.int(2, 10))) : undefined,
      ministeriosAntes: rnd.r() < 0.3 ? rnd.alguns(["Louvor", "Escola Bíblica", "Recepção", "Jovens", "Ação social", "Departamento Infantil"], rnd.int(1, 2)).join(", ") : undefined,
      interesses: rnd.alguns(INTERESSES, idade < 18 ? rnd.int(1, 2) : rnd.int(0, 3)).concat(idade < 18 ? ["Adolescentes"] : idade < 30 && rnd.r() < 0.6 ? ["Jovens"] : []).filter((x, i, l) => l.indexOf(x) === i),
      observacoes: rnd.r() < 0.12 ? rnd.um(["Mudou-se recentemente; atualizar endereço.", "Prefere contato por WhatsApp.", "Visita pastoral pedida pela família.", "Acompanhar no discipulado de novos membros."]) : undefined,
      atualizadoEm: agora, atualizadoPor: "Exemplo", exemplo: true,
    };
    novasFichas.push(f);
    porId.set(m.id, f);
  }
  await gravarMembros([...membros, ...novas]);
  await gravarFichas([...fichas.filter((f) => !porId.has(f.membroId)), ...novasFichas]);

  // 3. ministérios: infantil (com quem precisa de certidão) e as uniões, para os pedidos de datas
  const ms = await lerMinisterios();
  const adultos = todas.filter((m) => anoHoje - Number(m.nascimento.slice(0, 4)) >= 20 && anoHoje - Number(m.nascimento.slice(0, 4)) <= 65);
  const idsEm = (min: MinisterioApp) => new Set(min.membros.map((x) => x.membroId));
  const garantir = (nome: string, icone: string, funcoes: string[], descricao: string, chave?: string) => {
    let min = ms.find((x) => (chave ? x.icone === "crianca" || /infantil/i.test(x.nome) : x.nome === nome));
    if (!min) {
      const mo = chave ? MODELOS_MINISTERIO.find((x) => x.chave === chave) : undefined;
      min = { id: novoId("min"), nome, descricao: mo?.descricao ?? descricao, icone, repertorio: false, funcoes: (mo?.funcoes ?? funcoes).map((n) => ({ id: novoId("f"), nome: n })), membros: [], criadoEm: agora, exemplo: true };
      ms.push(min);
      criados.ministerios.push(min.id);
    }
    return min;
  };
  const infantil = garantir("Departamento Infantil", "crianca", [], "", "infantil");
  const mulheresInfantil = adultos.filter((m) => porId.get(m.id)?.sexo === "F" && !idsEm(infantil).has(m.id));
  for (const m of rnd.alguns(mulheresInfantil, Math.max(0, 11 - infantil.membros.length)).concat(rnd.alguns(adultos.filter((x) => porId.get(x.id)?.sexo === "M" && !idsEm(infantil).has(x.id)), 2))) {
    infantil.membros.push({ membroId: m.id, funcoes: [infantil.funcoes[rnd.int(0, infantil.funcoes.length - 1)]!.id] });
  }
  if (!infantil.membros.some((x) => x.lider) && infantil.membros[0]) infantil.membros[0].lider = true;

  const unioes = [
    { nome: "União de Mocidade (Jovens)", icone: "estrela", faixa: [18, 30] },
    { nome: "União de Adolescentes", icone: "estrela", faixa: [12, 17] },
    { nome: "União Feminina", icone: "coracao", faixa: [25, 90], sexo: "F" },
    { nome: "União Masculina", icone: "maos", faixa: [25, 90], sexo: "M" },
  ];
  const unioesMin = unioes.map((u) => {
    const min = garantir(u.nome, u.icone, ["Liderança", "Secretaria", "Tesouraria", "Participante"], "União da igreja.");
    if (!min.membros.length) {
      const gente = todas.filter((m) => { const i = anoHoje - Number(m.nascimento.slice(0, 4)); return i >= u.faixa[0]! && i <= u.faixa[1]! && (!u.sexo || porId.get(m.id)?.sexo === u.sexo); });
      const escolhidos = rnd.alguns(gente.length < 4 ? adultos : gente, 8);
      escolhidos.forEach((m, i) => min.membros.push({ membroId: m.id, funcoes: [min.funcoes[Math.min(i, 3)]!.id], ...(i === 0 ? { lider: true } : {}) }));
    }
    return min;
  });
  await gravarMinisterios(ms);

  // 4. certidões do infantil: em dia, vencendo, vencidas e faltando
  const certs = await lerCertidoes();
  const novasCerts: Certidao[] = [];
  const equipeInf = infantil.membros.map((x) => x.membroId);
  const nomeDe = new Map(todas.concat(membros).map((m) => [m.id, m.nome]));
  const cenarios: ("ok" | "vencendo" | "vencida" | "falta" | "so-pf")[] = ["ok", "ok", "ok", "ok", "ok", "ok", "vencendo", "vencendo", "vencida", "vencida", "falta", "so-pf", "ok"];
  for (const [i, id] of equipeInf.entries()) {
    if (certs.some((c) => c.membroId === id)) continue;
    const cen = cenarios[i % cenarios.length]!;
    if (cen === "falta") continue;
    for (const tipo of cen === "so-pf" ? (["pf"] as const) : (["pf", "pcdf"] as const)) {
      const valida = cen === "vencida" ? somarDias(hoje, -rnd.int(3, 40)) : cen === "vencendo" && tipo === "pf" ? somarDias(hoje, rnd.int(3, 12)) : somarDias(hoje, rnd.int(25, 85));
      const emitida = somarDias(valida, -90);
      const c: Certidao = {
        id: novoId("cert"), membroId: id, tipo, emitidaEm: emitida, validaAte: valida, codigo: `EX${rnd.int(10000000, 99999999)}`,
        arquivoNome: `certidao-${tipo}-exemplo.pdf`, arquivoTamanho: 900, enviadaEm: agora, enviadaPor: "Exemplo", exemplo: true,
      };
      await gravarArquivoCertidao(c.id, { tipo: "application/pdf", base64: pdfDeExemplo([
        "DOCUMENTO FICTICIO - EXEMPLO DO SISTEMA",
        "Este arquivo NAO e uma certidao verdadeira.",
        "",
        `Certidao de Antecedentes Criminais - ${tipo === "pf" ? "Policia Federal" : "Policia Civil do DF"}`,
        `Nome: ${nomeDe.get(id) ?? "Pessoa ficticia"}`,
        `Emitida em: ${emitida.split("-").reverse().join("/")}   Valida ate: ${valida.split("-").reverse().join("/")}`,
        "Resultado: NADA CONSTA (exemplo)",
      ]) });
      novasCerts.push(c);
    }
  }
  await gravarCertidoes([...certs, ...novasCerts]);

  // 5. agenda do pastor para o próximo ano e pedidos dos departamentos
  const agenda = await lerAgenda(ANO_AGENDA);
  const A = ANO_AGENDA;
  const pas = pascoa(A);
  const ev = (data: string, titulo: string, tipo: TipoEvento, extra: Partial<EventoAgenda> = {}): EventoAgenda => ({ id: novoId("ev"), data, titulo, tipo, exemplo: true, ...extra });
  const eventos: EventoAgenda[] = [
    ev(`${A}-01-03`, "Semana de Oração", "igreja", { dataFim: `${A}-01-09`, hora: "19:30", local: "Templo" }),
    ev(`${A}-01-11`, "Férias pastorais", "igreja", { dataFim: `${A}-01-31` }),
    ev(somarDias(pas, -50), "Retiro de Carnaval da igreja", "igreja", { dataFim: somarDias(pas, -47), local: "Chácara Recanto da Paz – Sobradinho", bloqueia: true }),
    ev(`${A}-02-28`, "Assembleia Geral Ordinária", "igreja", { hora: "11:30", local: "Templo" }),
    ev(somarDias(pas, -2), "Culto da Paixão (Sexta-feira Santa)", "magna", { hora: "19:30", bloqueia: true }),
    ev(pas, "Páscoa – Culto da Ressurreição", "magna", { hora: "07:00", bloqueia: true }),
    ev(enesimo(A, 5, 0, 2), "Culto em gratidão pelas mães", "magna", { hora: "18:00" }),
    ev(`${A}-05-20`, "Conferência Missionária", "conferencia", { dataFim: `${A}-05-23`, hora: "19:30", local: "Templo", bloqueia: true }),
    ev(somarDias(pas, 49), "Pentecostes", "magna", { hora: "18:00", bloqueia: true }),
    ev(enesimo(A, 6, 0, 2), "Dia do Pastor", "magna", { hora: "18:00" }),
    ev(`${A}-07-13`, "Convenção Nacional da UIECB (pastores)", "conferencia", { dataFim: `${A}-07-17`, local: "Rio de Janeiro – RJ" }),
    ev(enesimo(A, 8, 0, 2), "Culto em gratidão pelos pais", "magna", { hora: "18:00" }),
    ev(`${A}-09-17`, "Congresso de Famílias", "congresso", { dataFim: `${A}-09-19`, hora: "19:30", local: "Templo", bloqueia: true }),
    ev(`${A}-10-31`, "Culto da Reforma Protestante", "magna", { hora: "19:30", bloqueia: true }),
    ev(enesimo(A, 12, 6, 1), "Aniversário da igreja – 55 anos", "magna", { dataFim: somarDias(enesimo(A, 12, 6, 1), 1), hora: "19:00", bloqueia: true }),
    ev(`${A}-12-12`, "Cantata de Natal", "igreja", { hora: "18:00", local: "Templo" }),
    ev(`${A}-12-24`, "Culto de Natal", "magna", { hora: "20:00", bloqueia: true }),
    ev(`${A}-12-31`, "Culto de Ação de Graças e Vigília", "magna", { hora: "21:00", bloqueia: true }),
    ...Array.from({ length: 12 }, (_, i) => ev(enesimo(A, i + 1, 0, 1), "Santa Ceia", "igreja", { hora: "18:00" })),
  ];
  const lider = (min: MinisterioApp) => min.membros.find((x) => x.lider)?.membroId ?? min.membros[0]?.membroId ?? "";
  const [jovens, adolescentes, femininas, masculinas] = unioesMin as [MinisterioApp, MinisterioApp, MinisterioApp, MinisterioApp];
  const ped = (min: MinisterioApp, data: string, titulo: string, situacao: PedidoAgenda["situacao"], extra: Partial<PedidoAgenda> = {}): PedidoAgenda => ({
    id: novoId("ped"), ministerioId: min.id, departamento: min.nome, membroId: lider(min), solicitante: nomeDe.get(lider(min)) ?? "Liderança",
    data, titulo, situacao, criadoEm: somarDias(hoje, -rnd.int(0, 12)) + "T12:00:00.000Z", exemplo: true, ...extra,
  });
  const pedidos: PedidoAgenda[] = [
    ped(jovens, `${A}-03-13`, "Acampamento de Jovens", "pendente", { dataFim: `${A}-03-14`, local: "Chácara Recanto da Paz", publico: "Jovens de 18 a 30 anos", descricao: "Dois dias de estudo bíblico, louvor e comunhão. Esperamos cerca de 40 jovens." }),
    ped(jovens, `${A}-06-12`, "Culto Jovem – Noite de Louvor", "aprovado", { hora: "19:30", local: "Templo", descricao: "Culto aberto para convidados." }),
    ped(jovens, `${A}-11-20`, "Retiro de fim de ano da Mocidade", "pendente", { dataFim: `${A}-11-21`, local: "A definir" }),
    ped(adolescentes, `${A}-04-17`, "Gincana bíblica dos adolescentes", "pendente", { hora: "15:00", local: "Salão social", publico: "12 a 17 anos" }),
    ped(adolescentes, `${A}-08-21`, "Noite do Pijama Teen", "recusado", { hora: "20:00", local: "Salão social", motivo: "Neste fim de semana o salão está reservado para a reforma do telhado. Que tal 28/08?", decididoPor: "Pr. Hilário José", decididoEm: agora }),
    ped(infantil, `${A}-07-19`, "Escola Bíblica de Férias (EBF)", "pendente", { dataFim: `${A}-07-23`, hora: "09:00", local: "Salas da Escola Bíblica", publico: "Crianças de 3 a 11 anos", descricao: "Cinco manhãs de histórias, música e artes. Precisaremos de 20 voluntários com certidão em dia." }),
    ped(infantil, `${A}-10-10`, "Dia das Crianças – Festa da Família", "aprovado", { hora: "16:00", local: "Estacionamento e salão social" }),
    ped(femininas, `${A}-03-06`, "Café com as Mulheres – Dia Internacional da Mulher", "aprovado", { hora: "08:30", local: "Salão social" }),
    ped(femininas, `${A}-09-18`, "Encontro de Mulheres", "pendente", { hora: "09:00", local: "Templo", descricao: "Coincide com o Congresso de Famílias; podemos integrar a programação." }),
    ped(masculinas, `${A}-05-29`, "Café dos Homens", "pendente", { hora: "07:30", local: "Salão social" }),
    ped(masculinas, `${A}-08-14`, "Torneio de futebol – Dia dos Pais", "pendente", { hora: "08:00", local: "Quadra do Cruzeiro" }),
  ].filter((p) => p.membroId);
  for (const p of pedidos.filter((x) => x.situacao === "aprovado")) {
    p.decididoPor = "Pr. Hilário José";
    p.decididoEm = agora;
    eventos.push(ev(p.data, p.titulo, "departamento", { dataFim: p.dataFim, hora: p.hora, local: p.local, pedidoId: p.id, departamento: p.departamento }));
  }
  // com o calendário oficial do pastor, os compromissos fictícios dele não entram
  const temOficial = agenda.eventos.some((e) => e.oficial);
  agenda.eventos = [...agenda.eventos.filter((e) => !e.exemplo), ...eventos.filter((e) => !temOficial || e.pedidoId)];
  agenda.pedidos = [...agenda.pedidos.filter((p) => !p.exemplo), ...pedidos];
  agenda.pedidosAte ??= somarDias(hoje, 21);
  await gravarAgenda(agenda);

  await gravar(CHAVE_CRIADOS, criados);
  return { pessoas: todas.length, certidoes: novasCerts.length, eventos: eventos.length, pedidos: pedidos.length };
}

// ─── Remover ────────────────────────────────────────────────────────────────

export async function removerExemplosSecretaria() {
  const criados = (await ler<{ membros: string[]; ministerios: string[] }>(CHAVE_CRIADOS)) ?? { membros: [], ministerios: [] };
  const fichas = await lerFichas();
  const n = fichas.filter((f) => f.exemplo).length;
  await gravarFichas(fichas.filter((f) => !f.exemplo));
  const certs = await lerCertidoes();
  for (const c of certs.filter((x) => x.exemplo)) await apagarArquivoCertidao(c.id);
  await gravarCertidoes(certs.filter((c) => !c.exemplo));
  const a = await lerAgenda(ANO_AGENDA);
  a.eventos = a.eventos.filter((e) => !e.exemplo);
  a.pedidos = a.pedidos.filter((p) => !p.exemplo);
  await gravarAgenda(a);
  const fora = new Set(criados.membros);
  if (fora.size) await gravarMembros((await lerMembros()).filter((m) => !fora.has(m.id)));
  const ms = (await lerMinisterios()).filter((m) => !criados.ministerios.includes(m.id));
  for (const m of ms) if (exigeCertidao(m) || fora.size) m.membros = m.membros.filter((x) => !fora.has(x.membroId));
  await gravarMinisterios(ms);
  await gravar(CHAVE_CRIADOS, { membros: [], ministerios: [] });
  return { pessoas: n };
}
