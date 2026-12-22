/**
 * Histórico da cifra: cada correção feita pela equipe, com quem mudou, quando
 * e as linhas que entraram e saíram. Dá para voltar a cifra para antes de uma
 * correção (a volta também fica registrada).
 */
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { ChevronDown, ChevronUp, RotateCcw } from "lucide-react-native";
import { useCallback, useState } from "react";
import { Alert, Platform, Pressable, Text, View } from "react-native";
import { Aviso, Carregando, Tela } from "@/componentes/ui";
import { historicoCifra, restaurarCifra, type MudancaCifra } from "@/lib/repertorio";
import { AZUL, F, RAIO, useTema, VERMELHO } from "@/lib/tema";

const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "ui-monospace, Menlo, Consolas, monospace" });
const quando = (iso: string) => {
  const d = new Date(iso);
  const dia = d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo" });
  const h = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
  return `${dia} às ${h}`;
};

export default function HistoricoCifra() {
  const { c } = useTema();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [d, setD] = useState<{ titulo: string; mudancas: MudancaCifra[] } | null>(null);
  const [erro, setErro] = useState("");
  const [aberta, setAberta] = useState<string | null>(null);
  const [voltando, setVoltando] = useState<string | null>(null);

  const carregar = useCallback(() => {
    historicoCifra(id).then((r) => { setD(r); setAberta((a) => a ?? r.mudancas[0]?.id ?? null); setErro(""); }).catch((e) => setErro(e instanceof Error ? e.message : "Erro"));
  }, [id]);
  useFocusEffect(useCallback(() => { carregar(); }, [carregar]));

  const restaurar = (m: MudancaCifra) => Alert.alert("Voltar a cifra", `A cifra volta a ficar como estava antes da correção de ${m.por} (${quando(m.em)}). Isso também fica no histórico.`, [
    { text: "Cancelar", style: "cancel" },
    { text: "Voltar", onPress: async () => {
      setVoltando(m.id);
      try { await restaurarCifra(id, m.id); carregar(); } catch (e) { Alert.alert("Cifra", e instanceof Error ? e.message : "Erro"); } finally { setVoltando(null); }
    } },
  ]);

  return (
    <Tela titulo="Histórico da cifra" voltar atualizar={carregar}>
      {!d ? (erro ? <Aviso texto={erro} acao={carregar} /> : <Carregando />) : (
        <>
          <View style={{ gap: 4 }}>
            <Text style={{ fontFamily: F.extra, fontSize: 22, letterSpacing: -0.3, color: c.escuro ? c.texto : AZUL }}>{d.titulo}</Text>
            <Text style={{ fontFamily: F.regular, fontSize: 13.5, lineHeight: 19, color: c.suave }}>
              {d.mudancas.length ? `${d.mudancas.length} ${d.mudancas.length === 1 ? "correção" : "correções"} feitas pela equipe no app.` : "Ninguém corrigiu esta cifra pelo app ainda."}
            </Text>
          </View>

          {d.mudancas.map((m, i) => {
            const on = aberta === m.id;
            return (
              <View key={m.id} style={{ borderRadius: RAIO, backgroundColor: c.sup, borderWidth: 1, borderColor: c.borda, overflow: "hidden" }}>
                <Pressable onPress={() => setAberta(on ? null : m.id)} accessibilityRole="button" accessibilityState={{ expanded: on }} style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14 }}>
                  <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: i === 0 ? AZUL : c.realce, alignItems: "center", justifyContent: "center" }}>
                    <Text style={{ fontFamily: F.negrito, fontSize: 14, color: i === 0 ? "#fff" : c.azul }}>{m.por.trim().charAt(0).toUpperCase()}</Text>
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text numberOfLines={1} style={{ fontFamily: F.negrito, fontSize: 14.5, color: c.texto }}>{m.por}{i === 0 ? " · atual" : ""}</Text>
                    <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: c.suave }}>{quando(m.em)}</Text>
                    <Text style={{ fontFamily: F.semi, fontSize: 12, color: c.suave, marginTop: 2 }}>
                      {m.restaurou ? `Voltou à versão de antes de ${m.restaurou} · ` : ""}
                      <Text style={{ color: c.azul }}>+{m.mais}</Text>  <Text style={{ color: VERMELHO }}>−{m.menos}</Text> {m.mais + m.menos === 1 ? "linha" : "linhas"}
                    </Text>
                  </View>
                  {on ? <ChevronUp size={18} color={c.suave} /> : <ChevronDown size={18} color={c.suave} />}
                </Pressable>
                {on ? (
                  <View style={{ borderTopWidth: 1, borderTopColor: c.borda, paddingVertical: 10, gap: 10 }}>
                    <View>
                      {m.linhas.map((l, j) => (
                        <View key={j} style={{ flexDirection: "row", paddingHorizontal: 12, paddingVertical: 2, backgroundColor: l.t === "+" ? (c.escuro ? "rgba(0,67,111,0.35)" : "#E8F0F6") : (c.escuro ? "rgba(204,33,39,0.22)" : "#FBEBEC") }}>
                          <Text style={{ width: 16, fontFamily: MONO, fontSize: 12.5, color: l.t === "+" ? c.azul : VERMELHO }}>{l.t === "+" ? "+" : "−"}</Text>
                          <Text style={{ flex: 1, fontFamily: MONO, fontSize: 12.5, lineHeight: 18, color: c.texto, textDecorationLine: l.t === "-" ? "line-through" : "none" }}>{l.l || " "}</Text>
                        </View>
                      ))}
                      {m.mais + m.menos > m.linhas.length ? <Text style={{ paddingHorizontal: 12, paddingTop: 6, fontFamily: F.regular, fontSize: 12, color: c.suave }}>E mais {m.mais + m.menos - m.linhas.length} linhas.</Text> : null}
                    </View>
                    <Pressable onPress={() => restaurar(m)} disabled={!!voltando} accessibilityRole="button" style={({ pressed }) => ({ marginHorizontal: 12, alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 7, height: 36, paddingHorizontal: 14, borderRadius: 18, backgroundColor: c.realce, opacity: voltando ? 0.5 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
                      <RotateCcw size={15} color={c.azul} /><Text style={{ fontFamily: F.negrito, fontSize: 12.5, color: c.azul }}>{voltando === m.id ? "Voltando…" : "Voltar para antes desta correção"}</Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            );
          })}
        </>
      )}
    </Tela>
  );
}
