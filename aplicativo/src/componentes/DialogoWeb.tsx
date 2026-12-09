/**
 * Avisos e confirmações na versão do iPhone (app pela tela de início).
 * O Alert.alert do React Native não faz nada no navegador: botões como
 * "Cancelar escala", "Publicar mês" ou "Sair" não abriam a confirmação.
 * Aqui o Alert.alert é trocado, só na web, por uma janela no visual do app.
 * No Android/iOS nativos continua o aviso do sistema.
 */
import { useEffect, useState } from "react";
import { Alert, Modal, Platform, Pressable, Text, View, type AlertButton } from "react-native";
import { F, useTema } from "@/lib/tema";

type Pedido = { titulo: string; texto?: string; botoes: AlertButton[] };

let mostrar: ((p: Pedido) => void) | null = null;
const fila: Pedido[] = [];

if (Platform.OS === "web") {
  Alert.alert = (titulo: string, texto?: string, botoes?: AlertButton[]) => {
    const p = { titulo, texto, botoes: botoes?.length ? botoes : [{ text: "OK" }] };
    if (mostrar) mostrar(p); else fila.push(p);
  };
}

export function DialogoWeb() {
  const { c } = useTema();
  // fila de avisos: mostra um de cada vez
  const [lista, setLista] = useState<Pedido[]>(() => fila.splice(0));
  useEffect(() => {
    if (Platform.OS !== "web") return;
    mostrar = (p) => setLista((l) => [...l, p]);
    return () => { mostrar = null; };
  }, []);
  const atual = lista[0];
  if (Platform.OS !== "web" || !atual) return null;

  const escolher = (b: AlertButton) => { setLista((l) => l.slice(1)); setTimeout(() => b.onPress?.(), 0); };
  // o "cancelar" fica à esquerda (ou em cima, com 3 ou mais opções)
  const botoes = [...atual.botoes].sort((a, b) => (a.style === "cancel" ? -1 : 0) - (b.style === "cancel" ? -1 : 0));
  const empilhar = botoes.length > 2;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => { const c0 = atual.botoes.find((b) => b.style === "cancel"); if (c0) escolher(c0); }}>
      <View style={{ flex: 1, backgroundColor: "rgba(0,26,46,0.5)", alignItems: "center", justifyContent: "center", padding: 28 }}>
        <View style={{ width: "100%", maxWidth: 360, backgroundColor: c.sup, borderRadius: 22, padding: 22, gap: 10 }}>
          <Text style={{ fontFamily: F.negrito, fontSize: 17, lineHeight: 22, color: c.texto }}>{atual.titulo}</Text>
          {atual.texto ? <Text style={{ fontFamily: F.regular, fontSize: 14, lineHeight: 20, color: c.suave }}>{atual.texto}</Text> : null}
          <View style={{ flexDirection: empilhar ? "column" : "row", gap: 8, marginTop: 8 }}>
            {botoes.map((b, i) => {
              const principal = b.style !== "cancel" && (botoes.length === 1 || i === botoes.length - 1);
              const perigo = b.style === "destructive";
              return (
                <Pressable key={i} accessibilityRole="button" onPress={() => escolher(b)}
                  style={({ pressed }) => ({ flex: empilhar ? undefined : 1, height: 46, borderRadius: 999, alignItems: "center", justifyContent: "center", paddingHorizontal: 14,
                    backgroundColor: perigo ? "#C0392B" : principal ? "#00436F" : c.realce, opacity: pressed ? 0.85 : 1 })}>
                  <Text numberOfLines={2} style={{ fontFamily: F.negrito, fontSize: 14, lineHeight: 17, textAlign: "center", color: perigo || principal ? "#fff" : c.azul }}>{b.text ?? "OK"}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}
