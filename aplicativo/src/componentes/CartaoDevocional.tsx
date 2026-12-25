/** Cartão do Início: a meditação de agora (manhã até as 17h, depois a da noite). */
import { router } from "expo-router";
import { Check, ChevronRight, Moon, Sun } from "lucide-react-native";
import { View } from "react-native";
import { periodoAgora, useLidas, useMeditacao } from "@/lib/devocional";
import { F, useTema } from "@/lib/tema";
import { hojeBrasilia } from "@/lib/util";
import { Cartao, T } from "./ui";

export function CartaoDevocional({ convite }: { convite?: string }) {
  const { c, letra } = useTema();
  const hoje = hojeBrasilia();
  const periodo = periodoAgora();
  const { m } = useMeditacao(hoje, periodo);
  const lida = useLidas()(hoje, periodo);
  if (!m) return null;
  const Icone = lida ? Check : periodo === "manha" ? Sun : Moon;
  return (
    <Cartao onPress={() => router.push(`/devocional?periodo=${periodo}`)} filete={!lida} style={{ padding: 16, flexDirection: "row", alignItems: "center", gap: 14 }}>
      <Icone color={c.azul} size={24} />
      <View style={{ flex: 1, gap: 3 }}>
        <T s={11} f={F.negrito} cor={c.suave} style={{ letterSpacing: 1.6, textTransform: "uppercase" }}>
          {convite ?? (lida ? `Meditação ${periodo === "manha" ? "desta manhã" : "desta noite"} lida` : periodo === "manha" ? "Manhã com Spurgeon" : "Noite com Spurgeon")}
        </T>
        <T s={15 * letra} f={F.verso} linhas={2} style={{ lineHeight: 22 * letra }}>{m.versiculo}</T>
        <T s={11} f={F.negrito} cor={c.suave} style={{ letterSpacing: 1.4, textTransform: "uppercase" }}>{m.ref}</T>
      </View>
      <ChevronRight color={c.suave} size={20} />
    </Cartao>
  );
}
