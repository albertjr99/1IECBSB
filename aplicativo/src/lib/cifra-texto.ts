/**
 * Limpa a cifra colada: tira os caracteres invisíveis (o Cifra Club põe
 * espaços de largura zero) e, se o texto veio codificado como endereço
 * (%20, %0A…, o que alguns apps fazem ao copiar), decodifica.
 * Igual a src/lib/cifra-texto.ts (site).
 */
export function limparCifra(t: string) {
  const invisiveis = /[\u200B-\u200D\u2060\uFEFF]/g;
  let s = t.replace(invisiveis, "");
  const codigos = (s.match(/%[0-9A-Fa-f]{2}/g) ?? []).length;
  if (codigos >= 8 && codigos * 3 > s.length * 0.15) {
    try { s = decodeURIComponent(s).replace(invisiveis, ""); } catch { /* não era codificado de verdade */ }
  }
  return s;
}
