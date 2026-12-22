/**
 * Chamada da EBD (coordenação): quem veio em cada sala no domingo e presença
 * manual (ou retirar), sala por sala.
 */
import { useFocusEffect } from "expo-router";
import { Check, ChevronLeft, ChevronRight, FileDown } from "lucide-react-native";
import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, Text, View } from "react-native";
import { Av, M, sombra1 } from "@/componentes/escalas/Pecas";
import { Aviso, Carregando, Tela } from "@/componentes/ui";
import { carregarChamada, dataCurtaEbd, horaEbd, marcarPresenca, nomeDiaEbd, pdfChamada, type ChamadaApp } from "@/lib/ebd";
import { F } from "@/lib/tema";

const VIA = { local: "localização", qr: "QR Code", manual: "manual" } as const;

export default function ChamadaEbd() {
  const [d, setD] = useState<ChamadaApp | null>(null);
  const [erro, setErro] = useState("");
  const [sala, setSala] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState("");

  const carregar = useCallback(async (dia = "") => {
    try { const r = await carregarChamada(dia); setD(r); setErro(""); setSala((s) => s ?? r.salas.find((x) => x.alunos.length)?.id ?? r.salas[0]?.id ?? null); }
    catch (e) { setErro(e instanceof Error ? e.message : "Erro"); }
  }, []);
  useFocusEffect(useCallback(() => { void carregar(d?.domingo ?? ""); }, [carregar])); // eslint-disable-line react-hooks/exhaustive-deps

  const s = d?.salas.find((x) => x.id === sala) ?? d?.salas[0];
  const alternar = async (id: string, presente: boolean) => {
    if (!d || !s) return;
    setOcupado(id);
    try { await marcarPresenca(d.domingo, id, presente, s.id); await carregar(d.domingo); }
    catch (e) { Alert.alert("EBD", e instanceof Error ? e.message : "Erro"); } finally { setOcupado(""); }
  };

  const [gerando, setGerando] = useState(false);
  const exportar = async () => {
    if (!d) return;
    setGerando(true);
    try { const { url } = await pdfChamada(d.domingo); await Linking.openURL(url); }
    catch (e) { Alert.alert("PDF da chamada", e instanceof Error ? e.message : "Não foi possível gerar o PDF."); }
    finally { setGerando(false); }
  };
  return (
    <Tela titulo="Chamada da EBD" voltar atualizar={() => void carregar(d?.domingo ?? "")}>
      {!d ? (erro ? <Aviso texto={erro} acao={() => void carregar()} /> : <Carregando />) : (
        <>
          <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: M.branco, borderRadius: 999, padding: 4, ...sombra1 }}>
            <Pressable onPress={() => void carregar(d.anterior)} accessibilityLabel="Aula anterior" style={{ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" }}><ChevronLeft size={20} color={M.azul} /></Pressable>
            <View style={{ flex: 1, alignItems: "center" }}>
              <Text style={{ fontFamily: F.negrito, fontSize: 14.5, color: M.grafite }}>{nomeDiaEbd(d.domingo)}, {dataCurtaEbd(d.domingo)}</Text>
              <Text style={{ fontFamily: F.regular, fontSize: 12, color: M.medio }}>{d.total} {d.total === 1 ? "presente" : "presentes"} na EBD</Text>
            </View>
            <Pressable disabled={!d.proxima} onPress={() => d.proxima && void carregar(d.proxima)} accessibilityLabel="Próxima aula" style={{ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", opacity: d.proxima ? 1 : 0.3 }}><ChevronRight size={20} color={M.azul} /></Pressable>
          </View>

          <Pressable onPress={() => void exportar()} disabled={gerando} accessibilityRole="button" accessibilityLabel={`Exportar a chamada de ${dataCurtaEbd(d.domingo)} em PDF`}
            style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: M.rL, backgroundColor: M.acao, opacity: pressed ? 0.9 : 1 })}>
            <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.16)", alignItems: "center", justifyContent: "center" }}>
              {gerando ? <ActivityIndicator color="#fff" /> : <FileDown size={19} color="#fff" />}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.negrito, fontSize: 14.5, color: "#fff" }}>{gerando ? "Gerando o PDF…" : "Exportar em PDF"}</Text>
              <Text style={{ fontFamily: F.regular, fontSize: 12, color: "#D9E6EF" }}>Todas as salas de {dataCurtaEbd(d.domingo)}, com horário e forma de cada presença</Text>
            </View>
          </Pressable>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {/* salas com alunos primeiro */}
            {[...d.salas].sort((a, b) => Number(!a.alunos.length) - Number(!b.alunos.length)).map((x) => {
              const on = x.id === s?.id;
              return (
                <Pressable key={x.id} onPress={() => setSala(x.id)} accessibilityRole="tab" accessibilityState={{ selected: on }}
                  style={{ height: 40, paddingHorizontal: 14, borderRadius: 20, flexDirection: "row", alignItems: "center", gap: 7, backgroundColor: on ? M.acao : M.branco, borderWidth: on ? 0 : 1.5, borderColor: M.linha }}>
                  <Text style={{ fontFamily: F.negrito, fontSize: 13, color: on ? "#fff" : M.grafite }}>{x.nome}</Text>
                  <Text style={{ fontFamily: F.semi, fontSize: 12, color: on ? "#D9E6EF" : M.medio }}>{x.presentes}/{x.alunos.length}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {s ? (
            <View style={{ backgroundColor: M.branco, borderRadius: M.rL, padding: 8, ...sombra1 }}>
              {!s.alunos.length ? <Text style={{ fontFamily: F.regular, fontSize: 13.5, color: M.medio, textAlign: "center", padding: 16 }}>Nenhum aluno nesta sala ainda.</Text> : null}
              {s.alunos.map((a) => (
                <View key={a.id} style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 10 }}>
                  <Av id={a.id} nome={a.nome} foto={a.foto || undefined} tam={38} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: F.negrito, fontSize: 14.5, color: M.grafite }} numberOfLines={1}>{a.nome}{a.visitante ? " · visitou" : ""}</Text>
                    <Text style={{ fontFamily: F.regular, fontSize: 12, color: M.medio }}>{a.presente && a.em ? `${horaEbd(a.em)} · ${VIA[a.via ?? "manual"]}` : "Ausente"}</Text>
                  </View>
                  <Pressable disabled={ocupado === a.id} onPress={() => void alternar(a.id, !a.presente)} accessibilityRole="checkbox" accessibilityState={{ checked: a.presente }} accessibilityLabel={`Presença de ${a.nome}`}
                    style={{ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: a.presente ? M.acao : M.branco, borderWidth: 2, borderColor: a.presente ? M.acao : M.linha, opacity: ocupado === a.id ? 0.5 : 1 }}>
                    {a.presente ? <Check size={18} color="#fff" strokeWidth={3} /> : null}
                  </Pressable>
                </View>
              ))}
            </View>
          ) : null}
        </>
      )}
    </Tela>
  );
}
