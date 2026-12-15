/** Aba "Escalas" do Participar: quando eu sirvo, meus ministérios e minhas ausências. */
import { Rostos } from "./Pessoa";
import { DataBloco, StatusIcone } from "./EscalaUI";
import { router } from "expo-router";
import { CalendarCheck, CalendarOff, CalendarRange, CheckCircle2, Users, ChevronRight, CircleDashed, Plus, Trash2, XCircle } from "lucide-react-native";
import { useState } from "react";
import { Alert, Pressable, Text, TextInput, View } from "react-native";
import { Botao, Cartao, IconeCirculo, ItemLista, Secao, Sobre, T, Vazio } from "./ui";
import { Folha, Rotulo } from "./Folha";
import { CampoData, dataLonga } from "./Calendario";
import { IconeMinisterio } from "./IconeMinisterio";
import { diaDe, marcarAusencia, removerAusencia, responderEscala, type EscalaVista, type InicioEscalas, type Resposta } from "@/lib/escalas";
import { AZUL, F, VERMELHO, useTema } from "@/lib/tema";
import { dataBR, emBrasilia, hojeBrasilia } from "@/lib/util";

export const horaBR = (iso: string) => { const b = emBrasilia(iso); return `${String(b.hora).padStart(2, "0")}h${String(b.minuto).padStart(2, "0")}`; };

export function falta(iso: string) {
  const n = Math.round((new Date(`${diaDe(iso)}T12:00:00Z`).getTime() - new Date(`${hojeBrasilia()}T12:00:00Z`).getTime()) / 864e5);
  if (n === 0) return "Hoje";
  if (n === 1) return "Amanhã";
  if (n < 0) return n === -1 ? "Ontem" : `Há ${-n} dias`;
  return `Em ${n} dias`;
}

export function Selo({ r, pequeno }: { r: Resposta; pequeno?: boolean }) {
  const { c } = useTema();
  const I = r === "confirmado" ? CheckCircle2 : r === "recusado" ? XCircle : CircleDashed;
  const cor = r === "confirmado" ? c.azul : r === "recusado" ? VERMELHO : c.suave;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
      <I size={pequeno ? 13 : 14} color={cor} />
      <Text style={{ fontFamily: F.negrito, fontSize: pequeno ? 10 : 10.5, letterSpacing: 1, textTransform: "uppercase", color: cor }}>{r === "confirmado" ? "Confirmado" : r === "recusado" ? "Não poderá" : "Aguardando"}</Text>
    </View>
  );
}

export function CampoTexto(p: React.ComponentProps<typeof TextInput>) {
  const { c } = useTema();
  return <TextInput placeholderTextColor={c.suave + "99"} {...p} style={[{ height: p.multiline ? 96 : 50, paddingHorizontal: 14, paddingTop: p.multiline ? 12 : 0, fontFamily: F.medio, fontSize: 16, color: c.texto, backgroundColor: c.sup, borderWidth: 1, borderColor: c.borda, borderRadius: 14, textAlignVertical: p.multiline ? "top" : "center" }, p.style]} />;
}

export function MinhasEscalas({ d, recarregar }: { d: InicioEscalas; recarregar: () => void }) {
  const { c } = useTema();
  const [ausencia, setAusencia] = useState<{ de: string; ate: string; motivo: string } | null>(null);
  const [recusa, setRecusa] = useState<{ e: EscalaVista; motivo: string } | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [todasRecentes, setTodasRecentes] = useState(false);
  const novaAusencia = () => { const h = hojeBrasilia(); setAusencia({ de: h, ate: h, motivo: "" }); };

  const responder = async (e: EscalaVista, resposta: "confirmado" | "recusado", motivo?: string) => {
    setEnviando(true);
    try {
      for (const v of e.vagas.filter((x) => e.minhas.includes(x.id) && x.resposta === "pendente")) await responderEscala(e.id, v.id, resposta, motivo);
      recarregar();
    } catch (x) { Alert.alert("Escala", x instanceof Error ? x.message : "Não foi possível responder."); }
    finally { setEnviando(false); }
  };

  if (!d.ministerios.length) {
    return (
      <Vazio icone={<Users size={26} color={c.azul} />} titulo="Você ainda não está em nenhum ministério" texto="Quando a liderança incluir você (Louvor, Recepção, Multimídia…), as suas escalas aparecem aqui para confirmar." />
    );
  }

  return (
    <View style={{ gap: 24 }}>
      <View style={{ gap: 12 }}>
        <Sobre>Quando eu sirvo</Sobre>
        {d.proximas.length === 0 ? <Vazio icone={<CalendarCheck size={26} color={c.azul} />} titulo="Nenhuma escala por agora" texto="Quando a liderança publicar uma escala com o seu nome, ela aparece aqui para você confirmar." /> : d.proximas.map((e) => {
          const minhas = e.vagas.filter((v) => e.minhas.includes(v.id));
          const pendente = minhas.some((v) => v.resposta === "pendente");
          const perto = ["Hoje", "Amanhã"].includes(falta(e.inicio));
          return (
            <Cartao key={e.id} filete={pendente} style={{ padding: 0 }}>
              <Pressable onPress={() => router.push(`/escala/${e.id}`)} style={({ pressed }) => ({ flexDirection: "row", gap: 14, padding: 16, opacity: pressed ? 0.85 : 1 })}>
                <DataBloco iso={e.inicio} tam={56} claro={!pendente} />
                <View style={{ flex: 1, gap: 2 }}>
                  <T s={12.5} cor={perto ? c.azul : c.suave} f={perto ? F.negrito : F.medio}>{e.ministerio} · {falta(e.inicio)}</T>
                  <Text numberOfLines={2} style={{ fontFamily: F.negrito, fontSize: 17, lineHeight: 22, color: c.escuro ? c.texto : AZUL }}>{e.titulo}</Text>
                  <T s={13.5} cor={c.suave}>{horaBR(e.inicio)}{e.local ? ` · ${e.local}` : ""}</T>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 }}>
                    {minhas[0] ? <StatusIcone r={minhas[0].resposta} tam={18} /> : null}
                    <T s={13.5} f={F.semi} style={{ flex: 1 }} linhas={1}>{minhas.map((v) => v.funcao).join(" e ")}</T>
                    <Rostos pessoas={e.vagas.filter((v) => v.membroId && !e.minhas.includes(v.id)).map((v) => ({ id: v.membroId, nome: v.nome ?? "", foto: v.foto }))} tam={24} max={4} />
                  </View>
                </View>
              </Pressable>
              {pendente ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingBottom: 16 }}>
                  <Pressable disabled={enviando} onPress={() => setRecusa({ e, motivo: "" })} style={{ height: 44, paddingHorizontal: 14, alignItems: "center", justifyContent: "center" }}><T s={14} f={F.semi} cor={c.suave}>Não posso</T></Pressable>
                  <Botao style={{ flex: 1, height: 44 }} carregando={enviando} onPress={() => responder(e, "confirmado")}>Confirmar</Botao>
                </View>
              ) : null}
            </Cartao>
          );
        })}
      </View>

      <View style={{ gap: 12 }}>
        <Sobre>Meus ministérios</Sobre>
        <Cartao style={{ padding: 0, overflow: "hidden" }}>
          {d.ministerios.map((m, i) => (
            <ItemLista
              key={m.id}
              primeiro={i === 0}
              onPress={() => router.push(m.lider ? `/ministerio/${m.id}` : `/equipe/${m.id}`)}
              esquerda={<IconeCirculo><IconeMinisterio chave={m.icone} size={20} color={c.azul} /></IconeCirculo>}
              titulo={m.nome}
              sub={[m.lider ? "Você lidera" : null, m.funcoes.join(", ") || null].filter(Boolean).join(" · ") || `${m.pessoas} pessoas`}
              direita={m.lider ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  {m.recusas + m.rascunhos > 0 ? <View accessibilityLabel={`${m.recusas} sem substituto, ${m.rascunhos} em rascunho`} style={{ minWidth: 24, height: 24, paddingHorizontal: 7, borderRadius: 12, backgroundColor: m.recusas ? VERMELHO : c.realce, alignItems: "center", justifyContent: "center" }}><Text style={{ fontFamily: F.negrito, fontSize: 12, color: m.recusas ? "#fff" : c.azul }}>{m.recusas + m.rascunhos}</Text></View> : null}
                  <ChevronRight size={18} color={c.suave} />
                </View>
              ) : <View />}
            />
          ))}
        </Cartao>
        {d.ministerios.some((m) => m.lider && m.recusas + m.rascunhos > 0) ? <T s={12.5} cor={c.suave}>O número ao lado mostra o que pede a sua atenção: vagas sem substituto e escalas em rascunho.</T> : null}
        {d.ministerios.some((m) => m.lider) ? (
          <Cartao onPress={() => router.push("/calendario")} style={{ padding: 14, flexDirection: "row", alignItems: "center", gap: 14, borderLeftWidth: 3, borderLeftColor: "#00436F" }}>
            <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.realce, alignItems: "center", justifyContent: "center" }}><CalendarRange size={20} color={c.azul} /></View>
            <View style={{ flex: 1, gap: 2 }}>
              <T f={F.negrito} s={16}>Calendário do próximo ano</T>
              <T s={13} cor={c.suave}>Peça as datas do seu departamento para o pastor aprovar.</T>
            </View>
            <ChevronRight size={18} color={c.suave} />
          </Cartao>
        ) : null}
      </View>

      <Secao titulo="Minhas ausências" acao={d.ausencias.length ? { rotulo: "Marcar", icone: <Plus size={16} color={c.azul} />, onPress: novaAusencia } : undefined}>
        {d.ausencias.length === 0 ? (
          <Vazio
            icone={<CalendarOff size={26} color={c.azul} />}
            titulo="Vai ficar fora alguns dias?"
            texto="Marque as datas em que não poderá servir. A liderança vê na hora de montar a escala e não chama você."
            acao={{ rotulo: "Marcar ausência", icone: <Plus size={17} color={c.escuro ? c.texto : AZUL} />, onPress: novaAusencia }}
          />
        ) : (
          <Cartao style={{ padding: 0, overflow: "hidden" }}>
            {d.ausencias.map((a, i) => (
              <ItemLista
                key={a.id}
                primeiro={i === 0}
                esquerda={<IconeCirculo><CalendarOff size={19} color={c.azul} /></IconeCirculo>}
                titulo={a.de === a.ate ? dataLonga(a.de) : `${dataBR(a.de).slice(0, 5)} a ${dataBR(a.ate)}`}
                sub={a.motivo || "Fora nestes dias"}
                direita={
                  <Pressable accessibilityRole="button" accessibilityLabel="Tirar esta ausência" hitSlop={10} onPress={() => Alert.alert("Tirar esta ausência?", "Você volta a aparecer como disponível nestas datas.", [{ text: "Voltar", style: "cancel" }, { text: "Tirar", style: "destructive", onPress: async () => { await removerAusencia(a.id).catch(() => {}); recarregar(); } }])} style={{ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" }}>
                    <Trash2 size={18} color={c.suave} />
                  </Pressable>
                }
              />
            ))}
          </Cartao>
        )}
      </Secao>

      {d.recentes.length ? (
        <Secao titulo="Servi recentemente" acao={d.recentes.length > 4 ? { rotulo: todasRecentes ? "Ver menos" : `Ver todas (${d.recentes.length})`, onPress: () => setTodasRecentes((v) => !v) } : undefined}>
          <Cartao style={{ padding: 0, overflow: "hidden" }}>
            {(todasRecentes ? d.recentes : d.recentes.slice(0, 4)).map((e, i) => (
              <ItemLista
                key={e.id}
                primeiro={i === 0}
                onPress={() => router.push(`/escala/${e.id}`)}
                esquerda={<DataBloco iso={e.inicio} tam={44} claro />}
                titulo={e.titulo}
                sub={`${e.ministerio} · ${falta(e.inicio)}`}
              />
            ))}
          </Cartao>
        </Secao>
      ) : null}

      <Folha aberta={!!ausencia} titulo="Marcar ausência" aoFechar={() => setAusencia(null)}>
        {ausencia ? (
          <>
            <CampoData rotulo="Primeiro dia fora" valor={ausencia.de} minimo={hojeBrasilia()} aoMudar={(v) => setAusencia({ ...ausencia, de: v, ate: ausencia.ate < v ? v : ausencia.ate })} />
            <CampoData rotulo="Último dia fora" valor={ausencia.ate} minimo={ausencia.de} aoMudar={(v) => setAusencia({ ...ausencia, ate: v })} />
            <View style={{ gap: 6 }}><Rotulo>Motivo (opcional, só a liderança vê)</Rotulo><CampoTexto value={ausencia.motivo} onChangeText={(t) => setAusencia({ ...ausencia, motivo: t })} placeholder="Ex.: viagem" maxLength={120} /></View>
            <Botao onPress={async () => {
              try { await marcarAusencia(ausencia.de, ausencia.ate, ausencia.motivo); setAusencia(null); recarregar(); } catch (x) { Alert.alert("Ausência", x instanceof Error ? x.message : "Erro"); }
            }}>Salvar</Botao>
          </>
        ) : null}
      </Folha>

      <Folha aberta={!!recusa} titulo="Não poderei servir" aoFechar={() => setRecusa(null)}>
        {recusa ? (
          <>
            <T s={14} cor={c.suave}>{recusa.e.titulo}: a liderança é avisada para achar alguém no seu lugar.</T>
            <View style={{ gap: 6 }}><Rotulo>Motivo (opcional, só a liderança vê)</Rotulo><CampoTexto value={recusa.motivo} onChangeText={(t) => setRecusa({ ...recusa, motivo: t })} multiline maxLength={300} /></View>
            <Botao tipo="perigo" carregando={enviando} onPress={async () => { await responder(recusa.e, "recusado", recusa.motivo); setRecusa(null); }}>Avisar a liderança</Botao>
          </>
        ) : null}
      </Folha>
    </View>
  );
}
