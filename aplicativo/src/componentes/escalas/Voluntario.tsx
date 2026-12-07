/**
 * Escalas de quem serve, no desenho do protótipo "Escalas IECB":
 * a próxima escala em destaque (com repertório, dress code, lição e equipe),
 * a lista do mês, "Não posso" (calendário + preferências) e Avisos (com trocas).
 */
import { router } from "expo-router";
import { ArrowLeftRight, Bell, CalendarCheck, CalendarDays, ChevronLeft, ChevronRight, ChevronDown, CircleSlash, ShieldCheck, Trash2, Users } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Pressable, Switch, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import { Botao, Cartao, T, Vazio } from "../ui";
import { Folha, Rotulo } from "../Folha";
import { FotoPessoa, Rostos } from "../Pessoa";
import { IconeMinisterio } from "../IconeMinisterio";
import { DataBloco } from "../EscalaUI";
import { CampoTexto, falta, horaBR } from "../MinhasEscalas";
import { Equipe, Ondas, Pilula, Preparo, Repertorio, TagMinisterio, Tema, Traje, type Estado } from "./Pecas";
import {
  cancelarTroca, pedirTroca, removerAusencia, responderEscala, responderTroca, salvarDias, salvarPrefs, trocaCandidatos,
  type Candidato, type EscalaVista, type InicioEscalas, type VagaVista,
} from "@/lib/escalas";
import { useMembro } from "@/lib/sessao";
import { AZUL, F, NOITE, VERMELHO, useTema } from "@/lib/tema";
import { dataBR, hojeBrasilia, nomeCurto, primeiroNome } from "@/lib/util";

type Aba = "escalas" | "indisp" | "avisos";
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const SEM = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const MOTIVOS = ["Viagem", "Saúde", "Trabalho", "Família", "Outro"];

const estadoDa = (v: VagaVista): Estado => (v.troca ? "troca" : v.resposta === "confirmado" ? "ok" : v.resposta === "recusado" ? "nao" : "pend");
const rotuloEstado = (e: Estado) => ({ ok: "Confirmado", pend: "Aguardando você", nao: "Você recusou", troca: "Troca pendente", sug: "", neutro: "" })[e];

export function EscalasVoluntario({ d, recarregar }: { d: InicioEscalas; recarregar: () => Promise<void> | void }) {
  const { c } = useTema();
  const { membro } = useMembro();
  const [aba, setAba] = useState<Aba>("escalas");
  const pendentesMinhas = d.proximas.reduce((n, e) => n + e.vagas.filter((v) => e.minhas.includes(v.id) && v.resposta === "pendente").length, 0);

  if (!d.ministerios.length) {
    return <Vazio icone={<Users size={26} color={c.azul} />} titulo="Você ainda não está em nenhum ministério" texto="Quando a liderança incluir você (Louvor, Recepção, Multimídia…), as suas escalas aparecem aqui para confirmar." />;
  }

  const titulos = { escalas: ["Minhas escalas", `Olá, ${primeiroNome(membro.nome)}`], indisp: ["Disponibilidade", "Quando você pode?"], avisos: ["Avisos", "Novidades"] } as const;
  return (
    <View style={{ gap: 18 }}>
      {/* cabeçalho azul do protótipo */}
      <View style={{ backgroundColor: NOITE, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 0, overflow: "hidden" }}>
        <Ondas />
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingBottom: 18 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 1.8, textTransform: "uppercase", color: "#D9E6EF" }}>{titulos[aba][0]}</Text>
            <Text style={{ fontFamily: F.negrito, fontSize: 24, letterSpacing: -0.4, color: "#fff", marginTop: 2 }}>{titulos[aba][1]}</Text>
          </View>
          <FotoPessoa id={membro.id} nome={membro.nome} foto={membro.foto} tam={44} borda="#FFFFFF40" />
        </View>
        {/* abas: Escalas · Não posso · Avisos */}
        <View style={{ flexDirection: "row", marginHorizontal: -20 }}>
          {([["escalas", "Escalas", CalendarDays, pendentesMinhas], ["indisp", "Não posso", CircleSlash, 0], ["avisos", "Avisos", Bell, d.pedidosTroca?.length ?? 0]] as const).map(([k, r, I, n]) => {
            const ativo = aba === k;
            return (
              <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: ativo }} onPress={() => { Haptics.selectionAsync().catch(() => {}); setAba(k); }}
                style={{ flex: 1, height: 50, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: ativo ? c.fundo : "transparent" }}>
                <I size={16} color={ativo ? (c.escuro ? c.azul : AZUL) : "#D9E6EF"} />
                <Text style={{ fontFamily: F.negrito, fontSize: 11, letterSpacing: 0.6, textTransform: "uppercase", color: ativo ? (c.escuro ? c.azul : AZUL) : "#D9E6EF" }}>{r}</Text>
                {n ? <View style={{ minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9, backgroundColor: VERMELHO, alignItems: "center", justifyContent: "center" }}><Text style={{ fontFamily: F.extra, fontSize: 10, color: "#fff" }}>{n}</Text></View> : null}
              </Pressable>
            );
          })}
        </View>
      </View>

      {aba === "escalas" ? <AbaEscalas d={d} recarregar={recarregar} /> : aba === "indisp" ? <AbaIndisp key={d.ausencias.map((x) => x.id).join() + JSON.stringify(d.prefs)} d={d} recarregar={recarregar} /> : <AbaAvisos d={d} recarregar={recarregar} />}
    </View>
  );
}

// ─────────────────────────────── Escalas ───────────────────────────────

function AbaEscalas({ d, recarregar }: { d: InicioEscalas; recarregar: () => Promise<void> | void }) {
  const { c } = useTema();
  const { membro } = useMembro();
  const [naoPosso, setNaoPosso] = useState<EscalaVista | null>(null);
  const [troca, setTroca] = useState<{ e: EscalaVista; v: VagaVista } | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const minhas = (e: EscalaVista) => e.vagas.filter((v) => e.minhas.includes(v.id));
  const conf = d.proximas.filter((e) => minhas(e).every((v) => v.resposta === "confirmado")).length;
  const pend = d.proximas.filter((e) => minhas(e).some((v) => v.resposta === "pendente")).length;
  const [primeira, ...resto] = d.proximas;

  const confirmar = async (e: EscalaVista) => {
    setOcupado(e.id);
    try {
      for (const v of minhas(e).filter((x) => x.resposta !== "confirmado")) await responderEscala(e.id, v.id, "confirmado");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      await recarregar();
    } catch (x) { Alert.alert("Escala", x instanceof Error ? x.message : "Não foi possível confirmar."); } finally { setOcupado(null); }
  };
  const desfazer = async (e: EscalaVista) => {
    setOcupado(e.id);
    try { for (const v of minhas(e)) await responderEscala(e.id, v.id, "pendente"); await recarregar(); }
    catch (x) { Alert.alert("Escala", x instanceof Error ? x.message : "Erro"); } finally { setOcupado(null); }
  };
  const cancelar = async (e: EscalaVista, v: VagaVista) => {
    setOcupado(e.id);
    try { await cancelarTroca(e.id, v.id); await recarregar(); } catch (x) { Alert.alert("Troca", x instanceof Error ? x.message : "Erro"); } finally { setOcupado(null); }
  };

  const acoes = (e: EscalaVista, destaque: boolean) => {
    const ms = minhas(e);
    const v = ms[0]!;
    const cor = destaque ? "#D9E6EF" : c.suave;
    const btn = (rotulo: string, onPress: () => void, pri: boolean) => (
      <Pressable key={rotulo} disabled={ocupado === e.id} onPress={() => { Haptics.selectionAsync().catch(() => {}); onPress(); }}
        style={({ pressed }) => ({ flex: 1, height: destaque ? 46 : 40, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.85 : 1,
          backgroundColor: destaque ? (pri ? "#FFFFFF" : "#FFFFFF24") : pri ? AZUL : "transparent", borderWidth: destaque ? 0 : 1.5, borderColor: AZUL })}>
        {ocupado === e.id && pri ? <ActivityIndicator color={destaque ? AZUL : "#fff"} /> : <Text style={{ fontFamily: F.negrito, fontSize: 12, letterSpacing: 0.8, textTransform: "uppercase", color: destaque ? (pri ? NOITE : "#fff") : pri ? "#fff" : c.escuro ? c.texto : AZUL }}>{rotulo}</Text>}
      </Pressable>
    );
    if (v.troca) return (
      <View style={{ gap: 6 }}>
        <T s={12.5} cor={cor}>Aguardando {primeiroNome(v.troca.paraNome)} aceitar. Até lá, a escala continua com você.</T>
        <Pressable hitSlop={8} onPress={() => cancelar(e, v)}><T s={12.5} f={F.semi} cor={destaque ? "#fff" : c.azul} style={{ textDecorationLine: "underline" }}>Cancelar o pedido</T></Pressable>
      </View>
    );
    if (ms.some((x) => x.resposta === "recusado")) return (
      <View style={{ gap: 6 }}>
        <T s={12.5} cor={cor}>A vaga voltou para o líder escalar outra pessoa.</T>
        <Pressable hitSlop={8} onPress={() => desfazer(e)}><T s={12.5} f={F.semi} cor={destaque ? "#fff" : c.azul} style={{ textDecorationLine: "underline" }}>Na verdade, posso ir</T></Pressable>
      </View>
    );
    if (ms.some((x) => x.resposta === "pendente")) return <View style={{ flexDirection: "row", gap: 8 }}>{btn("Confirmar", () => confirmar(e), true)}{btn("Não posso", () => setNaoPosso(e), false)}</View>;
    return <View style={{ flexDirection: "row", gap: 8 }}>{btn("Pedir troca", () => setTroca({ e, v }), false)}{btn("Não posso", () => setNaoPosso(e), false)}</View>;
  };

  const preparo = (e: EscalaVista, comEquipe: boolean, embutido: boolean) => {
    const partes: React.ReactNode[] = [];
    if (e.musicas.length) partes.push(<Repertorio key="r" musicas={e.musicas} primeiro={!partes.length} />);
    if (e.traje) partes.push(<Traje key="t" texto={e.traje} primeiro={!partes.length} />);
    if (e.tema) partes.push(<Tema key="m" t={e.tema} primeiro={!partes.length} />);
    // a equipe inteira só quando não há repertório nem lição (como a cantina no protótipo)
    if (comEquipe && !partes.length) {
      const p = e.vagas.filter((v) => v.membroId).map((v) => ({ id: v.membroId, nome: v.nome ?? "", foto: v.foto, sub: v.funcao }));
      if (p.length > 1) partes.push(<Equipe key="e" pessoas={p} euId={membro.id} titulo={`Equipe · ${p.length} pessoas`} primeiro={!partes.length} />);
    }
    return partes.length ? <Preparo embutido={embutido}>{partes}</Preparo> : null;
  };

  return (
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        <Pilula e="ok" texto={`${conf} confirmada${conf === 1 ? "" : "s"}`} />
        {pend ? <Pilula e="pend" texto={`${pend} aguardando você`} /> : null}
        {d.prefs?.limiteMes ? <Pilula e="neutro" texto={`Até ${d.prefs.limiteMes}x por mês`} /> : null}
      </View>

      {!primeira ? (
        <Vazio icone={<CalendarCheck size={26} color={c.azul} />} titulo="Nenhuma escala por agora" texto="Quando a liderança publicar uma escala com o seu nome, ela aparece aqui para você confirmar." />
      ) : (
        <>
          <Titulinho titulo="Próxima escala" dir={falta(primeira.inicio).toLowerCase()} />
          <HeroEscala e={primeira} minhas={minhas(primeira)} acoes={acoes(primeira, true)} preparo={preparo(primeira, false, false)} />
          {resto.length ? <Titulinho titulo="Depois" dir={`${resto.length} escala${resto.length > 1 ? "s" : ""}`} /> : null}
          {resto.map((e) => <ItemEscala key={e.id} e={e} minhas={minhas(e)} acoes={acoes(e, false)} preparo={preparo(e, true, true)} />)}
        </>
      )}

      <MeusMinisterios d={d} />

      {d.recentes.length ? (
        <View style={{ gap: 8, marginTop: 4 }}>
          <Titulinho titulo="Servi recentemente" />
          <Cartao style={{ padding: 0 }}>
            {d.recentes.slice(0, 4).map((e, i) => (
              <Pressable key={e.id} onPress={() => router.push(`/escala/${e.id}`)} style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.fundo }}>
                <DataBloco iso={e.inicio} tam={40} claro />
                <View style={{ flex: 1 }}><T s={14} f={F.semi} linhas={1}>{e.titulo}</T><T s={12} cor={c.suave}>{e.ministerio} · {falta(e.inicio)}</T></View>
                <ChevronRight size={16} color={c.suave} />
              </Pressable>
            ))}
          </Cartao>
        </View>
      ) : null}

      <FolhaNaoPosso e={naoPosso} fechar={() => setNaoPosso(null)} recarregar={recarregar} />
      <FolhaTroca alvo={troca} fechar={() => setTroca(null)} recarregar={recarregar} />
    </View>
  );
}

function Titulinho({ titulo, dir }: { titulo: string; dir?: string }) {
  const { c } = useTema();
  return (
    <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginTop: 6, paddingHorizontal: 2 }}>
      <Text style={{ fontFamily: F.negrito, fontSize: 15.5, color: c.escuro ? c.texto : NOITE }}>{titulo}</Text>
      {dir ? <T s={12} cor={c.suave}>{dir}</T> : null}
    </View>
  );
}

function HeroEscala({ e, minhas, acoes, preparo }: { e: EscalaVista; minhas: VagaVista[]; acoes: React.ReactNode; preparo: React.ReactNode }) {
  const outros = e.vagas.filter((v) => v.membroId && !e.minhas.includes(v.id));
  const b = new Date(new Date(e.inicio).getTime() - 3 * 3600e3);
  const quando = `${SEM[b.getUTCDay()]} · ${b.getUTCDate()} de ${MESES[b.getUTCMonth()]} · ${horaBR(e.inicio)}`;
  const est = estadoDa(minhas[0]!);
  const extra = e.observacoes?.split("\n")[0];
  return (
    <Pressable onPress={() => router.push(`/escala/${e.id}`)} style={{ backgroundColor: AZUL, padding: 18, overflow: "hidden", gap: 12, shadowColor: NOITE, shadowOpacity: 0.3, shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 4 }}>
      <Ondas opacidade={0.12} />
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <Text style={{ flex: 1, fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 1.4, textTransform: "uppercase", color: "#D9E6EF" }}>{quando}</Text>
        <View style={{ backgroundColor: "#FFFFFF24", paddingHorizontal: 9, height: 24, justifyContent: "center" }}><Text style={{ fontFamily: F.negrito, fontSize: 11, color: "#fff" }}>{falta(e.inicio)}</Text></View>
      </View>
      <View>
        <Text style={{ fontFamily: F.negrito, fontSize: 23, lineHeight: 27, letterSpacing: -0.4, color: "#fff" }}>{e.titulo}</Text>
        {e.local ? <T s={13} cor="#D9E6EF">{e.local}</T> : null}
      </View>
      <TagMinisterio nome={e.ministerio} icone={e.icone} claro />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", backgroundColor: "#fff", paddingLeft: 6, paddingRight: 12, height: 34 }}>
        <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: "#D9E6EF", alignItems: "center", justifyContent: "center" }}><IconeMinisterio chave={e.icone} size={12} color={AZUL} /></View>
        <Text style={{ fontFamily: F.negrito, fontSize: 13, color: NOITE }}>{minhas.map((v) => v.funcao).join(" e ")}</Text>
      </View>
      {outros.length ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Rostos pessoas={outros.map((v) => ({ id: v.membroId, nome: v.nome ?? "", foto: v.foto }))} tam={26} max={5} />
          <T s={12} cor="#D9E6EF" linhas={1} style={{ flex: 1 }}>com {outros.map((v) => primeiroNome(v.nome ?? "")).join(", ")}</T>
        </View>
      ) : null}
      {extra ? <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><CalendarDays size={13} color="#D9E6EF" /><T s={12} cor="#D9E6EF" style={{ flex: 1 }}>{extra}</T></View> : null}
      {preparo}
      {est !== "pend" ? <Pilula e={est} texto={rotuloEstado(est)} claro /> : null}
      {acoes}
    </Pressable>
  );
}

function ItemEscala({ e, minhas, acoes, preparo }: { e: EscalaVista; minhas: VagaVista[]; acoes: React.ReactNode; preparo: React.ReactNode }) {
  const { c } = useTema();
  const est = estadoDa(minhas[0]!);
  const [aberto, setAberto] = useState(est === "pend");
  const outros = e.vagas.filter((v) => v.membroId && !e.minhas.includes(v.id));
  const resumo = e.tema ? `${e.tema.rotulo ?? "Tema"}: ${e.tema.base ?? e.tema.titulo}` : e.musicas.length ? `Repertório${e.musicas.some((m) => m.tom) ? ", tom" : ""}${e.traje ? " e dress code" : ""}` : e.traje ? "Dress code e equipe" : `Equipe completa · ${e.vagas.filter((v) => v.membroId).length} pessoas`;
  return (
    <Cartao style={{ padding: 14, gap: 0, borderLeftWidth: 3, borderLeftColor: est === "pend" ? AZUL : est === "nao" ? VERMELHO : c.borda }}>
      <Pressable onPress={() => router.push(`/escala/${e.id}`)} style={{ flexDirection: "row", gap: 14 }}>
        <DataBloco iso={e.inicio} tam={50} claro={est !== "pend"} />
        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <TagMinisterio nome={e.ministerio} icone={e.icone} />
          <T s={14.5} f={F.negrito} linhas={2}>{e.titulo}</T>
          <T s={12} cor={c.suave} linhas={1}>{horaBR(e.inicio)}{outros.length ? ` · com ${outros.map((v) => primeiroNome(v.nome ?? "")).join(", ")}` : ""}</T>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 5 }}>
            <View style={{ backgroundColor: c.realce, paddingHorizontal: 9, height: 24, justifyContent: "center" }}><Text style={{ fontFamily: F.negrito, fontSize: 11.5, color: c.escuro ? c.azul : AZUL }}>{minhas.map((v) => v.funcao).join(" e ")}</Text></View>
            <Pilula e={est} texto={rotuloEstado(est)} />
          </View>
        </View>
      </Pressable>
      {e.observacoes ? <T s={12} cor={c.suave} style={{ marginTop: 8, marginLeft: 64 }} linhas={2}>{e.observacoes}</T> : null}
      {preparo ? (
        <View style={{ marginTop: 10, marginLeft: 64, gap: 8 }}>
          <Pressable hitSlop={6} onPress={() => setAberto(!aberto)} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <T s={12} f={F.negrito} cor={c.azul}>{resumo}</T>
            <ChevronDown size={14} color={c.azul} style={{ transform: [{ rotate: aberto ? "180deg" : "0deg" }] }} />
          </Pressable>
          {aberto ? preparo : null}
        </View>
      ) : null}
      <View style={{ marginTop: 12, marginLeft: 64 }}>{acoes}</View>
    </Cartao>
  );
}

function MeusMinisterios({ d }: { d: InicioEscalas }) {
  const { c } = useTema();
  const lidera = d.ministerios.filter((m) => m.lider);
  return (
    <View style={{ gap: 8, marginTop: 6 }}>
      <Titulinho titulo="Meus ministérios" />
      <Cartao style={{ padding: 0 }}>
        {d.ministerios.map((m, i) => (
          <Pressable key={m.id} disabled={!m.lider} onPress={() => router.push(`/ministerio/${m.id}`)} style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: c.fundo }}>
            <View style={{ width: 40, height: 40, backgroundColor: c.realce, alignItems: "center", justifyContent: "center" }}><IconeMinisterio chave={m.icone} size={19} color={c.azul} /></View>
            <View style={{ flex: 1 }}>
              <T s={15} f={F.semi}>{m.nome}</T>
              <T s={12} cor={c.suave} linhas={1}>{[m.lider ? "Você lidera · grade do mês" : null, m.funcoes.join(", ") || null].filter(Boolean).join(" · ") || `${m.pessoas} pessoas`}</T>
            </View>
            {m.lider && m.recusas + m.rascunhos > 0 ? <View style={{ minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: 11, backgroundColor: m.recusas ? VERMELHO : c.realce, alignItems: "center", justifyContent: "center" }}><Text style={{ fontFamily: F.negrito, fontSize: 11, color: m.recusas ? "#fff" : c.azul }}>{m.recusas + m.rascunhos}</Text></View> : null}
            {m.lider ? <ChevronRight size={17} color={c.suave} /> : null}
          </Pressable>
        ))}
      </Cartao>
      {d.plantao ? (
        <Cartao onPress={() => router.push("/escala/plantao")} style={{ padding: 14, flexDirection: "row", alignItems: "center", gap: 12, borderLeftWidth: 3, borderLeftColor: AZUL }}>
          <View style={{ width: 40, height: 40, backgroundColor: AZUL, alignItems: "center", justifyContent: "center" }}><ShieldCheck size={19} color="#fff" /></View>
          <View style={{ flex: 1 }}><T s={15} f={F.negrito}>Plantão do culto</T><T s={12} cor={c.suave}>Quem confirmou em todos os ministérios hoje.</T></View>
          <ChevronRight size={17} color={c.suave} />
        </Cartao>
      ) : null}
      {lidera.length ? (
        <Cartao onPress={() => router.push("/calendario")} style={{ padding: 14, flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ width: 40, height: 40, backgroundColor: c.realce, alignItems: "center", justifyContent: "center" }}><CalendarDays size={19} color={c.azul} /></View>
          <View style={{ flex: 1 }}><T s={15} f={F.semi}>Calendário do próximo ano</T><T s={12} cor={c.suave}>Peça as datas do seu departamento.</T></View>
          <ChevronRight size={17} color={c.suave} />
        </Cartao>
      ) : null}
    </View>
  );
}

// ─────────────────────────────── Folhas ───────────────────────────────

function FolhaNaoPosso(p: { e: EscalaVista | null; fechar: () => void; recarregar: () => Promise<void> | void }) {
  return p.e ? <NaoPosso key={p.e.id} {...p} e={p.e} /> : null;
}
function NaoPosso({ e, fechar, recarregar }: { e: EscalaVista; fechar: () => void; recarregar: () => Promise<void> | void }) {
  const { c } = useTema();
  const [motivo, setMotivo] = useState("");
  const [texto, setTexto] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const ms = e.vagas.filter((v) => e.minhas.includes(v.id));
  const b = new Date(new Date(e.inicio).getTime() - 3 * 3600e3);
  return (
    <Folha aberta titulo="Não vai poder servir?" aoFechar={fechar}>
      <T s={14} cor={c.suave}>{SEM[b.getUTCDay()]} {b.getUTCDate()}/{b.getUTCMonth() + 1} · {ms.map((v) => v.funcao).join(" e ")} no {e.ministerio}. A vaga reabre e o líder é avisado na hora.</T>
      <Rotulo>Motivo (só a liderança vê)</Rotulo>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {MOTIVOS.map((m) => (
          <Pressable key={m} onPress={() => setMotivo(motivo === m ? "" : m)} style={{ paddingHorizontal: 14, height: 40, justifyContent: "center", borderWidth: 1.5, borderColor: motivo === m ? AZUL : c.borda, backgroundColor: motivo === m ? AZUL : c.sup }}>
            <T s={13.5} f={F.semi} cor={motivo === m ? "#fff" : c.texto}>{m}</T>
          </Pressable>
        ))}
      </View>
      <CampoTexto value={texto} onChangeText={setTexto} placeholder="Quer explicar? (opcional)" maxLength={200} />
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Botao tipo="sec" style={{ flex: 1 }} onPress={fechar}>Voltar</Botao>
        <Botao style={{ flex: 1.4 }} carregando={ocupado} onPress={async () => {
          setOcupado(true);
          try {
            const mot = [motivo, texto.trim()].filter(Boolean).join(": ");
            for (const v of ms) await responderEscala(e.id, v.id, "recusado", mot || undefined);
            fechar(); await recarregar();
            Alert.alert("Líder avisado", `${motivo ? `Motivo: ${motivo.toLowerCase()}. ` : ""}A vaga reabriu para outra pessoa.`);
          } catch (x) { Alert.alert("Escala", x instanceof Error ? x.message : "Erro"); } finally { setOcupado(false); }
        }}>Avisar o líder</Botao>
      </View>
    </Folha>
  );
}

function FolhaTroca(p: { alvo: { e: EscalaVista; v: VagaVista } | null; fechar: () => void; recarregar: () => Promise<void> | void }) {
  return p.alvo ? <Troca key={p.alvo.v.id} {...p} alvo={p.alvo} /> : null;
}
function Troca({ alvo, fechar, recarregar }: { alvo: { e: EscalaVista; v: VagaVista }; fechar: () => void; recarregar: () => Promise<void> | void }) {
  const { c } = useTema();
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
    <Folha aberta titulo="Pedir troca" aoFechar={fechar}>
      <T s={14} cor={c.suave}>{SEM[b.getUTCDay()]} {b.getUTCDate()}/{b.getUTCMonth() + 1} · {alvo.v.funcao}. {dias >= 1 ? "A troca vale assim que o colega aceitar." : "Falta pouco: avise também o líder."} Só aparecem colegas da mesma função; quem tem conflito fica bloqueado.</T>
      {erro ? <T s={14} cor={VERMELHO}>{erro}</T> : !lista ? <ActivityIndicator color={c.azul} /> : !lista.length ? <T s={14} cor={c.suave}>Ninguém mais faz esta função no ministério. Fale com o líder.</T> : (
        <View style={{ gap: 8 }}>
          {lista.map((p) => {
            const sel = escolhido?.membroId === p.membroId;
            return (
              <Pressable key={p.membroId} onPress={() => (p.ok ? setEscolhido(p) : Alert.alert(nomeCurto(p.nome), p.motivo))}
                style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 10, borderWidth: 1.5, borderColor: sel ? AZUL : c.borda, backgroundColor: sel ? c.realce : c.sup, opacity: p.ok ? 1 : 0.55 }}>
                <FotoPessoa id={p.membroId} nome={p.nome} foto={p.foto} tam={34} />
                <View style={{ flex: 1 }}><T s={14} f={F.semi} linhas={1}>{nomeCurto(p.nome)}</T><T s={11.5} cor={c.suave} linhas={2}>{p.motivo}</T></View>
                <Pilula e={p.ok ? (p.melhor ? "ok" : "neutro") : "nao"} texto={p.ok ? (p.melhor ? "Melhor" : "Livre") : "Bloqueado"} />
              </Pressable>
            );
          })}
        </View>
      )}
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Botao tipo="sec" style={{ flex: 1 }} onPress={fechar}>Voltar</Botao>
        <Botao style={{ flex: 1.4 }} desativado={!escolhido} carregando={ocupado} onPress={async () => {
          if (!escolhido) return;
          setOcupado(true);
          try { await pedirTroca(alvo.e.id, alvo.v.id, escolhido.membroId); fechar(); await recarregar(); Alert.alert("Pedido enviado", `${primeiroNome(escolhido.nome)} recebeu o pedido no celular. Até aceitar, a escala continua com você.`); }
          catch (x) { Alert.alert("Troca", x instanceof Error ? x.message : "Erro"); } finally { setOcupado(false); }
        }}>Enviar pedido</Botao>
      </View>
    </Folha>
  );
}

// ─────────────────────────────── Não posso ───────────────────────────────

const mesMais = (mes: string, n: number) => { const [a, m] = mes.split("-").map(Number); const d = new Date(Date.UTC(a!, m! - 1 + n, 1)); return d.toISOString().slice(0, 7); };
const diasDoMes = (mes: string) => { const [a, m] = mes.split("-").map(Number); return new Date(Date.UTC(a!, m!, 0)).getUTCDate(); };

function AbaIndisp({ d, recarregar }: { d: InicioEscalas; recarregar: () => Promise<void> | void }) {
  const { c } = useTema();
  const hoje = hojeBrasilia();
  const mesHoje = hoje.slice(0, 7);
  const [mes, setMes] = useState(mesHoje);
  // dias fora já marcados (todas as ausências viram dias)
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
  const culto = new Map((d.diasCulto ?? []).map((x) => [x.dia, x.titulo]));
  const [a, m] = mes.split("-").map(Number);
  const primeiroDia = new Date(Date.UTC(a!, m! - 1, 1)).getUTCDay();
  const total = diasDoMes(mes);
  const noMes = [...fora].filter((x) => x.startsWith(mes)).length;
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
      setMexidos(new Set());
      await recarregar();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      const n = [...fora].filter((x) => x >= hoje).length;
      Alert.alert("Disponibilidade salva", `${n} dia${n === 1 ? "" : "s"} fora${limite ? `, até ${limite} vez${limite > 1 ? "es" : ""} por mês` : ""}. A liderança vê isso ao montar a escala.`);
    } catch (x) { Alert.alert("Disponibilidade", x instanceof Error ? x.message : "Erro"); } finally { setSalvando(false); }
  };
  const periodos = d.ausencias.filter((x) => x.de !== x.ate && x.ate >= hoje);
  return (
    <View style={{ gap: 14 }}>
      <Titulinho titulo="Dias em que não posso" dir={`${noMes} marcado${noMes === 1 ? "" : "s"} em ${MESES[m! - 1]}`} />
      <Cartao style={{ padding: 14, gap: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Pressable hitSlop={8} disabled={mes <= mesHoje} onPress={() => setMes(mesMais(mes, -1))} style={{ width: 36, height: 36, alignItems: "center", justifyContent: "center", opacity: mes <= mesHoje ? 0.3 : 1 }}><ChevronLeft size={20} color={c.azul} /></Pressable>
          <Text style={{ flex: 1, textAlign: "center", fontFamily: F.negrito, fontSize: 15, color: c.escuro ? c.texto : NOITE }}>{MESES[m! - 1]!.charAt(0).toUpperCase() + MESES[m! - 1]!.slice(1)} de {a}</Text>
          <Pressable hitSlop={8} disabled={mes >= mesMais(mesHoje, 5)} onPress={() => setMes(mesMais(mes, 1))} style={{ width: 36, height: 36, alignItems: "center", justifyContent: "center", opacity: mes >= mesMais(mesHoje, 5) ? 0.3 : 1 }}><ChevronRight size={20} color={c.azul} /></Pressable>
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {["D", "S", "T", "Q", "Q", "S", "S"].map((x, i) => <View key={i} style={{ width: `${100 / 7}%`, alignItems: "center", paddingBottom: 4 }}><T s={11} f={F.negrito} cor={c.suave}>{x}</T></View>)}
          {Array.from({ length: primeiroDia }, (_, i) => <View key={`v${i}`} style={{ width: `${100 / 7}%`, aspectRatio: 1 }} />)}
          {Array.from({ length: total }, (_, i) => {
            const dia = `${mes}-${String(i + 1).padStart(2, "0")}`;
            const passado = dia < hoje;
            const x = fora.has(dia);
            const tem = culto.has(dia);
            return (
              <View key={dia} style={{ width: `${100 / 7}%`, aspectRatio: 1, padding: 2 }}>
                <Pressable disabled={passado} onPress={() => alterar(dia)} accessibilityLabel={`${i + 1} de ${MESES[m! - 1]}${tem ? ", tem culto" : ""}${x ? ", indisponível" : ""}`}
                  style={({ pressed }) => ({ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: x ? VERMELHO : pressed ? c.realce : "transparent", borderWidth: dia === hoje && !x ? 1.5 : 0, borderColor: AZUL })}>
                  <Text style={{ fontFamily: F.semi, fontSize: 14, color: x ? "#fff" : passado ? c.borda : c.texto }}>{i + 1}</Text>
                  {tem ? <View style={{ position: "absolute", bottom: 5, width: 5, height: 5, borderRadius: 3, backgroundColor: x ? "#fff" : AZUL }} /> : null}
                </Pressable>
              </View>
            );
          })}
        </View>
        <View style={{ flexDirection: "row", gap: 14, flexWrap: "wrap" }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: AZUL }} /><T s={11.5} cor={c.suave}>dia com escala nos seus ministérios</T></View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><View style={{ width: 10, height: 10, backgroundColor: VERMELHO }} /><T s={11.5} cor={c.suave}>não posso</T></View>
        </View>
      </Cartao>
      <T s={12.5} cor={c.suave}>Toque nos dias. Se o líder tentar escalar você nesses dias, o app avisa e não deixa.</T>

      <Titulinho titulo="Preferências" />
      <Cartao style={{ padding: 0 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14 }}>
          <View style={{ flex: 1 }}><T s={14.5} f={F.semi}>Servir até</T><T s={11.5} cor={c.suave}>{limite ? `${limite} vez${limite > 1 ? "es" : ""} por mês, somando todos os ministérios` : "Sem limite por mês"}</T></View>
          <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: c.escuro ? c.realce : "#F3F6F9" }}>
            <Pressable accessibilityLabel="Menos" onPress={() => setLimite(Math.max(0, limite - 1))} style={{ width: 38, height: 38, alignItems: "center", justifyContent: "center" }}><T s={20} f={F.negrito} cor={c.azul}>−</T></Pressable>
            <T s={15} f={F.extra} cor={c.azul} style={{ minWidth: 26, textAlign: "center" }}>{limite || "—"}</T>
            <Pressable accessibilityLabel="Mais" onPress={() => setLimite(Math.min(8, limite + 1))} style={{ width: 38, height: 38, alignItems: "center", justifyContent: "center" }}><T s={20} f={F.negrito} cor={c.azul}>+</T></Pressable>
          </View>
        </View>
        {d.conjuge ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderTopWidth: 1, borderTopColor: c.fundo }}>
            <View style={{ flex: 1 }}><T s={14.5} f={F.semi}>Mesmo culto que {primeiroNome(d.conjuge)}</T><T s={11.5} cor={c.suave}>Para revezar com as crianças, desligue</T></View>
            <Switch value={junto} onValueChange={setJunto} trackColor={{ true: AZUL }} />
          </View>
        ) : null}
      </Cartao>

      {periodos.length ? (
        <View style={{ gap: 8 }}>
          <Rotulo>Períodos marcados</Rotulo>
          <Cartao style={{ padding: 0 }}>
            {periodos.map((p, i) => (
              <View key={p.id} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: c.fundo }}>
                <View style={{ flex: 1 }}><T s={14} f={F.semi}>{dataBR(p.de).slice(0, 5)} a {dataBR(p.ate)}</T>{p.motivo ? <T s={12} cor={c.suave}>{p.motivo}</T> : null}</View>
                <Pressable hitSlop={8} accessibilityLabel="Tirar este período" onPress={() => Alert.alert("Tirar este período?", "Você volta a aparecer como disponível nestes dias.", [{ text: "Voltar", style: "cancel" }, { text: "Tirar", style: "destructive", onPress: async () => { await removerAusencia(p.id).catch(() => {}); await recarregar(); } }])}><Trash2 size={17} color={c.suave} /></Pressable>
              </View>
            ))}
          </Cartao>
        </View>
      ) : null}

      <Botao carregando={salvando} desativado={!mexidos.size && !mudouPrefs} onPress={salvar}>Salvar disponibilidade</Botao>
    </View>
  );
}

// ─────────────────────────────── Avisos ───────────────────────────────

function AbaAvisos({ d, recarregar }: { d: InicioEscalas; recarregar: () => Promise<void> | void }) {
  const { c } = useTema();
  const [ocupado, setOcupado] = useState<string | null>(null);
  const avisos = d.avisos ?? [];
  const responder = async (escalaId: string, vagaId: string, aceitar: boolean) => {
    setOcupado(vagaId);
    try {
      await responderTroca(escalaId, vagaId, aceitar);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      await recarregar();
      if (aceitar) Alert.alert("Troca aceita", "A escala agora é sua, já confirmada. Quem pediu e o líder foram avisados.");
    } catch (x) { Alert.alert("Troca", x instanceof Error ? x.message : "Erro"); } finally { setOcupado(null); }
  };
  const Icone = { troca: ArrowLeftRight, "troca-minha": ArrowLeftRight, escalado: CalendarCheck, lembrete: Bell, recusa: CircleSlash } as const;
  return (
    <View style={{ gap: 10 }}>
      <Titulinho titulo="Avisos" dir={`${avisos.filter((a) => a.novo).length} novos`} />
      {!avisos.length ? <Vazio icone={<Bell size={26} color={c.azul} />} titulo="Nada novo por aqui" texto="Escalas publicadas, lembretes e pedidos de troca aparecem aqui." /> : avisos.map((a) => {
        const I = Icone[a.tipo];
        return (
          <Cartao key={a.id} onPress={a.escalaId && a.tipo !== "troca" ? () => router.push(`/escala/${a.escalaId}`) : undefined} style={{ padding: 14, gap: 10, borderLeftWidth: a.tipo === "troca" ? 3 : 0, borderLeftColor: AZUL }}>
            <View style={{ flexDirection: "row", gap: 12 }}>
              <View style={{ width: 38, height: 38, backgroundColor: a.tipo === "troca" ? AZUL : c.realce, alignItems: "center", justifyContent: "center" }}><I size={18} color={a.tipo === "troca" ? "#fff" : c.azul} /></View>
              <View style={{ flex: 1 }}>
                <T s={14} f={F.semi}>{a.titulo}</T>
                <T s={12} cor={c.suave}>{a.sub}</T>
              </View>
              {a.novo ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: VERMELHO, marginTop: 6 }} /> : null}
            </View>
            {a.tipo === "troca" && a.escalaId && a.vagaId ? (
              <View style={{ flexDirection: "row", gap: 8, marginLeft: 50 }}>
                <Botao style={{ flex: 1, height: 42 }} carregando={ocupado === a.vagaId} onPress={() => responder(a.escalaId!, a.vagaId!, true)}>Aceitar</Botao>
                <Botao tipo="sec" style={{ flex: 1, height: 42 }} desativado={ocupado === a.vagaId} onPress={() => responder(a.escalaId!, a.vagaId!, false)}>Não posso</Botao>
              </View>
            ) : null}
          </Cartao>
        );
      })}
      <T s={12} cor={c.suave}>Os mesmos avisos chegam como notificação no celular.</T>
    </View>
  );
}

