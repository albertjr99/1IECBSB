/**
 * Meu gabinete (pastor): o resumo do dia, os pedidos que chegaram, a agenda
 * das próximas conversas e os dias fechados. O mesmo que o painel mostra, para
 * responder de onde estiver. No fim, o caminho para conversar com outro pastor.
 */
import { router, useFocusEffect } from "expo-router";
import { Briefcase, CalendarClock, CalendarOff, Check, ChevronRight, MessagesSquare, X } from "lucide-react-native";
import { useCallback, useState } from "react";
import { Alert, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { Aviso, Carregando, Tela } from "@/componentes/ui";
import { Av, Btn, Degrade, DEG_PROX, FolhaM, M, Ondas, St, sombra1 } from "@/componentes/escalas/Pecas";
import { EscolhaHorario } from "@/componentes/Gabinete";
import { HorariosGabinete } from "@/componentes/HorariosGabinete";
import { gravarCache, lerCache } from "@/lib/cache";
import { ASSUNTO_CURTO, carregarGabinetePastor, diaDoMes, diaLongo, fecharDias, horaDe, mesDe, quandoGab, reabrirDias, responderPedido, semanaCurta, type DadosPastor, type PedidoGabinete } from "@/lib/gabinete";
import { F } from "@/lib/tema";

type Folha = { tipo: "sugerir" | "recusar" | "cancelar"; p: PedidoGabinete } | null;

/** "aaaa-mm-dd" de hoje em Brasília e os próximos dias. */
const diaBR = (ms: number) => new Date(ms - 3 * 3600e3).toISOString().slice(0, 10);
const proximosDias = (base: number, n: number) => Array.from({ length: n }, (_, i) => diaBR(base + i * 864e5));
const dataCurta = (dia: string) => `${diaDoMes(dia)}/${dia.slice(5, 7)}`;

export default function GabinetePastor() {
  const [d, setD] = useState<DadosPastor | null>(null);
  const [erro, setErro] = useState("");
  const [aba, setAba] = useState<"pedidos" | "proximas" | "horarios" | "fechados">("pedidos");
  const [fechando, setFechando] = useState(false);
  const [agora, setAgora] = useState(() => Date.now());
  const [faixa, setFaixa] = useState<{ de: string; ate: string }>({ de: "", ate: "" });
  const [folha, setFolha] = useState<Folha>(null);
  const [ocupado, setOcupado] = useState("");
  const [dia, setDia] = useState("");
  const [hora, setHora] = useState("");
  const [recado, setRecado] = useState("");

  const carregar = useCallback(async () => {
    const g = await lerCache<DadosPastor>("gabinete-pastor"); if (g) setD((x) => x ?? g);
    try { const r = await carregarGabinetePastor(); setAgora(Date.now()); setD(r); setErro(""); gravarCache("gabinete-pastor", r); } catch (e) { setErro(e instanceof Error ? e.message : "Erro"); }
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
          {p.acompanhantes?.length ? <Text style={{ fontFamily: F.semi, fontSize: 12.5, color: M.azul }}>com {p.acompanhantes.map((a) => a.nome).join(", ")}</Text> : null}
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

  const hoje = diaBR(agora);
  const deHoje = d?.proximos.filter((p) => diaBR(Date.parse(p.inicio)) === hoje) ?? [];
  const semana = d?.proximos.filter((p) => Date.parse(p.inicio) < agora + 7 * 864e5).length ?? 0;
  const proxima = deHoje.find((p) => Date.parse(p.fim) > agora);
  const porDia = (d?.proximos ?? []).reduce<Record<string, PedidoGabinete[]>>((acc, p) => { (acc[diaBR(Date.parse(p.inicio))] ??= []).push(p); return acc; }, {});
  const bloqueios = (d?.pastor.bloqueios ?? []).filter((b) => b.ate >= hoje).sort((a, b) => a.de.localeCompare(b.de));

  const tocarDia = (dia: string) => setFaixa((f) => (!f.de || f.ate !== f.de || dia < f.de ? { de: dia, ate: dia } : { de: f.de, ate: dia }));
  const fechar = async () => {
    setOcupado("fechar");
    try { await fecharDias(faixa.de, faixa.ate, recado); setFechando(false); setRecado(""); setFaixa({ de: "", ate: "" }); await carregar(); setAba("fechados"); Alert.alert("Gabinete", "Dias fechados. Ninguém consegue pedir horário neles."); }
    catch (e) { Alert.alert("Gabinete", e instanceof Error ? e.message : "Erro"); } finally { setOcupado(""); }
  };
  const reabrir = (id: string, rotulo: string) => Alert.alert("Reabrir na agenda?", rotulo, [
    { text: "Voltar", style: "cancel" },
    { text: "Reabrir", onPress: async () => { setOcupado(id); try { await reabrirDias(id); await carregar(); } catch (e) { Alert.alert("Gabinete", e instanceof Error ? e.message : "Erro"); } finally { setOcupado(""); } } },
  ]);
  const rotuloFaixa = (de: string, ate: string) => (de === ate ? diaLongo(`${de}T15:00:00Z`) : `${dataCurta(de)} a ${dataCurta(ate)}`);

  return (
    <Tela titulo="Meu gabinete" voltar atualizar={carregar}>
      {!d ? (erro ? <Aviso texto={erro} acao={carregar} /> : <Carregando />) : (
        <>
          {/* o dia do pastor */}
          <View style={{ borderRadius: 24, overflow: "hidden", padding: 20, gap: 14 }}>
            <Degrade cores={DEG_PROX} angulo={150} />
            <Ondas opacidade={0.1} />
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Briefcase size={15} color="#D9E6EF" />
              <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 2, color: "#D9E6EF" }}>GABINETE PASTORAL</Text>
            </View>
            <Text style={{ fontFamily: F.negrito, fontSize: 21, lineHeight: 27, color: "#fff" }}>
              {proxima ? `Próxima conversa às ${horaDe(proxima.inicio)}` : deHoje.length ? "As conversas de hoje já passaram" : "Nenhuma conversa hoje"}
            </Text>
            {proxima ? <Text style={{ fontFamily: F.regular, fontSize: 13.5, color: "#D9E6EF" }}>{proxima.membroNome} · {ASSUNTO_CURTO[proxima.assunto]}{d.pastor.local ? ` · ${d.pastor.local}` : ""}</Text> : null}
            <View style={{ flexDirection: "row", gap: 8 }}>
              {([["Hoje", deHoje.length], ["Pedidos", d.pendentes.length], ["7 dias", semana]] as const).map(([r, n]) => (
                <View key={r} style={{ flex: 1, borderRadius: 16, paddingVertical: 10, paddingHorizontal: 12, backgroundColor: "rgba(255,255,255,0.1)", borderWidth: 1, borderColor: "rgba(217,230,239,0.2)" }}>
                  <Text style={{ fontFamily: F.extra, fontSize: 22, color: "#fff" }}>{n}</Text>
                  <Text style={{ fontFamily: F.semi, fontSize: 11.5, color: "#D9E6EF" }}>{r}</Text>
                </View>
              ))}
            </View>
          </View>

          <View style={{ flexDirection: "row", backgroundColor: M.branco, borderRadius: 999, padding: 4, ...sombra1 }}>
            {([["pedidos", `Pedidos${d.pendentes.length ? ` (${d.pendentes.length})` : ""}`], ["proximas", "Agenda"], ["horarios", "Horários"], ["fechados", "Folgas"]] as const).map(([k, r]) => (
              <Pressable key={k} onPress={() => setAba(k)} accessibilityRole="tab" accessibilityState={{ selected: aba === k }} style={{ flex: 1, height: 40, borderRadius: 999, alignItems: "center", justifyContent: "center", backgroundColor: aba === k ? M.acao : "transparent" }}>
                <Text style={{ fontFamily: F.negrito, fontSize: 12.5, color: aba === k ? "#fff" : M.medio }}>{r}</Text>
              </Pressable>
            ))}
          </View>

          {aba === "pedidos" ? (
            <>
              {!d.pendentes.length && !d.sugeridos.length ? <Text style={{ fontFamily: F.regular, fontSize: 13.5, color: M.medio, textAlign: "center", marginTop: 20 }}>Nenhum pedido esperando resposta.</Text> : null}
              {d.pendentes.map((p) => linha(p, true))}
              {d.sugeridos.length ? <Text style={{ fontFamily: F.negrito, fontSize: 13, color: M.medio, marginTop: 4 }}>Esperando a pessoa responder</Text> : null}
              {d.sugeridos.map((p) => linha(p, false))}
            </>
          ) : aba === "horarios" ? (
            <HorariosGabinete inicial={{ faixas: d.pastor.faixas, datas: d.pastor.datas ?? [], duracao: d.pastor.duracao, local: d.pastor.local, restrito: !!d.pastor.restrito }} aoSalvar={carregar} />
          ) : aba === "proximas" ? (
            <>
              {!d.proximos.length ? <Text style={{ fontFamily: F.regular, fontSize: 13.5, color: M.medio, textAlign: "center", marginTop: 20 }}>Nenhuma conversa confirmada.</Text> : null}
              {Object.entries(porDia).map(([dia, l]) => (
                <View key={dia} style={{ gap: 10 }}>
                  <Text style={{ fontFamily: F.negrito, fontSize: 13, letterSpacing: 0.4, color: dia === hoje ? M.azul : M.medio, marginTop: 4 }}>{dia === hoje ? "Hoje" : diaLongo(`${dia}T15:00:00Z`)} · {l.length} {l.length === 1 ? "conversa" : "conversas"}</Text>
                  {l.map((p) => linha(p, false))}
                </View>
              ))}
            </>
          ) : (
            <>
              <Text style={{ fontFamily: F.regular, fontSize: 13, lineHeight: 19, color: M.medio }}>Dias de folga, viagem ou compromisso: neles ninguém consegue pedir horário com o senhor.</Text>
              {bloqueios.map((b) => (
                <View key={b.id} style={{ flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: M.branco, borderRadius: M.rL, padding: 14, ...sombra1 }}>
                  <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: M.nevoa, alignItems: "center", justifyContent: "center" }}><CalendarOff size={18} color={M.azul} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: F.negrito, fontSize: 14.5, color: M.grafite }}>{rotuloFaixa(b.de, b.ate)}</Text>
                    {b.motivo ? <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: M.medio }}>{b.motivo}</Text> : null}
                  </View>
                  <Btn pequeno carregando={ocupado === b.id} onPress={() => reabrir(b.id, rotuloFaixa(b.de, b.ate))}>Reabrir</Btn>
                </View>
              ))}
              {!bloqueios.length ? <Text style={{ fontFamily: F.regular, fontSize: 13.5, color: M.medio, textAlign: "center", marginTop: 8 }}>Nenhum dia fechado.</Text> : null}
              <Btn tipo="pri" icone={<CalendarOff size={16} color="#fff" />} onPress={() => { setFaixa({ de: "", ate: "" }); setRecado(""); setFechando(true); }}>Fechar dias na agenda</Btn>
            </>
          )}

          <Pressable onPress={() => router.push("/gabinete")} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, padding: 16, borderRadius: M.rL, backgroundColor: M.branco, opacity: pressed ? 0.85 : 1, marginTop: 8, ...sombra1 })}>
            <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: M.nevoa, alignItems: "center", justifyContent: "center" }}><MessagesSquare size={18} color={M.azul} /></View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.negrito, fontSize: 14.5, color: M.grafite }}>Pedir conversa com outro pastor</Text>
              <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: M.medio }}>Marque um horário no gabinete de um colega</Text>
            </View>
            <ChevronRight size={18} color={M.medio} />
          </Pressable>
        </>
      )}

      {fechando ? (
        <FolhaM titulo="Fechar dias na agenda" sub="Toque no dia. Para vários dias seguidos, toque no primeiro e depois no último." aoFechar={() => setFechando(false)}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }}>
            {proximosDias(agora, 60).map((dia) => {
              const dentro = !!faixa.de && dia >= faixa.de && dia <= faixa.ate;
              const ponta = dia === faixa.de || dia === faixa.ate;
              return (
                <Pressable key={dia} onPress={() => tocarDia(dia)} accessibilityRole="button" accessibilityState={{ selected: dentro }} accessibilityLabel={diaLongo(`${dia}T15:00:00Z`)}
                  style={{ width: 54, paddingVertical: 10, borderRadius: 16, alignItems: "center", gap: 2, backgroundColor: ponta ? M.acao : dentro ? M.nevoa : M.branco, borderWidth: 1.5, borderColor: dentro ? M.azul : M.linha }}>
                  <Text style={{ fontFamily: F.negrito, fontSize: 10.5, color: ponta ? "#D9E6EF" : M.medio }}>{semanaCurta(dia)}</Text>
                  <Text style={{ fontFamily: F.extra, fontSize: 18, color: ponta ? "#fff" : M.grafite }}>{diaDoMes(dia)}</Text>
                  <Text style={{ fontFamily: F.semi, fontSize: 10, color: ponta ? "#D9E6EF" : M.medio }}>{mesDe(dia).slice(0, 3)}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <TextInput value={recado} onChangeText={(t) => setRecado(t.slice(0, 60))} placeholder="Motivo (opcional, só o senhor e a secretaria veem)" placeholderTextColor={M.medio} style={{ borderWidth: 1.5, borderColor: M.linha, borderRadius: 14, padding: 12, fontFamily: F.regular, fontSize: 14, color: M.grafite }} />
          <Btn tipo="pri" desativado={!faixa.de} carregando={ocupado === "fechar"} onPress={fechar}>{faixa.de ? `Fechar ${rotuloFaixa(faixa.de, faixa.ate)}` : "Escolha o dia"}</Btn>
        </FolhaM>
      ) : null}

      {folha?.tipo === "sugerir" && d ? (
        <FolhaM titulo="Sugerir outro horário" sub={`${folha.p.membroNome} pediu ${quandoGab(folha.p.inicio)}. Escolha um horário livre; a pessoa aceita pelo app.`} aoFechar={() => setFolha(null)}>
          <EscolhaHorario dias={d.agenda} dia={dia} hora={hora} aoDia={(x) => { setDia(x); setHora(""); }} aoHora={setHora} desabilitado={folha.p.inicio} vazio="Não há horários livres na sua agenda. Inclua mais horários na aba Horários." />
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
