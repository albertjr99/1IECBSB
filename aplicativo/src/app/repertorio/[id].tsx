/**
 * Música do repertório: cifra com troca de tom (os acordes continuam alinhados
 * sobre a letra), tamanho da letra, áudios para ouvir dentro do app e o PDF.
 * A cifra fica guardada no aparelho depois da primeira vez.
 */
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useKeepAwake } from "expo-keep-awake";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { ChevronLeft, ChevronRight, ExternalLink, FileText, History, Minus, Pause, Pencil, PencilLine, Play, Plus, RotateCcw, Trash2 } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, Animated, Linking, PanResponder, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { Aviso, Carregando, Tela } from "@/componentes/ui";
import { carregarCifra, excluirMusica, listaGuardada, type CifraRep, type MusicaRepLista, type SeqRep } from "@/lib/repertorio";
import { ajustarRico, linhaDeAcordes, linhasDe, semCabecalhoRico, semitons, tomMais, transporRico, type EstiloRep, type LinhaRica } from "@/lib/repertorio-regras";
import { AZUL, F, RAIO, useTema } from "@/lib/tema";

const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "ui-monospace, Menlo, Consolas, 'Courier New', monospace" });
const TONS = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];

function clarear(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const mix = (v: number) => Math.round(v + (255 - v) * 0.45);
  return `rgb(${mix((n >> 16) & 255)}, ${mix((n >> 8) & 255)}, ${mix(n & 255)})`;
}

function tempo(s: number) { const m = Math.floor(s / 60); return `${m}:${String(Math.floor(s % 60)).padStart(2, "0")}`; }

export default function MusicaRepertorio() {
  useKeepAwake();
  const { c } = useTema();
  const p = useLocalSearchParams<{ id: string; tom?: string; seq?: string }>();
  // músicas da escala, na ordem do ministro: arrasta para o lado para trocar
  const seq = useMemo<SeqRep>(() => { try { const v = JSON.parse(p.seq ?? "[]") as SeqRep; return Array.isArray(v) ? v.filter((x) => x && typeof x.i === "string") : []; } catch { return []; } }, [p.seq]);
  const [id, setId] = useState(p.id);
  const pos = seq.findIndex((x) => x.i === id);
  const [info, setInfo] = useState<MusicaRepLista | null>(null);
  const [cifra, setCifra] = useState<CifraRep | null>(null);
  const [erro, setErro] = useState("");
  const [tom, setTom] = useState<string | undefined>(p.tom || undefined);
  /** null = automático (o maior tamanho em que a cifra cabe na tela) */
  const [letraEscolhida, setLetraEscolhida] = useState<number | null>(null);
  const [largura, setLargura] = useState(0);
  const [proporcao, setProporcao] = useState(0.6); // largura de um caractere ÷ tamanho da letra
  const [barra, setBarra] = useState(280);

  // abre a guardada na hora e confere no servidor se alguém corrigiu a cifra
  const versao = useRef(0);
  const abrirCifra = useCallback((alvo: string) => {
    const v = ++versao.current;
    listaGuardada().then((l) => { if (v === versao.current) setInfo(l?.musicas.find((m) => m.id === alvo) ?? null); });
    carregarCifra(alvo).then((r) => { if (v !== versao.current) return; setCifra(r); setTom((t) => t ?? r.tom); }).catch((e) => { if (v === versao.current) setErro(e instanceof Error ? e.message : "Erro"); });
    carregarCifra(alvo, false).then((r) => { if (v !== versao.current) return; setCifra((c0) => (c0?.texto === r.texto && c0?.corrigida?.em === r.corrigida?.em ? c0 : r)); setTom((t) => t ?? r.tom); setErro(""); }).catch(() => {});
  }, []);
  useFocusEffect(useCallback(() => { abrirCifra(id); }, [id, abrirCifra]));

  // trocar de música (seta ou arrastar): desliza a cifra para o lado
  const [deslize] = useState(() => new Animated.Value(0));
  const ir = useCallback((passo: number) => {
    const alvo = seq[pos + passo];
    if (!alvo) return;
    Animated.timing(deslize, { toValue: -passo, duration: 140, useNativeDriver: true }).start(() => {
      setCifra(null); setInfo(null); setErro(""); setLetraEscolhida(null);
      setTom(alvo.t || undefined); setId(alvo.i);
      deslize.setValue(passo);
      Animated.timing(deslize, { toValue: 0, duration: 180, useNativeDriver: true }).start();
    });
  }, [seq, pos, deslize]);
  const irRef = useRef(ir);
  useEffect(() => { irRef.current = ir; }, [ir]);
  // eslint-disable-next-line react-hooks/refs -- o ref só é lido quando o dedo solta (fora da renderização)
  const [arrastar] = useState(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 24 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
    onPanResponderRelease: (_, g) => { if (g.dx < -70 || g.vx < -0.6) irRef.current(1); else if (g.dx > 70 || g.vx > 0.6) irRef.current(-1); },
    onPanResponderTerminationRequest: () => true,
  }));

  const original = cifra?.tom ?? info?.tom;
  const menor = /m$/.test(original ?? "");
  const d = semitons(original, tom);
  const bruto = useMemo<LinhaRica[]>(() => (cifra?.texto ? transporRico(semCabecalhoRico(linhasDe({ texto: cifra.texto, cores: cifra.cores }), cifra.titulo, cifra.artista), d, tom) : []), [cifra, d, tom]);
  // enquadra: escolhe a letra que faz a maior linha caber; se ficar pequena demais, quebra as linhas
  const colunasEm = (tam: number) => (largura ? Math.floor(largura / (proporcao * tam)) : 999);
  const maior = useMemo(() => bruto.reduce((m, l) => Math.max(m, l.t.trimEnd().length), 0), [bruto]);
  const auto = largura ? Math.max(13, Math.min(17, Math.floor((largura / (proporcao * Math.max(maior, 1))) * 10) / 10)) : 14;
  const letra = letraEscolhida ?? auto;
  const linhas = useMemo(() => ajustarRico(bruto, colunasEm(letra)), [bruto, letra, largura, proporcao]); // eslint-disable-line react-hooks/exhaustive-deps
  const texto = linhas.length > 0;
  const paleta = cifra?.paleta;
  /** cores do Word original; no modo escuro ficam mais claras para dar leitura */
  const estiloDe = (k: string, acorde: boolean): { color: string; fontWeight: "400" | "700" } => {
    if (!paleta) return { color: acorde ? c.azul : c.texto, fontWeight: acorde ? "700" : "400" };
    const p: EstiloRep | undefined = paleta[k.charCodeAt(0) - 48];
    return { color: p?.c ? (c.escuro ? clarear(p.c) : p.c) : c.texto, fontWeight: p?.b ? "700" : "400" };
  };
  const zoom = (passo: number) => setLetraEscolhida(Math.max(11, Math.min(26, Math.round((letra + passo) * 2) / 2)));

  // áudio: um tocador só, troca a faixa
  const player = useAudioPlayer(null, { updateInterval: 500 });
  const st = useAudioPlayerStatus(player);
  const [faixa, setFaixa] = useState<string | null>(null);
  useEffect(() => { setAudioModeAsync({ playsInSilentMode: true }).catch(() => {}); }, []);
  const tocar = (url: string) => {
    if (faixa === url) { if (st.playing) player.pause(); else player.play(); return; }
    setFaixa(url); player.replace({ uri: url }); player.play();
  };

  const mudarTom = (passo: number) => { if (original) setTom(tomMais(tom ?? original, passo)); };
  const titulo = cifra?.titulo ?? info?.titulo ?? "Música";
  const audios = info?.audios ?? [];
  const pdf = cifra?.pdf ?? info?.pdf;

  const apagar = () => Alert.alert("Tirar do repertório", `Tirar "${titulo}" do repertório?`, [
    { text: "Cancelar", style: "cancel" },
    { text: "Tirar", style: "destructive", onPress: async () => { try { await excluirMusica(id); router.back(); } catch (e) { Alert.alert("Repertório", e instanceof Error ? e.message : "Erro"); } } },
  ]);

  const botaoRedondo = (onPress: () => void, filho: React.ReactNode, rotulo: string, desativado?: boolean) => (
    <Pressable onPress={onPress} disabled={desativado} accessibilityLabel={rotulo} hitSlop={6}
      style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, backgroundColor: c.realce, alignItems: "center", justifyContent: "center", opacity: desativado ? 0.4 : 1, transform: [{ scale: pressed ? 0.92 : 1 }] })}>{filho}</Pressable>
  );

  return (
    <Tela titulo="Cifra" voltar direita={info?.podeEditar ? (
      <View style={{ flexDirection: "row", gap: 2 }}>
        <Pressable hitSlop={8} onPress={() => router.push(`/repertorio/nova?id=${id}`)} accessibilityLabel="Editar música" style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center" }}><Pencil size={19} color={c.azul} /></Pressable>
        <Pressable hitSlop={8} onPress={apagar} accessibilityLabel="Tirar do repertório" style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center" }}><Trash2 size={19} color={c.suave} /></Pressable>
      </View>
    ) : undefined}>
      {pos >= 0 && seq.length > 1 ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: c.sup, borderWidth: 1, borderColor: c.borda, borderRadius: 999, padding: 4 }}>
          <Pressable onPress={() => ir(-1)} disabled={pos === 0} accessibilityLabel={seq[pos - 1] ? `Música anterior: ${seq[pos - 1]!.n}` : "Primeira música"} style={{ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: c.realce, opacity: pos === 0 ? 0.35 : 1 }}><ChevronLeft size={20} color={c.azul} /></Pressable>
          <View style={{ flex: 1, alignItems: "center" }}>
            <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 1.4, color: c.suave, textTransform: "uppercase" }}>Música {pos + 1} de {seq.length}</Text>
            <Text numberOfLines={1} style={{ fontFamily: F.semi, fontSize: 12.5, color: c.texto }}>{seq[pos + 1] ? `Próxima: ${seq[pos + 1]!.n}` : "Última da escala"}</Text>
          </View>
          <Pressable onPress={() => ir(1)} disabled={pos === seq.length - 1} accessibilityLabel={seq[pos + 1] ? `Próxima música: ${seq[pos + 1]!.n}` : "Última música"} style={{ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: c.realce, opacity: pos === seq.length - 1 ? 0.35 : 1 }}><ChevronRight size={20} color={c.azul} /></Pressable>
        </View>
      ) : null}

      <Animated.View {...(seq.length > 1 ? arrastar.panHandlers : {})} style={{ gap: 16, opacity: deslize.interpolate({ inputRange: [-1, 0, 1], outputRange: [0, 1, 0] }), transform: [{ translateX: deslize.interpolate({ inputRange: [-1, 1], outputRange: [-90, 90] }) }] }}>
      {/* cabeçalho */}
      <View style={{ gap: 4 }}>
        <Text style={{ fontFamily: F.extra, fontSize: 24, letterSpacing: -0.3, color: c.escuro ? c.texto : AZUL }}>{titulo}</Text>
        {cifra?.artista || info?.artista ? <Text style={{ fontFamily: F.semi, fontSize: 14, color: c.suave }}>{cifra?.artista ?? info?.artista}</Text> : null}
        {pdf ? (
          <Pressable onPress={() => Linking.openURL(pdf)} accessibilityRole="link" accessibilityLabel="Abrir a cifra em PDF" style={({ pressed }) => ({ marginTop: 8, alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 7, height: 38, paddingHorizontal: 14, borderRadius: 19, backgroundColor: c.realce, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
            <FileText size={16} color={c.azul} /><Text style={{ fontFamily: F.negrito, fontSize: 13, color: c.azul }}>Ver em PDF</Text>
          </Pressable>
        ) : null}
      </View>

      {cifra?.texto ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
          <Pressable onPress={() => router.push(`/repertorio/editar-cifra?id=${id}`)} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 7, height: 38, paddingHorizontal: 14, borderRadius: 19, backgroundColor: AZUL, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
            <PencilLine size={16} color="#fff" /><Text style={{ fontFamily: F.negrito, fontSize: 13, color: "#fff" }}>Editar cifra</Text>
          </Pressable>
          <Pressable onPress={() => router.push(`/repertorio/historico?id=${id}`)} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 7, height: 38, paddingHorizontal: 14, borderRadius: 19, backgroundColor: c.realce, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
            <History size={16} color={c.azul} /><Text style={{ fontFamily: F.negrito, fontSize: 13, color: c.azul }}>Histórico</Text>
          </Pressable>
          {cifra.corrigida ? <Text style={{ flexBasis: "100%", fontFamily: F.regular, fontSize: 12, color: c.suave }}>Corrigida por {cifra.corrigida.nome} em {cifra.corrigida.em.slice(8, 10)}/{cifra.corrigida.em.slice(5, 7)}/{cifra.corrigida.em.slice(0, 4)}</Text> : null}
        </View>
      ) : null}

      {/* áudios */}
      {audios.length || info?.link ? (
        <View style={{ borderRadius: RAIO, backgroundColor: c.sup, borderWidth: 1, borderColor: c.borda, padding: 12, gap: 8 }}>
          <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 1.4, color: c.suave, textTransform: "uppercase" }}>Ouvir</Text>
          {audios.map((a) => {
            const esta = faixa === a.url;
            const carregando = esta && (!st.isLoaded || st.isBuffering) && !st.playing;
            return (
              <View key={a.url} style={{ gap: 6 }}>
                <Pressable onPress={() => tocar(a.url)} accessibilityRole="button" accessibilityLabel={`${esta && st.playing ? "Pausar" : "Tocar"} ${a.rotulo}`} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                  <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: esta ? AZUL : c.realce, alignItems: "center", justifyContent: "center" }}>
                    {carregando ? <ActivityIndicator color="#fff" /> : esta && st.playing ? <Pause size={18} color="#fff" fill="#fff" /> : <Play size={17} color={esta ? "#fff" : c.azul} fill={esta ? "#fff" : c.azul} style={{ marginLeft: 2 }} />}
                  </View>
                  <Text style={{ flex: 1, fontFamily: F.semi, fontSize: 14.5, color: c.texto }}>{a.rotulo}</Text>
                  {esta && st.duration ? <Text style={{ fontFamily: F.medio, fontSize: 12, color: c.suave }}>{tempo(st.currentTime)} / {tempo(st.duration)}</Text> : null}
                </Pressable>
                {esta && st.duration ? (
                  <Pressable onPress={(e) => { const w = (e.nativeEvent as unknown as { locationX: number }).locationX; player.seekTo(Math.max(0, Math.min(1, w / barra)) * st.duration); }} onLayout={(e) => setBarra(e.nativeEvent.layout.width || 280)} style={{ height: 22, justifyContent: "center", marginLeft: 54 }} accessibilityLabel="Posição da música">
                    <View style={{ height: 4, borderRadius: 2, backgroundColor: c.realce, overflow: "hidden" }}><View style={{ width: `${Math.min(100, (st.currentTime / st.duration) * 100)}%`, height: 4, backgroundColor: AZUL }} /></View>
                  </Pressable>
                ) : null}
              </View>
            );
          })}
          {info?.link ? (
            <Pressable onPress={() => Linking.openURL(info.link!)} style={{ flexDirection: "row", alignItems: "center", gap: 12 }} accessibilityRole="link">
              <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: c.realce, alignItems: "center", justifyContent: "center" }}><ExternalLink size={17} color={c.azul} /></View>
              <Text style={{ flex: 1, fontFamily: F.semi, fontSize: 14.5, color: c.texto }}>Abrir o link da música</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {/* tom e letra */}
      {texto ? (
        <View style={{ borderRadius: RAIO, backgroundColor: c.sup, borderWidth: 1, borderColor: c.borda, padding: 12, gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            {botaoRedondo(() => mudarTom(-1), <Minus size={17} color={c.azul} />, "Meio tom abaixo", !original)}
            <View style={{ flex: 1, alignItems: "center" }}>
              <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 1.4, color: c.suave, textTransform: "uppercase" }}>Tom</Text>
              <Text style={{ fontFamily: F.extra, fontSize: 24, color: c.azul }} accessibilityLabel={`Tom ${tom ?? original ?? "não informado"}`}>{tom ?? original ?? "—"}</Text>
            </View>
            {botaoRedondo(() => mudarTom(1), <Plus size={17} color={c.azul} />, "Meio tom acima", !original)}
          </View>
          {original ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {TONS.map((t) => { const alvo = menor ? `${t}m` : t; const on = (tom ?? original) === alvo; return (
                <Pressable key={t} onPress={() => setTom(alvo)} accessibilityState={{ selected: on }} style={{ minWidth: 42, height: 34, paddingHorizontal: 8, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: on ? AZUL : c.realce }}>
                  <Text style={{ fontFamily: F.negrito, fontSize: 13, color: on ? "#fff" : c.azul }}>{alvo}</Text>
                </Pressable>
              ); })}
            </ScrollView>
          ) : null}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            {tom && original && tom !== original ? (
              <Pressable onPress={() => setTom(original)} style={{ flexDirection: "row", alignItems: "center", gap: 5, height: 34, paddingHorizontal: 12, borderRadius: 17, backgroundColor: c.realce }}><RotateCcw size={14} color={c.azul} /><Text style={{ fontFamily: F.semi, fontSize: 12.5, color: c.azul }}>Tom original ({original})</Text></Pressable>
            ) : <Text style={{ fontFamily: F.regular, fontSize: 12, color: c.suave }}>Tom original da cifra</Text>}
            <View style={{ flex: 1 }} />
            {letraEscolhida !== null ? <Pressable onPress={() => setLetraEscolhida(null)} hitSlop={6} accessibilityLabel="Ajustar à tela" style={{ height: 34, paddingHorizontal: 10, borderRadius: 17, justifyContent: "center", backgroundColor: c.realce }}><Text style={{ fontFamily: F.semi, fontSize: 12, color: c.azul }}>Ajustar</Text></Pressable> : null}
            {botaoRedondo(() => zoom(-1), <Text style={{ fontFamily: F.negrito, fontSize: 13, color: c.azul }}>A−</Text>, "Letra menor")}
            {botaoRedondo(() => zoom(1), <Text style={{ fontFamily: F.negrito, fontSize: 16, color: c.azul }}>A+</Text>, "Letra maior")}
          </View>
        </View>
      ) : null}

      {/* cifra */}
      {!cifra && !erro ? <Carregando texto="Abrindo a cifra…" /> : erro && !cifra ? <Aviso texto={erro} /> : texto ? (
        <View onLayout={(e) => setLargura(Math.max(0, e.nativeEvent.layout.width - 26))} style={{ borderRadius: RAIO, backgroundColor: c.sup, borderWidth: 1, borderColor: c.borda, paddingVertical: 14, paddingHorizontal: 12, overflow: "hidden" }}>
          {/* mede a largura real de um caractere da fonte monoespaçada deste aparelho */}
          <View style={{ position: "absolute", opacity: 0, alignSelf: "flex-start" }} pointerEvents="none" onLayout={(e) => { const w = e.nativeEvent.layout.width; if (w > 0) setProporcao(w / 20 / 20); }}>
            <Text style={{ fontFamily: MONO, fontSize: 20 }} numberOfLines={1}>{"M".repeat(20)}</Text>
          </View>
          <View accessible accessibilityLabel={`Cifra de ${titulo}`}>
            {linhas.map((l, i) => {
              const acorde = linhaDeAcordes(l.t);
              const base = { fontFamily: MONO, fontSize: letra, lineHeight: Math.round(letra * (acorde ? 1.3 : 1.5)) };
              if (!l.t) return <Text key={i} style={base}> </Text>;
              // junta os pedaços com o mesmo estilo
              const partes: { t: string; k: string }[] = [];
              for (let j = 0; j < l.t.length; j++) { const k = l.e[j] ?? "0"; const u = partes.at(-1); if (u && u.k === k) u.t += l.t[j]; else partes.push({ t: l.t[j]!, k }); }
              return (
                <Text key={i} selectable style={[base, estiloDe("0", acorde)]}>
                  {partes.map((p, j) => <Text key={j} style={estiloDe(p.k, acorde)}>{p.t}</Text>)}
                </Text>
              );
            })}
          </View>
        </View>
      ) : (
        <View style={{ borderRadius: RAIO, backgroundColor: c.sup, borderWidth: 1, borderColor: c.borda, padding: 16, gap: 6 }}>
          <Text style={{ fontFamily: F.semi, fontSize: 14.5, color: c.texto }}>{pdf ? "Esta cifra está em PDF." : "Esta música ainda não tem cifra."}</Text>
          <Text style={{ fontFamily: F.regular, fontSize: 13, color: c.suave }}>{pdf ? "Toque em “Ver em PDF”, lá em cima." : info?.podeEditar ? "Toque no lápis para colar a cifra." : "Quem adicionou pode colar a cifra depois."}</Text>
        </View>
      )}
      </Animated.View>

    </Tela>
  );
}
