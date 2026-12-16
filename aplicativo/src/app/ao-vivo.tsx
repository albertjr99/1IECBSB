/**
 * Ao vivo: o culto transmitido no YouTube, dentro do app. Sem transmissão no
 * momento, mostra a próxima agendada e os cultos recentes para assistir.
 */
import { useLocalSearchParams } from "expo-router";
import * as Linking from "expo-linking";
import { CalendarClock, ExternalLink, Play, Radio } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { Image, Pressable, ScrollView, Text, View, type ScrollViewInstance } from "react-native";
import { PlayerYoutube } from "@/componentes/PlayerYoutube";
import { Aviso, Carregando, Tela } from "@/componentes/ui";
import { Degrade, DEG_PROX, M, Ondas, sombra1 } from "@/componentes/escalas/Pecas";
import { carregarAoVivo, duracaoTexto, linkYoutube, quandoComeca, type AoVivoApp, type VideoYt } from "@/lib/aovivo";
import { gravarCache, lerCache } from "@/lib/cache";
import { F, useTema } from "@/lib/tema";
import { dataBR } from "@/lib/util";

const CRUZ = "#CC2127";
const diaDe = (iso: string) => dataBR(new Date(new Date(iso).getTime() - 3 * 3600_000).toISOString().slice(0, 10));

function SeloAoVivo() {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", backgroundColor: CRUZ, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 }}>
      <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: "#fff" }} />
      <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 1.4, color: "#fff" }}>AO VIVO</Text>
    </View>
  );
}

function LinhaVideo({ v, ativo, tocar }: { v: VideoYt; ativo: boolean; tocar: () => void }) {
  return (
    <Pressable onPress={tocar} accessibilityRole="button" accessibilityLabel={`Assistir: ${v.titulo}`}
      style={({ pressed }) => ({ flexDirection: "row", gap: 12, alignItems: "center", padding: 8, borderRadius: 18, backgroundColor: ativo ? M.ceu : pressed ? M.nevoa : "transparent" })}>
      <View style={{ width: 128, aspectRatio: 16 / 9, borderRadius: 12, overflow: "hidden", backgroundColor: M.nevoa }}>
        {v.thumb ? <Image source={{ uri: v.thumb }} style={{ width: "100%", height: "100%" }} resizeMode="cover" /> : null}
        <View style={{ position: "absolute", left: 6, bottom: 6, width: 24, height: 24, borderRadius: 12, backgroundColor: "rgba(0,42,71,0.82)", alignItems: "center", justifyContent: "center" }}><Play size={12} color="#fff" fill="#fff" /></View>
        {v.duracao ? <View style={{ position: "absolute", right: 6, bottom: 6, paddingHorizontal: 5, paddingVertical: 1, borderRadius: 5, backgroundColor: "rgba(0,0,0,0.7)" }}><Text style={{ fontFamily: F.semi, fontSize: 10, color: "#fff" }}>{duracaoTexto(v.duracao)}</Text></View> : null}
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text numberOfLines={3} style={{ fontFamily: F.semi, fontSize: 13.5, lineHeight: 18, color: M.grafite }}>{v.titulo}</Text>
        <Text style={{ fontFamily: F.regular, fontSize: 12, color: M.medio }}>{diaDe(v.publicado)}{ativo ? " · tocando" : ""}</Text>
      </View>
    </Pressable>
  );
}

export default function AoVivo() {
  useTema();
  const params = useLocalSearchParams<{ v?: string }>();
  const [d, setD] = useState<AoVivoApp | null>(null);
  const [erro, setErro] = useState("");
  const [escolhido, setEscolhido] = useState<string | null>(params.v ?? null);
  const rolagem = useRef<ScrollViewInstance>(null);

  const carregar = useCallback(async () => {
    try { const r = await carregarAoVivo(); setD(r); setErro(""); gravarCache("aovivo", r); }
    catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível carregar."); }
  }, []);

  useEffect(() => {
    lerCache<AoVivoApp>("aovivo").then((g) => g && setD((x) => x ?? g));
    const t0 = setTimeout(() => carregar(), 0);
    // confere a cada minuto se a transmissão começou
    const t = setInterval(() => carregar(), 60_000);
    return () => { clearTimeout(t0); clearInterval(t); };
  }, [carregar]);

  const tocando: VideoYt | null = (escolhido ? (d?.recentes.find((x) => x.id === escolhido) ?? (d?.aoVivo?.id === escolhido ? d.aoVivo : null)) : null) ?? d?.aoVivo ?? null;
  const tocandoId = escolhido ?? d?.aoVivo?.id ?? null;
  const ehAoVivo = !!d?.aoVivo && tocandoId === d.aoVivo.id;
  const tocar = (id: string) => { setEscolhido(id); rolagem.current?.scrollTo({ y: 0, animated: true }); };

  return (
    <Tela titulo="Ao vivo" voltar semRolagem>
      <ScrollView ref={rolagem} contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 40, gap: 16 }} showsVerticalScrollIndicator={false}>
        {!d ? (erro ? <Aviso texto={erro} acao={() => carregar()} /> : <Carregando />) : (
          <>
            {tocandoId ? (
              <View style={[{ borderRadius: 22, overflow: "hidden", backgroundColor: M.branco }, sombra1]}>
                <PlayerYoutube id={tocandoId} />
                <View style={{ padding: 16, gap: 8 }}>
                  {ehAoVivo ? <SeloAoVivo /> : <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 1.6, textTransform: "uppercase", color: M.medio }}>{tocando ? `Culto de ${diaDe(tocando.publicado)}` : "Transmissão"}</Text>}
                  {tocando ? <Text style={{ fontFamily: F.negrito, fontSize: 17, lineHeight: 23, color: M.grafite }}>{tocando.titulo}</Text> : null}
                  <Pressable onPress={() => Linking.openURL(linkYoutube(tocandoId))} accessibilityRole="link" style={{ flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", paddingVertical: 4 }}>
                    <ExternalLink size={14} color={M.azul} />
                    <Text style={{ fontFamily: F.negrito, fontSize: 12.5, color: M.azul }}>{ehAoVivo ? "Abrir no YouTube (chat e tela cheia)" : "Abrir no YouTube"}</Text>
                  </Pressable>
                </View>
              </View>
            ) : null}

            {!d.aoVivo ? (
              <View style={{ borderRadius: 24, overflow: "hidden", padding: 20, gap: 10 }}>
                <Degrade cores={DEG_PROX} angulo={150} />
                <Ondas opacidade={0.1} />
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  {d.agendado ? <CalendarClock size={16} color="#D9E6EF" /> : <Radio size={16} color="#D9E6EF" />}
                  <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 2, textTransform: "uppercase", color: "#D9E6EF" }}>{d.agendado ? "Próxima transmissão" : "Sem transmissão agora"}</Text>
                </View>
                {d.agendado ? (
                  <>
                    <Text style={{ fontFamily: F.negrito, fontSize: 24, lineHeight: 30, color: "#fff" }}>{quandoComeca(d.agendado.inicio)}</Text>
                    <Text numberOfLines={2} style={{ fontFamily: F.regular, fontSize: 14, lineHeight: 20, color: "#D9E6EF" }}>{d.agendado.titulo}</Text>
                  </>
                ) : (
                  <Text style={{ fontFamily: F.regular, fontSize: 14.5, lineHeight: 21, color: "#fff" }}>Quando o culto começar, a transmissão aparece aqui. Enquanto isso, assista aos cultos recentes.</Text>
                )}
                {!tocandoId && d.recentes[0] ? (
                  <Pressable onPress={() => tocar(d.recentes[0]!.id)} accessibilityRole="button" style={{ marginTop: 6, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 46, borderRadius: 999, backgroundColor: "#fff" }}>
                    <Play size={15} color={M.azul} fill={M.azul} />
                    <Text style={{ fontFamily: F.negrito, fontSize: 12, letterSpacing: 1, textTransform: "uppercase", color: M.azul }}>Assistir ao último culto</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}

            {d.recentes.length ? (
              <View style={{ gap: 6 }}>
                <Text style={{ fontFamily: F.negrito, fontSize: 11, letterSpacing: 1.6, textTransform: "uppercase", color: M.medio, marginLeft: 4 }}>Cultos recentes</Text>
                <View style={[{ backgroundColor: M.branco, borderRadius: 22, padding: 6 }, sombra1]}>
                  {d.recentes.map((v) => <LinhaVideo key={v.id} v={v} ativo={v.id === tocandoId} tocar={() => tocar(v.id)} />)}
                </View>
              </View>
            ) : null}

            <Pressable onPress={() => Linking.openURL(`${d.canal}?sub_confirmation=1`)} style={{ alignItems: "center", paddingVertical: 8 }} accessibilityRole="link">
              <Text style={{ fontFamily: F.negrito, fontSize: 12.5, color: M.azul }}>Inscreva-se no canal da igreja no YouTube</Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </Tela>
  );
}
