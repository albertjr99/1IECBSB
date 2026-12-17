/**
 * Agenda da igreja: calendário da secretaria, agenda dos boletins e eventos do
 * site (retiros, congressos…), do mês atual até o fim do ano do calendário;
 * e os pedidos de datas dos líderes.
 */
import { useCallback, useMemo, useState } from "react";
import { Alert, Pressable, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { Check, ChevronLeft, ChevronRight, Clock, Lock, Send, Ticket, Trash2, X } from "lucide-react-native";
import { Aviso, Botao, Cartao, Carregando, T, Tela } from "@/componentes/ui";
import { Folha, Rotulo } from "@/componentes/Folha";
import { CampoData, CampoHora } from "@/componentes/Calendario";
import { CampoTexto } from "@/componentes/MinhasEscalas";
import { MESES, SITUACAO_PEDIDO_ROTULO, cancelarPedido, carregarCalendario, diaDaSemana, diasDoEvento, pedirData, type Agenda } from "@/lib/secretaria";
import { AZUL, F, VERMELHO, useTema } from "@/lib/tema";
import { dataBR } from "@/lib/util";

const SEM = ["D", "S", "T", "Q", "Q", "S", "S"];
const SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const MEDIO = "#5B7F99", CEU = "#D9E6EF", VERDE = "#047857";
const p2 = (n: number) => String(n).padStart(2, "0");
const dataLonga = (d: string) => `${SEMANA[diaDaSemana(d)]}, ${Number(d.slice(8, 10))} de ${MESES[Number(d.slice(5, 7)) - 1]}`;

type Dia = { eventos: Agenda["eventos"]; meus: Agenda["meusPedidos"]; bloqueado: boolean; analise: boolean };

export default function Calendario() {
  const { c } = useTema();
  const [d, setD] = useState<Agenda | null>(null);
  const [erro, setErro] = useState("");
  const [cursor, setCursor] = useState<string | null>(null);
  const [dia, setDia] = useState<string | null>(null);
  const [pedindo, setPedindo] = useState<string | null>(null);
  const carregar = useCallback(() => carregarCalendario().then((r) => { setD(r); setErro(""); }).catch((e) => setErro(e instanceof Error ? e.message : "Erro")), []);
  useFocusEffect(useCallback(() => { carregar(); }, [carregar]));

  const porDia = useMemo(() => {
    const m = new Map<string, Dia>();
    if (!d) return m;
    const pega = (k: string) => { let x = m.get(k); if (!x) { x = { eventos: [], meus: [], bloqueado: false, analise: false }; m.set(k, x); } return x; };
    for (const e of d.eventos) for (const k of diasDoEvento(e)) { const x = pega(k); x.eventos.push(e); if (e.bloqueia) x.bloqueado = true; }
    for (const p of d.meusPedidos.filter((x) => x.situacao === "pendente")) for (const k of diasDoEvento(p)) pega(k).meus.push(p);
    for (const k of d.emAnalise) pega(k).analise = true;
    return m;
  }, [d]);

  if (!d) return <Tela voltar titulo="Agenda da igreja">{erro ? <Aviso texto={erro} acao={carregar} /> : <Carregando />}</Tela>;
  // meses navegáveis: do mês atual até o fim do ano do calendário
  const de = d.de ?? `${d.ano}-01`, ateM = d.ate ?? `${d.ano}-12`;
  const atual = cursor && cursor >= de && cursor <= ateM ? cursor : de;
  const ano = Number(atual.slice(0, 4));
  const mes = Number(atual.slice(5, 7));
  const mover = (n: number) => { const t = new Date(Date.UTC(ano, mes - 1 + n, 1)); setCursor(`${t.getUTCFullYear()}-${p2(t.getUTCMonth() + 1)}`); };
  const primeiro = atual <= de, ultimo = atual >= ateM;
  const podePedir = (k: string) => d.lider && d.aberto && k.startsWith(String(d.ano));
  const vazio = diaDaSemana(`${ano}-${p2(mes)}-01`);
  const total = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  const doMes = d.eventos.filter((e) => e.data.slice(0, 7) === atual || (e.dataFim && e.data.slice(0, 7) < atual && e.dataFim.slice(0, 7) >= atual)).sort((a, b) => a.data.localeCompare(b.data));
  const info = dia ? porDia.get(dia) : undefined;
  const celulas: (string | null)[] = [...Array.from({ length: vazio }, () => null), ...Array.from({ length: total }, (_, i) => `${ano}-${p2(mes)}-${p2(i + 1)}`)];
  while (celulas.length % 7) celulas.push(null);

  return (
    <Tela voltar titulo="Agenda da igreja" atualizar={carregar}>
      {d.lider ? (
        <Cartao style={{ padding: 14, flexDirection: "row", gap: 12, borderColor: d.aberto ? AZUL : c.borda }}>
          {d.aberto ? <Clock size={19} color={c.azul} /> : <Lock size={19} color={c.suave} />}
          <T s={14} cor={c.suave} style={{ flex: 1 }}>{d.aberto ? `Toque num dia livre para pedir a data do seu departamento. Pedidos até ${dataBR(d.pedidosAte!)}; o pastor aprova e você é avisado.` : "O prazo para pedir datas está fechado. Fale com a secretaria se precisar de alguma."}</T>
        </Cartao>
      ) : null}

      <Cartao style={{ padding: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
          <Pressable hitSlop={10} disabled={primeiro} onPress={() => mover(-1)} style={{ opacity: primeiro ? 0.3 : 1, padding: 6 }} accessibilityLabel="Mês anterior"><ChevronLeft size={22} color={c.azul} /></Pressable>
          <T f={F.negrito} s={18} cor={c.azul} style={{ textTransform: "capitalize" }}>{MESES[mes - 1]} {ano}</T>
          <Pressable hitSlop={10} disabled={ultimo} onPress={() => mover(1)} style={{ opacity: ultimo ? 0.3 : 1, padding: 6 }} accessibilityLabel="Próximo mês"><ChevronRight size={22} color={c.azul} /></Pressable>
        </View>
        <View style={{ flexDirection: "row" }}>{SEM.map((s, i) => <T key={i} s={11} f={F.negrito} cor={c.suave} centro style={{ flex: 1, paddingBottom: 4 }}>{s}</T>)}</View>
        {Array.from({ length: celulas.length / 7 }, (_, l) => (
          <View key={l} style={{ flexDirection: "row", gap: 3, marginBottom: 3 }}>
            {celulas.slice(l * 7, l * 7 + 7).map((k, i) => {
              if (!k) return <View key={i} style={{ flex: 1, aspectRatio: 1 }} />;
              const x = porDia.get(k);
              const reservado = x?.bloqueado;
              const dep = x?.eventos.some((e) => e.departamento);
              const meu = (x?.meus.length ?? 0) > 0;
              return (
                <Pressable key={k} onPress={() => setDia(k)} style={{ flex: 1, aspectRatio: 1, alignItems: "center", justifyContent: "center", backgroundColor: reservado ? AZUL : dep ? CEU : "transparent", borderWidth: meu ? 1.5 : 0, borderStyle: meu ? "dashed" : "solid", borderColor: AZUL, borderRadius: 999 }}>
                  <T s={14} f={F.semi} cor={reservado ? "#fff" : dep ? AZUL : c.texto}>{Number(k.slice(8))}</T>
                  {reservado ? <Lock size={8} color="#fff" style={{ position: "absolute", top: 3, right: 3 }} /> : null}
                  {x?.eventos.length && !reservado && !dep ? <View style={{ position: "absolute", bottom: 4, width: 5, height: 5, borderRadius: 3, backgroundColor: x.eventos.some((e) => e.inscricoes) ? VERMELHO : AZUL }} />
                    : x?.analise && !meu ? <View style={{ position: "absolute", bottom: 4, width: 4, height: 4, borderRadius: 2, backgroundColor: c.suave }} /> : null}
                </Pressable>
              );
            })}
          </View>
        ))}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 6 }}>
          <Legenda cor={AZUL} texto="Reservado" />
          <Legenda ponto={AZUL} texto="Igreja" />
          <Legenda ponto={VERMELHO} texto="Com inscrição" />
          <Legenda cor={CEU} texto="Departamentos" />
          {d.lider ? <Legenda tracejado texto="Meu pedido" /> : null}
        </View>
      </Cartao>

      <View style={{ gap: 8 }}>
        <Rotulo>{`Em ${MESES[mes - 1]}`}</Rotulo>
        {!doMes.length ? <T s={14} cor={c.suave}>Nenhum compromisso marcado.</T> : (
          <Cartao style={{ padding: 0 }}>
            {doMes.map((e, i) => (
              <Pressable key={e.id} onPress={() => setDia(e.data)} style={{ flexDirection: "row", gap: 12, paddingHorizontal: 14, paddingVertical: 11, borderTopWidth: i ? 1 : 0, borderTopColor: c.borda }}>
                <T s={13} f={F.negrito} cor={c.azul} style={{ width: 46 }}>{dataBR(e.data).slice(0, 5)}</T>
                <View style={{ flex: 1 }}>
                  <T s={14.5}>{e.titulo}</T>
                  {e.departamento || e.hora || e.dataFim ? <T s={12} cor={c.suave}>{[e.departamento, e.hora, e.dataFim ? `até ${dataBR(e.dataFim).slice(0, 5)}` : null].filter(Boolean).join(" · ")}</T> : null}
                </View>
                {e.inscricoes ? <Ticket size={14} color={VERMELHO} /> : e.bloqueia ? <Lock size={13} color={c.suave} /> : null}
              </Pressable>
            ))}
          </Cartao>
        )}
      </View>

      {d.lider ? (
        <View style={{ gap: 8 }}>
          <Rotulo>Meus pedidos</Rotulo>
          {!d.meusPedidos.filter((p) => p.situacao !== "cancelado").length ? <T s={14} cor={c.suave}>Nenhum pedido ainda.</T> : (
            <Cartao style={{ padding: 0 }}>
              {d.meusPedidos.filter((p) => p.situacao !== "cancelado").map((p, i) => (
                <View key={p.id} style={{ flexDirection: "row", gap: 12, paddingHorizontal: 14, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.borda }}>
                  <T s={13} f={F.negrito} cor={c.azul} style={{ width: 46 }}>{dataBR(p.data).slice(0, 5)}</T>
                  <View style={{ flex: 1, gap: 2 }}>
                    <T s={14.5} f={F.semi}>{p.titulo}</T>
                    <T s={12} cor={c.suave}>{p.departamento}</T>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                      {p.situacao === "aprovado" ? <Check size={13} color={VERDE} /> : p.situacao === "recusado" ? <X size={13} color={VERMELHO} /> : <Clock size={13} color={c.azul} />}
                      <T s={12.5} f={F.negrito} cor={p.situacao === "aprovado" ? VERDE : p.situacao === "recusado" ? VERMELHO : c.azul}>{SITUACAO_PEDIDO_ROTULO[p.situacao]}</T>
                    </View>
                    {p.motivo ? <T s={13} cor={c.suave}>{p.motivo}</T> : null}
                  </View>
                  {p.situacao === "pendente" ? (
                    <Pressable hitSlop={10} accessibilityLabel="Cancelar pedido" onPress={() => Alert.alert("Cancelar pedido?", p.titulo, [{ text: "Voltar", style: "cancel" }, { text: "Cancelar pedido", style: "destructive", onPress: async () => { try { await cancelarPedido(p.id); carregar(); } catch (e) { Alert.alert("Pedido", e instanceof Error ? e.message : "Erro"); } } }])}>
                      <Trash2 size={18} color={c.suave} />
                    </Pressable>
                  ) : null}
                </View>
              ))}
            </Cartao>
          )}
        </View>
      ) : null}

      <Folha aberta={!!dia && !pedindo} titulo={dia ? dataLonga(dia) : ""} aoFechar={() => setDia(null)}>
        {!info?.eventos.length && !info?.meus.length ? <T s={15} cor={c.suave}>{info?.analise ? "Dia livre, mas outro departamento já pediu esta data (em análise)." : "Dia livre."}</T> : null}
        {info?.eventos.map((e) => (
          <View key={e.id} style={{ borderLeftWidth: 3, borderLeftColor: AZUL, backgroundColor: c.realce, paddingHorizontal: 12, paddingVertical: 9 }}>
            <T f={F.negrito} s={15}>{e.titulo}</T>
            <T s={13} cor={c.suave}>{[e.departamento ?? "Igreja", e.hora, e.local, e.dataFim ? `até ${dataBR(e.dataFim)}` : null].filter(Boolean).join(" · ")}</T>
            {e.inscricoes && e.eventoId ? (
              <Pressable onPress={() => { setDia(null); router.push(`/evento/${e.eventoId}`); }} accessibilityRole="button" style={{ flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", marginTop: 8, paddingHorizontal: 12, height: 34, borderRadius: 999, backgroundColor: AZUL }}>
                <Ticket size={14} color="#fff" /><T s={12.5} f={F.negrito} cor="#fff">Inscrever-se</T>
              </Pressable>
            ) : null}
          </View>
        ))}
        {info?.meus.map((p) => <T key={p.id} s={14} f={F.semi} cor={c.azul}>Seu pedido: {p.titulo} · {SITUACAO_PEDIDO_ROTULO[p.situacao]}</T>)}
        {info?.bloqueado ? <T s={14} cor={c.suave}>Reservado para a igreja toda.</T> : dia && podePedir(dia) ? <Botao icone={<Send size={17} color="#fff" />} onPress={() => setPedindo(dia)}>Pedir esta data</Botao> : null}
      </Folha>

      <Pedido dia={pedindo} ministerios={d.ministerios} ocupado={Boolean(pedindo && (porDia.get(pedindo)?.eventos.length || porDia.get(pedindo)?.analise))} aoFechar={() => { setPedindo(null); setDia(null); }} aoPedir={() => { setPedindo(null); setDia(null); carregar(); }} />
    </Tela>
  );
}

function Legenda({ cor, texto, topo, tracejado, ponto }: { cor?: string; texto: string; topo?: boolean; tracejado?: boolean; ponto?: string }) {
  const { c } = useTema();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
      {ponto ? <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: ponto, marginHorizontal: 2.5 }} /> : topo ? <View style={{ width: 11, height: 3, backgroundColor: MEDIO }} /> : <View style={{ width: 11, height: 11, backgroundColor: cor ?? "transparent", borderWidth: tracejado ? 1 : 0, borderColor: AZUL, borderStyle: tracejado ? "dashed" : "solid", borderRadius: 14 }} />}
      <T s={11.5} cor={c.suave}>{texto}</T>
    </View>
  );
}

function Pedido({ dia, ministerios, ocupado, aoFechar, aoPedir }: { dia: string | null; ministerios: Agenda["ministerios"]; ocupado: boolean; aoFechar: () => void; aoPedir: () => void }) {
  const { c } = useTema();
  const vazio = { ministerioId: ministerios[0]?.id ?? "", titulo: "", hora: "", dataFim: "", local: "", publico: "", descricao: "" };
  const [f, setF] = useState(vazio);
  const [enviando, setEnviando] = useState(false);
  const [chave, setChave] = useState<string | null>(null);
  if (dia !== chave) { setChave(dia); setF(vazio); }
  const enviar = async () => {
    if (!dia) return;
    setEnviando(true);
    try {
      await pedirData({ ...f, data: dia, dataFim: f.dataFim || undefined, hora: f.hora || undefined });
      Alert.alert("Pedido enviado", "A secretaria e o pastor vão analisar. Você recebe a resposta aqui no celular.");
      aoPedir();
    } catch (e) { Alert.alert("Pedido", e instanceof Error ? e.message : "Erro"); } finally { setEnviando(false); }
  };
  return (
    <Folha aberta={!!dia} titulo={dia ? `Pedir ${dataLonga(dia)}` : ""} aoFechar={aoFechar}>
      {ocupado ? <T s={13.5} f={F.semi} cor="#92400e">Já há algo neste dia. Pode pedir assim mesmo; o pastor decide.</T> : null}
      {ministerios.length > 1 ? (
        <View style={{ gap: 6 }}>
          <Rotulo>Departamento</Rotulo>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {ministerios.map((m) => (
              <Pressable key={m.id} onPress={() => setF({ ...f, ministerioId: m.id })} style={{ paddingHorizontal: 12, paddingVertical: 9, borderWidth: 1, borderColor: f.ministerioId === m.id ? AZUL : c.borda, backgroundColor: f.ministerioId === m.id ? AZUL : c.sup, borderRadius: 999 }}>
                <T s={13.5} f={F.semi} cor={f.ministerioId === m.id ? "#fff" : c.texto}>{m.nome}</T>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
      <View style={{ gap: 6 }}><Rotulo>O que é</Rotulo><CampoTexto value={f.titulo} onChangeText={(t) => setF({ ...f, titulo: t })} placeholder="Ex.: Acampamento de jovens" maxLength={90} /></View>
      <CampoHora rotulo="Horário (opcional)" valor={f.hora} aoMudar={(v) => setF({ ...f, hora: v })} />
      {dia ? <CampoData rotulo="Até (se for mais de um dia)" valor={f.dataFim} minimo={dia} maximo={`${dia.slice(0, 4)}-12-31`} vazio="Só neste dia" aoMudar={(v) => setF({ ...f, dataFim: v })} /> : null}
      <View style={{ gap: 6 }}><Rotulo>Local (opcional)</Rotulo><CampoTexto value={f.local} onChangeText={(t) => setF({ ...f, local: t })} placeholder="Templo, salão social…" maxLength={80} /></View>
      <View style={{ gap: 6 }}><Rotulo>Para quem (opcional)</Rotulo><CampoTexto value={f.publico} onChangeText={(t) => setF({ ...f, publico: t })} placeholder="Ex.: adolescentes de 12 a 17 anos" maxLength={80} /></View>
      <View style={{ gap: 6 }}><Rotulo>Detalhes (opcional)</Rotulo><CampoTexto value={f.descricao} onChangeText={(t) => setF({ ...f, descricao: t })} multiline maxLength={800} /></View>
      <Botao carregando={enviando} desativado={f.titulo.trim().length < 3} icone={<Send size={17} color="#fff" />} onPress={enviar}>Enviar para aprovação</Botao>
    </Folha>
  );
}
