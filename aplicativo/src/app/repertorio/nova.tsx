/**
 * Adicionar (ou corrigir) uma música no repertório: nome, artista, tom, link
 * para ouvir e a cifra colada. Depois de salva, vale para toda a equipe.
 */
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Platform, Text, TextInput, View } from "react-native";
import { Botao, Campo, Tela } from "@/componentes/ui";
import { limparCifra } from "@/lib/cifra-texto";
import { carregarCifra, carregarRepertorio, listaGuardada, salvarMusica } from "@/lib/repertorio";
import { F, RAIO_CAMPO, useTema } from "@/lib/tema";

const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "ui-monospace, Menlo, Consolas, monospace" });

export default function NovaMusica() {
  const { c } = useTema();
  const p = useLocalSearchParams<{ id?: string; titulo?: string }>();
  const [titulo, setTitulo] = useState(p.titulo ?? "");
  const [artista, setArtista] = useState("");
  const [tom, setTom] = useState("");
  const [link, setLink] = useState("");
  const [cifra, setCifra] = useState("");
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    if (!p.id) return;
    listaGuardada().then((l) => { const m = l?.musicas.find((x) => x.id === p.id); if (m) { setTitulo(m.titulo); setArtista(m.artista ?? ""); setTom(m.tom ?? ""); setLink(m.link ?? ""); } });
    carregarCifra(p.id, false).then((r) => setCifra(r.texto ?? "")).catch(() => {});
  }, [p.id]);

  const salvar = async () => {
    setOcupado(true);
    try {
      const r = await salvarMusica({ id: p.id, titulo, artista, tom, link, cifra });
      await carregarRepertorio().catch(() => null);
      if (p.id) router.back(); else router.replace(`/repertorio/${r.id}`);
    } catch (e) { Alert.alert("Repertório", e instanceof Error ? e.message : "Erro"); } finally { setOcupado(false); }
  };

  return (
    <Tela titulo={p.id ? "Editar música" : "Nova música"} voltar>
      <Text style={{ fontFamily: F.regular, fontSize: 14, lineHeight: 20, color: c.suave }}>
        {p.id ? "As mudanças valem para toda a equipe." : "A música entra no repertório da igreja e fica disponível para todos os líderes e ministros."}
      </Text>
      <Campo rotulo="Nome da música" value={titulo} onChangeText={setTitulo} placeholder="Ex.: Grande é o Senhor" autoCapitalize="sentences" />
      <Campo rotulo="Artista ou ministério (opcional)" value={artista} onChangeText={setArtista} placeholder="Ex.: Adhemar de Campos" />
      <Campo rotulo="Tom (opcional)" value={tom} onChangeText={(t) => setTom(t.replace(/\s/g, "").slice(0, 4))} placeholder="Ex.: G, Bb, F#m" autoCapitalize="characters" autoCorrect={false} dica="Com o tom, o app consegue mudar a cifra para outro tom." />
      <Campo rotulo="Link para ouvir (opcional)" value={link} onChangeText={setLink} placeholder="https://youtube.com/…" autoCapitalize="none" autoCorrect={false} keyboardType="url" />
      <View style={{ gap: 6 }}>
        <Text style={{ fontFamily: F.semi, fontSize: 13, color: c.suave }}>Cifra (opcional)</Text>
        <TextInput
          value={cifra}
          onChangeText={(t) => setCifra(limparCifra(t))}
          multiline
          autoCapitalize="none"
          autoCorrect={false}
          placeholder={"Cole aqui a cifra, com os acordes\nna linha de cima da letra:\n\n  G          D\nGrande é o Senhor"}
          placeholderTextColor={c.suave + "99"}
          accessibilityLabel="Cifra"
          style={{ minHeight: 260, padding: 14, fontFamily: MONO, fontSize: 14, lineHeight: 20, color: c.texto, backgroundColor: c.sup, borderWidth: 1, borderColor: c.borda, borderRadius: RAIO_CAMPO, textAlignVertical: "top" }}
        />
        <Text style={{ fontFamily: F.regular, fontSize: 12, color: c.suave }}>Dica: copie do Cifra Club ou de um documento e cole aqui. O alinhamento é mantido.</Text>
      </View>
      <Botao carregando={ocupado} onPress={salvar}>{p.id ? "Salvar mudanças" : "Adicionar ao repertório"}</Botao>
    </Tela>
  );
}
