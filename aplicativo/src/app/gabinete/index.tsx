/**
 * Gabinete pastoral do membro: os pedidos (aguardando, sugestão do pastor,
 * confirmados) e o botão para marcar. O pastor vê também a entrada para os
 * pedidos que chegam para ele.
 */
import { router, useFocusEffect } from "expo-router";
import { Bell, Briefcase, CalendarPlus, ChevronRight, Inbox, MapPin } from "lucide-react-native";
import { useCallback, useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { Aviso, Carregando, Tela } from "@/componentes/ui";
import { Btn, Degrade, DEG_PROX, M, Ondas, St, sombra1, type Estado } from "@/componentes/escalas/Pecas";
import { FotoPastor } from "@/componentes/Gabinete";
import { gravarCache, lerCache } from "@/lib/cache";
import { ASSUNTOS, cancelarGabinete, carregarGabinete, quandoGab, responderSugestao, type DadosGabinete, type PedidoGabinete } from "@/lib/gabinete";
import { F } from "@/lib/tema";
import { useMembro } from "@/lib/sessao";
import { LembreteNotificacoes } from "@/componentes/Notificacoes";

const ESTADO: Record<PedidoGabinete["situacao"], [Estado, string]> = {
  aguardando: ["pend", "Aguardando o pastor"], sugerido: ["sug", "O pastor sugeriu outro horário"], confirmado: ["ok", "Confirmado"],
  recusado: ["nao", "Não foi possível"], cancelado: ["neutro", "Cancelado"],
};

export default function Gabinete() {
  const { membro } = useMembro();
  const [d, setD] = useState<DadosGabinete | null>(null);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState("");
  const [agora, setAgora] = useState(() => Date.now());
  const carregar = useCallback(async () => {
    const g = await lerCache<DadosGabinete>("gabinete"); if (g) setD((x) => x ?? g);
    try { const r = await carregarGabinete(); setAgora(Date.now()); setD(r); setErro(""); gravarCache("gabinete", r); } catch (e) { setErro(e instanceof Error ? e.message : "Erro"); }
  }, []);
  useFocusEffect(useCallback(() => { void carregar(); }, [carregar]));

  const agir = async (id: string, f: () => Promise<unknown>, ok: string) => {
    setOcupado(id);
    try { await f(); await carregar(); Alert.alert("Gabinete pastoral", ok); }
    catch (e) { Alert.alert("Gabinete pastoral", e instanceof Error ? e.message : "Erro"); } finally { setOcupado(""); }
  };
  const cancelar = (p: PedidoGabinete) => Alert.alert("Cancelar o pedido?", `Conversa de ${quandoGab(p.inicio)}.`, [
    { text: "Voltar", style: "cancel" },
    { text: "Cancelar pedido", style: "destructive", onPress: () => agir(p.id, () => cancelarGabinete(p.id), "Pedido cancelado.") },
  ]);

  const pastorDe = (id: string) => d?.pastores.find((x) => x.id === id);
  const ativos = d?.meus.filter((p) => p.situacao === "aguardando" || p.situacao === "sugerido" || (p.situacao === "confirmado" && Date.parse(p.fim) > agora)) ?? [];
  const antigos = d?.meus.filter((p) => !ativos.includes(p)).slice(0, 6) ?? [];

  const cartao = (p: PedidoGabinete) => {
    const pastor = pastorDe(p.pastorId);
    const [e, rot] = ESTADO[p.situacao];
    const passado = !ativos.includes(p);
    return (
      <View key={p.id} style={{ backgroundColor: M.branco, borderRadius: M.rL, padding: 16, gap: 12, opacity: passado ? 0.7 : 1, ...sombra1 }}>
        <St e={e} texto={p.situacao === "confirmado" && passado ? "Realizado" : rot} />
        <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
          {pastor ? <FotoPastor p={pastor} tam={46} /> : null}
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.negrito, fontSize: 15.5, color: M.grafite }}>{pastor?.nome ?? "Pastor"}</Text>
            <Text style={{ fontFamily: F.regular, fontSize: 13, color: M.medio, marginTop: 2 }}>{quandoGab(p.inicio)}{pastor?.local ? ` · ${pastor.local}` : ""}</Text>
            <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: M.medio }}>{ASSUNTOS[p.assunto]}</Text>
            {p.acompanhantes?.length ? <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: M.medio }}>Com {p.acompanhantes.map((a) => a.nome.split(" ")[0]).join(", ")}</Text> : null}
          </View>
        </View>
        {p.mensagem && (p.situacao === "recusado" || p.situacao === "sugerido" || p.canceladoPor === "pastor") ? (
          <View style={{ padding: 12, borderRadius: 14, backgroundColor: M.nevoa }}><Text style={{ fontFamily: F.regular, fontStyle: "italic", fontSize: 13, lineHeight: 19, color: M.grafite }}>“{p.mensagem}”</Text></View>
        ) : null}
        {p.situacao === "sugerido" && p.sugestao ? (
          <>
            <View style={{ padding: 12, borderRadius: 14, backgroundColor: M.sugBg }}>
              <Text style={{ fontFamily: F.regular, fontSize: 13, lineHeight: 19, color: M.grafite }}>
                Você pediu <Text style={{ fontFamily: F.negrito }}>{quandoGab(p.inicio)}</Text>. O pastor sugeriu <Text style={{ fontFamily: F.negrito, color: M.sug }}>{quandoGab(p.sugestao.inicio)}</Text>.
              </Text>
            </View>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Btn tipo="pri" style={{ flex: 1 }} carregando={ocupado === p.id} onPress={() => agir(p.id, () => responderSugestao(p.id, true), "Combinado! A conversa está confirmada.")}>Aceitar</Btn>
              <Btn style={{ flex: 1 }} desativado={!!ocupado} onPress={() => agir(p.id, () => responderSugestao(p.id, false), "Tudo bem. O pastor foi avisado; você pode pedir outro horário.")}>Não posso</Btn>
            </View>
          </>
        ) : null}
        {p.situacao === "confirmado" && !passado ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Bell size={14} color={M.medio} />
            <Text style={{ flex: 1, fontFamily: F.regular, fontSize: 12, color: M.medio }}>Você recebe um lembrete na véspera e 2 horas antes.</Text>
            <Pressable hitSlop={8} onPress={() => cancelar(p)}><Text style={{ fontFamily: F.negrito, fontSize: 12, color: M.medio, textDecorationLine: "underline" }}>Cancelar</Text></Pressable>
          </View>
        ) : null}
        {p.situacao === "aguardando" ? (
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={{ fontFamily: F.regular, fontSize: 12, color: M.medio }}>Você é avisado assim que o pastor responder.</Text>
            <Pressable hitSlop={8} onPress={() => cancelar(p)}><Text style={{ fontFamily: F.negrito, fontSize: 12, color: M.medio, textDecorationLine: "underline" }}>Cancelar</Text></Pressable>
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <Tela titulo="Gabinete pastoral" voltar atualizar={carregar}>
      <LembreteNotificacoes compacto motivo="Você não fica sabendo quando o pastor responder ou confirmar a conversa." />
      {!d ? (erro ? <Aviso texto={erro} acao={carregar} /> : <Carregando />) : (
        <>
          {d.pastor ? (
            <Pressable onPress={() => router.push("/gabinete/pastor")} accessibilityRole="button" style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 16, borderRadius: M.rL, backgroundColor: M.branco, borderWidth: 1.5, borderColor: M.azul, ...sombra1 }}>
              <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: M.acao, alignItems: "center", justifyContent: "center" }}><Inbox size={21} color="#fff" /></View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: F.negrito, fontSize: 15.5, color: M.grafite }}>Meu gabinete</Text>
                <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: M.medio }}>{d.pastor.pendentes ? `${d.pastor.pendentes} aguardando resposta` : "Agenda e próximas conversas"}</Text>
              </View>
              {d.pastor.pendentes ? <View style={{ minWidth: 24, height: 24, borderRadius: 12, paddingHorizontal: 7, backgroundColor: M.cruz, alignItems: "center", justifyContent: "center" }}><Text style={{ fontFamily: F.negrito, fontSize: 12, color: "#fff" }}>{d.pastor.pendentes}</Text></View> : null}
              <ChevronRight size={18} color={M.medio} />
            </Pressable>
          ) : null}

          <View style={{ borderRadius: 24, overflow: "hidden", padding: 20, gap: 12 }}>
            <Degrade cores={DEG_PROX} angulo={150} />
            <Ondas opacidade={0.1} />
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Briefcase size={15} color="#D9E6EF" />
              <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 2, color: "#D9E6EF" }}>{d.pastor ? "CONVERSA COM OUTRO PASTOR" : "CONVERSA COM O PASTOR"}</Text>
            </View>
            <Text style={{ fontFamily: F.negrito, fontSize: 21, lineHeight: 27, color: "#fff" }}>{d.pastor ? "Marque um horário com um colega" : "Marque um horário no gabinete"}</Text>
            <Text style={{ fontFamily: F.regular, fontSize: 13.5, lineHeight: 20, color: "#D9E6EFE6" }}>Escolha o pastor, o assunto e um horário livre. Ele confirma ou sugere outro, e você é avisado aqui.</Text>
            <Btn tipo="claro" icone={<CalendarPlus size={17} color={M.noite} />} onPress={() => router.push("/gabinete/marcar")} style={{ alignSelf: "flex-start", marginTop: 4 }}>Marcar gabinete</Btn>
          </View>

          {d.comigo?.length ? <Text style={{ fontFamily: F.negrito, fontSize: 14, color: M.grafite, marginTop: 4 }}>Você vai junto</Text> : null}
          {d.comigo?.map((p) => {
            const pastor = pastorDe(p.pastorId);
            return (
              <View key={p.id} style={{ backgroundColor: M.branco, borderRadius: M.rL, padding: 16, gap: 10, ...sombra1 }}>
                <St e={p.situacao === "confirmado" ? "ok" : "pend"} texto={p.situacao === "confirmado" ? "Confirmado" : "Aguardando o pastor"} />
                <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
                  {pastor ? <FotoPastor p={pastor} tam={46} /> : null}
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: F.negrito, fontSize: 15.5, color: M.grafite }}>{pastor?.nome ?? "Pastor"}</Text>
                    <Text style={{ fontFamily: F.regular, fontSize: 13, color: M.medio, marginTop: 2 }}>{quandoGab(p.situacao === "sugerido" && p.sugestao ? p.sugestao.inicio : p.inicio)}{pastor?.local ? ` · ${pastor.local}` : ""}</Text>
                    <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: M.medio }}>A pedido de {p.membroNome.split(" ")[0]}{(p.acompanhantes?.length ?? 0) > 1 ? `, com ${p.acompanhantes!.filter((a) => a.id !== membro.id).map((a) => a.nome.split(" ")[0]).join(", ")}` : ""}</Text>
                  </View>
                </View>
              </View>
            );
          })}
          {ativos.length ? <Text style={{ fontFamily: F.negrito, fontSize: 14, color: M.grafite, marginTop: 4 }}>Seus pedidos</Text> : null}
          {ativos.map(cartao)}
          {antigos.length ? <Text style={{ fontFamily: F.negrito, fontSize: 14, color: M.grafite, marginTop: 4 }}>Anteriores</Text> : null}
          {antigos.map(cartao)}
          {!d.meus.length ? (
            <View style={{ flexDirection: "row", gap: 10, alignItems: "flex-start", padding: 4 }}>
              <MapPin size={15} color={M.medio} style={{ marginTop: 2 }} />
              <Text style={{ flex: 1, fontFamily: F.regular, fontSize: 13, lineHeight: 19, color: M.medio }}>O gabinete pastoral fica na igreja. Você escolhe só o assunto (pessoal ou administrativo); o que vai conversar fica entre você e o pastor.</Text>
            </View>
          ) : null}
        </>
      )}
    </Tela>
  );
}
