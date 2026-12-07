/**
 * Plantão do culto, copiando o protótipo "Escalas IECB": cartão em degradê com
 * o anel de confirmados, as pendências com um toque para avisar os líderes,
 * os ministérios do dia (faixa na cor de cada um) e a escala como sai no boletim.
 */
import { router, useFocusEffect } from "expo-router";
import { AlertTriangle, Check, ChevronRight, Clock, X } from "lucide-react-native";
import { useCallback, useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import * as Haptics from "expo-haptics";
import { Aviso, Carregando, Tela } from "@/componentes/ui";
import { IconeMinisterio } from "@/componentes/IconeMinisterio";
import { horaBR } from "@/componentes/MinhasEscalas";
import { CLARA as PAPEL, NOITE_FIXA, CEU, Av, Btn, DEG_HOJE, Degrade, M, Ondas, gc, sombra1, sombra2 } from "@/componentes/escalas/Pecas";
import { avisarLideresPlantao, carregarPlantao, type Plantao } from "@/lib/escalas";
import { F, useTema } from "@/lib/tema";
import { dataComDia, nomeCurto, primeiroNome } from "@/lib/util";

function Anel({ ok, total }: { ok: number; total: number }) {
  const r = 38, l = 2 * Math.PI * r, p = total ? ok / total : 0;
  return (
    <View style={{ width: 92, height: 92, alignItems: "center", justifyContent: "center" }}>
      <Svg width={92} height={92} style={{ position: "absolute", transform: [{ rotate: "-90deg" }] }}>
        <Circle cx={46} cy={46} r={r} stroke="rgba(255,255,255,0.14)" strokeWidth={9} fill="none" />
        <Circle cx={46} cy={46} r={r} stroke="#7FD3A6" strokeWidth={9} strokeLinecap="round" fill="none" strokeDasharray={`${l * p} ${l}`} />
      </Svg>
      <Text style={{ fontFamily: F.extra, fontSize: 24, color: "#fff" }}>{ok}</Text>
      <Text style={{ fontFamily: F.semi, fontSize: 10, color: CEU, marginTop: -2 }}>de {total}</Text>
    </View>
  );
}

function Estado({ r }: { r?: string }) {
  const [bg, cor, I] = r === "confirmado" ? [M.okBg, M.ok, Check] : r === "recusado" ? [M.naoBg, M.nao, X] : [M.pendBg, M.pend, Clock];
  return <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: bg, alignItems: "center", justifyContent: "center" }}><I size={14} color={cor} strokeWidth={2.6} /></View>;
}

export default function TelaPlantao() {
  useTema(); // redesenha quando o tema muda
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
  // o que sai no boletim: quem está escalado (menos quem recusou)
  const boletim = d.grupos.flatMap((g) => g.pessoas.filter((p) => p.membroId && p.resposta !== "recusado").map((p) => [p.funcao, nomeCurto(p.nome ?? ""), g.ministerio, p.resposta !== "confirmado"] as const));

  return (
    <Tela voltar titulo="Plantão" atualizar={carregar}>
      <View style={{ borderRadius: M.rXl, padding: 22, overflow: "hidden", flexDirection: "row", alignItems: "center", gap: 16, backgroundColor: NOITE_FIXA, ...sombra2 }}>
        <Degrade cores={DEG_HOJE} angulo={140} raio={M.rXl} />
        <Ondas />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 1.8, textTransform: "uppercase", color: CEU }}>{d.ehHoje ? "Hoje · oficial de plantão" : "Próximo culto · plantão"}</Text>
          <Text style={{ fontFamily: F.negrito, fontSize: 22, lineHeight: 26, letterSpacing: -0.4, color: "#fff" }}>{dataComDia(d.dia)}{culto ? ` · ${horaBR(culto.inicio)}` : ""}</Text>
          <Text numberOfLines={2} style={{ fontFamily: F.regular, fontSize: 13, color: CEU }}>{[...new Set(d.cultos.map((x) => x.titulo))].join(" · ") || "Nenhuma escala publicada"}</Text>
        </View>
        <Anel ok={d.confirmados} total={d.total} />
      </View>

      {pend.length ? (
        <View style={{ backgroundColor: M.branco, borderRadius: M.rL, padding: 16, gap: 12, ...sombra1 }}>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: M.pendBg, alignItems: "center", justifyContent: "center" }}><AlertTriangle size={19} color={M.pend} /></View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.negrito, fontSize: 14.5, color: M.grafite }}>{pend.length} pendência{pend.length > 1 ? "s" : ""} {d.ehHoje ? "para hoje" : "neste culto"}</Text>
              <Text style={{ fontFamily: F.regular, fontSize: 12.5, lineHeight: 18, color: M.medio }}>{pend.slice(0, 6).map((p) => `${p.funcao}: ${p.membroId ? `${primeiroNome(p.nome ?? "")} ${p.resposta === "recusado" ? "recusou" : "ainda não respondeu"}` : "vaga vazia"}`).join(" · ")}{pend.length > 6 ? ` · e mais ${pend.length - 6}` : ""}</Text>
            </View>
          </View>
          <Btn tipo={avisadoHaPouco ? "pad" : "pri"} desativado={!!avisadoHaPouco} carregando={avisando} onPress={avisar}>{avisadoHaPouco ? "Líderes avisados" : "Avisar os líderes"}</Btn>
        </View>
      ) : d.total ? (
        <View style={{ backgroundColor: M.branco, borderRadius: M.rL, padding: 16, flexDirection: "row", alignItems: "center", gap: 12, ...sombra1 }}>
          <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: M.okBg, alignItems: "center", justifyContent: "center" }}><Check size={19} color={M.ok} /></View>
          <Text style={{ fontFamily: F.negrito, fontSize: 14.5, color: M.grafite }}>Todos confirmaram. Bom culto!</Text>
        </View>
      ) : null}

      {d.grupos.map((g) => {
        const ok = g.pessoas.filter((p) => p.membroId && p.resposta === "confirmado").length;
        const cheio = ok === g.pessoas.length;
        const cor = gc(g.ministerio);
        return (
          <View key={g.escalaId} style={{ backgroundColor: M.branco, borderRadius: M.rL, overflow: "hidden", ...sombra1 }}>
            <View style={{ height: 4, backgroundColor: cor.g }} />
            <Pressable onPress={() => router.push(`/escala/${g.escalaId}`)} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8 }}>
              <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: cor.bg, alignItems: "center", justifyContent: "center" }}><IconeMinisterio chave={g.icone} size={16} color={cor.g} /></View>
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={{ fontFamily: F.negrito, fontSize: 14.5, color: M.grafite }}>{g.ministerio}</Text>
                <Text numberOfLines={1} style={{ fontFamily: F.regular, fontSize: 11.5, color: M.medio }}>{g.titulo} · {horaBR(g.inicio)}</Text>
              </View>
              <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: cheio ? M.okBg : M.nevoa }}><Text style={{ fontFamily: F.negrito, fontSize: 11.5, color: cheio ? M.ok : M.medio }}>{ok}/{g.pessoas.length}</Text></View>
              <ChevronRight size={16} color={M.medio} />
            </Pressable>
            {g.pessoas.map((p) => (
              <View key={p.vagaId} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 8, borderTopWidth: 1, borderTopColor: M.linha }}>
                {p.membroId ? <Av id={p.membroId} nome={p.nome ?? ""} foto={p.foto} tam={32} /> : <View style={{ width: 32, height: 32, borderRadius: 16, borderWidth: 1.5, borderStyle: "dashed", borderColor: M.tracejado }} />}
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={{ fontFamily: F.semi, fontSize: 13.5, color: p.membroId ? M.grafite : M.medio }}>{p.membroId ? nomeCurto(p.nome ?? "") : "Vaga vazia"}</Text>
                  <Text numberOfLines={1} style={{ fontFamily: F.regular, fontSize: 11.5, color: M.medio }}>{p.funcao}</Text>
                </View>
                {p.membroId ? <Estado r={p.resposta} /> : null}
              </View>
            ))}
          </View>
        );
      })}

      {boletim.length ? (
        <View style={{ gap: 10 }}>
          <Text style={{ fontFamily: F.negrito, fontSize: 15, color: M.noite, marginHorizontal: 4 }}>Como sai no boletim</Text>
          <View style={{ backgroundColor: "#FFFFFF", borderRadius: 6, padding: 16, gap: 6, transform: [{ rotate: "-0.6deg" }], ...sombra2 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", borderBottomWidth: 2, borderBottomColor: PAPEL.azul, paddingBottom: 6, marginBottom: 4 }}>
              <Text style={{ fontFamily: F.negrito, fontSize: 10.5, color: PAPEL.azul }}>Boletim Dominical</Text>
              <Text style={{ fontFamily: F.medio, fontSize: 10, color: PAPEL.medio }}>{dataComDia(d.dia)}</Text>
            </View>
            <View style={{ backgroundColor: PAPEL.azul, paddingHorizontal: 8, paddingVertical: 4, alignSelf: "flex-start" }}><Text style={{ fontFamily: F.negrito, fontSize: 9, letterSpacing: 1.4, textTransform: "uppercase", color: "#fff" }}>Escala de serviços e dons</Text></View>
            {boletim.map(([f, n, mi, falta], i) => (
              <View key={i} style={{ flexDirection: "row", gap: 10, paddingVertical: 3, paddingHorizontal: 6, backgroundColor: falta ? "#FFF7D6" : i % 2 ? PAPEL.nevoa : "transparent" }}>
                <Text style={{ flex: 1, fontFamily: F.semi, fontSize: 11.5, color: PAPEL.azul }} numberOfLines={1}>{f} <Text style={{ fontFamily: F.regular, color: PAPEL.medio }}>({mi})</Text></Text>
                <Text style={{ fontFamily: F.regular, fontSize: 11.5, color: PAPEL.grafite }} numberOfLines={1}>{n}</Text>
              </View>
            ))}
          </View>
          <Text style={{ fontFamily: F.regular, fontSize: 12, lineHeight: 17, color: M.medio, marginHorizontal: 4 }}>Em amarelo, quem ainda não confirmou. A secretaria monta a página de escalas do boletim com estes nomes.</Text>
        </View>
      ) : null}
    </Tela>
  );
}
