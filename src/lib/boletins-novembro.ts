/**
 * Boletins de novembro e dezembro de 2026 (8/11 a 27/12), transcritos dos PDFs oficiais
 * para o modelo novo. Entram no sistema sozinhos (já publicados) na primeira
 * vez que o site lê a lista de boletins — ver src/server/boletins.ts.
 */
import { boletimModelo, novoIdB, type BlocoArtigo, type BlocoAvisos, type BlocoAgenda, type BlocoEscala, type BlocoTabela, type Boletim, type EstiloAviso } from "./boletim";

const id = novoIdB;
const linhasEscala = (l: string[][]) => l.map((c) => ({ id: id("l"), celulas: c as [string, string, string] }));
const porteiros = (nomes: string[]) =>
  ["Das 19h00 às 19h15", "Das 19h15 às 19h30", "Das 19h30 às 19h45", "Das 19h45 às 20h", "Das 20h às 20h15", "Das 20h15 às 20h30"].map((horario, i) => ({ id: id("po"), horario, nome: nomes[i] ?? "" }));
const itensAgenda = (l: string[][]) => l.map(([data, hora, texto]) => ({ id: id("i"), data: data!, hora: hora!, texto: texto! }));
/** Avisos na ordem da folha: destaques primeiro, a caixa (motivos de oração) por último. */
const avisos = (l: [string, string, EstiloAviso?][]) => {
  const peso = (e?: EstiloAviso) => (e === "destaque" ? 0 : e === "caixa" ? 2 : 1);
  return [...l].sort((a, b) => peso(a[2]) - peso(b[2])).map(([titulo, texto, estilo]) => ({ id: id("av"), titulo, texto, ...(estilo ? { estilo } : {}) }));
};
const semanaLinhas = (l: string[][]) => l.map((celulas) => ({ id: id("tl"), celulas }));

const IEC_54 = "Em dois cultos, agradeceremos a Deus pelo tempo desta igreja: **5 de dezembro (sábado, 19h)** e **6 de dezembro (domingo, 19h)**. Nas duas oportunidades, o mensageiro será o Pr. Eleazar Duarte, diretor do Projeto Zero. Também no sábado, receberemos o Coral Adorai, da Igreja Presbiteriana de Águas Claras. Outras participações devem ser informadas ao Pr. Hilário José, que está organizando toda a programação.";

/** Parte do boletim de 22/11 e troca o que muda de uma semana para outra. */
function semana(data: string, mudar: (b: Boletim, blocos: { p1: BlocoArtigo; p2: BlocoArtigo; avisos: BlocoAvisos; escala: BlocoEscala; agenda: BlocoAgenda; semana: BlocoTabela }) => void): Boletim {
  const b = boletimModelo();
  b.id = id("bol");
  b.data = data;
  b.publicado = true;
  b.publicadoEm = `${data}T07:00:00.000Z`;
  b.atualizadoEm = b.publicadoEm;
  b.atualizadoPor = "Secretaria";
  const [p1, p2, p3, p4] = b.paginas;
  mudar(b, {
    p1: p1!.blocos[0] as BlocoArtigo,
    p2: p2!.blocos[0] as BlocoArtigo,
    avisos: p3!.blocos[0] as BlocoAvisos,
    escala: p4!.blocos.find((x) => x.tipo === "escala") as BlocoEscala,
    agenda: p4!.blocos.find((x) => x.tipo === "agenda") as BlocoAgenda,
    semana: p4!.blocos.find((x) => x.tipo === "tabela") as BlocoTabela,
  });
  return b;
}

/**
 * Revisão de cada carga. Ao corrigir um boletim já carregado, suba o número:
 * a nova carga substitui a anterior se ninguém a editou no painel.
 */
export const REVISOES: Record<string, number> = { "2026-11-29": 2 };
export const marcaDaCarga = (data: string) => ((REVISOES[data] ?? 1) > 1 ? `${data}#${REVISOES[data]}` : data);

/** Aniversariantes de dezembro (iguais nos boletins de 06, 13 e 20/12). */
const ANIV_DEZEMBRO = [
  ["2", "Dc. Ricardo Bernardino de Lima"], ["6", "Cidália Varela"], ["7", "César Gabriel Scherpel\nDavi Tomiello Gomes da Silva"],
  ["10", "Cas. Leonardo e Dandara (10 anos)\nHelena Gomes Quinco"],
  ["11", "Maria Fernanda Rodrigues Santos\nRubens Ferreira dos Santos\nCas. Wescley e Luciana (22 anos)"],
  ["12", "Paulo Henrique do Ó Lima\nCas. Wanderson e Dca. Rafaela (28 anos)\nCas. Gleuber e Naranrry (10 anos)"],
  ["14", "Pb. Jairo Rodrigues da Silva\nTereza Bispo da Graça\nDébora dos Santos Barbosa Tolentino"],
  ["16", "Cas. Hugo e Dayane Sant’Anna (9 anos)\nAugustus Rodrigues Lourenço"], ["17", "Cas. Pb. Jorge e Dina (38 anos)"],
  ["18", "Cas. Pb. Jairo e Moema (55 anos)"], ["21", "Maria Ednalda Tomaz Bonacorso\nCas. Renan e Stefanie Alves (13 anos)"],
  ["23", "Gabriel Martins Rocha"], ["26", "Mariana de Barros Rodrigues da Silva"], ["27", "Rebeca Soares Fortes\nElias Brandão de Souza"],
  ["28", "Lucas Cordeiro Nascimento Bispo da Graça"], ["30", "Cas. Leandro e Daiany (17 anos)"],
];
function anivDezembro(b: Boletim) {
  const aniv = b.paginas.flatMap((pg) => pg.blocos).find((bl) => bl.tipo === "aniversariantes");
  if (aniv && aniv.tipo === "aniversariantes") {
    aniv.titulo = "ANIVERSARIANTES DE DEZEMBRO";
    aniv.linhas = ANIV_DEZEMBRO.map(([dia, nomes]) => ({ id: id("an"), dia: dia!, nomes: nomes! }));
  }
}

export function boletinsNovembro(): Boletim[] {
  const b27 = semana("2026-12-27", (b, x) => {
    b.versiculo = "Há caminho que parece direito ao homem, mas afinal são caminhos de morte.";
    b.versiculoRef = "Provérbios 16.25";
    Object.assign(x.p1, {
      rotulo: "Pastoral", titulo: "A justa cooperação de cada parte", autor: "",
      texto: `Já mencionei em outra pastoral o quanto sou grato a Deus quando chegamos a mais um final de ano com a missão cumprida. Não é somente mais um ano; são dias e dias de trabalho para que a igreja permaneça ativa e dentro dos propósitos de Cristo.

Somente quem vive o dia a dia de uma igreja sabe o quanto é trabalhoso perseverar no que deve ser feito. E tudo o que tem de ser feito não deve ser tarefa de poucos. Por isso, sou muito grato a Deus porque há muita gente que se envolve, assumindo cargos e cooperando com as lideranças, como também há os que oram pelo bom andamento dos trabalhos. Paulo, escrevendo aos crentes de Éfeso, fala da “justa cooperação de cada parte” (Ef 4.16). Ele vinha exortando aquela igreja a viver de modo digno do evangelho de Cristo; aponta para os dons de liderança, tão necessários à edificação do Corpo - pastores, mestres, evangelistas etc. (Ef 4.11) -, mas também fala de cada parte, de cada um. Eu tenho visto muitos que são esse “cada um” a que Paulo se refere. Assim como os líderes, todos os cooperadores são necessários para o crescimento em tudo. Não se trata de um crescimento que se mede apenas pelo número de pessoas. O apóstolo diz: “...seguindo a verdade em amor, cresçamos em tudo naquele que é a cabeça, Cristo, de quem todo o corpo, bem-ajustado e consolidado pelo auxílio de toda junta, segundo a justa cooperação de cada parte, efetua o seu próprio aumento para a edificação de si mesmo em amor” (Ef 4.15-16). Vejam: o crescimento é “naquele que é a cabeça, Cristo”.

Sim, é sempre por causa dEle, o Cristo, a Cabeça da Igreja. Cada parte encontra nEle sua inspiração. Ele é a nossa motivação, e sem Ele nada podemos fazer (Jo 15.5). O trabalho de um grupo de irmãos é sempre benéfico para todos quando cada parte faz a sua parte. Esse é o “corpo, bem-ajustado e consolidado”. Quando é assim, Paulo vai dizer que a igreja, que é o Corpo de Cristo, “efetua o seu próprio aumento para a edificação de si mesmo em amor” (Ef 4.16c).

Queridos, nós temos, entre nós, tudo de que precisamos para cumprirmos o que nos cabe, pois Cristo está conosco, provendo-nos de todos os dons, segundo a operação do Seu Espírito. Temos um só “Deus e Pai de todos, o qual é sobre todos, age por meio de todos e está em todos” (Ef 4.6).`,
    });
    Object.assign(x.p2, {
      rotulo: "Segunda pastoral", titulo: "Tudo novamente e os planos", autor: "Pr. Hilário José",
      texto: `Já no próximo domingo tudo inicia novamente. Muito trabalho para todo um ano. E assim vamos testemunhando o cuidado de Deus. Espero, lá no final de 2027, olhar o caminho percorrido e ser grato pelo avanço da obra de Deus por intermédio do nosso serviço. Assim, planejo.

Não é proibido fazer planos. Tenho pensado em alguns novos projetos. Mas é preciso que Deus os revise. Preste atenção ao texto de Provérbios: “O coração do homem pode fazer planos, mas a resposta certa dos lábios vem do Senhor. Todos os caminhos do homem são puros aos seus olhos, mas o Senhor pesa o espírito. Confia ao Senhor as tuas obras, e os teus desígnios serão estabelecidos” (Pv 16.1-3).

Vejamos que há permissão para planejarmos a vida; porém, há um cuidado: é necessário submeter os planos a Deus. Isto porque Ele é quem tem a resposta certa - vem dEle. Precisamos falar com Deus sobre o que pretendemos, e isto se faz em oração e espera pela resposta.

O homem nem sempre vê tudo. Quando desejamos algo, mergulhamos no fazer, que nem sempre passou pelo crivo de Deus. Isto é porque não somos capazes de ver todas as coisas, as impurezas, as partes turvas do processo. Nem tudo é tão límpido. Mas Deus, sim, tem o poder de pesar o espírito das coisas. Como uma balança de precisão, assim é o nosso Deus. Somente Ele é capaz de nos orientar para acertarmos o que não está de acordo com o que é puro e agradável a Ele. Portanto, deixe Deus julgar seus planos, segundo a Sua justiça, não a dos homens sujeitos ao pecado e às imprecisões da vida.

É claro que para submetermos nossos planos a Deus precisamos confiar nEle. Por isso, Salomão nos exorta a essa confiança em nossas obras, a fim de que nossos desejos sejam estabelecidos. É questão de confiança.

Lembro que no início da vida, ao realizar uma tarefa de casa, pedia que minha mãe revisasse. Se estivesse tudo bem, então, sentia-me seguro para entregar a tarefa à professora. Se minha mãe dissesse estar tudo ok, então, eu ficava tranquilo e saía para brincar.

Assim é também com Deus. Não há nada melhor. A gente fica seguro, sabendo que Aquele que a tudo vê avaliou nossos planos; dirigiu nossos passos; pesou o espírito das coisas para, enfim, termos nossos desígnios estabelecidos.

Vem aí mais um ano e muito a fazer. Por dias e mais dias teremos que decidir muitas coisas. Será muito bom se não errarmos; se não sofrermos retrocessos e, ainda, as dores dos erros cometidos porque não confiamos os nossos planos ao Senhor.

Que Deus esteja conosco em todos os dias de 2027. Sobretudo, confiemos nEle.`,
    });
    x.avisos.itens = avisos([
      ["Feliz Ano Novo!", "O Pr. Hilário José e sua família desejam a todos os irmãos um bem-aventurado 2027, debaixo da graça do nosso Deus."],
      ["Adolescentes", "Elegeram a diretoria para 2027: **Presidente**: Giovanna Fernandes; **Vice-Pres.**: Bernardo Silva; **Secret.**: Isaac Pinzan; **Tes.**: Mel Melo."],
      ["Posse", "No primeiro dia do ano, todos os eleitos e designados para os diversos cargos e funções estarão automaticamente empossados. No primeiro boletim do ano, serão divulgados cada cargo, função e o responsável. Bom trabalho a todos."],
      ["Mudanças (I)", "O boletim dominical e outras informações sobre nossa igreja terão nova versão visual/virtual, a fim de melhor divulgarmos nossos ministérios."],
      ["Mudanças (II)", "Para atender a essas mudanças, líderes de todos os setores da igreja serão demandados para atualizar seus conteúdos de interesse geral e público. Contamos com a cooperação de todos."],
      ["Mudanças (III)", "Nossa gratidão aos irmãos Sem. Renan Bonacorso e Albert Junior, que estão trabalhando no propósito de melhor divulgarmos a Palavra de Deus no mundo virtual."],
      ["O último culto do ano (I)", "Será na próxima quinta-feira, 19h. Logo após, teremos nosso jantar, como sempre, por adesão. Já circula uma lista do que será necessário trazer por família. O evento é organizado pelas diaconisas da igreja."],
      ["O último culto do ano (II)", "Nele, ocorre aquele momento dos testemunhos, que são muito edificantes para a igreja. Mas não deixe de antecipar seu desejo de participar ao Pr. Aluízio Lourenço, que será o dirigente do culto."],
      ["Retiro de Carnaval", "Já fez sua inscrição ou confirmou sua participação? Não deixe para em cima da hora. Fale com o Pr. Aluízio ou Talita Lourenço e saiba mais a respeito."],
      ["Motivos de oração", "Dc. José Alves, internado em clínica de atenção permanente. Pelos demais idosos enfermos: Tereza Graça, Lourdes Rodrigues e Aryette Machado. Por novos casos médicos entre idosos: a mãe do Paulo Lima, ainda internada no Recife-PE; o pai do Luciano Paz; a mãe da Dca. Vera Nascimento, após tombo e fratura do fêmur; e a mãe e a tia da Daiane Tolentino, após acidente de carro em Anápolis-GO. Oremos permanentemente pelos projetos missionários da Igreja, constantes da última página deste boletim, e seus responsáveis e famílias.", "caixa"],
    ]);
    x.escala.linhas = linhasEscala([
      ["Pregador(a) da manhã", "Pb. Lucas Graça", "Pr. Hilário José"],
      ["Preg./Dir. Culto Infantil 9h", "Pr. Hilário José", "Pr. Aluízio/Talita"],
      ["Pregador(a) da noite", "Pr. César Donizete", "Pr. Hilário José"],
      ["Dirigente da noite", "Pr. Hilário José", "Pr. Hilário José"],
      ["Oficial de Plantão", "Pb. Jorge Bonacorso", "Dca. Selma Silva"],
      ["Operador de Som", "Mirelly Belo", "Ernesto Pinzan"],
      ["Portaria/Recepção", "Giovanna Fernandes", "Isaac Pinzan"],
    ]);
    x.escala.porteiros = porteiros(["Liliane Graça", "Dani Morais", "Dina Bonacorso", "Lina Gusmão", "Lívea Santos", "Dca. Rafaela A."]);
    x.semana.linhas = semanaLinhas([
      ["Preletor/Pregador", "Pr. Hilário José", "Recesso"], ["Dirigente da Oração", "Dca. Vera Nascimento", "Recesso"],
      ["Dirigente do Louvor", "Min. Louvor", "Recesso"], ["Operador de Som/Mult.", "Por escala", "Recesso"],
    ]);
    x.agenda.grupos = [
      { id: id("g"), titulo: "DEZEMBRO", itens: itensAgenda([
        ["31 (qui)", "19h", "Culto de Encerramento do Ano"],
      ]) },
      { id: id("g"), titulo: "JANEIRO 2027", itens: itensAgenda([
        ["1º (sex)", "-", "Feriado de Ano Novo"], ["3 (dom)", "19h", "Culto e Ceia do Senhor (vespertino)"],
        ["17 (dom)", "9h", "Culto e Ceia do Senhor (matutino)"], ["17 (dom)", "-", "Domingo Machado - Missionário"],
        ["24 (dom)", "-", "Domingo da Assistência Social"],
      ]) },
      { id: id("g"), titulo: "FEVEREIRO", itens: itensAgenda([
        ["6 (sab)", "-", "Retiro Espiritual (trabalho externo)"], ["7 (dom)", "19h", "Culto e Ceia do Senhor (vespertino)"],
        ["21 (dom)", "9h", "Culto e Ceia do Senhor (matutino)"], ["21 (dom)", "-", "Domingo Machado - Missionário"],
        ["25 (qui)", "19h", "Assembleia de Membros (videoconferência)"], ["28 (dom)", "-", "Domingo da Assistência Social"],
      ]) },
    ];
    anivDezembro(b);
  });

  const b20 = semana("2026-12-20", (b, x) => {
    b.versiculo = "...é que hoje vos nasceu, na cidade de Davi, o Salvador, que é Cristo, o Senhor.";
    b.versiculoRef = "Lucas 2.11";
    Object.assign(x.p1, {
      rotulo: "Pastoral", titulo: "Festas de Natal", autor: "",
      texto: `Gosto muito dessa época do ano, das festas de Natal e de Ano-Novo. Não tenho nada contra as compras, os passeios, as férias, enfim, desde que tudo esteja dentro das possibilidades de cada um. E quem pode mais que também compartilhe, para que todos possamos desfrutar um pouquinho desses momentos tão especiais na igreja e em família. Minha infância foi repleta de ocasiões assim, quando a casa ficava cheia e a mesa, embora simples, era farta de simbolismos. Parecia que todo mundo queria ficar feliz, vestir a roupa nova e abrir presentes. Muito bom mesmo.

Por isso, desde o mês passado, tenho escutado cantatas de Natal, as antigas, as que cantei, para lembrar. Aquece muito o meu coração ouvir as músicas que falam dos feitos de Deus na pessoa do Seu Filho, o Senhor Jesus. Natal é isto. É lembrar o quanto somos agraciados por termos um Salvador, o Cristo, que é o Senhor. Sim, estou lembrando aqui do anúncio que um anjo fez a alguns pastores: “...vos trago boa-nova de grande alegria, que o será para todo o povo: é que hoje vos nasceu, na cidade de Davi, o Salvador, que é o Cristo, o Senhor” (Lc 2.10-11).

Em todas as cantatas e hinos de Natal, reparo ser esse momento majestoso da melodia que orna o acontecimento. Primeiro, um anjo falou. Depois, uma milícia celestial glorificou. Fico imaginando como aquele lugar ficou cheio da glória de Deus com a multidão de anjos louvando, dizendo: “Glória a Deus nas maiores alturas, e paz na terra entre os homens, a quem ele quer bem” (Lc 2.14).

Ao deixarem aquele cenário glorioso, os pastores disseram uns aos outros: “Vamos até Belém e vejamos os acontecimentos que o Senhor nos deu a conhecer” (Lc 2.15). E constataram o que o anjo lhes havia anunciado. Resultado... “Voltaram, então, os pastores glorificando e louvando a Deus por tudo o que tinham ouvido e visto, como lhes fora anunciado” (Lc 2.20).

E nós, o que temos feito com o que temos visto e ouvido a respeito do nosso Salvador? A fé que temos nasce quando ouvimos a boa-nova de Cristo; e é por meio dela que nos apropriamos dos benefícios da graça de Deus (Rm 10.17; Ef 2.8). E nada se compara a ouvir a boa-nova da salvação. Por isso, devemos proclamar de todas as formas tão grande acontecimento. Em nossas celebrações e nos encontros familiares, lembremos que temos um Salvador, que morreu por nós, o Cristo, que é o nosso Senhor.`,
    });
    Object.assign(x.p2, {
      rotulo: "Segunda pastoral", titulo: "Família sob ataque", autor: "Pr. Hilário José",
      texto: `O enfraquecimento da instituição familiar enfraquece a sociedade e, posso até dizer, a humanidade. O ataque a essa célula-mãe de qualquer civilização tem o propósito de desestruturar aquela que é a grande porção de contentamento que temos nesta vida (Ec 9.9).

Nem tudo é família, e nem tudo é casamento. É necessário resgatarmos conceitos fundamentais sobre essa sagrada formação a partir do relato da criação (Gn 1.27-28; 2.18-24) e da doutrina dos apóstolos. Vejo que muitos problemas enfrentados dentro dos nossos lares poderiam ser resolvidos se aplicássemos os princípios bíblicos para o convívio familiar, assim como ensinou o apóstolo Paulo aos crentes de Éfeso e de Colossos (Ef 5.21-6.4; Cl 3.18-21), e o apóstolo Pedro em sua epístola (1Pe 3.1-7).

Quando aconselho casais em crise, ou mesmo quando ensino a respeito em Escola Dominical, costumo dizer que precisamos nos lembrar de que, além de marido e mulher, pais e filhos, somos crentes, servos de Cristo. Por isso, no casamento, precisamos também nos relacionar como irmãos em Cristo. No entanto, parece-me que nem sempre essa verdade é observada. Antes de sermos família aqui, somos família de Deus (Ef 2.19), família do céu, que vai adentrar a eternidade. Lembremo-nos, portanto, de aplicar a Palavra de Deus também dentro de nossas casas.

Eu e você conhecemos muitas famílias que se desfizeram e outras cuja convivência já não apresenta bom testemunho. Há relacionamentos familiares que se romperam há muito tempo, embora as aparências resistam. Vemos maridos distantes de suas esposas e filhos privados do convívio afetivo dos pais. Em algumas casas, a conveniência é a motivação, não o amor.

Como tudo chega a esse ponto? Creio que há um forte movimento que tem por finalidade enfraquecer as famílias. Os ataques vêm de todo lugar: de ideologias, de governos, de setores da sociedade ditos progressistas e até de dentro de determinadas “igrejas” que se afastaram do verdadeiro evangelho.

As ameaças à família estão bem perto. Sendo assim, fiquemos alertas. Conversemos em casa sobre as eventuais brechas que possam favorecer a entrada de inimigos em nossos lares. Façamos assim também na igreja. Tenho certeza de que esse é o desejo de Deus para o nosso bem.

Os ataques podem vir de fora, mas também de dentro, dos nossos próprios corações. Jesus apontou para a dureza do coração como razão para a dissolução da família (Mt 19.3-9). Portanto, que cada um cuide de si e cumpra o seu papel; e, assim, as famílias sejam fortalecidas.`,
    });
    x.avisos.itens = avisos([
      ["Feliz Natal!", "O Pr. Hilário José e sua família desejam a todos os irmãos um excelente dia de Natal, na presença de Jesus, o Cristo."],
      ["Juniores", "Elegeram a diretoria para 2027: **Presidente**: Isabella Lima; **Vice-Pres.**: Luísa Quinco; **1º Secret.**: Augustus Lourenço; **2ª Secret.**: Laura Silva; **Tes.**: Maria Fernanda."],
      ["Mulheres", "Como o mandato é para 2026 e 2027, relembramos a diretoria da UAF para o próximo ano: **Presidente**: Talita Lourenço; **Vice-Pres.**: Dca. Daniella Lima; **1ª Secret.**: Angelita Fortes; **2ª Secret.**: Raquel Pessoa; **1ª Tes.**: Andréia Alves; **2ª Tes.**: Dca. Selma Silva."],
      ["Culto de Natal", "Logo mais, com músicas natalinas e a participação de crianças que desejaram formar um quarteto; com encenação também."],
      ["O último culto do ano", "Será no dia 31 de dezembro, 19h. Logo após, teremos nosso jantar, como sempre, por adesão. Já circula uma lista do que será necessário trazer por família. O evento é organizado pelas diaconisas da igreja."],
      ["Bem-vindos!", "Estão conosco o Pb. Lucas Graça, a Bruna, o Tito e o Daniel, que ontem completou um aninho. Deixaram o vovô Hilário e a vovó Lili muito felizes."],
      ["Casos médicos recentes", "Oremos pelos pastores Samuel Cesarino (IEC Agronomia-RJ), Leônidas Duarte (Proj. Bom Samaritano), Oswaldo Lopes (IEC Camilópolis-SP) e Vanderli Carreiro (IEC Campinas-SP); também, pela mãe do nosso irmão Paulo Lima, Sra. Jaldaci Lima, internada após um AVC, inspirando muitos cuidados."],
      ["Dra. Carla Alves", "No dia 8 de novembro, nossa irmã Carla Alves defendeu sua tese na Universidade de Brasília e obteve o grau de doutora. Uma bela conquista! Parabéns! Que Deus a abençoe em outros desafios."],
      ["Curso de especialização", "Nossos dois fuzileiros navais, Jonathas Silva e Guilherme Moraes, foram aprovados para realizar curso de carreira no RJ. Que Deus os abençoe nessa nova etapa da vida naval."],
      ["Retiro de Carnaval", "Já fez sua inscrição ou confirmou sua participação? Não deixe para em cima da hora. Fale com o Pr. Aluízio ou Talita Lourenço e saiba mais a respeito."],
      ["Motivos de oração", "Dc. José Alves, internado em clínica de atenção permanente. Pelos demais idosos enfermos: Tereza Graça, Lourdes Rodrigues e Aryette Machado.", "caixa"],
    ]);
    x.escala.linhas = linhasEscala([
      ["Pregador(a) da manhã", "Pr. Aluízio Lourenço", "Pb. Lucas Graça"],
      ["Preg./Dir. Culto Infantil 9h", "Dca. Vera/Dca. Rafaela", "Pr. Hilário José"],
      ["Pregador(a) da noite", "Pr. Hilário José", "Pr. César Donizete"],
      ["Dirigente da noite", "Pr. Hilário José", "Pr. Hilário José"],
      ["Oficial de Plantão", "Pb. Jorge Bonacorso", "Pb. Ricardo Santos"],
      ["Operador de Som", "Ernesto Pinzan", "Mirelly Belo"],
      ["Portaria/Recepção", "Bianca Pessoa", "Giovanna Fernandes"],
    ]);
    x.escala.porteiros = porteiros(["Pb. Ricardo R.", "Mauro Dino", "Pb. Vagner Fortes", "Maicon Lima", "Pedro Ivo", "Dc. Aurélio M."]);
    x.semana.linhas = semanaLinhas([
      ["Preletor/Pregador", "Pr. Hilário José", "Recesso"], ["Dirigente da Oração", "Dca. Silva Silva", "Recesso"],
      ["Dirigente do Louvor", "Min. Louvor", "Recesso"], ["Operador de Som/Mult.", "Por escala", "Recesso"],
    ]);
    x.agenda.grupos = [
      { id: id("g"), titulo: "DEZEMBRO", itens: itensAgenda([
        ["25 (sex)", "-", "Natal em Família"], ["31 (qui)", "19h", "Culto de Encerramento do Ano"],
      ]) },
      { id: id("g"), titulo: "JANEIRO 2027", itens: itensAgenda([
        ["1º (sex)", "-", "Feriado de Ano Novo"], ["3 (dom)", "19h", "Culto e Ceia do Senhor (vespertino)"],
        ["17 (dom)", "9h", "Culto e Ceia do Senhor (matutino)"], ["17 (dom)", "-", "Domingo Machado - Missionário"],
        ["24 (dom)", "-", "Domingo da Assistência Social"],
      ]) },
      { id: id("g"), titulo: "FEVEREIRO", itens: itensAgenda([
        ["6 (sab)", "-", "Retiro Espiritual (trabalho externo)"], ["7 (dom)", "19h", "Culto e Ceia do Senhor (vespertino)"],
        ["21 (dom)", "9h", "Culto e Ceia do Senhor (matutino)"], ["21 (dom)", "-", "Domingo Machado - Missionário"],
      ]) },
    ];
    anivDezembro(b);
  });

  const b13 = semana("2026-12-13", (b, x) => {
    b.versiculo = "Se o Senhor não edificar a casa, em vão trabalham os que a edificam; se o Senhor não guardar a cidade, em vão vigia a sentinela.";
    b.versiculoRef = "Salmo 127.1";
    Object.assign(x.p1, {
      rotulo: "Pastoral", titulo: "Casar ou não casar", autor: "",
      texto: `Esse será o primeiro tema das aulas sobre casamento e família em nossa Escola Dominical de Verão, que começa hoje. A primeira aula busca mostrar quanto uma reflexão feita antes do casamento pode evitar problemas depois que a aliança foi assumida. A experiência pastoral não deixa dúvidas quanto à importância do preparo para a vida conjugal. Temos visto muitos casamentos sofridos, e não são poucos os que se desfazem, trazendo tristeza e outras consequências dolorosas para as famílias, para a igreja e para a sociedade. Cremos, portanto, ser necessário iniciar a série de estudos falando sobre o que é o casamento, suas implicações e responsabilidades. Quem pretende casar precisa conhecer tanto a bênção que é essa instituição divina quanto os compromissos que assume ao formar uma família.

Como disse, a experiência pastoral ensina muito sobre o casamento. O pastor lida com crises familiares de toda ordem. As que mais frequentemente chegam ao gabinete dizem respeito à convivência entre marido e mulher. Em algumas situações, fica evidente que teria sido melhor adiar o casamento ou mesmo reconsiderar a decisão de casar. Antes, porém, devo dizer que creio na instituição casamento porque procede da vontade de Deus. Creio também que é possível vivê-lo com alegria, mesmo sendo nós imperfeitos. Há casais que caminham juntos por décadas e assim testemunham o quanto é um privilégio a vida em família. Por isso, incentivo os jovens a buscarem a vontade de Deus a esse respeito e, sendo o caso, a caminharem para o casamento. Entretanto, Jesus e Paulo também dão lugar à vida solteira como uma maneira honrosa de servir ao Senhor (Mt 19.10-12; 1Co 7.7-9,32-35). É preciso, pois, ponderar com seriedade. Quem deseja casar deve perguntar a si mesmo se está disposto a guardar fidelidade, a servir, a receber correção e a rever hábitos que ferem o outro. Quando há recusa persistente em assumir essas responsabilidades, convém tratar disso antes de dar um passo cujas consequências alcançarão o outro e toda a família.

Sei que esse é um tema difícil. Contudo, deve ser tratado, sobretudo na igreja, à luz da verdade e da autoridade das Escrituras. E é possível fazê-lo com franqueza e cuidado. Que assim Deus nos abençoe nessas aulas; que nossas famílias sejam fortalecidas; e que outras famílias sejam formadas segundo a vontade de Deus.`,
    });
    Object.assign(x.p2, {
      rotulo: "Segunda pastoral", titulo: "Não desfaça o casamento", autor: "Pr. Hilário José",
      texto: `O casamento não deve ser desfeito. É premissa bíblica. Jesus disse: “Portanto, o que Deus ajuntou não o separe o homem” (Mt 19.6). Ninguém está autorizado a desfazer o que foi consagrado diante de Deus. Ainda que alguém presuma ter sido melhor não haver casado, uma vez casado, cabe-lhe honrar ao Senhor na aliança que assumiu, preservando-a. Até há cláusulas de exceção para a dissolução do casamento, mas são exceções, e poucas (Mt 5.32; 19.9; 1 Co 7.12-15). O apartar-se não deve ser por qualquer motivo e, prioritariamente, deve-se sempre buscar a reconciliação, não o rompimento (1Co 7.11). Vejam como as Escrituras impõem resguardar o casamento de separações por motivos banais e/ou oportunistas.

Mas, como tenho dito, observo que muitos problemas de ordem conjugal podem ser evitados quando se esclarece, de antemão, o que o casamento exige. Isso inclui perguntar com honestidade se estamos dispostos a assumir as responsabilidades da vida a dois. E tal ponderação não é para desestimular o desejo por formar uma família; antes, serve para tratar o assunto cobrindo todos os aspectos que o envolvem.

Já presenciei situações em que um marido ou uma esposa demonstrava forte resistência ao que a vida conjugal exige. Tal despreparo pode ser trabalhado com instrução e aconselhamento, inclusive durante o casamento. Também, há o caso da recusa persistente em ouvir, reconhecer o próprio erro e mudar. É lamentável ver alguém que, mesmo cedendo em alguma coisa, o faz com tanto ressentimento e mágoa que passa a viver o casamento como se fosse uma prisão. A vida conjugal é uma das grandes porções de contentamento que Deus nos concede nesta vida (Sl 128; Pv 5.18-19; 18.22; Ec 9.9). É triste, por isso, ver casamentos sendo “empurrados”, como se o máximo que se pudesse esperar deles fosse que se tornassem suportáveis.

Em muitos desses casos, uma pergunta importante ficou para depois: convém casar? É antes de casar que essa pergunta precisa ser feita, com tempo e honestidade para aguardar a resposta.

Há muito a celebrar na vida conjugal. Nela, podemos encontrar companhia para enfrentar a solidão, intimidade para dialogar com confiança e amparo nos dias difíceis. Os filhos, quando vêm, são herança e galardão do Senhor (Sl 127.3). E há algo ainda mais sublime nessa união. Ao falar do amor que se entrega pelo bem do outro, Paulo vê no casamento uma figura do relacionamento entre Cristo e sua Igreja (Ef 5.25-33). É à luz desse amor que aprendemos a cuidar um do outro e a renovar, nos gestos de cada dia, a alegria de tão feliz aliança.`,
    });
    x.avisos.itens = avisos([
      ["Café da manhã", "Oferecido nesta manhã, no Espaço Machado, acontece para agradecermos a Deus pelos aniversariantes do último trimestre do ano."],
      ["Culto de Natal", "Será no próximo domingo, à noite, 19h. Celebremos o grande evento da História: “...é que hoje vos nasceu, na cidade de Davi, o Salvador, que é Cristo, o Senhor” (Lc 2.11)."],
      ["O último culto em 2026", "Será no dia 31 de dezembro, 19h. Logo após, teremos nosso jantar, como sempre, por adesão. Logo, uma lista do que será necessário trazer, por família, será organizada pelas diaconisas da igreja."],
      ["Planeje", "A maioria dos líderes já foram designados ou eleitos, o que permite antecipar os planos específicos para o próximo ano. Planeje e não deixe de antecipar ao Pr. Hilário José as datas para eventos de interesse geral. Vamos deixar todas as atividades da igreja bem organizadas."],
      ["Escola Dominical de Verão I", "Inicia hoje, para classes de adolescentes, jovens, jovens casados, homens e mulheres, no templo, em conjunto. O Depto. Infantil permanecerá em aulas regulares, com suas adaptações necessárias."],
      ["Escola Dominical de Verão II", "**Casamento e família**\n\nNesse período de verão, os pastores da igreja ministrarão sobre temas afetos às condições da vida em família. Esse assunto é permanente nesta igreja, pois entendemos que uma igreja forte é formada por famílias também fortes. As aulas serão transmitidas e gravadas para que fiquem registradas."],
      ["Gratificação de Natal", "Desejamos ofertar aos missionários vinculados à igreja uma ajuda natalina, até o próximo domingo. Interessados em ajudar, falar com o Pr. Hilário José."],
      ["Gratidão I", "Deixaram o nosso convívio, porque mudaram de cidade, os irmãos da família Gomes da Silva e o Guilherme Moraes. Em breve, pelo mesmo motivo, partirá o Jonathas Silva. Esta igreja é imensamente grata a eles pelo tempo em que serviram por aqui. “Deus vos guarde pelo Seu poder, seja sempre ao vosso lado...”."],
      ["Jovens", "Elegeram a diretoria para 2027 – **Presidente**: Hélène Amorim; **Vice-Pres.**: Andressa Santos; **Secretária**: Mirelly Belo; **Tesoureira**: Grazielly Belo."],
      ["Motivos de oração", "Dc. José Alves, internado em clínica de atenção permanente. Agradecendo a Deus pela existência desta igreja que a tantos tem abençoado. Pelos demais idosos, enfermos: Tereza Graça, Lourdes Rodrigues e Aryette Machado.", "caixa"],
    ]);
    x.escala.linhas = linhasEscala([
      ["Pregador(a) da manhã", "Pr. Aluízio Lourenço", "Pr. Aluízio Lourenço"],
      ["Preg./Dir. Culto Infantil 9h", "Sem. Renan/Alexandra", "Dca. Vera/Dca. Rafaela"],
      ["Pregador(a) da noite", "Pr. Aluízio Lourenço", "Pr. Hilário José"],
      ["Dirigente da noite", "Pr. Aluízio Lourenço", "Pr. Hilário José"],
      ["Oficial de Plantão", "Dca. Rafaela Amorim", "Pb. Jorge Bonacorso"],
      ["Operador de Som", "Mirelly Belo", "Ernesto Pinzan"],
      ["Portaria/Recepção", "Isaac Pinzan", "Bianca Pessoa"],
    ]);
    x.escala.porteiros = porteiros(["Dandara Basílio", "Hélène Amorim", "Sem. Isabel Santos", "Juliana Almeida", "Maria José", "Dca. Vera N."]);
    x.semana.linhas = semanaLinhas([
      ["Preletor/Pregador", "Pr. Hilário José", "Recesso"], ["Dirigente da Oração", "Pb. Jairo Silva", "Recesso"],
      ["Dirigente do Louvor", "Min. Louvor", "Recesso"], ["Operador de Som/Mult.", "Por escala", "Recesso"],
    ]);
    x.agenda.grupos = [
      { id: id("g"), titulo: "DEZEMBRO", itens: itensAgenda([
        ["20 (dom)", "9h", "Culto e Ceia do Senhor"], ["20 (dom)", "19h", "Culto de Natal"],
        ["25 (sex)", "-", "Natal em Família"], ["31 (qui)", "19h", "Culto de Encerramento do Ano"],
      ]) },
      { id: id("g"), titulo: "JANEIRO 2027", itens: itensAgenda([
        ["1º (sex)", "-", "Feriado de Ano Novo"], ["3 (dom)", "19h", "Culto e Ceia do Senhor (vespertino)"],
        ["17 (dom)", "9h", "Culto e Ceia do Senhor (matutino)"], ["17 (dom)", "-", "Domingo Machado - Missionário"],
        ["24 (dom)", "-", "Domingo da Assistência Social"],
      ]) },
      { id: id("g"), titulo: "FEVEREIRO", itens: itensAgenda([
        ["6 (sab)", "-", "Retiro Espiritual (trabalho externo)"], ["7 (dom)", "19h", "Culto e Ceia do Senhor (vespertino)"],
      ]) },
    ];
    anivDezembro(b);
  });

  const foto = (nome: string, legenda?: string) => ({ id: id("ft"), src: `/boletins/2026-12-06-${nome}.jpg`, ...(legenda ? { legenda } : {}) });
  const b06 = semana("2026-12-06", (b, x) => {
    b.versiculo = "Sabei que o Senhor é Deus; foi ele quem nos fez, e dele somos; somos o seu povo e rebanho do seu pastoreio.";
    b.versiculoRef = "Salmo 100.3";
    Object.assign(x.p1, {
      titulo: "IEC de Brasília – 54 anos", autor: "",
      fotos: [foto("primeiro-grupo", "O primeiro grupo"), foto("construcao-templo", "A construção do templo"), foto("trabalho-tomando-forma", "O trabalho tomando forma"), foto("hoje-em-dia", "Hoje em dia")],
      texto: `O dia 10 de dezembro de 1972 é uma data marcante na vida da Primeira Igreja Evangélica Congregacional de Brasília. Trata-se do início de uma longa jornada, da qual participou um grupo de cristãos que fixou residência na Capital Federal e que sentiu a necessidade de estender no Planalto Central a tenda erguida pelo casal missionário Sarah e Robert Kalley, que chegou ao Rio de Janeiro em maio de 1855. Após sucessivas reuniões nos lares dos irmãos, o destemido grupo reuniu-se em assembleia para a organização da igreja. Isso aconteceu no Colégio Abraão Lincoln, situado na Avenida L2 Sul – SQ 607 – Bloco A, sob a presidência do reverendo Hospírio Alves da Silva. Procedeu-se à leitura bíblica de Atos dos Apóstolos 1.1-2; logo em seguida, houve uma palavra explicativa acerca do motivo da reunião, passando-se à leitura, discussão e aprovação do Estatuto.

Passados 54 anos, esta igreja ainda pode contemplar o rastro de fé e perseverança deixado pelos pastores, demais oficiais, líderes e membros que por aqui labutaram. As dificuldades enfrentadas não foram suficientes para cessar o avanço de um povo vitorioso chamado para proclamar a Palavra de Deus. Hoje a 1ª IEC de Brasília conta com membros e congregados, num misto de gente de todas as épocas, inclusive com alguns que estavam entre os fundadores do trabalho.`,
    });
    Object.assign(x.p2, {
      rotulo: "Continuação da pastoral", titulo: "",
      autor: "Pr. Hilário José\n(texto em parte adaptado e ampliado – antes, sob autoria da Mis. Raquel Villela Alves)",
      fotos: [foto("culto-1"), foto("culto-2")],
      texto: `Seguindo-se ao que já fizeram nossos precursores, ampliamos os trabalhos entre congregações e diversas parcerias missionárias, como pode ser visto na última página deste boletim. Para nós, uma prova irrefutável da presença e aprovação de Deus ao que nos esforçamos por fazer acontecer aqui, sempre sob a graça e a poderosa mão do sustentador da obra, o Senhor Jesus Cristo.

É um privilégio pertencer a esta igreja, de uma história bonita, de um legado de tanta gente que por aqui tem passado e deixado marcas que se somam aos que neste momento amam servir a Cristo aqui. E uma grande alegria surge nas últimas duas décadas: as crianças que Deus tem-nos permitido ver crescer entre nós. Criança é vida para a igreja. De alguma forma que não sei dizer como acontece, a Bíblia afirma que os pequeninos são meio de Deus fazer emudecer os inimigos: “Da boca de pequeninos e crianças de peito suscitaste força, por causa dos teus adversários, para fazeres emudecer o inimigo e o vingador” (Sl 8.2). Então, as tenho como sinal de Deus, de que Ele está conosco, de que nos protege e afasta os adversários. Vi muitas nascerem, e que hoje, adolescentes ou jovens, já assumem lugares antes vazios. Que bênção! Deus continua sinalizando por meio dessa turma pequena Sua graça sobre nós. Que venham mais! É a igreja que se renova, que demonstra vivacidade, ação de Deus no presente e provisão para o futuro. Não estaria seguro no ministério onde as crianças não estivessem florescendo. Mas elas estão por aí. Força de Deus. Que bom!

Por tudo isto estamos celebrando. Celebrem conosco também as maravilhas de Deus. Entremos por Suas portas com ações de graça e nos Seus átrios com hinos de louvor. Ele é bom e Sua misericórdia dura para sempre e de geração em geração a Sua fidelidade (Sl 100).

A IEC de Brasília é filiada à União das Igrejas Evangélicas Congregacionais do Brasil – UIECB.`,
    });
    x.avisos.itens = avisos([
      ["União de Homens", "Elegeu sua diretoria para 2027, que ficou assim: **Presidente**: Rubens Santos; **Vice-pres.**: Pb. Ricardo Santos; **Secretário**: Sem. Paulo Lima; **Tesoureiro**: Ernesto Pinzan."],
      ["IECB · 54 anos", "Estamos em festa. Na sexta-feira, realizamos nossa noite de confraternização, com jantar; no sábado, o primeiro culto e hoje encerramos com mais um culto, à noite. Que Deus receba todo nosso preito de gratidão. Somente a Ele a glória!"],
      ["Retiro de Carnaval", "É logo ali, já na primeira quinzena de fevereiro/2027 e os interessados devem antecipar-se em confirmar participação com o Pr. Aluízio/Talita Lourenço; o que permitirá planejamento e decisões. **Atenção: as vagas são limitadas.**"],
      ["Fraldas no varal", "Mais um bebê a caminho! O terceiro dos irmãos Pr. Aluízio e Talita Lourenço. Filhos são herança do Senhor, galardão, presente do céu; por isso, estamos muito alegres (Salmo 127.3)."],
      ["Ceia do Senhor", "Durante o culto vespertino. Preparam a mesa as diaconisas Vera Nascimento e Daniella Lima."],
      ["Café da manhã dos aniversariantes", "No próximo domingo, 9h, no Espaço Machado, quando iremos agradecer a Deus pelas vidas dos aniversariantes do último trimestre do ano."],
      ["Bazar missionário", "Ainda está funcionando o nosso Bazar Missionário. Faça uma visitinha. Tem coisa boa lá."],
      ["Gratificação de Natal", "Desejamos ofertar aos missionários vinculados à igreja uma ajuda natalina, até o dia 20 deste mês. Interessados em ajudar, falar com o Pr. Hilário José."],
      ["Motivos de oração", "Dc. José Alves, internado em clínica de atenção permanente. Agradecendo a Deus pela existência desta igreja que a tantos tem abençoado.", "caixa"],
    ]);
    const a54 = x.avisos.itens.find((a) => a.titulo.startsWith("IECB"));
    if (a54) Object.assign(a54, { imagem: "/boletins/2026-11-29-iecb-54-anos.jpg", imagemAlt: "Cartaz dos 54 anos da IEC de Brasília: cultos em 5 e 6 de dezembro de 2026, às 19h" });
    x.escala.linhas = linhasEscala([
      ["Pregador(a) da manhã", "Ativid. suspensa", "Pr. Aluízio Lourenço"],
      ["Preg./Dir. Culto Infantil 9h", "Ativid. suspensa", "Sem. Renan/Alexandra"],
      ["Pregador(a) da noite", "Pr. Eleazar Duarte", "Pr. Aluízio Lourenço"],
      ["Dirigente da noite", "Pr. Hilário José", "Pr. Aluízio Lourenço"],
      ["Oficial de Plantão", "Pb. Ricardo Santos", "Dca. Rafaela Amorim"],
      ["Operador de Som", "Sem. Paulo/Mauro D.", "Mirelly Belo"],
      ["Portaria/Recepção", "Bianca e Isabella", "Isaac Pinzan"],
    ]);
    x.escala.porteiros = porteiros(["Angelita Fortes", "Dca. Dani Lima", "Dominiky Lima", "Grazielly Silva", "Uilima Rodrigues", "Sem. Rubens S."]);
    x.semana.linhas = semanaLinhas([
      ["Preletor/Pregador", "Pr. Aluízio Lourenço", "Recesso"], ["Dirigente da Oração", "Dca. Ozanilda Santos", "Recesso"],
      ["Dirigente do Louvor", "Min. Louvor", "Recesso"], ["Operador de Som/Mult.", "Por escala", "Recesso"],
    ]);
    x.agenda.grupos = [
      { id: id("g"), titulo: "DEZEMBRO", itens: itensAgenda([
        ["5 (sab)", "19h", "Culto de Gratidão a Deus – IECB 54 Anos"], ["6 (dom)", "-", "Recesso da Escola Dominical"], ["6 (dom)", "19h", "Culto e Ceia do Senhor – IECB 54 Anos"],
        ["13 (dom)", "9h", "Café da Manhã – aniversariantes do trimestre"], ["13 (dom)", "10h20", "Início da Escola Dominical de Verão"],
        ["20 (dom)", "9h", "Culto e Ceia do Senhor"], ["20 (dom)", "19h", "Culto de Natal"],
        ["25 (sex)", "-", "Natal em Família"], ["31 (qui)", "19h", "Culto de Encerramento do Ano"],
      ]) },
      { id: id("g"), titulo: "JANEIRO 2027", itens: itensAgenda([
        ["1º (sex)", "-", "Feriado de Ano Novo"], ["3 (dom)", "19h", "Culto e Ceia do Senhor (vespertino)"],
        ["17 (dom)", "9h", "Culto e Ceia do Senhor (matutino)"], ["17 (dom)", "-", "Domingo Machado - Missionário"],
      ]) },
    ];
    const aniv = b.paginas.flatMap((pg) => pg.blocos).find((bl) => bl.tipo === "aniversariantes");
    if (aniv && aniv.tipo === "aniversariantes") {
      aniv.titulo = "ANIVERSARIANTES DE DEZEMBRO";
      aniv.linhas = [
        ["2", "Dc. Ricardo Bernardino de Lima"], ["6", "Cidália Varela"], ["7", "César Gabriel Scherpel\nDavi Tomiello Gomes da Silva"],
        ["10", "Cas. Leonardo e Dandara (10 anos)\nHelena Gomes Quinco"],
        ["11", "Maria Fernanda Rodrigues Santos\nRubens Ferreira dos Santos\nCas. Wescley e Luciana (22 anos)"],
        ["12", "Paulo Henrique do Ó Lima\nCas. Wanderson e Dca. Rafaela (28 anos)\nCas. Gleuber e Naranrry (10 anos)"],
        ["14", "Pb. Jairo Rodrigues da Silva\nTereza Bispo da Graça\nDébora dos Santos Barbosa Tolentino"],
        ["16", "Cas. Hugo e Dayane Sant’Anna (9 anos)\nAugustus Rodrigues Lourenço"], ["17", "Cas. Pb. Jorge e Dina (38 anos)"],
        ["18", "Cas. Pb. Jairo e Moema (55 anos)"], ["21", "Maria Ednalda Tomaz Bonacorso\nCas. Renan e Stefanie Alves (13 anos)"],
        ["23", "Gabriel Martins Rocha"], ["26", "Mariana de Barros Rodrigues da Silva"], ["27", "Rebeca Soares Fortes\nElias Brandão de Souza"],
        ["28", "Lucas Cordeiro Nascimento Bispo da Graça"], ["30", "Cas. Leandro e Daiany (17 anos)"],
      ].map(([dia, nomes]) => ({ id: id("an"), dia: dia!, nomes: nomes! }));
    }
  });

  const b29 = semana("2026-11-29", (b, x) => {
    b.versiculo = "E perseveravam na doutrina dos apóstolos e na comunhão, no partir do pão e nas orações. Em cada alma havia temor… Todos os que creram estavam juntos…";
    b.versiculoRef = "Atos 2.42-44";
    Object.assign(x.p1, {
      titulo: "Inimigos internos e externos", autor: "",
      texto: `*“Como cidade derribada, que não tem muros, assim é o homem que não tem domínio próprio” (Pv 25.28).*

Ao ler esse provérbio, fiquei pensando numa cidade sem muros, não por opção, mas porque foram derrubados. É aquele local, outrora protegido e que, de repente, perde sua fortaleza e suas contenções ao inimigo, que atacou e foi bem sucedido.

Pensei também que domínio próprio é uma evidência de quem tem o Espírito. Está na lista de Paulo: “Mas o fruto do Espírito é: amor, alegria, paz, longanimidade, benignidade, bondade, fidelidade, mansidão, domínio próprio...” (Gl 5.22,23).

A cidade é você mesmo. Os inimigos, são muitos, os internos e os externos. Entretanto, creio que ao falar de domínio próprio o provérbio refere-se a inimigos internos, coisas da gente mesmo, que nos enfraquecem e abrem portas a outros inimigos. Assim, aprendo que a vida é derribada quando não sabemos armar barreiras internas aos inimigos externos. E vejo muita gente assim, que não sabe refrear-se, conter-se, dominar-se. Alguém sem muros, sem proteção, vulnerável.

A questão primária é que gente assim não soube, antes, dominar-se. Segundo o provérbio, é o domínio próprio que nos protege. Certamente, é a presença do Espírito que nos garante resistência aos inimigos. Então, procure andar na presença de Deus. Deixe-O cuidar do seu coração, dos seus pensamentos, das suas emoções. Quando o Espírito domina, todas as nossas fortalezas se erguem e resistem a tudo o que se levanta contra nós. Faça como Davi, depois de haver cometido grande pecado contra Deus; mas orou: “Cria em mim, ó Deus, um coração puro e renova dentro de mim um espírito inabalável” (Sl 51.10). O termo em hebraico (*nakon*) indica um espírito preparado, constante e que não se curva diante das pressões. É exatamente a ideia de algo de dentro que nos protege contra o que vem de fora. É algo que precisa ser renovado – um espírito inabalável –, contra o qual os inimigos não mais poderão prevalecer.

Quem não é capaz de autodomínio é como aquela cidade derribada, sem muros, sujeita a todos os inimigos que queiram entrar e sair quando bem entenderem. Por isso, “melhor é o longânimo do que o herói da guerra, e o que domina o seu espírito, do que o que toma uma cidade” (Pv 16.32).`,
    });
    Object.assign(x.p2, {
      titulo: "Em Jesus confiar, sua lei observar...", autor: "Pr. Hilário José",
      texto: `Já quase entramos no último mês do ano. Quando chega essa época, agradeço muito a Deus pelas oportunidades de servi-Lo na igreja. Foram muitos dias dedicados ao Seu Reino; e isto é muito bom. Cansa um pouco, exige o que nem sempre temos, mas no final é muito bom.

Aqui, temos conseguido ser regulares e disciplinados no que devemos ser. Uma igreja não precisa, senão, perseverar no que é seu dever, em sinal de obediência (At 2.42). O mais, Deus sempre faz, seja em nossa mútua cooperação, no dia a dia dos cultos, dos encontros, enfim, ou nas coisas de cada um. Sim, temos as nossas necessidades. Jesus sabe disso e observou que o Pai dEle também sabe; por isso, advertiu-nos a não andarmos ansiosos de coisa alguma (Lc 12.22-31). Garantiu cuidar de nós enquanto nos comprometemos com o que é do Seu Reino.

E essa dinâmica funciona muito bem; mas claro, é uma questão de fé. Crer é essencial para agradar a Deus (Hb 11.6). Quem não crê, inverte a ordem das coisas: primeiro eu, depois o Reino. E assim, vejo muita gente deixando de exercer e ser alvo do poder de Deus, que sabe e supre cada uma das nossas necessidades em Cristo Jesus (Fp 4.19).

Portanto, oro para que corações se convertam a Deus, à Sua vontade em primeiro lugar. Creio ser esta a vontade expressa dEle a fim de que experimentemos como é seguro andar de acordo com Seus desígnios.

Ainda bem que aqui temos bons testemunhos dos que insistem em servir, mesmo rodeados de todos os apelos desta vida aqui. Ao longo de alguns anos, vejo muitas vidas sendo transformadas, e atribuo tudo isto à fidelidade de Deus e à confiança que depositaram na Sua Palavra. Esperaram e ainda esperam nEle; portanto, não têm dúvidas de que devem continuar servindo a esse Deus tão bom e que tanto se agrada daqueles que confiam na Sua permanente providência. “Porque, quanto ao Senhor, seus olhos passam por toda a terra, para mostrar-se forte para com aqueles cujo coração é totalmente dele...” (2Cr 16.9).

Tenho visto a Palavra de Deus cumprir-se nesta igreja local. As famílias que perseveram, vejo-as prosperando em tudo. Mais cedo ou mais tarde, o que precisamos nos é concedido, abundantemente. E sempre são os mais novos na fé que ficam surpresos com as manifestações do poder de Deus. Já aprendem como é bom crer e observar, sem vacilar.

Como diz um certo hino:

*“Em Jesus confiar,*
*Sua lei observar.*
*Oh, que gozo, que bênção, que paz!*
*Satisfeito guardar*
*Tudo quanto ordenar*
*Alegria perene nos traz”*
(Salmos e Hinos 439).

Que assim seja.`,
    });
    x.avisos.itens = avisos([
      ["Juniores em ação (I)", "Desde ontem, nossos juniores estão dirigindo seu primeiro congresso. Que bênção ver os não tão pequeninos amando o que fazem nesta igreja. À conselheira Juliana Rodrigues, à diretoria, e a todos os demais, nossos cumprimentos. Prossigam."],
      ["Juniores em ação (II)", "Hoje, durante o tempo de aula na Escola Dominical, os juniores estarão realizando evangelismo nos arredores da igreja. Quem desejar acompanhá-los, está liberado das aulas."],
      ["Recessos", "Como fazemos nos finais de ano, a partir do próximo mês, estão suspensas as atividades de sexta-feira e das manhãs de consagração aos domingos. Ano que vem, tudo volta ao normal."],
      ["Confraternização", "Será na próxima sexta-feira, 19h, durante um jantar em restaurante próximo. Fale com o Pb. Jorge Bonacorso e saiba como participar, o local etc. É imprescindível confirmar a presença."],
      ["Escola Dominical – Anotar!", "No próximo domingo, **6/12, não teremos atividades pela manhã**, a fim de que, na noite anterior, todos possam aproveitar melhor o coquetel que será oferecido logo após o primeiro culto de aniversário da igreja. A **Escola Dominical de Verão iniciará no segundo domingo de dezembro, 13/12**, logo após o **café da manhã dos aniversariantes** do último trimestre do ano, que iniciará às 9h.", "destaque"],
      ["Bazar missionário", "Durante os dois dias de programação de aniversário da igreja, funcionará o nosso Bazar Missionário. A irmã Silvana Silva aguarda as doações. Fale com ela e participe."],
      ["Motivos de oração", "Por casos médicos: Cíntia Nascimento, cunhada do Pr. Hilário José; Tereza Pereira, mãe da Dca. Ozanilda Santos; Dc. José Alves, internado em clínica de atenção permanente. Por irmãos que talvez você não conheça, mas que carecem da nossa intercessão: Margarida França; Rossana Marins; Tati BS.", "caixa"],
    ]);
    // o cartaz dos 54 anos vem logo abaixo da Confraternização, como no PDF
    const confra = x.avisos.itens.find((a) => a.titulo === "Confraternização")!;
    confra.imagem = "/boletins/2026-11-29-iecb-54-anos.jpg";
    confra.imagemAlt = "Cartaz: IEC de Brasília, 54 anos de organização. Você e sua família são nossos convidados! 5 e 6 de dezembro de 2026, sábado e domingo, às 19h. Pregação nos dois cultos: Pr. Eleazar Duarte, diretor do Projeto Zero. Sábado, 5 de dezembro: participação do Coral Adorai, da Igreja Presbiteriana Central de Águas Claras – DF. SHCS SQ 415, Templo, Asa Sul. Venha celebrar conosco!";
    x.escala.linhas = linhasEscala([
      ["Pregador(a) da manhã", "Congresso de Juniores", "Ativid. suspensa"],
      ["Preg./Dir. Culto Infantil 9h", "Dca. Selma/Dca. Rafaela", "Ativid. suspensa"],
      ["Pregador(a) da noite", "Congresso de Juniores", "Ativid. suspensa"],
      ["Dirigente da noite", "Congresso de Juniores", "Pr. Hilário José"],
      ["Oficial de Plantão", "Pb. José Mauro", "Pr. Eleazar Duarte"],
      ["Operador de Som", "Mirelly Belo", "Sem. Paulo/Mauro D."],
      ["Portaria/Recepção", "Congresso de Juniores", "Giovanna Fernandes"],
    ]);
    x.escala.porteiros = porteiros(["Andressa Santos", "Mylene Fernandes", "Dca. Ozanilda S.", "Raquel Pessoa", "Sem. Renata Souza", "Silvana Ramos"]);
    x.semana.linhas = semanaLinhas([
      ["Preletor/Pregador", "Pr. Hilário José", "Recesso"], ["Dirigente da Oração", "Pr. Aluízio Lourenço", "Recesso"],
      ["Dirigente do Louvor", "Min. Louvor", "Recesso"], ["Operador de Som/Mult.", "Por escala", "Recesso"],
    ]);
    x.agenda.grupos = [
      { id: id("g"), titulo: "DEZEMBRO", itens: itensAgenda([
        ["4 (sex)", "19h", "Jantar de Confraternização IECB"], ["5 (sab)", "19h", "Culto de Gratidão a Deus – IECB 54 Anos"],
        ["6 (dom)", "-", "Recesso da Escola Dominical"], ["6 (dom)", "19h", "Culto e Ceia do Senhor – IECB 54 Anos"],
        ["13 (dom)", "9h", "Café da Manhã – aniversariantes do trimestre"], ["13 (dom)", "-", "Início da Escola Dominical de Verão"],
        ["20 (dom)", "9h", "Culto e Ceia do Senhor"], ["20 (dom)", "19h", "Culto de Natal"],
        ["25 (sex)", "-", "Natal em Família"], ["31 (qui)", "19h", "Culto de Encerramento do Ano"],
      ]) },
      { id: id("g"), titulo: "JANEIRO 2027", itens: itensAgenda([["1º (sex)", "-", "Feriado de Ano Novo"], ["3 (dom)", "19h", "Culto e Ceia do Senhor"]]) },
    ];
  });

  const b22 = semana("2026-11-22", (b, x) => {
    b.versiculo = "…tomai toda a armadura de Deus, para que possais resistir no dia mau e, depois de terdes vencido tudo, permanecer inabaláveis.";
    b.versiculoRef = "Efésios 6.13";
    x.avisos.itens = x.avisos.itens.filter((a) => a.titulo !== "Martelando a Palavra");
  });

  const b15 = semana("2026-11-15", (b, x) => {
    b.versiculo = "Cada um contribua segundo tiver proposto no coração, não com tristeza ou por necessidade; porque Deus ama a quem dá com alegria.";
    b.versiculoRef = "2 Coríntios 9.7";
    Object.assign(x.p1, {
      titulo: "Somente obedecer", autor: "",
      texto: `Penso que esta igreja nem precisaria ser instada sobre engajamento com a obra missionária. Desde há muito, boa parte dos nossos esforços tem sido dedicada a projetos missionários; desde o envio ao campo, o apoio financeiro e as orações. Creio ser este um fator que determina a vitalidade de um ministério local.

Falar de missões não deveria ser algo extraordinário, somente observado em eventos específicos para despertar esse interesse. Se há esta necessidade, é como imaginar um coração que parou de bater e passa a necessitar de um estímulo elétrico artificial para voltar a pulsar. O normal é que aquele órgão vital à vida funcione sem impulsos ocasionais – é o natural. Deve, portanto, ser espontâneo, sempre esperado, que a igreja local esteja ativa em evangelização e missões. E, graças a Deus, muitos nesta igreja já têm a consciência desse compromisso e, voluntariamente, envolvem-se em projetos afins diversos. Minha oração é para que, na mesma proporção, cada um deles seja recompensado por Deus; e eu sei que Ele faz assim: “…aquele que semeia pouco, pouco também ceifará; e o que semeia com fartura, com abundância também ceifará” (2Co 9.6). E aqui estou eu falando de missões, mais uma vez, na esperança de que os corações ainda não pulsantes pela expansão do Reino de Deus voltem à vida.

Quando falei da vitalidade de uma igreja, o propósito foi referir-me ao poder de Deus, o qual flui por meio do serviço que os crentes prestam ao Reino. E isto tem a ver com obediência. Há uma ordem expressa que não pode ser relegada. Foi o próprio Cristo quem a determinou: “E será pregado este evangelho do reino por todo o mundo, para testemunho a todas as nações. Então, virá o fim” (Mt 24.14). Portanto, é uma questão de obediência. O crente não escolhe um fazer porque gosta ou não gosta. Ele ouve a ordem e a cumpre. E há uma missão a ser cumprida. Quando a cumprimos, por obediência, somos abençoados. Quando não a cumprimos, entramos em juízo, por desobediência – simples assim.

Igreja que obedece está bem, obrigado. Crente que obedece é saudável. Porque crê, cumpre a vontade de Deus e recebe como recompensa o cuidado inigualável: “Não andeis, pois, a indagar o que haveis de comer ou beber e não vos entregueis a inquietações… Buscai, antes de tudo, o seu reino, e estas coisas vos serão acrescentadas” (Lc 12.29-31).`,
    });
    Object.assign(x.p2, {
      titulo: "Eis um esforço eficaz", autor: "Pr. Hilário José",
      texto: `Outro dia, apelei por uma ajuda extraordinária para construção de uma maloca a um povo não alcançado aqui mesmo no Brasil, no interior do Amazonas. Prontamente, as ofertas auferidas foram enviadas e imediatamente renderam frutos.

Fui informado na semana passada pelo missionário que intermediou a entrega dos recursos, que, não somente foi construída a maloca para treinamento de novos crentes naquele contexto, como também foi adquirida uma antena que permite a comunicação entre aqueles a serem evangelizados. O recurso financeiro foi integralmente investido naquele projeto e logo os frutos, em vidas, têm sido colhidos.

Nem sempre quem oferta tem a noção do alcance de sua disposição em participar da assistência aos campos. Mas quando bem direcionados, recursos materiais permitem o avanço da obra de Deus e vidas são salvas. Fico muito feliz com esses resultados; mas não são uma novidade. Observo esse mover de Deus desde sempre. O plano é dEle, portanto, é perfeito, é eficaz.

Quem tem o privilégio de participar desse plano específico de Deus experimenta o poder que Jesus prometeu; e isto é ma-ra-vi-lho-so: “…mas recebereis poder, ao descer sobre vós o Espírito Santo, e sereis minhas testemunhas tanto em Jerusalém como em toda a Judeia e Samaria e até aos confins da terra” (At 1.8).

No entanto, alguns cuidados são necessários. O tema “missões” é atraente. Os mais antigos diriam que “dá Ibope”; hoje, seriam os likes. Porém, observo muito o apelo por missões ser “utilizado” para obtenção de recursos que nem sempre chegam ao destino anunciado: o campo missionário. É bem triste isto; mas acontece. Portanto, é prudente buscar a orientação de alguém, de uma igreja, ou organizações de cunho missionário confiáveis quando se pretende investir em projetos de evangelização. Neste caso, defendo que a igreja local esteja sempre, direta ou indiretamente, envolvida em ser meio de projeção missionária; participando de todos os planos ao envio de pregadores: “E como ouvirão, se não há quem pregue? E como pregarão, se não forem enviados?” (Rm 10.14,15).

Outro cuidado tem a ver com o obreiro. Alguém disse, e eu concordo, que “o problema da obra pode, às vezes, ser o obreiro”. O missionário precisa ser realmente vocacionado; ou seja, ter um chamado de Deus. Deve também buscar o preparo, o treinamento específico, e o apoio de igrejas mantenedoras. No campo, o missionário tem de ser a solução, não o problema.

Por outro lado, igrejas precisam ser despertadas para a manutenção dos campos e o cuidado do missionário, integrando toda uma rede de ações que farão que a obra seja feita.`,
    });
    x.avisos.itens = avisos([
      ["AGE", "Inicia amanhã e vai até sexta-feira a Assembleia Geral Extraordinária da UIECB. São delegados os irmãos Pr. Aluízio Lourenço, Pr. Hilário José e Pb. Jorge Bonacorso. Oremos por todos os delegados, a fim de que decidam segundo a vontade de Deus."],
      ["Nota de falecimento", "Faleceu na madrugada do dia 6 de novembro a Sra. Arlinda Medina, avó do Pr. Aluízio Lourenço, pela qual vínhamos orando. Mas oremos, agora, pelos familiares enlutados, para que descansem na promessa da ressurreição."],
      ["Arthur Muniz", "Nasceu em 29 de agosto de 2026, o segundo filho dos irmãos Gleuber e Natanrry. Desde as primeiras horas de vida, passou por uns “apertos”, assustando a todos; mas hoje, durante o culto da noite, será apresentado por seus pais ao Senhor. Glórias a Deus."],
      ["Domingo Machado", "Hoje é o nosso Domingo de Missões. Oremos por todos os nossos projetos missionários anotados na quarta página deste boletim. Ajudas à gratificação natalina que pretendemos estender aos obreiros em campo, falar com o Pr. Hilário José e/ou o Pb. Jorge Bonacorso."],
      ["IEC de Brasília · 54 anos", IEC_54, "destaque"],
      ["Jovens", "Já no próximo fim de semana, dias 21 e 22 de novembro, realizarão o 4º Congresso da Juventude, com o tema “Mente blindada, coração guardado” (Provérbios 4.23).\n\nNo sábado, às 19h, teremos o culto de abertura com Cláudio Brito, capelão da Força Aérea, e a participação do Ministério de Louvor da Igreja de Cristo.\n\nNo domingo, a missionária Raquel Guerreiro (MPC) pregará nos cultos das 9h e das 19h. Às 10h20, teremos classe única da EBD com a psicóloga Sol Yoshimura e, às 12h, feijoada na Cantina dos Jovens. **Participe e traga convidados!**", "destaque"],
      ["Motivos de oração", "Pela saúde da Cíntia Nascimento, tia do Davi e do Lucas, cunhada do Pr. Hilário José. Pela saúde da irmã Tereza Pereira, mãe da Dca. Ozanilda. Por Ilza, irmã da nossa Isabel Santos, após alta hospitalar, por sua recuperação. Pelo irmão Dc. José Alves, internado em clínica de atenção permanente. Por irmãos que talvez você não conheça, mas que carecem da nossa intercessão: Pr. Samuel Cesarino (IEC Agronomia-RJ); Margarida França; Rossana Marins; Tati BS.", "caixa"],
    ]);
    x.escala.linhas = linhasEscala([
      ["Pregador(a) da manhã", "Pr. Hilário José", "Congresso dos Jovens"],
      ["Preg./Dir. Culto Infantil 9h", "Sem. Rubens/Sem. Isabel", "Sem. Rodrigo/Dani"],
      ["Pregador(a) da noite", "Pr. Hilário José", "Congresso dos Jovens"],
      ["Dirigente da noite", "Pr. Aluízio Lourenço", "Congresso dos Jovens"],
      ["Oficial de Plantão", "Pb. Wanderson Amorim", "Pb. Ricardo Santos"],
      ["Operador de Som", "Sem. Paulo Lima", "Ernesto Pinzan"],
      ["Portaria/Recepção", "Bernardo Silva", "Congresso dos Jovens"],
    ]);
    x.escala.porteiros = porteiros(["Pb. Ricardo R.", "Mauro Dino", "Pb. Vagner Fortes", "Maicon Lima", "Pedro Ivo", "Dc. Aurélio M."]);
    x.semana.linhas = semanaLinhas([
      ["Preletor/Pregador", "Pr. Aluízio Lourenço", "—"], ["Dirigente da Oração", "Daiane Tolentino", "—"],
      ["Dirigente do Louvor", "Min. Louvor", "—"], ["Operador de Som/Mult.", "Por escala", "—"],
    ]);
    x.agenda.grupos = [
      { id: id("g"), titulo: "NOVEMBRO", itens: itensAgenda([
        ["16 (seg)", "9h", "Início da Assembleia Geral Extraordinária (UIECB)"], ["20 (sex)", "20h", "Reunião de Oração – Casais (última do ano)"],
        ["21 (sab)", "19h", "Congresso dos Jovens IECB"], ["22 (dom)", "-", "Congresso dos Jovens IECB (cont.)"], ["22 (dom)", "-", "Domingo da Assistência Social"],
        ["22 (dom)", "8h", "Manhã de Consagração (Direção: UHC)"], ["23 (seg)", "-", "Dia do Jovem Congregacional - Data Denominacional"],
        ["27 (sex)", "-", "Dia do Homem Congregacional - Data Denominacional"], ["28 (sab)", "9h", "Término das atividades da AIECCO (IEC Cristalina-GO)"],
        ["28 (sab)", "19h", "Congresso dos Juniores IECB"], ["29 (dom)", "-", "Congresso dos Juniores IECB (cont.)"],
      ]) },
      { id: id("g"), titulo: "DEZEMBRO", itens: itensAgenda([["4 (sex)", "19h", "Jantar de Confraternização IECB"], ["5 (sab)", "19h", "Culto de Gratidão a Deus – IECB 54 Anos"]]) },
    ];
  });

  const b08 = semana("2026-11-08", (b, x) => {
    b.versiculo = "Digo, porém: andai no Espírito e jamais satisfareis à concupiscência da carne.";
    b.versiculoRef = "Gálatas 5.16";
    Object.assign(x.p1, {
      titulo: "“…enchei-vos do Espírito…”", autor: "",
      texto: `No último domingo, fui presenteado com um quadro. Nele está a pintura de um barco à vela, no mar, em meio às ondas. Recebi pelas mãos da Nice Bárbara; mas o presente veio de sua mãe, a irmã Arlete Souza, lá do Rio de Janeiro-RJ; irmã carnal da Dca. Aryette Machado. Fiquei muito feliz com o presente, que já está ornando uma das paredes lá de casa.

Num dia da semana passada, bem de manhãzinha, lendo a Bíblia na sala, fiquei olhando um pouco aquela pintura: um barco no meio do mar, velas infladas, enfrentando as ondas. Lembrei-me do que Paulo escreveu aos crentes de Éfeso: “…enchei-vos do Espírito…” (Ef 5.18b). Eis uma exortação apostólica necessária a todo cristão. O verbo utilizado – “encher” – é o verbo grego *plēróō*, o qual pode ser empregado para descrever o vento que infla a vela de uma embarcação, impulsionando-a. Com essa imagem em mente, percebo o propósito de Paulo ao descrever a vida conduzida pelo Espírito. Encher, naquele contexto, não exerce uma função estática, como encher um copo de água. É, antes, ação que possibilita movimento; é a vida que depende e se deixa encher pelo Espírito, que a impulsiona e controla diante dos perigos do mar.

Disse Jesus a Nicodemos: “O vento sopra onde quer, ouves a sua voz, mas não sabes donde vem, nem para onde vai; assim é todo o que é nascido do Espírito” (João 3.8). De fato, o vento vem e as velas de uma embarcação precisam acomodar-se ao seu sentido. Velejar é uma arte, requer muita perícia e sabedoria no lidar com o velame, de modo a adaptar-se a cada movimento das ondas e do vento, com o fim de melhor aproveitar sua força. Quem melhor souber dominar todos os aparelhos que manobram o “pano”, é aquele que terá maior desempenho até que chegue ao destino pretendido.

Permitam-me parafrasear Paulo: “O Espírito está soprando… enchei-vos dEle; deixem a vida ser controlada por Ele; não lutem contra Sua força nem tentem mudar Sua direção”. Como diz o hino: “Quando, vencendo os perigos do mar, dos céus à praia dourada eu chegar, a meu Senhor eu puder contemplar, glória das glórias será para mim!” (Salmos e Hinos, 565).

Aqui registro minha gratidão à irmã Arlete Souza.

Encha-nos o Espírito até aquele Dia.`,
    });
    Object.assign(x.p2, {
      titulo: "A bela Sara", autor: "Pr. Hilário José",
      texto: `A Bíblia descreve Sara como uma mulher “sobremaneira formosa”. Quem sabe, em nossos dias, sua beleza também chamasse a atenção de uma sociedade tão exigente quando o assunto é a aparência feminina. No Egito, ela causou forte impressão, tanto que os oficiais do faraó a elogiaram diante dele (Gn 12.11-15).

Séculos depois, ao instruir as mulheres casadas de seu tempo, Pedro dirige o olhar para outra dimensão da beleza de Sara. O apóstolo fala do “interior do coração” e do valor que um espírito manso e tranquilo tem diante de Deus. É nesse contexto que ele lembra Sara entre as santas mulheres que esperavam em Deus (1Pe 3.3-6).

A sociedade contemporânea dá grande importância à aparência, à juventude, ao vestuário e à aprovação alheia. Nas redes sociais, a exposição constante alimenta comparações e reforça expectativas difíceis de alcançar. Cuidar da aparência tem seu lugar. O problema surge quando a beleza se torna medida do valor de uma pessoa e seu corpo passa a ser alvo de julgamentos. É o que se poderia chamar de “ditadura do belo”.

Concordo com John e Janie Street, autores de *Aconselhamento para Mulheres* (Nutra Publicações), quanto à importância de tratar com seriedade as lutas que as mulheres enfrentam. Entre elas, destaco a pressão para corresponder a padrões de beleza que podem constranger e ferir. A lembrança de Sara nos ajuda a colocar essa pressão em perspectiva. O que Pedro põe em evidência é a esperança em Deus que se expressa na maneira de viver. A dignidade e o papel da mulher continuam em debate. Quando falamos de feminilidade e feminismo, precisamos de clareza sobre o sentido desses termos e de discernimento para avaliar, à luz das Escrituras, as ideias que eles expressam. A sabedoria do alto deve orientar essa reflexão.

Homem e mulher têm igual dignidade diante de Deus, compartilham responsabilidades e, conforme ensinam as Escrituras, também têm papéis distintos a cumprir. Para compreender o que significa ser uma mulher segundo Deus em nossos dias, vale voltar à bela Sara e considerar o que Pedro destacou em sua vida. Sua beleza exterior chamou a atenção dos egípcios; mas sua esperança em Deus fez dela um exemplo para milhares de gerações.

Num tempo em que tanto se pergunta como somos vistos pelos outros, o exemplo de Sara nos convida a uma pergunta mais profunda: o que estamos cultivando no coração diante do Senhor? Que nossa esperança nEle se revele na mansidão com que tratamos as pessoas e na serenidade com que enfrentamos as pressões de cada dia.`,
    });
    x.avisos.itens = avisos([
      ["AIECCO", "No dia 28 deste mês, haverá um encontro de nossa associação de igrejas para marcar o encerramento dos trabalhos do ano. Ocorrerá na IEC de Cristalina-GO. Procure saber da programação com o Pr. Aluízio Lourenço ou com a Dca. Vera Nascimento."],
      ["Missões Mundiais", "Hoje, nossa denominação observa o Dia de Missões Mundiais. Oremos por nossos missionários congregacionais que exercem a vocação longe de sua Pátria."],
      ["Confraternização", "Confirme com o Pb. Jorge Bonacorso a participação de sua família. Ocorrerá no dia 4 de dezembro, uma sexta-feira, a partir das 19h, em um restaurante desta cidade."],
      ["Assembleia", "Aos membros, na próxima quinta-feira, 19h, por videoconferência. Esta será a última do ano. Não esqueçamos nossos relatórios."],
      ["Florianópolis-SC", "Lá estão o Pr. Hilário José e a Liliane Graça, para o culto de aniversário daquela igreja. Também, aproveitaram para visitar os irmãos José e Dulcinéia Alves, em Balneário Camboriú-SC. Retornam amanhã, debaixo das orações dos irmãos."],
      ["IEC de Brasília · 54 anos", IEC_54, "destaque"],
      ["Jovens", "Nos dias 21 e 22 de novembro, convidamos toda a igreja para o 4º Congresso da Juventude, com o tema “Mente blindada, coração guardado” (Provérbios 4.23).\n\nNo sábado, às 19h, teremos o culto de abertura com Cláudio Brito, capelão da Força Aérea, e a participação do Ministério de Louvor da Igreja de Cristo.\n\nNo domingo, a missionária Raquel Guerreiro (MPC) pregará nos cultos das 9h e das 19h. Às 10h20, teremos classe única da EBD com a psicóloga Sol Yoshimura e, às 12h, feijoada na Cantina dos Jovens. **Participe e traga convidados!**", "destaque"],
      ["Gideões Internacionais", "Uma representação desse ministério estará conosco no culto vespertino, onde terá breve oportunidade para expor suas atividades. Desejando saber como tornar-se um Gideão, fale com um deles nesta oportunidade."],
      ["Motivos de oração", "Pela saúde da irmã Tereza Pereira, mãe da Dca. Ozanilda. Por Ilza, irmã da nossa Isabel Santos, internada por causa de um infarto e AVC. Pelo irmão Dc. José Alves, internado em clínica de atenção permanente.", "caixa"],
    ]);
    x.escala.linhas = linhasEscala([
      ["Pregador(a) da manhã", "Pr. Aluízio Lourenço", "Pr. Hilário José"],
      ["Preg./Dir. Culto Infantil 9h", "Sem. Paulo/Dca. Daniella", "Sem. Rubens/Sem. Isabel"],
      ["Pregador(a) da noite", "Pr. Aluízio Lourenço", "Pr. Hilário José"],
      ["Dirigente da noite", "Pr. Aluízio Lourenço", "Pr. Aluízio Lourenço"],
      ["Oficial de Plantão", "Pb. José Mauro", "Pb. Wanderson Amorim"],
      ["Operador de Som", "Mirelly Belo", "Sem. Paulo Lima"],
      ["Portaria/Recepção", "Bianca Pessoa", "Bernardo Silva"],
    ]);
    x.escala.porteiros = porteiros(["Dandara Basílio", "Dani Morais", "Dina Bonacorso", "Sem. Isabel Santos", "Lina Gusmão", "Dca. Rafa Amorim"]);
    x.semana.cabecalho[1] = "Quarta-feira (19h) · Estudo Bíblico";
    x.semana.linhas = semanaLinhas([
      ["Preletor/Pregador", "Pr. Hilário José", "—"], ["Dirigente da Oração", "Sem. Renan Bona", "—"],
      ["Dirigente do Louvor", "Min. Louvor", "—"], ["Operador de Som/Mult.", "Escala", "—"],
    ]);
    x.agenda.grupos = [
      { id: id("g"), titulo: "NOVEMBRO", itens: itensAgenda([
        ["8 (dom)", "8h", "Manhã de Consagração (Direção: UAF)"], ["8 (dom)", "-", "Dia de Missões Mundiais - Data Denominacional"], ["8 (dom)", "19h", "Visita dos Gideões Internacionais"],
        ["12 (qui)", "19h", "Assembleia de Membros (videoconferência)"], ["15 (dom)", "-", "Domingo Machado - Missões"],
        ["16 (seg)", "9h", "Início da Assembleia Geral Extraordinária (UIECB)"], ["20 (sex)", "20h", "Reunião de Oração – Casais (última do ano)"],
        ["21 (sab)", "19h", "Congresso dos Jovens IECB"], ["22 (dom)", "-", "Congresso dos Jovens IECB (cont.)"], ["22 (dom)", "-", "Domingo da Assistência Social"],
        ["22 (dom)", "8h", "Manhã de Consagração (Direção: UHC)"], ["23 (seg)", "-", "Dia do Jovem Congregacional - Data Denominacional"],
        ["27 (sex)", "-", "Dia do Homem Congregacional - Data Denominacional"], ["28 (sab)", "9h", "Término das atividades da AIECCO (IEC Cristalina-GO)"],
      ]) },
    ];
  });

  return [b27, b20, b13, b06, b29, b22, b15, b08];
}
