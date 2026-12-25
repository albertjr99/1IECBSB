/**
 * "Dia e Noite com Spurgeon": a meditação da manhã e a da noite, em modo
 * livro (páginas viradas para o lado) ou em rolagem contínua.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams } from "expo-router";
import { AlignLeft, Bell, BookOpen, CalendarDays, Check, ChevronLeft, ChevronRight, Moon, Share2, Sun } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { Platform, Pressable, ScrollView, Share, Text, View, type ScrollViewInstance, type TextStyle } from "react-native";
import { SvgXml } from "react-native-svg";
import { Calendario } from "@/componentes/Calendario";
import { Folha, Rotulo } from "@/componentes/Folha";
import { Livro, type Folha as FolhaLivro } from "@/componentes/Livro";
import { PaginaDeTexto, Paginador, type ItemPagina, type Pedaco } from "@/componentes/TextoEmPaginas";
import { Aviso, Carregando, Tela } from "@/componentes/ui";
import {
  NOME_PERIODO, TITULO_DEVOCIONAL, definirLembretes, ehHino, gravarModo, lerLembretes, lerModo, marcarLida, periodoAgora, useLidas, useMeditacao,
  type Lembretes, type Meditacao, type ModoLeitura, type Periodo,
} from "@/lib/devocional";
import { CRUZ } from "@/lib/marca";
import { AZUL, F, NOITE, useTema } from "@/lib/tema";
import { dataBR, dataComDia, hojeBrasilia } from "@/lib/util";

const somaDias = (iso: string, n: number) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const bissexto = (a: number) => (a % 4 === 0 && a % 100 !== 0) || a % 400 === 0;
/** Pula o 29/02 nos anos comuns. */
const passo = (iso: string, n: number) => { let d = somaDias(iso, n); if (d.slice(5) === "02-29" && !bissexto(Number(d.slice(0, 4)))) d = somaDias(d, n); return d; };

export default function TelaDevocional() {
  const q = useLocalSearchParams<{ data?: string; periodo?: string }>();
  const { c, letra } = useTema();
  const [dia, setDia] = useState(() => (q.data && /^\d{4}-\d{2}-\d{2}$/.test(q.data) ? q.data : hojeBrasilia()));
  const [periodo, setPeriodo] = useState<Periodo>(() => (q.periodo === "manha" || q.periodo === "noite" ? q.periodo : periodoAgora()));
  const [modo, setModo] = useState<ModoLeitura>("rolagem");
  const [serifa, setSerifa] = useState(true);
  const [calendario, setCalendario] = useState(false);
  const [lembretes, setLembretes] = useState<Lembretes | null>(null);
  const { m, credito, erro, carregando } = useMeditacao(dia, periodo);
  const irPara = useRef<((p: Periodo) => void) | null>(null);
  const lida = useLidas();

  useEffect(() => {
    if (Platform.OS !== "web") lerModo().then(setModo);
    AsyncStorage.getItem("biblia:fonte").then((v) => setSerifa(v !== "sem")).catch(() => {});
  }, []);

  const trocarModo = () => { const n = modo === "livro" ? "rolagem" : "livro"; setModo(n); gravarModo(n); Haptics.selectionAsync().catch(() => {}); };
  const compartilhar = () => {
    if (!m) return;
    const trecho = m.paragrafos.find((p) => !ehHino(p))?.split(/(?<=[.!?])\s/).slice(0, 2).join(" ") ?? "";
    Share.share({ message: `${m.versiculo}\n${m.ref}\n\n${trecho}\n\n${TITULO_DEVOCIONAL} · ${NOME_PERIODO[m.periodo]} de ${dataBR(dia).slice(0, 5)}\nApp da 1ª IEC Brasília` });
  };
  const seguinte = () => { if (periodo === "manha") setPeriodo("noite"); else { setPeriodo("manha"); setDia(passo(dia, 1)); } };
  const feita = lida(dia, periodo);

  return (
    <Tela voltar titulo="Devocional" semRolagem direita={
      <View style={{ flexDirection: "row" }}>
        {Platform.OS !== "web" ? (
          <Pressable hitSlop={8} onPress={trocarModo} accessibilityLabel={modo === "livro" ? "Ler em rolagem" : "Ler como livro"} style={{ padding: 8 }}>
            {modo === "livro" ? <AlignLeft size={21} color={c.azul} /> : <BookOpen size={21} color={c.azul} />}
          </Pressable>
        ) : null}
        <Pressable hitSlop={8} onPress={() => lerLembretes().then(setLembretes)} accessibilityLabel="Lembretes" style={{ padding: 8 }}><Bell size={21} color={c.azul} /></Pressable>
        <Pressable hitSlop={8} onPress={compartilhar} accessibilityLabel="Compartilhar" style={{ padding: 8 }}><Share2 size={21} color={c.azul} /></Pressable>
      </View>
    }>
      {/* manhã / noite e o dia */}
      <View style={{ paddingHorizontal: 14, gap: 10 }}>
        <View style={{ flexDirection: "row", backgroundColor: c.sup, borderRadius: 999, borderWidth: 1, borderColor: c.borda, padding: 4 }}>
          {(["manha", "noite"] as const).map((p) => {
            const on = p === periodo;
            const Icone = p === "manha" ? Sun : Moon;
            return (
              <Pressable key={p} onPress={() => { setPeriodo(p); Haptics.selectionAsync().catch(() => {}); if (modo === "rolagem") irPara.current?.(p); }} accessibilityRole="tab" accessibilityState={{ selected: on }}
                style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 9, borderRadius: 999, backgroundColor: on ? (c.escuro && p === "noite" ? NOITE : AZUL) : "transparent" }}>
                <Icone size={16} color={on ? "#fff" : c.suave} />
                <Text style={{ fontFamily: F.negrito, fontSize: 12, letterSpacing: 1.2, textTransform: "uppercase", color: on ? "#fff" : c.suave }}>{NOME_PERIODO[p]}</Text>
                {lida(dia, p) ? <Check size={14} color={on ? "#fff" : c.azul} /> : null}
              </Pressable>
            );
          })}
        </View>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Pressable hitSlop={8} onPress={() => setDia(passo(dia, -1))} accessibilityLabel="Dia anterior" style={{ padding: 6 }}><ChevronLeft size={20} color={c.azul} /></Pressable>
          <Pressable onPress={() => setCalendario(true)} style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }}>
            <CalendarDays size={16} color={c.suave} />
            <Text style={{ fontFamily: F.semi, fontSize: 14, color: c.texto }}>{dia === hojeBrasilia() ? `Hoje · ${dataBR(dia)}` : dataComDia(dia)}</Text>
          </Pressable>
          <Pressable hitSlop={8} onPress={() => setDia(passo(dia, 1))} accessibilityLabel="Próximo dia" style={{ padding: 6 }}><ChevronRight size={20} color={c.azul} /></Pressable>
        </View>
      </View>

      <View style={{ flex: 1 }}>
        {modo === "rolagem" ? (
          <DiaEmRolagem key={dia} dia={dia} inicio={periodo} serifa={serifa} registrar={(f) => { irPara.current = f; }} aoVer={setPeriodo} proximoDia={() => { setDia(passo(dia, 1)); setPeriodo("manha"); }} />
        ) : carregando && !m ? <Carregando /> : erro && !m ? <Aviso texto={erro} /> : !m ? (
          <Aviso texto="Esta meditação ainda está sendo preparada. Volte em breve." />
        ) : (
          <ComoLivro key={`${dia}-${periodo}-${letra}-${serifa}`} m={m} dia={dia} serifa={serifa} credito={credito} feita={feita} seguinte={seguinte} />
        )}
      </View>

      <Folha aberta={calendario} titulo="Escolher o dia" aoFechar={() => setCalendario(false)}>
        <Calendario valor={dia} aoEscolher={(v) => { setDia(v.slice(5) === "02-29" && !bissexto(Number(v.slice(0, 4))) ? somaDias(v, -1) : v); setCalendario(false); }} atalhos={[{ rotulo: "Hoje", valor: hojeBrasilia() }]} />
      </Folha>
      <Folha aberta={!!lembretes} titulo="Lembretes da devocional" aoFechar={() => setLembretes(null)}>
        {lembretes ? <EscolherLembretes l={lembretes} mudar={(l) => { setLembretes(l); definirLembretes(l); }} /> : null}
      </Folha>
    </Tela>
  );
}

/* ---------- partes do texto ---------- */

function estiloTexto(serifa: boolean, letra: number, cor: string): TextStyle {
  return { fontFamily: serifa ? F.leitura : F.regular, fontSize: 17 * letra, lineHeight: 28 * letra, color: cor, textAlign: "justify" };
}
function estiloHino(letra: number, cor: string): TextStyle {
  return { fontFamily: F.verso, fontSize: 16 * letra, lineHeight: 25 * letra, color: cor, paddingLeft: 18 };
}

function Abertura({ m, dia }: { m: Meditacao; dia: string }) {
  const { c, letra } = useTema();
  return (
    <View style={{ gap: 12, paddingBottom: 6 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <SvgXml xml={CRUZ} width={7} height={13} />
        <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 2.3, textTransform: "uppercase", color: c.azul }}>{NOME_PERIODO[m.periodo]} · {dataBR(dia).slice(0, 5)}</Text>
      </View>
      <Text style={{ fontFamily: F.verso, fontSize: 21 * letra, lineHeight: 31 * letra, color: c.escuro ? c.texto : AZUL }}>{m.versiculo}</Text>
      <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 2.2, textTransform: "uppercase", color: c.suave }}>{m.ref}</Text>
      <View style={{ width: 28, height: 2, backgroundColor: c.borda }} />
    </View>
  );
}

function Paragrafo({ p, serifa }: { p: string; serifa: boolean }) {
  const { c, letra } = useTema();
  if (ehHino(p)) return <View>{p.slice(1).split("\n").map((v, i) => <Text key={i} style={estiloHino(letra, c.texto)}>{v}</Text>)}</View>;
  return <Text style={estiloTexto(serifa, letra, c.texto)}>{p}</Text>;
}

function Fim({ m, dia, credito, feita, seguinte }: { m: Meditacao; dia: string; credito: string; feita: boolean; seguinte: () => void }) {
  const { c } = useTema();
  return (
    <View style={{ gap: 14, paddingTop: 10 }}>
      <Text style={{ fontFamily: F.verso, fontSize: 18, color: c.azul, textAlign: "center" }}>Amém.</Text>
      <Pressable onPress={() => { marcarLida(dia, m.periodo, !feita); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); }} accessibilityRole="checkbox" accessibilityState={{ checked: feita }}
        style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, paddingVertical: 14, borderRadius: 999, backgroundColor: feita ? "transparent" : AZUL, borderWidth: 1, borderColor: AZUL }}>
        <Check size={18} color={feita ? c.azul : "#fff"} />
        <Text style={{ fontFamily: F.negrito, fontSize: 13, letterSpacing: 1.4, textTransform: "uppercase", color: feita ? c.azul : "#fff" }}>{feita ? "Meditação lida" : "Li esta meditação"}</Text>
      </Pressable>
      <Pressable onPress={seguinte} style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 8 }}>
        <Text style={{ fontFamily: F.negrito, fontSize: 12.5, letterSpacing: 1, textTransform: "uppercase", color: c.azul }}>{m.periodo === "manha" ? "Ler a meditação da noite" : "Próximo dia"}</Text>
        <ChevronRight size={16} color={c.azul} />
      </Pressable>
      <Text style={{ fontFamily: F.regular, fontSize: 11, color: c.suave, textAlign: "center" }}>{TITULO_DEVOCIONAL}{"\n"}{credito}</Text>
    </View>
  );
}

/* ---------- rolagem: o cartão da manhã e, abaixo, o da noite ---------- */

function DiaEmRolagem({ dia, inicio, serifa, registrar, aoVer, proximoDia }: {
  dia: string; inicio: Periodo; serifa: boolean;
  registrar: (f: ((p: Periodo) => void) | null) => void;
  aoVer: (p: Periodo) => void; proximoDia: () => void;
}) {
  const { c } = useTema();
  const manha = useMeditacao(dia, "manha");
  const noite = useMeditacao(dia, "noite");
  const lida = useLidas();
  const rolagem = useRef<ScrollViewInstance>(null);
  const yNoite = useRef(0);
  const jaFoi = useRef(false);
  const ir = (p: Periodo) => rolagem.current?.scrollTo({ y: p === "noite" ? yNoite.current - 8 : 0, animated: true });
  useEffect(() => { registrar(ir); return () => registrar(null); }); // eslint-disable-line react-hooks/exhaustive-deps
  if ((manha.carregando && !manha.m) || (noite.carregando && !noite.m)) return <Carregando />;
  if (!manha.m && !noite.m) return <Aviso texto={manha.erro || noite.erro || "Esta meditação ainda está sendo preparada. Volte em breve."} />;
  const cartao = (m: Meditacao, credito: string, depois: () => void) => (
    <View style={{ backgroundColor: c.sup, borderRadius: 18, borderWidth: 1, borderColor: c.borda, padding: 22, gap: 14 }}>
      <Abertura m={m} dia={dia} />
      {m.paragrafos.map((p, i) => <Paragrafo key={i} p={p} serifa={serifa} />)}
      <Fim m={m} dia={dia} credito={credito} feita={lida(dia, m.periodo)} seguinte={depois} />
    </View>
  );
  return (
    <ScrollView ref={rolagem} contentContainerStyle={{ padding: 14, paddingBottom: 60, gap: 18 }} scrollEventThrottle={64}
      onScroll={(e) => { const y = e.nativeEvent.contentOffset.y; if (yNoite.current) aoVer(y + 200 >= yNoite.current ? "noite" : "manha"); }}>
      {/* eslint-disable-next-line react-hooks/refs -- só lê a posição ao tocar */}
      {manha.m ? cartao(manha.m, manha.credito, () => ir("noite")) : null}
      {noite.m ? (
        <View onLayout={(e) => {
          yNoite.current = e.nativeEvent.layout.y;
          if (!jaFoi.current) { jaFoi.current = true; if (inicio === "noite") requestAnimationFrame(() => rolagem.current?.scrollTo({ y: yNoite.current - 8, animated: false })); }
        }}>
          {cartao(noite.m, noite.credito, proximoDia)}
        </View>
      ) : null}
    </ScrollView>
  );
}

/* ---------- modo livro ---------- */

function ComoLivro({ m, dia, serifa, credito, feita, seguinte }: { m: Meditacao; dia: string; serifa: boolean; credito: string; feita: boolean; seguinte: () => void }) {
  const { c, letra } = useTema();
  const [area, setArea] = useState({ w: 0, h: 0 });
  const [paginas, setPaginas] = useState<Pedaco[][] | null>(null);
  const PAD_H = 22; const PAD_V = 10;
  const itens = useMemo<ItemPagina[]>(() => [
    { tipo: "bloco", chave: "abertura", node: <Abertura m={m} dia={dia} /> },
    ...m.paragrafos.flatMap((p, i): ItemPagina[] => ehHino(p)
      ? p.slice(1).split("\n").map((v, j) => ({ tipo: "texto", chave: `h${i}-${j}`, texto: v, estilo: estiloHino(letra, c.texto), antes: j === 0 ? 12 : 0 }))
      : [{ tipo: "texto", chave: `p${i}`, texto: p, estilo: estiloTexto(serifa, letra, c.texto), antes: 14 }]),
  ], [m, dia, serifa, letra, c.texto]); // eslint-disable-line react-hooks/exhaustive-deps

  const titulo = `${TITULO_DEVOCIONAL} · ${NOME_PERIODO[m.periodo]}`;
  const folhas: FolhaLivro[] = paginas
    ? [
      ...paginas.map((p) => ({ cabecalho: titulo, conteudo: <View style={{ paddingHorizontal: PAD_H, paddingVertical: PAD_V }}><PaginaDeTexto pedacos={p} /></View> })),
      { cabecalho: titulo, conteudo: <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", paddingHorizontal: PAD_H, paddingVertical: 12 }}><Fim m={m} dia={dia} credito={credito} feita={feita} seguinte={seguinte} /></ScrollView> },
    ]
    : [{ cabecalho: titulo, conteudo: <Carregando /> }];

  return (
    <View style={{ flex: 1 }}>
      <Livro folhas={folhas} rodape={dataBR(dia)} aoMedir={(w, h) => { if (w !== area.w || h !== area.h) { setArea({ w, h }); setPaginas(null); } }} />
      <Paginador largura={area.w - PAD_H * 2} altura={area.h - PAD_V * 2} itens={itens} aoPaginar={setPaginas} />
    </View>
  );
}

/* ---------- lembretes ---------- */

const HORAS: Record<Periodo, (string | null)[]> = { manha: [null, "05:30", "06:00", "06:30", "07:00", "08:00"], noite: [null, "20:00", "21:00", "21:30", "22:00"] };

function EscolherLembretes({ l, mudar }: { l: Lembretes; mudar: (l: Lembretes) => void }) {
  const { c } = useTema();
  return (
    <View style={{ gap: 18 }}>
      <Text style={{ fontFamily: F.regular, fontSize: 14, lineHeight: 21, color: c.suave }}>O aparelho avisa todos os dias, no horário que você escolher. Dá para mudar quando quiser.</Text>
      {(["manha", "noite"] as const).map((p) => (
        <View key={p} style={{ gap: 8 }}>
          <Rotulo>{p === "manha" ? "Meditação da manhã" : "Meditação da noite"}</Rotulo>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {HORAS[p].map((h) => {
              const on = l[p] === h;
              return (
                <Pressable key={h ?? "off"} onPress={() => mudar({ ...l, [p]: h })} accessibilityRole="radio" accessibilityState={{ selected: on }}
                  style={{ paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, borderWidth: 1, borderColor: on ? AZUL : c.borda, backgroundColor: on ? AZUL : "transparent" }}>
                  <Text style={{ fontFamily: F.negrito, fontSize: 13, color: on ? "#fff" : c.texto }}>{h ?? "Sem lembrete"}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
}

