/**
 * Área do líder: só a gestão das equipes. Quem ainda não confirmou presença
 * (com o atalho para lembrar pelo Notificar), o preenchimento do mês de cada
 * ministério, os atalhos de gestão e os pedidos de datas da agenda da igreja.
 */
import { router } from "expo-router";
import { BellRing, CalendarCheck, CalendarDays, CalendarOff, CheckCircle2, ChevronRight, LayoutGrid, ListMusic, Users } from "lucide-react-native";
import { useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { IconeMinisterio } from "../IconeMinisterio";
import { Av, DEG_CAB, Degrade, M, Ondas, gc, sombra1, CEU } from "./Pecas";
import { TrocarArea } from "./Voluntario";
import { type InicioEscalas, type Lideranca } from "@/lib/escalas";
import { F, useTema } from "@/lib/tema";

const SEM = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
function quando(iso: string) {
  const d = new Date(new Date(iso).getTime() - 3 * 3600e3);
  return `${SEM[d.getUTCDay()]}, ${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function AreaLider({ d, aoArea }: { d: InicioEscalas; aoArea: () => void }) {
  useTema(); // redesenha com o tema (a paleta M acompanha)
  const [todas, setTodas] = useState(false);
  const ls = d.lideranca ?? [];
  const grupos = ls.map((m) => ({ m, l: [...(m.naoConfirmaram ?? [])].sort((a, b) => a.inicio.localeCompare(b.inicio)) })).filter((g) => g.l.length);
  const total = grupos.reduce((n, g) => n + g.l.length, 0);
  const lembrar = (m: Lideranca, ids: string[]) => router.push(`/participar?aba=notificar&min=${m.id}&para=${[...new Set(ids)].join(",")}&msg=${encodeURIComponent("Você ainda não confirmou a sua presença na escala. Pode confirmar pelo app, em Participar?")}`);

  return (
    <View style={{ gap: 0 }}>
      <View style={{ borderRadius: M.rXl, overflow: "hidden", padding: 22 }}>
        <Degrade cores={DEG_CAB} angulo={160} />
        <Ondas />
        <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.negrito, fontSize: 11, letterSpacing: 1.8, textTransform: "uppercase", color: CEU }}>Área do líder</Text>
            <Text style={{ fontFamily: F.negrito, fontSize: 25, letterSpacing: -0.5, color: "#fff", marginTop: 4 }}>Gestão das equipes</Text>
            <Text numberOfLines={2} style={{ fontFamily: F.regular, fontSize: 13, color: "rgba(217,230,239,0.85)", marginTop: 3 }}>{ls.map((m) => m.nome).join(" · ")}</Text>
          </View>
          <TrocarArea rotulo="Área do escalado" onPress={aoArea} />
        </View>
      </View>

      <Titulo t="Quem não confirmou" n={total} />
      {!total ? (
        <View style={{ backgroundColor: M.branco, borderRadius: M.rL, flexDirection: "row", alignItems: "center", gap: 12, padding: 16, ...sombra1 }}>
          <CheckCircle2 size={22} color={M.ok} />
          <Text style={{ flex: 1, fontFamily: F.regular, fontSize: 13.5, lineHeight: 19, color: M.grafite }}>Todo mundo escalado nos próximos 30 dias já respondeu.</Text>
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          {grupos.map(({ m, l }) => {
            const vistas = todas ? l : l.slice(0, 5);
            return (
              <View key={m.id} style={{ backgroundColor: M.branco, borderRadius: M.rL, overflow: "hidden", ...sombra1 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 8 }}>
                  <Text style={{ flex: 1, fontFamily: F.negrito, fontSize: 11, letterSpacing: 1.4, textTransform: "uppercase", color: M.medio }}>{m.nome} · {l.length}</Text>
                  <Pressable onPress={() => lembrar(m, l.map((x) => x.membroId))} accessibilityRole="button" accessibilityLabel={`Lembrar quem não confirmou em ${m.nome}`}
                    style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 6, height: 32, paddingHorizontal: 12, borderRadius: 999, backgroundColor: pressed ? M.azul2 : M.acao })}>
                    <BellRing size={14} color="#fff" />
                    <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 0.8, textTransform: "uppercase", color: "#fff" }}>Lembrar todos</Text>
                  </Pressable>
                </View>
                {vistas.map((p, i) => (
                  <Pressable key={`${p.escalaId}${p.membroId}${i}`} onPress={() => router.push(`/escala/${p.escalaId}`)}
                    style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: 1, borderTopColor: M.linha, backgroundColor: pressed ? M.selBg : "transparent" })}>
                    <Av id={p.membroId} nome={p.nome} foto={p.foto} tam={36} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text numberOfLines={1} style={{ fontFamily: F.negrito, fontSize: 13.5, color: M.grafite }}>{p.nome}</Text>
                      <Text numberOfLines={1} style={{ fontFamily: F.regular, fontSize: 11.5, color: M.medio }}>{[quando(p.inicio), p.funcao || p.titulo].filter(Boolean).join(" · ")}</Text>
                    </View>
                    <View style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, backgroundColor: M.pendBg }}><Text style={{ fontFamily: F.negrito, fontSize: 10.5, color: M.pend }}>Sem resposta</Text></View>
                  </Pressable>
                ))}
                {l.length > 5 ? (
                  <Pressable onPress={() => setTodas(!todas)} style={{ padding: 12, borderTopWidth: 1, borderTopColor: M.linha, alignItems: "center" }}>
                    <Text style={{ fontFamily: F.negrito, fontSize: 12.5, color: M.azul }}>{todas ? "Mostrar menos" : `Ver todos (${l.length})`}</Text>
                  </Pressable>
                ) : null}
              </View>
            );
          })}
        </View>
      )}

      <Titulo t={ls.length > 1 ? "Seus ministérios" : "Seu ministério"} />
      <View style={{ gap: 10 }}>{ls.map((m) => <CartaoMinisterio key={m.id} m={m} />)}</View>

      <Titulo t="Pedidos de datas" />
      <View style={{ backgroundColor: M.branco, borderRadius: M.rL, overflow: "hidden", ...sombra1 }}>
        <Linha onPress={() => router.push("/calendario")} icone={<View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: M.acao, alignItems: "center", justifyContent: "center" }}><CalendarDays size={19} color="#fff" /></View>}
          titulo="Agenda da igreja" sub="Peça as datas dos eventos do seu ministério" />
        {ls.some((m) => m.repertorio) ? (
          <Linha borda onPress={() => router.push("/repertorio")} icone={<View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: M.ceu, alignItems: "center", justifyContent: "center" }}><ListMusic size={19} color={M.azul} /></View>}
            titulo="Repertório do louvor" sub="Cifras e áudios · adicionar músicas" />
        ) : null}
      </View>
    </View>
  );
}

function CartaoMinisterio({ m }: { m: Lideranca }) {
  const { g, bg } = gc(m.nome);
  const pct = m.mes.total ? Math.round((m.mes.preenchidas / m.mes.total) * 100) : 0;
  const mesNome = new Date().toLocaleDateString("pt-BR", { month: "long", timeZone: "America/Sao_Paulo" });
  const atalho = (rot: string, aba: string, I: typeof Users) => (
    <Pressable key={aba} onPress={() => router.push(`/ministerio/${m.id}?aba=${aba}`)} accessibilityRole="button"
      style={({ pressed }) => ({ flex: 1, alignItems: "center", gap: 5, paddingVertical: 10, borderRadius: 14, backgroundColor: pressed ? M.ceu : M.nevoa })}>
      <I size={18} color={M.azul} />
      <Text numberOfLines={1} style={{ fontFamily: F.semi, fontSize: 11, color: M.grafite }}>{rot}</Text>
    </Pressable>
  );
  return (
    <View style={{ backgroundColor: M.branco, borderRadius: M.rL, padding: 14, gap: 12, ...sombra1 }}>
      <Pressable onPress={() => router.push(`/ministerio/${m.id}`)} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{ width: 42, height: 42, borderRadius: 13, backgroundColor: bg, alignItems: "center", justifyContent: "center" }}><IconeMinisterio chave={m.icone} size={20} color={g} /></View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ fontFamily: F.negrito, fontSize: 15, color: M.grafite }}>{m.nome}</Text>
          <Text style={{ fontFamily: F.regular, fontSize: 12, color: M.medio }}>{m.pessoas} pessoas · {m.mes.total ? `${mesNome}: ${m.mes.preenchidas} de ${m.mes.total} vagas` : `nenhuma escala em ${mesNome}`}</Text>
        </View>
        <ChevronRight size={17} color={M.medio} />
      </Pressable>
      {m.mes.total ? (
        <View style={{ height: 6, borderRadius: 3, backgroundColor: M.linha, overflow: "hidden" }} accessibilityLabel={`${pct}% das vagas do mês preenchidas`}>
          <View style={{ width: `${pct}%`, height: 6, backgroundColor: M.azul }} />
        </View>
      ) : null}
      <View style={{ flexDirection: "row", gap: 6 }}>
        {atalho("Mês", "mes", LayoutGrid)}
        {atalho("Escalas", "escalas", CalendarCheck)}
        {atalho("Equipe", "equipe", Users)}
        {atalho("Ausências", "ausencias", CalendarOff)}
      </View>
    </View>
  );
}

function Titulo({ t, n }: { t: string; n?: number }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 20, marginBottom: 10, marginHorizontal: 4 }}>
      <Text style={{ fontFamily: F.negrito, fontSize: 15, color: M.noite }}>{t}</Text>
      {n ? <View style={{ minWidth: 20, height: 20, paddingHorizontal: 6, borderRadius: 10, backgroundColor: M.naoBg, alignItems: "center", justifyContent: "center" }}><Text style={{ fontFamily: F.negrito, fontSize: 11, color: M.nao }}>{n}</Text></View> : null}
    </View>
  );
}

function Linha({ icone, titulo, sub, onPress, borda }: { icone: ReactNode; titulo: string; sub: string; onPress: () => void; borda?: boolean }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderTopWidth: borda ? 1 : 0, borderTopColor: M.linha, backgroundColor: pressed ? M.selBg : "transparent" })}>
      {icone}
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: F.negrito, fontSize: 14, color: M.grafite }}>{titulo}</Text>
        <Text numberOfLines={1} style={{ fontFamily: F.regular, fontSize: 12, color: M.medio }}>{sub}</Text>
      </View>
      <ChevronRight size={17} color={M.medio} />
    </Pressable>
  );
}
