/** Aniversário no app: quem faz aniversário hoje (os parabéns vêm do servidor, às 9h). */
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

const CHAVE = "aniversario:aviso";
const bissexto = (a: number) => (a % 4 === 0 && a % 100 !== 0) || a % 400 === 0;

/** Faz aniversário no dia "aaaa-mm-dd"? (29/02 comemora em 28/02 nos anos comuns) */
export function fazAniversarioEm(nascimento: string | undefined, dia: string) {
  const n = nascimento?.match(/^\d{4}-(\d{2})-(\d{2})$/);
  if (!n) return false;
  const ano = Number(dia.slice(0, 4));
  const alvo = n[1] === "02" && n[2] === "29" && !bissexto(ano) ? "02-28" : `${n[1]}-${n[2]}`;
  return dia.slice(5) === alvo;
}

/**
 * Os parabéns agora chegam pelo servidor às 9h, em todos os aparelhos. Versões
 * anteriores do app guardavam um aviso no próprio aparelho (às 8h): aqui ele é
 * cancelado, para a pessoa não receber os parabéns duas vezes.
 */
export async function agendarParabens(_nascimento?: string, _nome?: string) {
  if (Platform.OS === "web") return;
  try {
    const salvo = JSON.parse((await AsyncStorage.getItem(CHAVE)) ?? "null") as { id: string } | null;
    if (salvo?.id) await Notifications.cancelScheduledNotificationAsync(salvo.id).catch(() => {});
    if (salvo) await AsyncStorage.removeItem(CHAVE);
  } catch { /* segue */ }
}
