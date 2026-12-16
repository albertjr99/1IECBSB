/**
 * Tour do aplicativo, no formato de "mini vídeo" (como os stories): cada tela
 * anima sozinha com exemplos fictícios e avança no tempo certo. Toque à direita
 * para avançar, à esquerda para voltar, segure para pausar.
 *
 * Identidade visual: azul-noite e azul institucional, vermelho só em detalhes,
 * Montserrat; as telas de exemplo usam os mesmos tokens das telas do app.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Animated, Easing, Modal, Platform, Pressable, Text, useWindowDimensions, View, type StyleProp, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import {
  Bell, BookOpen, Bookmark, Briefcase, CalendarCheck, CalendarDays, Check, ChevronLeft, ChevronRight, Copy, Crown, FileText, Fingerprint, HandHeart, Home, Lock, Moon,
  Mic, Music, Music2, Pause, Repeat2, Search, Sparkles, Star, Users, Vote, WifiOff, X,
} from "lucide-react-native";
import { Logo } from "@/componentes/ui";
import { CLARA, Degrade, Ondas } from "@/componentes/escalas/Pecas";
import { F } from "@/lib/tema";
import type { ModoTour } from "@/lib/tour";

const NOITE = "#002A47";
const AZUL = "#00436F";
const CRUZ = "#CC2127";
const CEU = "#D9E6EF";
const P = CLARA; // telas de exemplo sempre no tema claro, sobre o fundo azul-noite
const nativo = Platform.OS !== "web";
const DURACAO = 7200;
const sai = Easing.bezier(0.16, 1, 0.3, 1);

// ───────────────────────── ajudantes de animação ─────────────────────────

/** Valores que entram em sequência quando a cena monta. */
function useSequencia(n: number, passo = 220, inicio = 120) {
  const [vs] = useState(() => Array.from({ length: n }, () => new Animated.Value(0)));
  useEffect(() => {
    const a = Animated.sequence([Animated.delay(inicio), Animated.stagger(passo, vs.map((v) => Animated.timing(v, { toValue: 1, duration: 620, easing: sai, useNativeDriver: nativo })))]);
    a.start();
    return () => a.stop();
  }, [vs, passo, inicio]);
  return vs;
}
const surgir = (v: Animated.Value, d = 18) => ({ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [d, 0] }) }] });

/** Vira true depois de `ms` (para os "toques" simulados). */
function useDepois(ms: number) {
  const [ok, setOk] = useState(false);
  useEffect(() => { const t = setTimeout(() => setOk(true), ms); return () => clearTimeout(t); }, [ms]);
  return ok;
}

/** Texto sendo digitado. */
function useDigitar(texto: string, inicio = 700, passo = 140) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let i = 0; let t: ReturnType<typeof setTimeout>;
    const prox = () => { i++; setN(i); if (i < texto.length) t = setTimeout(prox, passo); };
    t = setTimeout(prox, inicio);
    return () => clearTimeout(t);
  }, [texto, inicio, passo]);
  return texto.slice(0, n);
}

/** Valor que vai de 0 a 1 quando `ativo` liga. */
function useTransicao(ativo: boolean, duracao = 420) {
  const v = useState(() => new Animated.Value(0))[0];
  useEffect(() => { Animated.timing(v, { toValue: ativo ? 1 : 0, duration: duracao, easing: sai, useNativeDriver: false }).start(); }, [ativo, v, duracao]);
  return v;
}

/** Círculo de toque simulado (mostra onde a pessoa tocaria). */
function Toque({ quando, style }: { quando: number; style?: StyleProp<ViewStyle> }) {
  const v = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    const a = Animated.sequence([Animated.delay(quando - 380), Animated.timing(v, { toValue: 1, duration: 700, easing: Easing.out(Easing.quad), useNativeDriver: nativo })]);
    a.start();
    return () => a.stop();
  }, [quando, v]);
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", width: 46, height: 46, borderRadius: 23, backgroundColor: "rgba(255,255,255,0.55)", borderWidth: 2, borderColor: "#fff" }, style, {
      opacity: v.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.9, 0] }),
      transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.6] }) }],
    }]} />
  );
}

// ───────────────────────── peças das telas de exemplo ─────────────────────────

function Moldura({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ backgroundColor: P.branco, borderRadius: 26, padding: 16, gap: 12, shadowColor: "#000", shadowOpacity: 0.28, shadowRadius: 30, shadowOffset: { width: 0, height: 16 }, elevation: 12 }, style]}>{children}</View>;
}
function Sobre({ children, cor = P.medio }: { children: ReactNode; cor?: string }) {
  return <Text style={{ fontFamily: F.negrito, fontSize: 10, letterSpacing: 1.6, textTransform: "uppercase", color: cor }}>{children}</Text>;
}
function Tx({ children, s = 14, f = F.regular, cor = P.grafite, linhas, style }: { children: ReactNode; s?: number; f?: string; cor?: string; linhas?: number; style?: StyleProp<any> }) {
  return <Text numberOfLines={linhas} style={[{ fontFamily: f, fontSize: s, lineHeight: s * 1.32, color: cor }, style]}>{children}</Text>;
}
function Barra({ w, cor = P.linha, h = 8 }: { w: number | `${number}%`; cor?: string; h?: number }) {
  return <View style={{ width: w, height: h, borderRadius: h / 2, backgroundColor: cor }} />;
}
function Pilula({ texto, cor, bg }: { texto: string; cor: string; bg: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: bg }}>
      <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: cor }} />
      <Text style={{ fontFamily: F.negrito, fontSize: 11.5, color: cor }}>{texto}</Text>
    </View>
  );
}
function Iniciais({ nome, tam = 34, cor = AZUL, borda }: { nome: string; tam?: number; cor?: string; borda?: string }) {
  const ini = nome.split(" ").slice(0, 2).map((p) => p[0]).join("").toUpperCase();
  return (
    <View style={{ width: tam, height: tam, borderRadius: tam / 2, backgroundColor: cor, alignItems: "center", justifyContent: "center", borderWidth: borda ? 2 : 0, borderColor: borda }}>
      <Text style={{ fontFamily: F.negrito, fontSize: tam * 0.36, color: "#fff" }}>{ini}</Text>
    </View>
  );
}
function Exemplo() {
  return <View style={{ position: "absolute", top: 12, right: 12, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: P.pendBg }}><Text style={{ fontFamily: F.negrito, fontSize: 9, letterSpacing: 1.2, color: P.pend }}>EXEMPLO</Text></View>;
}
function Aviso({ titulo, texto, style, Icone = Bell }: { titulo: string; texto: string; style?: StyleProp<ViewStyle>; Icone?: typeof Bell }) {
  return (
    <View style={[{ flexDirection: "row", gap: 10, alignItems: "center", backgroundColor: "rgba(255,255,255,0.96)", borderRadius: 18, padding: 12, shadowColor: "#000", shadowOpacity: 0.25, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 8 }, style]}>
      <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: NOITE, alignItems: "center", justifyContent: "center" }}><Icone size={17} color="#fff" /></View>
      <View style={{ flex: 1, gap: 1 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}><Tx s={11} f={F.semi} cor={P.medio}>1ª IEC Brasília</Tx><Tx s={11} cor={P.medio}>agora</Tx></View>
        <Tx s={13} f={F.negrito} linhas={1}>{titulo}</Tx>
        <Tx s={12} cor={P.medio} linhas={2}>{texto}</Tx>
      </View>
    </View>
  );
}

function proximoDomingo() {
  const d = new Date(); d.setDate(d.getDate() + ((7 - d.getDay()) % 7 || 7));
  return d;
}
const MESES = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"];
const MESES_EXT = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

// ───────────────────────── as cenas ─────────────────────────

type PropsCena = { nome: string; largura: number };

function CenaAbertura({ largura }: PropsCena) {
  const [logo, ...icones] = useSequencia(7, 140, 150);
  const giro = useState(() => new Animated.Value(0))[0];
  useEffect(() => { const a = Animated.loop(Animated.timing(giro, { toValue: 1, duration: 24000, easing: Easing.linear, useNativeDriver: nativo })); a.start(); return () => a.stop(); }, [giro]);
  const R = Math.min(largura * 0.42, 138);
  const IC = [Home, BookOpen, Music, CalendarCheck, Vote, HandHeart];
  return (
    <View style={{ width: R * 2 + 70, height: R * 2 + 70, alignItems: "center", justifyContent: "center" }}>
      <View style={{ position: "absolute", width: R * 2, height: R * 2, borderRadius: R, borderWidth: 1, borderColor: "rgba(255,255,255,0.12)" }} />
      <View style={{ position: "absolute", width: R * 1.3, height: R * 1.3, borderRadius: R, borderWidth: 1, borderColor: "rgba(255,255,255,0.07)" }} />
      <Animated.View style={{ position: "absolute", width: R * 2, height: R * 2, transform: [{ rotate: giro.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] }) }] }}>
        {IC.map((I, i) => {
          const a = (i / IC.length) * Math.PI * 2 - Math.PI / 2;
          return (
            <Animated.View key={i} style={[{ position: "absolute", left: R + Math.cos(a) * R - 23, top: R + Math.sin(a) * R - 23 }, { opacity: icones[i], transform: [{ scale: icones[i]!.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] }]}>
              <Animated.View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: "rgba(255,255,255,0.1)", borderWidth: 1, borderColor: "rgba(255,255,255,0.22)", alignItems: "center", justifyContent: "center", transform: [{ rotate: giro.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "-360deg"] }) }] }}>
                <I size={20} color="#fff" strokeWidth={1.9} />
              </Animated.View>
            </Animated.View>
          );
        })}
      </Animated.View>
      <Animated.View style={{ opacity: logo, transform: [{ scale: logo!.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }] }}>
        <Logo tipo="simbolo" negativo largura={Math.min(R * 1.05, 140)} />
      </Animated.View>
    </View>
  );
}

function CenaInicio({ nome, largura }: PropsCena) {
  const v = useSequencia(3, 260);
  const dom = proximoDomingo();
  return (
    <View style={{ width: largura, gap: 12 }}>
      <Animated.View style={surgir(v[0]!)}>
        <Moldura style={{ flexDirection: "row", alignItems: "center" }}>
          <View style={{ flex: 1, gap: 2 }}><Tx s={13} cor={P.medio}>A paz do Senhor,</Tx><Tx s={22} f={F.extra} cor={AZUL}>{nome}</Tx></View>
          <Iniciais nome={nome} tam={44} />
        </Moldura>
      </Animated.View>
      <Animated.View style={surgir(v[1]!)}>
        <View style={{ borderRadius: 24, padding: 20, gap: 10, overflow: "hidden", backgroundColor: AZUL }}>
          <Degrade cores={[["#0B4F80", 0], ["#00436F", 0.5], ["#002A47", 1]]} angulo={150} />
          <Ondas opacidade={0.12} />
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><FileText size={15} color={CEU} /><Sobre cor={CEU}>Boletim · {dom.getDate()} de {MESES_EXT[dom.getMonth()]}</Sobre></View>
          <Tx s={19} f={F.negrito} cor="#fff">Boletim do domingo</Tx>
          <Tx s={13} cor="#D9E6EFdd">Pastoral, avisos, liturgia e aniversariantes da semana.</Tx>
        </View>
      </Animated.View>
      <Animated.View style={surgir(v[2]!)}>
        <Moldura style={{ flexDirection: "row", flexWrap: "wrap", gap: 0, rowGap: 10, paddingHorizontal: 6, paddingVertical: 14, borderRadius: 26 }}>
          {([["Boletim", FileText, false], ["Agenda", CalendarDays, false], ["Ofertar", HandHeart, false], ["Bíblia", BookOpen, false], ["Gabinete", Briefcase, true], ["Leitura", BookOpen, false], ["Sermão", Mic, true], ["Eventos", CalendarCheck, false]] as const).map(([t, I, aceso]) => (
            <View key={t} style={{ width: "25%", alignItems: "center", gap: 5 }}>
              <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: aceso ? AZUL : P.ceu, alignItems: "center", justifyContent: "center" }}><I size={19} color={aceso ? "#fff" : AZUL} /></View>
              <Tx s={10.5} f={F.semi}>{t}</Tx>
            </View>
          ))}
        </Moldura>
      </Animated.View>
    </View>
  );
}

function CenaBiblia({ largura }: PropsCena) {
  const v = useSequencia(3, 240);
  const marcar = useDepois(2300);
  const guardar = useDepois(3600);
  const fundo = useTransicao(marcar);
  const toast = useTransicao(guardar, 520);
  const LARG = ["96%", "88%", "93%", "70%", "90%", "84%", "60%"] as const;
  return (
    <View style={{ width: largura, gap: 12 }}>
      <Animated.View style={[{ alignSelf: "flex-end", flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.12)", borderWidth: 1, borderColor: "rgba(255,255,255,0.22)" }, surgir(v[2]!)]}>
        <WifiOff size={14} color="#fff" /><Tx s={12} f={F.semi} cor="#fff">Funciona sem internet</Tx>
      </Animated.View>
      <Animated.View style={surgir(v[0]!)}>
        <Moldura style={{ gap: 14 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <View><Sobre>Antigo Testamento</Sobre><Tx s={20} f={F.extra} cor={AZUL}>Salmos 23</Tx></View>
            <View style={{ flexDirection: "row", borderRadius: 999, borderWidth: 1, borderColor: P.linha, padding: 3 }}>
              {["ARA", "NVI"].map((t, i) => <View key={t} style={{ paddingHorizontal: 11, paddingVertical: 5, borderRadius: 999, backgroundColor: i === 0 ? AZUL : "transparent" }}><Text style={{ fontFamily: F.negrito, fontSize: 11, color: i === 0 ? "#fff" : P.medio }}>{t}</Text></View>)}
            </View>
          </View>
          <Animated.View style={[{ gap: 10 }, surgir(v[1]!, 10)]}>
            {[1, 2, 3, 4].map((n) => {
              const destaque = n === 3;
              return (
                <Animated.View key={n} style={[{ flexDirection: "row", gap: 10, paddingVertical: destaque ? 8 : 0, paddingHorizontal: destaque ? 8 : 0, marginHorizontal: destaque ? -8 : 0, borderRadius: 12 }, destaque && { backgroundColor: fundo.interpolate({ inputRange: [0, 1], outputRange: ["rgba(217,230,239,0)", "rgba(217,230,239,1)"] }) }]}>
                  <Text style={{ fontFamily: F.negrito, fontSize: 11, color: CRUZ, width: 12, marginTop: -2 }}>{n}</Text>
                  <View style={{ flex: 1, gap: 7 }}><Barra w={LARG[n]!} cor={destaque ? "#B9CFDF" : P.linha} /><Barra w={LARG[n + 2]!} cor={destaque ? "#B9CFDF" : P.linha} /></View>
                  {destaque ? (
                    <View style={{ width: 16 }}>
                      {guardar ? <Bookmark size={16} color={AZUL} fill={AZUL} /> : null}
                      <Toque quando={3600} style={{ top: -15, left: -15 }} />
                    </View>
                  ) : null}
                </Animated.View>
              );
            })}
          </Animated.View>
        </Moldura>
      </Animated.View>
      <Animated.View style={[{ alignSelf: "center", flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: NOITE, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10, borderWidth: 1, borderColor: "rgba(255,255,255,0.2)" }, { opacity: toast, transform: [{ translateY: toast.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }]}>
        <Bookmark size={15} color="#fff" fill="#fff" /><Tx s={13} f={F.semi} cor="#fff">Versículo guardado</Tx>
      </Animated.View>
    </View>
  );
}

function CenaHinario({ largura }: PropsCena) {
  const v = useSequencia(2, 220);
  const busca = useDigitar("Deus", 900, 170);
  const lista = busca.length >= 2;
  const fav = useDepois(3400);
  const estrela = useTransicao(fav, 360);
  const HINOS = [[32, "Aleluia ao Deus Triúno"], [400, "Deus Buscou-me"], [61, "Justo és, Senhor!"]] as const;
  return (
    <View style={{ width: largura, gap: 12 }}>
      <Animated.View style={surgir(v[0]!)}>
        <Moldura style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 14 }}>
          <Search size={18} color={P.medio} />
          <Tx s={15} f={busca ? F.semi : F.regular} cor={busca ? P.grafite : P.medio} style={{ flex: 1 }}>{busca || "Número, título ou trecho"}</Tx>
          <View style={{ width: 2, height: 18, backgroundColor: AZUL, opacity: busca.length < 4 ? 1 : 0 }} />
        </Moldura>
      </Animated.View>
      <Animated.View style={surgir(v[1]!)}>
        <Moldura style={{ padding: 6, gap: 0 }}>
          {HINOS.map(([n, t], i) => (
            <View key={n} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 10, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: P.linha, opacity: lista || i > 1 ? 1 : 0.35 }}>
              <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: P.ceu, alignItems: "center", justifyContent: "center" }}><Text style={{ fontFamily: F.extra, fontSize: 15, color: AZUL }}>{n}</Text></View>
              <View style={{ flex: 1, gap: 2 }}><Tx s={14.5} f={F.negrito} linhas={1}>{t}</Tx><Tx s={12} cor={P.medio}>Salmos e Hinos</Tx></View>
              {i === 1 ? (
                <View>
                  <Animated.View style={{ transform: [{ scale: estrela.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.35, 1] }) }] }}>
                    <Star size={20} color={fav ? "#B0700F" : P.passado} fill={fav ? "#E5A84B" : "transparent"} />
                  </Animated.View>
                  <Toque quando={3400} style={{ top: -13, left: -13 }} />
                </View>
              ) : <Star size={20} color={P.passado} />}
            </View>
          ))}
        </Moldura>
      </Animated.View>
    </View>
  );
}

function CenaEscala({ largura }: PropsCena) {
  const v = useSequencia(2, 900, 300);
  const confirmou = useDepois(3700);
  const cor = useTransicao(confirmou);
  const dom = proximoDomingo();
  return (
    <View style={{ width: largura, gap: 14 }}>
      <Animated.View style={[{ opacity: v[0] }, { transform: [{ translateY: v[0]!.interpolate({ inputRange: [0, 1], outputRange: [-40, 0] }) }] }]}>
        <Aviso Icone={CalendarCheck} titulo="Você está na escala de domingo" texto="Louvor · Teclado, às 18h. Confirme a sua presença." />
      </Animated.View>
      <Animated.View style={surgir(v[1]!)}>
        <Moldura style={{ gap: 14 }}>
          <Exemplo />
          <View style={{ flexDirection: "row", gap: 14, alignItems: "center" }}>
            <View style={{ width: 56, paddingVertical: 8, borderRadius: 16, backgroundColor: P.ceu, alignItems: "center" }}>
              <Text style={{ fontFamily: F.negrito, fontSize: 10, letterSpacing: 1, color: AZUL }}>{MESES[dom.getMonth()]}</Text>
              <Text style={{ fontFamily: F.extra, fontSize: 24, color: AZUL, lineHeight: 28 }}>{dom.getDate()}</Text>
            </View>
            <View style={{ flex: 1, gap: 3 }}>
              <Tx s={16} f={F.negrito}>Culto de domingo</Tx>
              <Tx s={12.5} cor={P.medio}>18h · Louvor</Tx>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 }}><Music2 size={13} color="#1F64AD" /><Tx s={12.5} f={F.semi} cor="#1F64AD">Sua função: Teclado</Tx></View>
            </View>
          </View>
          {confirmou ? <Pilula texto="Confirmado" cor={P.ok} bg={P.okBg} /> : <Pilula texto="Aguardando você" cor={P.pend} bg={P.pendBg} />}
          <View>
            <Animated.View style={{ height: 46, borderRadius: 999, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: cor.interpolate({ inputRange: [0, 1], outputRange: [AZUL, P.ok] }) }}>
              <Check size={17} color="#fff" strokeWidth={2.6} />
              <Text style={{ fontFamily: F.negrito, fontSize: 12, letterSpacing: 1, textTransform: "uppercase", color: "#fff" }}>{confirmou ? "Presença confirmada" : "Confirmar presença"}</Text>
            </Animated.View>
            <Toque quando={3700} style={{ top: 0, left: "50%", marginLeft: -23 }} />
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}><Bell size={13} color={P.medio} /><Tx s={11.5} cor={P.medio}>Lembretes 6 dias, 2 dias e 2 horas antes</Tx></View>
        </Moldura>
      </Animated.View>
    </View>
  );
}

function CenaEquipe({ nome, largura }: PropsCena) {
  const v = useSequencia(3, 320);
  const abrir = useDepois(3300);
  const cifra = useTransicao(abrir, 520);
  const EQUIPE: [string, string, boolean][] = [["Ana Lima", "Vocal", true], ["Bruno Reis", "Violão", false], ["Carla Dias", "Bateria", false], [nome, "Teclado", false]];
  return (
    <View style={{ width: largura, gap: 12 }}>
      <Animated.View style={surgir(v[0]!)}>
        <Moldura style={{ gap: 10 }}>
          <Exemplo />
          <Sobre>Equipe do domingo</Sobre>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            {EQUIPE.map(([n, f, lider], i) => (
              <View key={i} style={{ alignItems: "center", gap: 5, width: (largura - 32) / 4 }}>
                <View>
                  <Iniciais nome={n} tam={44} cor={["#1F64AD", "#0B7F8F", "#6B4EA8", AZUL][i]} />
                  {lider ? <View style={{ position: "absolute", top: -6, right: -4, width: 20, height: 20, borderRadius: 10, backgroundColor: "#E5A84B", alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "#fff" }}><Crown size={10} color="#fff" /></View> : null}
                </View>
                <Tx s={11.5} f={F.negrito} linhas={1}>{i === 3 ? "Você" : n.split(" ")[0]}</Tx>
                <Tx s={10.5} cor={P.medio} linhas={1}>{f}</Tx>
              </View>
            ))}
          </View>
        </Moldura>
      </Animated.View>
      <Animated.View style={surgir(v[1]!)}>
        <Moldura style={{ padding: 6, gap: 0 }}>
          {([["Castelo Forte", "C"], ["A Voz de Jesus", "G"]] as const).map(([t, tom], i) => (
            <View key={t} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: P.linha, paddingHorizontal: 10, paddingVertical: 11, gap: 8 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <Music size={17} color="#1F64AD" />
                <Tx s={14} f={F.negrito} style={{ flex: 1 }}>{t}</Tx>
                <View style={{ paddingHorizontal: 9, paddingVertical: 3, borderRadius: 8, backgroundColor: "#E3EEFA" }}><Text style={{ fontFamily: F.negrito, fontSize: 12, color: "#1F64AD" }}>Tom {tom}</Text></View>
                {i === 0 ? <Toque quando={3300} style={{ right: 6, top: -12 }} /> : null}
              </View>
              {i === 0 ? (
                <Animated.View style={{ height: cifra.interpolate({ inputRange: [0, 1], outputRange: [0, 58] }), opacity: cifra, overflow: "hidden", gap: 4, paddingLeft: 27 }}>
                  <Text style={{ fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }), fontSize: 12.5, color: "#1F64AD", fontWeight: "700" }}>C        F      G     C</Text>
                  <Barra w="86%" h={7} />
                  <Text style={{ fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }), fontSize: 12.5, color: CRUZ, fontWeight: "700" }}>Am       F      G</Text>
                </Animated.View>
              ) : null}
            </View>
          ))}
        </Moldura>
      </Animated.View>
      <Animated.View style={[{ flexDirection: "row", alignItems: "center", gap: 10, alignSelf: "center", paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.12)", borderWidth: 1, borderColor: "rgba(255,255,255,0.22)" }, surgir(v[2]!)]}>
        <Repeat2 size={15} color="#fff" /><Tx s={12.5} f={F.semi} cor="#fff">Não pode ir? Peça troca pelo app</Tx>
      </Animated.View>
    </View>
  );
}

function CenaVotacao({ largura }: PropsCena) {
  const v = useSequencia(1, 0, 200);
  const escolheu = useDepois(2500);
  const votou = useDepois(4300);
  const barra = useTransicao(votou, 700);
  return (
    <View style={{ width: largura }}>
      <Animated.View style={surgir(v[0]!)}>
        <View style={{ borderRadius: 26, padding: 18, gap: 12, overflow: "hidden", backgroundColor: AZUL }}>
          <Degrade cores={[["#0B4F80", 0], ["#00436F", 0.5], ["#002A47", 1]]} angulo={160} />
          <View style={{ position: "absolute", top: 14, right: 14, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.16)" }}><Text style={{ fontFamily: F.negrito, fontSize: 9, letterSpacing: 1.2, color: "#fff" }}>EXEMPLO</Text></View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            {votou ? <Check size={14} color={CEU} /> : <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: CRUZ }} />}
            <Sobre cor={CEU}>{votou ? "Você já votou" : "Aberta · falta o seu voto"}</Sobre>
          </View>
          <Tx s={18} f={F.negrito} cor="#fff">Assembleia: calendário do próximo ano</Tx>
          <View style={{ gap: 8 }}>
            {["Aprovo", "Não aprovo", "Abstenção"].map((o, i) => {
              const sel = escolheu && i === 0;
              return (
                <View key={o} style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 11, borderRadius: 14, backgroundColor: sel ? "#fff" : "rgba(255,255,255,0.1)", borderWidth: 1, borderColor: sel ? "#fff" : "rgba(255,255,255,0.2)" }}>
                  <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: sel ? AZUL : "rgba(255,255,255,0.7)", alignItems: "center", justifyContent: "center" }}>{sel ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: AZUL }} /> : null}</View>
                  <Tx s={14} f={F.semi} cor={sel ? AZUL : "#fff"}>{o}</Tx>
                  {i === 0 ? <Toque quando={2500} style={{ left: 2, top: 0 }} /> : null}
                </View>
              );
            })}
          </View>
          <View>
            <View style={{ height: 44, borderRadius: 999, backgroundColor: votou ? "rgba(255,255,255,0.16)" : "#fff", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }}>
              {votou ? <Lock size={15} color="#fff" /> : null}
              <Text style={{ fontFamily: F.negrito, fontSize: 12, letterSpacing: 1, textTransform: "uppercase", color: votou ? "#fff" : AZUL }}>{votou ? "Voto registrado" : "Confirmar voto"}</Text>
            </View>
            <Toque quando={4300} style={{ top: -1, left: "50%", marginLeft: -23 }} />
          </View>
          <View style={{ gap: 6 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}><Tx s={11.5} cor={CEU}>Participação</Tx><Tx s={11.5} f={F.semi} cor="#fff">{votou ? "63%" : "62%"}</Tx></View>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.18)", overflow: "hidden" }}>
              <Animated.View style={{ height: 6, borderRadius: 3, backgroundColor: "#fff", width: barra.interpolate({ inputRange: [0, 1], outputRange: ["62%", "63%"] }) }} />
            </View>
          </View>
        </View>
      </Animated.View>
    </View>
  );
}

// desenho decorativo no lugar do QR (não é um código de verdade): 13 × 13, com os três quadros dos cantos
const QR = 13;
const PONTOS = Array.from({ length: QR * QR }, (_, k) => {
  const x = k % QR, y = Math.floor(k / QR);
  const quadro = (ox: number, oy: number) => {
    const dx = x - ox, dy = y - oy;
    if (dx < 0 || dy < 0 || dx > 4 || dy > 4) return null;
    return dx === 0 || dy === 0 || dx === 4 || dy === 4 || (dx === 2 && dy === 2);
  };
  const q = quadro(0, 0) ?? quadro(8, 0) ?? quadro(0, 8);
  if (q !== null) return q;
  if ((x === 5 && y < 6) || (y === 5 && x < 6) || (x === 7 && y < 6) || (y === 7 && x < 6)) return false; // respiro em volta dos quadros
  return ((x * 7 + y * 13 + x * y * 3) % 5) < 2;
});

function CenaOfertar({ largura }: PropsCena) {
  const v = useSequencia(1, 0, 150);
  const valor = useDigitar("100,00", 700, 150);
  const gerou = useDepois(2400);
  const copiou = useDepois(4300);
  const qr = useTransicao(gerou, 520);
  const toast = useTransicao(copiou, 500);
  return (
    <View style={{ width: largura, gap: 14 }}>
      <Animated.View style={surgir(v[0]!)}>
        <Moldura style={{ gap: 14, paddingVertical: 18 }}>
          <Sobre>Dízimos e ofertas</Sobre>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {["Dízimo", "Oferta", "Missões"].map((t, k) => <View key={t} style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: k === 0 ? AZUL : P.linha, backgroundColor: k === 0 ? AZUL : "transparent" }}><Text style={{ fontFamily: F.semi, fontSize: 12.5, color: k === 0 ? "#fff" : P.grafite }}>{t}</Text></View>)}
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", borderBottomWidth: 2, borderBottomColor: AZUL, paddingBottom: 4 }}>
            <Text style={{ fontFamily: F.semi, fontSize: 20, color: P.medio, marginRight: 8 }}>R$</Text>
            <Text style={{ fontFamily: F.extra, fontSize: 30, color: valor ? P.grafite : P.linha }}>{valor || "0,00"}</Text>
          </View>
          <Animated.View style={{ alignItems: "center", gap: 12, opacity: qr, height: qr.interpolate({ inputRange: [0, 1], outputRange: [0, 200] }), overflow: "hidden" }}>
            <View style={{ padding: 10, borderRadius: 16, borderWidth: 1, borderColor: P.linha, flexDirection: "row", flexWrap: "wrap", width: QR * 9 + 20 + 2 }}>
              {PONTOS.map((on, k) => <View key={k} style={{ width: 9, height: 9, borderRadius: 1.5, backgroundColor: on ? NOITE : "transparent" }} />)}
            </View>
            <View style={{ alignSelf: "stretch" }}>
              <View style={{ height: 44, borderRadius: 999, backgroundColor: AZUL, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }}>
                <Copy size={16} color="#fff" /><Text style={{ fontFamily: F.negrito, fontSize: 12, letterSpacing: 1, textTransform: "uppercase", color: "#fff" }}>Copiar Pix copia e cola</Text>
              </View>
              <Toque quando={4300} style={{ top: -1, left: "50%", marginLeft: -23 }} />
            </View>
          </Animated.View>
          {!gerou ? (
            <View>
              <View style={{ height: 44, borderRadius: 999, backgroundColor: AZUL, alignItems: "center", justifyContent: "center" }}><Text style={{ fontFamily: F.negrito, fontSize: 12, letterSpacing: 1, textTransform: "uppercase", color: "#fff" }}>Gerar Pix</Text></View>
              <Toque quando={2400} style={{ top: -1, left: "50%", marginLeft: -23 }} />
            </View>
          ) : null}
        </Moldura>
      </Animated.View>
      <Animated.View style={[{ alignSelf: "center", flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: NOITE, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10, borderWidth: 1, borderColor: "rgba(255,255,255,0.2)" }, { opacity: toast, transform: [{ translateY: toast.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }]}>
        <Check size={15} color="#fff" /><Tx s={13} f={F.semi} cor="#fff">Código copiado · é só colar no banco</Tx>
      </Animated.View>
    </View>
  );
}

function CenaGabinete({ largura }: PropsCena) {
  const v = useSequencia(2, 600, 200);
  const assunto = useDepois(1500);
  const hora = useDepois(2700);
  const pediu = useDepois(3900);
  const confirmou = useDepois(5300);
  const av = useTransicao(confirmou, 520);
  const chip = (t: string, on: boolean, larg?: number) => (
    <View style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 1, minWidth: larg, alignItems: "center", borderColor: on ? AZUL : P.linha, backgroundColor: on ? AZUL : "transparent" }}>
      <Text style={{ fontFamily: F.semi, fontSize: 12.5, color: on ? "#fff" : P.grafite }}>{t}</Text>
    </View>
  );
  return (
    <View style={{ width: largura, gap: 12 }}>
      <Animated.View style={[{ opacity: av }, { transform: [{ translateY: av.interpolate({ inputRange: [0, 1], outputRange: [-30, 0] }) }] }]}>
        <Aviso Icone={Briefcase} titulo="Gabinete confirmado" texto="Pr. Hilário José · terça, 14:45. Você recebe um lembrete na véspera." />
      </Animated.View>
      <Animated.View style={surgir(v[0]!)}>
        <Moldura style={{ gap: 12 }}>
          <Exemplo />
          <Sobre>Marcar gabinete</Sobre>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Iniciais nome="Hilário José" tam={42} cor={NOITE} />
            <View style={{ flex: 1 }}><Tx s={15} f={F.negrito}>Pr. Hilário José</Tx><Tx s={12} cor={P.medio}>Pastor-Presidente</Tx></View>
          </View>
          <View style={{ gap: 6 }}>
            <View>{chip("Assuntos pessoais", assunto)}<Toque quando={1500} style={{ top: -4, left: 40 }} /></View>
            {chip("Assuntos administrativos da igreja", false)}
          </View>
          <Animated.View style={[{ flexDirection: "row", gap: 6 }, surgir(v[1]!, 10)]}>
            {["14:00", "14:45", "15:30", "16:15"].map((h, k) => <View key={h}>{chip(h, hora && k === 1, 58)}{k === 1 ? <Toque quando={2700} style={{ top: -6, left: 6 }} /> : null}</View>)}
          </Animated.View>
          <View>
            <View style={{ height: 44, borderRadius: 999, backgroundColor: pediu ? P.ok : AZUL, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8 }}>
              {pediu ? <Check size={16} color="#fff" strokeWidth={2.6} /> : null}
              <Text style={{ fontFamily: F.negrito, fontSize: 12, letterSpacing: 1, textTransform: "uppercase", color: "#fff" }}>{pediu ? "Pedido enviado" : "Pedir este horário"}</Text>
            </View>
            <Toque quando={3900} style={{ top: -1, left: "50%", marginLeft: -23 }} />
          </View>
        </Moldura>
      </Animated.View>
    </View>
  );
}

function CenaPalavra({ largura }: PropsCena) {
  const v = useSequencia(2, 700, 150);
  const lidos = [useDepois(1600), useDepois(2600), useDepois(3600)];
  return (
    <View style={{ width: largura, gap: 12 }}>
      <Animated.View style={surgir(v[0]!)}>
        <Moldura style={{ gap: 10 }}>
          <Exemplo />
          <Sobre>Plano de leitura · dia 12</Sobre>
          <Tx s={17} f={F.negrito}>Novo Testamento em 90 dias</Tx>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: P.ceu, overflow: "hidden" }}><View style={{ width: lidos[2] ? "14%" : "12%", height: 6, backgroundColor: AZUL }} /></View>
          {["Mateus 26", "Mateus 27", "Mateus 28"].map((c, k) => (
            <View key={c} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View>
                <View style={{ width: 22, height: 22, borderRadius: 7, borderWidth: 1.5, borderColor: lidos[k] ? P.ok : P.linha, backgroundColor: lidos[k] ? P.ok : "transparent", alignItems: "center", justifyContent: "center" }}>{lidos[k] ? <Check size={14} color="#fff" strokeWidth={3} /> : null}</View>
                <Toque quando={1600 + k * 1000} style={{ top: -12, left: -12 }} />
              </View>
              <Tx s={14} f={F.semi} cor={lidos[k] ? P.medio : P.grafite} style={lidos[k] ? { textDecorationLine: "line-through" } : undefined}>{c}</Tx>
            </View>
          ))}
          {lidos[2] ? <Pilula texto="12 dias seguidos" cor={P.ok} bg={P.okBg} /> : null}
        </Moldura>
      </Animated.View>
      <Animated.View style={surgir(v[1]!)}>
        <View style={{ borderRadius: 22, padding: 16, gap: 6, backgroundColor: AZUL, borderWidth: 1, borderColor: "rgba(217,230,239,0.35)", overflow: "hidden" }}>
          <Sobre cor="rgba(255,255,255,0.7)">Sermão de domingo</Sobre>
          <Tx s={17} f={F.negrito} cor="#fff">A luz que veio ao mundo</Tx>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><Mic size={13} color="#fff" /><Tx s={12.5} cor="rgba(255,255,255,0.85)">Esboço, versículos e as suas anotações</Tx></View>
        </View>
      </Animated.View>
    </View>
  );
}

function CenaAvisos({ largura }: PropsCena) {
  const v = useSequencia(4, 420, 200);
  const escuro = useDepois(3600);
  const t = useTransicao(escuro, 600);
  return (
    <View style={{ width: largura, gap: 10 }}>
      <Animated.View style={surgir(v[0]!, -16)}><Aviso Icone={FileText} titulo="Boletim de domingo publicado" texto="Toque para ler a pastoral e os avisos." /></Animated.View>
      <Animated.View style={surgir(v[1]!, -16)}><Aviso Icone={Vote} titulo="Nova votação aberta" texto="Participe da assembleia pelo app." /></Animated.View>
      <Animated.View style={[surgir(v[2]!), { marginTop: 6 }]}>
        <Animated.View style={{ borderRadius: 26, padding: 16, gap: 14, backgroundColor: t.interpolate({ inputRange: [0, 1], outputRange: [P.branco, "#121C26"] }) }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Moon size={19} color={escuro ? "#8FB6D3" : AZUL} />
            <Animated.Text style={{ flex: 1, fontFamily: F.semi, fontSize: 14, color: t.interpolate({ inputRange: [0, 1], outputRange: [P.grafite, "#E6EDF3"] }) }}>Modo escuro</Animated.Text>
            <View>
              <Animated.View style={{ width: 46, height: 28, borderRadius: 14, padding: 3, backgroundColor: t.interpolate({ inputRange: [0, 1], outputRange: [P.ceu, "#1C5C8F"] }) }}>
                <Animated.View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: "#fff", transform: [{ translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, 18] }) }] }} />
              </Animated.View>
              <Toque quando={3600} style={{ top: -9, left: 0 }} />
            </View>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Text style={{ fontFamily: F.negrito, fontSize: 16, color: escuro ? "#8FB6D3" : AZUL, width: 19, textAlign: "center" }}>A</Text>
            <Animated.Text style={{ flex: 1, fontFamily: F.semi, fontSize: 14, color: t.interpolate({ inputRange: [0, 1], outputRange: [P.grafite, "#E6EDF3"] }) }}>Tamanho da letra</Animated.Text>
            {[1, 2, 3].map((n) => <View key={n} style={{ width: 26, height: 26, borderRadius: 8, alignItems: "center", justifyContent: "center", backgroundColor: n === 3 ? AZUL : "transparent", borderWidth: 1, borderColor: n === 3 ? AZUL : escuro ? "#22313F" : P.linha }}><Text style={{ fontFamily: F.negrito, fontSize: 8 + n * 2, color: n === 3 ? "#fff" : escuro ? "#E6EDF3" : P.grafite }}>A</Text></View>)}
          </View>
          <Animated.View style={[{ flexDirection: "row", alignItems: "center", gap: 12 }, { opacity: v[3] }]}>
            <Fingerprint size={19} color={escuro ? "#8FB6D3" : AZUL} />
            <Animated.Text style={{ flex: 1, fontFamily: F.semi, fontSize: 14, color: t.interpolate({ inputRange: [0, 1], outputRange: [P.grafite, "#E6EDF3"] }) }}>Entrar com biometria</Animated.Text>
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

function CenaFim({ largura }: PropsCena) {
  const [a, b, c] = useSequencia(3, 260, 150);
  const pulso = useState(() => new Animated.Value(0))[0];
  useEffect(() => { const l = Animated.loop(Animated.timing(pulso, { toValue: 1, duration: 2200, easing: Easing.out(Easing.quad), useNativeDriver: nativo })); l.start(); return () => l.stop(); }, [pulso]);
  return (
    <View style={{ width: largura, alignItems: "center", gap: 26 }}>
      <View style={{ width: 150, height: 150, alignItems: "center", justifyContent: "center" }}>
        <Animated.View style={{ position: "absolute", width: 150, height: 150, borderRadius: 75, borderWidth: 2, borderColor: "rgba(255,255,255,0.5)", opacity: pulso.interpolate({ inputRange: [0, 1], outputRange: [0.8, 0] }), transform: [{ scale: pulso.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1.25] }) }] }} />
        <Animated.View style={{ width: 112, height: 112, borderRadius: 56, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", opacity: a, transform: [{ scale: a!.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }] }}>
          <Check size={54} color={AZUL} strokeWidth={2.8} />
        </Animated.View>
      </View>
      <Animated.View style={[{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 11, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.1)", borderWidth: 1, borderColor: "rgba(255,255,255,0.2)" }, surgir(b!)]}>
        <Sparkles size={16} color="#fff" /><Tx s={13} f={F.semi} cor="#fff">Rever o tour: Mais › Conhecer o app</Tx>
      </Animated.View>
      <Animated.View style={[{ opacity: c }]}><Logo tipo="simbolo" negativo largura={74} /></Animated.View>
    </View>
  );
}

// ───────────────────────── o roteiro ─────────────────────────

type Passo = { chip: string; Icone: typeof Home; titulo: (p: { nome: string; modo: ModoTour }) => string; texto: (p: { modo: ModoTour }) => string; Cena: (p: PropsCena) => ReactNode };

const PASSOS: Passo[] = [
  {
    chip: "", Icone: Sparkles,
    titulo: ({ nome, modo }) => (modo === "novidade" ? "Conheça o app por dentro" : `Olá, ${nome}!`),
    texto: ({ modo }) => (modo === "novidade" ? "Preparamos um tour rápido com tudo o que o aplicativo da igreja faz, inclusive o que você talvez ainda não usou." : "Este é o aplicativo da 1ª IEC Brasília. Em um minuto, veja tudo o que dá para fazer nele."),
    Cena: CenaAbertura,
  },
  { chip: "Início", Icone: Home, titulo: () => "A semana da igreja na tela inicial", texto: () => "O boletim, os avisos e uma central de atalhos: boletim, agenda, ofertas, Bíblia, gabinete, leitura, sermão e eventos, a um toque.", Cena: CenaInicio },
  { chip: "Bíblia", Icone: BookOpen, titulo: () => "Bíblia ARA e NVI, até sem internet", texto: () => "Leia, pesquise e guarde os seus versículos preferidos. As duas versões ficam salvas no seu celular.", Cena: CenaBiblia },
  { chip: "Hinário", Icone: Music, titulo: () => "Salmos e Hinos na palma da mão", texto: () => "Encontre qualquer hino pelo número, pelo título ou por um trecho da letra, e marque os seus favoritos.", Cena: CenaHinario },
  { chip: "Escalas", Icone: CalendarCheck, titulo: () => "As escalas dos ministérios no app", texto: () => "Quem serve recebe a escala, confirma a presença com um toque e ganha lembretes antes do culto. Veja um exemplo.", Cena: CenaEscala },
  { chip: "Escalas", Icone: Users, titulo: () => "Equipe, repertório e cifras", texto: () => "Veja quem vai servir com você, as músicas com tom e cifra, e peça troca se precisar. Quem lidera tem uma área só para a gestão da equipe.", Cena: CenaEquipe },
  { chip: "Participar", Icone: Vote, titulo: () => "Vote nas assembleias pelo celular", texto: () => "Quando a igreja abre uma votação, você recebe um aviso e vota com segurança, de onde estiver.", Cena: CenaVotacao },
  { chip: "Ofertar", Icone: HandHeart, titulo: () => "Dízimos e ofertas com Pix", texto: () => "Escolha dízimo, oferta ou missões, digite o valor e pague com Pix copia e cola ou QR Code, no app do seu banco.", Cena: CenaOfertar },
  { chip: "Gabinete", Icone: Briefcase, titulo: () => "Converse com o pastor", texto: () => "Escolha o pastor, o assunto e um horário livre no gabinete. Ele confirma ou sugere outro horário, e você é avisado no celular.", Cena: CenaGabinete },
  { chip: "Palavra", Icone: BookOpen, titulo: () => "Plano de leitura e sermão de domingo", texto: () => "Siga um plano diário de leitura com lembrete e acompanhe o esboço do sermão, com os versículos e as suas anotações.", Cena: CenaPalavra },
  { chip: "Do seu jeito", Icone: Bell, titulo: () => "Avisos na hora e o app do seu jeito", texto: () => "Receba os avisos da igreja, use o modo escuro, aumente a letra e entre com a sua biometria.", Cena: CenaAvisos },
  { chip: "Pronto", Icone: Check, titulo: () => "Tudo pronto!", texto: () => "Que este aplicativo ajude você a caminhar junto com a igreja todos os dias.", Cena: CenaFim },
];

// ───────────────────────── o tour ─────────────────────────

export function Tour({ modo, nome, aoFechar }: { modo: ModoTour; nome: string; aoFechar: () => void }) {
  const { width: W, height: H } = useWindowDimensions();
  const ins = useSafeAreaInsets();
  const [i, setI] = useState(0);
  const [pausado, setPausado] = useState(false);
  const [leitor, setLeitor] = useState(false);
  const prog = useState(() => new Animated.Value(0))[0];
  const entrada = useState(() => new Animated.Value(0))[0];
  const segurou = useRef(false);
  const ultimo = i === PASSOS.length - 1;
  const passo = PASSOS[i]!;
  const largura = Math.min(W - 48, 360);
  const compacto = H < 720;

  useEffect(() => { AccessibilityInfo.isScreenReaderEnabled().then(setLeitor).catch(() => {}); }, []);

  const ir = useCallback((n: number) => {
    if (n < 0) return;
    if (n >= PASSOS.length) { aoFechar(); return; }
    if (nativo) Haptics.selectionAsync().catch(() => {});
    setPausado(false);
    setI(n);
  }, [aoFechar]);

  // a barra do passo atual enche no tempo da cena e passa para o próximo
  const rodar = useCallback((de: number) => {
    if (leitor || ultimo) return;
    Animated.timing(prog, { toValue: 1, duration: DURACAO * (1 - de), easing: Easing.linear, useNativeDriver: false }).start(({ finished }) => { if (finished) ir(i + 1); });
  }, [prog, ir, i, ultimo, leitor]);
  useEffect(() => {
    prog.setValue(ultimo ? 1 : 0);
    entrada.setValue(0);
    Animated.timing(entrada, { toValue: 1, duration: 520, easing: sai, useNativeDriver: nativo }).start();
    rodar(0);
    return () => prog.stopAnimation();
  }, [i]); // eslint-disable-line react-hooks/exhaustive-deps

  const pausar = () => { setPausado(true); prog.stopAnimation(); };
  const continuar = () => { setPausado(false); prog.stopAnimation((v) => rodar(v)); };

  const titulo = passo.titulo({ nome, modo });
  const chip = i === 0 ? (modo === "novidade" ? "Novidade no app" : "Bem-vindo") : passo.chip;
  const Icone = passo.Icone;

  return (
    <Modal visible animationType="fade" statusBarTranslucent onRequestClose={aoFechar}>
      <View style={{ flex: 1, backgroundColor: NOITE }}>
        <Degrade cores={[["#0B4F80", 0], ["#00436F", 0.38], ["#002A47", 0.85]]} angulo={170} />
        <Ondas opacidade={0.08} />

        {/* progresso + fechar */}
        <View style={{ paddingTop: ins.top + 10, paddingHorizontal: 16, gap: 12 }}>
          <View style={{ flexDirection: "row", gap: 4 }}>
            {PASSOS.map((_, k) => (
              <View key={k} style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.22)", overflow: "hidden" }}>
                {k < i ? <View style={{ flex: 1, backgroundColor: "#fff" }} /> : k === i ? <Animated.View style={{ height: 3, backgroundColor: "#fff", width: prog.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }) }} /> : null}
              </View>
            ))}
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", minHeight: 32 }}>
            <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 8 }}>
              <View style={{ width: 4, height: 16, backgroundColor: CRUZ }} />
              <Text style={{ fontFamily: F.negrito, fontSize: 11, letterSpacing: 1.8, textTransform: "uppercase", color: CEU }}>{chip}</Text>
              <Icone size={13} color={CEU} />
              {pausado ? <Pause size={13} color={CEU} /> : null}
            </View>
            {!ultimo ? (
              <Pressable onPress={aoFechar} hitSlop={10} accessibilityRole="button" accessibilityLabel="Pular o tour" style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.12)" }}>
                <Text style={{ fontFamily: F.semi, fontSize: 12.5, color: "#fff" }}>Pular</Text><X size={14} color="#fff" />
              </Pressable>
            ) : null}
          </View>
        </View>

        {/* cena: toque à direita avança, à esquerda volta, segurar pausa */}
        <Pressable
          style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 8 }}
          onPressIn={() => { segurou.current = false; }}
          onLongPress={() => { segurou.current = true; pausar(); }}
          delayLongPress={260}
          onPressOut={() => { if (segurou.current) continuar(); }}
          onPress={(e) => { if (segurou.current) return; if (e.nativeEvent.locationX < W * 0.3) ir(i - 1); else if (!ultimo) ir(i + 1); }}
          accessible={false}
        >
          <Animated.View key={i} style={{ opacity: entrada, transform: [{ translateY: entrada.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }, { scale: compacto ? 0.88 : 1 }] }} pointerEvents="none">
            <passo.Cena nome={nome} largura={largura} />
          </Animated.View>
        </Pressable>

        {/* texto e navegação */}
        <Animated.View style={{ paddingHorizontal: 24, paddingBottom: ins.bottom + 18, gap: compacto ? 10 : 14, opacity: entrada }}>
          <View style={{ gap: 8 }} accessible accessibilityLiveRegion="polite">
            <Text style={{ fontFamily: F.extra, fontSize: compacto ? 23 : 26, lineHeight: compacto ? 29 : 32, color: "#fff" }}>{titulo}</Text>
            <Text style={{ fontFamily: F.regular, fontSize: compacto ? 14 : 15, lineHeight: compacto ? 20 : 22, color: "#D9E6EFE6" }}>{passo.texto({ modo })}</Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginTop: 4 }}>
            {i > 0 ? (
              <Pressable onPress={() => ir(i - 1)} accessibilityRole="button" accessibilityLabel="Voltar" style={{ width: 52, height: 52, borderRadius: 26, borderWidth: 1, borderColor: "rgba(255,255,255,0.3)", alignItems: "center", justifyContent: "center" }}>
                <ChevronLeft size={22} color="#fff" />
              </Pressable>
            ) : null}
            <Pressable onPress={() => ir(i + 1)} accessibilityRole="button" style={({ pressed }) => ({ flex: 1, height: 52, borderRadius: 26, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8, opacity: pressed ? 0.85 : 1 })}>
              <Text style={{ fontFamily: F.negrito, fontSize: 13, letterSpacing: 1.2, textTransform: "uppercase", color: AZUL }}>{ultimo ? "Começar a usar" : i === 0 ? "Começar o tour" : "Próximo"}</Text>
              {ultimo ? <Check size={17} color={AZUL} strokeWidth={2.6} /> : <ChevronRight size={18} color={AZUL} />}
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}
