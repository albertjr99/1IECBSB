/**
 * Aniversário da pessoa: no dia, o Início mostra os parabéns da igreja e, na
 * primeira abertura do dia, uma pequena festa (confete nas cores da marca).
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { BookOpen, Cake } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Animated, Easing, Modal, Platform, Pressable, Text, useWindowDimensions, View } from "react-native";
import { Degrade, DEG_PROX, Ondas } from "@/componentes/escalas/Pecas";
import { F } from "@/lib/tema";

const CORES = ["#FFFFFF", "#D9E6EF", "#CC2127", "#8FB6D3"];
const nativo = Platform.OS !== "web";
const primeiro = (n: string) => n.trim().split(/\s+/)[0] ?? n;

function Bencao() {
  return (
    <Pressable onPress={() => router.push("/biblia?ref=NUM.6.24")} accessibilityRole="link" accessibilityLabel="Abrir Números 6.24 na Bíblia"
      style={{ flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", height: 32, paddingHorizontal: 12, borderRadius: 999, backgroundColor: "#fff" }}>
      <BookOpen size={13} color="#00436F" /><Text style={{ fontFamily: F.negrito, fontSize: 12, color: "#00436F" }}>Números 6.24</Text>
    </Pressable>
  );
}

export function CartaoAniversario({ nome }: { nome: string }) {
  return (
    <View style={{ borderRadius: 24, overflow: "hidden", padding: 20, gap: 10 }}>
      <Degrade cores={DEG_PROX} angulo={150} />
      <Ondas opacidade={0.12} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.14)", alignItems: "center", justifyContent: "center" }}><Cake size={20} color="#fff" /></View>
        <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 2, textTransform: "uppercase", color: "#D9E6EF" }}>Hoje é o seu dia</Text>
      </View>
      <Text style={{ fontFamily: F.negrito, fontSize: 23, lineHeight: 29, letterSpacing: -0.3, color: "#fff" }}>Feliz aniversário, {primeiro(nome)}!</Text>
      <Text style={{ fontFamily: F.verso, fontSize: 16, lineHeight: 24, color: "#fff" }}>“O Senhor te abençoe e te guarde.”</Text>
      <Text style={{ fontFamily: F.regular, fontSize: 13.5, lineHeight: 20, color: "#D9E6EF" }}>A Primeira Igreja Evangélica Congregacional de Brasília celebra a sua vida com você.</Text>
      <Bencao />
    </View>
  );
}

function Confete({ i, W, H }: { i: number; W: number; H: number }) {
  const [v] = useState(() => new Animated.Value(0));
  const [x] = useState(() => ((i * 37) % 100) / 100 * W);
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 2600 + ((i * 53) % 1400), delay: (i * 71) % 700, easing: Easing.out(Easing.quad), useNativeDriver: nativo }).start();
  }, [v, i]);
  const larg = 6 + (i % 3) * 2;
  return (
    <Animated.View pointerEvents="none" style={{
      position: "absolute", left: x, top: -20, width: larg, height: larg * (i % 2 ? 1 : 1.8), borderRadius: i % 4 === 0 ? larg : 2, backgroundColor: CORES[i % CORES.length],
      opacity: v.interpolate({ inputRange: [0, 0.85, 1], outputRange: [1, 1, 0] }),
      transform: [
        { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, H * (0.55 + ((i * 13) % 40) / 100)] }) },
        { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, ((i % 7) - 3) * 18] }) },
        { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${((i % 5) - 2) * 220}deg`] }) },
      ],
    }} />
  );
}

/** Abre uma vez por ano, na primeira vez que a pessoa entra no app no dia. */
export function FestaAniversario({ nome, ano }: { nome: string; ano: string }) {
  const [aberta, setAberta] = useState(false);
  const { width: W, height: H } = useWindowDimensions();
  const chave = `aniversario:festa:${ano}`;
  useEffect(() => {
    AsyncStorage.getItem(chave).then((v) => {
      if (v) return;
      setAberta(true);
      AsyncStorage.setItem(chave, "1").catch(() => {});
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }).catch(() => {});
  }, [chave]);
  if (!aberta) return null;
  return (
    <Modal transparent animationType="fade" visible onRequestClose={() => setAberta(false)}>
      <View style={{ flex: 1, backgroundColor: "rgba(0,42,71,0.55)", alignItems: "center", justifyContent: "center", padding: 24 }}>
        <View style={{ width: "100%", maxWidth: 420, borderRadius: 28, overflow: "hidden", padding: 26, gap: 14, alignItems: "center" }}>
          <Degrade cores={DEG_PROX} angulo={160} />
          <Ondas opacidade={0.14} />
          <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: "rgba(255,255,255,0.14)", alignItems: "center", justifyContent: "center" }}><Cake size={30} color="#fff" /></View>
          <Text style={{ fontFamily: F.negrito, fontSize: 11, letterSpacing: 2.4, textTransform: "uppercase", color: "#D9E6EF" }}>Hoje é o seu dia</Text>
          <Text style={{ fontFamily: F.extra, fontSize: 28, lineHeight: 34, textAlign: "center", color: "#fff" }}>Feliz aniversário, {primeiro(nome)}!</Text>
          <Text style={{ fontFamily: F.verso, fontSize: 17, lineHeight: 25, textAlign: "center", color: "#fff" }}>“O Senhor te abençoe e te guarde; o Senhor faça resplandecer o seu rosto sobre ti.”</Text>
          <Text style={{ fontFamily: F.negrito, fontSize: 11.5, letterSpacing: 1.6, textTransform: "uppercase", color: "#D9E6EF" }}>Números 6.24–25</Text>
          <Text style={{ fontFamily: F.regular, fontSize: 14, lineHeight: 21, textAlign: "center", color: "#D9E6EF" }}>Toda a igreja celebra a sua vida hoje.</Text>
          <Pressable onPress={() => setAberta(false)} accessibilityRole="button"
            style={({ pressed }) => ({ marginTop: 6, height: 50, alignSelf: "stretch", borderRadius: 25, backgroundColor: pressed ? "#D9E6EF" : "#fff", alignItems: "center", justifyContent: "center" })}>
            <Text style={{ fontFamily: F.negrito, fontSize: 14, letterSpacing: 1.2, textTransform: "uppercase", color: "#00436F" }}>Amém!</Text>
          </Pressable>
        </View>
        {Array.from({ length: 36 }, (_, i) => <Confete key={i} i={i} W={W} H={H} />)}
      </View>
    </Modal>
  );
}
