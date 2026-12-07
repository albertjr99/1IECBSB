/**
 * Só no app pela tela de início (iPhone sem App Store):
 * - InstalarIphone: quem abre o link no Safari aprende a pôr o app na tela de início;
 * - CartaoNotificacoes: botão para ligar os avisos (o iPhone exige um toque).
 * No app nativo os dois não aparecem.
 */
import { Bell, BellOff, Fingerprint, Plus, ScanFace, Share } from "lucide-react-native";
import { useEffect, useState, type ReactNode } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Botao, Cartao, Logo, T } from "./ui";
import { tokenAtual } from "@/lib/api";
import { biometriaDoAparelho, biometriaLigada, ligarBiometria, type Biometria } from "@/lib/biometria";
import { gravarCache, lerCache } from "@/lib/cache";
import { estadoNotificacoes, iPhone, instalado, pedirNotificacoes } from "@/lib/push";
import { AZUL, F, NOITE, useTema } from "@/lib/tema";

const DISPENSOU = "iecb.instalar.dispensou";

/** true quando vale mostrar o guia (iPhone, no Safari, e a pessoa ainda não dispensou). */
export function precisaInstalar() {
  if (Platform.OS !== "web" || !iPhone() || instalado()) return false;
  try { return globalThis.sessionStorage?.getItem(DISPENSOU) !== "1"; } catch { return true; }
}

function Passo({ n, icone, children }: { n: number; icone: ReactNode; children: ReactNode }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 12 }}>
      <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: "rgba(255,255,255,0.14)", alignItems: "center", justifyContent: "center" }}>
        <Text style={{ fontFamily: F.negrito, fontSize: 14, color: "#fff" }}>{n}</Text>
      </View>
      <Text style={{ flex: 1, fontFamily: F.medio, fontSize: 15, lineHeight: 21, color: "#fff" }}>{children}</Text>
      <View style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: "#fff", alignItems: "center", justifyContent: "center" }}>{icone}</View>
    </View>
  );
}

export function InstalarIphone({ aoContinuar }: { aoContinuar: () => void }) {
  const ins = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: NOITE, paddingTop: ins.top + 40, paddingBottom: ins.bottom + 24, paddingHorizontal: 26, justifyContent: "space-between" }}>
      <View style={{ gap: 26 }}>
        <Logo tipo="horizontal" negativo largura={230} />
        <View style={{ gap: 8 }}>
          <Text style={{ fontFamily: F.negrito, fontSize: 11, letterSpacing: 2.4, textTransform: "uppercase", color: "#D9E6EF" }}>Aplicativo da igreja no iPhone</Text>
          <Text style={{ fontFamily: F.negrito, fontSize: 28, lineHeight: 33, letterSpacing: -0.5, color: "#fff" }}>Instale em 3 toques</Text>
          <Text style={{ fontFamily: F.regular, fontSize: 15, lineHeight: 22, color: "#D9E6EF" }}>Fica na tela de início com o ícone da igreja, abre em tela cheia, com Face ID e notificações.</Text>
        </View>
        <View style={{ borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.12)" }}>
          <Passo n={1} icone={<Share size={20} color={AZUL} />}>Toque em <Text style={{ fontFamily: F.negrito }}>Compartilhar</Text>, na barra do Safari</Passo>
          <Passo n={2} icone={<Plus size={20} color={AZUL} />}>Escolha <Text style={{ fontFamily: F.negrito }}>Adicionar à Tela de Início</Text></Passo>
          <Passo n={3} icone={<View style={{ width: 22, height: 22, borderRadius: 6, backgroundColor: AZUL }} />}>Abra o app <Text style={{ fontFamily: F.negrito }}>IECB</Text> pela tela de início</Passo>
        </View>
      </View>
      <View style={{ gap: 14, alignItems: "center" }}>
        <Text style={{ fontFamily: F.regular, fontSize: 12.5, lineHeight: 18, color: "#D9E6EF", textAlign: "center" }}>Não aparece “Adicionar à Tela de Início”? Abra este link no Safari (não dentro do WhatsApp ou Instagram).</Text>
        <Pressable hitSlop={10} onPress={() => { try { globalThis.sessionStorage?.setItem(DISPENSOU, "1"); } catch { /* sem armazenamento */ } aoContinuar(); }}>
          <Text style={{ fontFamily: F.negrito, fontSize: 13, color: "#fff", textDecorationLine: "underline" }}>Continuar no navegador</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function CartaoNotificacoes() {
  const { c } = useTema();
  const [estado, setEstado] = useState(() => (Platform.OS === "web" ? estadoNotificacoes() : "sem"));
  const [ocupado, setOcupado] = useState(false);
  if (estado !== "pedir" && estado !== "bloqueadas") return null;
  return (
    <Cartao style={{ padding: 16, gap: 12 }} filete>
      <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.realce, alignItems: "center", justifyContent: "center" }}>{estado === "pedir" ? <Bell size={19} color={c.azul} /> : <BellOff size={19} color={c.azul} />}</View>
        <View style={{ flex: 1 }}>
          <T s={15} f={F.negrito}>{estado === "pedir" ? "Receba os avisos da igreja" : "Notificações desligadas"}</T>
          <T s={13} cor={c.suave}>{estado === "pedir" ? "Escalas, boletim e votações chegam no seu celular." : "Para ligar: Ajustes do iPhone → Notificações → IECB."}</T>
        </View>
      </View>
      {estado === "pedir" ? (
        <Botao carregando={ocupado} onPress={async () => {
          setOcupado(true);
          try { await pedirNotificacoes(); } catch { /* segue */ } finally { setOcupado(false); setEstado(estadoNotificacoes()); }
        }}>Ativar notificações</Botao>
      ) : null}
    </Cartao>
  );
}

/**
 * Para quem já entrou antes desta versão: oferece o Face ID / digital uma vez
 * na tela inicial (sem precisar procurar em Mais). Some ao ativar ou dispensar.
 */
export function CartaoBiometria({ nome }: { nome: string }) {
  const { c } = useTema();
  const [b, setB] = useState<Biometria | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  useEffect(() => {
    let vivo = true;
    (async () => {
      if (await lerCache<boolean>("bio-oferta-dispensada")) return;
      if (await biometriaLigada()) return;
      const x = await biometriaDoAparelho();
      if (vivo && x.ok) setB(x);
    })().catch(() => {});
    return () => { vivo = false; };
  }, []);
  if (!b) return null;
  const Icone = b.tipo === "rosto" ? ScanFace : Fingerprint;
  const fechar = () => { gravarCache("bio-oferta-dispensada", true); setB(null); };
  return (
    <Cartao style={{ padding: 16, gap: 12 }} filete>
      <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.realce, alignItems: "center", justifyContent: "center" }}><Icone size={20} color={c.azul} /></View>
        <View style={{ flex: 1 }}>
          <T s={15} f={F.negrito}>Entrar com {b.nome}</T>
          <T s={13} cor={c.suave}>{erro || `Abra o app com ${b.tipo === "rosto" ? "o seu rosto" : "a sua digital"}, sem digitar a senha.`}</T>
        </View>
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Botao tipo="sec" style={{ flex: 1, paddingHorizontal: 10 }} onPress={fechar}>Agora não</Botao>
        <Botao style={{ flex: 1, paddingHorizontal: 10 }} carregando={ocupado} onPress={async () => {
          const t = tokenAtual();
          if (!t) return;
          setOcupado(true); setErro("");
          const ok = await ligarBiometria(t, nome).catch(() => false);
          setOcupado(false);
          if (ok) { gravarCache("bio-oferta-dispensada", true); setB(null); } else setErro("Não foi possível ativar agora. Tente de novo.");
        }}>Ativar</Botao>
      </View>
    </Cartao>
  );
}
