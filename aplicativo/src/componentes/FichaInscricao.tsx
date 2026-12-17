/**
 * Ficha de inscrição de um evento (congressos, retiros…), no lugar dos
 * formulários de fora: resposta curta, parágrafo, opções, sim ou não, data,
 * número e termo de aceite.
 */
import { Check } from "lucide-react-native";
import { Pressable, Text, TextInput, View } from "react-native";
import { M } from "@/componentes/escalas/Pecas";
import type { PerguntaInscricao } from "@/lib/eventos";
import { F } from "@/lib/tema";

const campo = () => ({ minHeight: 46, paddingHorizontal: 14, borderRadius: 14, backgroundColor: M.nevoa, fontFamily: F.regular, fontSize: 15, color: M.grafite }) as const;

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

export function CampoFicha({ p, valor, mudar }: { p: PerguntaInscricao; valor: string | string[] | undefined; mudar: (v: string | string[] | undefined) => void }) {
  const t = typeof valor === "string" ? valor : "";
  const lista = Array.isArray(valor) ? valor : [];
  if (p.tipo === "aceite") {
    const on = t === "Sim";
    return (
      <Pressable onPress={() => mudar(on ? undefined : "Sim")} accessibilityRole="checkbox" accessibilityState={{ checked: on }} style={{ flexDirection: "row", gap: 12, alignItems: "flex-start", paddingVertical: 4 }}>
        <View style={{ width: 24, height: 24, borderRadius: 7, marginTop: 1, alignItems: "center", justifyContent: "center", backgroundColor: on ? M.acao : "transparent", borderWidth: on ? 0 : 2, borderColor: M.passado }}>
          {on ? <Check size={15} color="#fff" strokeWidth={3} /> : null}
        </View>
        <Text style={{ flex: 1, fontFamily: F.regular, fontSize: 14, lineHeight: 20, color: M.grafite }}>{p.texto}{p.obrigatoria ? <Text style={{ color: M.cruz }}> *</Text> : null}</Text>
      </Pressable>
    );
  }
  return (
    <View style={{ gap: 8 }}>
      <Text style={{ fontFamily: F.negrito, fontSize: 14, color: M.grafite }}>{p.texto}{p.obrigatoria ? <Text style={{ color: M.cruz }}> *</Text> : null}</Text>
      {p.ajuda ? <Text style={{ fontFamily: F.regular, fontSize: 12.5, lineHeight: 17, color: M.medio, marginTop: -4 }}>{p.ajuda}</Text> : null}
      {p.tipo === "escolha" || p.tipo === "simnao" ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {(p.tipo === "simnao" ? ["Sim", "Não"] : p.opcoes ?? []).map((o) => <Chip key={o} rot={o} on={t === o} onPress={() => mudar(t === o ? undefined : o)} />)}
        </View>
      ) : p.tipo === "varias" ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {(p.opcoes ?? []).map((o) => <Chip key={o} multi rot={o} on={lista.includes(o)} onPress={() => mudar(lista.includes(o) ? lista.filter((x) => x !== o) : [...lista, o])} />)}
        </View>
      ) : p.tipo === "data" ? (
        <TextInput value={paraTela(t)} onChangeText={(x) => mudar(deTela(x) || undefined)} placeholder="dd/mm/aaaa" placeholderTextColor={M.medio} keyboardType="number-pad" maxLength={10} style={campo()} />
      ) : (
        <TextInput value={t} onChangeText={(x) => mudar(x || undefined)} placeholder={p.tipo === "numero" ? "0" : "Sua resposta"} placeholderTextColor={M.medio}
          keyboardType={p.tipo === "numero" ? "decimal-pad" : "default"} multiline={p.tipo === "longa"} maxLength={p.tipo === "longa" ? 800 : 200}
          style={[campo(), p.tipo === "longa" ? { minHeight: 90, paddingTop: 12, textAlignVertical: "top" } : null]} />
      )}
    </View>
  );
}
