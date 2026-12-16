/** Sermão de domingo no app: chamadas, anotações (só no aparelho) e abrir as referências na Bíblia. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { chamar } from "./api";
import { interpretar, type Livro } from "./biblia";

export type PontoSermao = { id: string; texto: string; ref?: string };
export type SermaoApp = { data: string; culto: string; titulo: string; pregador: string; referencias: string[]; esboco: PontoSermao[]; atualizadoEm: string };

export const carregarSermoes = () => chamar<{ sermoes: SermaoApp[] }>("sermoes");

const chaveNotas = (data: string) => `sermao:notas:${data}`;
export const lerNotas = async (data: string) => (await AsyncStorage.getItem(chaveNotas(data)).catch(() => null)) ?? "";
export const gravarNotas = (data: string, t: string) => AsyncStorage.setItem(chaveNotas(data), t).catch(() => {});

// eslint-disable-next-line @typescript-eslint/no-require-imports
const LIVROS = (require("../dados/indice-biblia.json") as { livros: Livro[] }).livros;
/** "João 1.1-14" → "JHN.1.1" para abrir a aba Bíblia (ou null se não reconhecer). */
export function refParaBiblia(ref: string) {
  const r = interpretar(ref.replace(/(\d)\.(\d)/, "$1:$2"), LIVROS);
  return r ? `${r.livro}.${r.capitulo}${r.versiculo ? `.${r.versiculo}` : ""}` : null;
}
