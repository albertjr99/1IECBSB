/**
 * Mapa desenhado nas cores da igreja (sem Google): quadras, o Eixo e o
 * alfinete no templo. Aparece enquanto o mapa de verdade não é permitido.
 */
export function MapaDesenhado() {
  const quadras: [number, number, number, number][] = [];
  for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) {
    const x = 30 + i * 118 + (j % 2) * 18, y = 40 + j * 102;
    if (!(i === 3 && j === 1)) quadras.push([x, y, 92, 74]);
  }
  return (
    <svg viewBox="0 0 860 460" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full" aria-hidden>
      <rect width="860" height="460" fill="#F3F6F9" />
      <g fill="#DCE6EE">{quadras.map(([x, y, w, h], k) => <rect key={k} x={x} y={y} width={w} height={h} />)}</g>
      <g fill="none" stroke="#fff" strokeWidth="14" strokeLinecap="square">
        <path d="M0 132H860M0 336H860M266 0V460M620 0V460" />
      </g>
      {/* o Eixo, em curva como no Plano Piloto */}
      <path d="M-20 470C200 360 420 290 880 250" fill="none" stroke="#D9E6EF" strokeWidth="34" />
      <path d="M-20 470C200 360 420 290 880 250" fill="none" stroke="#fff" strokeWidth="3" strokeDasharray="14 12" />
      {/* o templo */}
      <g transform="translate(430 140)">
        <circle r="70" fill="#00436F" opacity=".08" className="mapa-pulso" />
        <circle r="38" fill="#00436F" opacity=".14" />
        <path d="M0 6c-14-16-24-27-24-40a24 24 0 0 1 48 0c0 13-10 24-24 40z" fill="#00436F" transform="translate(0 -6)" />
        <path d="M-2.5-50h5v8h8v5h-8v15h-5v-15h-8v-5h8z" fill="#CC2127" />
      </g>
    </svg>
  );
}
