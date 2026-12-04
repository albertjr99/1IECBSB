/**
 * Recepcionista virtual do site: responde dúvidas de visitantes (horários,
 * crianças, endereço, boletim, eventos…) só com o que está publicado no site.
 *
 * - Com ANTHROPIC_API_KEY na Vercel, usa o Claude (modelo pequeno e barato).
 * - Sem a chave, responde por palavras-chave com o mesmo conteúdo.
 * - Assuntos pessoais e delicados (oração, saúde, luto, aconselhamento…)
 *   nunca vão para a IA: a pessoa é encaminhada para alguém da igreja.
 * - Limites: tamanho da pergunta, mensagens por visitante e teto diário.
 */
import { ler, gravar } from "./armazem";
import { completarConteudo, type Conteudo } from "@/lib/conteudo";

export type Link = { rotulo: string; url: string };
export type Resposta = { resposta: string; links?: Link[]; humano?: boolean; ia?: boolean };
export type Mensagem = { de: "visitante" | "assistente"; texto: string };

const MODELO = "claude-haiku-5-5";
const MAX_PERGUNTA = 500;
const POR_VISITANTE = 15; // mensagens a cada 10 minutos
const TETO_DIA = 800; // chamadas à IA por dia, no site todo

const sem = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const hoje = () => new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
const dm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;

/* ------------------------------------------------------------------ limites */
const janelas = new Map<string, number[]>();
export function dentroDoLimite(ip: string) {
  const agora = Date.now();
  const v = (janelas.get(ip) ?? []).filter((t) => agora - t < 10 * 60_000);
  if (v.length >= POR_VISITANTE) return false;
  v.push(agora);
  janelas.set(ip, v);
  if (janelas.size > 5000) janelas.clear();
  return true;
}

async function cotaDoDia() {
  const chave = `recepcao:uso:${hoje()}`;
  const n = ((await ler<number>(chave).catch(() => 0)) ?? 0) + 1;
  await gravar(chave, n).catch(() => {});
  return n <= TETO_DIA;
}

/* ------------------------------------------------------------ o que o site diz */
type Base = { c: Conteudo; eventos: { titulo: string; data: string; horario: string; local: string }[]; boletim: { data: string; avisos: string[]; pastoral: string } | null };

let cache: { em: number; base: Base } | null = null;
async function base(): Promise<Base> {
  if (cache && Date.now() - cache.em < 5 * 60_000) return cache.base;
  const c = completarConteudo(await ler("conteudo:publicado"));
  const d = hoje();
  let agenda: Base["eventos"] = [];
  try {
    const { lerAgenda } = await import("./secretaria");
    const a = await lerAgenda();
    agenda = a.eventos.filter((e) => !e.exemplo).map((e) => ({ titulo: e.titulo, data: e.data, horario: e.hora ?? "", local: e.local ?? "" }));
  } catch { /* sem agenda */ }
  const proprios = c.eventos.itens.filter((e) => e.publicado !== false).map((e) => ({ titulo: e.titulo, data: e.data, horario: e.horario, local: e.local }));
  const vistos = new Set<string>();
  const eventos = [...proprios, ...agenda]
    .filter((e) => (e.data ?? "") >= d)
    .filter((e) => { const k = `${e.data}|${sem(e.titulo).replace(/\W/g, "")}`; if (vistos.has(k)) return false; vistos.add(k); return true; })
    .sort((a, b) => a.data.localeCompare(b.data))
    .slice(0, 25);
  let boletim: Base["boletim"] = null;
  try {
    const { indice, obter } = await import("./boletins");
    const { avisosPublicos, tituloAviso, pastorais, limpo } = await import("@/lib/boletim-web");
    const r = (await indice()).filter((b) => b.publicado).sort((a, b) => b.data.localeCompare(a.data))[0];
    const b = r && (await obter(r.id));
    if (b) {
      const p = pastorais(b)[0];
      boletim = {
        data: b.data,
        pastoral: p ? limpo(p.titulo) : "",
        avisos: avisosPublicos(b).avisos.slice(0, 14).map((a) => {
          const corpo = limpo((a.texto ?? "").replace(/<[^>]+>/g, " ")).slice(0, 280);
          return `${tituloAviso(a)}${corpo ? `: ${corpo}` : ""}`;
        }),
      };
    }
  } catch { /* sem boletim */ }
  const b: Base = { c, eventos, boletim };
  cache = { em: Date.now(), base: b };
  return b;
}

function zap(c: Conteudo) {
  const n = (c.geral.whatsapp || "").replace(/\D/g, "");
  return n ? `https://wa.me/${n.length <= 11 ? `55${n}` : n}` : "";
}

function linksContato(c: Conteudo): Link[] {
  const l: Link[] = [];
  const w = zap(c);
  if (w) l.push({ rotulo: "WhatsApp da igreja", url: w });
  if (c.geral.telefone) l.push({ rotulo: `Ligar ${c.geral.telefone}`, url: `tel:${c.geral.telefone.replace(/\D/g, "")}` });
  l.push({ rotulo: "Fale conosco", url: "/contato" });
  return l;
}

function programacaoTexto(c: Conteudo) {
  return c.programacao.dias
    .map((d) => `${d.dia}: ${d.itens.map((i) => `${i.titulo} às ${i.horario}${i.detalhe ? ` (${i.detalhe})` : ""}`).join("; ")}${d.observacao ? `. ${d.observacao}` : ""}`)
    .join("\n")
    .replace(/(?<!\*)\*(?!\*)/g, "");
}

function contexto({ c, eventos, boletim }: Base) {
  const e = c.geral.endereco;
  const partes = [
    `IGREJA: ${c.geral.nome} (${c.geral.nomeCurto}). ${c.geral.slogan}`,
    `ENDEREÇO: ${e.linha1}${e.linha2 ? `, ${e.linha2}` : ""}${e.cep ? `, CEP ${e.cep}` : ""}. Página com mapa e rotas: /contato`,
    `CONTATO: telefone ${c.geral.telefone || "—"}; WhatsApp ${c.geral.whatsapp || "—"}; e-mail ${c.geral.email || "—"}${c.geral.horarioAtendimento ? `; atendimento ${c.geral.horarioAtendimento}` : ""}. Instagram ${c.geral.redes.instagram || "—"}; YouTube ${c.geral.redes.youtube || "—"}.`,
    `PROGRAMAÇÃO SEMANAL (página /programacao):\n${programacaoTexto(c)}${c.programacao.aviso ? `\nAviso: ${c.programacao.aviso}` : ""}`,
    `PRIMEIRA VISITA (/#visita): ${c.inicio.visita.texto} Culto: ${c.inicio.visita.culto} Crianças: ${c.inicio.visita.criancas} Chegada: ${c.inicio.visita.chegada}`,
    `MINISTÉRIOS (/ministerios):\n${c.ministerios.itens.map((m) => `- ${m.nome}: ${m.descricao}${m.quando ? ` Quando: ${m.quando}.` : ""}${m.lider ? ` Líder: ${m.lider}.` : ""}`).join("\n")}`,
    `PRÓXIMOS EVENTOS (/programacao):\n${eventos.map((x) => `- ${dm(x.data)} ${x.titulo}${x.horario ? ` às ${x.horario}` : ""}${x.local ? ` — ${x.local}` : ""}`).join("\n") || "nenhum cadastrado"}`,
    boletim ? `BOLETIM DE ${dm(boletim.data)} (/boletins): pastoral "${boletim.pastoral}". Avisos:\n${boletim.avisos.map((a) => `- ${a}`).join("\n")}` : "",
    `CONTRIBUIÇÃO (/contribua): ${c.contribua.pixChave ? `Pix ${c.contribua.pixTipo} ${c.contribua.pixChave} (${c.contribua.pixFavorecido}). ` : ""}${c.contribua.contas.map((k) => `${k.banco} ag. ${k.agencia} cc ${k.conta}`).join("; ")}`,
    `SOBRE (/sobre): ${c.sobre.introducao} Missão: ${c.sobre.missao}`,
    `OUTRAS PÁGINAS: mensagens e cultos gravados /mensagens; transmissão ao vivo /ao-vivo; galeria de fotos /galeria; liderança /lideranca; hinário /hinario.`,
  ];
  return partes.filter(Boolean).join("\n\n");
}

/* ------------------------------------------------------ assuntos delicados */
// "culto de oração" é pergunta de horário; "orem por mim" é pedido pessoal
const DELICADO = /(\bor(ar|e|em|em) p(or|el)|pedido(s)? de oracao|preciso de oracao|pedir oracao|\bdoen[cç]?|\bdoente|hospital|internad|cancer|cirurgia|\bluto\b|falec|morreu|\bmorte\b|velorio|depress|ansiedade|panico|suicid|me matar|tirar minha vida|aconselh|\bcrise\b|separac|divorcio|abuso|violencia|agress|traicao|desempreg|passando fome|ajuda financeira|cesta basica|\bvicio\b|\bdrogas?\b|alcool)/;
const RISCO = /(suicid|me matar|tirar minha vida|acabar com (a|minha) vida|n[aã]o quero mais viver)/;

function humano(c: Conteudo, texto: string): Resposta {
  const risco = RISCO.test(sem(texto));
  return {
    humano: true,
    resposta: (risco
      ? "Sinto muito que você esteja passando por isso. Você não está sozinho. Se estiver em perigo agora, ligue **188** (CVV, 24 horas, gratuito) ou **192** (SAMU).\n\n"
      : "Obrigado por confiar isso a nós. Esse é um assunto para uma pessoa de verdade cuidar, não para um assistente automático. ")
      + "Fale com a igreja por um dos canais abaixo: o pastor ou alguém da equipe vai ouvir você com carinho e reserva.",
    links: [...(risco ? [{ rotulo: "Ligar 188 (CVV)", url: "tel:188" }] : []), ...linksContato(c)],
  };
}

/* ------------------------------------------- respostas sem IA (palavras-chave) */
function porPalavras(b: Base, pergunta: string): Resposta {
  const { c, eventos, boletim } = b;
  const q = sem(pergunta);
  const e = c.geral.endereco;
  if (/(hor[aá]rio|culto|que horas|domingo|quando|programa|reuni|ebd|escola biblica|estudo)/.test(q))
    return { resposta: `Esta é a programação da semana:\n\n${programacaoTexto(c)}`, links: [{ rotulo: "Ver programação", url: "/programacao" }] };
  if (/(crian|filh|beb|infantil|kids|junior)/.test(q))
    return { resposta: c.inicio.visita.criancas, links: [{ rotulo: "Ministérios", url: "/ministerios" }] };
  if (/(endere|onde fica|chegar|localiza|mapa|estaciona|como ir|uber|waze)/.test(q))
    return { resposta: `Estamos em **${e.linha1}**${e.linha2 ? `, ${e.linha2}` : ""}${e.cep ? ` (CEP ${e.cep})` : ""}.`, links: [{ rotulo: "Mapa e rotas", url: "/contato" }] };
  if (/(boletim|aviso|informativo)/.test(q))
    return { resposta: boletim ? `O boletim mais recente é de ${dm(boletim.data)}${boletim.pastoral ? `, com a pastoral “${boletim.pastoral}”` : ""}.` : "Os boletins ficam na página Boletim.", links: [{ rotulo: "Ler o boletim", url: "/boletins" }] };
  if (/(evento|agenda|calend|proxim|retiro|congresso|aniversario|natal)/.test(q))
    return { resposta: eventos.length ? `Próximos eventos:\n\n${eventos.slice(0, 6).map((x) => `• ${dm(x.data)} — ${x.titulo}${x.horario ? `, ${x.horario}` : ""}`).join("\n")}` : "Ainda não há eventos cadastrados para os próximos dias.", links: [{ rotulo: "Agenda completa", url: "/programacao" }] };
  if (/(pix|oferta|d[ií]zimo|contribu|doa)/.test(q))
    return { resposta: c.contribua.pixChave ? `Você pode contribuir pelo Pix **${c.contribua.pixChave}** (${c.contribua.pixFavorecido}).` : "Veja as formas de contribuir na página Contribua.", links: [{ rotulo: "Contribua", url: "/contribua" }] };
  if (/(ao vivo|transmiss|youtube|assistir|mensage|prega|serm)/.test(q))
    return { resposta: "Os cultos são transmitidos no YouTube, e as mensagens anteriores ficam na página Mensagens.", links: [{ rotulo: "Ao vivo", url: "/ao-vivo" }, { rotulo: "Mensagens", url: "/mensagens" }] };
  if (/(minist|jovens|casais|louvor|mulher|homens|servir|volunt)/.test(q))
    return { resposta: `Temos estes ministérios: ${c.ministerios.itens.map((m) => m.nome).join(", ")}.`, links: [{ rotulo: "Conhecer os ministérios", url: "/ministerios" }] };
  if (/(batis|membro|casamento|casar|batizar|visita pastoral|pastor)/.test(q))
    return { resposta: "Para batismo, membresia, casamento ou para conversar com o pastor, o melhor é falar direto com a igreja.", links: linksContato(c) };
  if (/(telefone|contato|whats|falar com|e-?mail|atendente|pessoa)/.test(q))
    return { resposta: "Claro! Estes são os canais da igreja:", links: linksContato(c) };
  if (/(primeira vez|visitar|visitante|conhecer a igreja|roupa|vestir)/.test(q))
    return { resposta: `${c.inicio.visita.culto}\n\n${c.inicio.visita.chegada}`, links: [{ rotulo: "Planeje sua visita", url: "/#visita" }] };
  return { resposta: "Não tenho certeza sobre isso. Posso ajudar com horários, crianças, endereço, eventos, boletim e contribuição, ou você pode falar com alguém da igreja.", links: linksContato(c) };
}

/* ------------------------------------------------------------------- com IA */
async function comIA(b: Base, historico: Mensagem[], chave: string): Promise<Resposta | null> {
  const sistema = `Você é o assistente virtual (recepcionista) do site da ${b.c.geral.nome}, em Brasília.
Responda em português do Brasil, com calor e simplicidade, em no máximo 4 frases curtas. Use **negrito** só para horários e endereços.
Regras:
- Use SOMENTE as informações abaixo. Se não souber, diga que não tem essa informação e sugira falar com a igreja. Nunca invente horários, nomes, datas ou valores.
- Você é um assistente automático, não uma pessoa; se perguntarem, diga isso.
- Pedidos de oração, saúde, luto, crises, aconselhamento, finanças pessoais ou qualquer assunto pessoal delicado: não aconselhe; diga com carinho que uma pessoa da igreja vai cuidar disso e indique o contato.
- Perguntas sobre doutrina: responda em uma ou duas frases a partir do que está em "SOBRE" e convide a conversar com o pastor.
- Não fale de política, não opine sobre outras igrejas e não trate de assuntos alheios à igreja.
- Quando fizer sentido, cite a página do site (ex.: /programacao) no fim, entre parênteses.

INFORMAÇÕES PUBLICADAS NO SITE (hoje é ${dm(hoje())}):
${contexto(b)}`;
  const msgs = historico.slice(-8).map((m) => ({ role: m.de === "visitante" ? "user" : "assistant", content: m.texto.slice(0, MAX_PERGUNTA * 2) }));
  while (msgs.length && msgs[0]!.role !== "user") msgs.shift();
  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": chave, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: process.env.RECEPCAO_MODELO || MODELO, max_tokens: 400, system: sistema, messages: msgs }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!r.ok) { console.error("[recepcao]", r.status, (await r.text()).slice(0, 300)); return null; }
    const d = (await r.json()) as { content?: { type: string; text?: string }[] };
    const texto = (d.content ?? []).filter((x) => x.type === "text").map((x) => x.text).join("").trim();
    if (!texto) return null;
    // páginas citadas viram botões
    const paginas: Record<string, string> = { "/programacao": "Programação", "/contato": "Mapa e contato", "/boletins": "Boletim", "/ministerios": "Ministérios", "/contribua": "Contribua", "/ao-vivo": "Ao vivo", "/mensagens": "Mensagens", "/galeria": "Galeria", "/sobre": "A Igreja", "/#visita": "Planeje sua visita", "/lideranca": "Liderança" };
    const links = Object.entries(paginas).filter(([p]) => new RegExp(`${p.replace(/[/#]/g, "\\$&")}(?![\\w-])`).test(texto)).slice(0, 3).map(([url, rotulo]) => ({ url, rotulo }));
    return { resposta: texto.replace(/\s*\((?:veja |ver |em )?\/[\w#-]+\)/g, "").trim(), links, ia: true };
  } catch (e) {
    console.error("[recepcao]", e);
    return null;
  }
}

export async function responder(historico: Mensagem[], ip: string): Promise<Resposta> {
  const b = await base();
  const ultima = historico.filter((m) => m.de === "visitante").at(-1)?.texto.trim() ?? "";
  if (!ultima) return { resposta: "Como posso ajudar?" };
  if (ultima.length > MAX_PERGUNTA) return { resposta: `Pode resumir em até ${MAX_PERGUNTA} caracteres? Assim consigo ajudar melhor.` };
  if (!dentroDoLimite(ip)) return { resposta: "Recebi muitas mensagens em pouco tempo. Tente de novo em alguns minutos ou fale direto com a igreja.", links: linksContato(b.c) };
  if (DELICADO.test(sem(ultima))) return humano(b.c, ultima);
  const chave = process.env.ANTHROPIC_API_KEY;
  if (chave && (await cotaDoDia())) {
    const r = await comIA(b, historico, chave);
    if (r) return r;
  }
  return porPalavras(b, ultima);
}
