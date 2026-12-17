/**
 * Ficha de inscrição de um evento (congressos, retiros…), no lugar dos
 * formulários de fora: resposta curta, parágrafo, opções, sim ou não, data,
 * número e termo de aceite.
 */
import { Check, CircleCheck } from "lucide-react-native";
import { useState, type ComponentRef, type Ref } from "react";
import { Pressable, Text, TextInput, View, type ReturnKeyTypeOptions } from "react-native";
import { M } from "@/componentes/escalas/Pecas";
import type { PerguntaInscricao } from "@/lib/eventos";
import { F } from "@/lib/tema";

// 16px: abaixo disso o Safari do iPhone dá zoom ao tocar no campo
const campo = (foco: boolean, erro?: boolean) => ({ minHeight: 50, paddingHorizontal: 15, borderRadius: 14, backgroundColor: foco ? M.branco : M.nevoa, borderWidth: 1.5, borderColor: erro ? M.nao : foco ? M.azul : "transparent", fontFamily: F.regular, fontSize: 16, color: M.grafite }) as const;
const semAcento = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** Teclado e máscara pelo texto da pergunta (celular, e-mail, nome…). */
function jeito(texto: string) {
  const t = semAcento(texto);
  if (/e-?mail/.test(t)) return { teclado: "email-address" as const, cap: "none" as const, auto: "email" as const };
  if (/celular|telefone|whats/.test(t) && !/nome/.test(t)) return { teclado: "phone-pad" as const, cap: "none" as const, auto: "tel" as const, tel: true };
  if (/^nome|nome completo|nome do/.test(t)) return { teclado: "default" as const, cap: "words" as const, auto: "name" as const };
  return { teclado: "default" as const, cap: "sentences" as const, auto: "off" as const };
}
const mascaraTel = (x: string) => { const d = x.replace(/\D/g, "").slice(0, 11); return d.length > 10 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : d.length > 6 ? `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}` : d.length > 2 ? `(${d.slice(0, 2)}) ${d.slice(2)}` : d; };
export type CampoRef = ComponentRef<typeof TextInput>;
export const tipoDeTexto = (t: PerguntaInscricao["tipo"]) => t === "curta" || t === "longa" || t === "data" || t === "numero";

/** dd/mm/aaaa ⇄ aaaa-mm-dd */
const paraTela = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? `${v.slice(8, 10)}/${v.slice(5, 7)}/${v.slice(0, 4)}` : v);
function deTela(t: string) {
  const d = t.replace(/\D/g, "").slice(0, 8);
  const m = d.length > 4 ? `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}` : d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
  return d.length === 8 ? `${d.slice(4, 8)}-${d.slice(2, 4)}-${d.slice(0, 2)}` : m;
}

function Chip({ rot, on, onPress, multi }: { rot: string; on: boolean; onPress: () => void; multi?: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityRole={multi ? "checkbox" : "radio"} accessibilityState={multi ? { checked: on } : { selected: on }}
      style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, minHeight: 40, borderRadius: 999, backgroundColor: on ? M.acao : M.branco, borderWidth: on ? 0 : 1.5, borderColor: M.linha }}>
      {on && multi ? <Check size={14} color="#fff" strokeWidth={3} /> : null}
      <Text style={{ fontFamily: F.negrito, fontSize: 13.5, color: on ? "#fff" : M.grafite }}>{rot}</Text>
    </Pressable>
  );
}

export function CampoFicha({ p, valor, mudar, erro, inputRef, proximo, ultimo }: {
  p: PerguntaInscricao; valor: string | string[] | undefined; mudar: (v: string | string[] | undefined) => void;
  /** destaca a pergunta que falta responder */
  erro?: boolean; inputRef?: Ref<CampoRef>; proximo?: () => void; ultimo?: boolean;
}) {
  const [foco, setFoco] = useState(false);
  const t = typeof valor === "string" ? valor : "";
  const lista = Array.isArray(valor) ? valor : [];
  const respondida = Array.isArray(valor) ? valor.length > 0 : !!t;
  const tecla: ReturnKeyTypeOptions = ultimo ? "done" : "next";
  const comum = { ref: inputRef, onFocus: () => setFoco(true), onBlur: () => setFoco(false), returnKeyType: tecla, onSubmitEditing: proximo, submitBehavior: (p.tipo === "longa" ? "newline" : "submit") as "newline" | "submit", placeholderTextColor: M.medio };
  if (p.tipo === "aceite") {
    const on = t === "Sim";
    return (
      <Pressable onPress={() => mudar(on ? undefined : "Sim")} accessibilityRole="checkbox" accessibilityState={{ checked: on }} style={{ flexDirection: "row", gap: 12, alignItems: "flex-start", paddingVertical: 4 }}>
        <View style={{ width: 24, height: 24, borderRadius: 7, marginTop: 1, alignItems: "center", justifyContent: "center", backgroundColor: on ? M.acao : "transparent", borderWidth: on ? 0 : 2, borderColor: erro ? M.nao : M.passado }}>
          {on ? <Check size={15} color="#fff" strokeWidth={3} /> : null}
        </View>
        <Text style={{ flex: 1, fontFamily: F.regular, fontSize: 14, lineHeight: 20, color: M.grafite }}>{p.texto}{p.obrigatoria ? <Text style={{ color: M.cruz }}> *</Text> : null}</Text>
      </Pressable>
    );
  }
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
        <Text style={{ flex: 1, fontFamily: F.negrito, fontSize: 14, lineHeight: 19, color: erro ? M.nao : M.grafite }}>{p.texto}{p.obrigatoria && !respondida ? <Text style={{ color: M.cruz }}> *</Text> : null}</Text>
        {respondida ? <CircleCheck size={17} color={M.ok} /> : null}
      </View>
      {p.ajuda ? <Text style={{ fontFamily: F.regular, fontSize: 12.5, lineHeight: 17, color: M.medio, marginTop: -4 }}>{p.ajuda}</Text> : null}
      {erro ? <Text style={{ fontFamily: F.semi, fontSize: 12.5, color: M.nao, marginTop: -2 }}>{p.tipo === "escolha" || p.tipo === "simnao" || p.tipo === "varias" ? "Escolha uma opção" : "Responda esta pergunta"}</Text> : null}
      {p.tipo === "escolha" || p.tipo === "simnao" ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {(p.tipo === "simnao" ? ["Sim", "Não"] : p.opcoes ?? []).map((o) => <Chip key={o} rot={o} on={t === o} onPress={() => mudar(t === o ? undefined : o)} />)}
        </View>
      ) : p.tipo === "varias" ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {(p.opcoes ?? []).map((o) => <Chip key={o} multi rot={o} on={lista.includes(o)} onPress={() => mudar(lista.includes(o) ? lista.filter((x) => x !== o) : [...lista, o])} />)}
        </View>
      ) : p.tipo === "data" ? (
        <TextInput {...comum} value={paraTela(t)} onChangeText={(x) => mudar(deTela(x) || undefined)} placeholder="dd/mm/aaaa" keyboardType="number-pad" maxLength={10} style={campo(foco, erro)} />
      ) : (
        (() => {
          const j = jeito(p.texto);
          return (
            <TextInput {...comum} value={t} onChangeText={(x) => mudar((j.tel ? mascaraTel(x) : x) || undefined)} placeholder={p.tipo === "numero" ? "0" : j.tel ? "(61) 90000-0000" : j.auto === "email" ? "nome@email.com" : "Sua resposta"}
              keyboardType={p.tipo === "numero" ? "decimal-pad" : j.teclado} autoCapitalize={j.cap} autoComplete={j.auto} autoCorrect={j.auto === "off"} multiline={p.tipo === "longa"} maxLength={p.tipo === "longa" ? 800 : 200}
              style={[campo(foco, erro), p.tipo === "longa" ? { minHeight: 96, paddingTop: 13, textAlignVertical: "top" } : null]} />
          );
        })()
      )}
    </View>
  );
}
