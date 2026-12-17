/** Mensagens que a liderança manda para a equipe pelo app (Participar › Notificar). */
import { ler, gravar } from "./armazem";

export type MensagemLider = { id: string; ministerioId: string; de: string; deNome: string; para: string[]; texto: string; em: string };
const CHAVE = "escalas:mensagens";

export async function lerMensagensLider(): Promise<MensagemLider[]> { return (await ler<MensagemLider[]>(CHAVE)) ?? []; }
export async function gravarMensagensLider(l: MensagemLider[]) {
  // guarda 90 dias e no máximo 600 mensagens
  const limite = new Date(Date.now() - 90 * 864e5).toISOString();
  await gravar(CHAVE, l.filter((m) => m.em >= limite).slice(-600));
}
