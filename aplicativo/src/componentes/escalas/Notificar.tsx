/**
 * Participar › Notificar: a liderança escreve uma mensagem e escolhe quem da
 * equipe recebe (ou todos). Chega como notificação no celular e fica nos
 * Avisos da área do escalado de cada pessoa.
 */
import * as Haptics from "expo-haptics";
import { BellRing, Check, Search, Send, Users, UserCheck } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Alert, Platform, Pressable, Text, TextInput, View } from "react-native";
import { Av, Btn, CEU, DEG_CAB, Degrade, M, Ondas, sombra1 } from "./Pecas";
import { notificarEquipe, type Lideranca } from "@/lib/escalas";
import { useMembro } from "@/lib/sessao";
import { F, useTema } from "@/lib/tema";

const SUGESTOES = [
  "Por favor, confirme a sua presença na escala pelo app.",
  "A escala do mês foi publicada. Confira os seus dias.",
  "Lembrete: ensaio hoje. Contamos com você!",
];
const MAX = 300;
const norm = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
function quandoFoi(iso: string) {
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = new Date(new Date(iso).getTime() - 3 * 3600e3);
  return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function Notificar({ lideranca, paraInicial, msgInicial, ministerioInicial, enviado }: {
  lideranca: Lideranca[]; paraInicial?: string[]; msgInicial?: string; ministerioInicial?: string; enviado: () => void;
}) {
  useTema();
  const { membro } = useMembro();
  const [minId, setMinId] = useState(() => (lideranca.find((m) => m.id === ministerioInicial) ?? lideranca[0])?.id ?? "");
  const m = lideranca.find((x) => x.id === minId) ?? lideranca[0];
  const equipe = useMemo(() => (m?.equipe ?? []).filter((p) => p.membroId !== membro.id), [m, membro.id]);
  const [modo, setModo] = useState<"todos" | "escolher">(paraInicial?.length ? "escolher" : "todos");
  const [marcados, setMarcados] = useState<string[]>(paraInicial ?? []);
  const [busca, setBusca] = useState("");
  const [texto, setTexto] = useState(msgInicial ?? "");
  const [indo, setIndo] = useState(false);

  if (!m) return null;
  const escolhidos = equipe.filter((p) => marcados.includes(p.membroId));
  const total = modo === "todos" ? equipe.length : escolhidos.length;
  const visiveis = busca.trim() ? equipe.filter((p) => norm(p.nome).includes(norm(busca))) : equipe;
  const pode = texto.trim().length >= 3 && texto.length <= MAX && total > 0 && !indo;
  const titulo = `${m.nome} · ${membro.nome.split(" ")[0]}`;

  const trocarMinisterio = (id: string) => { setMinId(id); setMarcados([]); setModo("todos"); };
  const alternar = (id: string) => setMarcados((x) => (x.includes(id) ? x.filter((i) => i !== id) : [...x, id]));
  const enviar = async () => {
    setIndo(true);
    try {
      const r = await notificarEquipe(m.id, modo === "todos" ? "todos" : escolhidos.map((p) => p.membroId), texto.trim());
      if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setTexto(""); setMarcados([]); setModo("todos");
      Alert.alert("Mensagem enviada", `${r.pessoas} ${r.pessoas === 1 ? "pessoa recebeu" : "pessoas receberam"} a mensagem. Ela também fica nos Avisos da área do escalado.`);
      enviado();
    } catch (e) { Alert.alert("Notificar", e instanceof Error ? e.message : "Não foi possível enviar."); }
    finally { setIndo(false); }
  };
  const confirmar = () => {
    const quem = modo === "todos" ? `toda a equipe de ${m.nome} (${total} pessoas)` : total === 1 ? escolhidos[0]!.nome : `${total} pessoas`;
    if (Platform.OS === "web") { void enviar(); return; }
    Alert.alert("Enviar a mensagem?", `Vai para ${quem}.`, [{ text: "Voltar", style: "cancel" }, { text: "Enviar", onPress: () => void enviar() }]);
  };

  return (
    <View style={{ gap: 16 }}>
      <View style={{ borderRadius: M.rXl, overflow: "hidden", padding: 22, gap: 4 }}>
        <Degrade cores={DEG_CAB} angulo={160} />
        <Ondas />
        <Text style={{ fontFamily: F.negrito, fontSize: 11, letterSpacing: 1.8, textTransform: "uppercase", color: CEU }}>Notificar</Text>
        <Text style={{ fontFamily: F.negrito, fontSize: 25, letterSpacing: -0.5, color: "#fff" }}>Mensagem para a equipe</Text>
        <Text style={{ fontFamily: F.regular, fontSize: 13, lineHeight: 18, color: "rgba(217,230,239,0.88)" }}>Chega como notificação no celular e fica nos Avisos de cada pessoa.</Text>
      </View>

      {lideranca.length > 1 ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {lideranca.map((x) => {
            const sel = x.id === m.id;
            return (
              <Pressable key={x.id} onPress={() => trocarMinisterio(x.id)} accessibilityRole="radio" accessibilityState={{ selected: sel }}
                style={{ paddingHorizontal: 14, height: 38, borderRadius: 999, justifyContent: "center", backgroundColor: sel ? M.acao : M.branco, borderWidth: sel ? 0 : 1.5, borderColor: M.linha }}>
                <Text style={{ fontFamily: F.negrito, fontSize: 13, color: sel ? "#fff" : M.grafite }}>{x.nome}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <View style={{ gap: 10 }}>
        <Text style={{ fontFamily: F.negrito, fontSize: 15, color: M.noite, marginLeft: 4 }}>Para quem</Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {([["todos", `Toda a equipe · ${equipe.length}`, Users], ["escolher", marcados.length ? `Escolhidas · ${escolhidos.length}` : "Escolher pessoas", UserCheck]] as const).map(([k, r, I]) => {
            const sel = modo === k;
            return (
              <Pressable key={k} onPress={() => setModo(k)} accessibilityRole="radio" accessibilityState={{ selected: sel }}
                style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, height: 46, borderRadius: 16, backgroundColor: sel ? M.acao : M.branco, borderWidth: sel ? 0 : 1.5, borderColor: M.linha }}>
                <I size={16} color={sel ? "#fff" : M.azul} />
                <Text numberOfLines={1} style={{ fontFamily: F.negrito, fontSize: 12.5, color: sel ? "#fff" : M.grafite }}>{r}</Text>
              </Pressable>
            );
          })}
        </View>
        {modo === "escolher" ? (
          <View style={{ backgroundColor: M.branco, borderRadius: M.rL, overflow: "hidden", ...sombra1 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, height: 46, borderBottomWidth: 1, borderBottomColor: M.linha }}>
              <Search size={16} color={M.medio} />
              <TextInput value={busca} onChangeText={setBusca} placeholder="Buscar na equipe" placeholderTextColor={M.medio} style={{ flex: 1, fontFamily: F.regular, fontSize: 14.5, color: M.grafite }} />
              <Pressable onPress={() => setMarcados(marcados.length === equipe.length ? [] : equipe.map((p) => p.membroId))} hitSlop={8}>
                <Text style={{ fontFamily: F.negrito, fontSize: 12, color: M.azul }}>{marcados.length === equipe.length ? "Limpar" : "Marcar todos"}</Text>
              </Pressable>
            </View>
            {visiveis.map((p, i) => {
              const on = marcados.includes(p.membroId);
              return (
                <Pressable key={p.membroId} onPress={() => alternar(p.membroId)} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
                  style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: M.linha, backgroundColor: on ? M.selBg : pressed ? M.nevoa : "transparent" })}>
                  <Av id={p.membroId} nome={p.nome} foto={p.foto} tam={36} />
                  <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.semi, fontSize: 14.5, color: M.grafite }}>{p.nome}{p.lider ? <Text style={{ fontFamily: F.regular, fontSize: 12, color: M.medio }}>  · liderança</Text> : null}</Text>
                  <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: on ? M.acao : "transparent", borderWidth: on ? 0 : 2, borderColor: M.passado }}>
                    {on ? <Check size={14} color="#fff" strokeWidth={3} /> : null}
                  </View>
                </Pressable>
              );
            })}
            {!visiveis.length ? <Text style={{ padding: 16, fontFamily: F.regular, fontSize: 13.5, color: M.medio, textAlign: "center" }}>Ninguém com esse nome na equipe.</Text> : null}
          </View>
        ) : null}
      </View>

      <View style={{ gap: 10 }}>
        <Text style={{ fontFamily: F.negrito, fontSize: 15, color: M.noite, marginLeft: 4 }}>Mensagem</Text>
        <View style={{ backgroundColor: M.branco, borderRadius: M.rL, padding: 14, gap: 8, ...sombra1 }}>
          <TextInput value={texto} onChangeText={(t) => setTexto(t.slice(0, MAX))} placeholder="Escreva aqui o que a equipe precisa saber" placeholderTextColor={M.medio} multiline
            style={{ minHeight: 96, fontFamily: F.regular, fontSize: 15.5, lineHeight: 22, color: M.grafite, textAlignVertical: "top" }} />
          <Text style={{ alignSelf: "flex-end", fontFamily: F.semi, fontSize: 11.5, color: texto.length > MAX - 30 ? M.pend : M.medio }}>{texto.length}/{MAX}</Text>
        </View>
        {!texto.trim() ? (
          <View style={{ gap: 6 }}>
            {SUGESTOES.map((s) => (
              <Pressable key={s} onPress={() => setTexto(s)} style={({ pressed }) => ({ paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, backgroundColor: pressed ? M.ceu : M.nevoa })}>
                <Text style={{ fontFamily: F.regular, fontSize: 13, color: M.azul }}>{s}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>

      {texto.trim() ? (
        <View style={{ gap: 8 }}>
          <Text style={{ fontFamily: F.negrito, fontSize: 11, letterSpacing: 1.6, textTransform: "uppercase", color: M.medio, marginLeft: 4 }}>Como vai chegar</Text>
          <View style={{ flexDirection: "row", gap: 12, padding: 14, borderRadius: 22, backgroundColor: M.escuro ? "#1C2935" : "rgba(243,246,249,0.96)", borderWidth: 1, borderColor: M.linha }}>
            <View style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: "#00436F", alignItems: "center", justifyContent: "center" }}><BellRing size={18} color="#fff" /></View>
            <View style={{ flex: 1, gap: 2 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.negrito, fontSize: 13.5, color: M.grafite }}>{titulo}</Text>
                <Text style={{ fontFamily: F.regular, fontSize: 12, color: M.medio }}>agora</Text>
              </View>
              <Text numberOfLines={4} style={{ fontFamily: F.regular, fontSize: 13.5, lineHeight: 18, color: M.grafite }}>{texto.trim()}</Text>
            </View>
          </View>
        </View>
      ) : null}

      <Btn tipo="pri" carregando={indo} desativado={!pode} onPress={confirmar} icone={<Send size={16} color="#fff" />}>
        {total ? `Enviar para ${total} ${total === 1 ? "pessoa" : "pessoas"}` : "Escolha quem recebe"}
      </Btn>

      {m.enviadas?.length ? (
        <View style={{ gap: 8, marginTop: 4 }}>
          <Text style={{ fontFamily: F.negrito, fontSize: 15, color: M.noite, marginLeft: 4 }}>Enviadas recentemente</Text>
          <View style={{ backgroundColor: M.branco, borderRadius: M.rL, overflow: "hidden", ...sombra1 }}>
            {m.enviadas.map((x, i) => (
              <View key={x.id} style={{ padding: 14, gap: 3, borderTopWidth: i ? 1 : 0, borderTopColor: M.linha }}>
                <Text style={{ fontFamily: F.regular, fontSize: 13.5, lineHeight: 19, color: M.grafite }}>{x.texto}</Text>
                <Text style={{ fontFamily: F.regular, fontSize: 11.5, color: M.medio }}>{x.deNome.split(" ")[0]} · {x.pessoas} {x.pessoas === 1 ? "pessoa" : "pessoas"} · {quandoFoi(x.em)}</Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}
