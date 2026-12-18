/**
 * Aniversário: no dia, às 8h de Brasília, a pessoa recebe os parabéns da igreja
 * (uma vez por ano). Vai para o app pela tela de início (iPhone); o app Android
 * agenda o próprio aviso no aparelho, então aqui é só web, para não repetir.
 */
import { emBrasilia } from "@/lib/datas";
import { lerMembros } from "./membros";
import { avisarUmaVez } from "./push";

const bissexto = (a: number) => (a % 4 === 0 && a % 100 !== 0) || a % 400 === 0;

/** A pessoa faz aniversário hoje? (quem nasceu em 29/02 comemora em 28/02 nos anos comuns) */
export function fazAniversario(nascimento: string | undefined, b = emBrasilia()) {
  const m = nascimento?.match(/^\d{4}-(\d{2})-(\d{2})$/);
  if (!m) return false;
  const [mes, dia] = [Number(m[1]), Number(m[2])];
  if (mes === 2 && dia === 29 && !bissexto(b.ano)) return b.mes === 2 && b.dia === 28;
  return mes === b.mes && dia === b.dia;
}

export const primeiroNome = (n: string) => n.trim().split(/\s+/)[0] ?? n;

export async function parabenizarAniversariantes() {
  const b = emBrasilia();
  if (b.hora < 8 || b.hora >= 21) return 0;
  const hoje = (await lerMembros()).filter((m) => m.situacao === "ativo" && fazAniversario(m.nascimento, b));
  for (const m of hoje) {
    await avisarUmaVez(`aniversario:${b.ano}:${m.id}`, [m.id], {
      titulo: `Feliz aniversário, ${primeiroNome(m.nome)}!`,
      texto: "A 1ª IEC Brasília celebra a sua vida hoje. O Senhor te abençoe e te guarde!",
      dados: { tela: "inicio" },
    }, { soWeb: true });
  }
  return hoje.length;
}
