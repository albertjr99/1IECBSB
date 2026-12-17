/** Tela de "Estamos em ajustes": aparece quando o servidor avisa manutenção. */
import { RefreshCw } from "lucide-react-native";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Logo } from "@/componentes/ui";
import { CEU, DEG_CAB, Degrade, M, Ondas } from "@/componentes/escalas/Pecas";
import { chamar } from "@/lib/api";
import type { Manutencao } from "@/lib/manutencao";
import { F } from "@/lib/tema";

export function TelaManutencao({ m, aoVoltar }: { m: Manutencao; aoVoltar: () => void }) {
  const ins = useSafeAreaInsets();
  const [tentando, setTentando] = useState(false);
  const tentar = async () => {
    setTentando(true);
    // qualquer resposta sem o aviso de manutenção tira esta tela
    try { await chamar("sessao"); } catch { /* segue na tela se ainda estiver em ajustes */ }
    setTentando(false);
    aoVoltar();
  };
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 28, paddingTop: ins.top, paddingBottom: ins.bottom + 20, gap: 30, overflow: "hidden" }}>
      <Degrade cores={DEG_CAB} angulo={180} /><Ondas opacidade={0.12} />
      <View><Logo negativo largura={250} /></View>
      <View style={{ alignItems: "center", gap: 12, maxWidth: 380 }}>
        <Text style={{ fontFamily: F.negrito, fontSize: 11, letterSpacing: 2.4, color: CEU }}>AVISO</Text>
        <Text style={{ fontFamily: F.negrito, fontSize: 28, lineHeight: 33, letterSpacing: -0.4, color: "#fff", textAlign: "center" }}>{m.titulo}</Text>
        <Text style={{ fontFamily: F.medio, fontSize: 16, lineHeight: 24, color: CEU, textAlign: "center" }}>{m.texto}</Text>
        <View style={{ width: 44, height: 3, borderRadius: 2, backgroundColor: M.cruz, marginTop: 8 }} />
      </View>
      <Pressable onPress={() => void tentar()} disabled={tentando} accessibilityRole="button"
        style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 8, height: 46, paddingHorizontal: 22, borderRadius: 999, borderWidth: 1.5, borderColor: "rgba(217,230,239,0.4)", backgroundColor: pressed ? "rgba(217,230,239,0.12)" : "transparent", opacity: tentando ? 0.6 : 1 })}>
        <RefreshCw size={16} color="#fff" /><Text style={{ fontFamily: F.negrito, fontSize: 14, color: "#fff" }}>{tentando ? "Verificando…" : "Tentar de novo"}</Text>
      </Pressable>
    </View>
  );
}
