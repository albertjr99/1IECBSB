/**
 * Mudança de endereço do app web (tela de início do iPhone): quem ainda abre
 * pelo endereço antigo (Vercel) vê como instalar pelo endereço oficial.
 */
import { Globe } from "lucide-react-native";
import { Linking, Platform, Pressable, Text, View } from "react-native";
import { Degrade, DEG_PROX } from "@/componentes/escalas/Pecas";
import { F } from "@/lib/tema";

export const NOVO = "https://1iecbsb.org/app";

export function AvisoNovoEndereco() {
  if (Platform.OS !== "web" || typeof window === "undefined" || !window.location.hostname.endsWith(".vercel.app")) return null;
  return (
    <View style={{ borderRadius: 22, overflow: "hidden", padding: 18, gap: 10 }}>
      <Degrade cores={DEG_PROX} angulo={150} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Globe size={15} color="#D9E6EF" />
        <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 2, color: "#D9E6EF" }}>O APP MUDOU DE ENDEREÇO</Text>
      </View>
      <Text style={{ fontFamily: F.negrito, fontSize: 17, lineHeight: 23, color: "#fff" }}>Instale o app de novo pelo endereço oficial</Text>
      <Text style={{ fontFamily: F.regular, fontSize: 13.5, lineHeight: 20, color: "#D9E6EF" }}>
        1. Toque no botão abaixo (abre no Safari).{"\n"}2. Toque em Compartilhar e em “Adicionar à Tela de Início”.{"\n"}3. Entre com a sua conta e permita as notificações.{"\n"}Depois, pode apagar este ícone antigo.
      </Text>
      <Pressable onPress={() => Linking.openURL(NOVO)} accessibilityRole="link" style={({ pressed }) => ({ height: 46, borderRadius: 23, backgroundColor: pressed ? "#D9E6EF" : "#fff", alignItems: "center", justifyContent: "center" })}>
        <Text style={{ fontFamily: F.negrito, fontSize: 13.5, letterSpacing: 1, color: "#00436F" }}>ABRIR 1IECBSB.ORG/APP</Text>
      </Pressable>
    </View>
  );
}
