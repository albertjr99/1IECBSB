/**
 * Aniversário: no app instalado (Android), o próprio aparelho guarda o aviso
 * dos parabéns para as 8h do próximo aniversário. Reagenda a cada abertura do
 * app (se a data mudar, segue a nova). No app pela tela de início, quem avisa
 * é o servidor.
 */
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

function proximo(nascimento: string) {
  const [, m, d] = nascimento.split("-").map(Number) as [number, number, number];
  const agora = new Date();
  for (const ano of [agora.getFullYear(), agora.getFullYear() + 1]) {
    const dia = m === 2 && d === 29 && !bissexto(ano) ? 28 : d;
    const q = new Date(ano, m - 1, dia, 8, 0, 0);
    if (q.getTime() > agora.getTime()) return q;
  }
  return null;
}

export async function agendarParabens(nascimento: string | undefined, nome: string) {
  if (Platform.OS === "web" || !/^\d{4}-\d{2}-\d{2}$/.test(nascimento ?? "")) return;
  try {
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== "granted") return; // não pede permissão só por isso
    const quando = proximo(nascimento!);
    if (!quando) return;
    const marca = `${nascimento}|${quando.toISOString()}`;
    const salvo = JSON.parse((await AsyncStorage.getItem(CHAVE)) ?? "null") as { id: string; marca: string } | null;
    if (salvo?.marca === marca) return;
    if (salvo?.id) await Notifications.cancelScheduledNotificationAsync(salvo.id).catch(() => {});
    const id = await Notifications.scheduleNotificationAsync({
      content: { title: `Feliz aniversário, ${nome.trim().split(/\s+/)[0]}!`, body: "A 1ª IEC Brasília celebra a sua vida hoje. O Senhor te abençoe e te guarde!", data: { tela: "inicio" }, sound: "default" },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: quando, channelId: "avisos" },
    });
    await AsyncStorage.setItem(CHAVE, JSON.stringify({ id, marca }));
  } catch { /* sem aviso, segue a vida */ }
}
