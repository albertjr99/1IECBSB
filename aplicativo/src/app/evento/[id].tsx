/**
 * Evento da igreja: capa, informações e, com inscrições pelo app, o ingresso
 * (QR para a entrada), o Pix e o botão que abre a inscrição passo a passo.
 */
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { ArrowRight, CheckCircle2, ChevronDown, ChevronLeft, Clock, Copy, MapPin, Pencil, Ticket, Users } from "lucide-react-native";
import { useCallback, useState } from "react";
import { Alert, Image, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { IngressoGrande, quandoEvento } from "@/componentes/Ingresso";
import { Aviso, Carregando, Tela } from "@/componentes/ui";
import { Btn, DEG_PROX, Degrade, M, Ondas, sombra1, sombra2 } from "@/componentes/escalas/Pecas";
import { chamar } from "@/lib/api";
import { gravarCache, lerCache } from "@/lib/cache";
import { cancelarInscricao, carregarEventos, contagem, imagemEvento, mesCurto, type EventoApp } from "@/lib/eventos";
import { brCode, normalizarChave } from "@/lib/pix";
import { F, useTema } from "@/lib/tema";
import { dataBR, hojeBrasilia, primeiroNome, reais } from "@/lib/util";

export default function Evento() {
  const { c } = useTema();
  const ins0 = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [e, setE] = useState<EventoApp | null>(null);
  const [erro, setErro] = useState("");
  const [atualizando, setAtualizando] = useState(false);
  const [pix, setPix] = useState("");
  const [copiado, setCopiado] = useState(false);
  const [verFicha, setVerFicha] = useState(false);

  const carregar = useCallback(async () => {
    const g = await lerCache<EventoApp[]>("eventos"); const daqui = g?.find((x) => x.id === id); if (daqui) setE((x) => x ?? daqui);
    try { const r = await carregarEventos(); gravarCache("eventos", r.eventos); const ev = r.eventos.find((x) => x.id === id); if (ev) setE(ev); else setErro("Este evento não está mais na agenda."); }
    catch (err) { setErro(err instanceof Error ? err.message : "Erro"); }
    finally { setAtualizando(false); }
  }, [id]);
  // volta da inscrição: recarrega para mostrar o ingresso
  useFocusEffect(useCallback(() => { void carregar(); }, [carregar]));

  const ins = e?.inscricoes;
  const minha = ins?.minha;
  const perguntas = ins?.perguntas ?? [];
  const cancelar = () => e && Alert.alert("Cancelar a inscrição?", "As vagas ficam livres para outras pessoas.", [
    { text: "Voltar", style: "cancel" },
    { text: "Cancelar inscrição", style: "destructive", onPress: async () => { try { await cancelarInscricao(e.id); setPix(""); await carregar(); } catch (err) { Alert.alert("Inscrição", err instanceof Error ? err.message : "Erro"); } } },
  ]);
  const sair = () => e && Alert.alert("Sair desta inscrição?", `${primeiroNome(ins?.incluido?.por ?? "")} recebe um aviso.`, [
    { text: "Voltar", style: "cancel" },
    { text: "Sair", style: "destructive", onPress: async () => { try { await cancelarInscricao(e.id); await carregar(); } catch (err) { Alert.alert("Inscrição", err instanceof Error ? err.message : "Erro"); } } },
  ]);
  const gerarPix = async () => {
    if (!e || !minha) return;
    try {
      const r = await chamar<{ pix: { chave: string; tipo: string } }>("contribuir");
      if (!r.pix.chave) return Alert.alert("Pix", "A chave Pix da igreja ainda não foi cadastrada. Fale com a secretaria.");
      const txid = `IECBEV${Date.now().toString(36).toUpperCase()}`.slice(0, 25);
      setPix(brCode({ chave: normalizarChave(r.pix.chave, r.pix.tipo), nome: "PRIMEIRA IEC BRASILIA", valorCentavos: minha.totalCentavos, txid, descricao: e.titulo.slice(0, 30) }));
      setCopiado(false);
    } catch (err) { Alert.alert("Pix", err instanceof Error ? err.message : "Sem conexão."); }
  };
  const copiar = async () => { await Clipboard.setStringAsync(pix); setCopiado(true); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); };

  if (!e) return <Tela titulo="Evento" voltar>{erro ? <Aviso texto={erro} acao={carregar} /> : <Carregando />}</Tela>;
  const img = imagemEvento(e.imagem);
  const falta = contagem(e.data, hojeBrasilia(), e.dataFim);
  const podeInscrever = !!ins && !minha && !ins.incluido && ins.aberto && ins.restantes !== 0;
  const respondidas = minha ? perguntas.flatMap((q) => (q.porPessoa ? minha.pessoas.map((p) => ({ k: q.id + p.nome, rot: `${q.texto} · ${p.eu ? "você" : primeiroNome(p.nome)}`, v: p.respostas?.[q.id] })) : [{ k: q.id, rot: q.tipo === "aceite" ? "Termo" : q.texto, v: minha.respostas?.[q.id] }])).filter((x) => x.v) : [];
  const selo = minha || ins?.incluido ? { t: "VOCÊ ESTÁ INSCRITO(A)", bg: M.ok } : ins?.aberto && ins.restantes !== 0 ? { t: "INSCRIÇÕES ABERTAS", bg: M.cruz } : null;

  return (
    <View style={{ flex: 1, backgroundColor: c.fundo }}>
      <ScrollView contentContainerStyle={{ paddingBottom: podeInscrever ? 130 : 48 }} refreshControl={<RefreshControl refreshing={atualizando} onRefresh={() => { setAtualizando(true); void carregar(); }} tintColor="#fff" />}>
        {/* capa */}
        <View style={{ minHeight: 300 + ins0.top, justifyContent: "flex-end", overflow: "hidden", borderBottomLeftRadius: 32, borderBottomRightRadius: 32, backgroundColor: M.noite }}>
          {img ? (
            <>
              <Image source={{ uri: img }} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} resizeMode="cover" accessibilityIgnoresInvertColors />
              <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,42,71,0.25)" }} />
              <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "70%" }}><Degrade cores={[["rgba(0,42,71,0)", 0], ["rgba(0,42,71,0.92)", 1]]} angulo={180} /></View>
            </>
          ) : (<><Degrade cores={DEG_PROX} angulo={155} /><Ondas opacidade={0.14} /></>)}
          <View style={{ padding: 20, paddingBottom: 46, gap: 12 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              {selo ? <View style={{ backgroundColor: selo.bg, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 }}><Text style={{ fontFamily: F.negrito, fontSize: 10, letterSpacing: 1.6, color: "#fff" }}>{selo.t}</Text></View> : null}
              {falta ? <View style={{ backgroundColor: "rgba(255,255,255,0.18)", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 }}><Text style={{ fontFamily: F.negrito, fontSize: 11, color: "#fff" }}>{falta}</Text></View> : null}
            </View>
            <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 14 }}>
              <View style={{ width: 64, paddingVertical: 8, borderRadius: 16, backgroundColor: "#fff", alignItems: "center", ...sombra2 }}>
                <Text style={{ fontFamily: F.extra, fontSize: 26, lineHeight: 28, color: M.azul }}>{e.data.slice(8, 10)}</Text>
                <Text style={{ fontFamily: F.negrito, fontSize: 11, letterSpacing: 1.4, color: M.medio, textTransform: "uppercase" }}>{mesCurto(e.data)}</Text>
              </View>
              <Text style={{ flex: 1, fontFamily: F.negrito, fontSize: 26, lineHeight: 31, letterSpacing: -0.5, color: "#fff" }}>{e.titulo}</Text>
            </View>
          </View>
        </View>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} accessibilityLabel="Voltar" hitSlop={10}
          style={{ position: "absolute", top: ins0.top + 8, left: 14, width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.92)", ...sombra1 }}>
          <ChevronLeft size={22} color={M.azul} />
        </Pressable>

        <View style={{ paddingHorizontal: 18, marginTop: -28, gap: 16 }}>
          {/* informações */}
          <View style={{ backgroundColor: M.branco, borderRadius: M.rL, padding: 16, gap: 14, ...sombra2 }}>
            <Info I={Clock} t={quandoEvento(e.data, e.dataFim, e.horario)} />
            {e.local ? <Info I={MapPin} t={e.local} /> : null}
            {ins ? <Info I={Ticket} t={ins.valorCentavos ? `${reais(ins.valorCentavos)} por pessoa` : "Gratuito"} s={ins.valorCentavos && ins.gratisAte ? `Crianças até ${ins.gratisAte} anos não pagam` : undefined} /> : null}
            {ins?.vagas ? (
              <View style={{ gap: 7 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <Text style={{ fontFamily: F.semi, fontSize: 12.5, color: M.grafite }}>{ins.restantes ? `${ins.restantes} ${ins.restantes === 1 ? "vaga restante" : "vagas restantes"}` : "Vagas esgotadas"}</Text>
                  <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: M.medio }}>inscrições até {dataBR(ins.ate).slice(0, 5)}</Text>
                </View>
                <View style={{ height: 7, borderRadius: 4, backgroundColor: M.linha, overflow: "hidden" }}><View style={{ width: `${Math.max(3, Math.min(100, Math.round((ins.inscritos / ins.vagas) * 100)))}%`, height: 7, borderRadius: 4, backgroundColor: M.acao }} /></View>
              </View>
            ) : ins ? <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: M.medio }}>Inscrições até {dataBR(ins.ate)}</Text> : null}
          </View>
          {e.descricao ? <Text style={{ fontFamily: F.regular, fontSize: 15, lineHeight: 23, color: c.escuro ? c.texto : M.grafite }}>{e.descricao}</Text> : null}

          {/* incluído por outra pessoa */}
          {ins?.incluido && !minha ? (
            <IngressoGrande codigo={`IECB-INSCRICAO:${ins.incluido.id}`} titulo={e.titulo} data={e.data} dataFim={e.dataFim} horario={e.horario} local={e.local}
              rotulo={`INSCRITO(A) POR ${primeiroNome(ins.incluido.por).toUpperCase()}`} pessoas={ins.incluido.pessoas}
              nota={ins.incluido.totalCentavos ? `O pagamento (${reais(ins.incluido.totalCentavos)}) fica com ${primeiroNome(ins.incluido.por)}.` : undefined}
              rodape={ins.aberto ? <Pressable onPress={sair} style={{ alignSelf: "center", padding: 6 }}><Text style={{ fontFamily: F.negrito, fontSize: 12.5, color: M.medio }}>Não vou · sair desta inscrição</Text></Pressable> : null} />
          ) : null}

          {/* meu ingresso */}
          {ins && minha ? (
            <>
              <IngressoGrande codigo={`IECB-INSCRICAO:${minha.id}`} titulo={e.titulo} data={e.data} dataFim={e.dataFim} horario={e.horario} local={e.local}
                rotulo="SEU INGRESSO" pessoas={minha.pessoas.map((p) => (p.eu ? `${p.nome} (você)` : p.nome))}
                rodape={ins.aberto ? (
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    {ins.familiares || perguntas.length ? <Btn style={{ flex: 1 }} pequeno icone={<Pencil size={15} color={M.azul} />} onPress={() => router.push(`/inscrever/${e.id}?editar=1`)}>Alterar</Btn> : null}
                    <Btn style={{ flex: 1 }} pequeno onPress={cancelar}>Cancelar</Btn>
                  </View>
                ) : null} />
              {minha.totalCentavos ? (
                <View style={{ backgroundColor: M.branco, borderRadius: M.rL, padding: 16, gap: 12, ...sombra1 }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                    <View><Text style={{ fontFamily: F.negrito, fontSize: 15, color: M.grafite }}>Pagamento</Text><Text style={{ fontFamily: F.regular, fontSize: 12, color: M.medio }}>Pix copia e cola ou QR Code</Text></View>
                    <Text style={{ fontFamily: F.extra, fontSize: 20, color: M.azul }}>{reais(minha.totalCentavos)}</Text>
                  </View>
                  {!pix ? <Btn tipo="pri" onPress={gerarPix}>Gerar Pix</Btn> : (
                    <View style={{ alignItems: "center", gap: 12 }}>
                      <View style={{ padding: 12, backgroundColor: "#fff", borderRadius: 14, borderWidth: 1, borderColor: M.linha }}><QRCode value={pix} size={190} color="#002A47" backgroundColor="#FFFFFF" ecl="M" /></View>
                      <Btn tipo="pri" icone={copiado ? <CheckCircle2 size={17} color="#fff" /> : <Copy size={17} color="#fff" />} onPress={copiar} style={{ alignSelf: "stretch" }}>{copiado ? "Código copiado" : "Copiar Pix copia e cola"}</Btn>
                    </View>
                  )}
                </View>
              ) : null}
              {respondidas.length ? (
                <View style={{ backgroundColor: M.branco, borderRadius: M.rL, overflow: "hidden", ...sombra1 }}>
                  <Pressable onPress={() => setVerFicha(!verFicha)} style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 16 }}>
                    <Users size={18} color={M.azul} />
                    <Text style={{ flex: 1, fontFamily: F.negrito, fontSize: 14.5, color: M.grafite }}>Fichas enviadas</Text>
                    <ChevronDown size={18} color={M.medio} style={{ transform: [{ rotate: verFicha ? "180deg" : "0deg" }] }} />
                  </Pressable>
                  {verFicha ? (
                    <View style={{ paddingHorizontal: 16, paddingBottom: 16, gap: 8 }}>
                      {respondidas.map((x) => (
                        <Text key={x.k} style={{ fontFamily: F.regular, fontSize: 13, lineHeight: 18, color: M.medio }}><Text style={{ fontFamily: F.semi, color: M.grafite }}>{/[?:]$/.test(x.rot) ? `${x.rot} ` : `${x.rot}: `}</Text>{Array.isArray(x.v) ? x.v.join(", ") : /^\d{4}-\d{2}-\d{2}$/.test(x.v!) ? dataBR(x.v!) : x.rot === "Termo" ? "aceito" : x.v}</Text>
                      ))}
                    </View>
                  ) : null}
                </View>
              ) : null}
            </>
          ) : null}

          {ins && !minha && !ins.incluido && !podeInscrever ? (
            <Aviso texto={ins.restantes === 0 ? "As vagas deste evento acabaram." : "As inscrições deste evento estão fechadas."} />
          ) : null}
        </View>
      </ScrollView>

      {/* botão fixo de inscrição */}
      {podeInscrever ? (
        <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, paddingBottom: Math.max(ins0.bottom, 12) + 4, backgroundColor: c.fundo, borderTopWidth: 1, borderTopColor: "rgba(0,42,71,0.06)", flexDirection: "row", alignItems: "center", gap: 14 }}>
          <View>
            <Text style={{ fontFamily: F.extra, fontSize: 18, color: c.escuro ? c.texto : M.azul }}>{ins!.valorCentavos ? reais(ins!.valorCentavos) : "Gratuito"}</Text>
            <Text style={{ fontFamily: F.regular, fontSize: 11.5, color: M.medio }}>{ins!.valorCentavos ? "por pessoa" : `até ${dataBR(ins!.ate).slice(0, 5)}`}</Text>
          </View>
          <Pressable onPress={() => router.push(`/inscrever/${e.id}`)} accessibilityRole="button"
            style={({ pressed }) => ({ flex: 1, height: 54, borderRadius: 18, overflow: "hidden", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, transform: [{ scale: pressed ? 0.98 : 1 }], ...sombra2 })}>
            <Degrade cores={DEG_PROX} angulo={120} />
            <Text style={{ fontFamily: F.negrito, fontSize: 16, color: "#fff" }}>Inscrever-me</Text><ArrowRight size={18} color="#fff" />
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

function Info({ I, t, s }: { I: typeof Clock; t: string; s?: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: M.ceu, alignItems: "center", justifyContent: "center" }}><I size={18} color={M.azul} /></View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: F.negrito, fontSize: 14, color: M.grafite }}>{t}</Text>
        {s ? <Text style={{ fontFamily: F.regular, fontSize: 12, color: M.medio }}>{s}</Text> : null}
      </View>
    </View>
  );
}

