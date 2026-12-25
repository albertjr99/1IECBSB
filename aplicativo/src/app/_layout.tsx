/** Raiz do app: fontes, tema, sessão do membro e notificações. */
import { Montserrat_400Regular } from "@expo-google-fonts/montserrat/400Regular";
import { Montserrat_400Regular_Italic } from "@expo-google-fonts/montserrat/400Regular_Italic";
import { Montserrat_500Medium } from "@expo-google-fonts/montserrat/500Medium";
import { Montserrat_600SemiBold } from "@expo-google-fonts/montserrat/600SemiBold";
import { Montserrat_700Bold } from "@expo-google-fonts/montserrat/700Bold";
import { Montserrat_700Bold_Italic } from "@expo-google-fonts/montserrat/700Bold_Italic";
import { Montserrat_800ExtraBold } from "@expo-google-fonts/montserrat/800ExtraBold";
import { Lora_400Regular } from "@expo-google-fonts/lora/400Regular";
import { Lora_400Regular_Italic } from "@expo-google-fonts/lora/400Regular_Italic";
import { Lora_500Medium_Italic } from "@expo-google-fonts/lora/500Medium_Italic";
import { useFonts } from "expo-font";
import * as Notifications from "expo-notifications";
import { router, Stack } from "expo-router";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { ajustarTecladoWeb } from "@/lib/teclado-web";
import { useManutencao } from "@/lib/manutencao";
import { TelaManutencao } from "@/componentes/Manutencao";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { useRef, useCallback, useEffect, useMemo, useState } from "react";
import { Linking, Platform, useColorScheme, View, AppState } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Aguardando, Bloqueio, CriarSenha, Entrar } from "@/componentes/Acesso";
import { biometriaLigada } from "@/lib/biometria";
import { Aviso } from "@/componentes/ui";
import { Vinheta } from "@/componentes/Vinheta";
import { sincronizarLembretesAgora } from "@/lib/escalas";
import { baixarTudoEmSegundoPlano } from "@/lib/biblia";
import { DialogoWeb } from "@/componentes/DialogoWeb";
import { Tour } from "@/componentes/Tour";
import { aoAbrirTour, marcarTourVisto, tourVisto, type ModoTour } from "@/lib/tour";
import { aplicarPaleta } from "@/componentes/escalas/Pecas";
import { InstalarIphone, precisaInstalar } from "@/componentes/AppWeb";
import { TelaAtualizar, useAtualizacaoObrigatoria, useRecarregarQuandoMudar } from "@/componentes/Atualizacao";
import { TelaNotificacoes, useNotificacoesObrigatorias } from "@/componentes/Notificacoes";
import { carregarToken, chamar, definirToken, ErroApi, quandoExpirar, temToken } from "@/lib/api";
import { gravarCache, lerCache, limparCache } from "@/lib/cache";
import { aparelhoAtual, registrarAparelho } from "@/lib/push";
import { SessaoCtx, type Sessao } from "@/lib/sessao";
import { CLARO, ESCALA_LETRA, ESCURO, TemaCtx } from "@/lib/tema";
import type { Membro } from "@/lib/tipos";
import { primeiroNome } from "@/lib/util";

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function Raiz() {
  const [fontes] = useFonts({
    Montserrat_400Regular, Montserrat_400Regular_Italic, Montserrat_500Medium, Montserrat_600SemiBold, Montserrat_700Bold, Montserrat_700Bold_Italic, Montserrat_800ExtraBold,
    Lora_400Regular, Lora_400Regular_Italic, Lora_500Medium_Italic,
  });
  const sistema = useColorScheme();
  const [estado, setEstado] = useState<"carregando" | "fora" | "dentro" | "sem-rede" | "bloqueado">("carregando");
  const desbloqueado = useRef(false);
  const [membro, setMembro] = useState<Membro | null>(null);
  // vinheta de abertura: o app monta por baixo quando ela começa a sair
  const [vinheta, setVinheta] = useState<"tocando" | "saindo" | "fim">("tocando");
  // iPhone no Safari: primeiro ensina a pôr o app na tela de início
  const [instalar, setInstalar] = useState(precisaInstalar);
  // versão nova obrigatória (Android) e recarga automática (iPhone)
  const novaVersao = useAtualizacaoObrigatoria();
  // servidor em ajustes: tela própria até voltar
  const manutencao = useManutencao();
  useRecarregarQuandoMudar();
  // tour: abre no primeiro acesso, uma vez como novidade e quando a pessoa pede
  const [tour, setTour] = useState<ModoTour | null>(null);
  const entrouAgora = useRef(false);
  useEffect(() => aoAbrirTour(setTour), []);

  const escuro = membro?.prefs.tema === "escuro" || (membro?.prefs.tema !== "claro" && sistema === "dark");
  const c = escuro ? ESCURO : CLARO;
  aplicarPaleta(escuro); // telas de escalas seguem o tema
  const letra = ESCALA_LETRA[(membro?.prefs.letra ?? 3) - 1] ?? 1;

  const carregar = useCallback(async () => {
    await carregarToken();
    if (!temToken()) { setEstado("fora"); return; }
    // biometria ativada: o app abre trancado até o rosto/digital confirmar
    if (!desbloqueado.current && (await biometriaLigada())) { setEstado("bloqueado"); return; }
    const guardado = await lerCache<Membro>("membro");
    if (guardado) { setMembro(guardado); setEstado("dentro"); }
    try {
      const r = await chamar<{ membro: Membro | null }>("sessao");
      if (!r.membro) { await definirToken(null); setMembro(null); setEstado("fora"); return; }
      setMembro(r.membro); gravarCache("membro", r.membro); setEstado("dentro");
    } catch (e) {
      if (!guardado) setEstado(e instanceof ErroApi && e.rede ? "sem-rede" : "fora");
    }
  }, []);

  useEffect(() => { carregar(); quandoExpirar(() => { setMembro(null); setEstado("fora"); }); }, [carregar]);
  // a vinheta assume logo que monta (o splash nativo é só o fundo azul-noite)
  useEffect(() => { SplashScreen.hideAsync().catch(() => {}); }, []);
  useEffect(() => (Platform.OS === "web" ? ajustarTecladoWeb() : undefined), []);
  useEffect(() => { SystemUI.setBackgroundColorAsync(c.fundo).catch(() => {}); }, [c.fundo]);

  const ativo = estado === "dentro" && membro?.situacao === "ativo" && !membro.trocarSenha;
  useEffect(() => { if (ativo) registrarAparelho(); }, [ativo]);
  const notif = useNotificacoesObrigatorias(ativo);
  const noApp = ativo && !novaVersao && !instalar && !notif.mostrar && vinheta === "fim";
  useEffect(() => {
    if (!noApp) return;
    let vivo = true;
    const t = setTimeout(() => tourVisto().then((v) => { if (vivo && !v) setTour(entrouAgora.current ? "primeiro" : "novidade"); }), 700);
    return () => { vivo = false; clearTimeout(t); };
  }, [noApp]);
  // lembretes de escala no aparelho (6 dias, 2 dias e 2 horas antes): ao abrir e ao voltar para o app
  useEffect(() => {
    if (!ativo) return;
    sincronizarLembretesAgora();
    // ARA e NVI inteiras no aparelho, para ler sem internet
    const t = setTimeout(() => baixarTudoEmSegundoPlano(), 4000);
    const s = AppState.addEventListener("change", (e) => { if (e === "active") { sincronizarLembretesAgora(); baixarTudoEmSegundoPlano(); } });
    return () => { clearTimeout(t); s.remove(); };
  }, [ativo]);

  // tocar na notificação leva à tela certa
  useEffect(() => {
    if (!ativo || Platform.OS === "web") return;
    const abrir = (d: Record<string, unknown> | undefined) => {
      if (d?.tela === "boletim" && typeof d.data === "string") router.push(`/boletim/${d.data}`);
      else if (d?.tela === "escala" && typeof d.id === "string" && d.id) router.push(`/escala/${d.id}`);
      else if (d?.tela === "escala" || d?.tela === "escalas") router.push("/participar?aba=escalas");
      else if (d?.tela === "votacao") router.push("/votacoes");
      else if (d?.tela === "participar") router.push("/participar");
      else if (d?.tela === "escalas-avisos") router.push("/participar?aba=avisos");
      else if (d?.tela === "cadastros") router.push("/cadastros");
      else if (d?.tela === "calendario") router.push("/calendario");
      else if (d?.tela === "gabinete") router.push("/gabinete");
      else if (d?.tela === "leitura") router.push("/leitura");
      else if (d?.tela === "devocional") router.push(`/devocional${d.periodo === "noite" || d.periodo === "manha" ? `?periodo=${d.periodo}` : ""}`);
      else if (d?.tela === "ao-vivo") router.push("/ao-vivo");
      else if (d?.tela === "evento" && typeof d.id === "string" && d.id) router.push(`/evento/${d.id}`);
      else if (d?.tela === "reuniao" && typeof d.id === "string") router.push(`/reuniao/${d.id}`);
      else if (d?.tela === "reunioes") router.push("/reunioes");
      else if (d?.tela === "gabinete-pastor") router.push("/gabinete/pastor");
      else if (d?.tela === "ebd-chamada") router.push("/ebd/chamada");
      else if (d?.tela === "ebd") router.push("/ebd");
      else if (d?.tela === "ministerio" && typeof d.id === "string" && d.id) router.push(`/ministerio/${d.id}`);
      // visitas e pedidos de contato pela recepção do site: abrem no painel (Secretaria → Visitantes)
      else if (d?.tela === "painel" && typeof d.url === "string" && d.url.startsWith("https://")) Linking.openURL(d.url).catch(() => {});
    };
    Notifications.getLastNotificationResponseAsync().then((r) => abrir(r?.notification.request.content.data)).catch(() => {});
    const s = Notifications.addNotificationResponseReceivedListener((r) => abrir(r.notification.request.content.data));
    return () => s.remove();
  }, [ativo]);

  const sessao = useMemo<Sessao | null>(() => membro && {
    membro,
    atualizar: (m) => { setMembro(m); gravarCache("membro", m); },
    salvarPerfil: async (p) => {
      setMembro((m) => (m ? { ...m, ...p, prefs: { ...m.prefs, ...(p.prefs ?? {}) } } : m));
      const r = await chamar<{ membro: Membro }>("perfil", p);
      setMembro(r.membro); gravarCache("membro", r.membro);
    },
    sair: async () => {
      await chamar("sair", { aparelho: aparelhoAtual() }).catch(() => {});
      await definirToken(null); await limparCache();
      setMembro(null); setEstado("fora");
    },
  }, [membro]);

  const pronto = !!fontes && (estado !== "carregando" || !!manutencao);
  const abertura = vinheta !== "fim" ? <Vinheta pronto={pronto} aoSair={() => setVinheta("saindo")} aoFim={() => setVinheta("fim")} /> : null;
  // a vinheta fica sempre na mesma posição da árvore, para não recomeçar quando o app monta por baixo
  if (!pronto || vinheta === "tocando") return <View style={{ flex: 1, backgroundColor: "#002A47" }}><StatusBar style="light" />{abertura}</View>;

  let conteudo: React.ReactNode;
  if (novaVersao) conteudo = <TelaAtualizar v={novaVersao} />;
  else if (manutencao) conteudo = <TelaManutencao m={manutencao} aoVoltar={() => { setEstado("carregando"); carregar(); }} />;
  else if (instalar) conteudo = <InstalarIphone aoContinuar={() => setInstalar(false)} />;
  else if (estado === "bloqueado") conteudo = <Bloqueio aoAbrir={() => { desbloqueado.current = true; setEstado("carregando"); carregar(); }} aoSenha={async () => { await definirToken(null); setEstado("fora"); }} />;
  else if (estado === "sem-rede") conteudo = <View style={{ flex: 1, justifyContent: "center", backgroundColor: c.fundo }}><Aviso texto="Sem conexão com a internet. Conecte-se para entrar no aplicativo." acao={() => { setEstado("carregando"); carregar(); }} /></View>;
  else if (estado === "fora" || !membro) conteudo = <Entrar aoEntrar={(m) => { entrouAgora.current = true; setMembro(m); gravarCache("membro", m); setEstado("dentro"); }} />;
  else if (membro.situacao !== "ativo") conteudo = <Aguardando membro={membro} sair={() => sessao?.sair()} recarregar={carregar} />;
  else if (notif.mostrar && notif.estado !== "conferindo" && notif.estado !== "ligadas") conteudo = <TelaNotificacoes estado={notif.estado} aoMudar={notif.conferir} aoPular={notif.pular} />;
  else if (membro.trocarSenha) conteudo = <CriarSenha membro={membro} pronto={() => { entrouAgora.current = true; carregar(); }} />;
  else conteudo = (
    <SessaoCtx.Provider value={sessao}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.fundo }, animation: "slide_from_right" }} />
      {tour ? <Tour modo={tour} nome={primeiroNome(membro.nome)} aoFechar={() => { setTour(null); marcarTourVisto(); }} /> : null}
    </SessaoCtx.Provider>
  );

  return (
    <View style={{ flex: 1, backgroundColor: "#002A47" }}>
    <KeyboardProvider>
    <SafeAreaProvider>
      <TemaCtx.Provider value={{ c, letra }}>
        <StatusBar style={estado === "dentro" && ativo ? (escuro ? "light" : "dark") : "light"} />
        {conteudo}
        <DialogoWeb />
      </TemaCtx.Provider>
    </SafeAreaProvider>
    </KeyboardProvider>
    {abertura}
    </View>
  );
}
