/**
 * Escalas de quem serve, copiando o protótipo "Escalas IECB": cabeçalho em
 * degradê, abas flutuantes (Escalas · Não posso · Avisos), a próxima escala no
 * cartão azul com o preparo, a lista do mês com a cor de cada ministério,
 * o calendário de indisponibilidade e os avisos (com as trocas).
 */
import { router } from "expo-router";
import { ArrowLeftRight, Bell, CalendarDays, Check, CheckCheck, ListMusic, ChevronLeft, ChevronRight, CircleSlash, Megaphone, Trash2, Users, X } from "lucide-react-native";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, Switch, Text, TextInput, View } from "react-native";
import * as Haptics from "expo-haptics";
import { IconeMinisterio } from "../IconeMinisterio";
import { falta, horaBR } from "../MinhasEscalas";
import { EditarPreparo } from "./GradeMes";
import { CEU, Av, Btn, Cand, Chips, Combinado, DataM, DEG_CAB, DEG_PROX, Degrade, FolhaM, GTag, M, Membros, Ondas, Pilha, Prep, Repertorio, St, Tema, Traje, gc, sombra1, sombra2, type Estado } from "./Pecas";
import {
  cancelarTroca, pedirTroca, removerAusencia, responderEscala, responderTroca, salvarDias, salvarPrefs, trocaCandidatos,
  type Candidato, type EscalaVista, type InicioEscalas, type VagaVista,
} from "@/lib/escalas";
import { useMembro } from "@/lib/sessao";
import { F, useTema } from "@/lib/tema";
import { dataBR, hojeBrasilia, nomeCurto, primeiroNome } from "@/lib/util";

type Aba = "escalas" | "indisp" | "avisos";
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const SEM = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const MOTIVOS = ["Viagem", "Saúde", "Trabalho", "Família", "Outro"];
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

const estadoDa = (v: VagaVista): Estado => (v.troca ? "troca" : v.resposta === "confirmado" ? "ok" : v.resposta === "recusado" ? "nao" : "pend");
const ROT_ESTADO: Record<Estado, string> = { ok: "Confirmado", pend: "Aguardando você", nao: "Você recusou", troca: "Troca pendente", sug: "", neutro: "" };

export function EscalasVoluntario({ d, recarregar, aoArea, abaInicial }: { d: InicioEscalas; recarregar: () => Promise<void> | void; aoArea?: () => void; abaInicial?: "avisos" }) {
  useTema(); // redesenha quando o tema muda (a paleta M acompanha)
  const { membro } = useMembro();
  const [aba, setAba] = useState<Aba>(abaInicial ?? "escalas");
  const pendentes = d.proximas.reduce((n, e) => n + e.vagas.filter((v) => e.minhas.includes(v.id) && v.resposta === "pendente").length, 0);
  const titulos = { escalas: ["Minhas escalas", `Olá, ${primeiroNome(membro.nome)}`], indisp: ["Disponibilidade", "Quando você pode?"], avisos: ["Avisos", "Novidades"] } as const;
  const ABAS: [Aba, string, typeof CalendarDays, number][] = [["escalas", "Escalas", CalendarDays, pendentes], ["indisp", "Não posso", CircleSlash, 0], ["avisos", "Avisos", Bell, (d.pedidosTroca?.length ?? 0) + (d.avisos?.filter((a) => a.tipo === "lider" && a.novo).length ?? 0)]];
  const [larg, setLarg] = useState(0);
  const idx = ABAS.findIndex((a) => a[0] === aba);

  return (
    <View style={{ gap: 0 }}>
      {/* cabeçalho em degradê (.cab) */}
      <View style={{ borderRadius: M.rXl, overflow: "hidden", paddingHorizontal: 22, paddingTop: 22, paddingBottom: 50 }}>
        <Degrade cores={DEG_CAB} angulo={160} />
        <Ondas />
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.negrito, fontSize: 11, letterSpacing: 1.8, textTransform: "uppercase", color: CEU }}>{titulos[aba][0]}</Text>
            <Text style={{ fontFamily: F.negrito, fontSize: 25, letterSpacing: -0.5, color: "#fff", marginTop: 4 }}>{titulos[aba][1]}</Text>
          </View>
          {aoArea ? <TrocarArea rotulo="Área do líder" onPress={aoArea} /> : <Av id={membro.id} nome={membro.nome} foto={membro.foto} tam={44} borda="rgba(255,255,255,0.25)" fundo={["rgba(255,255,255,0.16)", "#FFFFFF"]} />}
        </View>
      </View>

      {/* abas flutuantes (.abas) */}
      <View onLayout={(e) => setLarg(e.nativeEvent.layout.width - 12)} style={{ flexDirection: "row", marginHorizontal: 14, marginTop: -32, backgroundColor: M.branco, borderRadius: 24, padding: 6, ...sombra2 }}>
        {larg ? <View style={{ position: "absolute", top: 6, bottom: 6, left: 6 + (larg / 3) * idx, width: larg / 3, borderRadius: 18, backgroundColor: M.ceu }} /> : null}
        {ABAS.map(([k, r, I, n]) => {
          const ativo = aba === k;
          return (
            <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: ativo }} onPress={() => { Haptics.selectionAsync().catch(() => {}); setAba(k); }} style={{ flex: 1, alignItems: "center", gap: 3, paddingVertical: 8 }}>
              <I size={21} color={ativo ? M.azul : M.medio} />
              <Text style={{ fontFamily: F.negrito, fontSize: 11, color: ativo ? M.azul : M.medio }}>{r}</Text>
              {n ? <View style={{ position: "absolute", top: 2, left: "50%", marginLeft: 6, minWidth: 17, height: 17, paddingHorizontal: 4, borderRadius: 9, backgroundColor: M.cruz, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "#fff" }}><Text style={{ fontFamily: F.extra, fontSize: 10, color: "#fff" }}>{n}</Text></View> : null}
            </Pressable>
          );
        })}
      </View>

      <View style={{ marginTop: 6 }}>
        {!d.ministerios.length ? (
          <Vazio icone={<Users size={24} color={M.azul} />} titulo="Você ainda não está em nenhum ministério" texto="Quando a liderança incluir você (Louvor, Recepção, Multimídia…), as suas escalas aparecem aqui para confirmar." />
        ) : aba === "escalas" ? <AbaEscalas d={d} recarregar={recarregar} />
          : aba === "indisp" ? <AbaIndisp key={d.ausencias.map((x) => x.id).join() + JSON.stringify(d.prefs)} d={d} recarregar={recarregar} />
            : <AbaAvisos d={d} recarregar={recarregar} />}
      </View>
    </View>
  );
}

function Vazio({ icone, titulo, texto }: { icone: ReactNode; titulo: string; texto: string }) {
  return (
    <View style={{ backgroundColor: M.branco, borderRadius: M.rL, padding: 22, alignItems: "center", gap: 8, marginTop: 14, ...sombra1 }}>
      <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: M.ceu, alignItems: "center", justifyContent: "center" }}>{icone}</View>
      <Text style={{ fontFamily: F.negrito, fontSize: 15, color: M.noite, textAlign: "center" }}>{titulo}</Text>
      <Text style={{ fontFamily: F.regular, fontSize: 13, lineHeight: 19, color: M.medio, textAlign: "center" }}>{texto}</Text>
    </View>
  );
}

function Titulo({ titulo, dir }: { titulo: string; dir?: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginTop: 20, marginBottom: 10, marginHorizontal: 4 }}>
      <Text style={{ fontFamily: F.negrito, fontSize: 15, letterSpacing: -0.1, color: M.noite }}>{titulo}</Text>
      {dir ? <Text style={{ fontFamily: F.regular, fontSize: 12, color: M.medio }}>{dir}</Text> : null}
    </View>
  );
}

const Nota = ({ children, claro }: { children: ReactNode; claro?: boolean }) => <Text style={{ fontFamily: F.regular, fontSize: 12, lineHeight: 17, color: claro ? CEU : M.medio, marginTop: 8, marginHorizontal: 2 }}>{children}</Text>;

// ─────────────────────────────── Escalas ───────────────────────────────

function AbaEscalas({ d, recarregar }: { d: InicioEscalas; recarregar: () => Promise<void> | void }) {
  const { membro } = useMembro();
  const [naoPosso, setNaoPosso] = useState<EscalaVista | null>(null);
  const [troca, setTroca] = useState<{ e: EscalaVista; v: VagaVista } | null>(null);
  const [repertorio, setRepertorio] = useState<EscalaVista | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const minhas = (e: EscalaVista) => e.vagas.filter((v) => e.minhas.includes(v.id));
  const lidera = (e: EscalaVista) => d.ministerios.some((m) => m.id === e.ministerioId && m.lider);
  // ministro(a) escalado(a) (ou o líder): monta o repertório dali mesmo
  const botaoRepertorio = (e: EscalaVista, hero: boolean) => (e.podeRepertorio ? (
    <Btn tipo={hero ? "vidro" : "pad"} pequeno icone={<ListMusic size={15} color={hero ? "#fff" : M.azul} />} style={{ alignSelf: "flex-start", marginTop: hero ? 14 : 10 }} onPress={() => setRepertorio(e)}>
      {e.musicas.length ? "Editar repertório" : "Montar repertório"}
    </Btn>
  ) : null);
  const conf = d.proximas.filter((e) => minhas(e).every((v) => v.resposta === "confirmado")).length;
  const pend = d.proximas.filter((e) => minhas(e).some((v) => v.resposta === "pendente")).length;
  const [primeira, ...resto] = d.proximas;
  const grupos = [...new Set(d.proximas.map((e) => e.ministerio))];

  const responder = async (e: EscalaVista, r: "confirmado" | "pendente") => {
    setOcupado(e.id);
    try {
      for (const v of minhas(e).filter((x) => x.resposta !== r)) await responderEscala(e.id, v.id, r);
      if (r === "confirmado") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      await recarregar();
    } catch (x) { Alert.alert("Escala", x instanceof Error ? x.message : "Não foi possível."); } finally { setOcupado(null); }
  };
  const cancelar = async (e: EscalaVista, v: VagaVista) => {
    setOcupado(e.id);
    try { await cancelarTroca(e.id, v.id); await recarregar(); } catch (x) { Alert.alert("Troca", x instanceof Error ? x.message : "Erro"); } finally { setOcupado(null); }
  };

  const acoes = (e: EscalaVista, hero: boolean) => {
    const ms = minhas(e);
    const v = ms[0]!;
    if (v.troca) return (
      <View>
        <Nota claro={hero}>Aguardando {primeiroNome(v.troca.paraNome)} aceitar. Até lá, a escala continua com você.</Nota>
        <Pressable hitSlop={8} onPress={() => cancelar(e, v)}><Text style={{ fontFamily: F.negrito, fontSize: 12, color: hero ? "#fff" : M.azul, marginTop: 6, marginLeft: 2 }}>Cancelar o pedido</Text></Pressable>
      </View>
    );
    if (ms.some((x) => x.resposta === "recusado")) return (
      <View>
        <Nota claro={hero}>A vaga voltou para o líder escalar outra pessoa.</Nota>
        <Pressable hitSlop={8} onPress={() => responder(e, "pendente")}><Text style={{ fontFamily: F.negrito, fontSize: 12, color: hero ? "#fff" : M.azul, marginTop: 6, marginLeft: 2 }}>Na verdade, posso ir</Text></Pressable>
      </View>
    );
    const st = { flex: hero ? 1 : undefined } as const;
    if (ms.some((x) => x.resposta === "pendente")) return (
      <View style={{ flexDirection: "row", gap: hero ? 8 : 6, marginTop: hero ? 18 : 10, flexWrap: "wrap" }}>
        <Btn tipo={hero ? "claro" : "pri"} pequeno={!hero} style={st} carregando={ocupado === e.id} onPress={() => responder(e, "confirmado")}>Confirmar</Btn>
        <Btn tipo={hero ? "vidro" : "pad"} pequeno={!hero} style={st} onPress={() => setNaoPosso(e)}>Não posso</Btn>
      </View>
    );
    return (
      <View style={{ flexDirection: "row", gap: hero ? 8 : 6, marginTop: hero ? 18 : 10, flexWrap: "wrap" }}>
        <Btn tipo={hero ? "vidro" : "pad"} pequeno={!hero} style={st} onPress={() => setTroca({ e, v })}>Pedir troca</Btn>
        <Btn tipo={hero ? "vidro" : "pad"} pequeno={!hero} style={st} onPress={() => setNaoPosso(e)}>Não posso</Btn>
      </View>
    );
  };

  const preparo = (e: EscalaVista, embutido: boolean) => {
    const cor = embutido ? gc(e.ministerio).g : M.azul;
    const p: ReactNode[] = [];
    if (e.musicas.length) p.push(<Repertorio key="r" musicas={e.musicas} cor={cor} embutido={embutido} />);
    if (e.traje) p.push(<Traje key="t" texto={e.traje} cor={cor} />);
    if (e.tema) p.push(<Tema key="m" t={e.tema} cor={cor} />);
    if (!p.length) {
      const gente = e.vagas.filter((v) => v.membroId).map((v) => ({ id: v.membroId, nome: v.nome ?? "", foto: v.foto, sub: v.funcao }));
      if (gente.length > 1) p.push(<Membros key="e" pessoas={gente} euId={membro.id} titulo={`Equipe · ${gente.length} pessoas`} cor={cor} />);
      if (gente.length > 1 && e.observacoes) p.push(<Combinado key="c" texto={e.observacoes} cor={cor} />);
    }
    return p.length ? <Prep embutido={embutido}>{p}</Prep> : null;
  };

  return (
    <View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
        <St e="ok" texto={`${conf} confirmada${conf === 1 ? "" : "s"}`} />
        {pend ? <St e="pend" texto={`${pend} aguardando você`} /> : null}
        <St e="neutro" texto={d.prefs?.limiteMes ? `Até ${d.prefs.limiteMes}x por mês` : "Sem limite por mês"} />
      </View>
      {grupos.length > 1 ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, columnGap: 14, marginTop: 10, marginHorizontal: 2 }}>
          {grupos.map((g) => <View key={g} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: gc(g).g }} /><Text style={{ fontFamily: F.semi, fontSize: 11, color: M.medio }}>{g}</Text></View>)}
        </View>
      ) : null}

      {!primeira ? (
        <Vazio icone={<CalendarDays size={24} color={M.azul} />} titulo="Nenhuma escala por agora" texto="Quando a liderança publicar uma escala com o seu nome, ela aparece aqui para você confirmar." />
      ) : (
        <>
          <Titulo titulo="Próxima escala" />
          <Prox e={primeira} minhas={minhas(primeira)} acoes={<>{botaoRepertorio(primeira, true)}{acoes(primeira, true)}</>} preparo={preparo(primeira, false)} />
          {resto.length ? (
            <Agenda escalas={resto} minhas={minhas} ocupado={ocupado} confirmar={(e) => responder(e, "confirmado")}
              confirmarTodas={async (l) => { for (const e of l) await responder(e, "confirmado"); }}
              detalhe={(e) => <>{preparo(e, true)}{botaoRepertorio(e, false)}{acoes(e, false)}</>} />
          ) : null}
        </>
      )}

      <Ministerios d={d} />

      {d.recentes.length ? (
        <>
          <Titulo titulo="Servi recentemente" />
          <View style={{ backgroundColor: M.branco, borderRadius: M.rL, overflow: "hidden", ...sombra1 }}>
            {d.recentes.slice(0, 4).map((e, i) => (
              <Pressable key={e.id} onPress={() => router.push(`/escala/${e.id}`)} style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderTopWidth: i ? 1 : 0, borderTopColor: M.linha }}>
                <DataM iso={e.inicio} largura={44} />
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={{ fontFamily: F.negrito, fontSize: 13.5, color: M.grafite }}>{e.titulo}</Text>
                  <Text style={{ fontFamily: F.regular, fontSize: 12, color: M.medio }}>{e.ministerio} · {falta(e.inicio)}</Text>
                </View>
                <ChevronRight size={16} color={M.medio} />
              </Pressable>
            ))}
          </View>
        </>
      ) : null}

      {naoPosso ? <NaoPosso key={naoPosso.id} e={naoPosso} fechar={() => setNaoPosso(null)} recarregar={recarregar} /> : null}
      {troca ? <Troca key={troca.v.id} alvo={troca} fechar={() => setTroca(null)} recarregar={recarregar} /> : null}
      {repertorio ? <EditarPreparo key={repertorio.id} e={repertorio} repertorio soMusicas={!lidera(repertorio)} fechar={() => setRepertorio(null)} recarregar={recarregar} /> : null}
    </View>
  );
}

const mesDe = (iso: string) => { const b = new Date(new Date(iso).getTime() - 3 * 3600e3); return `${b.getUTCFullYear()}-${b.getUTCMonth()}`; };
const nomeMes = (iso: string) => cap(MESES[new Date(new Date(iso).getTime() - 3 * 3600e3).getUTCMonth()]!);

/**
 * As escalas depois da próxima, sem poluir: filtros (aguardando, por
 * ministério), meses agrupados, uma linha por escala com confirmação num toque,
 * e o detalhe abre só na linha tocada.
 */
function Agenda({ escalas, minhas, ocupado, confirmar, confirmarTodas, detalhe }: {
  escalas: EscalaVista[]; minhas: (e: EscalaVista) => VagaVista[]; ocupado: string | null;
  confirmar: (e: EscalaVista) => void; confirmarTodas: (l: EscalaVista[]) => Promise<void>; detalhe: (e: EscalaVista) => ReactNode;
}) {
  const [filtro, setFiltro] = useState<string>("todas");
  const [aberta, setAberta] = useState<string | null>(null);
  const [mais, setMais] = useState(false);
  const [todas, setTodas] = useState(false);
  const pendentes = escalas.filter((e) => minhas(e).some((v) => v.resposta === "pendente" && !v.troca));
  const ministerios = [...new Set(escalas.map((e) => e.ministerio))];
  const lista = filtro === "todas" ? escalas : filtro === "pend" ? pendentes : escalas.filter((e) => e.ministerio === filtro);
  const vistas = mais ? lista : lista.slice(0, 6);
  const chip = (k: string, rot: string, cor?: string) => {
    const sel = filtro === k;
    return (
      <Pressable key={k} onPress={() => { Haptics.selectionAsync().catch(() => {}); setFiltro(k); setMais(false); }} accessibilityRole="radio" accessibilityState={{ selected: sel }}
        style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, height: 34, borderRadius: 999, backgroundColor: sel ? M.acao : M.branco, borderWidth: sel ? 0 : 1.5, borderColor: M.linha }}>
        {cor ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: sel ? "#fff" : cor }} /> : null}
        <Text style={{ fontFamily: F.negrito, fontSize: 12, color: sel ? "#fff" : M.grafite }}>{rot}</Text>
      </Pressable>
    );
  };
  return (
    <View>
      <Titulo titulo="Depois" dir={`${escalas.length} ${escalas.length === 1 ? "escala" : "escalas"}`} />
      {escalas.length > 2 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 10 }}>
          {chip("todas", `Todas · ${escalas.length}`)}
          {pendentes.length ? chip("pend", `Aguardando você · ${pendentes.length}`, M.pend) : null}
          {ministerios.length > 1 ? ministerios.map((m) => chip(m, m, gc(m).g)) : null}
        </ScrollView>
      ) : null}
      {pendentes.length > 1 && (filtro === "todas" || filtro === "pend") ? (
        <Pressable disabled={todas} onPress={async () => { setTodas(true); try { await confirmarTodas(pendentes); } finally { setTodas(false); } }} accessibilityRole="button"
          style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 10, padding: 12, marginBottom: 10, borderRadius: M.r, backgroundColor: pressed ? M.selBg : M.pendBg })}>
          <CheckCheck size={18} color={M.pend} />
          <Text style={{ flex: 1, fontFamily: F.negrito, fontSize: 13, color: M.grafite }}>{todas ? "Confirmando…" : `Confirmar as ${pendentes.length} de uma vez`}</Text>
          <ChevronRight size={16} color={M.medio} />
        </Pressable>
      ) : null}
      <View style={{ backgroundColor: M.branco, borderRadius: M.rL, overflow: "hidden", ...sombra1 }}>
        {!vistas.length ? <Text style={{ padding: 16, fontFamily: F.regular, fontSize: 13.5, color: M.medio, textAlign: "center" }}>Nada neste filtro.</Text> : null}
        {vistas.map((e, i) => {
          const ms = minhas(e);
          const est = estadoDa(ms[0]!);
          const { g, bg } = gc(e.ministerio);
          const novoMes = i === 0 || mesDe(e.inicio) !== mesDe(vistas[i - 1]!.inicio);
          const abre = aberta === e.id;
          return (
            <View key={e.id}>
              {novoMes ? (
                <View style={{ paddingHorizontal: 14, paddingTop: i ? 14 : 12, paddingBottom: 6, borderTopWidth: i ? 1 : 0, borderTopColor: M.linha, backgroundColor: M.tinta }}>
                  <Text style={{ fontFamily: F.negrito, fontSize: 11, letterSpacing: 1.4, textTransform: "uppercase", color: M.medio }}>{nomeMes(e.inicio)}</Text>
                </View>
              ) : null}
              <Pressable onPress={() => { Haptics.selectionAsync().catch(() => {}); setAberta(abre ? null : e.id); }} accessibilityRole="button" accessibilityState={{ expanded: abre }}
                style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, paddingLeft: 12, paddingRight: 10, paddingVertical: 10, borderTopWidth: novoMes ? 0 : 1, borderTopColor: M.linha, backgroundColor: abre ? M.selBg : pressed ? M.nevoa : "transparent" })}>
                <View style={{ position: "absolute", left: 0, top: 10, bottom: 10, width: 3, borderRadius: 2, backgroundColor: g }} />
                <DataM iso={e.inicio} cor={g} bg={bg} largura={44} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text numberOfLines={1} style={{ fontFamily: F.negrito, fontSize: 14, color: M.grafite }}>{e.titulo}</Text>
                  <Text numberOfLines={1} style={{ fontFamily: F.regular, fontSize: 12, color: M.medio }}>{horaBR(e.inicio)} · {ms.map((v) => v.funcao).join(" e ")}{ministerios.length > 1 ? ` · ${e.ministerio}` : ""}</Text>
                </View>
                {est === "pend" ? (
                  <Pressable onPress={() => confirmar(e)} hitSlop={6} accessibilityRole="button" accessibilityLabel={`Confirmar ${e.titulo}`}
                    style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 5, height: 34, paddingHorizontal: 12, borderRadius: 999, backgroundColor: pressed ? M.azul2 : M.acao })}>
                    {ocupado === e.id ? <Text style={{ fontFamily: F.negrito, fontSize: 11.5, color: "#fff" }}>…</Text> : <Check size={15} color="#fff" strokeWidth={2.8} />}
                    <Text style={{ fontFamily: F.negrito, fontSize: 11.5, color: "#fff" }}>Confirmar</Text>
                  </Pressable>
                ) : (
                  <View accessibilityLabel={ROT_ESTADO[est]} style={{ width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: est === "ok" ? M.okBg : est === "nao" ? M.naoBg : M.sugBg }}>
                    {est === "ok" ? <Check size={16} color={M.ok} strokeWidth={2.8} /> : est === "nao" ? <X size={15} color={M.nao} strokeWidth={2.8} /> : <ArrowLeftRight size={14} color={M.sug} />}
                  </View>
                )}
              </Pressable>
              {abre ? (
                <View style={{ paddingHorizontal: 14, paddingBottom: 14, paddingTop: 2, gap: 8, backgroundColor: M.selBg }}>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                    <GTag nome={e.ministerio} />
                    <St e={est} texto={ROT_ESTADO[est]} />
                  </View>
                  {detalhe(e)}
                  <Pressable onPress={() => router.push(`/escala/${e.id}`)} hitSlop={6} style={{ flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start", marginTop: 4 }}>
                    <Text style={{ fontFamily: F.negrito, fontSize: 12.5, color: M.azul }}>Abrir a escala completa</Text>
                    <ChevronRight size={15} color={M.azul} />
                  </Pressable>
                </View>
              ) : null}
            </View>
          );
        })}
        {lista.length > 6 ? (
          <Pressable onPress={() => setMais(!mais)} style={{ padding: 12, borderTopWidth: 1, borderTopColor: M.linha, alignItems: "center" }}>
            <Text style={{ fontFamily: F.negrito, fontSize: 12.5, color: M.azul }}>{mais ? "Mostrar menos" : `Ver mais ${lista.length - 6}`}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

/** A próxima escala (.prox). */
function Prox({ e, minhas, acoes, preparo }: { e: EscalaVista; minhas: VagaVista[]; acoes: ReactNode; preparo: ReactNode }) {
  const outros = e.vagas.filter((v) => v.membroId && !e.minhas.includes(v.id));
  const b = new Date(new Date(e.inicio).getTime() - 3 * 3600e3);
  const { g, bg } = gc(e.ministerio);
  const est = estadoDa(minhas[0]!);
  const extra = !e.musicas.length && !e.tema ? undefined : e.observacoes?.split("\n")[0];
  return (
    <Pressable onPress={() => router.push(`/escala/${e.id}`)} style={{ borderRadius: M.rL, padding: 20, overflow: "hidden", shadowColor: "#002A47", shadowOpacity: 0.28, shadowRadius: 22, shadowOffset: { width: 0, height: 16 }, elevation: 8, backgroundColor: "#00436F" }}>
      <Degrade cores={DEG_PROX} angulo={145} raio={M.rL} />
      <Ondas opacidade={0.12} />
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
        <Text style={{ flex: 1, fontFamily: F.negrito, fontSize: 11, letterSpacing: 1.5, textTransform: "uppercase", color: CEU }}>{SEM[b.getUTCDay()]} · {b.getUTCDate()} de {MESES[b.getUTCMonth()]} · {horaBR(e.inicio)}</Text>
        <View style={{ backgroundColor: "rgba(255,255,255,0.14)", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 }}><Text style={{ fontFamily: F.negrito, fontSize: 11.5, color: "#fff" }}>{falta(e.inicio).toLowerCase()}</Text></View>
      </View>
      <Text style={{ fontFamily: F.negrito, fontSize: 24, lineHeight: 28, letterSpacing: -0.5, color: "#fff", marginTop: 12, marginBottom: 2 }}>{e.titulo}</Text>
      <Text style={{ fontFamily: F.regular, fontSize: 13, color: CEU }}>{e.local || e.ministerio}</Text>
      <View style={{ marginTop: 12 }}><GTag nome={e.ministerio} claro /></View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", marginTop: 14, backgroundColor: M.branco, borderRadius: 999, paddingLeft: 8, paddingRight: 14, paddingVertical: 7 }}>
        <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: bg, alignItems: "center", justifyContent: "center" }}><IconeMinisterio chave={e.icone} size={12} color={g} /></View>
        <Text style={{ fontFamily: F.negrito, fontSize: 13, color: M.noite }}>{minhas.map((v) => v.funcao).join(" e ")}</Text>
      </View>
      {outros.length ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 14 }}>
          <Pilha pessoas={outros.map((v) => ({ id: v.membroId, nome: v.nome ?? "", foto: v.foto }))} />
          <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.regular, fontSize: 12, color: CEU }}>com {outros.map((v) => primeiroNome(v.nome ?? "")).join(", ")}</Text>
        </View>
      ) : null}
      {extra ? <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10 }}><CalendarDays size={14} color={M.ceu} /><Text style={{ flex: 1, fontFamily: F.regular, fontSize: 12, color: CEU }}>{extra}</Text></View> : null}
      {preparo ? <View style={{ marginTop: 16 }}>{preparo}</View> : null}
      {est !== "pend" ? <View style={{ marginTop: 16 }}><St e={est} texto={ROT_ESTADO[est]} branco /></View> : null}
      {acoes}
    </Pressable>
  );
}

function Ministerios({ d }: { d: InicioEscalas }) {
  // a liderança fica na área do líder; aqui é a visão de quem serve
  const lidera = d.ministerios.some((m) => m.lider) && !d.lideranca;
  const temRep = d.ministerios.some((m) => m.repertorio);
  const linha = (chave: string, onPress: (() => void) | undefined, icone: ReactNode, titulo: string, sub: string, dir?: ReactNode, i = 0) => (
    <Pressable key={chave} disabled={!onPress} onPress={onPress} style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: M.linha }}>
      {icone}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ fontFamily: F.negrito, fontSize: 14, color: M.grafite }}>{titulo}</Text>
        <Text numberOfLines={1} style={{ fontFamily: F.regular, fontSize: 12, color: M.medio }}>{sub}</Text>
      </View>
      {dir}
      {onPress ? <ChevronRight size={17} color={M.medio} /> : null}
    </Pressable>
  );
  return (
    <>
      <Titulo titulo="Meus ministérios" />
      <View style={{ backgroundColor: M.branco, borderRadius: M.rL, overflow: "hidden", ...sombra1 }}>
        {d.ministerios.map((m, i) => {
          const { g, bg } = gc(m.nome);
          const n = m.recusas + m.rascunhos;
          const gestao = m.lider && !d.lideranca;
          return linha(m.id, () => router.push(gestao ? `/ministerio/${m.id}` : `/equipe/${m.id}`),
            <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: bg, alignItems: "center", justifyContent: "center" }}><IconeMinisterio chave={m.icone} size={19} color={g} /></View>,
            m.nome, [gestao ? "Você lidera · grade do mês" : null, m.funcoes.join(", ") || null, gestao ? null : "ver a equipe"].filter(Boolean).join(" · ") || `${m.pessoas} pessoas`,
            gestao && n ? <View style={{ minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: 11, backgroundColor: m.recusas ? M.nao : M.ceu, alignItems: "center", justifyContent: "center" }}><Text style={{ fontFamily: F.negrito, fontSize: 11, color: m.recusas ? "#fff" : M.azul }}>{n}</Text></View> : undefined, i);
        })}
      </View>
      {lidera || temRep ? (
        <View style={{ backgroundColor: M.branco, borderRadius: M.rL, overflow: "hidden", marginTop: 10, ...sombra1 }}>
          {temRep ? linha("r", () => router.push("/repertorio"), <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: M.azul, alignItems: "center", justifyContent: "center" }}><ListMusic size={19} color="#fff" /></View>, "Repertório do louvor", "Cifras e áudios da igreja · troque o tom e ouça", undefined, 0) : null}
          {lidera ? linha("c", () => router.push("/calendario"), <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: M.ceu, alignItems: "center", justifyContent: "center" }}><CalendarDays size={19} color={M.azul} /></View>, "Calendário do próximo ano", "Peça as datas do seu departamento", undefined, temRep ? 1 : 0) : null}
        </View>
      ) : null}
    </>
  );
}

// ─────────────────────────────── Folhas ───────────────────────────────

function NaoPosso({ e, fechar, recarregar }: { e: EscalaVista; fechar: () => void; recarregar: () => Promise<void> | void }) {
  const [motivo, setMotivo] = useState("");
  const [texto, setTexto] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const ms = e.vagas.filter((v) => e.minhas.includes(v.id));
  const b = new Date(new Date(e.inicio).getTime() - 3 * 3600e3);
  return (
    <FolhaM titulo="Não vai poder servir?" sub={`${SEM[b.getUTCDay()]} ${b.getUTCDate()}/${b.getUTCMonth() + 1} · ${ms.map((v) => v.funcao).join(" e ")} no ${e.ministerio.toLowerCase()}. A vaga reabre e o líder é avisado na hora.`} aoFechar={fechar}>
      <Chips opcoes={MOTIVOS} valor={motivo} aoMudar={setMotivo} />
      <TextInput value={texto} onChangeText={setTexto} placeholder="Quer explicar? (opcional, só o líder vê)" placeholderTextColor={M.medio + "99"} maxLength={200}
        style={{ borderWidth: 1.5, borderColor: M.linha, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontFamily: F.medio, fontSize: 14, color: M.grafite }} />
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Btn style={{ flex: 1 }} onPress={fechar}>Voltar</Btn>
        <Btn tipo="pri" style={{ flex: 1 }} carregando={ocupado} onPress={async () => {
          setOcupado(true);
          try {
            const mot = [motivo, texto.trim()].filter(Boolean).join(": ");
            for (const v of ms) await responderEscala(e.id, v.id, "recusado", mot || undefined);
            fechar(); await recarregar();
            Alert.alert("Líder avisado", `${motivo ? `(${motivo.toLowerCase()}) ` : ""}A vaga reabriu.`);
          } catch (x) { Alert.alert("Escala", x instanceof Error ? x.message : "Erro"); } finally { setOcupado(false); }
        }}>Avisar o líder</Btn>
      </View>
    </FolhaM>
  );
}

function Troca({ alvo, fechar, recarregar }: { alvo: { e: EscalaVista; v: VagaVista }; fechar: () => void; recarregar: () => Promise<void> | void }) {
  const [lista, setLista] = useState<Candidato[] | null>(null);
  const [escolhido, setEscolhido] = useState<Candidato | null>(null);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [agora] = useState(() => Date.now());
  useEffect(() => {
    trocaCandidatos(alvo.e.id, alvo.v.id).then((r) => setLista(r.candidatos)).catch((x) => setErro(x instanceof Error ? x.message : "Erro"));
  }, [alvo]);
  const b = new Date(new Date(alvo.e.inicio).getTime() - 3 * 3600e3);
  const dias = Math.round((new Date(alvo.e.inicio).getTime() - agora) / 864e5);
  return (
    <FolhaM titulo="Pedir troca" sub={`${SEM[b.getUTCDay()]} ${b.getUTCDate()}/${b.getUTCMonth() + 1} · ${alvo.v.funcao}. ${dias > 3 ? "Faltam mais de 3 dias: a troca vale assim que o colega aceitar." : "Falta pouco: a troca vale quando o colega aceitar; avise também o líder."}`} aoFechar={fechar}>
      {erro ? <Text style={{ fontFamily: F.semi, color: M.nao }}>{erro}</Text> : !lista ? <ActivityIndicator color={M.azul} /> : !lista.length ? <Text style={{ fontFamily: F.regular, color: M.medio }}>Ninguém mais faz esta função no ministério. Fale com o líder.</Text> : (
        <View style={{ gap: 8 }}>
          {lista.map((p) => <Cand key={p.membroId} id={p.membroId} nome={nomeCurto(p.nome)} foto={p.foto} motivo={p.motivo} ok={p.ok} sel={escolhido?.membroId === p.membroId} onPress={() => (p.ok ? setEscolhido(p) : Alert.alert(nomeCurto(p.nome), p.motivo))} />)}
        </View>
      )}
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Btn style={{ flex: 1 }} onPress={fechar}>Voltar</Btn>
        <Btn tipo="pri" style={{ flex: 1 }} desativado={!escolhido} carregando={ocupado} onPress={async () => {
          if (!escolhido) return;
          setOcupado(true);
          try { await pedirTroca(alvo.e.id, alvo.v.id, escolhido.membroId); fechar(); await recarregar(); Alert.alert("Pedido enviado", `Pedido enviado para ${nomeCurto(escolhido.nome)}. Até aceitar, a escala continua com você.`); }
          catch (x) { Alert.alert("Troca", x instanceof Error ? x.message : "Erro"); } finally { setOcupado(false); }
        }}>Enviar pedido</Btn>
      </View>
    </FolhaM>
  );
}

// ─────────────────────────────── Não posso ───────────────────────────────

const mesMais = (mes: string, n: number) => { const [a, m] = mes.split("-").map(Number); return new Date(Date.UTC(a!, m! - 1 + n, 1)).toISOString().slice(0, 7); };
const diasDoMes = (mes: string) => { const [a, m] = mes.split("-").map(Number); return new Date(Date.UTC(a!, m!, 0)).getUTCDate(); };

function AbaIndisp({ d, recarregar }: { d: InicioEscalas; recarregar: () => Promise<void> | void }) {
  const hoje = hojeBrasilia();
  const mesHoje = hoje.slice(0, 7);
  const [mes, setMes] = useState(mesHoje);
  const iniciais = useMemo(() => {
    const s = new Set<string>();
    for (const a of d.ausencias) {
      const x = new Date(`${a.de}T12:00:00Z`);
      for (let k = 0; k < 400 && x.toISOString().slice(0, 10) <= a.ate; k++, x.setUTCDate(x.getUTCDate() + 1)) s.add(x.toISOString().slice(0, 10));
    }
    return s;
  }, [d.ausencias]);
  const [fora, setFora] = useState<Set<string>>(iniciais);
  const [mexidos, setMexidos] = useState<Set<string>>(new Set());
  const [limite, setLimite] = useState(d.prefs?.limiteMes ?? 0);
  const [junto, setJunto] = useState(d.prefs?.juntoConjuge ?? true);
  const [salvando, setSalvando] = useState(false);
  const culto = new Set((d.diasCulto ?? []).map((x) => x.dia));
  const [a, m] = mes.split("-").map(Number);
  const primeiroDia = new Date(Date.UTC(a!, m! - 1, 1)).getUTCDay();
  const total = diasDoMes(mes);
  const marcados = [...fora].filter((x) => x >= hoje).length;
  const mudouPrefs = limite !== (d.prefs?.limiteMes ?? 0) || junto !== (d.prefs?.juntoConjuge ?? true);
  const alterar = (dia: string) => {
    Haptics.selectionAsync().catch(() => {});
    const s = new Set(fora);
    if (s.has(dia)) s.delete(dia); else s.add(dia);
    setFora(s);
    setMexidos(new Set(mexidos).add(dia.slice(0, 7)));
  };
  const salvar = async () => {
    setSalvando(true);
    try {
      for (const ms of mexidos) await salvarDias(ms, [...fora].filter((x) => x.startsWith(ms)));
      if (mudouPrefs) await salvarPrefs({ limiteMes: limite, juntoConjuge: junto });
      await recarregar();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      Alert.alert("Salvo", `${marcados} dia${marcados === 1 ? "" : "s"} fora${limite ? `, até ${limite} vez${limite > 1 ? "es" : ""} por mês` : ""}.`);
    } catch (x) { Alert.alert("Disponibilidade", x instanceof Error ? x.message : "Erro"); } finally { setSalvando(false); }
  };
  const periodos = d.ausencias.filter((x) => x.de !== x.ate && x.ate >= hoje);
  const W = `${100 / 7}%` as const;
  return (
    <View>
      <Titulo titulo="Dias em que não posso" dir={`${marcados} marcado${marcados === 1 ? "" : "s"}`} />
      <View style={{ backgroundColor: M.branco, borderRadius: M.rL, padding: 16, ...sombra1 }}>
        <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 10 }}>
          <Pressable hitSlop={8} disabled={mes <= mesHoje} onPress={() => setMes(mesMais(mes, -1))} style={{ opacity: mes <= mesHoje ? 0.25 : 1, paddingRight: 8 }}><ChevronLeft size={18} color={M.azul} /></Pressable>
          <Text style={{ flex: 1, fontFamily: F.negrito, fontSize: 15, color: M.noite }}>{cap(MESES[m! - 1]!)} {a}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginRight: 8 }}><View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: M.azul }} /><Text style={{ fontFamily: F.regular, fontSize: 11.5, color: M.medio }}>dia com culto</Text></View>
          <Pressable hitSlop={8} disabled={mes >= mesMais(mesHoje, 5)} onPress={() => setMes(mesMais(mes, 1))} style={{ opacity: mes >= mesMais(mesHoje, 5) ? 0.25 : 1 }}><ChevronRight size={18} color={M.azul} /></Pressable>
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {["D", "S", "T", "Q", "Q", "S", "S"].map((x, i) => <View key={i} style={{ width: W, alignItems: "center", paddingBottom: 4 }}><Text style={{ fontFamily: F.negrito, fontSize: 10.5, color: M.medio }}>{x}</Text></View>)}
          {Array.from({ length: primeiroDia }, (_, i) => <View key={`v${i}`} style={{ width: W, aspectRatio: 1 }} />)}
          {Array.from({ length: total }, (_, i) => {
            const dia = `${mes}-${String(i + 1).padStart(2, "0")}`;
            const passado = dia < hoje;
            const x = fora.has(dia);
            const tem = culto.has(dia);
            return (
              <View key={dia} style={{ width: W, aspectRatio: 1, padding: 2 }}>
                <Pressable disabled={passado} onPress={() => alterar(dia)} accessibilityLabel={`${i + 1} de ${MESES[m! - 1]}${tem ? ", tem culto" : ""}${x ? ", indisponível" : ""}`}
                  style={({ pressed }) => ({ flex: 1, borderRadius: 999, alignItems: "center", justifyContent: "center", backgroundColor: x ? M.nao : pressed ? M.nevoa : "transparent", transform: [{ scale: pressed ? 0.9 : 1 }] })}>
                  <Text style={{ fontFamily: F.semi, fontSize: 13.5, color: x ? "#fff" : passado ? M.passado : M.grafite }}>{i + 1}</Text>
                  {tem ? <View style={{ position: "absolute", bottom: 4, width: 5, height: 5, borderRadius: 3, backgroundColor: x ? "#fff" : M.azul }} /> : null}
                </Pressable>
              </View>
            );
          })}
        </View>
      </View>
      <Nota>Toque nos dias. Se o líder tentar escalar você nesses dias, o app avisa.</Nota>

      <Titulo titulo="Preferências" />
      <View style={{ backgroundColor: M.branco, borderRadius: M.rL, overflow: "hidden", ...sombra1 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.medio, fontSize: 13.5, color: M.grafite }}>Servir até</Text>
            <Text style={{ fontFamily: F.regular, fontSize: 11.5, color: M.medio }}>{limite ? "vezes por mês, somando todos os grupos" : "sem limite por mês"}</Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: M.nevoa, borderRadius: 999, padding: 3 }}>
            <Pressable accessibilityLabel="Menos" onPress={() => setLimite(Math.max(0, limite - 1))} style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: M.branco, alignItems: "center", justifyContent: "center", ...sombra1 }}>
              <Text style={{ fontFamily: F.negrito, fontSize: 17, lineHeight: 19, color: M.azul }}>−</Text>
            </Pressable>
            <Text style={{ minWidth: 30, textAlign: "center", fontFamily: F.extra, fontSize: 14, color: M.azul }}>{limite || "—"}</Text>
            <Pressable accessibilityLabel="Mais" onPress={() => setLimite(Math.min(8, limite + 1))} style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: M.branco, alignItems: "center", justifyContent: "center", ...sombra1 }}>
              <Text style={{ fontFamily: F.negrito, fontSize: 17, lineHeight: 19, color: M.azul }}>+</Text>
            </Pressable>
          </View>
        </View>
        {d.conjuge ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14, borderTopWidth: 1, borderTopColor: M.linha }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.medio, fontSize: 13.5, color: M.grafite }}>Mesmo culto que {primeiroNome(d.conjuge)}</Text>
              <Text style={{ fontFamily: F.regular, fontSize: 11.5, color: M.medio }}>para revezar com as crianças, desligue</Text>
            </View>
            <Switch value={junto} onValueChange={setJunto} trackColor={{ true: M.ok, false: M.alca }} thumbColor="#fff" />
          </View>
        ) : null}
      </View>

      {periodos.length ? (
        <>
          <Titulo titulo="Períodos marcados" />
          <View style={{ backgroundColor: M.branco, borderRadius: M.rL, overflow: "hidden", ...sombra1 }}>
            {periodos.map((p, i) => (
              <View key={p.id} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: M.linha }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: F.semi, fontSize: 13.5, color: M.grafite }}>{dataBR(p.de).slice(0, 5)} a {dataBR(p.ate)}</Text>
                  {p.motivo ? <Text style={{ fontFamily: F.regular, fontSize: 11.5, color: M.medio }}>{p.motivo}</Text> : null}
                </View>
                <Pressable hitSlop={8} accessibilityLabel="Tirar este período" onPress={() => Alert.alert("Tirar este período?", "Você volta a aparecer como disponível nestes dias.", [{ text: "Voltar", style: "cancel" }, { text: "Tirar", style: "destructive", onPress: async () => { await removerAusencia(p.id).catch(() => {}); await recarregar(); } }])}><Trash2 size={17} color={M.medio} /></Pressable>
              </View>
            ))}
          </View>
        </>
      ) : null}

      <Btn tipo="pri" style={{ marginTop: 14 }} carregando={salvando} desativado={!mexidos.size && !mudouPrefs} onPress={salvar}>Salvar disponibilidade</Btn>
    </View>
  );
}

// ─────────────────────────────── Avisos ───────────────────────────────

function AbaAvisos({ d, recarregar }: { d: InicioEscalas; recarregar: () => Promise<void> | void }) {
  const [ocupado, setOcupado] = useState<string | null>(null);
  const avisos = d.avisos ?? [];
  const responder = async (escalaId: string, vagaId: string, aceitar: boolean) => {
    setOcupado(vagaId + aceitar);
    try {
      await responderTroca(escalaId, vagaId, aceitar);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      await recarregar();
      if (aceitar) Alert.alert("Troca aceita", "A escala agora é sua, já confirmada.");
    } catch (x) { Alert.alert("Troca", x instanceof Error ? x.message : "Erro"); } finally { setOcupado(null); }
  };
  const Icone = { troca: ArrowLeftRight, "troca-minha": ArrowLeftRight, escalado: CalendarDays, lembrete: Bell, recusa: CircleSlash, lider: Megaphone } as const;
  return (
    <View>
      <Titulo titulo="Avisos" dir={`${avisos.filter((a) => a.novo).length} novos`} />
      {!avisos.length ? <Vazio icone={<Bell size={24} color={M.azul} />} titulo="Nada novo por aqui" texto="Escalas publicadas, lembretes, pedidos de troca e mensagens da liderança aparecem aqui." /> : (
        <View style={{ gap: 10 }}>
          {avisos.map((a) => {
            const I = Icone[a.tipo];
            return (
              <Pressable key={a.id} disabled={!a.escalaId || a.tipo === "troca"} onPress={() => router.push(`/escala/${a.escalaId}`)} style={{ backgroundColor: M.branco, borderRadius: M.rL, padding: 14, ...sombra1 }}>
                <View style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}>
                  <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: M.ceu, alignItems: "center", justifyContent: "center" }}><I size={18} color={M.azul} /></View>
                  <View style={{ flex: 1, paddingRight: 14 }}>
                    <Text style={{ fontFamily: F.medio, fontSize: 13.5, lineHeight: 19, color: M.grafite }}>{a.titulo}</Text>
                    <Text style={{ fontFamily: F.regular, fontSize: 11.5, color: M.medio, marginTop: 2 }}>{a.sub}</Text>
                  </View>
                  {a.novo ? <View style={{ position: "absolute", top: 2, right: 2, width: 8, height: 8, borderRadius: 4, backgroundColor: M.cruz }} /> : null}
                </View>
                {a.tipo === "troca" && a.escalaId && a.vagaId ? (
                  <View style={{ flexDirection: "row", gap: 8, marginTop: 12, marginLeft: 50 }}>
                    <Btn tipo="pri" pequeno style={{ flex: 1 }} carregando={ocupado === a.vagaId + "true"} onPress={() => responder(a.escalaId!, a.vagaId!, true)}>Aceitar troca</Btn>
                    <Btn pequeno style={{ flex: 1 }} carregando={ocupado === a.vagaId + "false"} onPress={() => responder(a.escalaId!, a.vagaId!, false)}>Não posso</Btn>
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      )}
      <Nota>Os mesmos avisos chegam como notificação no celular.</Nota>
    </View>
  );
}

/** Botão de vidro no cabeçalho para trocar entre a área do escalado e a do líder. */
export function TrocarArea({ rotulo, onPress }: { rotulo: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Ir para a ${rotulo.toLowerCase()}`} onPress={() => { Haptics.selectionAsync().catch(() => {}); onPress(); }}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 6, height: 34, paddingHorizontal: 12, borderRadius: 999, backgroundColor: pressed ? "rgba(255,255,255,0.24)" : "rgba(255,255,255,0.14)", borderWidth: 1, borderColor: "rgba(255,255,255,0.28)" })}>
      <ArrowLeftRight size={14} color="#fff" />
      <Text style={{ fontFamily: F.semi, fontSize: 12, color: "#fff" }}>{rotulo}</Text>
    </Pressable>
  );
}
