/**
 * Ministérios e escalas (administração do app: Albert e Renan): todos os
 * ministérios num lugar só. Cada um abre a mesma gestão da liderança: equipe,
 * funções, liderança, escalas e repetições.
 */
import { router, useFocusEffect } from "expo-router";
import { AlertTriangle, ChevronRight, Crown, FilePen, Search, Users } from "lucide-react-native";
import { useCallback, useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { IconeMinisterio } from "@/componentes/IconeMinisterio";
import { Aviso, Carregando, Tela } from "@/componentes/ui";
import { M, sombra1 } from "@/componentes/escalas/Pecas";
import { gravarCache, lerCache } from "@/lib/cache";
import { carregarMinisteriosAdmin, type MinisterioAdmin } from "@/lib/escalas";
import { F } from "@/lib/tema";

const sem = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const quando = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo" });

export default function MinisteriosAdmin() {
  const [l, setL] = useState<MinisterioAdmin[] | null>(null);
  const [erro, setErro] = useState("");
  const [busca, setBusca] = useState("");

  const carregar = useCallback(() => {
    carregarMinisteriosAdmin().then((r) => { setL(r.ministerios); setErro(""); gravarCache("ministerios-admin", r.ministerios); }).catch((e) => setErro(e instanceof Error ? e.message : "Erro"));
  }, []);
  useFocusEffect(useCallback(() => {
    lerCache<MinisterioAdmin[]>("ministerios-admin").then((g) => g && setL((x) => x ?? g));
    carregar();
  }, [carregar]));

  const lista = useMemo(() => (l ?? []).filter((m) => !busca.trim() || sem(`${m.nome} ${m.lideres.join(" ")}`).includes(sem(busca.trim()))), [l, busca]);
  const pessoas = (l ?? []).reduce((n, m) => n + m.pessoas, 0);
  const atencao = (l ?? []).filter((m) => !m.lideres.length || m.semFuncao || m.vagasAbertas).length;

  return (
    <Tela titulo="Ministérios e escalas" voltar atualizar={carregar}>
      {!l ? (erro ? <Aviso texto={erro} acao={carregar} /> : <Carregando />) : (
        <>
          <View style={{ flexDirection: "row", gap: 10 }}>
            {[[String(l.length), "ministérios"], [String(pessoas), "lugares nas equipes"], [String(atencao), "pedem atenção"]].map(([n, r], i) => (
              <View key={r} style={{ flex: 1, backgroundColor: M.branco, borderRadius: M.rL, padding: 12, gap: 2, borderTopWidth: 3, borderTopColor: i === 2 && atencao ? "#CC2127" : M.acao, ...sombra1 }}>
                <Text style={{ fontFamily: F.extra, fontSize: 22, color: M.azul }}>{n}</Text>
                <Text style={{ fontFamily: F.regular, fontSize: 11.5, lineHeight: 15, color: M.medio }}>{r}</Text>
              </View>
            ))}
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: M.branco, borderRadius: 999, paddingHorizontal: 14, ...sombra1 }}>
            <Search size={16} color={M.medio} />
            <TextInput value={busca} onChangeText={setBusca} placeholder="Buscar ministério ou líder" placeholderTextColor={M.medio} style={{ flex: 1, height: 46, fontFamily: F.regular, fontSize: 14, color: M.grafite }} />
          </View>

          <View style={{ gap: 10 }}>
            {lista.map((m) => {
              const avisos = [!m.lideres.length ? "sem líder" : "", m.semFuncao ? `${m.semFuncao} sem função` : "", m.vagasAbertas ? `${m.vagasAbertas} ${m.vagasAbertas === 1 ? "vaga aberta" : "vagas abertas"}` : ""].filter(Boolean);
              return (
                <Pressable key={m.id} onPress={() => router.push(`/ministerio/${m.id}?aba=equipe`)} accessibilityRole="button" accessibilityLabel={`${m.nome}, ${m.pessoas} pessoas`}
                  style={({ pressed }) => ({ backgroundColor: M.branco, borderRadius: M.rL, padding: 14, gap: 10, transform: [{ scale: pressed ? 0.99 : 1 }], ...sombra1 })}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                    <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: M.nevoa, alignItems: "center", justifyContent: "center" }}><IconeMinisterio chave={m.icone} size={20} color={M.azul} /></View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text numberOfLines={1} style={{ fontFamily: F.negrito, fontSize: 15.5, color: M.grafite }}>{m.nome}</Text>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                        <Crown size={12} color={M.medio} />
                        <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.regular, fontSize: 12.5, color: M.medio }}>{m.lideres.length ? m.lideres.join(", ") : "Sem liderança definida"}</Text>
                      </View>
                    </View>
                    <ChevronRight size={18} color={M.medio} />
                  </View>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    <Selo Icone={Users} t={`${m.pessoas} ${m.pessoas === 1 ? "pessoa" : "pessoas"} · ${m.funcoes} ${m.funcoes === 1 ? "função" : "funções"}`} />
                    {m.rascunhos ? <Selo Icone={FilePen} t={`${m.rascunhos} ${m.rascunhos === 1 ? "rascunho" : "rascunhos"}`} /> : null}
                    {avisos.length ? <Selo Icone={AlertTriangle} t={avisos.join(" · ")} alerta /> : null}
                  </View>
                  {m.proxima ? <Text style={{ fontFamily: F.regular, fontSize: 12, color: M.medio }}>Próxima escala: {m.proxima.titulo} · {quando(m.proxima.inicio)}</Text> : null}
                </Pressable>
              );
            })}
            {!lista.length ? <Text style={{ textAlign: "center", fontFamily: F.regular, fontSize: 13.5, color: M.medio, paddingVertical: 20 }}>Nenhum ministério encontrado.</Text> : null}
          </View>
        </>
      )}
    </Tela>
  );
}

function Selo({ Icone, t, alerta }: { Icone: typeof Users; t: string; alerta?: boolean }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, height: 28, borderRadius: 14, backgroundColor: alerta ? "rgba(204,33,39,0.08)" : M.nevoa }}>
      <Icone size={12} color={alerta ? "#CC2127" : M.azul} />
      <Text style={{ fontFamily: F.semi, fontSize: 11.5, color: alerta ? "#A81A20" : M.azul }}>{t}</Text>
    </View>
  );
}
