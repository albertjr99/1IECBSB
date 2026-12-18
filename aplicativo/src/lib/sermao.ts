/** Sermão de domingo no app: chamadas, anotações (só no aparelho) e abrir as referências na Bíblia. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { chamar } from "./api";
import { interpretar, type Livro } from "./biblia";

export type PontoSermao = { id: string; texto: string; ref?: string };
export type SermaoApp = { data: string; culto: string; titulo: string; pregador: string; referencias: string[]; esboco: PontoSermao[]; roteiro?: string; atualizadoEm: string };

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

/** "Romanos 12.3–8" → "Romanos 12" (para os "v. 3" do esboço). */
export const livroCapitulo = (base?: string) => base?.match(/^(.+?\s\d{1,3})(?:[.:]|$)/)?.[1];

const REF = /((?:[1-3]\s?)?[A-ZÁÉÍÓÚ][a-záéíóúâêôãõç]{1,14})\s(\d{1,3})[.:](\d{1,3}(?:[–-]\d{1,3})?)|\b(?:vv?\.\s?|versos?\s)(\d{1,3}(?:[–-]\d{1,3})?)/g;
/** Divide o texto em trechos, marcando as referências bíblicas que dá para abrir. */
export function comReferencias(texto: string, base?: string): { texto: string; ref?: string }[] {
  const lc = livroCapitulo(base);
  const out: { texto: string; ref?: string }[] = [];
  let ult = 0;
  for (const m of texto.matchAll(REF)) {
    const ref = m[1] ? `${m[1]} ${m[2]}.${m[3]}` : lc ? `${lc}.${m[4]}` : null;
    const alvo = ref ? refParaBiblia(ref) : null;
    if (!alvo) continue;
    if (m.index! > ult) out.push({ texto: texto.slice(ult, m.index) });
    out.push({ texto: m[0], ref: alvo });
    ult = m.index! + m[0].length;
  }
  if (ult < texto.length) out.push({ texto: texto.slice(ult) });
  return out;
}
