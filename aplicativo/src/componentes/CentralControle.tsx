/**
 * Atalhos do Início no formato da Central de Controle: botões redondos numa
 * grade. Aceso (azul cheio) quando há algo ativo para a pessoa; o pontinho
 * vermelho só aparece quando algo pede resposta.
 */
import { useState } from "react";
import { Animated, Platform, Pressable, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import type { LucideIcon } from "lucide-react-native";
import { AZUL, F, useTema } from "@/lib/tema";

export type BotaoCentral = { id: string; rotulo: string; Icone: LucideIcon; ir: () => void; aceso?: boolean; aviso?: boolean; descricao?: string };

const TAM = 60;
const CRUZ = "#CC2127";

function Botao({ b }: { b: BotaoCentral }) {
  const { c } = useTema();
  const [escala] = useState(() => new Animated.Value(1));
  const mola = (v: number) => Animated.spring(escala, { toValue: v, useNativeDriver: Platform.OS !== "web", speed: 40, bounciness: v === 1 ? 10 : 0 }).start();
  const aceso = !!b.aceso;
  return (
    <Pressable
      onPressIn={() => mola(0.88)}
      onPressOut={() => mola(1)}
      onPress={() => { if (Platform.OS !== "web") Haptics.selectionAsync().catch(() => {}); b.ir(); }}
      accessibilityRole="button"
      accessibilityLabel={b.descricao ? `${b.rotulo}, ${b.descricao}` : b.rotulo}
      style={{ width: "25%", alignItems: "center", gap: 7, paddingVertical: 4 }}
    >
      <Animated.View style={{ transform: [{ scale: escala }] }}>
        <View style={{
          width: TAM, height: TAM, borderRadius: TAM / 2, alignItems: "center", justifyContent: "center",
          backgroundColor: aceso ? AZUL : c.realce,
          ...(aceso ? { shadowColor: AZUL, shadowOpacity: c.escuro ? 0 : 0.28, shadowRadius: 10, shadowOffset: { width: 0, height: 5 }, elevation: 4 } : {}),
        }}>
          <b.Icone size={24} color={aceso ? "#fff" : c.azul} strokeWidth={2} />
        </View>
        {b.aviso ? <View style={{ position: "absolute", top: 1, right: 1, width: 14, height: 14, borderRadius: 7, backgroundColor: CRUZ, borderWidth: 2.5, borderColor: c.sup }} /> : null}
      </Animated.View>
      <Text numberOfLines={1} style={{ fontFamily: F.semi, fontSize: 11.5, color: c.texto, maxWidth: "100%" }}>{b.rotulo}</Text>
    </Pressable>
  );
}

export function CentralControle({ botoes }: { botoes: BotaoCentral[] }) {
  const { c } = useTema();
  return (
    <View style={{
      backgroundColor: c.sup, borderRadius: 28, paddingHorizontal: 6, paddingVertical: 14, rowGap: 12, flexDirection: "row", flexWrap: "wrap",
      borderWidth: c.escuro ? 1 : 0, borderColor: c.borda,
      shadowColor: "#00243D", shadowOpacity: c.escuro ? 0 : 0.07, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: c.escuro ? 0 : 3,
    }}>
      {botoes.map((b) => <Botao key={b.id} b={b} />)}
    </View>
  );
}
