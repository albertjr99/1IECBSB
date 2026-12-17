/**
 * Lembretes de escala no celular (pedido da igreja, 14/12/2026):
 *   - 6 dias antes: no dia D-6, a partir das 9h (horário de Brasília);
 *   - 2 dias antes: no dia D-2, a partir das 9h;
 *   - 2 horas antes do início do culto.
 * Vale para quem está escalado numa escala publicada e não recusou.
 *
 * Roda a cada 30 minutos, das 6h às 23h59 (agendamento do GitHub, .github/workflows/lembretes.yml)
 * e uma vez por dia pela Vercel, como reserva. Cada lembrete sai uma vez só por
 * pessoa e escala ("lemb:<marco>:<escala>:<pessoa>"). Se o agendamento atrasar,
 * o lembrete ainda sai dentro da janela; fora dela, não sai (para não chegar
 * fora de hora, por exemplo de madrugada).
 *
 * Horários: todas as contas em instantes absolutos (UTC) e todos os textos no
 * horário de Brasília (America/Sao_Paulo, UTC−3, sem horário de verão).
 */
import { DIAS, emBrasilia } from "@/lib/datas";
import { diaDe, instante, type Escala } from "@/lib/escalas";
import { gravar, ler } from "./armazem";

const H = 3600e3;
const ENVIADOS = "lembretes-escala-enviados";

type Marco = { chave: "6d" | "2d" | "2h"; de: number; ate: number };

/** "2026-12-20" menos n dias (calendário, sem fuso). */
function diaMenos(dia: string, n: number) {
  const [a, m, d] = dia.split("-").map(Number);
  return new Date(Date.UTC(a!, m! - 1, d! - n)).toISOString().slice(0, 10);
}

/** Janelas de envio de cada lembrete para um culto que começa em `inicio`. */
export function marcosDe(inicio: string): Marco[] {
  const t = Date.parse(inicio);
  const dia = diaDe(inicio); // dia do culto em Brasília
  const seis = Date.parse(instante(diaMenos(dia, 6), "09:00"));
  const dois = Date.parse(instante(diaMenos(dia, 2), "09:00"));
  return [
    { chave: "6d", de: seis, ate: Math.min(seis + 12 * H, t) },
    { chave: "2d", de: dois, ate: Math.min(dois + 12 * H, t - 2 * H) },
    { chave: "2h", de: t - 2 * H, ate: t - 20 * 60e3 },
  ];
}

/** "19h" ou "19h30", no horário de Brasília. */
function horaCurta(iso: string) {
  const b = emBrasilia(iso);
  return `${b.hora}h${b.minuto ? String(b.minuto).padStart(2, "0") : ""}`;
}
/** "domingo, 20/12", no horário de Brasília. */
function diaCurto(iso: string) {
  const b = emBrasilia(iso);
  return `${DIAS[b.semana]}, ${String(b.dia).padStart(2, "0")}/${String(b.mes).padStart(2, "0")}`;
}

function mensagem(marco: Marco["chave"], e: Escala, ministerio: string, funcoes: string, pendente: boolean) {
  const quando = `${diaCurto(e.inicio)}, às ${horaCurta(e.inicio)}`;
  const confirme = pendente ? " Falta confirmar no app." : "";
  if (marco === "6d") return { titulo: `Faltam 6 dias · ${ministerio}`, texto: `Você serve ${quando}: ${funcoes} no ${e.titulo}.${confirme}` };
  if (marco === "2d") return { titulo: `Depois de amanhã você serve · ${ministerio}`, texto: `${quando[0]!.toUpperCase()}${quando.slice(1)}: ${funcoes} no ${e.titulo}.${confirme || " Contamos com você!"}` };
  return { titulo: `Daqui a 2 horas · ${ministerio}`, texto: `Às ${horaCurta(e.inicio)}: ${funcoes} no ${e.titulo}${e.local ? ` (${e.local})` : ""}. Até já!${pendente ? " Você ainda não confirmou." : ""}` };
}

/** Envia os lembretes que estão na hora. Devolve quantos saíram. */
export async function enviarLembretesEscala(agora = Date.now()) {
  const { lerEscalas, lerMinisterios } = await import("./escalas");
  const { enviarPush } = await import("./push");
  const ms = new Map((await lerMinisterios()).map((m) => [m.id, m]));
  const feitos = new Set((await ler<string[]>(ENVIADOS)) ?? []);
  const fila: { chave: string; membroId: string; msg: { titulo: string; texto: string; dados: Record<string, string> } }[] = [];

  for (const e of await lerEscalas()) {
    if (e.situacao !== "publicada" || e.exemplo) continue;
    const t = Date.parse(e.inicio);
    if (t < agora || t - agora > 7 * 24 * H) continue; // só os próximos 7 dias
    const m = ms.get(e.ministerioId);
    if (!m) continue;
    const fn = new Map(m.funcoes.map((f) => [f.id, f.nome]));
    const marco = marcosDe(e.inicio).find((x) => agora >= x.de && agora < x.ate);
    if (!marco) continue;
    const pessoas = new Set(e.vagas.filter((v) => v.membroId && !v.sugerida && v.resposta !== "recusado").map((v) => v.membroId!));
    for (const id of pessoas) {
      const chave = `lemb:${marco.chave}:${e.id}:${id}`;
      if (feitos.has(chave)) continue;
      const minhas = e.vagas.filter((v) => v.membroId === id && !v.sugerida && v.resposta !== "recusado");
      const funcoes = minhas.map((v) => fn.get(v.funcaoId) ?? "Serviço").join(" e ");
      const msg = mensagem(marco.chave, e, m.nome, funcoes, minhas.some((v) => v.resposta === "pendente"));
      fila.push({ chave, membroId: id, msg: { ...msg, dados: { tela: "escala", id: e.id } } });
    }
  }
  if (!fila.length) return 0;

  // marca antes de enviar: se duas rodadas se cruzarem, ninguém recebe em dobro
  const lista = [...fila.map((f) => f.chave), ...feitos].slice(0, 5000);
  await gravar(ENVIADOS, lista);
  // o APK agenda estes mesmos lembretes no aparelho; aqui vão só para o app da tela de início
  for (const f of fila) await enviarPush([f.membroId], f.msg, { soWeb: true });
  return fila.length;
}

/** Trava simples para a chamada pública (a cada 10 min): no máximo 1 rodada a cada 2 minutos. */
export async function podeRodarAgora(agora = Date.now()) {
  const ult = await ler<number>("lembretes-escala-ultima");
  if (ult && agora - ult < 2 * 60e3) return false;
  await gravar("lembretes-escala-ultima", agora);
  return true;
}
