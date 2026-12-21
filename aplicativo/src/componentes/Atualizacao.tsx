/**
 * Atualização obrigatória.
 * - Android (APK fora da loja; não vale na versão da Google Play, que se atualiza
 *   só pela loja): ao abrir e ao voltar para o app, consulta
 *   /app/versao-android.json no site. Se houver versão mais nova marcada como
 *   obrigatória, mostra uma tela que bloqueia o app até instalar a nova.
 * - iPhone (tela de início): a página é sempre a do site; quando sai versão
 *   nova enquanto o app estava aberto, recarrega sozinho ao voltar para ele.
 */
import Constants from "expo-constants";
import { Download } from "lucide-react-native";
import { useEffect, useState } from "react";
import { AppState, Linking, Platform, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { API } from "@/lib/api";
import { F, NOITE } from "@/lib/tema";
import { Botao, Logo } from "./ui";

type Versao = { versionCode: number; versao: string; url: string; obrigatoria?: boolean; novidades?: string };

const meuCodigo = () => Number((Constants.expoConfig?.android as { versionCode?: number } | undefined)?.versionCode ?? 0);
/** "play" na versão da Google Play; "apk" no arquivo instalado direto. */
const canal = () => (Constants.expoConfig?.extra as { canal?: string } | undefined)?.canal ?? "apk";
const base = () => (API || (typeof location !== "undefined" ? location.origin : ""));

/** No Android: a versão que precisa ser instalada (ou null). */
export function useAtualizacaoObrigatoria() {
  const [nova, setNova] = useState<Versao | null>(null);
  useEffect(() => {
    if (Platform.OS !== "android" || canal() === "play") return;
    const conferir = () =>
      fetch(`${base()}/app/versao-android.json?t=${Date.now()}`, { cache: "no-store" })
        .then((r) => (r.ok ? (r.json() as Promise<Versao>) : null))
        .then((v) => setNova(v && v.obrigatoria !== false && v.versionCode > meuCodigo() && /^https:\/\//.test(v.url) ? v : null))
        .catch(() => {}); // sem internet: segue com a versão instalada
    conferir();
    const s = AppState.addEventListener("change", (e) => { if (e === "active") conferir(); });
    return () => s.remove();
  }, []);
  return nova;
}

/** No iPhone (web): recarrega quando o site publicou uma versão nova do app. */
export function useRecarregarQuandoMudar() {
  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    const atual = [...document.scripts].map((s) => s.src).find((s) => /\/_expo\/static\/js\/web\/entry-/.test(s));
    if (!atual) return;
    const nome = (t: string) => /\/_expo\/static\/js\/web\/entry-[^"']+\.js/.exec(t)?.[0];
    const conferir = () => {
      if (document.visibilityState !== "visible") return;
      fetch(`/app/index.html?t=${Date.now()}`, { cache: "no-store" })
        .then((r) => (r.ok ? r.text() : ""))
        .then((html) => { const n = nome(html); if (n && !atual.endsWith(n)) location.reload(); })
        .catch(() => {});
    };
    document.addEventListener("visibilitychange", conferir);
    const t = setInterval(conferir, 30 * 60_000);
    return () => { document.removeEventListener("visibilitychange", conferir); clearInterval(t); };
  }, []);
}

export function TelaAtualizar({ v }: { v: Versao }) {
  const ins = useSafeAreaInsets();
  const [abriu, setAbriu] = useState(false);
  return (
    <View style={{ flex: 1, backgroundColor: NOITE, paddingTop: ins.top + 48, paddingBottom: ins.bottom + 28, paddingHorizontal: 26, justifyContent: "space-between" }}>
      <View style={{ gap: 26 }}>
        <Logo negativo largura={230} />
        <View style={{ gap: 10 }}>
          <Text style={{ fontFamily: F.negrito, fontSize: 11, letterSpacing: 2.4, textTransform: "uppercase", color: "#D9E6EF" }}>Atualização obrigatória</Text>
          <Text style={{ fontFamily: F.negrito, fontSize: 28, lineHeight: 33, letterSpacing: -0.5, color: "#fff" }}>Nova versão {v.versao}</Text>
          <Text style={{ fontFamily: F.regular, fontSize: 15, lineHeight: 22, color: "#D9E6EF" }}>{v.novidades || "Para continuar usando o app da igreja, instale a versão nova. Seus dados e o seu login continuam."}</Text>
        </View>
        <View style={{ gap: 10, backgroundColor: "rgba(255,255,255,0.08)", borderRadius: 18, padding: 16 }}>
          {["Toque em Baixar e instalar", "Abra o arquivo baixado", "Toque em Atualizar (ou Instalar)"].map((t, i) => (
            <View key={t} style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
              <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: "rgba(255,255,255,0.14)", alignItems: "center", justifyContent: "center" }}><Text style={{ fontFamily: F.negrito, fontSize: 13, color: "#fff" }}>{i + 1}</Text></View>
              <Text style={{ flex: 1, fontFamily: F.medio, fontSize: 14, color: "#fff" }}>{t}</Text>
            </View>
          ))}
          {abriu ? <Text style={{ fontFamily: F.regular, fontSize: 12.5, lineHeight: 18, color: "#D9E6EF", marginTop: 4 }}>Se o Android pedir, permita instalar apps desta fonte (só na primeira vez).</Text> : null}
        </View>
      </View>
      <Botao tipo="branco" icone={<Download size={18} color="#00436F" />} onPress={() => { setAbriu(true); Linking.openURL(v.url).catch(() => {}); }}>Baixar e instalar</Botao>
    </View>
  );
}
