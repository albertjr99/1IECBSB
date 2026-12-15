/** Dados do membro, foto e troca de senha. */
import { CampoData } from "@/componentes/Calendario";
import { hojeBrasilia } from "@/lib/util";
import * as ImageManipulator from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams } from "expo-router";
import { Camera } from "lucide-react-native";
import { useState } from "react";
import { Alert, Pressable, View } from "react-native";
import { Avatar, Botao, Campo, Cartao, Sobre, T, Tela } from "@/componentes/ui";
import { chamar } from "@/lib/api";
import { useMembro } from "@/lib/sessao";
import { AZUL, useTema } from "@/lib/tema";
import { mascaraCelular } from "@/lib/util";

export default function Perfil() {
  const { senha: focoSenha } = useLocalSearchParams<{ senha?: string }>();
  const { membro, salvarPerfil } = useMembro();
  const { c } = useTema();
  const [celular, setCelular] = useState(membro.celular);
  const [email, setEmail] = useState(membro.email);
  const [nasc, setNasc] = useState(membro.nascimento ?? "");
  const [salvando, setSalvando] = useState(false);
  const [atual, setAtual] = useState("");
  const [nova, setNova] = useState("");
  const [trocando, setTrocando] = useState(false);

  const foto = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 1 });
    if (r.canceled || !r.assets[0]) return;
    // recorta o quadrado do meio antes de reduzir: no app do iPhone (web) e quando a pessoa
    // não recorta, a foto vem retangular, e reduzir direto para 320×320 achatava o rosto
    const { uri, width: w = 0, height: h = 0 } = r.assets[0];
    const lado = Math.min(w, h);
    const acoes: ImageManipulator.Action[] = lado > 0 && w !== h ? [{ crop: { originX: Math.round((w - lado) / 2), originY: Math.round((h - lado) / 2), width: lado, height: lado } }] : [];
    acoes.push({ resize: { width: 320 } });
    const m = await ImageManipulator.manipulateAsync(uri, acoes, { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG, base64: true });
    try { await salvarPerfil({ foto: `data:image/jpeg;base64,${m.base64}` }); }
    catch (e) { Alert.alert("Foto", e instanceof Error ? e.message : "Não foi possível salvar."); }
  };
  const salvar = async () => {
    setSalvando(true);
    try {
      await salvarPerfil({ celular, email, nascimento: nasc || membro.nascimento });
      Alert.alert("Pronto", "Seus dados foram atualizados.");
    } catch (e) { Alert.alert("Dados", e instanceof Error ? e.message : "Erro"); }
    finally { setSalvando(false); }
  };
  const trocar = async () => {
    setTrocando(true);
    try { await chamar("senha", { atual, nova }); setAtual(""); setNova(""); Alert.alert("Senha", "Senha alterada."); }
    catch (e) { Alert.alert("Senha", e instanceof Error ? e.message : "Erro"); }
    finally { setTrocando(false); }
  };

  return (
    <Tela voltar titulo={focoSenha ? "Trocar senha" : "Meus dados"}>
      {!focoSenha ? (
        <>
          <View style={{ alignItems: "center", gap: 10 }}>
            <Pressable onPress={foto}>
              <Avatar nome={membro.nome} foto={membro.foto} tam={110} />
              <View style={{ position: "absolute", right: -6, bottom: -6, width: 36, height: 36, backgroundColor: AZUL, alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: c.fundo, borderRadius: 10 }}><Camera size={16} color="#fff" /></View>
            </Pressable>
            <T s={18} f="Montserrat_700Bold" centro>{membro.nome}</T>
            {membro.foto ? <Pressable onPress={() => salvarPerfil({ foto: null as unknown as string }).catch(() => {})}><T s={12.5} cor={c.suave} style={{ textDecorationLine: "underline" }}>Remover foto</T></Pressable> : null}
          </View>
          <Cartao style={{ padding: 16, gap: 14 }}>
            <Campo rotulo="Celular" value={celular} onChangeText={(t) => setCelular(mascaraCelular(t))} keyboardType="phone-pad" />
            <Campo rotulo="E-mail" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
            <CampoData rotulo="Data de nascimento" valor={nasc} aoMudar={setNasc} maximo={hojeBrasilia()} anos />
            <Botao onPress={salvar} carregando={salvando}>Salvar</Botao>
          </Cartao>
          <T s={12.5} cor={c.suave}>Para corrigir o nome, fale com a secretaria.</T>
        </>
      ) : null}
      <Sobre style={{ marginTop: 6 }}>Senha</Sobre>
      <Cartao style={{ padding: 16, gap: 14 }}>
        <Campo rotulo="Senha atual" value={atual} onChangeText={setAtual} secureTextEntry autoComplete="current-password" />
        <Campo rotulo="Nova senha" value={nova} onChangeText={setNova} secureTextEntry autoComplete="new-password" dica="Ao menos 8 caracteres." />
        <Botao tipo="sec" onPress={trocar} carregando={trocando} desativado={!atual || nova.length < 8}>Trocar senha</Botao>
      </Cartao>
    </Tela>
  );
}
