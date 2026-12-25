/**
 * Divide um texto longo em páginas do tamanho exato da folha do Livro.
 * Mede cada parágrafo fora da tela (linha a linha, com onTextLayout) e
 * distribui as linhas pelas páginas; um parágrafo pode continuar na página
 * seguinte, como num livro impresso. Blocos (o versículo do topo, por
 * exemplo) entram inteiros.
 */
import { useMemo, useRef, type ReactNode } from "react";
import { Text, View, type TextStyle } from "react-native";

export type ItemPagina =
  | { tipo: "bloco"; chave: string; node: ReactNode; antes?: number }
  | { tipo: "texto"; chave: string; texto: string; estilo: TextStyle; antes?: number };

export type Pedaco =
  | { tipo: "bloco"; chave: string; node: ReactNode; antes: number }
  | { tipo: "texto"; chave: string; texto: string; estilo: TextStyle; antes: number; continua: boolean };

type Linha = { texto: string; altura: number };

export function Paginador({ largura, altura, itens, aoPaginar }: {
  largura: number; altura: number; itens: ItemPagina[];
  aoPaginar: (paginas: Pedaco[][]) => void;
}) {
  // medidas por "assinatura" (tamanho da folha + textos): mudou a letra ou a tela, mede de novo
  const medidas = useRef<Record<string, Record<string, number | Linha[]>>>({});
  const assinatura = useMemo(() => `${largura}x${altura}:${itens.map((i) => i.chave + (i.tipo === "texto" ? i.texto.length + ":" + i.estilo.fontSize + ":" + i.estilo.fontFamily : "")).join("|")}`, [largura, altura, itens]);

  const guardar = (chave: string, v: number | Linha[]) => {
    const m = (medidas.current[assinatura] ??= {});
    m[chave] = v;
    if (itens.every((i) => m[i.chave] !== undefined)) aoPaginar(paginar(itens, m, altura));
  };

  if (!largura || !altura) return null;
  return (
    <View key={assinatura} pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, width: largura, opacity: 0, zIndex: -1 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {itens.map((it) => it.tipo === "bloco" ? (
        <View key={it.chave} onLayout={(e) => guardar(it.chave, e.nativeEvent.layout.height)}>{it.node}</View>
      ) : (
        <Text key={it.chave} style={it.estilo}
          onTextLayout={(e) => guardar(it.chave, e.nativeEvent.lines.map((l) => ({ texto: l.text, altura: l.height })))}>
          {it.texto}
        </Text>
      ))}
    </View>
  );
}

function paginar(itens: ItemPagina[], m: Record<string, number | Linha[]>, alturaTotal: number): Pedaco[][] {
  const H = alturaTotal - 6; // folga para diferenças de arredondamento
  const paginas: Pedaco[][] = [];
  let pag: Pedaco[] = [];
  let usado = 0;
  const virar = () => { if (pag.length) paginas.push(pag); pag = []; usado = 0; };
  for (const it of itens) {
    const vao = () => (pag.length ? it.antes ?? 0 : 0);
    if (it.tipo === "bloco") {
      const h = m[it.chave] as number;
      if (pag.length && usado + vao() + h > H) virar();
      pag.push({ ...it, antes: vao() }); usado += vao() + h;
      continue;
    }
    const linhas = m[it.chave] as Linha[];
    let k = 0;
    while (k < linhas.length) {
      const antes = vao();
      let soma = 0; let n = 0;
      while (k + n < linhas.length && usado + antes + soma + linhas[k + n]!.altura <= H) { soma += linhas[k + n]!.altura; n++; }
      if (n === 0) { if (pag.length) { virar(); continue; } n = 1; soma = linhas[k]!.altura; }
      const texto = linhas.slice(k, k + n).map((l) => l.texto).join("");
      pag.push({ tipo: "texto", chave: `${it.chave}:${k}`, texto: (k > 0 ? texto.trimStart() : texto).trimEnd(), estilo: it.estilo, antes, continua: k > 0 });
      usado += antes + soma; k += n;
      if (k < linhas.length) virar();
    }
  }
  virar();
  return paginas.length ? paginas : [[]];
}

/** Mostra os pedaços de uma página. */
export function PaginaDeTexto({ pedacos }: { pedacos: Pedaco[] }) {
  return (
    <View>
      {pedacos.map((p) => p.tipo === "bloco"
        ? <View key={p.chave} style={{ marginTop: p.antes }}>{p.node}</View>
        : <Text key={p.chave} style={[p.estilo, { marginTop: p.antes }]}>{p.texto}</Text>)}
    </View>
  );
}
