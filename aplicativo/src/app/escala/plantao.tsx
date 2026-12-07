/**
 * Plantão do culto (protótipo "Escalas IECB"): todos os ministérios do dia,
 * quem já confirmou, as pendências com um toque para avisar os líderes e a
 * escala como sai no boletim.
 */
import { router, useFocusEffect } from "expo-router";
import { AlertTriangle, ChevronRight } from "lucide-react-native";
import { useCallback, useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import * as Haptics from "expo-haptics";
import { Aviso, Botao, Cartao, Carregando, T, Tela } from "@/componentes/ui";
import { FotoPessoa } from "@/componentes/Pessoa";
import { StatusIcone } from "@/componentes/EscalaUI";
import { IconeMinisterio } from "@/componentes/IconeMinisterio";
import { horaBR } from "@/componentes/MinhasEscalas";
import { Ondas } from "@/componentes/escalas/Pecas";
import { avisarLideresPlantao, carregarPlantao, type Plantao } from "@/lib/escalas";
import { AZUL, F, NOITE, VERMELHO, useTema } from "@/lib/tema";
import { dataComDia, nomeCurto, primeiroNome } from "@/lib/util";

function Anel({ ok, total }: { ok: number; total: number }) {
  const r = 38, l = 2 * Math.PI * r, p = total ? ok / total : 0;
  return (
    <View style={{ width: 92, height: 92, alignItems: "center", justifyContent: "center" }}>
      <Svg width={92} height={92} style={{ position: "absolute", transform: [{ rotate: "-90deg" }] }}>
        <Circle cx={46} cy={46} r={r} stroke="#FFFFFF24" strokeWidth={9} fill="none" />
        <Circle cx={46} cy={46} r={r} stroke="#FFFFFF" strokeWidth={9} fill="none" strokeDasharray={`${l * p} ${l}`} />
      </Svg>
      <Text style={{ fontFamily: F.extra, fontSize: 22, color: "#fff" }}>{ok}</Text>
    </View>
  );
}

export default function TelaPlantao() {
  const { c } = useTema();
  const [d, setD] = useState<Plantao | null>(null);
  const [erro, setErro] = useState("");
  const [avisando, setAvisando] = useState(false);
  const [agora, setAgora] = useState(() => Date.now());
  const carregar = useCallback(() => carregarPlantao().then((r) => { setD(r); setErro(""); setAgora(Date.now()); }).catch((x) => setErro(x instanceof Error ? x.message : "Erro")), []);
  useFocusEffect(useCallback(() => { carregar(); const t = setInterval(carregar, 60_000); return () => clearInterval(t); }, [carregar]));
  if (!d) return <Tela voltar titulo="Plantão">{erro ? <Aviso texto={erro} acao={carregar} /> : <Carregando />}</Tela>;

  const pend = d.grupos.flatMap((g) => g.pessoas.filter((p) => !p.membroId || p.resposta !== "confirmado").map((p) => ({ ...p, ministerio: g.ministerio })));
  const avisadoHaPouco = d.avisadoEm && agora - new Date(d.avisadoEm).getTime() < 60 * 60_000;
  const culto = d.cultos[0];
  const avisar = async () => {
    setAvisando(true);
    try {
      const r = await avisarLideresPlantao();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      await carregar();
      Alert.alert("Líderes avisados", r.lideres ? `${r.lideres} líder${r.lideres > 1 ? "es" : ""} receberam o aviso no celular.` : "Os ministérios com pendência não têm outro líder para avisar.");
    } catch (x) { Alert.alert("Plantão", x instanceof Error ? x.message : "Erro"); } finally { setAvisando(false); }
  };
  // o que sai no boletim: a primeira pessoa confirmada de cada função
  const boletim = d.grupos.flatMap((g) => g.pessoas.filter((p) => p.membroId && p.resposta !== "recusado").map((p) => [p.funcao, nomeCurto(p.nome ?? ""), g.ministerio] as const));

  return (
    <Tela voltar titulo="Plantão" atualizar={carregar}>
      <View style={{ backgroundColor: NOITE, padding: 20, overflow: "hidden", flexDirection: "row", alignItems: "center", gap: 16 }}>
        <Ondas />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 1.8, textTransform: "uppercase", color: "#D9E6EF" }}>{d.ehHoje ? "Hoje · oficial de plantão" : "Próximo culto · plantão"}</Text>
          <Text style={{ fontFamily: F.negrito, fontSize: 21, lineHeight: 25, letterSpacing: -0.3, color: "#fff" }}>{dataComDia(d.dia)}{culto ? ` · ${horaBR(culto.inicio)}` : ""}</Text>
          <T s={13} cor="#D9E6EF" linhas={2}>{[...new Set(d.cultos.map((x) => x.titulo))].join(" · ") || "Nenhuma escala publicada"}</T>
        </View>
        <View style={{ alignItems: "center", gap: 4 }}>
          <Anel ok={d.confirmados} total={d.total} />
          <T s={11.5} cor="#D9E6EF">de {d.total} confirmados</T>
        </View>
      </View>

      {pend.length ? (
        <Cartao style={{ padding: 16, gap: 12, borderLeftWidth: 3, borderLeftColor: VERMELHO }}>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <View style={{ width: 40, height: 40, backgroundColor: c.realce, alignItems: "center", justifyContent: "center" }}><AlertTriangle size={19} color={VERMELHO} /></View>
            <View style={{ flex: 1 }}>
              <T s={14.5} f={F.negrito}>{pend.length} pendência{pend.length > 1 ? "s" : ""} {d.ehHoje ? "para hoje" : "neste culto"}</T>
              <T s={12.5} cor={c.suave}>{pend.slice(0, 6).map((p) => `${p.funcao}: ${p.membroId ? `${primeiroNome(p.nome ?? "")} ${p.resposta === "recusado" ? "recusou" : "ainda não respondeu"}` : "vaga vazia"}`).join(" · ")}{pend.length > 6 ? ` · e mais ${pend.length - 6}` : ""}</T>
            </View>
          </View>
          <Botao tipo={avisadoHaPouco ? "sec" : "pri"} desativado={!!avisadoHaPouco} carregando={avisando} onPress={avisar}>{avisadoHaPouco ? "Líderes avisados" : "Avisar os líderes"}</Botao>
        </Cartao>
      ) : d.total ? (
        <Cartao style={{ padding: 16, borderLeftWidth: 3, borderLeftColor: AZUL }}><T s={14.5} f={F.semi}>Todos confirmaram. Bom culto!</T></Cartao>
      ) : null}

      {d.grupos.map((g) => {
        const ok = g.pessoas.filter((p) => p.membroId && p.resposta === "confirmado").length;
        const cheio = ok === g.pessoas.length;
        return (
          <Cartao key={g.escalaId} style={{ padding: 0, borderTopWidth: 3, borderTopColor: cheio ? AZUL : c.borda }}>
            <Pressable onPress={() => router.push(`/escala/${g.escalaId}`)} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8 }}>
              <IconeMinisterio chave={g.icone} size={17} color={c.azul} />
              <View style={{ flex: 1 }}>
                <T s={14.5} f={F.negrito} linhas={1}>{g.ministerio}</T>
                <T s={11.5} cor={c.suave} linhas={1}>{g.titulo} · {horaBR(g.inicio)}</T>
              </View>
              <View style={{ paddingHorizontal: 8, height: 24, justifyContent: "center", backgroundColor: cheio ? AZUL : c.realce }}><Text style={{ fontFamily: F.negrito, fontSize: 11.5, color: cheio ? "#fff" : c.azul }}>{ok}/{g.pessoas.length}</Text></View>
              <ChevronRight size={16} color={c.suave} />
            </Pressable>
            {g.pessoas.map((p) => (
              <View key={p.vagaId} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 8, borderTopWidth: 1, borderTopColor: c.fundo }}>
                {p.membroId ? <FotoPessoa id={p.membroId} nome={p.nome ?? ""} foto={p.foto} tam={32} /> : <View style={{ width: 32, height: 32, borderRadius: 16, borderWidth: 1.5, borderStyle: "dashed", borderColor: c.borda }} />}
                <View style={{ flex: 1 }}>
                  <T s={13.5} f={F.semi} cor={p.membroId ? c.texto : c.suave} linhas={1}>{p.membroId ? nomeCurto(p.nome ?? "") : "Vaga vazia"}</T>
                  <T s={11.5} cor={c.suave} linhas={1}>{p.funcao}</T>
                </View>
                {p.membroId ? <StatusIcone r={p.resposta} tam={22} /> : null}
              </View>
            ))}
          </Cartao>
        );
      })}

      {boletim.length ? (
        <View style={{ gap: 8 }}>
          <T s={11} f={F.negrito} cor={c.suave} style={{ letterSpacing: 1.5, textTransform: "uppercase" }}>Como sai no boletim</T>
          <View style={{ backgroundColor: "#FFFFFF", padding: 14, gap: 6, borderWidth: 1, borderColor: c.borda }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", borderBottomWidth: 1.5, borderBottomColor: AZUL, paddingBottom: 6 }}>
              <Text style={{ fontFamily: F.negrito, fontSize: 10, color: AZUL }}>Boletim Dominical</Text>
              <Text style={{ fontFamily: F.medio, fontSize: 10, color: "#4E7189" }}>{dataComDia(d.dia)}</Text>
            </View>
            <View style={{ backgroundColor: AZUL, paddingHorizontal: 7, paddingVertical: 4, alignSelf: "flex-start" }}><Text style={{ fontFamily: F.negrito, fontSize: 9, letterSpacing: 1.4, textTransform: "uppercase", color: "#fff" }}>Escala de serviços e dons</Text></View>
            {boletim.map(([f, n, mi], i) => (
              <View key={i} style={{ flexDirection: "row", gap: 10, paddingVertical: 3, paddingHorizontal: 6, backgroundColor: i % 2 ? "#F3F6F9" : "transparent" }}>
                <Text style={{ flex: 1, fontFamily: F.semi, fontSize: 11.5, color: AZUL }} numberOfLines={1}>{f} <Text style={{ fontFamily: F.regular, color: "#4E7189" }}>({mi})</Text></Text>
                <Text style={{ fontFamily: F.regular, fontSize: 11.5, color: "#1D2B36" }} numberOfLines={1}>{n}</Text>
              </View>
            ))}
          </View>
          <T s={12} cor={c.suave}>A secretaria monta a página de escalas do boletim com estes nomes.</T>
        </View>
      ) : null}
    </Tela>
  );
}
