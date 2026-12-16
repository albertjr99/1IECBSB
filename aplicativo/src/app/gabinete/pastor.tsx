/**
 * Gabinete do pastor no app: pedidos que chegaram, sugestões em aberto e as
 * próximas conversas. O mesmo que o painel mostra, para responder de onde estiver.
 */
import { useFocusEffect } from "expo-router";
import { CalendarClock, Check, Clock, X } from "lucide-react-native";
import { useCallback, useState } from "react";
import { Alert, Pressable, Text, TextInput, View } from "react-native";
import { Aviso, Carregando, Tela } from "@/componentes/ui";
import { Av, Btn, FolhaM, M, St, sombra1 } from "@/componentes/escalas/Pecas";
import { EscolhaHorario } from "@/componentes/Gabinete";
import { gravarCache, lerCache } from "@/lib/cache";
import { ASSUNTO_CURTO, carregarGabinetePastor, horaDe, quandoGab, responderPedido, type DadosPastor, type PedidoGabinete } from "@/lib/gabinete";
import { F } from "@/lib/tema";

type Folha = { tipo: "sugerir" | "recusar" | "cancelar"; p: PedidoGabinete } | null;

export default function GabinetePastor() {
  const [d, setD] = useState<DadosPastor | null>(null);
  const [erro, setErro] = useState("");
  const [aba, setAba] = useState<"pedidos" | "proximas">("pedidos");
  const [folha, setFolha] = useState<Folha>(null);
  const [ocupado, setOcupado] = useState("");
  const [dia, setDia] = useState("");
  const [hora, setHora] = useState("");
  const [recado, setRecado] = useState("");

  const carregar = useCallback(async () => {
    const g = await lerCache<DadosPastor>("gabinete-pastor"); if (g) setD((x) => x ?? g);
    try { const r = await carregarGabinetePastor(); setD(r); setErro(""); gravarCache("gabinete-pastor", r); } catch (e) { setErro(e instanceof Error ? e.message : "Erro"); }
  }, []);
  useFocusEffect(useCallback(() => { void carregar(); }, [carregar]));

  const responder = async (p: PedidoGabinete, acao: "confirmar" | "sugerir" | "recusar" | "cancelar", extra: { inicio?: string; mensagem?: string } = {}) => {
    setOcupado(p.id);
    try {
      await responderPedido(p.id, acao, extra);
      setFolha(null); setRecado(""); setHora("");
      await carregar();
      Alert.alert("Gabinete", { confirmar: "Confirmado. A pessoa foi avisada.", sugerir: "Sugestão enviada.", recusar: "Pedido recusado. A pessoa foi avisada.", cancelar: "Conversa desmarcada. A pessoa foi avisada." }[acao]);
    } catch (e) { Alert.alert("Gabinete", e instanceof Error ? e.message : "Erro"); } finally { setOcupado(""); }
  };

  const linha = (p: PedidoGabinete, acoes: boolean) => (
    <View key={p.id} style={{ backgroundColor: M.branco, borderRadius: M.rL, padding: 16, gap: 12, ...sombra1 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Av id={p.membroId} nome={p.membroNome} tam={44} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.negrito, fontSize: 15.5, color: M.grafite }}>{p.membroNome}</Text>
          <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: M.medio, marginTop: 2 }}>{quandoGab(p.situacao === "sugerido" && p.sugestao ? p.sugestao.inicio : p.inicio)}</Text>
        </View>
      </View>
      <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
        <St e="neutro" texto={ASSUNTO_CURTO[p.assunto]} />
        {p.situacao === "sugerido" ? <St e="sug" texto="Esperando a pessoa aceitar" /> : null}
      </View>
      {acoes ? (
        <View style={{ flexDirection: "row", gap: 6 }}>
          <Btn tipo="pri" pequeno icone={<Check size={15} color="#fff" />} carregando={ocupado === p.id} onPress={() => responder(p, "confirmar")} style={{ flex: 1.1 }}>Confirmar</Btn>
          <Btn pequeno desativado={!!ocupado} onPress={() => { setFolha({ tipo: "sugerir", p }); setHora(""); setDia(""); }} style={{ flex: 1.3 }}>Outro horário</Btn>
          <Pressable accessibilityRole="button" accessibilityLabel="Recusar" disabled={!!ocupado} onPress={() => setFolha({ tipo: "recusar", p })} style={{ width: 40, height: 40, borderRadius: 20, borderWidth: 1.5, borderColor: M.linha, alignItems: "center", justifyContent: "center" }}><X size={17} color={M.medio} /></Pressable>
        </View>
      ) : p.situacao === "confirmado" ? (
        <Pressable onPress={() => setFolha({ tipo: "cancelar", p })} hitSlop={8} style={{ alignSelf: "flex-start" }}><Text style={{ fontFamily: F.negrito, fontSize: 12, color: M.medio, textDecorationLine: "underline" }}>Desmarcar</Text></Pressable>
      ) : null}
    </View>
  );

  return (
    <Tela titulo="Gabinete · pedidos" voltar atualizar={carregar}>
      {!d ? (erro ? <Aviso texto={erro} acao={carregar} /> : <Carregando />) : (
        <>
          {!d.pastor.faixas.length ? (
            <View style={{ flexDirection: "row", gap: 10, padding: 14, borderRadius: M.r, backgroundColor: M.pendBg }}>
              <Clock size={18} color={M.pend} />
              <Text style={{ flex: 1, fontFamily: F.regular, fontSize: 13, lineHeight: 19, color: M.grafite }}>Os horários de atendimento ainda não foram definidos. Defina no painel, em Gabinete pastoral › Horários de atendimento.</Text>
            </View>
          ) : null}
          <View style={{ flexDirection: "row", backgroundColor: M.branco, borderRadius: 999, padding: 4, ...sombra1 }}>
            {([["pedidos", `Pedidos${d.pendentes.length ? ` (${d.pendentes.length})` : ""}`], ["proximas", "Próximas conversas"]] as const).map(([k, r]) => (
              <Pressable key={k} onPress={() => setAba(k)} accessibilityRole="tab" accessibilityState={{ selected: aba === k }} style={{ flex: 1, height: 40, borderRadius: 999, alignItems: "center", justifyContent: "center", backgroundColor: aba === k ? M.acao : "transparent" }}>
                <Text style={{ fontFamily: F.negrito, fontSize: 12.5, color: aba === k ? "#fff" : M.medio }}>{r}</Text>
              </Pressable>
            ))}
          </View>
          {aba === "pedidos" ? (
            <>
              {!d.pendentes.length && !d.sugeridos.length ? <Text style={{ fontFamily: F.regular, fontSize: 13.5, color: M.medio, textAlign: "center", marginTop: 20 }}>Nenhum pedido esperando resposta.</Text> : null}
              {d.pendentes.map((p) => linha(p, true))}
              {d.sugeridos.map((p) => linha(p, false))}
            </>
          ) : (
            <>
              {!d.proximos.length ? <Text style={{ fontFamily: F.regular, fontSize: 13.5, color: M.medio, textAlign: "center", marginTop: 20 }}>Nenhuma conversa confirmada.</Text> : null}
              {d.proximos.map((p) => linha(p, false))}
            </>
          )}
        </>
      )}

      {folha?.tipo === "sugerir" && d ? (
        <FolhaM titulo="Sugerir outro horário" sub={`${folha.p.membroNome} pediu ${quandoGab(folha.p.inicio)}. Escolha um horário livre; a pessoa aceita pelo app.`} aoFechar={() => setFolha(null)}>
          <EscolhaHorario dias={d.agenda} dia={dia} hora={hora} aoDia={(x) => { setDia(x); setHora(""); }} aoHora={setHora} desabilitado={folha.p.inicio} vazio="Não há horários livres na sua agenda. Inclua mais horários no painel." />
          <TextInput value={recado} onChangeText={(t) => setRecado(t.slice(0, 280))} placeholder="Recado (opcional)" placeholderTextColor={M.medio} style={{ borderWidth: 1.5, borderColor: M.linha, borderRadius: 14, padding: 12, fontFamily: F.regular, fontSize: 14, color: M.grafite }} />
          <Btn tipo="pri" icone={<CalendarClock size={16} color="#fff" />} desativado={!hora} carregando={ocupado === folha.p.id} onPress={() => responder(folha.p, "sugerir", { inicio: hora, mensagem: recado })}>{hora ? `Sugerir ${horaDe(hora)}` : "Escolha um horário"}</Btn>
        </FolhaM>
      ) : null}
      {(folha?.tipo === "recusar" || folha?.tipo === "cancelar") ? (
        <FolhaM titulo={folha.tipo === "recusar" ? "Recusar o pedido" : "Desmarcar a conversa"} sub={`${folha.p.membroNome} · ${quandoGab(folha.p.inicio)}. A pessoa recebe um aviso.`} aoFechar={() => setFolha(null)}>
          <TextInput value={recado} onChangeText={(t) => setRecado(t.slice(0, 280))} multiline placeholder="Recado (opcional)" placeholderTextColor={M.medio} style={{ minHeight: 80, borderWidth: 1.5, borderColor: M.linha, borderRadius: 14, padding: 12, fontFamily: F.regular, fontSize: 14, color: M.grafite, textAlignVertical: "top" }} />
          <Btn tipo="pri" carregando={ocupado === folha.p.id} onPress={() => responder(folha.p, folha.tipo, { mensagem: recado })}>{folha.tipo === "recusar" ? "Recusar" : "Desmarcar"}</Btn>
        </FolhaM>
      ) : null}
    </Tela>
  );
}
