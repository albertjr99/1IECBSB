/**
 * Editar a cifra de uma música do repertório. Vale para toda a equipe, e fica
 * registrado quem mudou, quando e o que mudou (Histórico da cifra).
 */
import { router, useLocalSearchParams, useNavigation, usePreventRemove } from "expo-router";
import { History } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Alert, Platform, Pressable, Text, TextInput, View } from "react-native";
import { Aviso, Botao, Carregando, Tela } from "@/componentes/ui";
import { limparCifra } from "@/lib/cifra-texto";
import { carregarCifra, salvarCifra } from "@/lib/repertorio";
import { AZUL, F, RAIO_CAMPO, useTema } from "@/lib/tema";

const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "ui-monospace, Menlo, Consolas, monospace" });

export default function EditarCifra() {
  const { c } = useTema();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [original, setOriginal] = useState<string | null>(null);
  const [texto, setTexto] = useState("");
  const [titulo, setTitulo] = useState("");
  const [tom, setTom] = useState("");
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    // sempre a versão mais nova do servidor, para não desfazer a correção de outra pessoa
    carregarCifra(id, false).then((r) => { setOriginal(r.texto ?? ""); setTexto(r.texto ?? ""); setTitulo(r.titulo); setTom(r.tom ?? ""); }).catch((e) => setErro(e instanceof Error ? e.message : "Erro"));
  }, [id]);

  const mudou = original !== null && texto.trimEnd() !== original.trimEnd();
  const linhas = texto.split("\n").length;

  // sair com mudanças não salvas pede confirmação (botão voltar, gesto ou seta)
  const navigation = useNavigation();
  const [salvo, setSalvo] = useState(false);
  usePreventRemove(mudou && !salvo, ({ data }) => {
    Alert.alert("Descartar mudanças?", "O que você mudou na cifra não foi salvo.", [
      { text: "Continuar editando", style: "cancel" },
      { text: "Descartar", style: "destructive", onPress: () => navigation.dispatch(data.action) },
    ]);
  });

  const salvar = async () => {
    setOcupado(true);
    try {
      await salvarCifra(id, texto);
      setSalvo(true);
      setTimeout(() => router.back(), 0);
    } catch (e) { Alert.alert("Cifra", e instanceof Error ? e.message : "Erro"); } finally { setOcupado(false); }
  };

  return (
    <Tela titulo="Editar cifra" voltar formulario direita={
      <Pressable hitSlop={8} onPress={() => router.push(`/repertorio/historico?id=${id}`)} accessibilityLabel="Histórico da cifra" style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center" }}><History size={19} color={c.azul} /></Pressable>
    }>
      {original === null ? (erro ? <Aviso texto={erro} /> : <Carregando texto="Abrindo a cifra…" />) : (
        <>
          <View style={{ gap: 4 }}>
            <Text style={{ fontFamily: F.extra, fontSize: 22, letterSpacing: -0.3, color: c.escuro ? c.texto : AZUL }}>{titulo}</Text>
            <Text style={{ fontFamily: F.regular, fontSize: 13.5, lineHeight: 19, color: c.suave }}>
              {tom ? `Edite no tom original (${tom}). ` : ""}Acordes na linha de cima da letra. A correção vale para toda a equipe e fica no histórico com o seu nome.
            </Text>
          </View>
          <TextInput
            value={texto}
            onChangeText={(t) => setTexto(limparCifra(t))}
            multiline
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
            accessibilityLabel={`Cifra de ${titulo}`}
            style={{ minHeight: 420, padding: 14, fontFamily: MONO, fontSize: 14, lineHeight: 20, color: c.texto, backgroundColor: c.sup, borderWidth: 1, borderColor: mudou ? c.azul : c.borda, borderRadius: RAIO_CAMPO, textAlignVertical: "top" }}
          />
          <Text style={{ fontFamily: F.regular, fontSize: 12, color: c.suave }}>{linhas} {linhas === 1 ? "linha" : "linhas"}{mudou ? " · com mudanças não salvas" : ""}</Text>
          <Botao carregando={ocupado} desativado={!mudou} onPress={salvar}>{mudou ? "Salvar cifra" : "Nenhuma mudança"}</Botao>
        </>
      )}
    </Tela>
  );
}
