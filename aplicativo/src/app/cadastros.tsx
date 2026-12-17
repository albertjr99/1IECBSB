/** Cadastros no app esperando aprovação (só para quem a administração escolheu). */
import { useFocusEffect } from "expo-router";
import * as Haptics from "expo-haptics";
import * as Linking from "expo-linking";
import { Cake, Check, MessageCircle, UserCheck, X } from "lucide-react-native";
import { useCallback, useState } from "react";
import { Alert, Platform, Pressable, Text, View } from "react-native";
import { Aviso, Carregando, Tela } from "@/componentes/ui";
import { Av, Btn, CEU, DEG_CAB, Degrade, M, Ondas, sombra1 } from "@/componentes/escalas/Pecas";
import { chamar } from "@/lib/api";
import { F, useTema } from "@/lib/tema";

type Pendente = { id: string; nome: string; celular: string; email: string; nascimento: string; criadoEm: string };

function haQuanto(iso: string) {
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (min < 60) return min <= 1 ? "agora mesmo" : `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? "ontem" : `há ${d} dias`;
}
const nasc = (d: string) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : "");

export default function Cadastros() {
  useTema();
  const [l, setL] = useState<Pendente[] | null>(null);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [feitos, setFeitos] = useState<{ nome: string; aprovado: boolean }[]>([]);
  const carregar = useCallback(async () => {
    try { const r = await chamar<{ pendentes: Pendente[] }>("cadastros"); setL(r.pendentes); setErro(""); }
    catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível carregar."); }
  }, []);
  useFocusEffect(useCallback(() => { void carregar(); }, [carregar]));

  const decidir = async (p: Pendente, aprovar: boolean) => {
    setOcupado(p.id + aprovar);
    try {
      await chamar("cadastroDecidir", { id: p.id, aprovar });
      if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setL((x) => x?.filter((y) => y.id !== p.id) ?? null);
      setFeitos((f) => [{ nome: p.nome, aprovado: aprovar }, ...f]);
    } catch (e) { Alert.alert("Cadastros", e instanceof Error ? e.message : "Erro"); await carregar(); }
    finally { setOcupado(null); }
  };
  const recusar = (p: Pendente) => {
    if (Platform.OS === "web") { void decidir(p, false); return; }
    Alert.alert("Recusar o cadastro?", `O pedido de ${p.nome} será apagado. A pessoa pode pedir de novo depois.`, [{ text: "Voltar", style: "cancel" }, { text: "Recusar", style: "destructive", onPress: () => void decidir(p, false) }]);
  };

  return (
    <Tela titulo="Cadastros no app" voltar>
      <View style={{ borderRadius: M.rXl, overflow: "hidden", padding: 22, gap: 4 }}>
        <Degrade cores={DEG_CAB} angulo={160} />
        <Ondas />
        <Text style={{ fontFamily: F.negrito, fontSize: 11, letterSpacing: 1.8, textTransform: "uppercase", color: CEU }}>Administração</Text>
        <Text style={{ fontFamily: F.negrito, fontSize: 25, letterSpacing: -0.5, color: "#fff" }}>{l ? (l.length ? `${l.length} ${l.length === 1 ? "pedido" : "pedidos"} de acesso` : "Nenhum pedido agora") : "Pedidos de acesso"}</Text>
        <Text style={{ fontFamily: F.regular, fontSize: 13, lineHeight: 18, color: "rgba(217,230,239,0.88)" }}>Confira se a pessoa é da igreja antes de aprovar. Quem é aprovado recebe um aviso no celular.</Text>
      </View>

      {!l ? (erro ? <Aviso texto={erro} acao={carregar} /> : <Carregando />) : l.length === 0 ? (
        <View style={{ backgroundColor: M.branco, borderRadius: M.rL, flexDirection: "row", alignItems: "center", gap: 12, padding: 16, ...sombra1 }}>
          <UserCheck size={22} color={M.ok} />
          <Text style={{ flex: 1, fontFamily: F.regular, fontSize: 13.5, lineHeight: 19, color: M.grafite }}>Tudo em dia. Quando alguém pedir cadastro, você recebe uma notificação.</Text>
        </View>
      ) : (
        <View style={{ gap: 12 }}>
          {l.map((p) => (
            <View key={p.id} style={{ backgroundColor: M.branco, borderRadius: M.rL, padding: 16, gap: 14, ...sombra1 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <Av nome={p.nome} tam={46} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={{ fontFamily: F.negrito, fontSize: 16, color: M.grafite }}>{p.nome}</Text>
                  <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: M.medio }}>Pediu {haQuanto(p.criadoEm)}</Text>
                </View>
              </View>
              <View style={{ gap: 6 }}>
                <Pressable onPress={() => Linking.openURL(`https://wa.me/55${p.celular.replace(/\D/g, "")}`)} style={{ flexDirection: "row", alignItems: "center", gap: 8 }} accessibilityRole="link" accessibilityLabel={`Conversar com ${p.nome} no WhatsApp`}>
                  <MessageCircle size={15} color={M.azul} /><Text style={{ fontFamily: F.semi, fontSize: 14, color: M.azul }}>{p.celular}</Text>
                </Pressable>
                {p.email ? <Text style={{ fontFamily: F.regular, fontSize: 13.5, color: M.grafite }}>{p.email}</Text> : null}
                {p.nascimento ? <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Cake size={15} color={M.medio} /><Text style={{ fontFamily: F.regular, fontSize: 13.5, color: M.grafite }}>{nasc(p.nascimento)}</Text></View> : null}
              </View>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Btn style={{ flex: 1 }} carregando={ocupado === p.id + "false"} desativado={!!ocupado} onPress={() => recusar(p)} icone={<X size={16} color={M.azul} />}>Recusar</Btn>
                <Btn tipo="pri" style={{ flex: 1.4 }} carregando={ocupado === p.id + "true"} desativado={!!ocupado} onPress={() => void decidir(p, true)} icone={<Check size={16} color="#fff" />}>Aprovar</Btn>
              </View>
            </View>
          ))}
        </View>
      )}

      {feitos.length ? (
        <View style={{ gap: 6 }}>
          {feitos.map((f, i) => (
            <Text key={i} style={{ fontFamily: F.regular, fontSize: 13, color: f.aprovado ? M.ok : M.medio, textAlign: "center" }}>{f.aprovado ? `${f.nome} aprovado(a).` : `Pedido de ${f.nome} recusado.`}</Text>
          ))}
        </View>
      ) : null}
    </Tela>
  );
}
