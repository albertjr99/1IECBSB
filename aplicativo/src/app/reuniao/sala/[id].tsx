/**
 * Sala da reunião online, dentro do app: a página da igreja (reuniao-sala.html)
 * monta o vídeo do Daily com as cores da marca. Link individual pedido ao
 * servidor só para quem participa; antes da hora, conta e entra sozinho.
 */
import { useKeepAwake } from "expo-keep-awake";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ChevronLeft, Clock, Video } from "lucide-react-native";
import { createElement, useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Linking, PermissionsAndroid, Platform, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { M } from "@/componentes/escalas/Pecas";
import { API } from "@/lib/api";
import { lerCache, gravarCache } from "@/lib/cache";
import { entrarReuniao, horaReuniao, paginaDaSala } from "@/lib/reunioes";
import { F } from "@/lib/tema";

// o WebView não existe na versão web do app: lá a sala abre numa moldura (iframe)
// eslint-disable-next-line @typescript-eslint/no-require-imports
const WebView = Platform.OS === "web" ? null : (require("react-native-webview") as typeof import("react-native-webview")).WebView;
const NOITE = "#002A47";
const hostDe = (u: string) => /^https:\/\/([^/?#:]+)/i.exec(u)?.[1]?.toLowerCase() ?? "";

type Etapa = "carregando" | "permissao" | "negada" | "esperando" | "sala" | "erro";

export default function Sala() {
  useKeepAwake();
  const ins = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [etapa, setEtapa] = useState<Etapa>("carregando");
  const [pagina, setPagina] = useState("");
  const [erro, setErro] = useState("");
  const [liberaEm, setLiberaEm] = useState("");
  const [agora, setAgora] = useState(0);
  const sair = useCallback(() => (router.canGoBack() ? router.back() : router.replace(`/reuniao/${id}`)), [id]);

  const entrar = useCallback(async () => {
    setEtapa("carregando");
    try {
      const r = await entrarReuniao(id);
      if ("cedo" in r) { setLiberaEm(r.liberaEm); setEtapa("esperando"); return; }
      setPagina(paginaDaSala(r.url, r.titulo));
      setEtapa("sala");
    } catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível abrir a sala."); setEtapa("erro"); }
  }, [id]);

  // câmera e microfone: no Android o app pede antes (uma explicação na 1ª vez)
  const iniciar = useCallback(async () => {
    if (Platform.OS === "android") {
      const [cam, mic] = await Promise.all([PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.CAMERA), PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO)]);
      if (!cam || !mic) { setEtapa("permissao"); return; }
    } else if (Platform.OS === "ios" && !(await lerCache<boolean>("reuniao-permissoes"))) { setEtapa("permissao"); return; }
    void entrar();
  }, [entrar]);
  useEffect(() => { const t = setTimeout(() => { void iniciar(); }, 0); return () => clearTimeout(t); }, [iniciar]);

  const permitir = async () => {
    gravarCache("reuniao-permissoes", true);
    if (Platform.OS === "android") {
      const r = await PermissionsAndroid.requestMultiple([PermissionsAndroid.PERMISSIONS.CAMERA, PermissionsAndroid.PERMISSIONS.RECORD_AUDIO]);
      if (!Object.values(r).every((v) => v === PermissionsAndroid.RESULTS.GRANTED)) { setEtapa("negada"); return; }
    }
    void entrar();
  };

  // espera a sala abrir e entra sozinho
  useEffect(() => {
    if (etapa !== "esperando") return;
    const t = setInterval(() => { const n = Date.now(); if (n >= Date.parse(liberaEm) + 1000) { clearInterval(t); void entrar(); } else setAgora(n); }, 1000);
    return () => clearInterval(t);
  }, [etapa, liberaEm, entrar]);

  // web: a página da sala avisa quando a pessoa sai
  useEffect(() => {
    if (Platform.OS !== "web" || etapa !== "sala") return;
    const ouvir = (ev: MessageEvent) => { if (ev.data?.tipo === "iecb-reuniao" && ev.data.evento === "fechar") sair(); };
    window.addEventListener("message", ouvir);
    return () => window.removeEventListener("message", ouvir);
  }, [etapa, sair]);

  const permitidos = [hostDe(API), "daily.co"];
  const pode = (url: string) => { if (!url || /^(about|blob|data):/.test(url)) return true; const h = hostDe(url); return permitidos.some((d) => h === d || h.endsWith(`.${d}`)); };

  let corpo: React.ReactNode;
  if (etapa === "sala" && pagina) {
    corpo = Platform.OS === "web" || !WebView
      ? createElement("iframe", { src: pagina, title: "Reunião online", allow: "camera; microphone; display-capture; autoplay; fullscreen; clipboard-write", style: { border: 0, width: "100%", height: "100%", background: NOITE } })
      : (
        <WebView source={{ uri: pagina }} style={{ flex: 1, backgroundColor: NOITE }} originWhitelist={["https://*"]}
          onShouldStartLoadWithRequest={(req) => pode(req.url)}
          onMessage={(ev) => { try { const m = JSON.parse(ev.nativeEvent.data) as { tipo?: string; evento?: string }; if (m.tipo === "iecb-reuniao" && m.evento === "fechar") sair(); } catch { /* outra mensagem */ } }}
          javaScriptEnabled domStorageEnabled allowsInlineMediaPlayback mediaPlaybackRequiresUserAction={false} mediaCapturePermissionGrantType="grant"
          allowsFullscreenVideo allowsBackForwardNavigationGestures={false} allowsLinkPreview={false} setSupportMultipleWindows={false}
          javaScriptCanOpenWindowsAutomatically={false} allowFileAccess={false} geolocationEnabled={false}
          startInLoadingState renderLoading={() => <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center", backgroundColor: NOITE }}><ActivityIndicator color="#fff" size="large" /></View>}
          onError={() => { setErro("A conexão com a sala falhou. Confira a internet e tente de novo."); setEtapa("erro"); }} />
      );
  } else {
    const falta = liberaEm && agora ? Math.max(0, Math.ceil((Date.parse(liberaEm) - agora) / 60000)) : 0;
    corpo = (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 16, padding: 28 }}>
        {etapa === "carregando" ? <><ActivityIndicator color="#fff" size="large" /><Text style={estilo.msg}>Preparando a sala…</Text></> : null}
        {etapa === "permissao" || etapa === "negada" ? (
          <>
            <Video size={44} color="#D9E6EF" />
            <Text style={estilo.tit}>Câmera e microfone</Text>
            <Text style={estilo.msg}>Para a reunião por vídeo, o app usa a câmera e o microfone só enquanto você estiver na sala. Nada é gravado. Você pode desligar os dois lá dentro quando quiser.</Text>
            {etapa === "negada" ? <Text style={[estilo.msg, { color: "#F5C6C8" }]}>O acesso foi negado. Abra os ajustes do aparelho e permita câmera e microfone para o app da igreja.</Text> : null}
            <Pressable onPress={() => void permitir()} style={estilo.botao}><Text style={estilo.botaoTxt}>Permitir e entrar</Text></Pressable>
            {etapa === "negada" ? <Pressable onPress={() => Linking.openSettings().catch(() => {})} style={{ padding: 8 }}><Text style={[estilo.msg, { textDecorationLine: "underline" }]}>Abrir os ajustes do aparelho</Text></Pressable> : null}
          </>
        ) : null}
        {etapa === "esperando" ? (
          <>
            <Clock size={44} color="#D9E6EF" />
            <Text style={estilo.tit}>{falta <= 1 ? "A sala abre em instantes" : `A sala abre em ${falta} min`}</Text>
            <Text style={estilo.msg}>Abre às {horaReuniao(liberaEm)}. Pode deixar esta tela aberta: você entra sozinho(a) na hora. Se puder, use fones de ouvido.</Text>
          </>
        ) : null}
        {etapa === "erro" ? (
          <>
            <Text style={estilo.tit}>Não foi possível entrar</Text>
            <Text style={estilo.msg}>{erro}</Text>
            <Pressable onPress={() => void iniciar()} style={estilo.botao}><Text style={estilo.botaoTxt}>Tentar de novo</Text></Pressable>
          </>
        ) : null}
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: NOITE, paddingTop: ins.top, paddingBottom: etapa === "sala" ? 0 : ins.bottom }}>
      <StatusBar style="light" />
      {etapa !== "sala" ? (
        <Pressable onPress={sair} accessibilityLabel="Voltar" hitSlop={10} style={{ position: "absolute", top: ins.top + 8, left: 14, zIndex: 2, width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(217,230,239,0.14)" }}>
          <ChevronLeft size={22} color="#fff" />
        </Pressable>
      ) : null}
      {corpo}
      {etapa === "sala" && Platform.OS !== "web" ? <View style={{ height: ins.bottom, backgroundColor: NOITE }} /> : null}
    </View>
  );
}

const estilo = {
  tit: { fontFamily: F.negrito, fontSize: 21, color: "#fff", textAlign: "center" as const },
  msg: { fontFamily: F.medio, fontSize: 14.5, lineHeight: 22, color: "#D9E6EF", textAlign: "center" as const, maxWidth: 340 },
  botao: { marginTop: 6, height: 50, paddingHorizontal: 28, borderRadius: 999, backgroundColor: "#fff", alignItems: "center" as const, justifyContent: "center" as const },
  botaoTxt: { fontFamily: F.negrito, fontSize: 15, color: M.noite },
};
