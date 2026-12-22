/**
 * Nova votação pelo app. Pastores e administração abrem votações da igreja
 * toda (com membros do app e, se quiserem, um link com senha para quem não usa
 * o app); líderes abrem votações internas do ministério que lideram.
 */
import { router, useLocalSearchParams } from "expo-router";
import { Check, Church, Link2, Lock, Plus, Search, Trash2, Users } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, Switch, Text, TextInput, View } from "react-native";
import { CampoData, CampoHora } from "@/componentes/Calendario";
import { IconeMinisterio } from "@/componentes/IconeMinisterio";
import { Aviso, Botao, Campo, Carregando, Tela } from "@/componentes/ui";
import { hojeBrasilia } from "@/lib/util";
import { carregarOrganizar, salvarVotacaoApp, SIGILO_APP, TIPO_APP, type Organizar, type SigiloVot, type TipoVot } from "@/lib/votacoes-org";
import { AZUL, F, RAIO, useTema } from "@/lib/tema";

const PRAZOS = [{ r: "1 hora", h: 1 }, { r: "3 horas", h: 3 }, { r: "1 dia", h: 24 }, { r: "3 dias", h: 72 }, { r: "7 dias", h: 168 }];
const sem = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** "aaaa-mm-dd" + "HH:MM" em Brasília → ISO */
const iso = (dia: string, hora: string) => new Date(`${dia}T${hora}:00-03:00`).toISOString();

export default function NovaVotacao() {
  const { c } = useTema();
  const p = useLocalSearchParams<{ grupo?: string }>();
  const [org, setOrg] = useState<Organizar | null>(null);
  const [erro, setErro] = useState("");
  const [grupo, setGrupo] = useState<string>(p.grupo ?? "");
  const [titulo, setTitulo] = useState("");
  const [descricao, setDescricao] = useState("");
  const [tipo, setTipo] = useState<TipoVot>("favor_contra_abstencao");
  const [opcoes, setOpcoes] = useState<string[]>(["", ""]);
  const [sigilo, setSigilo] = useState<SigiloVot>("secreta");
  const [prazoH, setPrazoH] = useState<number | null>(24);
  const [fimDia, setFimDia] = useState(hojeBrasilia());
  const [fimHora, setFimHora] = useState("22:00");
  const [todos, setTodos] = useState(true);
  const [escolhidos, setEscolhidos] = useState<string[]>([]);
  const [busca, setBusca] = useState("");
  const [link, setLink] = useState(false);
  const [vagas, setVagas] = useState("10");
  const [quorum, setQuorum] = useState("");
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    carregarOrganizar().then((r) => {
      setOrg(r);
      if (r.pode) setGrupo((g) => g || (r.igreja ? "igreja" : r.ministerios[0]?.id ?? ""));
    }).catch((e) => setErro(e instanceof Error ? e.message : "Erro"));
  }, []);

  const pode = org?.pode ? org : null;
  const ministerio = pode?.ministerios.find((m) => m.id === grupo);
  // quem pode entrar nesta votação: a igreja toda ou a equipe do ministério
  const universo = useMemo(() => (!pode ? [] : grupo === "igreja" ? pode.pessoas : pode.pessoas.filter((x) => ministerio?.membros.includes(x.id))), [pode, grupo, ministerio]);
  const membros = todos ? universo.map((x) => x.id) : escolhidos.filter((id) => universo.some((x) => x.id === id));
  const filtradas = universo.filter((x) => !busca.trim() || sem(x.nome).includes(sem(busca.trim())));
  const externo = grupo === "igreja" && link ? Math.max(1, Number(vagas) || 0) : 0;

  const salvar = async () => {
    if (titulo.trim().length < 3) return Alert.alert("Votação", "Escreva o título: o que está sendo votado.");
    if (tipo === "personalizada" && opcoes.filter((o) => o.trim()).length < 2) return Alert.alert("Votação", "Escreva ao menos duas opções.");
    if (!membros.length && !externo) return Alert.alert("Votação", "Escolha quem vai votar.");
    const agora = new Date();
    const fim = prazoH ? new Date(agora.getTime() + prazoH * 3600_000).toISOString() : iso(fimDia, fimHora);
    if (new Date(fim) <= agora) return Alert.alert("Votação", "O término precisa ser depois de agora.");
    setSalvando(true);
    try {
      const r = await salvarVotacaoApp({
        grupo, titulo, descricao, tipo, sigilo,
        opcoes: tipo === "personalizada" ? opcoes.filter((o) => o.trim()).map((t, i) => ({ id: `o${i + 1}`, texto: t.trim() })) : [],
        inicio: agora.toISOString(), fim, quorum: Number(quorum) || 0, encerrarQuandoTodosVotarem: !externo, rascunho: false,
        membros, externo: externo ? { ativo: true, vagas: externo } : null,
      });
      router.replace(`/votacao/gerir/${r.id}`);
    } catch (e) { Alert.alert("Votação", e instanceof Error ? e.message : "Erro"); } finally { setSalvando(false); }
  };

  const chip = (on: boolean, rotulo: string, onPress: () => void, Icone?: React.ReactNode) => (
    <Pressable key={rotulo} onPress={onPress} accessibilityRole="radio" accessibilityState={{ selected: on }}
      style={{ flexDirection: "row", alignItems: "center", gap: 6, height: 38, paddingHorizontal: 14, borderRadius: 19, backgroundColor: on ? AZUL : c.realce }}>
      {Icone}<Text style={{ fontFamily: F.negrito, fontSize: 13, color: on ? "#fff" : c.azul }}>{rotulo}</Text>
    </Pressable>
  );
  const secao = (t: string, filho: React.ReactNode, sub?: string) => (
    <View style={{ gap: 10, borderRadius: RAIO, backgroundColor: c.sup, borderWidth: 1, borderColor: c.borda, padding: 14 }}>
      <View style={{ gap: 2 }}>
        <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 1.4, color: c.suave, textTransform: "uppercase" }}>{t}</Text>
        {sub ? <Text style={{ fontFamily: F.regular, fontSize: 12.5, lineHeight: 17, color: c.suave }}>{sub}</Text> : null}
      </View>
      {filho}
    </View>
  );

  return (
    <Tela titulo="Nova votação" voltar formulario>
      {!org ? (erro ? <Aviso texto={erro} /> : <Carregando />) : !pode ? (
        <Aviso texto="Votações são abertas pelos pastores, pela administração e pelos líderes de ministérios e departamentos." />
      ) : (
        <>
          {secao("Para quem", (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {pode.igreja ? chip(grupo === "igreja", "Igreja toda", () => { setGrupo("igreja"); setEscolhidos([]); }, <Church size={15} color={grupo === "igreja" ? "#fff" : c.azul} />) : null}
              {pode.ministerios.map((m) => chip(grupo === m.id, m.nome, () => { setGrupo(m.id); setEscolhidos([]); setLink(false); }, <IconeMinisterio chave={m.icone} size={15} color={grupo === m.id ? "#fff" : c.azul} />))}
            </ScrollView>
          ), grupo === "igreja" ? "Votação da igreja, com quem você escolher." : "Votação interna: só a equipe do ministério vota, pelo app.")}

          <Campo rotulo="O que está sendo votado" value={titulo} onChangeText={setTitulo} placeholder="Ex.: Aprovação do calendário de 2027" autoCapitalize="sentences" />
          <Campo rotulo="Explicação (opcional)" value={descricao} onChangeText={setDescricao} placeholder="Contexto para quem vai votar" multiline style={{ minHeight: 90, textAlignVertical: "top" }} />

          {secao("Opções de voto", (
            <View style={{ gap: 10 }}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {(Object.keys(TIPO_APP) as TipoVot[]).map((k) => chip(tipo === k, TIPO_APP[k], () => setTipo(k)))}
              </View>
              {tipo === "personalizada" ? (
                <View style={{ gap: 8 }}>
                  {opcoes.map((o, i) => (
                    <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <TextInput value={o} onChangeText={(t) => setOpcoes((l) => l.map((x, j) => (j === i ? t : x)))} placeholder={`Opção ${i + 1}`} placeholderTextColor={c.suave}
                        style={{ flex: 1, height: 46, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: c.borda, fontFamily: F.regular, fontSize: 15, color: c.texto }} />
                      <Pressable disabled={opcoes.length <= 2} onPress={() => setOpcoes((l) => l.filter((_, j) => j !== i))} accessibilityLabel={`Tirar opção ${i + 1}`} hitSlop={6} style={{ opacity: opcoes.length <= 2 ? 0.3 : 1 }}><Trash2 size={18} color={c.suave} /></Pressable>
                    </View>
                  ))}
                  {opcoes.length < 12 ? <Pressable onPress={() => setOpcoes((l) => [...l, ""])} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><Plus size={16} color={c.azul} /><Text style={{ fontFamily: F.negrito, fontSize: 13, color: c.azul }}>Adicionar opção</Text></Pressable> : null}
                </View>
              ) : null}
            </View>
          ))}

          {secao("Sigilo", (
            <View style={{ gap: 8 }}>
              {(Object.keys(SIGILO_APP) as SigiloVot[]).map((k) => {
                const on = sigilo === k;
                return (
                  <Pressable key={k} onPress={() => setSigilo(k)} accessibilityRole="radio" accessibilityState={{ selected: on }}
                    style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: 14, borderWidth: 1.5, borderColor: on ? AZUL : c.borda, backgroundColor: on ? c.realce : "transparent" }}>
                    <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: on ? AZUL : c.borda, backgroundColor: on ? AZUL : "transparent", alignItems: "center", justifyContent: "center" }}>{on ? <Check size={13} color="#fff" /> : null}</View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontFamily: F.negrito, fontSize: 14, color: c.texto }}>{SIGILO_APP[k].t}</Text>
                      <Text style={{ fontFamily: F.regular, fontSize: 12.5, lineHeight: 17, color: c.suave }}>{SIGILO_APP[k].d}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}

          {secao("Prazo", (
            <View style={{ gap: 10 }}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {PRAZOS.map((x) => chip(prazoH === x.h, x.r, () => setPrazoH(x.h)))}
                {chip(prazoH === null, "Escolher", () => setPrazoH(null))}
              </View>
              {prazoH === null ? (
                <View style={{ gap: 8 }}>
                  <CampoData rotulo="Termina no dia" valor={fimDia} aoMudar={setFimDia} minimo={hojeBrasilia()} />
                  <CampoHora rotulo="às" valor={fimHora} aoMudar={setFimHora} />
                </View>
              ) : <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: c.suave }}>Começa agora e termina daqui a {PRAZOS.find((x) => x.h === prazoH)?.r}.</Text>}
            </View>
          ))}

          {secao(`Quem vota pelo app · ${membros.length}`, (
            <View style={{ gap: 10 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <Users size={18} color={c.azul} />
                <Text style={{ flex: 1, fontFamily: F.semi, fontSize: 14, color: c.texto }}>{grupo === "igreja" ? `Todos os membros do app (${universo.length})` : `Toda a equipe (${universo.length})`}</Text>
                <Switch value={todos} onValueChange={setTodos} trackColor={{ true: AZUL, false: c.borda }} thumbColor="#fff" />
              </View>
              {!todos ? (
                <View style={{ gap: 8 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderColor: c.borda, borderRadius: 999, paddingHorizontal: 12 }}>
                    <Search size={15} color={c.suave} />
                    <TextInput value={busca} onChangeText={setBusca} placeholder="Buscar pelo nome" placeholderTextColor={c.suave} style={{ flex: 1, height: 42, fontFamily: F.regular, fontSize: 14, color: c.texto }} />
                  </View>
                  <View style={{ maxHeight: 320 }}>
                    <ScrollView nestedScrollEnabled>
                      {filtradas.map((x) => {
                        const on = escolhidos.includes(x.id);
                        return (
                          <Pressable key={x.id} onPress={() => setEscolhidos((l) => (on ? l.filter((y) => y !== x.id) : [...l, x.id]))} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
                            style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: c.borda }}>
                            <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: on ? AZUL : c.borda, backgroundColor: on ? AZUL : "transparent", alignItems: "center", justifyContent: "center" }}>{on ? <Check size={13} color="#fff" /> : null}</View>
                            <Text style={{ flex: 1, fontFamily: on ? F.negrito : F.regular, fontSize: 14.5, color: c.texto }}>{x.nome}</Text>
                          </Pressable>
                        );
                      })}
                    </ScrollView>
                  </View>
                </View>
              ) : null}
            </View>
          ), "Membros do app votam já identificados e recebem uma notificação.")}

          {grupo === "igreja" ? secao("Quem não usa o app", (
            <View style={{ gap: 10 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <Link2 size={18} color={c.azul} />
                <Text style={{ flex: 1, fontFamily: F.semi, fontSize: 14, color: c.texto }}>Votar pelo link, com senha</Text>
                <Switch value={link} onValueChange={setLink} trackColor={{ true: AZUL, false: c.borda }} thumbColor="#fff" />
              </View>
              {link ? <Campo rotulo="Quantas pessoas podem votar pelo link" value={vagas} onChangeText={(t) => setVagas(t.replace(/\D/g, "").slice(0, 4))} keyboardType="number-pad" dica="Quando as vagas acabam, o link para de aceitar novas pessoas." /> : null}
            </View>
          ), "Geramos um link e uma senha, com uma mensagem pronta para você enviar. A pessoa se identifica e o sistema confere no rol de membros: um voto por pessoa.") : null}

          <Campo rotulo="Quórum mínimo (opcional)" value={quorum} onChangeText={(t) => setQuorum(t.replace(/\D/g, "").slice(0, 4))} keyboardType="number-pad" placeholder="Sem mínimo" dica="Número de votos para a votação valer." />

          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Lock size={14} color={c.suave} />
            <Text style={{ flex: 1, fontFamily: F.regular, fontSize: 12.5, lineHeight: 17, color: c.suave }}>Votos esperados: {membros.length + externo}. Depois do primeiro voto não dá para mudar as opções nem o sigilo.</Text>
          </View>
          <Botao carregando={salvando} onPress={salvar}>Abrir votação</Botao>
        </>
      )}
    </Tela>
  );
}
