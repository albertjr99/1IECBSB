/**
 * Notificações obrigatórias.
 * - Android: sem notificações ligadas o app não abre; a tela leva direto ao
 *   pedido do sistema ou, se a pessoa já negou de vez, aos ajustes do app.
 * - iPhone: a Apple não permite exigir notificações (diretriz 4.5.4), então a
 *   tela insiste a cada abertura, mas tem "Agora não".
 */
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { BellRing, CalendarCheck, Megaphone, Users } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { AppState, Linking, Platform, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { registrarAparelho } from "@/lib/push";
import { F, NOITE } from "@/lib/tema";
import { Botao, Logo } from "./ui";

type Estado = "conferindo" | "ligadas" | "pedir" | "ajustes";

/** Se é preciso mostrar a tela de notificações (só no app instalado, num aparelho de verdade). */
export function useNotificacoesObrigatorias(ativo: boolean) {
  const [estado, setEstado] = useState<Estado>("conferindo");
  const [pulou, setPulou] = useState(false);
  const conferir = useCallback(async () => {
    if (Platform.OS === "web" || !Device.isDevice) return setEstado("ligadas");
    try {
      const p = await Notifications.getPermissionsAsync();
      if (p.status === "granted" || p.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) setEstado("ligadas");
      else setEstado(p.canAskAgain ? "pedir" : "ajustes");
    } catch { setEstado("ligadas"); }
  }, []);
  useEffect(() => {
    if (!ativo) return;
    conferir();
    // voltou dos ajustes do aparelho: confere de novo e, se ligou, registra o aparelho
    const s = AppState.addEventListener("change", (e) => { if (e === "active") conferir(); });
    return () => s.remove();
  }, [ativo, conferir]);
  useEffect(() => { if (estado === "ligadas" && ativo) registrarAparelho(); }, [estado, ativo]);
  const mostrar = ativo && (estado === "pedir" || estado === "ajustes") && !(Platform.OS === "ios" && pulou);
  return { mostrar, estado, conferir, pular: () => setPulou(true) };
}

export function TelaNotificacoes({ estado, aoMudar, aoPular }: { estado: Estado; aoMudar: () => void; aoPular: () => void }) {
  const ins = useSafeAreaInsets();
  const [pedindo, setPedindo] = useState(false);
  const ajustes = estado === "ajustes";
  const ios = Platform.OS === "ios";
  const ativar = async () => {
    setPedindo(true);
    try {
      if (ajustes) { await Linking.openSettings(); return; }
      await Notifications.requestPermissionsAsync();
      aoMudar();
    } finally { setPedindo(false); }
  };
  const itens = [
    { Icone: CalendarCheck, t: "Suas escalas", s: "Lembrete antes de cada escala e quando alguém pede troca" },
    { Icone: Megaphone, t: "Avisos da igreja", s: "Cultos, eventos, boletim novo e transmissão ao vivo" },
    { Icone: Users, t: "Gabinete e grupos", s: "Respostas do pastor, reuniões e votações abertas" },
  ];
  return (
    <View style={{ flex: 1, backgroundColor: NOITE, paddingTop: ins.top + 40, paddingBottom: ins.bottom + 24, paddingHorizontal: 26, justifyContent: "space-between" }}>
      <View style={{ gap: 26 }}>
        <Logo negativo largura={200} />
        <View style={{ width: 64, height: 64, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center" }}>
          <BellRing size={30} color="#fff" />
        </View>
        <View style={{ gap: 10 }}>
          <Text style={{ fontFamily: F.negrito, fontSize: 11, letterSpacing: 2.4, textTransform: "uppercase", color: "#D9E6EF" }}>{ios ? "Fique por dentro" : "Falta um passo"}</Text>
          <Text style={{ fontFamily: F.negrito, fontSize: 28, lineHeight: 33, letterSpacing: -0.5, color: "#fff" }}>Ative as notificações</Text>
          <Text style={{ fontFamily: F.regular, fontSize: 15, lineHeight: 22, color: "#D9E6EF" }}>
            {ajustes
              ? `As notificações estão desligadas para este app. Toque abaixo, entre em Notificações e ligue "Permitir".`
              : "É por elas que a igreja fala com você. Sem notificações, você perde escalas e avisos importantes."}
          </Text>
        </View>
        <View style={{ gap: 14, backgroundColor: "rgba(255,255,255,0.08)", borderRadius: 18, padding: 16 }}>
          {itens.map(({ Icone, t, s }) => (
            <View key={t} style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
              <View style={{ width: 34, height: 34, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.14)", alignItems: "center", justifyContent: "center" }}><Icone size={17} color="#fff" /></View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: F.negrito, fontSize: 14, color: "#fff" }}>{t}</Text>
                <Text style={{ fontFamily: F.regular, fontSize: 12.5, lineHeight: 17, color: "#D9E6EF" }}>{s}</Text>
              </View>
            </View>
          ))}
        </View>
      </View>
      <View style={{ gap: 6 }}>
        <Botao tipo="branco" carregando={pedindo} icone={<BellRing size={18} color="#00436F" />} onPress={ativar}>{ajustes ? "Abrir ajustes do app" : "Ativar notificações"}</Botao>
        {ios ? (
          <Pressable onPress={aoPular} accessibilityRole="button" hitSlop={8} style={{ height: 44, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontFamily: F.medio, fontSize: 14, color: "#D9E6EF" }}>Agora não</Text>
          </Pressable>
        ) : (
          <Text style={{ textAlign: "center", fontFamily: F.regular, fontSize: 12, lineHeight: 17, color: "#D9E6EF", marginTop: 6 }}>O app da igreja precisa das notificações para funcionar.</Text>
        )}
      </View>
    </View>
  );
}
