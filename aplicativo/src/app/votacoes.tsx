/** Votações da igreja (antes ficavam em Participar). */
import { useFocusEffect } from "expo-router";
import { Vote } from "lucide-react-native";
import { useCallback, useState } from "react";
import { View } from "react-native";
import { Aviso, Carregando, T, Tela } from "@/componentes/ui";
import { CartaoVotacao, Vazio } from "@/componentes/Votacoes";
import { gravarCache, lerCache } from "@/lib/cache";
import { carregarParticipacao, type Participacao } from "@/lib/participar";
import { useTema } from "@/lib/tema";

export default function Votacoes() {
  const { c } = useTema();
  const [d, setD] = useState<Participacao | null>(null);
  const [erro, setErro] = useState("");
  const [atualizando, setAtualizando] = useState(false);
  const carregar = useCallback(async () => {
    const g = await lerCache<Participacao>("participar"); if (g) setD((x) => x ?? g);
    try { const r = await carregarParticipacao(); setD(r); setErro(""); gravarCache("participar", r); }
    catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível carregar."); }
    setAtualizando(false);
  }, []);
  useFocusEffect(useCallback(() => { carregar(); const t = setInterval(carregar, 45_000); return () => clearInterval(t); }, [carregar]));
  return (
    <Tela titulo="Votações" voltar atualizar={() => { setAtualizando(true); carregar(); }} atualizando={atualizando}>
      <T cor={c.suave} s={14}>As votações e assembleias da igreja de que você participa.</T>
      {!d ? (erro ? <Aviso texto={erro} acao={carregar} /> : <Carregando />) : d.votacoes.length === 0 ? (
        <Vazio I={Vote} texto="Nenhuma votação para você no momento. Quando a igreja abrir uma votação, ela aparece aqui e você recebe um aviso." />
      ) : (
        <View style={{ gap: 12 }}>{d.votacoes.map((v) => <CartaoVotacao key={v.id} v={v} />)}</View>
      )}
    </Tela>
  );
}
