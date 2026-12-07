/**
 * Peças das escalas no desenho do protótipo "Escalas IECB", na identidade da
 * igreja: cantos retos, azul e vermelho (só em detalhe), Montserrat.
 */
import { Check, Clock, ExternalLink, Play, Shirt, X } from "lucide-react-native";
import type { ReactNode } from "react";
import { Linking, Pressable, Text, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Path } from "react-native-svg";
import { router } from "expo-router";
import { linkOuvir, type Musica, type TemaEscala } from "@/lib/escalas";
import { AZUL, F, NOITE, VERMELHO, useTema } from "@/lib/tema";
import { FotoPessoa } from "../Pessoa";
import { IconeMinisterio } from "../IconeMinisterio";
import { T } from "../ui";

/** As linhas do monte da marca, ao fundo dos cartões azuis. */
export function Ondas({ opacidade = 0.13 }: { opacidade?: number }) {
  const arcos = Array.from({ length: 9 }, (_, i) => {
    const y = 60 + i * 44;
    return `M${-40 - i * 70} 520C${180 - i * 20} ${y + 150} ${360 - i * 10} ${y} 600 ${y}S${1020 + i * 10} ${y + 150} ${1240 + i * 70} 520`;
  });
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "100%", opacity: opacidade }}>
      <Svg width="100%" height="100%" viewBox="0 0 1200 520" preserveAspectRatio="xMidYMax slice">
        {arcos.map((d, i) => <Path key={i} d={d} stroke="#fff" strokeWidth={3} fill="none" />)}
      </Svg>
    </View>
  );
}

export type Estado = "ok" | "pend" | "nao" | "troca" | "sug" | "neutro";
const ROTULOS: Record<Estado, string> = { ok: "Confirmado", pend: "Aguardando", nao: "Não poderá", troca: "Troca pendente", sug: "Sugerido", neutro: "" };

/** Selo de estado: reto, com o ponto à esquerda. */
export function Pilula({ e, texto, claro, style }: { e: Estado; texto?: string; claro?: boolean; style?: StyleProp<ViewStyle> }) {
  const { c } = useTema();
  const cfg = {
    ok: { bg: claro ? "#FFFFFF" : c.realce, cor: c.escuro && !claro ? c.azul : AZUL, borda: "transparent", ponto: AZUL },
    pend: { bg: claro ? "#FFFFFF" : c.sup, cor: claro ? NOITE : c.texto, borda: claro ? "#FFFFFF" : c.borda, ponto: "transparent" },
    nao: { bg: claro ? "#FFFFFF" : c.sup, cor: VERMELHO, borda: VERMELHO, ponto: VERMELHO },
    troca: { bg: claro ? "#FFFFFF" : c.sup, cor: c.escuro && !claro ? c.azul : AZUL, borda: AZUL, ponto: "transparent" },
    sug: { bg: c.realce, cor: c.escuro ? c.azul : AZUL, borda: c.realce, ponto: "transparent" },
    neutro: { bg: c.escuro ? c.realce : "#F3F6F9", cor: c.suave, borda: "transparent", ponto: "transparent" },
  }[e];
  return (
    <View style={[{ flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", paddingHorizontal: 9, height: 24, backgroundColor: cfg.bg, borderWidth: 1, borderColor: cfg.borda, borderStyle: e === "pend" && !claro ? "dashed" : "solid" }, style]}>
      {e === "ok" ? <Check size={12} color={cfg.ponto} strokeWidth={3} /> : e === "nao" ? <X size={12} color={cfg.ponto} strokeWidth={3} /> : e === "pend" ? <Clock size={11} color={cfg.cor} strokeWidth={2.4} /> : null}
      <Text style={{ fontFamily: F.negrito, fontSize: 11, color: cfg.cor }}>{texto ?? ROTULOS[e]}</Text>
    </View>
  );
}

/** "LOUVOR" com o ícone do ministério (no lugar das cores por ministério do protótipo). */
export function TagMinisterio({ nome, icone, claro }: { nome: string; icone: string; claro?: boolean }) {
  const { c } = useTema();
  const cor = claro ? "#FFFFFF" : c.escuro ? c.azul : AZUL;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", ...(claro ? { backgroundColor: "#FFFFFF24", paddingHorizontal: 9, height: 24 } : {}) }}>
      <IconeMinisterio chave={icone} size={13} color={cor} />
      <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 1.4, textTransform: "uppercase", color: cor }}>{nome}</Text>
    </View>
  );
}

/** Rótulo de bloco do preparo: ícone + texto em caixa alta. */
function Bloco({ icone, titulo, children, primeiro }: { icone: ReactNode; titulo: string; children: ReactNode; primeiro?: boolean }) {
  const { c } = useTema();
  return (
    <View style={{ paddingVertical: 12, gap: 9, borderTopWidth: primeiro ? 0 : 1, borderTopColor: c.borda }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
        {icone}
        <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 1.4, textTransform: "uppercase", color: c.suave }}>{titulo}</Text>
      </View>
      {children}
    </View>
  );
}

export function Repertorio({ musicas, primeiro }: { musicas: Musica[]; primeiro?: boolean }) {
  const { c } = useTema();
  return (
    <Bloco primeiro={primeiro} titulo={`Repertório · ${musicas.length} ${musicas.length === 1 ? "música" : "músicas"}`} icone={<IconeMinisterio chave="musica" size={13} color={c.azul} />}>
      {musicas.map((m, i) => (
        <View key={m.id || i} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Pressable style={{ flex: 1 }} disabled={!m.hino} onPress={() => router.push(`/hino/${m.hino}`)}>
            <Text numberOfLines={1} style={{ fontFamily: F.negrito, fontSize: 13.5, color: c.escuro ? c.texto : NOITE }}>{i + 1}. {m.titulo}</Text>
            <T s={11.5} cor={c.suave} linhas={1}>{m.hino ? `Hino ${m.hino}` : m.artista || " "}</T>
          </Pressable>
          {m.tom ? <View style={{ width: 46, height: 26, backgroundColor: c.realce, alignItems: "center", justifyContent: "center" }}><Text style={{ fontFamily: F.extra, fontSize: 11, color: c.escuro ? c.azul : AZUL }}>{m.tom}</Text></View> : null}
          <Pressable hitSlop={6} accessibilityLabel={`Ouvir ${m.titulo}`} onPress={() => Linking.openURL(linkOuvir(m))} style={({ pressed }) => ({ width: 32, height: 32, borderRadius: 16, backgroundColor: c.realce, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
            <Play size={13} color={VERMELHO} fill={VERMELHO} style={{ marginLeft: 2 }} />
          </Pressable>
        </View>
      ))}
    </Bloco>
  );
}

export function Traje({ texto, primeiro }: { texto: string; primeiro?: boolean }) {
  const { c } = useTema();
  return (
    <Bloco primeiro={primeiro} titulo="Dress code" icone={<Shirt size={13} color={c.azul} />}>
      <T s={13.5} f={F.semi}>{texto}</T>
    </Bloco>
  );
}

export function Tema({ t, primeiro }: { t: TemaEscala; primeiro?: boolean }) {
  const { c } = useTema();
  const kv: [string, string | undefined][] = [["Texto-base", t.base], ["Decorar", t.decorar], ...((t.detalhe ?? "").split("\n").filter(Boolean).map((l) => { const [k, ...v] = l.split(":"); return v.length ? [k!.trim(), v.join(":").trim()] : ["", l.trim()]; }) as [string, string][])];
  return (
    <Bloco primeiro={primeiro} titulo={t.rotulo || "Neste culto"} icone={<IconeMinisterio chave="livro" size={13} color={c.azul} />}>
      <Text style={{ fontFamily: F.negrito, fontSize: 15, lineHeight: 20, color: c.escuro ? c.texto : NOITE }}>{t.titulo}</Text>
      {kv.filter(([, v]) => v).map(([k, v], i) => (
        <View key={i} style={{ flexDirection: "row", gap: 10 }}>
          {k ? <T s={12.5} f={F.semi} cor={c.suave} style={{ minWidth: 74 }}>{k}</T> : null}
          <T s={12.5} f={F.semi} style={{ flex: 1 }}>{v}</T>
        </View>
      ))}
      {t.link ? (
        <Pressable onPress={() => Linking.openURL(t.link!)} style={{ flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", backgroundColor: c.realce, paddingHorizontal: 12, height: 32, marginTop: 2 }}>
          <ExternalLink size={13} color={c.azul} />
          <T s={12.5} f={F.negrito} cor={c.azul}>Abrir material</T>
        </Pressable>
      ) : null}
    </Bloco>
  );
}

export function Equipe({ pessoas, euId, titulo, primeiro }: { pessoas: { id?: string; nome: string; foto?: string; sub?: string }[]; euId?: string; titulo: string; primeiro?: boolean }) {
  const { c } = useTema();
  return (
    <Bloco primeiro={primeiro} titulo={titulo} icone={<IconeMinisterio chave="maos" size={13} color={c.azul} />}>
      {pessoas.map((p, i) => (
        <View key={`${p.id}${i}`} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <FotoPessoa id={p.id} nome={p.nome} foto={p.foto} tam={30} />
          <View style={{ flex: 1 }}>
            <T s={13} f={F.semi} linhas={1}>{p.nome}</T>
            {p.sub ? <T s={11} cor={c.suave} linhas={1}>{p.sub}</T> : null}
          </View>
          {p.id && p.id === euId ? <View style={{ backgroundColor: c.realce, paddingHorizontal: 8, height: 22, justifyContent: "center" }}><Text style={{ fontFamily: F.extra, fontSize: 10.5, color: c.azul }}>Você</Text></View> : null}
        </View>
      ))}
    </Bloco>
  );
}

/** Painel branco do preparo: vai junto no convite. */
export function Preparo({ children, embutido }: { children: ReactNode; embutido?: boolean }) {
  const { c } = useTema();
  return <View style={{ backgroundColor: embutido ? (c.escuro ? c.realce : "#F3F6F9") : c.sup, paddingHorizontal: 14, paddingVertical: 2 }}>{children}</View>;
}
