/**
 * Secretaria → Visão geral: indicadores e análises da congregação, a partir
 * das fichas. Base: membros e congregados (afastados e transferidos à parte).
 */
import { useMemo } from "react";
import { Baby, Cake, CalendarClock, FileWarning, IdCard, Smartphone, UserPlus, Users } from "lucide-react";
import {
  ADMISSAO_ROTULO, ESCOLARIDADE_ROTULO, ESTADO_CIVIL_ROTULO, FAIXAS, MESES_CURTOS, OFICIO_ROTULO, VINCULO_ROTULO,
  faixaDe, idade, situacaoCertidoes, type Escolaridade, type EstadoCivil, type Oficio, type TipoAdmissao, type Vinculo,
} from "@/lib/secretaria";
import { BarrasH, CartaoGrafico, Colunas, Indicador, Piramide, Proporcao, type Item } from "./Graficos";
import type { Dados } from "./comum";

const contar = <K extends string>(l: (K | undefined | null)[]) => {
  const m = new Map<K, number>();
  for (const x of l) if (x) m.set(x, (m.get(x) ?? 0) + 1);
  return m;
};
const ordenar = (m: Map<string, number>, rotulo: (k: string) => string = (k) => k, max = 99): Item[] =>
  [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, max).map(([k, v]) => ({ rotulo: rotulo(k), valor: v }));

export function Visao({ dados, ir }: { dados: Dados; ir: (aba: "pessoas" | "aniversariantes" | "certidoes" | "calendario") => void }) {
  const hoje = dados.hoje;
  const ano = Number(hoje.slice(0, 4));
  const a = useMemo(() => {
    const comFicha = dados.pessoas.filter((p) => p.ficha);
    const base = comFicha.filter((p) => p.ficha!.vinculo === "membro" || p.ficha!.vinculo === "congregado");
    const idades = base.map((p) => idade(p.nascimento, hoje)).filter((x): x is number => x !== null);
    const piramide = FAIXAS.map((f) => ({
      rotulo: f.rotulo,
      m: base.filter((p) => p.ficha!.sexo === "M" && faixaDe(idade(p.nascimento, hoje)) === f.rotulo).length,
      f: base.filter((p) => p.ficha!.sexo === "F" && faixaDe(idade(p.nascimento, hoje)) === f.rotulo).length,
    }));
    const vinc = contar<Vinculo>(comFicha.map((p) => p.ficha!.vinculo));
    const anos = Array.from({ length: 15 }, (_, i) => ano - 14 + i);
    const adm = contar(base.map((p) => p.ficha!.admissao?.data.slice(0, 4)));
    const tempo = [
      { rotulo: "Menos de 1 ano", de: 0, ate: 0 }, { rotulo: "1 a 4 anos", de: 1, ate: 4 }, { rotulo: "5 a 9 anos", de: 5, ate: 9 },
      { rotulo: "10 a 19 anos", de: 10, ate: 19 }, { rotulo: "20 anos ou mais", de: 20, ate: 999 },
    ].map((t) => ({ rotulo: t.rotulo, valor: base.filter((p) => { const i = idade(p.ficha!.admissao?.data, hoje); return i !== null && i >= t.de && i <= t.ate; }).length }));
    // crianças da igreja (filhos nas fichas), para planejar as classes do infantil
    const vistos = new Set<string>();
    const criancas = base.flatMap((p) => p.ficha!.filhos).filter((f) => { const k = `${f.nome}|${f.nascimento}`; if (vistos.has(k)) return false; vistos.add(k); return true; })
      .map((f) => idade(f.nascimento, hoje)).filter((i): i is number => i !== null && i < 12);
    const turmas = [{ rotulo: "Berçário (0–2)", de: 0, ate: 2 }, { rotulo: "Maternal (3–5)", de: 3, ate: 5 }, { rotulo: "Primários (6–8)", de: 6, ate: 8 }, { rotulo: "Juniores (9–11)", de: 9, ate: 11 }]
      .map((t) => ({ rotulo: t.rotulo, valor: criancas.filter((i) => i >= t.de && i <= t.ate).length }));
    const infantil = dados.ministerios.filter((m) => m.exige).flatMap((m) => m.membros.map((x) => x.membroId));
    const certProblemas = [...new Set(infantil)].filter((id) => situacaoCertidoes(dados.certidoes, id, hoje).geral !== "valida").length;
    return {
      comFicha, base, idades, piramide, vinc, anos, adm, tempo, criancas: criancas.length, turmas, certProblemas,
      semFicha: dados.pessoas.filter((p) => !p.ficha && p.situacaoApp === "ativo").length,
      usamApp: base.filter((p) => p.usaApp).length,
      novos: base.filter((p) => p.ficha!.admissao?.data.startsWith(String(ano))).length,
      aniversariantesHoje: base.filter((p) => p.nascimento.slice(5, 10) === hoje.slice(5, 10)).length,
      aniversariantesMes: base.filter((p) => p.nascimento.slice(5, 7) === hoje.slice(5, 7)).length,
      porMes: MESES_CURTOS.map((m, i) => ({ rotulo: m, valor: base.filter((p) => Number(p.nascimento.slice(5, 7)) === i + 1).length })),
      civil: ordenar(contar<EstadoCivil>(base.map((p) => p.ficha!.estadoCivil)), (k) => ESTADO_CIVIL_ROTULO[k as EstadoCivil]),
      escolaridade: (Object.keys(ESCOLARIDADE_ROTULO) as Escolaridade[]).map((k) => ({ rotulo: ESCOLARIDADE_ROTULO[k], valor: base.filter((p) => p.ficha!.escolaridade === k).length })),
      tiposAdm: ordenar(contar<TipoAdmissao>(base.map((p) => p.ficha!.admissao?.tipo)), (k) => ADMISSAO_ROTULO[k as TipoAdmissao]),
      bairros: ordenar(contar(base.map((p) => p.ficha!.endereco.bairro)), undefined, 10),
      oficios: ordenar(contar<Oficio>(base.map((p) => (p.ficha!.oficio !== "membro" ? p.ficha!.oficio : undefined))), (k) => OFICIO_ROTULO[k as Oficio]),
      interesses: ordenar(contar(base.flatMap((p) => p.ficha!.interesses)), undefined, 10),
      areas: ordenar(contar(base.map((p) => p.ficha!.area)), undefined, 8),
    };
  }, [dados, hoje, ano]);

  const pendentes = dados.agenda.pedidos.filter((p) => p.situacao === "pendente").length;
  const media = a.idades.length ? Math.round(a.idades.reduce((x, y) => x + y, 0) / a.idades.length) : 0;
  const mediana = a.idades.length ? [...a.idades].sort((x, y) => x - y)[Math.floor(a.idades.length / 2)] : 0;
  const masc = a.base.filter((p) => p.ficha!.sexo === "M").length;
  const fem = a.base.length - masc;

  if (!a.comFicha.length) return null;

  return (
    <div className="grid gap-6">
      {/* o que pede atenção agora */}
      {(a.certProblemas > 0 || pendentes > 0 || a.aniversariantesHoje > 0 || a.semFicha > 0) && (
        <section className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {a.certProblemas > 0 && <Alerta Icone={FileWarning} forte onClick={() => ir("certidoes")} titulo={`${a.certProblemas} ${a.certProblemas === 1 ? "pessoa" : "pessoas"} do Infantil`} texto="com certidão vencida, vencendo ou faltando" />}
          {pendentes > 0 && <Alerta Icone={CalendarClock} onClick={() => ir("calendario")} titulo={`${pendentes} ${pendentes === 1 ? "pedido de data" : "pedidos de datas"}`} texto={`aguardando aprovação no calendário ${dados.agenda.ano}`} />}
          {a.aniversariantesHoje > 0 && <Alerta Icone={Cake} onClick={() => ir("aniversariantes")} titulo={`${a.aniversariantesHoje} ${a.aniversariantesHoje === 1 ? "aniversariante" : "aniversariantes"} hoje`} texto="mande os parabéns em um toque" />}
          {a.semFicha > 0 && <Alerta Icone={IdCard} onClick={() => ir("pessoas")} titulo={`${a.semFicha} ${a.semFicha === 1 ? "pessoa" : "pessoas"} sem ficha`} texto="usam o app, mas a ficha ainda não foi preenchida" />}
        </section>
      )}

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Indicador Icone={Users} rotulo="Membros e congregados" valor={a.base.length} detalhe={<>{a.vinc.get("membro") ?? 0} membros · {a.vinc.get("congregado") ?? 0} congregados</>} />
        <Indicador Icone={Cake} rotulo="Idade média" valor={`${media} anos`} detalhe={<>Metade tem até {mediana} anos</>} />
        <Indicador Icone={UserPlus} rotulo={`Novos em ${ano}`} valor={a.novos} detalhe="admitidos neste ano" />
        <Indicador Icone={Smartphone} rotulo="Usam o aplicativo" valor={`${a.base.length ? Math.round((a.usamApp / a.base.length) * 100) : 0}%`} detalhe={<>{a.usamApp} de {a.base.length} pessoas</>} />
      </section>

      <div className="grid gap-4 lg:grid-cols-[1.25fr_1fr]">
        <CartaoGrafico
          titulo="Pirâmide etária"
          sub="Idade de hoje, por sexo e faixa"
          tabela={{ colunas: ["Faixa", "Masculino", "Feminino", "Total"], linhas: a.piramide.map((x) => [`${x.rotulo} anos`, x.m, x.f, x.m + x.f]) }}
        >
          <Piramide faixas={a.piramide} />
        </CartaoGrafico>
        <div className="grid gap-4">
          <CartaoGrafico titulo="Sexo" sub="Membros e congregados" tabela={{ colunas: ["Sexo", "Pessoas"], linhas: [["Masculino", masc], ["Feminino", fem]] }}>
            <Proporcao partes={[{ rotulo: "Masculino", valor: masc, cor: "var(--sec-s1)" }, { rotulo: "Feminino", valor: fem, cor: "var(--sec-s2)" }]} />
          </CartaoGrafico>
          <CartaoGrafico titulo="Vínculo com a igreja" sub="Todas as fichas" tabela={{ colunas: ["Vínculo", "Pessoas"], linhas: (Object.keys(VINCULO_ROTULO) as Vinculo[]).map((k) => [VINCULO_ROTULO[k], a.vinc.get(k) ?? 0]) }}>
            <Proporcao partes={[
              { rotulo: "Membros", valor: a.vinc.get("membro") ?? 0, cor: "var(--sec-s1)" },
              { rotulo: "Congregados", valor: a.vinc.get("congregado") ?? 0, cor: "var(--sec-s2)" },
              { rotulo: "Afastados", valor: a.vinc.get("afastado") ?? 0, cor: "var(--sec-s3)" },
              { rotulo: "Transferidos", valor: (a.vinc.get("transferido") ?? 0) + (a.vinc.get("falecido") ?? 0), cor: "var(--sec-s4)" },
            ]} />
          </CartaoGrafico>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <CartaoGrafico titulo="Aniversariantes por mês" sub={`${a.aniversariantesMes} neste mês`} tabela={{ colunas: ["Mês", "Pessoas"], linhas: a.porMes.map((x) => [x.rotulo, x.valor]) }} acao={<button onClick={() => ir("aniversariantes")} className="ef-btn ef-btn-fantasma !h-8 !px-2 !text-[10.5px]">Ver lista</button>}>
          <Colunas itens={a.porMes} destaque={MESES_CURTOS[Number(hoje.slice(5, 7)) - 1]} />
        </CartaoGrafico>
        <CartaoGrafico titulo="Admissões por ano" sub="Últimos 15 anos" tabela={{ colunas: ["Ano", "Admissões"], linhas: a.anos.map((x) => [String(x), a.adm.get(String(x)) ?? 0]) }}>
          <Colunas itens={a.anos.map((x) => ({ rotulo: String(x).slice(2), valor: a.adm.get(String(x)) ?? 0, dica: `${x}: ${a.adm.get(String(x)) ?? 0}` }))} destaque={String(ano).slice(2)} />
        </CartaoGrafico>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <CartaoGrafico titulo="Crianças da igreja" sub={`${a.criancas} filhos com menos de 12 anos, pelas fichas`} tabela={{ colunas: ["Turma", "Crianças"], linhas: a.turmas.map((x) => [x.rotulo, x.valor]) }} acao={<Baby size={16} className="text-p-suave" />}>
          <BarrasH itens={a.turmas} />
        </CartaoGrafico>
        <CartaoGrafico titulo="Tempo de igreja" sub="Desde a admissão" tabela={{ colunas: ["Tempo", "Pessoas"], linhas: a.tempo.map((x) => [x.rotulo, x.valor]) }}>
          <BarrasH itens={a.tempo} />
        </CartaoGrafico>
        <CartaoGrafico titulo="Forma de admissão" tabela={{ colunas: ["Forma", "Pessoas"], linhas: a.tiposAdm.map((x) => [x.rotulo, x.valor]) }}>
          <BarrasH itens={a.tiposAdm} />
        </CartaoGrafico>
        <CartaoGrafico titulo="Estado civil" tabela={{ colunas: ["Estado civil", "Pessoas"], linhas: a.civil.map((x) => [x.rotulo, x.valor]) }}>
          <BarrasH itens={a.civil} />
        </CartaoGrafico>
        <CartaoGrafico titulo="Escolaridade" tabela={{ colunas: ["Escolaridade", "Pessoas"], linhas: a.escolaridade.map((x) => [x.rotulo, x.valor]) }}>
          <BarrasH itens={a.escolaridade} />
        </CartaoGrafico>
        <CartaoGrafico titulo="Onde moram" sub="Bairros e cidades com mais pessoas" tabela={{ colunas: ["Bairro", "Pessoas"], linhas: a.bairros.map((x) => [x.rotulo, x.valor]) }}>
          <BarrasH itens={a.bairros} />
        </CartaoGrafico>
        <CartaoGrafico titulo="Áreas de interesse" sub="Para convidar para os ministérios" tabela={{ colunas: ["Área", "Pessoas"], linhas: a.interesses.map((x) => [x.rotulo, x.valor]) }}>
          <BarrasH itens={a.interesses} total={a.base.length} />
        </CartaoGrafico>
        <CartaoGrafico titulo="Ofícios eclesiásticos" sub="Diáconos, presbíteros e outros" tabela={{ colunas: ["Ofício", "Pessoas"], linhas: a.oficios.map((x) => [x.rotulo, x.valor]) }}>
          <BarrasH itens={a.oficios} />
        </CartaoGrafico>
        <CartaoGrafico titulo="Área profissional" tabela={{ colunas: ["Área", "Pessoas"], linhas: a.areas.map((x) => [x.rotulo, x.valor]) }}>
          <BarrasH itens={a.areas} />
        </CartaoGrafico>
      </div>
      <p className="text-[12px] text-p-suave">Base dos gráficos: {a.base.length} membros e congregados com ficha. Afastados, transferidos e quem ainda não tem ficha ficam de fora.</p>
    </div>
  );
}

function Alerta({ Icone, titulo, texto, onClick, forte }: { Icone: React.ComponentType<{ size?: number; className?: string }>; titulo: string; texto: string; onClick: () => void; forte?: boolean }) {
  return (
    <button onClick={onClick} className="ef-peca group flex items-center gap-3 px-4 py-3 text-left transition hover:-translate-y-px">
      <span className={forte ? "grid size-9 shrink-0 place-items-center bg-destaque text-white" : "grid size-9 shrink-0 place-items-center bg-p-realce text-p-acento"}><Icone size={17} /></span>
      <span className="min-w-0">
        <span className="block text-[14px] font-bold text-p-texto">{titulo}</span>
        <span className="block text-[12.5px] text-p-suave">{texto}</span>
      </span>
    </button>
  );
}
