/**
 * Vinheta de abertura. Monta a logo oficial em etapas, com os vetores da marca
 * sem alteração:
 *   1. o grafismo do monte se desenha ao fundo, bem suave;
 *   2. a linha do horizonte se abre do centro;
 *   3. o monte se revela da esquerda para a direita, subindo;
 *   4. a cruz vermelha pousa no ombro direito (com um toque leve no celular);
 *   5. o nome sobe linha por linha;
 *   6. tudo atravessa a tela e o app aparece por baixo.
 * Toque para pular. Com "reduzir movimento" ligado, vira um fade curto.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, StyleSheet, useWindowDimensions } from "react-native";
import Svg, { Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop, SvgXml } from "react-native-svg";
import { LOGO_GRATIA } from "@/componentes/Gratia";
import * as Haptics from "expo-haptics";
import { CRUZ, GRAFISMO, HORIZONTE, LOGO_VB, MONTE, NOME, SIMBOLO_ESCALA as K } from "@/lib/marca-vetores";

const NOITE = "#002A47";
const AZUL = "#00436F";
const nativo = Platform.OS !== "web";
const suave = Easing.bezier(0.65, 0, 0.35, 1); // entra e sai devagar
const saida = Easing.bezier(0.16, 1, 0.3, 1); // desacelera no fim

// caixas (no sistema da logo vertical, 471 × 378)
const sx = (x: number) => 26 + x * K;
const CX_MONTE: Caixa = [sx(0), sx(-1), 271 * K, 116 * K];
const CX_CRUZ: Caixa = [sx(204), sx(-1), 40 * K, 67 * K];
const CX_NOME: Caixa[] = [[25.9, 168.2, 386.1, 37.7], [25.9, 210.6, 284.6, 45.3], [23.8, 268.2, 423.0, 37.7], [25.9, 310.6, 278.1, 45.3]]; // limites exatos de cada linha + 4 de folga
type Caixa = [number, number, number, number];

const AnimPath = Animated.createAnimatedComponent(Path);

export function Vinheta({ pronto, aoSair, aoFim }: { pronto: boolean; aoSair: () => void; aoFim: () => void }) {
  const { width: W, height: H } = useWindowDimensions();
  const LW = Math.min(W * 0.72, 340);
  const s = LW / LOGO_VB.w;
  const LH = LOGO_VB.h * s;

  const fundo = useState(() => new Animated.Value(0))[0]; // grafismo
  const horiz = useState(() => new Animated.Value(0))[0];
  const monte = useState(() => new Animated.Value(0))[0];
  const cruz = useState(() => new Animated.Value(0))[0];
  const nome = useState(() => NOME.map(() => new Animated.Value(0)))[0];
  const fim = useState(() => new Animated.Value(0))[0]; // saída
  const zoom = useState(() => new Animated.Value(0))[0]; // aproximação lenta o tempo todo
  const selo = useState(() => new Animated.Value(0))[0]; // crédito GRATIA no pé
  const [montada, setMontada] = useState(false);
  const [pronta, setPronta] = useState(false); // a animação já mostrou a logo inteira
  const saindo = useRef(false);

  const sair = () => {
    if (saindo.current) return;
    saindo.current = true;
    aoSair();
    Animated.timing(fim, { toValue: 1, duration: 720, easing: saida, useNativeDriver: nativo }).start(() => aoFim());
  };

  useEffect(() => {
    let vivo = true;
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((reduzir) => {
      if (!vivo) return;
      setMontada(true);
      if (reduzir) {
        for (const v of [fundo, horiz, monte, cruz, selo, ...nome]) v.setValue(1);
        setTimeout(() => { if (vivo) setPronta(true); }, 500);
        return;
      }
      Animated.timing(zoom, { toValue: 1, duration: 4200, easing: Easing.out(Easing.quad), useNativeDriver: nativo }).start();
      Animated.timing(fundo, { toValue: 1, duration: 2000, easing: suave, useNativeDriver: false }).start();
      Animated.sequence([
        Animated.delay(250),
        Animated.timing(horiz, { toValue: 1, duration: 700, easing: suave, useNativeDriver: nativo }),
      ]).start();
      Animated.sequence([
        Animated.delay(620),
        Animated.timing(monte, { toValue: 1, duration: 1000, easing: suave, useNativeDriver: nativo }),
      ]).start();
      Animated.sequence([
        Animated.delay(1480),
        Animated.spring(cruz, { toValue: 1, damping: 11, stiffness: 140, mass: 0.8, useNativeDriver: nativo }),
      ]).start();
      setTimeout(() => { if (vivo) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); }, 1560);
      Animated.sequence([Animated.delay(1750), Animated.stagger(110, nome.map((v) => Animated.timing(v, { toValue: 1, duration: 650, easing: saida, useNativeDriver: nativo })))]).start();
      Animated.sequence([Animated.delay(2350), Animated.timing(selo, { toValue: 1, duration: 900, easing: suave, useNativeDriver: nativo })]).start();
      setTimeout(() => { if (vivo) setPronta(true); }, 3050);
    });
    return () => { vivo = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (pronta && pronto) sair(); }, [pronta, pronto]); // eslint-disable-line react-hooks/exhaustive-deps

  // grafismo: 12 linhas desenhando de baixo para cima, uma depois da outra
  const GW = W * 1.7;
  const GH = GW / 2;

  const camada = { opacity: fim.interpolate({ inputRange: [0, 0.55, 1], outputRange: [1, 1, 0] }) };
  const logoSai = {
    opacity: fim.interpolate({ inputRange: [0, 0.5], outputRange: [1, 0], extrapolate: "clamp" }),
    transform: [
      { scale: Animated.add(zoom.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1] }), fim.interpolate({ inputRange: [0, 1], outputRange: [0, 0.16] })) },
    ],
  };

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { zIndex: 50, backgroundColor: NOITE }, camada]} pointerEvents={montada ? "auto" : "none"}>
      <Pressable style={StyleSheet.absoluteFill} onPress={() => { if (pronto) sair(); }} accessibilityLabel="Primeira Igreja Evangélica Congregacional de Brasília">
        {/* céu: noite em cima, azul embaixo, e uma luz bem leve atrás da logo */}
        <Svg width={W} height={H} style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id="vceu" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={NOITE} />
              <Stop offset="0.6" stopColor="#003559" />
              <Stop offset="1" stopColor={AZUL} />
            </LinearGradient>
            <RadialGradient id="vluz" cx="50%" cy="44%" rx="60%" ry="38%">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.07} />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect width={W} height={H} fill="url(#vceu)" />
          <Rect width={W} height={H} fill="url(#vluz)" />
        </Svg>

        <Animated.View pointerEvents="none" style={{ position: "absolute", left: (W - GW) / 2, bottom: -GH * 0.08, width: GW, height: GH, opacity: 0.13, transform: [{ translateY: zoom.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }] }}>
          <Svg width={GW} height={GH} viewBox="0 0 2400 1200">
            {GRAFISMO.map((g, i) => {
              const ini = (GRAFISMO.length - 1 - i) * 0.045;
              return (
                <AnimPath key={i} d={g.d} stroke="#fff" strokeWidth={4} fill="none" strokeDasharray={`${g.l} ${g.l}`}
                  strokeDashoffset={fundo.interpolate({ inputRange: [0, ini, Math.min(1, ini + 0.5), 1], outputRange: [g.l, g.l, 0, 0] })} />
              );
            })}
          </Svg>
        </Animated.View>

        {montada ? (
          <Animated.View style={[{ position: "absolute", left: (W - LW) / 2, top: H * 0.44 - LH / 2, width: LW, height: LH }, logoSai]}>
            {/* horizonte: abre do centro */}
            <Animated.View style={{ position: "absolute", left: sx(HORIZONTE.x) * s, top: sx(HORIZONTE.y) * s, width: HORIZONTE.w * K * s, height: Math.max(1.5, HORIZONTE.h * K * s), backgroundColor: "#fff", transform: [{ scaleX: horiz }] }} />
            {/* monte: revela da esquerda para a direita */}
            <Revela caixa={CX_MONTE} s={s} p={monte} eixo="x" LW={LW} LH={LH}>
              <G transform={`translate(26 26) scale(${K})`}><Path d={MONTE} fill="#fff" /></G>
            </Revela>
            {/* cruz: pousa no ombro direito */}
            <Animated.View style={{
              position: "absolute", left: CX_CRUZ[0] * s, top: CX_CRUZ[1] * s, width: CX_CRUZ[2] * s, height: CX_CRUZ[3] * s,
              opacity: cruz.interpolate({ inputRange: [0, 0.35], outputRange: [0, 1], extrapolate: "clamp" }),
              transform: [{ translateY: cruz.interpolate({ inputRange: [0, 1], outputRange: [-56 * s, 0] }) }, { scale: cruz.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }) }],
            }}>
              <Svg width={LW} height={LH} viewBox={`0 0 ${LOGO_VB.w} ${LOGO_VB.h}`} style={{ position: "absolute", left: -CX_CRUZ[0] * s, top: -CX_CRUZ[1] * s }}>
                <G transform={`translate(26 26) scale(${K})`}><Path d={CRUZ} fill="#CC2127" /></G>
              </Svg>
            </Animated.View>
            {/* nome: cada linha sobe de trás de uma linha invisível */}
            {NOME.map((d, i) => (
              <Revela key={i} caixa={CX_NOME[i]!} s={s} p={nome[i]!} eixo="y" LW={LW} LH={LH}>
                <G transform="translate(26 26)"><Path d={d} fill="#fff" /></G>
              </Revela>
            ))}
          </Animated.View>
        ) : null}
        {/* crédito discreto de quem produziu o app */}
        <Animated.View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: Math.max(28, H * 0.05), flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7,
          opacity: Animated.multiply(selo.interpolate({ inputRange: [0, 1], outputRange: [0, 0.55] }), fim.interpolate({ inputRange: [0, 0.4], outputRange: [1, 0], extrapolate: "clamp" })),
          transform: [{ translateY: selo.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) }] }}>
          <Animated.Text style={{ fontFamily: "Montserrat_500Medium", fontSize: 9.5, letterSpacing: 1.6, color: "#fff" }}>PRODUZIDO POR</Animated.Text>
          <SvgXml xml={LOGO_GRATIA.replaceAll("__COR__", "#FFFFFF")} width={70} height={15} />
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

/** Mostra um pedaço da logo por uma janela que se abre (máscara feita com duas camadas deslizando ao contrário). */
function Revela({ caixa, s, p, eixo, LW, LH, children }: { caixa: Caixa; s: number; p: Animated.Value; eixo: "x" | "y"; LW: number; LH: number; children: ReactNode }) {
  const [x, y, w, h] = caixa.map((n) => n * s) as Caixa;
  const tam = eixo === "x" ? w : h;
  // x: a janela desliza e o desenho fica parado (revela da esquerda para a direita)
  // y: a janela fica parada e a linha sobe por dentro dela
  const fora = p.interpolate({ inputRange: [0, 1], outputRange: [eixo === "x" ? -tam : 0, 0] });
  const dentro = p.interpolate({ inputRange: [0, 1], outputRange: [tam, 0] });
  const t = (v: Animated.AnimatedInterpolation<number>) => (eixo === "x" ? [{ translateX: v }] : [{ translateY: v }]);
  return (
    <Animated.View style={{ position: "absolute", left: x, top: y, width: w, height: h, overflow: "hidden", transform: t(fora) }}>
      <Animated.View style={{ width: w, height: h, transform: t(dentro), opacity: eixo === "y" ? p.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 0.85, 1] }) : 1 }}>
        <Svg width={LW} height={LH} viewBox={`0 0 ${LOGO_VB.w} ${LOGO_VB.h}`} style={{ position: "absolute", left: -x, top: -y }}>{children}</Svg>
      </Animated.View>
    </Animated.View>
  );
}
