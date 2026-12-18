/** Uma reunião online: quando, quem participa e o botão de entrar na sala. */
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import * as Clipboard from "expo-clipboard";
import { CalendarDays, ChevronLeft, Clock, Copy, Globe, Link2, Lock, Share2, Users, Video, XCircle } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { Alert, Platform, Pressable, ScrollView, Share, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Aviso, Carregando, Tela } from "@/componentes/ui";
import { Av, CEU, DEG_PROX, Degrade, M, Ondas, sombra1, sombra2 } from "@/componentes/escalas/Pecas";
import { gravarCache, lerCache } from "@/lib/cache";
import { cancelarReuniao, carregarReunioes, diaReuniao, horaReuniao, linkReuniao, linkWeb, situacaoReuniao, type ListaReunioes, type ReuniaoApp } from "@/lib/reunioes";
import { F, useTema } from "@/lib/tema";

export default function Reuniao() {
  const { c } = useTema();
  const ins = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [r, setR] = useState<ReuniaoApp | null>(null);
  const [erro, setErro] = useState("");
  const [, setTique] = useState(0);
  const carregar = useCallback(async () => {
    const g = await lerCache<ListaReunioes>("reunioes"); const daqui = g?.reunioes.find((x) => x.id === id); if (daqui) setR((x) => x ?? daqui);
    try { const l = await carregarReunioes(); gravarCache("reunioes", l); const x = l.reunioes.find((y) => y.id === id); if (x) setR(x); else setErro("Reunião não encontrada."); }
    catch (e) { if (!daqui) setErro(e instanceof Error ? e.message : "Sem conexão."); }
  }, [id]);
  useFocusEffect(useCallback(() => { void carregar(); }, [carregar]));
  // o botão de entrar acende sozinho na hora
  useEffect(() => { const t = setInterval(() => setTique((n) => n + 1), 30_000); return () => clearInterval(t); }, []);

  if (!r) return <Tela titulo="Reunião" voltar>{erro ? <Aviso texto={erro} acao={carregar} /> : <Carregando />}</Tela>;
  const sit = r.cancelada ? "cancelada" : situacaoReuniao(r);
  const abre = new Date(Date.parse(r.inicio) - (r.souCriador ? 30 : 15) * 60000).toISOString();
  const pessoas = [r.criador, ...r.convidados];
  const cancelar = () => {
    const ir = async () => { try { await cancelarReuniao(r.id); await carregar(); } catch (e) { Alert.alert("Reunião", e instanceof Error ? e.message : "Erro"); } };
    if (Platform.OS === "web") { void ir(); return; }
    Alert.alert("Cancelar a reunião?", r.publico ? "Todos recebem um aviso." : "Os convidados recebem um aviso.", [{ text: "Voltar", style: "cancel" }, { text: "Cancelar reunião", style: "destructive", onPress: () => void ir() }]);
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.fundo }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 140 }}>
        <View style={{ paddingTop: ins.top + 64, paddingHorizontal: 22, paddingBottom: 30, gap: 10, overflow: "hidden", borderBottomLeftRadius: 32, borderBottomRightRadius: 32 }}>
          <Degrade cores={DEG_PROX} angulo={155} /><Ondas opacidade={0.13} />
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            {sit === "agora" ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: M.cruz }} /> : r.publico ? <Users size={13} color={CEU} /> : <Lock size={13} color={CEU} />}
            <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 2, color: CEU }}>
              {sit === "agora" ? "SALA ABERTA" : sit === "cancelada" ? "CANCELADA" : sit === "passou" ? "JÁ ACONTECEU" : r.publico ? "TODA A IGREJA" : "REUNIÃO PARTICULAR"}
            </Text>
          </View>
          <Text style={{ fontFamily: F.negrito, fontSize: 27, lineHeight: 32, letterSpacing: -0.5, color: "#fff" }}>{r.titulo}</Text>
          <View style={{ flexDirection: "row", gap: 16, flexWrap: "wrap", marginTop: 2 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><CalendarDays size={15} color={CEU} /><Text style={{ fontFamily: F.semi, fontSize: 13.5, color: CEU }}>{diaReuniao(r.inicio)}</Text></View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><Clock size={15} color={CEU} /><Text style={{ fontFamily: F.semi, fontSize: 13.5, color: CEU }}>{horaReuniao(r.inicio)} às {horaReuniao(r.fim)}</Text></View>
          </View>
        </View>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/reunioes"))} accessibilityLabel="Voltar" hitSlop={10}
          style={{ position: "absolute", top: ins.top + 8, left: 14, width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.92)", ...sombra1 }}>
          <ChevronLeft size={22} color={M.azul} />
        </Pressable>

        <View style={{ padding: 18, gap: 16 }}>
          {r.descricao ? <Text style={{ fontFamily: F.regular, fontSize: 15, lineHeight: 22, color: c.escuro ? c.texto : M.grafite }}>{r.descricao}</Text> : null}
          <View style={{ backgroundColor: M.branco, borderRadius: M.rL, overflow: "hidden", ...sombra1 }}>
            <Text style={{ fontFamily: F.negrito, fontSize: 11, letterSpacing: 1.4, color: M.medio, padding: 14, paddingBottom: 6 }}>{r.publico ? "QUEM MARCOU" : `PARTICIPANTES · ${pessoas.length}`}</Text>
            {(r.publico ? [r.criador] : pessoas).map((p, i) => (
              <View key={p.id} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 9, borderTopWidth: i ? 1 : 0, borderTopColor: M.linha }}>
                <Av id={p.id} nome={p.nome} foto={p.foto} tam={36} />
                <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.semi, fontSize: 14.5, color: M.grafite }}>{p.nome}</Text>
                {i === 0 ? <Text style={{ fontFamily: F.negrito, fontSize: 11, color: M.medio }}>marcou</Text> : null}
              </View>
            ))}
            {r.publico ? <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: M.medio, padding: 14, paddingTop: 4 }}>Aberta a todos os membros do aplicativo.</Text> : null}
          </View>
          <Text style={{ fontFamily: F.regular, fontSize: 12, lineHeight: 17, color: M.medio, textAlign: "center" }}>
            {r.publico ? "Sala com o seu nome, sem gravação." : "Só os participantes veem esta reunião e conseguem entrar. Nada é gravado."}
          </Text>
          {r.souCriador && !r.cancelada && sit !== "passou" ? <LinkWeb r={r} aoMudar={carregar} /> : null}
          {r.souCriador && !r.cancelada && sit !== "passou" ? (
            <Pressable onPress={cancelar} style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, padding: 10 }}>
              <XCircle size={15} color={M.medio} /><Text style={{ fontFamily: F.negrito, fontSize: 13, color: M.medio, textDecorationLine: "underline" }}>Cancelar a reunião</Text>
            </Pressable>
          ) : null}
        </View>
      </ScrollView>

      {sit === "agora" || sit === "breve" || sit === "futura" ? (
        <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, paddingBottom: Math.max(ins.bottom, 12) + 4, backgroundColor: c.fundo, borderTopWidth: 1, borderTopColor: "rgba(0,42,71,0.06)" }}>
          <Pressable onPress={() => router.push(`/reuniao/sala/${r.id}`)} disabled={sit !== "agora"} accessibilityRole="button"
            style={({ pressed }) => ({ height: 56, borderRadius: 18, overflow: "hidden", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, backgroundColor: M.nevoa, transform: [{ scale: pressed ? 0.98 : 1 }], ...(sit === "agora" ? sombra2 : {}) })}>
            {sit === "agora" ? <Degrade cores={DEG_PROX} angulo={120} /> : null}
            <Video size={19} color={sit === "agora" ? "#fff" : M.medio} />
            <Text style={{ fontFamily: F.negrito, fontSize: 16, color: sit === "agora" ? "#fff" : M.medio }}>{sit === "agora" ? "Entrar na reunião" : `A sala abre às ${horaReuniao(abre)}`}</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

function BotaoLink({ Icone, rotulo, onPress, pri, ocupado }: { Icone: typeof Copy; rotulo: string; onPress: () => void; pri?: boolean; ocupado?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={ocupado} accessibilityRole="button"
      style={({ pressed }) => ({ flex: 1, height: 44, borderRadius: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, backgroundColor: pri ? M.acao : M.nevoa, opacity: pressed || ocupado ? 0.7 : 1 })}>
      <Icone size={16} color={pri ? "#fff" : M.azul} /><Text style={{ fontFamily: F.negrito, fontSize: 13.5, color: pri ? "#fff" : M.azul }}>{rotulo}</Text>
    </Pressable>
  );
}

/** Quem marcou pode gerar um link para entrar pelo navegador, para quem não tem o app. */
function LinkWeb({ r, aoMudar }: { r: ReuniaoApp; aoMudar: () => Promise<void> }) {
  const [ocupado, setOcupado] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const link = r.convite ? linkWeb(r.id, r.convite) : "";
  const mudar = async (ativar: boolean) => {
    setOcupado(true);
    try { await linkReuniao(r.id, ativar); await aoMudar(); } catch (e) { Alert.alert("Reunião", e instanceof Error ? e.message : "Erro"); } finally { setOcupado(false); }
  };
  const compartilhar = async () => {
    const texto = `${r.titulo} · ${diaReuniao(r.inicio)}, ${horaReuniao(r.inicio)}. Entre pelo navegador: ${link}`;
    if (Platform.OS === "web") {
      const nav = globalThis.navigator as Navigator | undefined;
      if (nav?.share) { await nav.share({ title: r.titulo, text: texto }).catch(() => {}); return; }
      await Clipboard.setStringAsync(texto); setCopiado(true); return;
    }
    await Share.share({ message: texto }).catch(() => {});
  };
  return (
    <View style={{ backgroundColor: M.branco, borderRadius: M.rL, padding: 16, gap: 12, ...sombra1 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: M.nevoa, alignItems: "center", justifyContent: "center" }}><Globe size={17} color={M.azul} /></View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.negrito, fontSize: 14.5, color: M.grafite }}>Link para entrar pela web</Text>
          <Text style={{ fontFamily: F.regular, fontSize: 12.5, lineHeight: 17, color: M.medio }}>Para quem não tem o app: abre no navegador, a pessoa escreve o nome e entra no horário.</Text>
        </View>
      </View>
      {link ? (
        <>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: M.nevoa, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10 }}>
            <Link2 size={14} color={M.medio} /><Text selectable numberOfLines={1} style={{ flex: 1, fontFamily: F.semi, fontSize: 12.5, color: M.grafite }}>{link}</Text>
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <BotaoLink pri ocupado={ocupado} Icone={Share2} rotulo="Compartilhar" onPress={compartilhar} />
            <BotaoLink ocupado={ocupado} Icone={Copy} rotulo={copiado ? "Copiado" : "Copiar"} onPress={async () => { await Clipboard.setStringAsync(link); setCopiado(true); }} />
          </View>
          <Pressable onPress={() => mudar(false)} disabled={ocupado} style={{ alignSelf: "center", padding: 4 }}>
            <Text style={{ fontFamily: F.negrito, fontSize: 12.5, color: M.medio, textDecorationLine: "underline" }}>Desativar o link</Text>
          </Pressable>
          <Text style={{ fontFamily: F.regular, fontSize: 11.5, lineHeight: 16, color: M.medio, textAlign: "center" }}>Qualquer pessoa com este link consegue entrar. Envie só a quem deve participar.</Text>
        </>
      ) : <BotaoLink pri ocupado={ocupado} Icone={Link2} rotulo={ocupado ? "Gerando…" : "Gerar link"} onPress={() => mudar(true)} />}
    </View>
  );
}
