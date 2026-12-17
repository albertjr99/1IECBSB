/** Peças visuais do app — identidade da 1ª IEC Brasília. */
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import type { ReactNode } from "react";
import { ActivityIndicator, Image, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SvgXml } from "react-native-svg";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { KeyboardAwareScrollView, KeyboardToolbar } from "react-native-keyboard-controller";
import { CRUZ, HORIZONTAL, HORIZONTAL_NEGATIVO, SIMBOLO, SIMBOLO_NEGATIVO } from "@/lib/marca";
import { AZUL, F, RAIO, RAIO_CAMPO, VERMELHO, useTema } from "@/lib/tema";
import { iniciais } from "@/lib/util";

export function T({ children, style, s = 15, f = F.regular, cor, linhas, centro, selecionavel }: { children: ReactNode; style?: StyleProp<TextStyle>; s?: number; f?: string; cor?: string; linhas?: number; centro?: boolean; selecionavel?: boolean }) {
  const { c } = useTema();
  return <Text selectable={selecionavel} numberOfLines={linhas} style={[{ fontFamily: f, fontSize: s, color: cor ?? c.texto, lineHeight: Math.round(s * 1.45), textAlign: centro ? "center" : undefined }, style]}>{children}</Text>;
}

/** Sobretítulo com a cruz vermelha da marca. */
export function Sobre({ children, cor, style }: { children: ReactNode; cor?: string; style?: StyleProp<ViewStyle> }) {
  const { c } = useTema();
  return (
    <View style={[{ flexDirection: "row", alignItems: "center", gap: 8 }, style]}>
      <SvgXml xml={CRUZ} width={7} height={13} />
      <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 2.3, textTransform: "uppercase", color: cor ?? c.azul }}>{children}</Text>
    </View>
  );
}

export function Titulo({ children, s = 24, style }: { children: ReactNode; s?: number; style?: StyleProp<TextStyle> }) {
  const { c } = useTema();
  return <Text style={[{ fontFamily: F.negrito, fontSize: s, lineHeight: Math.round(s * 1.18), letterSpacing: -0.4, color: c.escuro ? c.texto : AZUL }, style]}>{children}</Text>;
}

export function Cartao({ children, style, filete, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; filete?: boolean; onPress?: () => void }) {
  const { c } = useTema();
  const base: StyleProp<ViewStyle> = [
    // claro: sem contorno, sombra macia em camadas; escuro: contorno fino (sombra não aparece)
    { backgroundColor: c.sup, borderWidth: c.escuro ? StyleSheet.hairlineWidth * 2 : 0, borderColor: c.borda, borderRadius: RAIO, shadowColor: "#002A47", shadowOpacity: c.escuro ? 0 : 0.07, shadowRadius: 24, shadowOffset: { width: 0, height: 10 }, elevation: c.escuro ? 0 : 2 },
    filete && { borderLeftWidth: 4, borderLeftColor: c.escuro ? c.azul : AZUL },
    style,
  ];
  if (!onPress) return <View style={base}>{children}</View>;
  return <Pressable accessibilityRole="button" onPress={() => { Haptics.selectionAsync().catch(() => {}); onPress(); }} style={({ pressed }) => [base, pressed && { opacity: 0.92, transform: [{ scale: 0.985 }] }]}>{children}</Pressable>;
}

export function Botao({ children, onPress, tipo = "pri", carregando, desativado, icone, style }: { children: ReactNode; onPress?: () => void; tipo?: "pri" | "sec" | "fantasma" | "perigo" | "branco"; carregando?: boolean; desativado?: boolean; icone?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c } = useTema();
  const fundo = { pri: AZUL, sec: "transparent", fantasma: "transparent", perigo: "transparent", branco: "#FFFFFF" }[tipo];
  const cor = { pri: "#FFFFFF", sec: c.escuro ? c.texto : AZUL, fantasma: c.suave, perigo: VERMELHO, branco: AZUL }[tipo];
  const borda = { pri: AZUL, sec: c.escuro ? c.azul : AZUL, fantasma: "transparent", perigo: VERMELHO, branco: "#FFFFFF" }[tipo];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!(desativado || carregando), busy: !!carregando }}
      disabled={desativado || carregando}
      onPress={() => { Haptics.selectionAsync().catch(() => {}); onPress?.(); }}
      style={({ pressed }) => [{ height: 52, paddingHorizontal: 22, borderRadius: 999, backgroundColor: fundo, borderWidth: 1.5, borderColor: borda, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, opacity: desativado ? 0.45 : pressed ? 0.9 : 1, transform: [{ scale: pressed ? 0.98 : 1 }], ...(tipo === "pri" && !desativado ? { shadowColor: AZUL, shadowOpacity: 0.22, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 3 } : {}) }, style]}
    >
      {carregando ? <ActivityIndicator color={cor} /> : icone}
      <Text style={{ fontFamily: F.negrito, fontSize: 13, letterSpacing: 1.2, textTransform: "uppercase", color: cor }}>{children}</Text>
    </Pressable>
  );
}

export function Campo({ rotulo, dica, style, ...p }: TextInputProps & { rotulo: string; dica?: string }) {
  const { c } = useTema();
  return (
    <View style={[{ gap: 6 }, style as StyleProp<ViewStyle>]}>
      <Text style={{ fontFamily: F.semi, fontSize: 13, color: c.suave }}>{rotulo}</Text>
      <TextInput
        placeholderTextColor={c.suave + "99"}
        {...p}
        style={{ height: p.multiline ? 110 : 52, paddingHorizontal: 14, paddingTop: p.multiline ? 12 : 0, fontFamily: F.medio, fontSize: 16, color: c.texto, backgroundColor: c.sup, borderWidth: 1, borderColor: c.borda, borderRadius: RAIO_CAMPO, textAlignVertical: p.multiline ? "top" : "center" }}
      />
      {dica ? <Text style={{ fontFamily: F.regular, fontSize: 12, color: c.suave }}>{dica}</Text> : null}
    </View>
  );
}

export function Logo({ tipo = "horizontal", negativo, largura = 220 }: { tipo?: "horizontal" | "simbolo"; negativo?: boolean; largura?: number }) {
  const xml = tipo === "simbolo" ? (negativo ? SIMBOLO_NEGATIVO : SIMBOLO) : negativo ? HORIZONTAL_NEGATIVO : HORIZONTAL;
  const prop = tipo === "simbolo" ? 169 / 295 : 0.27;
  return <SvgXml xml={xml} width={largura} height={largura * prop} />;
}

export function Avatar({ nome, foto, tam = 44 }: { nome: string; foto?: string; tam?: number }) {
  // avatares são redondos (o manual permite círculos para avatares e ícones)
  if (foto) return <Image source={{ uri: foto }} style={{ width: tam, height: tam, borderRadius: tam / 2 }} />;
  return (
    <View style={{ width: tam, height: tam, borderRadius: tam / 2, backgroundColor: AZUL, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ fontFamily: F.negrito, color: "#fff", fontSize: tam * 0.36 }}>{iniciais(nome)}</Text>
    </View>
  );
}

export function Carregando({ texto }: { texto?: string }) {
  const { c } = useTema();
  return (
    <View style={{ paddingVertical: 60, alignItems: "center", gap: 12 }}>
      <ActivityIndicator color={c.azul} />
      {texto ? <T cor={c.suave} s={13}>{texto}</T> : null}
    </View>
  );
}

export function Aviso({ texto, acao, rotulo = "Tentar de novo" }: { texto: string; acao?: () => void; rotulo?: string }) {
  const { c } = useTema();
  return (
    <View style={{ paddingVertical: 40, paddingHorizontal: 24, alignItems: "center", gap: 16 }}>
      <T cor={c.suave} centro>{texto}</T>
      {acao ? <Botao tipo="sec" onPress={acao}>{rotulo}</Botao> : null}
    </View>
  );
}

/** Barra acima do teclado (anterior, próximo, pronto), nas cores do manual. */
const BARRA_TECLADO = {
  light: { primary: AZUL, disabled: "#B5C4D0", background: "#F3F6F9", ripple: "#D9E6EF" },
  dark: { primary: "#8FB6D3", disabled: "#4A5D70", background: "#121C26", ripple: "#22313F" },
};

/** Tela rolável com margem segura, puxar para atualizar e cabeçalho opcional. */
export function Tela({ children, titulo, voltar, direita, atualizar, atualizando, semRolagem, fundo, conteudoStyle, formulario }: { children: ReactNode; titulo?: string; voltar?: boolean; direita?: ReactNode; atualizar?: () => void; atualizando?: boolean; semRolagem?: boolean; fundo?: string; conteudoStyle?: StyleProp<ViewStyle>; formulario?: boolean }) {
  const { c } = useTema();
  const ins = useSafeAreaInsets();
  const cab = titulo !== undefined || voltar;
  return (
    <View style={{ flex: 1, backgroundColor: fundo ?? c.fundo }}>
      {cab ? (
        <View style={{ paddingTop: ins.top + 8, paddingBottom: 8, paddingHorizontal: 14, backgroundColor: fundo ?? c.fundo, flexDirection: "row", alignItems: "center", gap: 10 }}>
          {voltar ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Voltar" hitSlop={10} onPress={() => { Haptics.selectionAsync().catch(() => {}); if (router.canGoBack()) router.back(); else router.replace("/"); }}
              style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? c.realce : c.sup, borderWidth: c.escuro ? 1 : 0, borderColor: c.borda, shadowColor: "#002A47", shadowOpacity: c.escuro ? 0 : 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: c.escuro ? 0 : 2 })}>
              <ChevronLeft size={22} color={c.azul} strokeWidth={2.2} />
            </Pressable>
          ) : <View style={{ width: 4 }} />}
          <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.negrito, fontSize: 18, letterSpacing: -0.2, color: c.escuro ? c.texto : AZUL }}>{titulo}</Text>
          {direita}
        </View>
      ) : null}
      {semRolagem ? (
        <View style={[{ flex: 1, paddingTop: cab ? 0 : ins.top }, conteudoStyle]}>{children}</View>
      ) : (
        <KeyboardAwareScrollView
          bottomOffset={formulario ? 96 : 40}
          keyboardDismissMode="interactive"
          contentContainerStyle={[{ paddingTop: cab ? 10 : ins.top + 14, paddingBottom: 120, paddingHorizontal: 18, gap: 16 }, conteudoStyle]}
          refreshControl={atualizar ? <RefreshControl refreshing={!!atualizando} onRefresh={atualizar} tintColor={c.azul} colors={[AZUL]} /> : undefined}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </KeyboardAwareScrollView>
      )}
      {formulario && Platform.OS !== "web" ? (
        <KeyboardToolbar theme={BARRA_TECLADO}>
          <KeyboardToolbar.Prev />
          <KeyboardToolbar.Next />
          <KeyboardToolbar.Done text="Pronto" />
        </KeyboardToolbar>
      ) : null}
    </View>
  );
}

/** Texto com **negrito** e *itálico* (mesma marcação do boletim). */
export function Marcado({ texto, style, s = 15 }: { texto: string; style?: StyleProp<TextStyle>; s?: number }) {
  const { c } = useTema();
  const partes = texto.split(/(\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|\*[^*\n]+\*)/g);
  return (
    <Text style={[{ fontFamily: F.regular, fontSize: s, lineHeight: Math.round(s * 1.6), color: c.texto }, style]}>
      {partes.map((p, i) => {
        if (p.startsWith("***") && p.endsWith("***") && p.length > 6) return <Text key={i} style={{ fontFamily: "Montserrat_700Bold_Italic" }}>{p.slice(3, -3)}</Text>;
        if (p.startsWith("**") && p.endsWith("**") && p.length > 4) return <Text key={i} style={{ fontFamily: F.negrito }}>{p.slice(2, -2)}</Text>;
        if (p.startsWith("*") && p.endsWith("*") && p.length > 2) return <Text key={i} style={{ fontFamily: "Montserrat_400Regular_Italic" }}>{p.slice(1, -1)}</Text>;
        return p;
      })}
    </Text>
  );
}

/** Linha fina entre itens de lista (recuada, alinhada ao texto). */
export function Separador() {
  const { c } = useTema();
  return <View style={{ height: StyleSheet.hairlineWidth * 2, marginLeft: 70, backgroundColor: c.escuro ? c.borda : "#E8EFF5" }} />;
}


/** Linha de menu (ícone em círculo, texto, seta). */
export function Linha({ icone, titulo, sub, onPress, direita, perigo }: { icone?: ReactNode; titulo: string; sub?: string; onPress?: () => void; direita?: ReactNode; perigo?: boolean }) {
  return <ItemLista primeiro esquerda={icone ? <IconeCirculo tam={40} fundo={perigo ? "#FBEAEA" : undefined}>{icone}</IconeCirculo> : undefined} titulo={titulo} sub={sub} onPress={onPress} direita={direita} perigo={perigo} />;
}

/** Ícone dentro de um círculo suave (padrão de listas e avisos). */
export function IconeCirculo({ children, tam = 44, cor, fundo }: { children: ReactNode; tam?: number; cor?: string; fundo?: string }) {
  const { c } = useTema();
  return <View style={{ width: tam, height: tam, borderRadius: tam / 2, backgroundColor: fundo ?? c.realce, alignItems: "center", justifyContent: "center", borderWidth: cor ? 0 : 0 }}>{children}</View>;
}

/** Cabeçalho de seção: sobretítulo da marca + ação clara à direita (botão em pílula). */
export function Secao({ titulo, acao, children, style }: { titulo: string; acao?: { rotulo: string; icone?: ReactNode; onPress: () => void }; children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c } = useTema();
  return (
    <View style={[{ gap: 12 }, style]}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 36 }}>
        <Sobre>{titulo}</Sobre>
        {acao ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={acao.rotulo}
            hitSlop={8}
            onPress={() => { Haptics.selectionAsync().catch(() => {}); acao.onPress(); }}
            style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 6, height: 36, paddingHorizontal: 14, borderRadius: 18, backgroundColor: pressed ? c.borda : c.realce })}
          >
            {acao.icone}
            <Text style={{ fontFamily: F.negrito, fontSize: 13.5, color: c.azul }}>{acao.rotulo}</Text>
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
}

/** Estado vazio acolhedor: ícone em círculo, título, explicação e (se houver) um botão. */
export function Vazio({ icone, titulo, texto, acao }: { icone: ReactNode; titulo: string; texto?: string; acao?: { rotulo: string; icone?: ReactNode; onPress: () => void } }) {
  const { c } = useTema();
  return (
    <Cartao style={{ paddingVertical: 26, paddingHorizontal: 22, alignItems: "center", gap: 10 }}>
      <IconeCirculo tam={60}>{icone}</IconeCirculo>
      <T f={F.negrito} s={16.5} centro>{titulo}</T>
      {texto ? <T s={14} cor={c.suave} centro style={{ maxWidth: 320 }}>{texto}</T> : null}
      {acao ? <Botao tipo="sec" icone={acao.icone} onPress={acao.onPress} style={{ marginTop: 6, alignSelf: "stretch" }}>{acao.rotulo}</Botao> : null}
    </Cartao>
  );
}

/** Item de lista confortável: elemento à esquerda, título e linha de apoio, e seta. */
export function ItemLista({ esquerda, titulo, sub, direita, onPress, perigo, primeiro }: { esquerda?: ReactNode; titulo: string; sub?: string; direita?: ReactNode; onPress?: () => void; perigo?: boolean; primeiro?: boolean }) {
  const { c } = useTema();
  const corpo = (pressed: boolean) => (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, minHeight: 64, paddingVertical: 10, backgroundColor: pressed ? c.realce : "transparent" }}>
      {esquerda}
      <View style={{ flex: 1, gap: 2, paddingVertical: 2 }}>
        <Text numberOfLines={2} style={{ fontFamily: F.semi, fontSize: 15.5, lineHeight: 21, color: perigo ? VERMELHO : c.texto }}>{titulo}</Text>
        {sub ? <Text numberOfLines={2} style={{ fontFamily: F.regular, fontSize: 13, lineHeight: 18, color: c.suave }}>{sub}</Text> : null}
      </View>
      {direita ?? (onPress ? <ChevronRight size={18} color={c.suave} /> : null)}
    </View>
  );
  return (
    <View style={{ borderTopWidth: primeiro ? 0 : StyleSheet.hairlineWidth * 2, borderTopColor: c.escuro ? c.borda : "#E8EFF5", marginLeft: primeiro ? 0 : 0 }}>
      {onPress ? <Pressable accessibilityRole="button" accessibilityLabel={sub ? `${titulo}. ${sub}` : titulo} onPress={onPress}>{({ pressed }) => corpo(pressed)}</Pressable> : corpo(false)}
    </View>
  );
}
