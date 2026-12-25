/**
 * Leitura em modo livro: páginas lado a lado, viradas com o dedo (ou com um
 * toque nas bordas), com um leve movimento de folha. Usado na devocional e
 * no boletim (livreto). Cada página é uma folha branca com cabeçalho discreto
 * e rodapé com o filete vermelho e o número, como no boletim impresso.
 */
import * as Haptics from "expo-haptics";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, Pressable, Text, View, useWindowDimensions, type LayoutChangeEvent, type ScrollViewInstance } from "react-native";
import { SvgXml } from "react-native-svg";
import { CRUZ } from "@/lib/marca";
import { AZUL, F, VERMELHO, useTema } from "@/lib/tema";

export type Folha = { conteudo: ReactNode; cabecalho?: string };

export function Livro({ folhas, inicial = 0, aoMudar, rodape, aoMedir }: {
  folhas: Folha[];
  inicial?: number;
  aoMudar?: (i: number) => void;
  /** texto pequeno no rodapé de cada folha (ex.: a data) */
  rodape?: string;
  /** tamanho da área de conteúdo de cada folha (igual em todas), para paginar textos */
  aoMedir?: (largura: number, altura: number) => void;
}) {
  const { c } = useTema();
  const { width: larguraTela } = useWindowDimensions();
  const [largura, setLargura] = useState(larguraTela);
  const [i, setI] = useState(inicial);
  const x = useRef(new Animated.Value(inicial * larguraTela)).current;
  const rolagem = useRef<ScrollViewInstance>(null);
  const total = folhas.length;

  useEffect(() => { if (inicial !== i) ir(inicial, false); }, [inicial]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (i > total - 1 && total) ir(total - 1, false); }, [total]); // eslint-disable-line react-hooks/exhaustive-deps

  function ir(n: number, animado = true) {
    const k = Math.max(0, Math.min(total - 1, n));
    rolagem.current?.scrollTo({ x: k * largura, animated: animado });
    if (!animado) mudou(k);
  }
  function mudou(k: number) {
    if (k === i) return;
    setI(k);
    aoMudar?.(k);
    Haptics.selectionAsync().catch(() => {});
  }
  const medir = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    if (w && w !== largura) { setLargura(w); requestAnimationFrame(() => rolagem.current?.scrollTo({ x: i * w, animated: false })); }
  };

  return (
    <View style={{ flex: 1 }} onLayout={medir}>
      <Animated.ScrollView
        ref={rolagem}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        contentOffset={{ x: inicial * largura, y: 0 }}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { x } } }], { useNativeDriver: true })}
        onMomentumScrollEnd={(e) => mudou(Math.round(e.nativeEvent.contentOffset.x / largura))}
        style={{ flex: 1 }}
      >
        {folhas.map((f, k) => {
          const faixa = [(k - 1) * largura, k * largura, (k + 1) * largura];
          const giro = x.interpolate({ inputRange: faixa, outputRange: ["10deg", "0deg", "-10deg"], extrapolate: "clamp" });
          const escala = x.interpolate({ inputRange: faixa, outputRange: [0.93, 1, 0.93], extrapolate: "clamp" });
          const opacidade = x.interpolate({ inputRange: faixa, outputRange: [0.55, 1, 0.55], extrapolate: "clamp" });
          const perto = Math.abs(k - i) <= 2;
          return (
            <View key={k} style={{ width: largura, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 8 }}>
              <Animated.View style={{ flex: 1, opacity: opacidade, transform: [{ perspective: 1400 }, { rotateY: giro }, { scale: escala }] }}>
                <View style={{
                  flex: 1, backgroundColor: c.sup, borderRadius: 18, borderWidth: 1, borderColor: c.borda, overflow: "hidden",
                  shadowColor: "#002A47", shadowOpacity: c.escuro ? 0 : 0.1, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: c.escuro ? 0 : 3,
                }}>
                  {/* lombada: um fio azul-céu na borda interna, como numa página de livro */}
                  <View style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 3, backgroundColor: c.borda }} />
                  <View style={{ height: 30, flexDirection: "row", alignItems: "flex-end", gap: 8, paddingHorizontal: 22 }}>
                    {f.cabecalho ? <SvgXml xml={CRUZ} width={6} height={11} /> : null}
                    <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.negrito, fontSize: 9.5, letterSpacing: 2, textTransform: "uppercase", color: c.suave }}>{f.cabecalho ?? ""}</Text>
                  </View>
                  <View style={{ flex: 1 }} onLayout={k === 0 && aoMedir ? (e) => aoMedir(Math.round(e.nativeEvent.layout.width), Math.floor(e.nativeEvent.layout.height)) : undefined}>{perto ? f.conteudo : null}</View>
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 22, paddingBottom: 14, paddingTop: 6 }}>
                    <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.semi, fontSize: 10, color: c.suave }}>{rodape ?? ""}</Text>
                    <View style={{ alignItems: "center", gap: 3 }}>
                      <View style={{ width: 16, height: 2, backgroundColor: VERMELHO }} />
                      <Text style={{ fontFamily: F.negrito, fontSize: 10.5, color: c.azul }}>{k + 1}</Text>
                    </View>
                  </View>
                </View>
              </Animated.View>
              {/* toques nas bordas viram a página */}
              {k > 0 ? <Pressable accessibilityLabel="Página anterior" onPress={() => ir(k - 1)} style={{ position: "absolute", left: 0, top: 60, bottom: 60, width: 26 }} /> : null}
              {k < total - 1 ? <Pressable accessibilityLabel="Próxima página" onPress={() => ir(k + 1)} style={{ position: "absolute", right: 0, top: 60, bottom: 60, width: 26 }} /> : null}
            </View>
          );
        })}
      </Animated.ScrollView>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, paddingBottom: 12, paddingTop: 4 }}>
        <View style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: c.borda }}>
          <View style={{ height: 3, borderRadius: 2, width: `${total ? ((i + 1) / total) * 100 : 0}%`, backgroundColor: AZUL }} />
        </View>
        <Text style={{ fontFamily: F.negrito, fontSize: 11, color: c.suave }}>{Math.min(i + 1, total)} de {total}</Text>
      </View>
    </View>
  );
}
