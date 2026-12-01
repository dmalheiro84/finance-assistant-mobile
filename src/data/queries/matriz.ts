import { query } from '../db';

// Queries da Matriz (v2) — grelha rubrica × mês de despesa pessoal, sem
// imobiliário (Philosophy B — especificação v2 §5.4, §7.2). Esta é uma
// semântica NOVA da v2, sem equivalente direto em app/core/db.py: o
// desktop não tem mediana por linha nem classificação de anomalia por
// homólogo — são regras de cálculo definidas na própria especificação
// v2 (§7.2), não uma função a replicar do desktop. O filtro de âmbito
// (despesa pessoal, sem imobiliário) é o mesmo de get_advanced_kpis.
//
// Mediana por linha: calculada só sobre os meses "com dados" do ano —
// meses que já passaram nesse ano segundo a base (1..mesesComDados),
// nunca meses futuros ainda sem transações, que inflacionariam a
// mediana para baixo. Um mês dentro desse intervalo mas sem transações
// nessa rubrica conta como 0 (é informação real: a rubrica não teve
// despesa nesse mês), não como "sem dados".

export interface MatrizRubrica {
  grupo: string;
  rubrica: string;
  /** 12 posições, índice 0 = Janeiro. */
  valores: number[];
}

export interface MatrizAno {
  ano: number;
  /** Último mês do ano com alguma transação na base — define o intervalo usado na mediana. */
  mesesComDados: number;
  rubricas: MatrizRubrica[];
}

/** Despesa pessoal (sem imobiliário, sem poupança/controlo) por grupo × rubrica × mês, para o ano indicado. */
export function getMatrizAno(ano: number): MatrizAno {
  const rows = query<{
    grupo_principal: string | null;
    categoria_normalizada: string | null;
    mes: number;
    total: number | null;
  }>(
    `
    SELECT grupo_principal, categoria_normalizada, mes, SUM(montante) AS total
    FROM transactions
    WHERE ano = ? AND tipo = 'Despesa' AND is_poupanca = 0 AND is_controlo = 0 AND is_imobiliario = 0
    GROUP BY grupo_principal, categoria_normalizada, mes
    `,
    [ano],
  );

  let mesesComDados = 0;
  const mapa = new Map<string, MatrizRubrica>();
  for (const row of rows) {
    if (!row.categoria_normalizada || !row.grupo_principal) continue;
    mesesComDados = Math.max(mesesComDados, row.mes);
    const chave = `${row.grupo_principal}||${row.categoria_normalizada}`;
    let entrada = mapa.get(chave);
    if (!entrada) {
      entrada = { grupo: row.grupo_principal, rubrica: row.categoria_normalizada, valores: new Array(12).fill(0) };
      mapa.set(chave, entrada);
    }
    entrada.valores[row.mes - 1] = row.total ?? 0;
  }

  return { ano, mesesComDados, rubricas: Array.from(mapa.values()) };
}

export interface LinhaGrupo {
  grupo: string;
  /** Soma das rubricas do grupo, mês a mês. */
  valores: number[];
  rubricas: MatrizRubrica[];
}

/** Agrupa as rubricas por grupo principal, somando os valores mês a mês — para a linha colapsada de cada grupo na Matriz. */
export function agruparPorGrupo(ma: MatrizAno): LinhaGrupo[] {
  const mapa = new Map<string, LinhaGrupo>();
  for (const r of ma.rubricas) {
    let g = mapa.get(r.grupo);
    if (!g) {
      g = { grupo: r.grupo, valores: new Array(12).fill(0), rubricas: [] };
      mapa.set(r.grupo, g);
    }
    g.rubricas.push(r);
    for (let i = 0; i < 12; i++) g.valores[i] = (g.valores[i] ?? 0) + (r.valores[i] ?? 0);
  }
  return Array.from(mapa.values()).sort(
    (a, b) => b.valores.reduce((s, v) => s + v, 0) - a.valores.reduce((s, v) => s + v, 0),
  );
}


export function mediana(valores: number[]): number {
  if (valores.length === 0) return 0;
  const ordenado = [...valores].sort((a, b) => a - b);
  const meio = Math.floor(ordenado.length / 2);
  return ordenado.length % 2 === 0 ? (ordenado[meio - 1]! + ordenado[meio]!) / 2 : ordenado[meio]!;
}

/** (valor − mediana) / mediana × 100. Mediana zero ⇒ null (célula neutra — especificação v2 §7.2). */
export function desvioMediana(valor: number, med: number): number | null {
  if (med === 0) return null;
  return ((valor - med) / med) * 100;
}

/** (valor − anterior) / anterior × 100. Anterior zero/ausente ⇒ null (mostra travessão). */
export function variacaoPct(valor: number, anterior: number | null): number | null {
  if (anterior === null || anterior === 0) return null;
  return ((valor - anterior) / anterior) * 100;
}

export interface DesvioRubrica {
  grupo: string;
  rubrica: string;
  mes: number;
  valor: number;
  mediana: number;
  /** null quando a mediana da linha é 0 (célula neutra). */
  desvioPct: number | null;
  /** null quando não há ano anterior ou o valor homólogo é 0. */
  homologoPct: number | null;
  valorHomologo: number | null;
}

/**
 * Desvio face à mediana e homólogo de uma rubrica/grupo (já agregados em
 * memória), para um mês — função pura, sem acesso à base. Partilhada
 * por getDesviosMes e getAnomaliasAno para não repetir getMatrizAno.
 */
function desvioDaLinha(
  linha: MatrizRubrica,
  mesesComDados: number,
  anteriorPorChave: Map<string, MatrizRubrica>,
  mes: number,
): DesvioRubrica {
  const med = mediana(linha.valores.slice(0, mesesComDados));
  const valor = linha.valores[mes - 1] ?? 0;
  const desvioPct = desvioMediana(valor, med);

  const linhaAnterior = anteriorPorChave.get(`${linha.grupo}||${linha.rubrica}`);
  const valorHomologo = linhaAnterior ? linhaAnterior.valores[mes - 1] ?? null : null;
  const homologoPct = variacaoPct(valor, valorHomologo);

  return { grupo: linha.grupo, rubrica: linha.rubrica, mes, valor, mediana: med, desvioPct, homologoPct, valorHomologo };
}

/**
 * Desvio face à mediana da própria linha (calculada sobre os meses com
 * dados do ano) e homólogo, para cada rubrica, no mês indicado. Base
 * partilhada pela Matriz (Fase B), Alertas (Fase C) e pelos "três
 * maiores desvios" do Resumo.
 */
export function getDesviosMes(ano: number, mes: number): DesvioRubrica[] {
  const atual = getMatrizAno(ano);
  const anterior = getMatrizAno(ano - 1);
  const anteriorPorChave = new Map(anterior.rubricas.map((r) => [`${r.grupo}||${r.rubrica}`, r]));
  return atual.rubricas.map((r) => desvioDaLinha(r, atual.mesesComDados, anteriorPorChave, mes));
}

export type ClassificacaoAnomalia = 'por_rever' | 'sazonalidade';

export interface Anomalia extends DesvioRubrica {
  classificacao: ClassificacaoAnomalia;
}

/**
 * Réplica da regra do §7.2: anomalia = |desvio vs mediana| > threshold.
 * Sub-classificada em "sazonalidade" quando o homólogo está dentro do
 * limiar (o ano passado teve o mesmo padrão nesse mês), senão "por
 * rever". `threshold` vem de anomaly_threshold_pct em finance_config.json.
 */
export function classificarAnomalias(desvios: DesvioRubrica[], thresholdPct: number): Anomalia[] {
  return desvios
    .filter((d): d is DesvioRubrica & { desvioPct: number } => d.desvioPct !== null && Math.abs(d.desvioPct) > thresholdPct)
    .map((d) => ({
      ...d,
      classificacao:
        d.homologoPct !== null && Math.abs(d.homologoPct) <= thresholdPct
          ? ('sazonalidade' as const)
          : ('por_rever' as const),
    }))
    .sort((a, b) => Math.abs(b.desvioPct!) - Math.abs(a.desvioPct!));
}

/**
 * Frase que concilia o desvio face à mediana com o homólogo —
 * output analítico do ecrã Detalhe (§5.5). Desvio alto mas homólogo
 * dentro do limiar ⇒ sazonalidade, e a frase tem de o dizer.
 */
export function fraseConciliacao(
  desvioPct: number | null,
  homologoPct: number | null,
  mesLabel: string,
  thresholdPct: number,
): string {
  if (desvioPct === null) {
    return 'Sem mediana calculável nesta linha (todos os meses com dados estão a zero).';
  }
  const sinal = (v: number) => `${v >= 0 ? '+' : ''}${v.toFixed(0)}%`;
  if (homologoPct === null) {
    return `${sinal(desvioPct)} face à mediana. Sem dados de ${mesLabel} para comparar.`;
  }
  if (Math.abs(homologoPct) <= thresholdPct) {
    return `${sinal(desvioPct)} face à mediana, mas só ${sinal(homologoPct)} face a ${mesLabel} — parece sazonal, não uma anomalia.`;
  }
  return `${sinal(desvioPct)} face à mediana e ${sinal(homologoPct)} face a ${mesLabel} — não é explicado pela sazonalidade.`;
}

/**
 * Anomalias de todos os meses com dados do ano (não só o mais recente)
 * — usado no ecrã Alertas (§5.3), que é uma auditoria do ano inteiro,
 * não só do estado actual. Busca a base uma única vez.
 */
export function getAnomaliasAno(ano: number, thresholdPct: number): Anomalia[] {
  const atual = getMatrizAno(ano);
  const anterior = getMatrizAno(ano - 1);
  const anteriorPorChave = new Map(anterior.rubricas.map((r) => [`${r.grupo}||${r.rubrica}`, r]));

  const desvios: DesvioRubrica[] = [];
  for (let mes = 1; mes <= atual.mesesComDados; mes++) {
    for (const r of atual.rubricas) {
      desvios.push(desvioDaLinha(r, atual.mesesComDados, anteriorPorChave, mes));
    }
  }
  return classificarAnomalias(desvios, thresholdPct);
}
