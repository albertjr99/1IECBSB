/**
 * Escola Bíblica Dominical: a presença do domingo (perto da igreja ou lendo o
 * QR Code da sala), a minha sala com a lição atual, a minha frequência e, para
 * a coordenação, o caminho para a chamada de todas as salas. O professor da
 * sala atualiza a lição por aqui.
 */
import * as Location from "expo-location";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { BookMarked, Check, ChevronRight, ClipboardList, FileText, GraduationCap, MapPin, QrCode } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Pressable, Text, TextInput, View } from "react-native";
import { Btn, Degrade, DEG_PROX, FolhaM, M, Ondas, sombra1 } from "@/componentes/escalas/Pecas";
import { Aviso, Carregando, Tela } from "@/componentes/ui";
import { API } from "@/lib/api";
import { carregarEbd, dataCurtaEbd, horaEbd, presencaPorLocal, presencaPorQr, salvarLicao, type DadosEbd } from "@/lib/ebd";
import { F } from "@/lib/tema";

const VIA = { local: "pela localização", qr: "pelo QR Code", manual: "pela coordenação" } as const;

export default function Ebd() {
  const { c: codigoQr } = useLocalSearchParams<{ c?: string }>();
  const [d, setD] = useState<DadosEbd | null>(null);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [escolher, setEscolher] = useState(false);
  const [licao, setLicao] = useState<{ revista: string; numero: string; titulo: string; texto: string } | null>(null);
  const qrUsado = useRef(false);

  const carregar = useCallback(async () => {
    try { setD(await carregarEbd()); setErro(""); } catch (e) { setErro(e instanceof Error ? e.message : "Erro"); }
  }, []);
  useFocusEffect(useCallback(() => { void carregar(); }, [carregar]));

  // veio de um QR Code (…/ebd?c=…): marca a presença direto
  useEffect(() => {
    if (!codigoQr || qrUsado.current || !d) return;
    qrUsado.current = true;
    if (d.hoje.presenca) return;
    presencaPorQr(String(codigoQr)).then((r) => { Alert.alert("Presença confirmada", `${r.sala} · ${horaEbd(r.em)}`); void carregar(); })
      .catch((e) => Alert.alert("EBD", e instanceof Error ? e.message : "Erro"));
  }, [codigoQr, d, carregar]);

  const pelaLocalizacao = async (salaId?: string) => {
    if (!d) return;
    if (!d.minhaSala && !salaId) { setEscolher(true); return; }
    setOcupado(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== "granted") { Alert.alert("Localização", "Sem a localização, use o QR Code da sala para marcar a presença."); return; }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const r = await presencaPorLocal(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy, salaId);
      Alert.alert("Presença confirmada", `${r.sala} · ${horaEbd(r.em)}`);
      await carregar();
    } catch (e) { Alert.alert("EBD", e instanceof Error ? e.message : "Não foi possível ler a localização."); }
    finally { setOcupado(false); }
  };

  const minha = d?.salas.find((s) => s.id === d.minhaSala) ?? null;
  const souProfessor = !!minha && !!d?.professorDe.includes(minha.id);
  const presencas = d?.historico.filter((h) => h.presente).length ?? 0;

  const salvar = async () => {
    if (!minha || !licao) return;
    setOcupado(true);
    try { await salvarLicao(minha.id, licao); setLicao(null); await carregar(); } catch (e) { Alert.alert("EBD", e instanceof Error ? e.message : "Erro"); } finally { setOcupado(false); }
  };
  const abrirPdf = (url: string) => WebBrowser.openBrowserAsync(url.startsWith("/") ? `${API}${url}` : url, { toolbarColor: M.acao }).catch(() => {});

  return (
    <Tela titulo="Escola Bíblica" voltar atualizar={carregar}>
      {!d ? (erro ? <Aviso texto={erro} acao={carregar} /> : <Carregando />) : (
        <>
          <View style={{ borderRadius: 24, overflow: "hidden", padding: 20, gap: 12 }}>
            <Degrade cores={DEG_PROX} angulo={150} />
            <Ondas opacidade={0.1} />
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <GraduationCap size={15} color="#D9E6EF" />
              <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 2, color: "#D9E6EF" }}>ESCOLA BÍBLICA DOMINICAL</Text>
            </View>
            {d.hoje.presenca ? (
              <>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: "#fff", alignItems: "center", justifyContent: "center" }}><Check size={19} color={M.acao} strokeWidth={3} /></View>
                  <Text style={{ flex: 1, fontFamily: F.negrito, fontSize: 21, lineHeight: 26, color: "#fff" }}>Presença confirmada</Text>
                </View>
                <Text style={{ fontFamily: F.regular, fontSize: 14, color: "#D9E6EF" }}>{d.hoje.presenca.sala} · {horaEbd(d.hoje.presenca.em)} · {VIA[d.hoje.presenca.via]}</Text>
              </>
            ) : d.hoje.aberta ? (
              <>
                <Text style={{ fontFamily: F.negrito, fontSize: 21, lineHeight: 27, color: "#fff" }}>{new Date(`${d.hoje.data}T12:00:00Z`).getUTCDay() === 0 ? "Bom domingo! Marque a sua presença" : "Marque a sua presença na EBD"}</Text>
                <Text style={{ fontFamily: F.regular, fontSize: 13.5, lineHeight: 19, color: "#D9E6EF" }}>Na igreja, toque em “Estou na igreja”. Ou leia o QR Code que está na sua sala.</Text>
                <View style={{ flexDirection: "row", gap: 8, marginTop: 2 }}>
                  <Btn tipo="claro" style={{ flex: 1 }} carregando={ocupado} icone={<MapPin size={16} color={M.noite} />} onPress={() => void pelaLocalizacao()}>Estou na igreja</Btn>
                  <Btn tipo="vidro" style={{ flex: 1 }} icone={<QrCode size={16} color="#fff" />} onPress={() => router.push("/ebd/ler")}>Ler QR Code</Btn>
                </View>
              </>
            ) : (
              <>
                <Text style={{ fontFamily: F.negrito, fontSize: 21, lineHeight: 27, color: "#fff" }}>{d.hoje.domingo ? "Fora do horário da presença" : `A presença abre no dia de aula (${d.hoje.dias})`}</Text>
                <Text style={{ fontFamily: F.regular, fontSize: 13.5, color: "#D9E6EF" }}>{d.hoje.janela ? `No dia de aula, das ${d.hoje.janela.inicio} às ${d.hoje.janela.fim}.` : "Na igreja ou pelo QR Code da sala."}</Text>
              </>
            )}
          </View>

          {/* minha sala e a lição atual */}
          <View style={{ backgroundColor: M.branco, borderRadius: M.rL, padding: 16, gap: 12, ...sombra1 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: M.nevoa, alignItems: "center", justifyContent: "center" }}><GraduationCap size={19} color={M.azul} /></View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: F.negrito, fontSize: 11, letterSpacing: 1.4, color: M.medio }}>MINHA SALA</Text>
                <Text style={{ fontFamily: F.negrito, fontSize: 17, color: M.grafite }}>{minha?.nome ?? "Ainda sem sala"}</Text>
              </View>
              {!minha ? <Btn pequeno onPress={() => setEscolher(true)}>Escolher</Btn> : null}
            </View>
            {minha?.licao ? (
              <View style={{ backgroundColor: M.nevoa, borderRadius: M.r, padding: 14, gap: 4 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <BookMarked size={13} color={M.azul} />
                  <Text style={{ flex: 1, fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 1.4, color: M.azul }} numberOfLines={1}>{(minha.licao.revista || "LIÇÃO ATUAL").toUpperCase()}</Text>
                </View>
                <Text style={{ fontFamily: F.negrito, fontSize: 16, lineHeight: 22, color: M.grafite }}>{minha.licao.numero ? `Lição ${minha.licao.numero} · ` : ""}{minha.licao.titulo}</Text>
                {minha.licao.texto ? <Text style={{ fontFamily: F.regular, fontSize: 13.5, color: M.medio }}>{minha.licao.texto}</Text> : null}
                {minha.licao.pdf ? (
                  <Pressable onPress={() => abrirPdf(minha.licao!.pdf)} accessibilityRole="link" style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6, alignSelf: "flex-start" }}>
                    <FileText size={15} color={M.azul} /><Text style={{ fontFamily: F.negrito, fontSize: 13.5, color: M.azul, textDecorationLine: "underline" }}>Abrir a revista (PDF)</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : minha ? <Text style={{ fontFamily: F.regular, fontSize: 13.5, color: M.medio }}>A lição atual aparece aqui quando o professor ou a coordenação definir.</Text> : null}
            {souProfessor ? <Btn icone={<BookMarked size={15} color={M.azul} />} onPress={() => setLicao({ revista: minha!.licao?.revista ?? "", numero: minha!.licao?.numero ?? "", titulo: minha!.licao?.titulo ?? "", texto: minha!.licao?.texto ?? "" })}>Atualizar a lição da sala</Btn> : null}
          </View>

          {/* minha frequência */}
          <View style={{ backgroundColor: M.branco, borderRadius: M.rL, padding: 16, gap: 12, ...sombra1 }}>
            <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }}>
              <Text style={{ fontFamily: F.negrito, fontSize: 15, color: M.grafite }}>Minha frequência</Text>
              <Text style={{ fontFamily: F.semi, fontSize: 12.5, color: M.medio }}>{presencas} de {d.historico.length} aulas</Text>
            </View>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              {d.historico.map((h) => (
                <View key={h.data} style={{ alignItems: "center", gap: 5 }}>
                  <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: h.presente ? M.acao : M.nevoa, borderWidth: h.presente ? 0 : 1.5, borderColor: M.linha, alignItems: "center", justifyContent: "center" }}>
                    {h.presente ? <Check size={11} color="#fff" strokeWidth={3} /> : null}
                  </View>
                  <Text style={{ fontFamily: F.regular, fontSize: 9, color: M.medio }}>{dataCurtaEbd(h.data).slice(0, 5)}</Text>
                </View>
              ))}
            </View>
          </View>

          {d.coordena ? (
            <Pressable onPress={() => router.push("/ebd/chamada")} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, padding: 16, borderRadius: M.rL, backgroundColor: M.branco, opacity: pressed ? 0.85 : 1, ...sombra1 })}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: M.nevoa, alignItems: "center", justifyContent: "center" }}><ClipboardList size={18} color={M.azul} /></View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: F.negrito, fontSize: 14.5, color: M.grafite }}>Chamada das salas</Text>
                <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: M.medio }}>Quem veio em cada sala e presença manual</Text>
              </View>
              <ChevronRight size={18} color={M.medio} />
            </Pressable>
          ) : null}
        </>
      )}

      {escolher && d ? (
        <FolhaM titulo="Qual é a sua sala?" sub={d.sugerida ? "Pela sua idade, sugerimos a sala marcada. A coordenação pode ajustar depois." : "A coordenação pode ajustar depois."} aoFechar={() => setEscolher(false)}>
          <View style={{ gap: 8 }}>
            {d.salas.map((s) => (
              <Pressable key={s.id} accessibilityRole="button" onPress={() => { setEscolher(false); if (d.hoje.aberta) void pelaLocalizacao(s.id); else Alert.alert("EBD", "A sua sala fica definida na primeira presença, no dia de aula."); }}
                style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 16, borderWidth: 1.5, borderColor: s.id === d.sugerida ? M.azul : M.linha, backgroundColor: pressed ? M.nevoa : s.id === d.sugerida ? M.nevoa : M.branco })}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: F.negrito, fontSize: 15, color: M.grafite }}>{s.nome}</Text>
                  {s.faixa ? <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: M.medio }}>{s.faixa}</Text> : null}
                </View>
                {s.id === d.sugerida ? <Text style={{ fontFamily: F.negrito, fontSize: 11, color: M.azul }}>SUGERIDA</Text> : null}
              </Pressable>
            ))}
          </View>
        </FolhaM>
      ) : null}

      {licao ? (
        <FolhaM titulo="Lição da sala" sub={minha?.nome} aoFechar={() => setLicao(null)}>
          {([["revista", "Revista do trimestre"], ["numero", "Lição nº"], ["titulo", "Título da lição"], ["texto", "Texto bíblico (opcional)"]] as const).map(([k, r]) => (
            <TextInput key={k} value={licao[k]} onChangeText={(t) => setLicao((x) => (x ? { ...x, [k]: t } : x))} placeholder={r} placeholderTextColor={M.medio} keyboardType={k === "numero" ? "number-pad" : "default"}
              style={{ borderWidth: 1.5, borderColor: M.linha, borderRadius: 14, padding: 12, fontFamily: F.regular, fontSize: 15, color: M.grafite }} />
          ))}
          <Btn tipo="pri" carregando={ocupado} desativado={!licao.titulo.trim()} onPress={() => void salvar()}>Salvar a lição</Btn>
        </FolhaM>
      ) : null}
    </Tela>
  );
}
