/** Entrar, pedir cadastro, aguardar aprovação e criar a senha. */
import { CampoData } from "./Calendario";
import { hojeBrasilia } from "@/lib/util";
import { useEffect, useState } from "react";
import { Fingerprint, ScanFace } from "lucide-react-native";
import { biometriaDoAparelho, biometriaLigada, confirmarBiometria, desligarBiometria, entrarComBiometria, ligarBiometria, nomeGuardado, renovarCopia, type Biometria } from "@/lib/biometria";
import { AppState, Linking, Pressable, View } from "react-native";
import { estadoNotificacoes, pedirNotificacoes, registrarAparelho } from "@/lib/push";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Clock } from "lucide-react-native";
import { API, chamar, definirToken, ErroApi } from "@/lib/api";
import { AZUL, F, NOITE, useTema } from "@/lib/tema";
import type { Membro } from "@/lib/tipos";
import { mascaraCelular, primeiroNome } from "@/lib/util";
import { Botao, Campo, Logo, T, Titulo } from "./ui";

type Entrou = (m: Membro) => void;

function Moldura({ children }: { children: React.ReactNode }) {
  const ins = useSafeAreaInsets();
  const { c } = useTema();
  return (
    <View style={{ flex: 1, backgroundColor: c.fundo }}>
      <KeyboardAwareScrollView bottomOffset={28} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>
        <View style={{ backgroundColor: NOITE, paddingTop: ins.top + 34, paddingBottom: 38, paddingHorizontal: 24, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 }}>
          <Logo negativo largura={250} />
        </View>
        <View style={{ padding: 24, paddingBottom: ins.bottom + 30, gap: 18 }}>{children}</View>
      </KeyboardAwareScrollView>
    </View>
  );
}

function Erro({ msg }: { msg: string }) {
  if (!msg) return null;
  return <View style={{ borderLeftWidth: 3, borderLeftColor: "#CC2127", backgroundColor: "#CC212712", padding: 12 }}><T s={14}>{msg}</T></View>;
}

export function Entrar({ aoEntrar }: { aoEntrar: Entrou }) {
  const { c } = useTema();
  const [modo, setModo] = useState<"entrar" | "cadastro" | "recuperar">("entrar");
  // esqueci a senha: celular + nascimento + pergunta-chave
  const [pergunta, setPergunta] = useState<{ pergunta: string; opcoes: string[] } | null>(null);
  const [resposta, setResposta] = useState("");
  const [provisoria, setProvisoria] = useState<{ senha: string; nome: string; login: string } | null>(null);
  const abrirRecuperar = async () => {
    setModo("recuperar"); setErro(""); setResposta(""); setProvisoria(null); setPergunta(null);
    try { setPergunta(await chamar("recuperarPergunta")); } catch (e) { setErro(e instanceof ErroApi ? e.message : "Sem conexão. Tente de novo."); }
  };
  const recuperar = async () => {
    setErro(""); setIndo(true);
    try { setProvisoria(await chamar("recuperarSenha", { celular, nascimento: nasc, pastor: resposta })); }
    catch (e) {
      setErro(e instanceof ErroApi ? e.message : "Não foi possível confirmar.");
      // nova pergunta a cada tentativa
      chamar<{ pergunta: string; opcoes: string[] }>("recuperarPergunta").then(setPergunta).catch(() => {}); setResposta("");
    } finally { setIndo(false); }
  };
  const [login, setLogin] = useState("");
  const [senha, setSenha] = useState("");
  const [nome, setNome] = useState("");
  const [celular, setCelular] = useState("");
  const [email, setEmail] = useState("");
  const [nasc, setNasc] = useState("");
  const [erro, setErro] = useState("");
  const [indo, setIndo] = useState(false);
  const [bio, setBio] = useState<(Biometria & { quem: string }) | null>(null);
  // depois da primeira entrada com senha: oferece o Face ID / digital numa tela própria
  const [oferta, setOferta] = useState<{ b: Biometria; token: string; membro: Membro } | null>(null);
  const [ativando, setAtivando] = useState(false);

  const entrarBio = async () => {
    setErro("");
    const t = await entrarComBiometria().catch(() => null);
    if (!t) return;
    setIndo(true);
    try {
      await definirToken(t);
      const r = await chamar<{ membro: Membro | null }>("sessao");
      if (!r.membro) throw new ErroApi("Sua sessão expirou. Entre com a senha uma vez para reativar a biometria.");
      aoEntrar(r.membro);
    } catch (e) {
      await definirToken(null);
      if (e instanceof ErroApi && !e.rede) { await desligarBiometria(); setBio(null); }
      setErro(e instanceof ErroApi ? e.message : "Não foi possível entrar.");
    } finally { setIndo(false); }
  };

  // biometria já ativada neste aparelho: oferece (e já pede) a entrada sem senha
  useEffect(() => {
    (async () => {
      if (!(await biometriaLigada())) return;
      const b = await biometriaDoAparelho();
      if (!b.ok) return;
      setBio({ ...b, quem: primeiroNome((await nomeGuardado()) ?? "") });
      entrarBio();
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const enviar = async () => {
    setErro(""); setIndo(true);
    try {
      let r: { membro: Membro; token: string };
      if (modo === "entrar") r = await chamar("entrar", { login, senha });
      else {
        const nascimento = nasc;
        r = await chamar("cadastrar", { nome, celular, email: email.trim() || undefined, nascimento, senha });
      }
      await definirToken(r.token);
      await renovarCopia(r.token);
      // primeira vez com senha neste aparelho: oferece a biometria
      const b = await biometriaDoAparelho();
      if (b.ok && !(await biometriaLigada())) { setOferta({ b, token: r.token, membro: r.membro }); return; }
      aoEntrar(r.membro);
    } catch (e) { setErro(e instanceof ErroApi ? e.message : "Não foi possível entrar."); }
    finally { setIndo(false); }
  };

  if (oferta) {
    const { b } = oferta;
    const Icone = b.tipo === "rosto" ? ScanFace : Fingerprint;
    return (
      <Moldura>
        <View style={{ alignItems: "center", gap: 14, paddingVertical: 16 }}>
          <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: c.realce, alignItems: "center", justifyContent: "center" }}><Icone size={50} color={AZUL} /></View>
          <Titulo>Entrar com {b.nome}?</Titulo>
          <T cor={c.suave} centro>Da próxima vez, o app abre só com {b.tipo === "rosto" ? "o seu rosto" : b.tipo === "digital" ? "a sua digital" : "a biometria"}, sem digitar a senha.</T>
        </View>
        <Botao carregando={ativando} icone={<Icone size={18} color="#fff" />} onPress={async () => {
          setAtivando(true);
          const ok = await ligarBiometria(oferta.token, oferta.membro.nome).catch(() => false);
          setAtivando(false);
          if (ok) aoEntrar(oferta.membro);
          else setErro(`Não deu para ativar o ${b.nome} agora. Você pode tentar de novo em Mais → ${b.nome}.`);
        }}>Ativar {b.nome}</Botao>
        <Erro msg={erro} />
        <Botao tipo="sec" onPress={() => aoEntrar(oferta.membro)}>{erro ? "Continuar" : "Agora não"}</Botao>
      </Moldura>
    );
  }

  if (modo === "recuperar") {
    return (
      <Moldura>
        {provisoria ? (
          <>
            <View style={{ gap: 6 }}>
              <Titulo>Pronto, {provisoria.nome}!</Titulo>
              <T cor={c.suave}>Confirmamos os seus dados. Esta é a sua senha provisória: entre com ela e, em seguida, crie uma senha nova.</T>
            </View>
            <View style={{ alignItems: "center", gap: 4, paddingVertical: 18, borderRadius: 16, backgroundColor: c.realce, borderWidth: 1, borderColor: AZUL }}>
              <T s={11} f={F.negrito} cor={c.suave} style={{ letterSpacing: 1.6 }}>SENHA PROVISÓRIA</T>
              <T s={24} f={F.negrito} cor={c.azul} selecionavel>{provisoria.senha}</T>
            </View>
            <Erro msg={erro} />
            <Botao carregando={indo} onPress={async () => {
              setErro(""); setIndo(true);
              try {
                const r = await chamar<{ membro: Membro; token: string }>("entrar", { login: provisoria.login, senha: provisoria.senha });
                await definirToken(r.token); await renovarCopia(r.token);
                aoEntrar(r.membro);
              } catch (e) { setErro(e instanceof ErroApi ? e.message : "Não foi possível entrar."); } finally { setIndo(false); }
            }}>Entrar e criar a nova senha</Botao>
          </>
        ) : (
          <>
            <View style={{ gap: 6 }}>
              <Titulo>Esqueci a senha</Titulo>
              <T cor={c.suave}>Confirme seus dados para receber uma senha provisória.</T>
            </View>
            <Erro msg={erro} />
            <Campo rotulo="Celular cadastrado" value={celular} onChangeText={(t) => setCelular(mascaraCelular(t))} keyboardType="phone-pad" autoComplete="tel" placeholder="(61) 99999-9999" />
            <CampoData rotulo="Data de nascimento" valor={nasc} aoMudar={setNasc} maximo={hojeBrasilia()} anos vazio="Escolher a data" />
            {pergunta ? (
              <View style={{ gap: 8 }}>
                <T f={F.semi} s={13} cor={c.suave}>{pergunta.pergunta}</T>
                {pergunta.opcoes.map((o) => {
                  const on = resposta === o;
                  return (
                    <Pressable key={o} onPress={() => setResposta(o)} accessibilityRole="radio" accessibilityState={{ selected: on }}
                      style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 14, borderWidth: 1.5, borderColor: on ? AZUL : c.borda, backgroundColor: on ? c.realce : "transparent" }}>
                      <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: on ? AZUL : c.borda, alignItems: "center", justifyContent: "center" }}>{on ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: AZUL }} /> : null}</View>
                      <T f={on ? F.negrito : F.regular} s={15}>{o}</T>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
            <Botao onPress={recuperar} carregando={indo} desativado={!celular || !nasc || !resposta}>Confirmar</Botao>
          </>
        )}
        <Botao tipo="sec" onPress={() => { setModo("entrar"); setErro(""); }}>Voltar para entrar</Botao>
        <T s={12.5} cor={c.suave} centro>Não conseguiu? A secretaria da igreja também gera uma senha provisória.</T>
      </Moldura>
    );
  }

  return (
    <Moldura>
      <View style={{ gap: 6 }}>
        <Titulo>{modo === "entrar" ? "Bem-vindo" : "Pedir acesso"}</Titulo>
        <T cor={c.suave}>{modo === "entrar" ? "Entre com o celular (ou e-mail) e a senha do aplicativo da igreja." : "Preencha seus dados. A secretaria confere e libera o seu acesso."}</T>
      </View>
      <Erro msg={erro} />
      {modo === "entrar" && bio ? (
        <Pressable onPress={entrarBio} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, padding: 16, backgroundColor: c.realce, borderWidth: 1, borderColor: AZUL, opacity: pressed ? 0.85 : 1, borderRadius: 14 })}>
          {bio.tipo === "rosto" ? <ScanFace size={32} color={AZUL} /> : <Fingerprint size={32} color={AZUL} />}
          <View style={{ flex: 1 }}>
            <T f={F.negrito} s={16} cor={c.azul}>Entrar com {bio.nome}</T>
            {bio.quem ? <T s={13} cor={c.suave}>Como {bio.quem}</T> : null}
          </View>
        </Pressable>
      ) : null}
      {modo === "entrar" ? (
        <>
          <Campo rotulo="Celular ou e-mail" value={login} onChangeText={setLogin} autoCapitalize="none" autoComplete="username" keyboardType="email-address" placeholder="(61) 99999-9999" />
          <Campo rotulo="Senha" value={senha} onChangeText={setSenha} secureTextEntry autoComplete="current-password" onSubmitEditing={enviar} />
        </>
      ) : (
        <>
          <Campo rotulo="Nome completo" value={nome} onChangeText={setNome} autoComplete="name" autoCapitalize="words" />
          <Campo rotulo="Celular com DDD" value={celular} onChangeText={(t) => setCelular(mascaraCelular(t))} keyboardType="phone-pad" autoComplete="tel" placeholder="(61) 99999-9999" />
          <Campo rotulo="E-mail (opcional)" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
          <CampoData rotulo="Data de nascimento" valor={nasc} aoMudar={setNasc} maximo={hojeBrasilia()} anos vazio="Para lembrarmos do seu aniversário" />
          <Campo rotulo="Crie uma senha" value={senha} onChangeText={setSenha} secureTextEntry autoComplete="new-password" dica="Ao menos 8 caracteres." />
        </>
      )}
      <Botao onPress={enviar} carregando={indo}>{modo === "entrar" ? "Entrar" : "Enviar pedido"}</Botao>
      <Botao tipo="sec" onPress={() => { setModo(modo === "entrar" ? "cadastro" : "entrar"); setErro(""); }}>{modo === "entrar" ? "Ainda não tenho acesso" : "Já tenho acesso"}</Botao>
      {modo === "entrar" ? (
        <Pressable onPress={() => void abrirRecuperar()} accessibilityRole="button" style={{ paddingVertical: 6 }}>
          <T s={14} f={F.negrito} cor={c.azul} centro>Esqueci a senha</T>
        </Pressable>
      ) : null}
      <Pressable onPress={() => Linking.openURL(`${API}/privacidade`)}><T s={12} cor={c.suave} centro style={{ textDecorationLine: "underline" }}>Política de privacidade</T></Pressable>
    </Moldura>
  );
}

/** App trancado na abertura: pede o rosto ou a digital. */
export function Bloqueio({ aoAbrir, aoSenha }: { aoAbrir: () => void; aoSenha: () => void }) {
  const { c } = useTema();
  const [b, setB] = useState<Biometria | null>(null);
  const [quem, setQuem] = useState("");
  const pedir = async () => { if (await confirmarBiometria("Abrir o app da igreja").catch(() => false)) aoAbrir(); };
  useEffect(() => {
    biometriaDoAparelho().then((x) => { setB(x); if (x.ok) pedir(); else aoSenha(); });
    nomeGuardado().then((n) => setQuem(n ? primeiroNome(n) : ""));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const Icone = b?.tipo === "rosto" ? ScanFace : Fingerprint;
  return (
    <Moldura>
      <View style={{ alignItems: "center", gap: 14, paddingVertical: 20 }}>
        <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: c.realce, alignItems: "center", justifyContent: "center" }}><Icone size={44} color={AZUL} /></View>
        <Titulo>{quem ? `Olá, ${quem}!` : "Bem-vindo de volta"}</Titulo>
        <T cor={c.suave} centro>Use {b?.nome ?? "a biometria"} para abrir o aplicativo.</T>
      </View>
      <Botao onPress={pedir} icone={<Icone size={18} color="#fff" />}>Abrir com {b?.nome ?? "biometria"}</Botao>
      <Botao tipo="sec" onPress={aoSenha}>Entrar com a senha</Botao>
    </Moldura>
  );
}

export function Aguardando({ membro, sair, recarregar }: { membro: Membro; sair: () => void; recarregar: () => void }) {
  const { c } = useTema();
  const inativo = membro.situacao === "inativo";
  const [notif, setNotif] = useState(estadoNotificacoes);
  // guarda o aparelho já agora, para o aviso "Cadastro aprovado" chegar no celular;
  // e confere sozinho de tempos em tempos (e ao voltar para o app) se já foi aprovado
  useEffect(() => {
    if (inativo) return;
    void registrarAparelho();
    const t = setInterval(recarregar, 60_000);
    const s = AppState.addEventListener("change", (e) => { if (e === "active") recarregar(); });
    return () => { clearInterval(t); s.remove(); };
  }, [inativo, recarregar]);
  return (
    <Moldura>
      <View style={{ width: 52, height: 52, backgroundColor: c.realce, alignItems: "center", justifyContent: "center" }}><Clock color={c.azul} size={26} /></View>
      <Titulo>{inativo ? "Acesso desativado" : `Quase lá, ${primeiroNome(membro.nome)}!`}</Titulo>
      <T cor={c.suave}>{inativo ? "Seu acesso ao aplicativo está desativado. Fale com a secretaria da igreja." : "Recebemos o seu pedido. Assim que o cadastro for aprovado, você recebe uma notificação no celular e o aplicativo libera tudo para você."}</T>
      {!inativo && notif === "pedir" ? (
        <Botao onPress={async () => { await pedirNotificacoes(); setNotif(estadoNotificacoes()); }}>Ativar o aviso de aprovação</Botao>
      ) : null}
      {!inativo && notif === "ativas" ? <T s={13} cor={c.suave}>Notificações ligadas: avisaremos quando for aprovado.</T> : null}
      {!inativo ? <Botao tipo={notif === "pedir" ? "sec" : "pri"} onPress={recarregar}>Já fui aprovado</Botao> : null}
      <Botao tipo="sec" onPress={sair}>Sair</Botao>
    </Moldura>
  );
}

export function CriarSenha({ membro, pronto }: { membro: Membro; pronto: () => void }) {
  const { c } = useTema();
  const [nova, setNova] = useState("");
  const [conf, setConf] = useState("");
  const [erro, setErro] = useState("");
  const [indo, setIndo] = useState(false);
  const salvar = async () => {
    if (nova !== conf) return setErro("As senhas não conferem.");
    setIndo(true); setErro("");
    try { await chamar("senha", { nova }); pronto(); }
    catch (e) { setErro(e instanceof Error ? e.message : "Erro"); }
    finally { setIndo(false); }
  };
  return (
    <Moldura>
      <Titulo>Olá, {primeiroNome(membro.nome)}</Titulo>
      <T cor={c.suave}>Você entrou com a senha provisória. Crie agora a sua senha pessoal.</T>
      <Erro msg={erro} />
      <Campo rotulo="Nova senha" value={nova} onChangeText={setNova} secureTextEntry autoComplete="new-password" dica="Ao menos 8 caracteres." />
      <Campo rotulo="Repita a senha" value={conf} onChangeText={setConf} secureTextEntry autoComplete="new-password" />
      <Botao onPress={salvar} carregando={indo}>Salvar senha</Botao>
    </Moldura>
  );
}

