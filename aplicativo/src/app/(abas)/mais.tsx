/** Perfil, preferências, favoritos, boletins, a igreja e a conta. */
import { router, useFocusEffect } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { Fingerprint, BookOpen, Bookmark, Briefcase, UserPlus, Vote, Sparkles, Church, FileText, HandHeart, KeyRound, LogOut, Moon, Shield, Sun, SunMoon, Trash2, Type, UserRound, Ticket, Video, GraduationCap, Network } from "lucide-react-native";
import { Alert, Platform, Pressable, Switch, Text, View } from "react-native";
import { useCallback, useEffect, useState } from "react";
import { biometriaDoAparelho, biometriaLigada, desligarBiometria, ligarBiometria, type Biometria } from "@/lib/biometria";
import { tokenAtual } from "@/lib/api";
import Constants from "expo-constants";
import { Avatar, Cartao, Linha, Logo, Separador, Sobre, T, Tela, Titulo } from "@/componentes/ui";
import { API } from "@/lib/api";
import { useMembro } from "@/lib/sessao";
import { AZUL, F, useTema } from "@/lib/tema";
import type { Inicio, Preferencias } from "@/lib/tipos";
import { abrirTour } from "@/lib/tour";
import { lerCache } from "@/lib/cache";

export default function Mais() {
  const { membro, salvarPerfil, sair } = useMembro();
  const { c } = useTema();
  const ic = (I: typeof UserRound) => <I size={20} color={c.azul} />;
  const prefs = (p: Partial<Preferencias>) => salvarPerfil({ prefs: { ...membro.prefs, ...p } }).catch(() => {});
  const [bio, setBio] = useState<Biometria | null>(null);
  const [bioLigada, setBioLigada] = useState(false);
  useEffect(() => { biometriaDoAparelho().then(setBio); biometriaLigada().then(setBioLigada); }, []);
  // quem aprova cadastros pelo app (o Início traz o número; fica guardado)
  const [cadastros, setCadastros] = useState<number | null>(null);
  const [ebd, setEbd] = useState(false);
  const [pastor, setPastor] = useState(false);
  const [admin, setAdmin] = useState(false);
  useFocusEffect(useCallback(() => { lerCache<Inicio>("inicio").then((i) => { setCadastros(i?.cadastros ?? null); setEbd(!!i?.ebd); setPastor(i?.gabinete?.pastorPendentes != null); setAdmin(!!i?.adminApp); }).catch(() => {}); }, []));
  const alternarBio = async (v: boolean) => {
    if (v) { const t = tokenAtual(); if (t && (await ligarBiometria(t, membro.nome))) setBioLigada(true); }
    else { await desligarBiometria(); setBioLigada(false); }
  };

  return (
    <Tela>
      <Pressable onPress={() => router.push("/perfil")} style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        <Avatar nome={membro.nome} foto={membro.foto} tam={62} />
        <View style={{ flex: 1 }}>
          <Titulo s={20}>{membro.nome}</Titulo>
          <T s={13} cor={c.suave}>{membro.celular}</T>
        </View>
      </Pressable>

      <Sobre style={{ marginTop: 6 }}>Palavra</Sobre>
      <Cartao>
        <Linha icone={ic(BookOpen)} titulo="Leitura anual" sub="A Bíblia em um ano, junto com a igreja" onPress={() => router.push("/leitura")} />
        <Separador />
        <Linha icone={ic(SunMoon)} titulo="Dia e Noite com Spurgeon" sub="Uma meditação pela manhã e outra à noite" onPress={() => router.push("/devocional")} />
        <Separador />
        <Linha icone={ic(Bookmark)} titulo="Versículos guardados" sub={`${membro.favoritos.versos.length} versículo(s)`} onPress={() => router.push("/favoritos")} />
      </Cartao>

      <Sobre style={{ marginTop: 6 }}>Vida da igreja</Sobre>
      <Cartao>
        <Linha icone={ic(FileText)} titulo="Boletins" sub="Os boletins dominicais" onPress={() => router.push("/boletins")} />
        <Separador />
        <Linha icone={ic(Church)} titulo="A igreja" sub="Programação, eventos e contatos" onPress={() => router.push("/igreja")} />
        <Separador />
        <Linha icone={ic(Ticket)} titulo="Minhas inscrições" sub="Ingressos de retiros, congressos e eventos" onPress={() => router.push("/inscricoes")} />
        <Separador />
        <Linha icone={ic(Video)} titulo="Reuniões online" sub="Reuniões por vídeo da igreja e com quem você foi convidado" onPress={() => router.push("/reunioes")} />
        {ebd ? (
          <>
            <Separador />
            <Linha icone={ic(GraduationCap)} titulo="Escola Bíblica (EBD)" sub="Presença do domingo, minha sala e a lição" onPress={() => router.push("/ebd")} />
          </>
        ) : null}
        <Separador />
        <Linha icone={ic(Vote)} titulo="Votações" sub="As votações de que você participa" onPress={() => router.push("/votacoes")} />
      </Cartao>

      <Sobre style={{ marginTop: 6 }}>Cuidado e contribuição</Sobre>
      <Cartao>
        {!pastor ? (
          <>
            <Linha icone={ic(Briefcase)} titulo="Gabinete pastoral" sub="Marque uma conversa com o pastor" onPress={() => router.push("/gabinete")} />
            <Separador />
          </>
        ) : null}
        <Linha icone={ic(HandHeart)} titulo="Dízimos e ofertas" sub={Platform.OS === "ios" ? "Abre a página de contribuição do site" : "Pix da igreja, com o valor que você escolher"} onPress={() => router.push("/ofertar")} />
      </Cartao>

      {pastor || cadastros !== null || admin ? (
        <>
          <Sobre style={{ marginTop: 6 }}>Liderança</Sobre>
          <Cartao>
            {[
              pastor ? <Linha key="gab" icone={ic(Briefcase)} titulo="Meu gabinete" sub="Pedidos, agenda, horários de atendimento e folgas" onPress={() => router.push("/gabinete/pastor")} /> : null,
              cadastros !== null ? <Linha key="cad" icone={ic(UserPlus)} titulo="Cadastros no app" sub={cadastros ? `${cadastros} esperando aprovação` : "Aprovar quem pede acesso"} onPress={() => router.push("/cadastros")} /> : null,
              admin ? <Linha key="min" icone={ic(Network)} titulo="Ministérios e escalas" sub="Equipes, funções, liderança e escalas de todos os ministérios" onPress={() => router.push("/ministerios")} /> : null,
            ].filter(Boolean).flatMap((l, i) => (i ? [<Separador key={`s${i}`} />, l] : [l]))}
          </Cartao>
        </>
      ) : null}

      <Sobre style={{ marginTop: 6 }}>Aparência</Sobre>
      <Cartao style={{ padding: 16, gap: 16 }}>
        <View style={{ flexDirection: "row", borderWidth: 1, borderColor: c.borda, borderRadius: 14, overflow: "hidden" }}>
          {([["claro", "Claro", Sun], ["escuro", "Escuro", Moon], ["sistema", "Automático", SunMoon]] as const).map(([v, r, I]) => {
            const a = membro.prefs.tema === v;
            return (
              <Pressable key={v} onPress={() => prefs({ tema: v })} style={{ flex: 1, paddingVertical: 12, alignItems: "center", gap: 4, backgroundColor: a ? AZUL : "transparent" }}>
                <I size={18} color={a ? "#fff" : c.suave} />
                <Text style={{ fontFamily: F.semi, fontSize: 12, color: a ? "#fff" : c.suave }}>{r}</Text>
              </Pressable>
            );
          })}
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Type size={20} color={c.azul} />
          <T f={F.semi} linhas={1} style={{ flex: 1 }}>Letra</T>
          {[1, 2, 3, 4, 5].map((n) => (
            <Pressable key={n} onPress={() => prefs({ letra: n })} style={{ width: 34, height: 34, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: membro.prefs.letra === n ? AZUL : c.borda, backgroundColor: membro.prefs.letra === n ? AZUL : "transparent", borderRadius: 10 }}>
              <Text style={{ fontFamily: F.negrito, fontSize: 9 + n * 2, color: membro.prefs.letra === n ? "#fff" : c.texto }}>A</Text>
            </Pressable>
          ))}
        </View>
      </Cartao>

      <Sobre style={{ marginTop: 6 }}>Conta</Sobre>
      <Cartao>
        <Linha icone={ic(UserRound)} titulo="Meus dados e foto" onPress={() => router.push("/perfil")} />
        <Separador />
{bio?.ok ? (
          <>
            <Linha icone={ic(Fingerprint)} titulo={`Entrar com ${bio.nome}`} sub={bioLigada ? "Ativado: o app abre com a sua biometria" : "Entre sem digitar a senha"} direita={<Switch value={bioLigada} onValueChange={alternarBio} trackColor={{ true: AZUL }} />} />
            <Separador />
          </>
        ) : null}
        <Linha icone={ic(KeyRound)} titulo="Trocar senha" onPress={() => router.push("/perfil?senha=1")} />
        <Separador />
        <Linha icone={ic(Shield)} titulo="Privacidade" onPress={() => WebBrowser.openBrowserAsync(`${API}/privacidade`, { toolbarColor: AZUL })} />
        <Separador />
        <Linha icone={ic(Sparkles)} titulo="Conhecer o app" sub="Tour rápido por todas as funções" onPress={() => abrirTour("manual")} />
        <Separador />
        <Linha icone={ic(LogOut)} titulo="Sair" onPress={() => Alert.alert("Sair", "Deseja sair do aplicativo?", [{ text: "Cancelar", style: "cancel" }, { text: "Sair", style: "destructive", onPress: () => sair() }])} />
        <Separador />
        <Linha icone={<Trash2 size={20} color="#CC2127" />} titulo="Excluir minha conta" perigo onPress={() => router.push("/excluir-conta")} />
      </Cartao>

      <View style={{ alignItems: "center", gap: 10, marginTop: 18 }}>
        <Logo tipo="simbolo" largura={70} negativo={c.escuro} />
        <T s={11.5} cor={c.suave} centro>Primeira Igreja Evangélica Congregacional de Brasília{"\n"}Versão {Constants.expoConfig?.version ?? "1.0.0"} · Produzido por GRATIA</T>
      </View>
    </Tela>
  );
}
