/**
 * Modelo de conteúdo do site.
 *
 * Tudo o que aparece no site sai deste objeto — nenhum texto, horário, foto ou
 * contato fica escrito direto nas páginas. O painel edita este objeto; as
 * páginas só o leem. Para acrescentar algo editável: declare o campo aqui,
 * dê um valor padrão em CONTEUDO_PADRAO e crie o campo no editor do painel.
 */
import { GALERIA_PADRAO } from "./galeria-padrao";

export type Botao = { rotulo: string; link: string };

/**
 * Item do menu. Itens seguidos com o mesmo `grupo` viram um menu suspenso
 * com esse nome (ex.: "A Igreja" → Quem somos, Liderança, Ministérios).
 */
export type ItemMenu = { id: string; rotulo: string; para: string; visivel: boolean; grupo?: string; descricao?: string };

export type ItemAgenda = { id: string; titulo: string; detalhe: string; horario: string };

/** Um dia da agenda semanal (um cartão do carrossel). */
export type DiaAgenda = {
  id: string;
  dia: string;
  /** 0 = domingo … 6 = sábado; marca o cartão "Hoje". -1 = nenhum. */
  diaSemana: number;
  itens: ItemAgenda[];
  observacao: string;
};

export type Evento = {
  id: string;
  titulo: string;
  /** yyyy-mm-dd */
  data: string;
  dataFim: string;
  horario: string;
  local: string;
  descricao: string;
  imagem: string;
  rotuloLink: string;
  link: string;
  /** Mostra o aviso em destaque (janela) ao abrir o site, até a data passar. */
  destaque: boolean;
  publicado: boolean;
  /** inscrições pelo aplicativo (opcional) */
  inscricoes?: InscricoesEvento;
};

export type InscricoesEvento = {
  ativo: boolean;
  /** 0 = sem limite */
  vagas: number;
  /** yyyy-mm-dd: último dia para se inscrever ("" = até o evento) */
  ate: string;
  /** valor por pessoa em centavos (0 = gratuito) */
  valorCentavos: number;
  /** pode incluir familiares na mesma inscrição */
  familiares: boolean;
  /** crianças até esta idade não pagam (0 = todos pagam) */
  gratisAte: number;
  /** ficha de inscrição (como num formulário): perguntas que o app faz */
  perguntas?: PerguntaInscricao[];
};

export type TipoPergunta = "curta" | "longa" | "escolha" | "varias" | "simnao" | "data" | "numero" | "aceite";
export type PerguntaInscricao = {
  id: string; texto: string; tipo: TipoPergunta; obrigatoria: boolean;
  /** escolha e várias */
  opcoes?: string[];
  /** perguntada para cada pessoa da inscrição (ex.: tamanho da camiseta) */
  porPessoa?: boolean;
  ajuda?: string;
};

export type Membro = { id: string; nome: string; cargo: string; foto: string; bio: string };
export type GrupoLideranca = { id: string; nome: string; membros: Membro[] };

/** Ícones oficiais da marca (Manual, 06 · Grafismos), em public/marca/icones. */
export const ICONES_MARCA = [
  { valor: "cultos", rotulo: "Cultos (cruz)" },
  { valor: "louvor", rotulo: "Louvor" },
  { valor: "kids", rotulo: "Kids" },
  { valor: "jovens", rotulo: "Jovens" },
  { valor: "grupos", rotulo: "Grupos" },
  { valor: "missoes", rotulo: "Missões" },
  { valor: "ofertas", rotulo: "Ofertas / ação social" },
  { valor: "agenda", rotulo: "Agenda" },
  { valor: "contato", rotulo: "Contato" },
  { valor: "sobre", rotulo: "Sobre" },
] as const;

/** Ícone do ministério: o escolhido no painel ou um palpite pelo nome. */
export function iconeMinisterio(m: { icone?: string; id: string; nome: string }): string {
  if (m.icone) return m.icone;
  const n = `${m.id} ${m.nome}`.toLowerCase();
  if (/louvor|m[uú]sica|coral/.test(n)) return "louvor";
  if (/infantil|crian|kids|junior/.test(n)) return "kids";
  if (/jove|adolesc/.test(n)) return "jovens";
  if (/miss/.test(n)) return "missoes";
  if (/social|assist|diacon/.test(n)) return "ofertas";
  return "grupos";
}

export type Ministerio = {
  id: string;
  nome: string;
  descricao: string;
  icone?: string;
  imagem: string;
  lider: string;
  quando: string;
  contato: string;
};

export type ItemFe = { id: string; titulo: string; texto: string };

export type FiltroVideo = { id: string; rotulo: string; playlistId: string };

export type ContaBancaria = {
  id: string;
  banco: string;
  agencia: string;
  conta: string;
  favorecido: string;
  documento: string;
};

export type FotoGaleria = { id: string; src: string; mini: string; largura: number; altura: number; legenda?: string; /** entra no carrossel do topo da página inicial */ destaque?: boolean };
export type AlbumGaleria = { id: string; titulo: string; data: string; descricao: string; publicado: boolean; capa: string; fotos: FotoGaleria[] };
/** Fotos de fundo do topo de cada página (vazio = só o azul da marca). */
export type CapasPaginas = { sobre: string; lideranca: string; ministerios: string; programacao: string; mensagens: string; contribua: string; contato: string; galeria: string };
export type Galeria = { titulo: string; texto: string; capas: CapasPaginas; albuns: AlbumGaleria[]; /** título da faixa de fotos na página inicial */ tituloInicio?: string };

export type Conteudo = {
  geral: {
    nome: string;
    nomeCurto: string;
    slogan: string;
    descricaoSite: string;
    telefone: string;
    whatsapp: string;
    email: string;
    horarioAtendimento: string;
    endereco: {
      linha1: string;
      linha2: string;
      cep: string;
      /** O que o Google Maps procura. Pode ser o endereço ou "lat,lng". */
      consultaMapa: string;
    };
    redes: { instagram: string; youtube: string; facebook: string; spotify: string };
  };
  aparencia: {
    corPrimaria: string;
    corDestaque: string;
    corFundo: string;
  };
  menu: ItemMenu[];
  galeria: Galeria;
  /** ajustes de uma vez só já aplicados ao conteúdo salvo */
  ajustes: string[];
  inicio: {
    hero: {
      sobretitulo: string;
      titulo: string;
      subtitulo: string;
      imagem: string;
      botoes: Botao[];
    };
    boasVindas: { titulo: string; texto: string; imagem: string; rotuloBotao: string; link: string };
    versiculo: { texto: string; referencia: string };
    /** "Planeje sua visita": para quem nunca veio */
    visita: { titulo: string; texto: string; culto: string; criancas: string; chegada: string };
    mostrar: {
      boletim: boolean;
      momentos: boolean;
      programacao: boolean;
      visita: boolean;
      boasVindas: boolean;
      mensagens: boolean;
      eventos: boolean;
      versiculo: boolean;
      contribua: boolean;
      localizacao: boolean;
    };
  };
  programacao: {
    titulo: string;
    subtitulo: string;
    aviso: string;
    /** Cartão de abertura do carrossel */
    capaTitulo: string;
    capaSubtitulo: string;
    capaImagem: string;
    dias: DiaAgenda[];
  };
  eventos: { titulo: string; subtitulo: string; itens: Evento[] };
  sobre: {
    titulo: string;
    introducao: string;
    historiaTitulo: string;
    historia: string;
    imagem: string;
    missao: string;
    visao: string;
    valores: string[];
    feTitulo: string;
    feIntroducao: string;
    fe: ItemFe[];
  };
  lideranca: { titulo: string; introducao: string; grupos: GrupoLideranca[] };
  ministerios: { titulo: string; introducao: string; itens: Ministerio[] };
  mensagens: {
    titulo: string;
    subtitulo: string;
    /** faixa "Últimas mensagens" da página inicial */
    tituloInicio?: string;
    textoInicio?: string;
    canal: string;
    esconderCurtos: boolean;
    filtros: FiltroVideo[];
  };
  contribua: {
    titulo: string;
    texto: string;
    versiculo: string;
    referencia: string;
    pixChave: string;
    pixTipo: string;
    pixFavorecido: string;
    contas: ContaBancaria[];
  };
  contato: { titulo: string; texto: string };
  rodape: { texto: string };
};

export const CONTEUDO_PADRAO: Conteudo = {
  geral: {
    nome: "Primeira Igreja Evangélica Congregacional de Brasília",
    nomeCurto: "1ª IEC Brasília",
    slogan: "Filiada à União das Igrejas Evangélicas Congregacionais do Brasil – UIECB",
    descricaoSite:
      "Primeira Igreja Evangélica Congregacional de Brasília — cultos, estudos bíblicos, mensagens e programação.",
    telefone: "(61) 3346-7866",
    whatsapp: "",
    email: "",
    horarioAtendimento: "",
    endereco: {
      linha1: "SHCS SQS 416 – Plano Piloto",
      linha2: "Brasília — DF",
      cep: "70298-160",
      consultaMapa: "Primeira Igreja Evangélica Congregacional de Brasília, SHCS SQS 416, Plano Piloto, Brasília - DF, 70298-160, Brasil",
    },
    redes: {
      instagram: "https://www.instagram.com/1iecbsb/",
      youtube: "https://www.youtube.com/@iecbsb",
      facebook: "",
      spotify: "",
    },
  },
  aparencia: {
    corPrimaria: "#00436F",
    corDestaque: "#CC2127",
    corFundo: "#FFFFFF",
  },
  menu: [
    { id: "inicio", rotulo: "Início", para: "/", visivel: true },
    { id: "sobre", rotulo: "A Igreja", para: "/sobre", visivel: true },
    { id: "lideranca", rotulo: "Liderança", para: "/lideranca", visivel: true },
    { id: "ministerios", rotulo: "Ministérios", para: "/ministerios", visivel: true },
    { id: "programacao", rotulo: "Programação", para: "/programacao", visivel: true },
    { id: "mensagens", rotulo: "Mensagens", para: "/mensagens", visivel: true },
    { id: "boletim", rotulo: "Boletim", para: "/boletins", visivel: true },
    { id: "galeria", rotulo: "Galeria", para: "/galeria", visivel: true },
    { id: "hinario", rotulo: "Hinário", para: "/hinario", visivel: true },
    { id: "contato", rotulo: "Contato", para: "/contato", visivel: true },
    { id: "contribua", rotulo: "Contribua", para: "/contribua", visivel: true },
  ],
  galeria: GALERIA_PADRAO,
  ajustes: [],
  inicio: {
    hero: {
      sobretitulo: "Bem-vindo à sua casa em Brasília",
      titulo: "Uma igreja para caminhar junto.",
      subtitulo: "Somos uma família de fé que se reúne para adorar a Deus, ouvir a Palavra e servir a cidade com amor.",
      imagem: "",
      botoes: [
        { rotulo: "Planeje sua visita", link: "/#visita" },
        { rotulo: "Assista online", link: "/mensagens" },
      ],
    },
    boasVindas: {
      titulo: "Uma família em Cristo, no coração de Brasília",
      texto:
        "Somos uma igreja que crê na suficiência das Escrituras e no evangelho da graça de Jesus Cristo. Aqui você encontra um lugar para adorar, aprender a Palavra e servir junto com outras famílias.\n\nSeja você visitante ou membro, será uma alegria recebê-lo.",
      imagem: "",
      rotuloBotao: "Conheça a igreja",
      link: "/sobre",
    },
    versiculo: {
      texto:
        "Porque Deus amou o mundo de tal maneira que deu o seu Filho unigênito, para que todo aquele que nele crê não pereça, mas tenha a vida eterna.",
      referencia: "João 3.16",
    },
    visita: {
      titulo: "Primeira vez aqui? Venha nos visitar",
      texto: "Você é muito bem-vindo, do jeito que estiver. Veja o que esperar do seu primeiro domingo com a gente.",
      culto: "Louvor, oração e a pregação da Bíblia. Venha como estiver: vai ser uma alegria receber você.",
      criancas: "Durante o culto da manhã há Culto Infantil, com professores preparados, e a Escola Bíblica tem classes para todas as idades.",
      chegada: "Chegue uns 10 minutos antes para se acomodar com calma. Se tiver qualquer dúvida, é só nos chamar.",
    },
    mostrar: {
      boletim: true,
      momentos: true,
      programacao: true,
      visita: true,
      boasVindas: true,
      mensagens: true,
      eventos: true,
      versiculo: true,
      contribua: true,
      localizacao: true,
    },
  },
  programacao: {
    titulo: "Agenda da semana",
    subtitulo: "Cultos, Escola Bíblica, estudos, oração e encontros. Venha adorar a Deus conosco!",
    aviso: "Programação sujeita a alterações. Confira o boletim da semana.",
    capaTitulo: "Conheça os nossos horários",
    capaSubtitulo: "Cultos · EBD · Estudos · Oração · Eventos",
    capaImagem: "",
    dias: [
      { id: "domingo", dia: "Domingo", diaSemana: 0, observacao: "", itens: [
        { id: "ag-1", titulo: "Consagração", detalhe: "", horario: "8h" },
        { id: "ag-2", titulo: "Culto Matutino", detalhe: "Com Culto Infantil", horario: "9h" },
        { id: "ag-3", titulo: "Escola Bíblica Dominical", detalhe: "Classes para todas as idades", horario: "10h20" },
        { id: "ag-4", titulo: "Culto Noturno", detalhe: "", horario: "19h" },
      ] },
      { id: "terca", dia: "Terça", diaSemana: 2, observacao: "*Confirme o local pelo direct do Instagram.", itens: [
        { id: "ag-5", titulo: "Reunião Sarah Kalley*", detalhe: "União Auxiliadora Feminina", horario: "14h30" },
      ] },
      { id: "quarta", dia: "Quarta", diaSemana: 3, observacao: "", itens: [
        { id: "ag-6", titulo: "Estudo Bíblico e Oração", detalhe: "Estudo sistemático e doutrinário", horario: "19h30" },
      ] },
      { id: "sexta", dia: "Sexta", diaSemana: 5, observacao: "Eventualmente: reunião nos lares, 20h.", itens: [
        { id: "ag-7", titulo: "1ª Sexta | Vigília", detalhe: "Oração no Templo", horario: "20h" },
        { id: "ag-8", titulo: "2ª e 4ª Sextas", detalhe: "Treinamento por departamento e aconselhamento", horario: "20h" },
        { id: "ag-9", titulo: "3ª Sexta | Reunião de Casais", detalhe: "Oração e ação", horario: "20h" },
      ] },
      { id: "sabado", dia: "Sábado", diaSemana: 6, observacao: "*Confirme o local pelo direct do Instagram.", itens: [
        { id: "ag-10", titulo: "2º e 4º Sábados | Na Casa*", detalhe: "União de Jovens", horario: "18h30" },
        { id: "ag-11", titulo: "3º Sábado | Culto Jovem", detalhe: "", horario: "19h" },
      ] },
    ],
  },
  eventos: {
    titulo: "Próximos eventos",
    subtitulo: "Congressos, conferências e encontros especiais.",
    itens: [
      { id: "juniores-2026", titulo: "1º Congresso dos Juniores IECB", data: "2026-11-28", dataFim: "2026-11-29", horario: "Sábado, 19h", local: "Templo — SHCS SQS 416", descricao: "Vamos agradecer a Deus pela vida dos nossos pequeninos. Participe e traga convidados!", imagem: "", rotuloLink: "", link: "", destaque: false, publicado: true },
      { id: "jantar-2026", titulo: "Jantar de Confraternização IECB", data: "2026-12-04", dataFim: "", horario: "19h", local: "", descricao: "", imagem: "", rotuloLink: "", link: "", destaque: false, publicado: true },
      { id: "iecb-54-anos", titulo: "IEC de Brasília — 54 anos", data: "2026-12-05", dataFim: "2026-12-06", horario: "19h", local: "Templo — SHCS SQS 416", descricao: "Cultos de gratidão a Deus pelos 54 anos da igreja, com o Pr. Eleazar Duarte (Projeto Zero). No sábado, participação do Coral Adorai (IP de Águas Claras); no domingo, Ceia do Senhor. Bazar Missionário nos dois dias.", imagem: "", rotuloLink: "", link: "", destaque: true, publicado: true },
      { id: "cafe-aniversariantes", titulo: "Café da manhã dos aniversariantes do trimestre", data: "2026-12-13", dataFim: "", horario: "9h", local: "", descricao: "", imagem: "", rotuloLink: "", link: "", destaque: false, publicado: true },
    ],
  },
  sobre: {
    titulo: "A Igreja",
    introducao:
      "Conheça a nossa história, aquilo em que cremos e o propósito que nos move.",
    historiaTitulo: "Nossa história",
    historia:
      "Há 54 anos, a Primeira Igreja Evangélica Congregacional de Brasília reúne famílias na Asa Sul para adorar a Deus, estudar as Escrituras e anunciar o evangelho de Jesus Cristo. A igreja é filiada à União das Igrejas Evangélicas Congregacionais do Brasil (UIECB).\n\nAlém dos cultos, da Escola Bíblica Dominical e dos estudos de quarta-feira, a igreja mantém departamentos para crianças, juniores, jovens, mulheres, homens e casais, um trabalho de assistência social e o apoio a campos missionários em Joinville, Pirenópolis, Florianópolis e na Espanha.",
    imagem: "",
    missao: "",
    visao: "",
    valores: [],
    feTitulo: "O que cremos",
    feIntroducao:
      "Somos uma igreja evangélica congregacional. Estes são alguns pontos centrais da nossa fé.",
    fe: [
      { id: "escrituras", titulo: "As Escrituras", texto: "A Bíblia é a Palavra de Deus, inspirada, infalível e suficiente para a fé e a prática." },
      { id: "deus", titulo: "Deus", texto: "Há um só Deus, eternamente existente em três pessoas: Pai, Filho e Espírito Santo." },
      { id: "cristo", titulo: "Jesus Cristo", texto: "Jesus é verdadeiro Deus e verdadeiro homem, que morreu pelos nossos pecados e ressuscitou." },
      { id: "salvacao", titulo: "A salvação", texto: "A salvação é pela graça, mediante a fé em Cristo, e não por obras." },
      { id: "igreja", titulo: "A Igreja", texto: "A igreja é o corpo de Cristo, chamada a adorar, edificar-se e anunciar o evangelho." },
    ],
  },
  lideranca: {
    titulo: "Liderança",
    introducao: "Pastores e oficiais chamados para servir e cuidar da igreja.",
    grupos: [
      {
        id: "pastores",
        nome: "Pastores",
        membros: [
          { id: "pr-hilario", nome: "Pr. Hilário José Bispo da Graça", cargo: "Pastor-Presidente", foto: "/fotos/pr-hilario-jose.jpg", bio: "" },
          { id: "pr-aluizio", nome: "Pr. Aluízio Lourenço da Silva Filho", cargo: "Pastor Auxiliar", foto: "/fotos/pr-aluizio-lourenco.jpg", bio: "" },
        ],
      },
      {
        id: "diretoria",
        nome: "Diretoria da Igreja",
        membros: [
          { id: "dir-presidente", nome: "Pr. Hilário José Bispo da Graça", cargo: "Pastor-Presidente", foto: "/fotos/pr-hilario-jose.jpg", bio: "" },
          { id: "dir-vice", nome: "Pb. Ricardo Rogério D. Santos", cargo: "Vice-Presidente", foto: "/fotos/pb-ricardo-santos.jpg", bio: "" },
          { id: "dir-secretaria", nome: "Maria Isabel A. Silva dos Santos", cargo: "Secretária-Geral", foto: "", bio: "" },
          { id: "dir-patrimonio", nome: "Pb. Jorge E. S. Bonacorso", cargo: "Secretário do Patrimônio", foto: "", bio: "" },
          { id: "dir-tesoureiro-1", nome: "Cristian Caixeta Fernandes", cargo: "1º Tesoureiro", foto: "/fotos/cristian-caixeta-fernandes-2.jpg", bio: "" },
          { id: "dir-tesoureira-2", nome: "Kivo de Souza Pessoa", cargo: "2º Tesoureiro", foto: "/fotos/kivo-souza-pessoa-2.jpg", bio: "" },
        ],
      },
      { id: "oficiais", nome: "Oficiais (presbíteros e diáconos)", membros: [] },
    ],
  },
  ministerios: {
    titulo: "Ministérios",
    introducao: "Departamentos e ministérios da igreja. Há um lugar para você servir e crescer.",
    itens: [
      { id: "louvor", nome: "Ministério de Louvor", descricao: "Conduz a igreja na adoração com música nos cultos e estudos.", imagem: "", lider: "", quando: "", contato: "" },
      { id: "infantil", nome: "Departamento Infantil", descricao: "Ensino da Palavra para as crianças, com o Culto Infantil durante o culto matutino.", imagem: "", lider: "", quando: "Domingos, 9h", contato: "" },
      { id: "juniores", nome: "Juniores", descricao: "Discipulado e comunhão para os juniores da igreja.", imagem: "", lider: "", quando: "", contato: "" },
      { id: "jovens", nome: "União de Jovens", descricao: "Encontros nos lares e Culto Jovem para a juventude da igreja.", imagem: "", lider: "", quando: "2º e 4º sábados, 18h30 · 3º sábado, 19h (Culto Jovem)", contato: "" },
      { id: "uaf", nome: "União Auxiliadora Feminina", descricao: "Reunião Sarah Kalley: estudo, oração e comunhão entre as mulheres da igreja.", imagem: "", lider: "", quando: "Terças, 14h30", contato: "" },
      { id: "uhc", nome: "União de Homens Congregacionais", descricao: "Comunhão e serviço entre os homens da igreja.", imagem: "", lider: "", quando: "", contato: "" },
      { id: "casais", nome: "Ministério de Casais", descricao: "Encontro para casais com oração e ação.", imagem: "", lider: "", quando: "3ª sexta-feira do mês, 20h", contato: "" },
      { id: "assistencia", nome: "Assistência Social", descricao: "Cuidado com os mais necessitados, com arrecadação e distribuição de doações.", imagem: "", lider: "Irmã Silvana Silva", quando: "", contato: "" },
    ],
  },
  mensagens: {
    titulo: "Mensagens",
    subtitulo: "Cultos, estudos bíblicos e séries da igreja no YouTube.",
    canal: "iecbsb",
    esconderCurtos: true,
    filtros: [
      { id: "cultos", rotulo: "Cultos Dominicais", playlistId: "PLycyoK7f40SCkZ0dtOxC-EtGvdFQtD-TG" },
      { id: "estudos", rotulo: "Estudos Bíblicos", playlistId: "PLycyoK7f40SCDR3BaBZ5lxv9ap4cSoMv8" },
      { id: "ebd", rotulo: "EBD", playlistId: "PLycyoK7f40SBuqAGNRrSRsjcI9dRG2J_r" },
      { id: "atos", rotulo: "Atos dos Apóstolos", playlistId: "PLycyoK7f40SAbRPCXpokc15e2CrP998q8" },
      { id: "corintios", rotulo: "Coríntios", playlistId: "PLycyoK7f40SAlfwjagywAZo_qG101Daz1" },
      { id: "aconselhamento", rotulo: "Aconselhamento Bíblico", playlistId: "PLycyoK7f40SDDJnq3UO4ITYjRs7PE89BO" },
      { id: "jovem", rotulo: "Culto Jovem", playlistId: "PLycyoK7f40SDNbDhEhJFp23TfJqQLw1FG" },
      { id: "eventos", rotulo: "Eventos", playlistId: "PLycyoK7f40SAPd8hvH0QPR7KhS3Y5qwEL" },
    ],
  },
  contribua: {
    titulo: "Dízimos e ofertas",
    texto:
      "Sua contribuição sustenta o culto, o ensino, a ação social e as missões da igreja. Obrigado por participar com generosidade.",
    versiculo: "Cada um contribua segundo propôs no seu coração, não com tristeza ou por necessidade; porque Deus ama ao que dá com alegria.",
    referencia: "2 Coríntios 9.7",
    pixChave: "",
    pixTipo: "CNPJ",
    pixFavorecido: "Primeira Igreja Evangélica Congregacional de Brasília — CNPJ 00.371.427/0001-04",
    contas: [],
  },
  contato: {
    titulo: "Fale conosco",
    texto: "Quer conhecer a igreja, pedir oração ou tirar uma dúvida? Mande uma mensagem.",
  },
  rodape: { texto: "Igreja, corpo de Cristo em Brasília." },
};

/**
 * Completa um conteúdo salvo com os campos que o modelo ganhou depois.
 * Sem isto, um campo novo no código quebraria a leitura de um conteúdo antigo.
 */
export function completarConteudo(salvo: unknown): Conteudo {
  const c = mesclar(CONTEUDO_PADRAO, salvo) as Conteudo;
  // correção do endereço (nov/2026): o antigo "SQ 415 / 70298-400" estava errado
  const e = c.geral.endereco;
  if (/SQS? 415|70298-400/.test(`${e.linha1} ${e.cep} ${e.consultaMapa}`)) c.geral.endereco = structuredClone(CONTEUDO_PADRAO.geral.endereco);
  for (const ev of c.eventos.itens) ev.local = ev.local.replace(/SHCS SQ 415/g, "SHCS SQS 416");
  // o Pr. Jefferson não faz mais parte do pastorado (nov/2026)
  for (const g of c.lideranca.grupos) g.membros = g.membros.filter((m) => !/Jefferson Pontes/i.test(m.nome));
  // fotos novas da liderança entram mesmo em conteúdo já salvo (se ainda sem foto)
  for (const g of c.lideranca.grupos) for (const m of g.membros) {
    if (!m.foto && /Hil[aá]rio Jos[eé]/.test(m.nome)) m.foto = "/fotos/pr-hilario-jose.jpg";
  }
  // hinário no site (nov/2026): entra no menu já salvo, depois do boletim (dá para ocultar no painel)
  if (!c.menu.some((m) => m.id === "hinario" || m.para === "/hinario")) {
    const i = c.menu.findIndex((m) => m.para === "/boletins");
    c.menu.splice(i >= 0 ? i + 1 : c.menu.length, 0, { id: "hinario", rotulo: "Hinário", para: "/hinario", visivel: true });
  }
  // Fotos da galeria nos lugares que estavam sem imagem (dez/2026), uma vez só
  if (!c.ajustes.includes("fotos-galeria-2026-12")) {
    if (!c.inicio.boasVindas.imagem) c.inicio.boasVindas.imagem = "/galeria/congresso-jovens-2026/5711.webp";
    c.ajustes = [...c.ajustes, "fotos-galeria-2026-12"];
  }
  // "Quem somos": troca a foto do retiro (almoço) por uma da igreja em adoração (dez/2026), uma vez só
  if (!c.ajustes.includes("foto-quem-somos-2026-12")) {
    if (!c.inicio.boasVindas.imagem || c.inicio.boasVindas.imagem === "/galeria/retiro-2026/9864.webp") c.inicio.boasVindas.imagem = "/galeria/congresso-jovens-2026/5711.webp";
    c.ajustes = [...c.ajustes, "foto-quem-somos-2026-12"];
  }
  // Ministérios sem foto ganham uma da galeria (dez/2026), uma vez só
  if (!c.ajustes.includes("fotos-ministerios-2026-12")) {
    const g = "/galeria/";
    const fotos: Record<string, string> = {
      louvor: `${g}congresso-jovens-2026/5667.webp`, infantil: `${g}congresso-jovens-2026/5710.webp`, juniores: `${g}congresso-jovens-2026/5711.webp`,
      jovens: `${g}congresso-jovens-2026/5433.webp`, uaf: `${g}retiro-2026/9730.webp`, uhc: `${g}aniversario-2025/9648.webp`,
      casais: `${g}retiro-2026/9798.webp`, assistencia: `${g}congresso-jovens-2026/5490.webp`,
    };
    for (const m of c.ministerios.itens) if (!m.imagem && fotos[m.id]) m.imagem = fotos[m.id]!;
    c.ajustes = [...c.ajustes, "fotos-ministerios-2026-12"];
  }
  // O menu volta à ordem de antes (dez/2026): desfaz a mudança do Boletim, uma vez só
  if (c.ajustes.includes("menu-boletim-2026-12") && !c.ajustes.includes("menu-volta-2026-12")) {
    const ordem = ["inicio", "sobre", "lideranca", "ministerios", "programacao", "mensagens", "boletim", "hinario", "contato", "contribua"];
    const pos = (m: { id: string; para: string }) => { const i = ordem.indexOf(m.para === "/boletins" ? "boletim" : m.id); return i < 0 ? 50 : i; };
    c.menu = c.menu.map((m, i) => ({ m, i })).sort((x, y) => pos(x.m) - pos(y.m) || x.i - y.i).map((x) => x.m);
    c.ajustes = [...c.ajustes, "menu-volta-2026-12"];
  }
  // Galeria no menu (dez/2026), uma vez só: logo depois do Boletim, sem mexer no resto
  if (!c.ajustes.includes("menu-galeria-2026-12")) {
    if (!c.menu.some((m) => m.para === "/galeria")) {
      const i = c.menu.findIndex((m) => m.para === "/boletins");
      c.menu.splice(i >= 0 ? i + 1 : c.menu.length, 0, { id: "galeria", rotulo: "Galeria", para: "/galeria", visivel: true });
    }
    c.ajustes = [...c.ajustes, "menu-galeria-2026-12"];
  }
  // Menu mais limpo (dez/2026), uma vez só: agrupa em menus suspensos SEM mudar a ordem
  if (!c.ajustes.includes("menu-grupos-2026-12")) {
    const grupos: Record<string, [string, string]> = {
      "/sobre": ["A Igreja", "Nossa história, missão e o que cremos"],
      "/lideranca": ["A Igreja", "Pastores e diretoria da igreja"],
      "/ministerios": ["A Igreja", "Onde servir, participar e crescer"],
      "/mensagens": ["Mídia", "Pregações e cultos gravados"],
      "/boletins": ["Mídia", "O informativo da semana"],
      "/galeria": ["Mídia", "Fotos dos nossos encontros"],
      "/hinario": ["Mídia", "Letras dos hinos para o culto"],
    };
    for (const m of c.menu) {
      const g = grupos[m.para];
      if (!g || m.grupo) continue;
      m.grupo = g[0];
      m.descricao ??= g[1];
      if (m.para === "/sobre" && m.rotulo === "A Igreja") m.rotulo = "Quem somos";
    }
    c.ajustes = [...c.ajustes, "menu-grupos-2026-12"];
  }
  // Boletim fora do grupo Mídia (dez/2026), uma vez só: fica solto no topo, logo antes de Mídia
  if (!c.ajustes.includes("menu-boletim-solto-2026-12")) {
    const i = c.menu.findIndex((m) => m.para === "/boletins");
    if (i >= 0 && c.menu[i]!.grupo === "Mídia") {
      const [b] = c.menu.splice(i, 1);
      b!.grupo = undefined;
      const j = c.menu.findIndex((m) => m.grupo === "Mídia");
      c.menu.splice(j >= 0 ? j : i, 0, b!);
    }
    c.ajustes = [...c.ajustes, "menu-boletim-solto-2026-12"];
  }
  // Hinário também fora do grupo Mídia (dez/2026), uma vez só: vira item solto logo depois de Mídia
  if (!c.ajustes.includes("menu-hinario-solto-2026-12")) {
    const i = c.menu.findIndex((m) => m.para === "/hinario");
    if (i >= 0 && c.menu[i]!.grupo === "Mídia") {
      const [h] = c.menu.splice(i, 1);
      h!.grupo = undefined;
      let ultimo = -1;
      c.menu.forEach((m, k) => { if (m.grupo === "Mídia") ultimo = k; });
      c.menu.splice(ultimo >= 0 ? ultimo + 1 : i, 0, h!);
    }
    c.ajustes = [...c.ajustes, "menu-hinario-solto-2026-12"];
  }
  // "Planeje sua visita" agora tem seção própria na página inicial (dez/2026)
  for (const b of c.inicio.hero.botoes) if (/planeje/i.test(b.rotulo) && b.link === "/contato") b.link = "/#visita";
  return c;
}

function mesclar(padrao: unknown, valor: unknown): unknown {
  if (valor === undefined || valor === null) return structuredClone(padrao);
  if (Array.isArray(padrao)) return Array.isArray(valor) ? valor : structuredClone(padrao);
  if (typeof padrao === "object" && padrao !== null) {
    if (typeof valor !== "object" || Array.isArray(valor)) return structuredClone(padrao);
    const saida: Record<string, unknown> = {};
    for (const k of Object.keys(padrao)) {
      saida[k] = mesclar((padrao as Record<string, unknown>)[k], (valor as Record<string, unknown>)[k]);
    }
    return saida;
  }
  return typeof valor === typeof padrao ? valor : padrao;
}

export function novoId(prefixo = "i") {
  return `${prefixo}-${Math.random().toString(36).slice(2, 9)}`;
}
