/**
 * Atualização obrigatória: ao abrir e ao voltar para o app, confere se há
 * versão nova. Havendo, uma tela bloqueia o app até a pessoa atualizar.
 * - Instalado pela Play Store: pergunta à própria Play (atualização dentro do
 *   app, pelo fluxo "imediato" do Google: baixa e instala sem sair do app).
 * - Instalado pela App Store: pergunta à App Store e abre a página do app
 *   por cima, com o botão Atualizar.
 * - Instalado pelo arquivo APK (antigo): consulta /app/versao-android.json e
 *   baixa o APK novo.
 * - iPhone (tela de início): a página é sempre a do site; quando sai versão
 *   nova enquanto o app estava aberto, recarrega sozinho ao voltar para ele.
 */
import Constants from "expo-constants";
import { Download } from "lucide-react-native";
import { useEffect, useState } from "react";
import { AppState, Linking, Platform, Text, View } from "react-native";
import { getInstallerPackageNameSync } from "react-native-device-info";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { API } from "@/lib/api";
import { F, NOITE } from "@/lib/tema";
import { Botao, Logo } from "./ui";

type Versao = { versionCode: number; versao: string; url: string; obrigatoria?: boolean; novidades?: string; loja?: { versionCode?: number }; daLoja?: boolean };

type Lojas = typeof import("expo-in-app-updates");
/** O módulo nativo de atualização das lojas (ausente no site e em builds antigas). */
function lojas(): Lojas | null {
  if (Platform.OS === "web") return null;
  try { return require("expo-in-app-updates") as Lojas; } catch { return null; }
}
/** Instalado pela App Store (não pelo TestFlight nem em desenvolvimento)? */
const daAppStore = () => Platform.OS === "ios" && !__DEV__;

const PACOTE = "iecbrasilia.app"; // pacote na Google Play
const LOJA_APP = `market://details?id=${PACOTE}`;
const LOJA_WEB = `https://play.google.com/store/apps/details?id=${PACOTE}`;

/** Instalado pela Google Play Store? */
export function veioDaLoja() {
  if (Platform.OS !== "android") return false;
  try { return getInstallerPackageNameSync() === "com.android.vending"; } catch { return false; }
}

const meuCodigo = () => Number((Constants.expoConfig?.android as { versionCode?: number } | undefined)?.versionCode ?? 0);
const base = () => (API || (typeof location !== "undefined" ? location.origin : ""));

/** A versão que precisa ser instalada (ou null): Android e iPhone. */
export function useAtualizacaoObrigatoria() {
  const [nova, setNova] = useState<Versao | null>(null);
  useEffect(() => {
    if (Platform.OS === "web") return;
    const pelaLoja = veioDaLoja() || daAppStore();
    const conferirLoja = async () => {
      const m = lojas();
      if (!m) return;
      const info = await m.checkForUpdate();
      // a Play já baixou e está instalando: não atrapalha
      if (info.updateInProgress) return;
      setNova(info.updateAvailable ? { versionCode: 0, versao: info.storeVersion || "", url: "", daLoja: true } : null);
    };
    const conferirApk = () =>
      fetch(`${base()}/app/versao-android.json?t=${Date.now()}`, { cache: "no-store" })
        .then((r) => (r.ok ? (r.json() as Promise<Versao>) : null))
        .then((v) => {
          if (!v || v.obrigatoria === false) return setNova(null);
          setNova(/^https:\/\//.test(v.url) && v.versionCode > meuCodigo() ? v : null);
        });
    const conferir = () => {
      if (pelaLoja) conferirLoja().catch(() => {}); // sem internet ou sem a loja: segue
      else if (Platform.OS === "android") conferirApk().catch(() => {});
    };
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
  const loja = !!v.daLoja;
  const ios = Platform.OS === "ios";
  const nomeLoja = ios ? "App Store" : "Play Store";
  const atualizar = async () => {
    setAbriu(true);
    if (!loja) { Linking.openURL(v.url).catch(() => {}); return; }
    const m = lojas();
    // Android: a Play baixa e instala ali mesmo; iPhone: a página do app abre por cima
    const foi = m ? await m.startUpdate(true).catch(() => false) : false;
    if (!foi) {
      if (ios) {
        // o endereço do app na App Store, perguntado à própria Apple pelo identificador do app
        const url = await fetch(`https://itunes.apple.com/lookup?bundleId=br.org.iecbrasilia.membros&country=br&t=${Date.now()}`)
          .then((r) => r.json() as Promise<{ results?: { trackViewUrl?: string }[] }>).then((j) => j.results?.[0]?.trackViewUrl).catch(() => undefined);
        Linking.openURL(url ?? "https://apps.apple.com/br/search?term=IEC%20de%20Bras%C3%ADlia").catch(() => {});
      }
      else Linking.openURL(LOJA_APP).catch(() => Linking.openURL(LOJA_WEB).catch(() => {}));
    }
  };
  return (
    <View style={{ flex: 1, backgroundColor: NOITE, paddingTop: ins.top + 48, paddingBottom: ins.bottom + 28, paddingHorizontal: 26, justifyContent: "space-between" }}>
      <View style={{ gap: 26 }}>
        <Logo negativo largura={230} />
        <View style={{ gap: 10 }}>
          <Text style={{ fontFamily: F.negrito, fontSize: 11, letterSpacing: 2.4, textTransform: "uppercase", color: "#D9E6EF" }}>Atualização obrigatória</Text>
          <Text style={{ fontFamily: F.negrito, fontSize: 28, lineHeight: 33, letterSpacing: -0.5, color: "#fff" }}>{v.versao ? `Nova versão ${v.versao}` : "Há uma versão nova"}</Text>
          <Text style={{ fontFamily: F.regular, fontSize: 15, lineHeight: 22, color: "#D9E6EF" }}>{v.novidades || (loja ? "Para continuar usando o app da igreja, é preciso atualizar. A versão nova traz melhorias e correções. Seus dados e o seu login continuam os mesmos." : "Para continuar usando o app da igreja, instale a versão nova. Seus dados e o seu login continuam.")}</Text>
        </View>
        <View style={{ gap: 10, backgroundColor: "rgba(255,255,255,0.08)", borderRadius: 18, padding: 16 }}>
          {(loja ? (ios ? ["Toque em Atualizar agora", "Na página do app, toque em Atualizar", "Volte para o app"] : ["Toque em Atualizar agora", "Espere o download, sem sair do app", "O app reabre já atualizado"]) : ["Toque em Baixar e instalar", "Abra o arquivo baixado", "Toque em Atualizar (ou Instalar)"]).map((t, i) => (
            <View key={t} style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
              <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: "rgba(255,255,255,0.14)", alignItems: "center", justifyContent: "center" }}><Text style={{ fontFamily: F.negrito, fontSize: 13, color: "#fff" }}>{i + 1}</Text></View>
              <Text style={{ flex: 1, fontFamily: F.medio, fontSize: 14, color: "#fff" }}>{t}</Text>
            </View>
          ))}
          {abriu && !loja ? <Text style={{ fontFamily: F.regular, fontSize: 12.5, lineHeight: 18, color: "#D9E6EF", marginTop: 4 }}>Se o Android pedir, permita instalar apps desta fonte (só na primeira vez).</Text> : null}
        </View>
      </View>
      <View style={{ gap: 10 }}>
        <Botao tipo="branco" icone={<Download size={18} color="#00436F" />} onPress={atualizar}>{loja ? "Atualizar agora" : "Baixar e instalar"}</Botao>
        {loja && abriu ? <Text style={{ textAlign: "center", fontFamily: F.regular, fontSize: 12.5, color: "#D9E6EF" }}>Não abriu? Procure “IEC de Brasília” na {nomeLoja}.</Text> : null}
      </View>
    </View>
  );
}
