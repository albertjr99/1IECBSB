/**
 * Peças das escalas copiando o protótipo "Escalas IECB" (pedido da igreja):
 * superfícies arredondadas, pílulas, sombras leves, degradês azuis, cor por
 * ministério e estados em verde/âmbar/vermelho/índigo. Tema claro único.
 */
import { CalendarDays, ExternalLink, Guitar, Play, Shirt } from "lucide-react-native";
import { Children, useId, type ReactNode } from "react";
import { ActivityIndicator, Image, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import * as Haptics from "expo-haptics";
import { linkOuvir, type Musica, type TemaEscala } from "@/lib/escalas";
import { F } from "@/lib/tema";
import { useAlturaTeclado } from "@/lib/teclado";
import { IconeMinisterio } from "../IconeMinisterio";
import { useRepertorioDaEscala } from "@/lib/repertorio";
import { useFoto } from "@/lib/foto";

/** Tokens do protótipo (tema claro). */
export const CLARA = {
  escuro: false,
  branco: "#FFFFFF", nevoa: "#F3F6F9", azul: "#00436F", azul2: "#0A5A8F", noite: "#002A47", ceu: "#D9E6EF", medio: "#5B7F99", grafite: "#1D2B36", linha: "#E3EAF0", fundo: "#EEF2F6",
  cruz: "#CC2127",
  ok: "#17845A", okBg: "#E4F4EC", pend: "#B0700F", pendBg: "#FCF1DE", nao: "#C0392B", naoBg: "#FCE9E7", sug: "#3D5FB4", sugBg: "#E9EEFA",
  /** fundo de botões e chips selecionados */
  acao: "#00436F",
  zebra: "#FAFCFD", tinta: "#F7FAFC", tracejado: "#C9D6E0", alca: "#D3DDE5", selBg: "#F2F7FB", passado: "#B5C4D0",
  rXl: 28, rL: 20, r: 14, rS: 10,
};
/** O mesmo desenho no modo escuro: superfícies azul-noite, texto claro, estados mais suaves. */
const ESCURA: typeof CLARA = {
  escuro: true,
  branco: "#141F2A", nevoa: "#1C2935", azul: "#8FB6D3", azul2: "#8FB6D3", noite: "#E9EFF5", ceu: "#1F3448", medio: "#8AA3B8", grafite: "#D7E1EA", linha: "#26364A", fundo: "#0B1219",
  cruz: "#E5484D",
  ok: "#4CC38A", okBg: "rgba(76,195,138,0.15)", pend: "#E5A84B", pendBg: "rgba(229,168,75,0.15)", nao: "#F07468", naoBg: "rgba(240,116,104,0.15)", sug: "#93AAF0", sugBg: "rgba(147,170,240,0.15)",
  acao: "#1C5C8F",
  zebra: "#17232F", tinta: "#17232F", tracejado: "#34465A", alca: "#34465A", selBg: "#1A2E42", passado: "#4A5D70",
  rXl: 28, rL: 20, r: 14, rS: 10,
};
/** Paleta em uso (segue o tema do app: a raiz chama aplicarPaleta). */
export const M = { ...CLARA };
export function aplicarPaleta(escuro: boolean) { if (M.escuro !== escuro) Object.assign(M, escuro ? ESCURA : CLARA); }
/** Textos sobre os cartões azuis (iguais nos dois temas). */
export const CEU = "#D9E6EF";
export const NOITE_FIXA = "#002A47";
export const sombra1 = { shadowColor: "#002A47", shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 } as const;
export const sombra2 = { shadowColor: "#002A47", shadowOpacity: 0.12, shadowRadius: 22, shadowOffset: { width: 0, height: 10 }, elevation: 5 } as const;
export const sombra3 = { shadowColor: "#002A47", shadowOpacity: 0.22, shadowRadius: 34, shadowOffset: { width: 0, height: 18 }, elevation: 10 } as const;

/** Cor de cada ministério (como no protótipo). */
const CLAREAR: Record<string, string> = { "#1F64AD": "#6FA6E6", "#0B7F8F": "#4DC1CF", "#6B4EA8": "#A98BE6", "#9A5B2E": "#D9965F", "#A3456F": "#E07FA8", "#3E5872": "#9DB4CC" };
export function gc(nome: string): { g: string; bg: string } {
  const c = gcClaro(nome);
  if (!M.escuro) return c;
  const g = CLAREAR[c.g] ?? M.azul;
  const [r, gg, b] = [1, 3, 5].map((i) => parseInt(g.slice(i, i + 2), 16));
  return { g, bg: `rgba(${r},${gg},${b},0.16)` };
}
function gcClaro(nome: string): { g: string; bg: string } {
  const n = nome.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  if (/louvor|musica|coral|banda/.test(n)) return { g: "#1F64AD", bg: "#E3EEFA" };
  if (/\bsom\b|multimid|midia|tecnic|transmiss|projec/.test(n)) return { g: "#0B7F8F", bg: "#DDF1F3" };
  if (/\bebd\b|escola|infantil|cultinho|ensino|crianc|junior|adolesc|classe|professor/.test(n)) return { g: "#6B4EA8", bg: "#EEE9F8" };
  if (/cantina|cozinha|lanche|cafe/.test(n)) return { g: "#9A5B2E", bg: "#F6ECE3" };
  // antes de "oração": "Porteiros de oração" é acolhimento
  if (/portaria|recepc|porteir|oficia|plantao|acolh|diacon/.test(n)) return { g: "#A3456F", bg: "#F8E8EF" };
  if (/prega|estudo|palavra|pulpito|oracao|intercess/.test(n)) return { g: "#3E5872", bg: "#E6ECF2" };
  return { g: CLARA.azul, bg: CLARA.ceu };
}

/** Degradê de fundo (o CSS do protótipo usa linear-gradient). */
export function Degrade({ cores, angulo = 160, raio = 0 }: { cores: [string, number][]; angulo?: number; raio?: number }) {
  const a = ((angulo - 90) * Math.PI) / 180;
  const x = Math.cos(a) / 2, y = Math.sin(a) / 2;
  // id único por desenho: no navegador, telas anteriores ficam escondidas na página e um id repetido apontaria para o degradê escondido
  const id = `g${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: raio, overflow: "hidden" }]}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1={`${(0.5 - x) * 100}%`} y1={`${(0.5 - y) * 100}%`} x2={`${(0.5 + x) * 100}%`} y2={`${(0.5 + y) * 100}%`}>
            {cores.map(([c, o], i) => <Stop key={i} offset={o} stopColor={c} />)}
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}
export const DEG_CAB: [string, number][] = [["#0A3B61", 0], ["#002A47", 0.7]];
export const DEG_PROX: [string, number][] = [["#0B4F80", 0], ["#00436F", 0.45], ["#002A47", 1]];
export const DEG_HOJE: [string, number][] = [["#0B4F80", 0], ["#002A47", 0.65]];

/** As linhas do monte da marca, ao fundo dos cartões azuis. */
export function Ondas({ opacidade = 0.13 }: { opacidade?: number }) {
  const arcos = Array.from({ length: 11 }, (_, i) => {
    const t = 60 + i * 40;
    return `M${-20 - i * 70} 700C${330 - i * 25} ${t + 320} ${720 - i * 15} ${t} 1200 ${t}S${2070 + i * 15} ${t + 320} ${2420 + i * 70} 700`;
  });
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: "-20%", right: "-20%", bottom: -10, height: 170, opacity: opacidade }}>
      <Svg width="100%" height="100%" viewBox="0 0 2400 700" preserveAspectRatio="xMidYMax slice">
        {arcos.map((d, i) => <Path key={i} d={d} stroke="#fff" strokeWidth={3} fill="none" />)}
      </Svg>
    </View>
  );
}

export type Estado = "ok" | "pend" | "nao" | "troca" | "sug" | "neutro";
const est = (e: Estado) => ({
  ok: { cor: M.ok, bg: M.okBg }, pend: { cor: M.pend, bg: M.pendBg }, nao: { cor: M.nao, bg: M.naoBg },
  troca: { cor: M.sug, bg: M.sugBg }, sug: { cor: M.sug, bg: M.sugBg }, neutro: { cor: M.medio, bg: M.nevoa },
})[e];
export const corEstado = (e: Estado) => est(e).cor;

/** Pílula de estado (.st): bolinha + texto. */
export function St({ e, texto, branco, style }: { e: Estado; texto: string; branco?: boolean; style?: StyleProp<ViewStyle> }) {
  const s = est(e);
  return (
    <View style={[{ flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: branco ? M.branco : s.bg }, style]}>
      <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: s.cor }} />
      <Text style={{ fontFamily: F.negrito, fontSize: 11.5, color: s.cor }}>{texto}</Text>
    </View>
  );
}

/** Botão pílula (.btn): pri, padrão (névoa), claro, vidro. */
export function Btn({ children, onPress, tipo = "pad", carregando, desativado, pequeno, icone, style }: { children: ReactNode; onPress?: () => void; tipo?: "pri" | "pad" | "claro" | "vidro"; carregando?: boolean; desativado?: boolean; pequeno?: boolean; icone?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const bg = { pri: M.acao, pad: M.nevoa, claro: M.branco, vidro: "rgba(255,255,255,0.14)" }[tipo];
  const cor = { pri: "#FFFFFF", pad: M.azul, claro: M.noite, vidro: "#FFFFFF" }[tipo];
  return (
    <Pressable
      accessibilityRole="button" disabled={desativado || carregando}
      onPress={() => { Haptics.selectionAsync().catch(() => {}); onPress?.(); }}
      style={({ pressed }) => [{
        borderRadius: 999, paddingHorizontal: pequeno ? 14 : 18, paddingVertical: pequeno ? 8 : 11, minHeight: pequeno ? 34 : 42, backgroundColor: bg,
        flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, opacity: desativado ? 0.45 : 1, transform: [{ scale: pressed ? 0.97 : 1 }],
        ...(tipo === "pri" && !desativado ? { shadowColor: M.azul, shadowOpacity: 0.28, shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, elevation: 4 } : {}),
      }, style]}
    >
      {carregando ? <ActivityIndicator size="small" color={cor} /> : icone}
      <Text style={{ fontFamily: F.negrito, fontSize: pequeno ? 12 : 13, color: cor }}>{children}</Text>
    </Pressable>
  );
}

const CORES_AV = [["#DCE8F3", "#0A5A8F"], ["#E5EFE3", "#2E6B3A"], ["#F3E6DA", "#8A4B16"], ["#E9E3F3", "#5B3F94"], ["#F4E1E5", "#963049"]] as const;
const iniciais = (n: string) => n.replace(/^(Pr|Pb|Dc|Dca|Sem)\.\s*/, "").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

/** Avatar redondo com iniciais coloridas (ou a foto, quando há). */
export function Av({ id, nome, foto, tam = 34, borda, fundo }: { id?: string; nome: string; foto?: string; tam?: number; borda?: string; fundo?: [string, string] }) {
  const fonte = useFoto(id, foto);
  const [bg, cor] = fundo ?? CORES_AV[[...nome].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 5]!;
  const base = { width: tam, height: tam, borderRadius: tam / 2, ...(borda ? { borderWidth: 2, borderColor: borda } : {}) };
  if (fonte) return <Image source={fonte} style={[base, { backgroundColor: bg }]} accessibilityIgnoresInvertColors />;
  return <View style={[base, { backgroundColor: bg, alignItems: "center", justifyContent: "center" }]}><Text style={{ fontFamily: F.extra, fontSize: tam * 0.35, color: cor }}>{iniciais(nome)}</Text></View>;
}

/** Avatares empilhados (.pilha). */
export function Pilha({ pessoas, borda = NOITE_FIXA, max = 5 }: { pessoas: { id?: string; nome: string; foto?: string }[]; borda?: string; max?: number }) {
  return (
    <View style={{ flexDirection: "row" }}>
      {pessoas.slice(0, max).map((p, i) => <View key={i} style={{ marginLeft: i ? -8 : 0 }}><Av id={p.id} nome={p.nome} foto={p.foto} tam={28} borda={borda} /></View>)}
    </View>
  );
}

/** "• LOUVOR" na cor do ministério (.gtag). No cartão azul vem dentro de uma pílula translúcida. */
export function GTag({ nome, claro }: { nome: string; claro?: boolean }) {
  const { g, bg } = gc(nome);
  if (claro) return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", backgroundColor: "rgba(255,255,255,0.14)", paddingLeft: 8, paddingRight: 10, paddingVertical: 4, borderRadius: 999 }}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: bg, borderWidth: 2, borderColor: g }} />
      <Text style={{ fontFamily: F.extra, fontSize: 10.5, letterSpacing: 1.3, textTransform: "uppercase", color: "#fff" }}>{nome}</Text>
    </View>
  );
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 3 }}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: g }} />
      <Text style={{ fontFamily: F.extra, fontSize: 10.5, letterSpacing: 1.3, textTransform: "uppercase", color: g }}>{nome}</Text>
    </View>
  );
}

/** Folha que sobe de baixo (.folha): cantos de 28, alça, título e texto. */
export function FolhaM({ titulo, sub, aoFechar, children }: { titulo: string; sub?: string; aoFechar: () => void; children: ReactNode }) {
  const ins = useSafeAreaInsets();
  const teclado = useAlturaTeclado();
  return (
    <Modal visible animationType="slide" transparent onRequestClose={aoFechar}>
      <View style={{ flex: 1, justifyContent: "flex-end", paddingTop: ins.top + 12 }}>
        <Pressable onPress={aoFechar} style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,26,46,0.42)" }]} />
        <View style={{ maxHeight: "86%", backgroundColor: M.branco, borderTopLeftRadius: 28, borderTopRightRadius: 28, marginBottom: teclado, paddingBottom: teclado ? 10 : ins.bottom + 14 }}>
          <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: M.alca, alignSelf: "center", marginTop: 10, marginBottom: 14 }} />
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 10, gap: 14 }}>
            <View>
              <Text style={{ fontFamily: F.negrito, fontSize: 18, letterSpacing: -0.2, color: M.noite }}>{titulo}</Text>
              {sub ? <Text style={{ fontFamily: F.regular, fontSize: 13, lineHeight: 19, color: M.medio, marginTop: 4 }}>{sub}</Text> : null}
            </View>
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

/** Chips de escolha da folha (.chips). */
export function Chips({ opcoes, valor, aoMudar }: { opcoes: string[]; valor: string; aoMudar: (v: string) => void }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {opcoes.map((o) => {
        const sel = o === valor;
        return (
          <Pressable key={o} onPress={() => aoMudar(sel ? "" : o)} style={{ borderWidth: 1.5, borderColor: sel ? M.azul : M.linha, backgroundColor: sel ? M.acao : M.branco, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999 }}>
            <Text style={{ fontFamily: F.semi, fontSize: 13, color: sel ? "#fff" : M.grafite }}>{o}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Cartão de candidato (.cand): avatar, nome, motivo e etiqueta Livre/Bloqueado/Melhor. */
export function Cand({ id, nome, foto, motivo, ok, melhor, sel, carregando, onPress }: { id?: string; nome: string; foto?: string; motivo: string; ok: boolean; melhor?: boolean; sel?: boolean; carregando?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 12, paddingVertical: 10, borderRadius: M.r, borderWidth: 1.5, borderColor: sel ? M.azul : M.linha, backgroundColor: sel ? M.selBg : M.branco, opacity: ok ? 1 : 0.5 }}>
      <Av id={id} nome={nome} foto={foto} tam={34} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={{ fontFamily: F.negrito, fontSize: 13.5, color: M.grafite }}>{nome}</Text>
        <Text numberOfLines={2} style={{ fontFamily: F.regular, fontSize: 11.5, color: M.medio }}>{motivo}</Text>
      </View>
      {carregando ? <ActivityIndicator color={M.azul} /> : (
        <View style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, backgroundColor: !ok ? M.naoBg : melhor ? M.ok : M.okBg }}>
          <Text style={{ fontFamily: F.negrito, fontSize: 11, color: !ok ? M.nao : melhor ? "#fff" : M.ok }}>{!ok ? "Bloqueado" : melhor ? "Melhor" : "Livre"}</Text>
        </View>
      )}
    </Pressable>
  );
}

// ─── preparo (vai junto no convite) ───

function Secao({ icone, titulo, children }: { icone: ReactNode; titulo: string; children: ReactNode }) {
  return (
    <View style={{ paddingVertical: 12, gap: 9 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
        {icone}
        <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 1.4, textTransform: "uppercase", color: M.medio }}>{titulo}</Text>
      </View>
      {children}
    </View>
  );
}

export function Repertorio({ musicas, cor = M.azul, embutido }: { musicas: Musica[]; cor?: string; embutido?: boolean }) {
  const rep = useRepertorioDaEscala();
  return (
    <Secao titulo={`Repertório · ${musicas.length} ${musicas.length === 1 ? "música" : "músicas"}`} icone={<IconeMinisterio chave="musica" size={13} color={cor} />}>
      <View style={{ gap: 4 }}>
        {musicas.map((m, i) => {
          const r = rep.achar(m);
          const abre = !!(m.hino || r || m.cifra);
          return (
            <View key={m.id || i} style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 4 }}>
              <Pressable style={{ flex: 1, minWidth: 0 }} disabled={!abre} onPress={() => rep.abrir(m, musicas)} accessibilityRole="button" accessibilityLabel={`${m.titulo}${r ? ", abrir cifra" : ""}`}>
                <Text numberOfLines={1} style={{ fontFamily: F.negrito, fontSize: 13, color: abre ? M.azul : M.noite }}>{i + 1}. {m.titulo}</Text>
                <Text numberOfLines={1} style={{ fontFamily: F.regular, fontSize: 11, color: M.medio }}>{m.hino ? `Hino · ${m.hino}` : m.artista || r?.artista || " "}</Text>
              </Pressable>
              {m.tom ? <View style={{ width: 46, paddingVertical: 5, borderRadius: 8, backgroundColor: M.ceu, alignItems: "center" }}><Text style={{ fontFamily: F.extra, fontSize: 11, color: M.azul }}>{m.tom}</Text></View> : null}
              {r || m.cifra ? (
                <Pressable hitSlop={6} accessibilityLabel={`Cifra de ${m.titulo}`} onPress={() => rep.abrir(m, musicas)} style={({ pressed }) => ({ width: 32, height: 32, borderRadius: 16, backgroundColor: embutido ? M.branco : M.nevoa, alignItems: "center", justifyContent: "center", transform: [{ scale: pressed ? 0.92 : 1 }] })}>
                  <Guitar size={15} color={M.azul} />
                </Pressable>
              ) : null}
              <Pressable hitSlop={6} accessibilityLabel={`Ouvir ${m.titulo}`} onPress={() => (r && !m.link ? rep.abrir(m, musicas) : Linking.openURL(linkOuvir(m)))} style={({ pressed }) => ({ width: 32, height: 32, borderRadius: 16, backgroundColor: embutido ? M.branco : M.nevoa, alignItems: "center", justifyContent: "center", transform: [{ scale: pressed ? 0.92 : 1 }] })}>
                <Play size={13} color={M.cruz} fill={M.cruz} style={{ marginLeft: 2 }} />
              </Pressable>
            </View>
          );
        })}
      </View>
    </Secao>
  );
}

/** Amostras de cor a partir do texto do dress code ("camisa branca, calça escura"). */
function coresDoTraje(t: string) {
  const n = t.toLowerCase();
  const mapa: [RegExp, string][] = [[/branc/, "#FFFFFF"], [/vermelh|vinho|bord/, "#9E1B22"], [/azul|marinho/, "#00436F"], [/pret|escur/, "#1D2B36"], [/bege|nude|areia/, "#D8C3A5"], [/verde/, "#2E6B3A"], [/cinza/, "#8A99A6"]];
  return mapa.filter(([re]) => re.test(n)).map(([, c]) => c).slice(0, 3);
}

export function Traje({ texto, cor = M.azul }: { texto: string; cor?: string }) {
  const cores = coresDoTraje(texto);
  return (
    <Secao titulo="Dress code" icone={<Shirt size={13} color={cor} />}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        {cores.length ? <View style={{ flexDirection: "row", gap: 4 }}>{cores.map((c) => <View key={c} style={{ width: 16, height: 16, borderRadius: 5, backgroundColor: c, borderWidth: 1, borderColor: "rgba(29,43,54,0.25)" }} />)}</View> : null}
        <Text style={{ flex: 1, fontFamily: F.semi, fontSize: 13, lineHeight: 18, color: M.noite }}>{texto}</Text>
      </View>
    </Secao>
  );
}

export function Tema({ t, cor = M.azul }: { t: TemaEscala; cor?: string }) {
  const kv: [string, string][] = [];
  if (t.base) kv.push(["Texto-base", t.base]);
  if (t.decorar) kv.push(["Decorar", t.decorar]);
  for (const l of (t.detalhe ?? "").split("\n").filter(Boolean)) { const [k, ...v] = l.split(":"); kv.push(v.length ? [k!.trim(), v.join(":").trim()] : ["", l.trim()]); }
  return (
    <Secao titulo={t.rotulo || "Neste culto"} icone={<IconeMinisterio chave="livro" size={13} color={cor} />}>
      <Text style={{ fontFamily: F.negrito, fontSize: 15, lineHeight: 20, letterSpacing: -0.1, color: M.noite }}>{t.titulo}</Text>
      {kv.map(([k, v], i) => (
        <View key={i} style={{ flexDirection: "row", gap: 12 }}>
          {k ? <Text style={{ fontFamily: F.semi, fontSize: 12.5, color: M.medio, minWidth: 72 }}>{k}</Text> : null}
          <Text style={{ flex: 1, fontFamily: F.semi, fontSize: 12.5, color: M.grafite }}>{v}</Text>
        </View>
      ))}
      {t.link ? (
        <Pressable onPress={() => Linking.openURL(t.link!)} style={{ flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", backgroundColor: M.ceu, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, marginTop: 2 }}>
          <ExternalLink size={13} color={M.azul} />
          <Text style={{ fontFamily: F.negrito, fontSize: 12.5, color: M.azul }}>{t.rotulo === "Lição do dia" ? "Abrir a lição" : "Abrir o material"}</Text>
        </Pressable>
      ) : null}
    </Secao>
  );
}

export function Membros({ pessoas, euId, titulo, cor = M.azul }: { pessoas: { id?: string; nome: string; foto?: string; sub?: string }[]; euId?: string; titulo: string; cor?: string }) {
  return (
    <Secao titulo={titulo} icone={<IconeMinisterio chave="maos" size={13} color={cor} />}>
      <View style={{ gap: 2 }}>
        {pessoas.map((p, i) => (
          <View key={`${p.id}${i}`} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 4 }}>
            <Av id={p.id} nome={p.nome} foto={p.foto} tam={30} />
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={{ fontFamily: F.semi, fontSize: 13, color: M.noite }}>{p.nome}</Text>
              {p.sub ? <Text numberOfLines={1} style={{ fontFamily: F.medio, fontSize: 11, color: M.medio }}>{p.sub}</Text> : null}
            </View>
            {p.id && p.id === euId ? <View style={{ backgroundColor: M.ceu, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 }}><Text style={{ fontFamily: F.extra, fontSize: 10.5, color: M.azul }}>Você</Text></View> : null}
          </View>
        ))}
      </View>
    </Secao>
  );
}

export function Combinado({ texto, cor = M.azul }: { texto: string; cor?: string }) {
  return (
    <Secao titulo="Combinado" icone={<CalendarDays size={13} color={cor} />}>
      <Text style={{ fontFamily: F.semi, fontSize: 13, lineHeight: 18, color: M.noite }}>{texto}</Text>
    </Secao>
  );
}

/** Painel branco do preparo (.prep). No item da lista fica em névoa, sem sombra. */
export function Prep({ children, embutido }: { children: ReactNode; embutido?: boolean }) {
  const filhos = Children.toArray(children).filter(Boolean);
  if (!filhos.length) return null;
  return (
    <View style={[{ backgroundColor: embutido ? M.nevoa : M.branco, borderRadius: M.r, paddingHorizontal: 14, paddingVertical: 2 }, embutido ? null : { shadowColor: "#001428", shadowOpacity: 0.22, shadowRadius: 14, shadowOffset: { width: 0, height: 10 }, elevation: 6 }]}>
      {filhos.map((f, i) => <View key={i} style={i ? { borderTopWidth: 1, borderTopColor: M.linha } : null}>{f}</View>)}
    </View>
  );
}

/** Data em bloco (.data): número grande e dia da semana. */
export function DataM({ iso, cor = M.azul, bg = M.nevoa, largura = 52 }: { iso: string; cor?: string; bg?: string; largura?: number }) {
  const b = new Date(new Date(iso).getTime() - 3 * 3600e3);
  const SEM = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  return (
    <View style={{ width: largura, borderRadius: M.r, backgroundColor: bg, alignItems: "center", paddingVertical: 8, alignSelf: "flex-start" }}>
      <Text style={{ fontFamily: F.extra, fontSize: 20, lineHeight: 22, color: cor }}>{b.getUTCDate()}</Text>
      <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 0.6, textTransform: "uppercase", color: M.medio }}>{SEM[b.getUTCDay()]}</Text>
    </View>
  );
}
