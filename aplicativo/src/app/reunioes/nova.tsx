/**
 * Nova reunião online: nome, quando, quanto tempo e quem participa. Só quem
 * participa é avisado e consegue entrar.
 */
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { Check, Lock, Search, Users, X } from "lucide-react-native";
import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, Text, TextInput, View } from "react-native";
import { CampoData, CampoHora } from "@/componentes/Calendario";
import { Tela } from "@/componentes/ui";
import { Av, DEG_PROX, Degrade, M, sombra1, sombra2 } from "@/componentes/escalas/Pecas";
import { instante } from "@/lib/escalas-regras";
import { buscarMembros, type MembroBusca } from "@/lib/gabinete";
import { criarReuniao } from "@/lib/reunioes";
import { F } from "@/lib/tema";
import { hojeBrasilia } from "@/lib/util";

const MODELOS = ["Reunião de oração", "Culto online", "Reunião de liderança", "Conversa pastoral", "Estudo bíblico"];
const DURACOES = [30, 60, 90, 120];
const campo = { minHeight: 50, paddingHorizontal: 15, borderRadius: 14, backgroundColor: M.branco, borderWidth: 1.5, borderColor: M.linha, fontFamily: F.regular, fontSize: 16, color: M.grafite } as const;

function Rot({ children }: { children: string }) {
  return <Text style={{ fontFamily: F.negrito, fontSize: 11, letterSpacing: 1.5, color: M.medio, marginBottom: -2 }}>{children}</Text>;
}
function Chip({ on, onPress, children }: { on: boolean; onPress: () => void; children: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ selected: on }}
      style={{ height: 38, paddingHorizontal: 14, borderRadius: 999, justifyContent: "center", backgroundColor: on ? M.acao : M.branco, borderWidth: on ? 0 : 1.5, borderColor: M.linha }}>
      <Text style={{ fontFamily: F.negrito, fontSize: 13, color: on ? "#fff" : M.grafite }}>{children}</Text>
    </Pressable>
  );
}

export default function NovaReuniao() {
  const hoje = hojeBrasilia();
  const [titulo, setTitulo] = useState("");
  const [descricao, setDescricao] = useState("");
  const [dia, setDia] = useState(hoje);
  const [hora, setHora] = useState("20:00");
  const [duracao, setDuracao] = useState(60);
  const [publico, setPublico] = useState(false);
  const [escolhidos, setEscolhidos] = useState<MembroBusca[]>([]);
  const [busca, setBusca] = useState("");
  const [achados, setAchados] = useState<MembroBusca[] | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (busca.trim().length < 2) return;
    const t = setTimeout(() => {
      setBuscando(true);
      buscarMembros(busca.trim()).then((r) => setAchados(r.membros)).catch(() => setAchados([])).finally(() => setBuscando(false));
    }, 260);
    return () => clearTimeout(t);
  }, [busca]);

  const alternar = (m: MembroBusca) => {
    Haptics.selectionAsync().catch(() => {});
    setEscolhidos((l) => (l.some((x) => x.id === m.id) ? l.filter((x) => x.id !== m.id) : [...l, m]));
  };
  const salvar = async () => {
    if (titulo.trim().length < 3) return Alert.alert("Reunião", "Dê um nome à reunião.");
    if (!publico && !escolhidos.length) return Alert.alert("Reunião", "Escolha quem vai participar ou marque “Toda a igreja”.");
    setSalvando(true);
    try {
      const r = await criarReuniao({ titulo: titulo.trim(), descricao: descricao.trim(), inicio: instante(dia, hora), duracaoMin: duracao, publico, convidados: escolhidos.map((m) => m.id) });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      router.replace(`/reuniao/${r.id}`);
    } catch (e) { Alert.alert("Reunião", e instanceof Error ? e.message : "Sem conexão."); }
    finally { setSalvando(false); }
  };

  return (
    <Tela titulo="Nova reunião" voltar formulario conteudoStyle={{ gap: 18, paddingBottom: 60 }}>
      <View style={{ gap: 8 }}>
        <Rot>NOME</Rot>
        <TextInput value={titulo} onChangeText={setTitulo} placeholder="Ex.: Reunião de oração" placeholderTextColor={M.medio} maxLength={80} style={campo} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>{MODELOS.map((m) => <Chip key={m} on={titulo === m} onPress={() => setTitulo(m)}>{m}</Chip>)}</View>
      </View>

      <View style={{ gap: 8 }}>
        <Rot>QUANDO</Rot>
        <CampoData rotulo="Dia" valor={dia} aoMudar={setDia} minimo={hoje} atalhos={[{ rotulo: "Hoje", valor: hoje }]} />
        <CampoHora rotulo="Horário" valor={hora} aoMudar={setHora} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
          <Text style={{ fontFamily: F.semi, fontSize: 12.5, color: M.medio, marginRight: 4 }}>Duração</Text>
          {DURACOES.map((d) => <Chip key={d} on={duracao === d} onPress={() => setDuracao(d)}>{({ 30: "30 min", 60: "1h", 90: "1h30", 120: "2h" } as Record<number, string>)[d]!}</Chip>)}
        </View>
      </View>

      <View style={{ gap: 8 }}>
        <Rot>QUEM PARTICIPA</Rot>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {([[false, Lock, "Pessoas escolhidas", "Só elas sabem e entram"], [true, Users, "Toda a igreja", "Todos os membros do app"]] as const).map(([v, I, t, s]) => (
            <Pressable key={t} onPress={() => setPublico(v)} accessibilityRole="radio" accessibilityState={{ selected: publico === v }}
              style={{ flex: 1, padding: 14, gap: 6, borderRadius: 16, backgroundColor: M.branco, borderWidth: 2, borderColor: publico === v ? M.acao : M.linha }}>
              <I size={19} color={publico === v ? M.acao : M.medio} />
              <Text style={{ fontFamily: F.negrito, fontSize: 14, color: M.grafite }}>{t}</Text>
              <Text style={{ fontFamily: F.regular, fontSize: 12, lineHeight: 16, color: M.medio }}>{s}</Text>
            </Pressable>
          ))}
        </View>
        {!publico ? (
          <View style={{ backgroundColor: M.branco, borderRadius: M.rL, padding: 12, gap: 10, ...sombra1 }}>
            {escolhidos.length ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {escolhidos.map((m) => (
                  <Pressable key={m.id} onPress={() => alternar(m)} accessibilityLabel={`Tirar ${m.nome}`} style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingLeft: 4, paddingRight: 10, height: 34, borderRadius: 999, backgroundColor: M.ceu }}>
                    <Av id={m.id} nome={m.nome} foto={m.foto} tam={26} />
                    <Text style={{ fontFamily: F.semi, fontSize: 13, color: M.azul }}>{m.nome.split(" ")[0]}</Text>
                    <X size={13} color={M.azul} />
                  </Pressable>
                ))}
              </View>
            ) : null}
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, height: 46, borderRadius: 12, backgroundColor: M.nevoa }}>
              <Search size={17} color={M.medio} />
              <TextInput value={busca} onChangeText={(t) => { setBusca(t); if (t.trim().length < 2) setAchados(null); }} placeholder="Buscar pessoa pelo nome" placeholderTextColor={M.medio} autoCorrect={false} style={{ flex: 1, fontFamily: F.regular, fontSize: 16, color: M.grafite }} />
              {buscando ? <ActivityIndicator color={M.azul} /> : null}
            </View>
            {(achados ?? []).map((m) => {
              const on = escolhidos.some((x) => x.id === m.id);
              return (
                <Pressable key={m.id} onPress={() => alternar(m)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 4 }}>
                  <Av id={m.id} nome={m.nome} foto={m.foto} tam={38} />
                  <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.semi, fontSize: 15, color: M.grafite }}>{m.nome}</Text>
                  <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: on ? M.acao : "transparent", borderWidth: on ? 0 : 2, borderColor: M.passado }}>{on ? <Check size={14} color="#fff" strokeWidth={3} /> : null}</View>
                </Pressable>
              );
            })}
            {achados && !achados.length ? <Text style={{ fontFamily: F.regular, fontSize: 13, color: M.medio }}>Ninguém com esse nome no app.</Text> : null}
          </View>
        ) : null}
        <Text style={{ fontFamily: F.regular, fontSize: 12, lineHeight: 17, color: M.medio }}>
          {publico ? "Todos os membros ativos do app recebem o aviso e podem entrar." : "Ninguém além das pessoas escolhidas vê a reunião, recebe aviso ou consegue entrar. Nada é gravado."}
        </Text>
      </View>

      <View style={{ gap: 8 }}>
        <Rot>RECADO (OPCIONAL)</Rot>
        <TextInput value={descricao} onChangeText={setDescricao} placeholder="Ex.: Pauta, leitura para antes ou outro detalhe" placeholderTextColor={M.medio} multiline maxLength={600} style={[campo, { minHeight: 90, paddingTop: 13, textAlignVertical: "top" }]} />
      </View>

      <Pressable onPress={() => void salvar()} disabled={salvando} accessibilityRole="button"
        style={({ pressed }) => ({ height: 56, borderRadius: 18, overflow: "hidden", alignItems: "center", justifyContent: "center", opacity: salvando ? 0.7 : 1, transform: [{ scale: pressed ? 0.98 : 1 }], ...sombra2 })}>
        <Degrade cores={DEG_PROX} angulo={120} />
        <Text style={{ fontFamily: F.negrito, fontSize: 16, color: "#fff" }}>{salvando ? "Marcando…" : publico ? "Marcar e avisar a igreja" : escolhidos.length ? `Marcar e avisar ${escolhidos.length} ${escolhidos.length === 1 ? "pessoa" : "pessoas"}` : "Marcar reunião"}</Text>
      </Pressable>
    </Tela>
  );
}
